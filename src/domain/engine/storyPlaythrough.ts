import type { GameState } from '../documents/types';
import type { Command } from './commands';
import { execute, minutesToNextEvent } from './p2pEngine';
import { suggestedConditions } from './pricing';
import { addDays, dateOf, MIN_PER_DAY } from './simClock';

export class ScriptError extends Error {}

export function run(s: GameState, cmd: Command): GameState {
  const r = execute(s, cmd);
  if (!r.ok) throw new ScriptError(`${cmd.type} failed: ${r.message.text}`);
  return r.state;
}

/** Fast-forwards event by event until the predicate holds (or maxDays pass). */
export function advanceUntil(s: GameState, pred: (s: GameState) => boolean, maxDays = 60): GameState {
  const limit = s.now + maxDays * MIN_PER_DAY;
  let cur = s;
  while (!pred(cur)) {
    if (cur.now >= limit) throw new ScriptError('advanceUntil: condition not reached in time');
    const step = minutesToNextEvent(cur) ?? 60;
    cur = run(cur, { type: 'ADVANCE', minutes: Math.max(1, Math.min(step, limit - cur.now)) });
  }
  return cur;
}

const lastPo = (s: GameState) => s.pos[s.pos.length - 1];
const today = (s: GameState) => dateOf(s.now);

function invoiceMsg(s: GameState, po: string) {
  return s.inbox.find((m) => m.kind === 'invoice' && m.ref === po && m.at <= s.now && m.data && !s.invoices.some((i) => i.reference === m.data!.reference));
}

function postInvoiceFromInbox(s: GameState, po: string): GameState {
  const m = invoiceMsg(s, po);
  if (!m?.data) throw new ScriptError(`No vendor invoice in inbox for ${po}`);
  return run(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: String(m.data.reference), items: [{ poItem: Number(m.data.poItem), qty: Number(m.data.qty), amount: Number(m.data.net) }], taxAmount: Number(m.data.tax), grossAmount: Number(m.data.gross) } });
}

function payAll(s: GameState, runId: string): GameState {
  return run(s, { type: 'PAYMENT_RUN', params: { runDate: today(s), runId, nextRunDate: addDays(today(s), 31), method: 'T' } });
}

