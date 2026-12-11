import type { GameState, PurchaseOrder, PoItem, Rfq } from '../documents/types';
import { prices } from '@/config/prices';
import { round2 } from './money';

export function findInfoRecord(state: Pick<GameState, 'infoRecords'>, vendor: string, material: string) {
  return state.infoRecords.find((r) => r.vendor === vendor && r.material === material);
}

/** Price used to value a requisition (INR per base unit). */
export function prValuationPriceInr(state: GameState, material: string): number {
  const fixed = state.sourceList.find((s) => s.material === material && s.fixed);
  const rec = fixed ? findInfoRecord(state, fixed.vendor, material) : state.infoRecords.find((r) => r.material === material);
  if (rec) return round2(rec.currency === 'USD' ? rec.price * state.usdInr : rec.price);
  return state.materials.find((m) => m.id === material)?.standardPriceInr ?? 0;
}

export function poItemNetValue(item: PoItem): number {
  return round2(item.qty * item.netPrice);
}

export function poValueInr(po: PurchaseOrder): number {
  const goods = po.items.reduce((sum, i) => sum + poItemNetValue(i), 0) * (po.currency === 'USD' ? po.exchangeRate : 1);
  const dc = po.conditions.filter((c) => c.type !== 'PB00').reduce((s, c) => s + c.amount, 0);
  return round2(goods + dc);
}

export interface QuoteEvaluation {
  rfq: string;
  vendor: string;
  priceUsd: number;
  unitInr: number;
  freightInr: number;
  dutyInr: number;
  landedInr: number;
  leadDays: number;
  vendorScore: number;
  /** Expected rejection rate from the vendor's inspection history. */
  rejectRatePct: number;
  qualityRiskInr: number;
  leadRiskInr: number;
  /** Landed price + quality risk + lead-time risk — the basis of the ranking. */
  evaluatedInr: number;
  rank: number;
  totalInr: number;
}

/** Cost per unit per day of lead time beyond the planned delivery time (stock-out risk). */
export const LEAD_RISK_PER_DAY_INR = 0.25;

/** ME49 — effective landed price per unit (price + estimated freight + duty), ranked. */
export function evaluateQuotes(state: GameState, rfqs: Rfq[]): QuoteEvaluation[] {
  const rows = rfqs
    .filter((r) => r.quotation)
    .map((r) => {
      const q = r.quotation!;
      const unitInr = q.currency === 'USD' ? q.price * state.usdInr : q.price;
      const est = prices.quotes[r.vendor as keyof typeof prices.quotes];
      const freightInr = est?.freightPerCellInr ?? 0;
      const dutyInr = unitInr * prices.customsDutyPct;
      const landedInr = round2(unitInr + freightInr + dutyInr);
      const st = state.vendorStats[r.vendor];
      const rejectRate = st && st.qtyAccepted + st.qtyRejected > 0 ? st.qtyRejected / (st.qtyAccepted + st.qtyRejected) : 0.02;
      const planned = state.materials.find((m) => m.id === r.material)?.plannedDeliveryDays ?? q.leadDays;
      const qualityRiskInr = round2(landedInr * rejectRate);
      const leadRiskInr = round2(Math.max(0, q.leadDays - planned) * LEAD_RISK_PER_DAY_INR);
      const evaluatedInr = round2(landedInr + qualityRiskInr + leadRiskInr);
      return {
        rfq: r.number,
        vendor: r.vendor,
        priceUsd: q.price,
        unitInr: round2(unitInr),
        freightInr: round2(freightInr),
        dutyInr: round2(dutyInr),
        landedInr,
        leadDays: q.leadDays,
        vendorScore: est?.score ?? 75,
        rejectRatePct: round2(rejectRate * 100),
        qualityRiskInr,
        leadRiskInr,
        evaluatedInr,
        rank: 0,
        totalInr: round2(landedInr * r.qty),
      };
    })
    .sort((a, b) => a.evaluatedInr - b.evaluatedInr);
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

/** Planned delivery costs for a quantity of a PO item, split pro-rata on quantity. */
export function plannedDeliveryCosts(po: PurchaseOrder, item: PoItem, qty: number): { freight: number; customs: number } {
  const share = item.qty > 0 ? qty / item.qty : 0;
  const freight = po.conditions.find((c) => c.type === 'FRB1')?.amount ?? 0;
  const customs = po.conditions.find((c) => c.type === 'ZCUS')?.amount ?? 0;
  return { freight: round2(freight * share), customs: round2(customs * share) };
}

export function suggestedConditions(qty: number, priceUsd: number, usdInr: number) {
  const freight = prices.freightFixedInr;
  const customs = round2(qty * priceUsd * usdInr * prices.customsDutyPct);
  return { freight, customs };
}
