import type { GameState } from '../documents/types';
import { gameConfig } from '@/config/gameConfig';
import { boms } from '../masterData/bom';
import { addDays, dateOf, dayIndexOf, MIN_PER_DAY } from './simClock';

export function unrestrictedQty(state: GameState, material: string, sloc?: string): number {
  return state.stock
    .filter((r) => r.material === material && r.type === 'UNR' && !r.special && (!sloc || r.sloc === sloc))
    .reduce((s, r) => s + r.qty, 0);
}

export function stockByType(state: GameState, material: string) {
  const rows = state.stock.filter((r) => r.material === material && !r.special);
  const sum = (t: string) => rows.filter((r) => r.type === t).reduce((s, r) => s + r.qty, 0);
  return { UNR: sum('UNR'), QI: sum('QI'), BLK: sum('BLK') };
}

/** Daily consumption of a material by the production plan (from the BOMs). */
export function dailyRequirement(material: string): number {
  const { packsPerDay, scootersPerDay } = gameConfig.production;
  let req = 0;
  for (const b of boms['SF-2001']) if (b.component === material) req += b.qty * packsPerDay;
  for (const b of boms['FG-3001']) if (b.component === material && material !== 'SF-2001') req += b.qty * scootersPerDay;
  return req;
}

export interface MrpElement {
  date: string;
  kind: 'Stock' | 'PurRqs' | 'POitem' | 'Shpt' | 'DepReq' | 'SchLine' | 'QI';
  ref: string;
  receipt: number;
  requirement: number;
  available: number;
}

/** Expected receipt date for a PO item: the shipment arrival if in transit, otherwise the delivery date. */
function expectedDate(state: GameState, po: string, fallback: string): string {
  const shp = state.shipments.find((s) => s.po === po && s.stage !== 'received');
  return shp ? dateOf(shp.arriveAt) : fallback;
}

/** MD04 — stock/requirements list for the next `days` days. */
export function stockRequirementsList(state: GameState, material: string, days = 45): { elements: MrpElement[]; series: { date: string; projected: number }[]; shortageDate?: string; safetyCrossDate?: string } {
  const today = dateOf(state.now);
  const mat = state.materials.find((m) => m.id === material);
  const st = stockByType(state, material);
  let available = st.UNR + st.QI;
  const elements: MrpElement[] = [{ date: today, kind: 'Stock', ref: 'Plant stock (UNR + QI)', receipt: 0, requirement: 0, available }];
  const receipts: { date: string; kind: MrpElement['kind']; ref: string; qty: number }[] = [];
  for (const pr of state.prs) {
    if (pr.material === material && (pr.status === 'open' || pr.status === 'released' || pr.status === 'rfq')) receipts.push({ date: pr.deliveryDate, kind: 'PurRqs', ref: pr.number, qty: pr.qty });
  }
  for (const po of state.pos) {
    for (const it of po.items) {
      if (it.material !== material || it.deliveryCompleted || po.kind === 'LP') continue;
      const open = it.qty - (it.grQty - it.returnedQty);
      if (open > 0) receipts.push({ date: expectedDate(state, po.number, it.deliveryDate), kind: state.shipments.some((s) => s.po === po.number && s.stage !== 'received' && s.stage !== 'preparing') ? 'Shpt' : 'POitem', ref: `${po.number}/${it.item}`, qty: open });
    }
  }
  for (const sl of state.scheduleLines) {
    const po = state.pos.find((p) => p.number === sl.po);
    if (po?.items[0]?.material === material && sl.grQty < sl.qty) receipts.push({ date: sl.date, kind: 'SchLine', ref: `${sl.po}/${sl.line}`, qty: sl.qty - sl.grQty });
  }
  const daily = state.production.running || state.mode !== 'story' ? dailyRequirement(material) : 0;
  const series: { date: string; projected: number }[] = [];
  let shortageDate: string | undefined;
  let safetyCrossDate: string | undefined;
  for (let i = 0; i <= days; i++) {
    const date = addDays(today, i);
    for (const r of receipts.filter((x) => dayIndexOf(x.date) === dayIndexOf(date) || (i === 0 && dayIndexOf(x.date) < dayIndexOf(today)))) {
      available += r.qty;
      elements.push({ date, kind: r.kind, ref: r.ref, receipt: r.qty, requirement: 0, available });
    }
    if (daily > 0 && i > 0) {
      available -= daily;
      if (i <= 14 || i % 7 === 0) elements.push({ date, kind: 'DepReq', ref: 'Production (BOM)', receipt: 0, requirement: daily, available });
    }
    if (mat && !safetyCrossDate && available < mat.safetyStock) safetyCrossDate = date;
    if (!shortageDate && available < 0) shortageDate = date;
    series.push({ date, projected: available });
  }
  return { elements, series, shortageDate, safetyCrossDate };
}

export interface MrpProposal {
  material: string;
  qty: number;
  deliveryDate: string;
  reason: string;
}

/** MD01N — reorder-point planning: propose a PR when available + open receipts < reorder point. */
export function mrpProposals(state: GameState): MrpProposal[] {
  const out: MrpProposal[] = [];
  for (const m of state.materials) {
    if (m.type !== 'ROH' || m.reorderPoint <= 0) continue;
    const st = stockByType(state, m.id);
    let pipeline = 0;
    for (const pr of state.prs) if (pr.material === m.id && pr.status !== 'closed' && pr.status !== 'ordered') pipeline += pr.qty;
    for (const po of state.pos) for (const it of po.items) if (it.material === m.id && !it.deliveryCompleted && po.kind !== 'LP') pipeline += Math.max(0, it.qty - (it.grQty - it.returnedQty));
    const available = st.UNR + st.QI + pipeline;
    if (available < m.reorderPoint) {
      const qty = Math.max(m.maxStock - available, 0);
      const rounded = m.id === 'RM-1001' ? Math.ceil(qty / 4000) * 4000 : Math.ceil(qty / 10) * 10;
      out.push({ material: m.id, qty: rounded, deliveryDate: addDays(dateOf(state.now), m.plannedDeliveryDays), reason: `Available ${available.toLocaleString('en-IN')} < reorder point ${m.reorderPoint.toLocaleString('en-IN')}` });
    }
  }
  return out;
}

export function coverageDays(state: GameState, material: string): number {
  const daily = dailyRequirement(material);
  if (daily <= 0) return Infinity;
  return unrestrictedQty(state, material) / daily;
}

export const MINUTES_PER_DAY = MIN_PER_DAY;