export const chapterScripts: Record<number, (s: GameState) => GameState> = {
  1: (s) => ['MM03', 'BP', 'ME13', 'ME03', 'MMBE'].reduce((acc, t) => run(acc, { type: 'VIEW', tcode: t }), s),
  2: (s) => {
    s = advanceUntil(s, (x) => x.reorderAlarm, 5);
    s = run(s, { type: 'VIEW', tcode: 'MD04' });
    s = run(s, { type: 'CREATE_PR', material: 'RM-1001', qty: 120_000, deliveryDate: addDays(today(s), 35), sloc: 'RM01', purchasingGroup: '001' });
    return run(s, { type: 'RELEASE_PR', number: s.prs[s.prs.length - 1].number });
  },
  3: (s) => {
    const pr = s.prs.find((p) => p.material === 'RM-1001')!.number;
    s = run(s, { type: 'CREATE_RFQ', prNumber: pr, vendors: ['V-100001', 'V-100002'], deadline: addDays(today(s), 5) });
    s = advanceUntil(s, (x) => x.rfqs.every((r) => r.replyReceived), 5);
    for (const r of s.rfqs) {
      const m = s.inbox.find((x) => x.ref === r.number && x.kind === 'quotation')!;
      s = run(s, { type: 'MAINTAIN_QUOTATION', rfq: r.number, price: Number(m.data!.price), leadDays: Number(m.data!.leadDays), incoterms: String(m.data!.incoterms) });
    }
    return run(s, { type: 'SELECT_QUOTATION', rfq: s.rfqs.find((r) => r.vendor === 'V-100001')!.number });
  },
  4: (s) => {
    const pr = s.prs.find((p) => p.material === 'RM-1001')!;
    const rfq = s.rfqs.find((r) => r.status === 'accepted')!;
    const c = suggestedConditions(pr.qty, rfq.quotation!.price, s.usdInr);
    s = run(s, { type: 'CREATE_PO', input: { vendor: rfq.vendor, currency: 'USD', incoterms: 'FOB', incotermsPlace: 'Shenzhen', purchasingGroup: '001', freightInr: c.freight, customsInr: c.customs, forwarder: 'V-100007', items: [{ material: 'RM-1001', qty: pr.qty, netPrice: rfq.quotation!.price, sloc: 'RM01', deliveryDate: pr.deliveryDate, prNumber: pr.number, rfqNumber: rfq.number }] } });
    s = run(s, { type: 'RELEASE_PO', number: lastPo(s).number });
    s = run(s, { type: 'SEND_PO', number: lastPo(s).number });
    return run(s, { type: 'VIEW', tcode: 'ME23N' });
  },
  5: (s) => {
    const po = s.story.storyPo!;
    s = advanceUntil(s, (x) => x.shipments.some((sh) => sh.po === po && sh.stage === 'gate'), 40);
    const qty = s.pos.find((p) => p.number === po)!.items[0].qty;
    s = run(s, { type: 'POST_GR', po, item: 10, qty, deliveryNoteQty: qty, batch: 'CELL2612A' });
    const lot = s.inspLots[s.inspLots.length - 1];
    s = run(s, { type: 'RECORD_RESULTS', lot: lot.number });
    const badPallets = new Set(lot.samples.filter((x) => !x.pass).map((x) => x.pallet));
    const rejected = Math.min(lot.qty, badPallets.size * 4000);
    s = run(s, { type: 'USAGE_DECISION', lot: lot.number, acceptedQty: lot.qty - rejected, rejectedQty: rejected });
    if (rejected > 0) s = run(s, { type: 'RETURN_DELIVERY', po, item: 10, qty: rejected, batch: lot.batch, reason: '0001 Poor quality' });
    return s;
  },
  6: (s) => {
    const po = s.story.storyPo!;
    s = advanceUntil(s, (x) => !!invoiceMsg(x, po) && x.inbox.some((m) => m.kind === 'dc-invoice' && m.ref === po && m.at <= x.now), 5);
    s = postInvoiceFromInbox(s, po);
    const dc = s.inbox.find((m) => m.kind === 'dc-invoice' && m.ref === po)!.data!;
    s = run(s, { type: 'POST_DC_INVOICE', input: { po, vendor: 'V-100007', invoiceDate: today(s), reference: String(dc.reference), freight: Number(dc.freight), customs: Number(dc.customs), grossAmount: Number(dc.gross) } });
    const blocked = s.invoices.find((i) => i.paymentBlock === 'R');
    if (blocked) s = run(s, { type: 'RELEASE_INVOICE', number: blocked.number });
    return s;
  },
  7: (s) => {
    s = run(s, { type: 'VIEW', tcode: 'FBL1N' });
    return payAll(s, 'VR01');
  },
  8: (s) => {
    s = run(s, { type: 'CREATE_SA', vendor: 'V-100003', material: 'RM-1003', targetQty: 2400, validTo: addDays(today(s), 365), netPrice: 18400 });
    const sa = lastPo(s).number;
    s = run(s, { type: 'MAINTAIN_SCHEDULE', sa, lines: [1, 2, 3].map((i) => ({ date: addDays(today(s), i), qty: 8 })) });
    s = advanceUntil(s, (x) => x.scheduleLines.some((l) => l.po === sa && l.arrived), 3);
    s = run(s, { type: 'POST_GR_SA', sa, line: 1, qty: 8 });
    s = run(s, { type: 'ERS_SETTLE' });
    return payAll(s, 'VR02');
  },
  9: (s) => {
    s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100006', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Bhosari', purchasingGroup: '001', items: [{ material: 'SF-2001', qty: 500, netPrice: 2600, sloc: 'RM01', deliveryDate: addDays(today(s), 7), itemCategory: 'L' }] } });
    const po = lastPo(s).number;
    if (lastPo(s).releaseRequired) s = run(s, { type: 'RELEASE_PO', number: po });
    s = run(s, { type: 'PROVIDE_COMPONENTS', po });
    s = advanceUntil(s, (x) => x.shipments.some((sh) => sh.po === po && sh.stage === 'gate'), 5);
    s = run(s, { type: 'POST_GR_SUBCON', po, item: 10, qty: 500 });
    s = advanceUntil(s, (x) => !!invoiceMsg(x, po), 3);
    s = postInvoiceFromInbox(s, po);
    return payAll(s, 'VR03');
  },
  10: (s) => {
    s = run(s, { type: 'CREATE_PR', material: 'NV-9001', qty: 300, deliveryDate: addDays(today(s), 3), sloc: '', purchasingGroup: '003', accountAssignment: 'K', costCenter: '4100' });
    s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100009', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Pimpri', purchasingGroup: '003', items: [{ material: 'NV-9001', qty: 300, netPrice: 145, sloc: '', deliveryDate: addDays(today(s), 3), accountAssignment: 'K', costCenter: '4100', prNumber: s.prs[s.prs.length - 1].number }] } });
    const gloves = lastPo(s).number;
    s = run(s, { type: 'SEND_PO', number: gloves });
    s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100008', currency: 'INR', incoterms: '', incotermsPlace: '', purchasingGroup: '003', items: [{ material: 'SV-9501', qty: 1, netPrice: 48000, sloc: '', deliveryDate: addDays(today(s), 4), itemCategory: 'D', accountAssignment: 'K', costCenter: '4100' }] } });
    const svc = lastPo(s).number;
    s = run(s, { type: 'SEND_PO', number: svc });
    s = advanceUntil(s, (x) => x.shipments.some((sh) => sh.po === gloves && sh.stage === 'gate') && x.shipments.some((sh) => sh.po === svc && sh.stage === 'gate'), 6);
    s = run(s, { type: 'POST_GR', po: gloves, item: 10, qty: 300, deliveryNoteQty: 300 });
    s = run(s, { type: 'CREATE_SES', po: svc, item: 10, valueInr: 48000, description: 'Torque-tool calibration, assembly line' });
    s = advanceUntil(s, (x) => !!invoiceMsg(x, gloves) && !!invoiceMsg(x, svc), 3);
    s = postInvoiceFromInbox(s, gloves);
    s = postInvoiceFromInbox(s, svc);
    s = payAll(s, 'VR04');
    return run(s, { type: 'VIEW', tcode: 'ME61' });
  },
};

export function playStory(s: GameState, upToChapter = 10): GameState {
  for (let c = s.story.chapter; c <= upToChapter; c++) s = chapterScripts[c](s);
  return s;
}

export { MIN_PER_DAY };
