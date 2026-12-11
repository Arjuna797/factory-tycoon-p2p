import type { ChapterScore, GameState, ScoreLog } from '../documents/types';
import { coverageDays } from './mrp';

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function gradeOf(total: number): string {
  if (total >= 95) return 'A+';
  if (total >= 85) return 'A';
  if (total >= 75) return 'B';
  if (total >= 65) return 'C';
  return 'D';
}

/** "Procurement Audit" score for a chapter, from the score-log deltas since the chapter started. */
export function chapterScore(state: GameState, chapter: number, snapshot: ScoreLog): ChapterScore {
  const s = state.score;
  const d = (k: keyof ScoreLog) => s[k] - snapshot[k];
  const compliance = clamp(100 - 12 * d('sequenceViolations') - 4 * d('errors') - 3 * d('hintsUsed'));
  const cost = clamp(chapter === 3 || chapter === 4 ? (state.story.bestQuoteChosen ? 100 : 78) : 100);
  const timeliness = clamp(100 - 2 * d('downtimeHours') - 15 * d('latePayments'));
  const blockedLeft = state.stock.some((r) => r.type === 'BLK' && r.qty > 0);
  const quality = clamp(chapter >= 5 && blockedLeft ? 80 : 100);
  const captured = d('discountsCaptured');
  const missed = d('discountsMissed');
  const cash = clamp(captured + missed === 0 ? 100 : (100 * captured) / (captured + missed));
  const total = clamp(0.3 * compliance + 0.15 * cost + 0.25 * timeliness + 0.15 * quality + 0.15 * cash);
  return { chapter, compliance, cost, timeliness, quality, cash, total, grade: gradeOf(total), completedAt: state.now };
}

export interface VendorEvaluation {
  vendor: string;
  name: string;
  price: number;
  quality: number;
  delivery: number;
  service: number;
  overall: number;
}

/** ME61 — vendor evaluation computed from the player's own game history. */
export function vendorEvaluation(state: GameState): VendorEvaluation[] {
  return state.vendors.map((v) => {
    const st = state.vendorStats[v.id];
    const quality = st && st.qtyAccepted + st.qtyRejected > 0 ? (100 * st.qtyAccepted) / (st.qtyAccepted + st.qtyRejected) : 90;
    const delivery = st && st.deliveries > 0 ? (100 * st.onTime) / st.deliveries : 85;
    const price = clamp(95 - 6 * (st?.priceVariances ?? 0));
    const service = clamp(st?.serviceScore ?? 85);
    const overall = clamp(0.3 * price + 0.3 * quality + 0.25 * delivery + 0.15 * service);
    return { vendor: v.id, name: v.name, price, quality: clamp(quality), delivery: clamp(delivery), service, overall };
  });
}

export interface Kpis {
  lineUptimePct: number;
  cellCoverageDays: number;
  otifPct: number;
  avgLeadTimeDays: number;
  discountCapturePct: number;
  openGrIrInr: number;
  dpoDays: number;
  scootersBuilt: number;
  commitmentInr: number;
}

export function grirBalance(state: GameState, po?: string): number {
  let bal = 0;
  for (const doc of state.fiDocs) for (const l of doc.lines) if (l.account === 'GRIR' && (!po || l.po === po)) bal += l.dc === 'D' ? l.amountInr : -l.amountInr;
  return Math.round(bal * 100) / 100;
}

export function computeKpis(state: GameState): Kpis {
  const p = state.production;
  const lineUptimePct = p.minutesRunning > 0 ? (100 * (p.minutesRunning - p.downtimeMinutes)) / p.minutesRunning : 100;
  const stats = Object.values(state.vendorStats);
  const del = stats.reduce((s, x) => s + x.deliveries, 0);
  const onTime = stats.reduce((s, x) => s + x.onTime, 0);
  const lead = state.matDocs
    .filter((m) => m.items.some((i) => i.movementType === '101' && i.po))
    .map((m) => {
      const po = state.pos.find((p2) => p2.number === m.items[0].po);
      return po ? (m.postedAt - po.createdAt) / 1440 : 0;
    })
    .filter((x) => x > 0);
  const paid = state.payments.flatMap((pay) => pay.items);
  const discOffered = state.openItems.filter((o) => o.discountPct > 0 && o.cleared).length;
  const discTaken = paid.filter((i) => i.discountInr > 0).length;
  const cleared = state.openItems.filter((o) => o.cleared && o.amountInr > 0);
  const dpo = cleared.length
    ? cleared.reduce((s, o) => {
        const pay = state.payments.find((x) => x.number === o.clearingDoc);
        const inv = state.invoices.find((i) => i.number === o.invoice);
        return s + (pay && inv ? (pay.postedAt - inv.postedAt) / 1440 : 0);
      }, 0) / cleared.length
    : 0;
  let commitment = 0;
  for (const po of state.pos) {
    for (const it of po.items) {
      const rate = po.currency === 'USD' ? po.exchangeRate : 1;
      commitment += Math.max(0, it.qty - it.invoicedQty) * it.netPrice * rate * (it.itemCategory === 'D' ? 1 : 1);
    }
  }
  return {
    lineUptimePct: Math.round(lineUptimePct * 10) / 10,
    cellCoverageDays: Math.round(coverageDays(state, 'RM-1001') * 10) / 10,
    otifPct: del ? Math.round((1000 * onTime) / del) / 10 : 100,
    avgLeadTimeDays: lead.length ? Math.round((10 * lead.reduce((a, b) => a + b, 0)) / lead.length) / 10 : 0,
    discountCapturePct: discOffered ? Math.round((100 * discTaken) / discOffered) : 100,
    openGrIrInr: grirBalance(state),
    dpoDays: Math.round(dpo * 10) / 10,
    scootersBuilt: p.scootersBuilt,
    commitmentInr: Math.round(commitment),
  };
}
