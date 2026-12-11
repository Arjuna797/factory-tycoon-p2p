import { describe, expect, it } from 'vitest';
import { createNewGame } from '@/domain/engine/newGame';
import { execute } from '@/domain/engine/p2pEngine';
import { chapterScripts, run, advanceUntil, playStory } from '@/domain/engine/storyPlaythrough';
import { formatDocNumber, nextNumber } from '@/domain/engine/numberRange';
import { grirBalance } from '@/domain/engine/scoring';
import { proposePayments } from '@/domain/engine/postingRules';
import { createPracticeState } from '@/domain/engine/practice';
import { addDays, dateOf, MIN_PER_DAY } from '@/domain/engine/simClock';
import { projectTable, tableMeta } from '@/domain/tables/projections';
import { documentFlow, tAccounts } from '@/domain/tables/documentFlow';
import type { GameState } from '@/domain/documents/types';

const qty = (s: GameState, material: string, type = 'UNR', sloc?: string) =>
  s.stock.filter((r) => r.material === material && r.type === type && !r.special && (!sloc || r.sloc === sloc)).reduce((a, r) => a + r.qty, 0);
const story = (upTo: number, difficulty: GameState['difficulty'] = 'professional') => {
  let s = createNewGame({ seed: 7, mode: 'story', difficulty });
  for (let c = 1; c <= upTo; c++) s = chapterScripts[c](s);
  return s;
};
const free = () => createNewGame({ seed: 11, mode: 'free' });
const today = (s: GameState) => dateOf(s.now);

describe('number ranges', () => {
  it('assigns sequential, zero-padded numbers from config', () => {
    const counters: Record<string, number> = {};
    expect(nextNumber(counters, 'PO')).toBe('4500000001');
    expect(nextNumber(counters, 'PO')).toBe('4500000002');
    expect(nextNumber(counters, 'PR')).toBe('1000000001');
    expect(formatDocNumber('INSPLOT', 10000000001)).toBe('010000000001');
  });
});

describe('every FI document is balanced', () => {
  it('debits equal credits across a full story run', () => {
    const s = playStory(createNewGame({ seed: 3 }), 10);
    for (const doc of s.fiDocs) {
      const d = doc.lines.filter((l) => l.dc === 'D').reduce((a, l) => a + l.amountInr, 0);
      const c = doc.lines.filter((l) => l.dc === 'C').reduce((a, l) => a + l.amountInr, 0);
      expect(Math.abs(d - c)).toBeLessThan(0.011);
    }
    expect(s.story.chapter).toBe(11);
    expect(Math.abs(grirBalance(s))).toBeLessThan(0.01);
  });
});

describe('reorder point', () => {
  it('raises the alarm once goods issues (261) take stock below the reorder point', () => {
    let s = story(1);
    expect(s.production.running).toBe(true);
    expect(s.reorderAlarm).toBe(false);
    s = advanceUntil(s, (x) => x.reorderAlarm, 3);
    expect(qty(s, 'RM-1001')).toBeLessThan(60_000);
    expect(s.matDocs.some((m) => m.items.some((i) => i.movementType === '261' && i.material === 'RM-1001'))).toBe(true);
    expect(s.story.completed).toContain('2.1');
    const gi = s.fiDocs.find((f) => f.type === 'WA')!;
    expect(gi.lines.find((l) => l.account === 'CONSUMPTION')?.dc).toBe('D');
  });
});

describe('PR → RFQ → quotation → PO', () => {
  it('keeps quantities, prices and links', () => {
    const s = story(4);
    const pr = s.prs[0];
    const po = s.pos.find((p) => p.number === s.story.storyPo)!;
    const rfq = s.rfqs.find((r) => r.status === 'accepted')!;
    expect(pr.status).toBe('ordered');
    expect(pr.poNumber).toBe(po.number);
    expect(po.items[0].qty).toBe(pr.qty);
    expect(po.items[0].prNumber).toBe(pr.number);
    expect(po.items[0].rfqNumber).toBe(rfq.number);
    expect(po.items[0].netPrice).toBe(rfq.quotation!.price);
    expect(s.rfqs.filter((r) => r.status === 'rejected')).toHaveLength(1);
    expect(s.fiDocs.filter((f) => f.reference === po.number)).toHaveLength(0); // a PO posts nothing to FI
    expect(s.story.bestQuoteChosen).toBe(true);
  });

  it('rejects a PO for a vendor outside the source list', () => {
    const s = free();
    const r = execute(s, { type: 'CREATE_PO', input: { vendor: 'V-100005', currency: 'INR', incoterms: 'DAP', incotermsPlace: '', purchasingGroup: '002', items: [{ material: 'RM-1004', qty: 10, netPrice: 1650, sloc: 'RM01', deliveryDate: today(s) }] } });
    expect(r.ok).toBe(false);
    expect(r.message.text).toMatch(/source list/);
  });

  it('locks T-codes until their chapter in Story mode', () => {
    const s = createNewGame({ mode: 'story' });
    const r = execute(s, { type: 'CREATE_PR', material: 'RM-1001', qty: 10, deliveryDate: today(s), sloc: 'RM01', purchasingGroup: '001' });
    expect(r.ok).toBe(false);
    expect(r.message.text).toMatch(/Chapter 2/);
  });
});

function domesticPoAtGate(qtyOrdered = 100): { s: GameState; po: string } {
  let s = free();
  s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100004', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Pune', purchasingGroup: '002', items: [{ material: 'RM-1004', qty: qtyOrdered, netPrice: 1650, sloc: 'RM01', deliveryDate: addDays(today(s), 4) }] } });
  const po = s.pos[s.pos.length - 1].number;
  s = run(s, { type: 'SEND_PO', number: po });
  s = advanceUntil(s, (x) => x.shipments.some((sh) => sh.po === po && sh.stage === 'gate'), 10);
  return { s, po };
}

describe('goods receipt tolerances', () => {
  it('blocks over-delivery beyond tolerance and allows within it', () => {
    const { s, po } = domesticPoAtGate(100);
    expect(execute(s, { type: 'POST_GR', po, item: 10, qty: 106, deliveryNoteQty: 106 }).ok).toBe(false);
    const ok = execute(s, { type: 'POST_GR', po, item: 10, qty: 105, deliveryNoteQty: 105 });
    expect(ok.ok).toBe(true);
  });
  it('marks under-delivery as partial (delivery not completed)', () => {
    const { s, po } = domesticPoAtGate(100);
    const r = run(s, { type: 'POST_GR', po, item: 10, qty: 60, deliveryNoteQty: 60 });
    expect(r.pos.find((p) => p.number === po)!.items[0].deliveryCompleted).toBe(false);
  });
  it('refuses a GR before the goods arrive', () => {
    let s = free();
    s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100004', currency: 'INR', incoterms: 'DAP', incotermsPlace: '', purchasingGroup: '002', items: [{ material: 'RM-1004', qty: 50, netPrice: 1650, sloc: 'RM01', deliveryDate: today(s) }] } });
    const po = s.pos[0].number;
    s = run(s, { type: 'SEND_PO', number: po });
    const r = execute(s, { type: 'POST_GR', po, item: 10, qty: 50, deliveryNoteQty: 50 });
    expect(r.ok).toBe(false);
    expect(r.message.text).toMatch(/not arrived/);
  });
});

describe('quality inspection and returns', () => {
  it('moves QI → unrestricted (321) and blocked (350); 122 reverses the GR value', () => {
    let s = story(4);
    const po = s.story.storyPo!;
    s = advanceUntil(s, (x) => x.shipments.some((sh) => sh.po === po && sh.stage === 'gate'), 40);
    s = run(s, { type: 'POST_GR', po, item: 10, qty: 120_000, deliveryNoteQty: 120_000, batch: 'CELL2612A' });
    expect(qty(s, 'RM-1001', 'QI')).toBe(120_000);
    const lot = s.inspLots[0];
    expect(execute(s, { type: 'USAGE_DECISION', lot: lot.number, acceptedQty: 116_000, rejectedQty: 4_000 }).ok).toBe(false); // results first
    s = run(s, { type: 'RECORD_RESULTS', lot: lot.number });
    expect(s.inspLots[0].samples.some((x) => !x.pass)).toBe(true);
    const unrBefore = qty(s, 'RM-1001');
    const fiBefore = s.fiDocs.length;
    s = run(s, { type: 'USAGE_DECISION', lot: lot.number, acceptedQty: 116_000, rejectedQty: 4_000 });
    expect(s.fiDocs.length).toBe(fiBefore); // 321 / 350 post nothing to FI
    expect(qty(s, 'RM-1001') - unrBefore).toBe(116_000);
    expect(qty(s, 'RM-1001', 'BLK')).toBe(4_000);
    expect(s.matDocs[s.matDocs.length - 1].items.map((i) => i.movementType).sort()).toEqual(['321', '350']);
    const grirBefore = grirBalance(s, po);
    s = run(s, { type: 'RETURN_DELIVERY', po, item: 10, qty: 4_000, batch: 'CELL2612A', reason: '0001 Poor quality' });
    expect(qty(s, 'RM-1001', 'BLK')).toBe(0);
    const p = s.pos.find((x) => x.number === po)!;
    expect(grirBalance(s, po) - grirBefore).toBeCloseTo(4_000 * p.items[0].netPrice * p.exchangeRate, 2);
    expect(s.story.chapter).toBe(6);
  });
});

describe('3-way match and MRBR', () => {
  it('posts free for payment within tolerance', () => {
    const g = domesticPoAtGate(100);
    const po = g.po;
    let s = g.s;
    s = run(s, { type: 'POST_GR', po, item: 10, qty: 100, deliveryNoteQty: 100 });
    s = run(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'T-1', items: [{ poItem: 10, qty: 100, amount: 100 * 1660 }], taxAmount: 0, grossAmount: 166_000 } });
    expect(s.invoices[0].paymentBlock).toBe('');
    expect(s.invoices[0].match[0].priceOk).toBe(true);
  });
  it('blocks with R outside tolerance; MRBR releases', () => {
    const g = domesticPoAtGate(100);
    const po = g.po;
    let s = g.s;
    s = run(s, { type: 'POST_GR', po, item: 10, qty: 100, deliveryNoteQty: 100 });
    s = run(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'T-2', items: [{ poItem: 10, qty: 100, amount: 100 * 1750 }], taxAmount: 0, grossAmount: 175_000 } });
    const inv = s.invoices[0];
    expect(inv.paymentBlock).toBe('R');
    expect(inv.blockReasons[0]).toMatch(/^PP/);
    expect(s.openItems[0].blocked).toBe(true);
    s = run(s, { type: 'RELEASE_INVOICE', number: inv.number });
    expect(s.openItems[0].blocked).toBe(false);
  });
  it('blocks quantity over GR (DQ) and refuses a non-zero balance and duplicates', () => {
    const g = domesticPoAtGate(100);
    const po = g.po;
    let s = g.s;
    s = run(s, { type: 'POST_GR', po, item: 10, qty: 80, deliveryNoteQty: 80 });
    expect(execute(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'X', items: [{ poItem: 10, qty: 80, amount: 132_000 }], taxAmount: 0, grossAmount: 131_000 } }).message.text).toMatch(/Balance/);
    s = run(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'X', items: [{ poItem: 10, qty: 100, amount: 165_000 }], taxAmount: 0, grossAmount: 165_000 } });
    expect(s.invoices[0].blockReasons.some((r) => r.startsWith('DQ'))).toBe(true);
    expect(execute(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'X', items: [{ poItem: 10, qty: 1, amount: 1650 }], taxAmount: 0, grossAmount: 1650 } }).message.text).toMatch(/Duplicate/);
  });
  it('the story invoice is blocked at Professional and free at Learner tolerance', () => {
    const pro = story(5, 'professional');
    const learner = story(5, 'learner');
    const post = (s: GameState) => {
      s = advanceUntil(s, (x) => x.inbox.some((m) => m.kind === 'invoice' && m.at <= x.now), 3);
      const m = s.inbox.find((x) => x.kind === 'invoice')!.data!;
      return run(s, { type: 'POST_INVOICE', input: { po: s.story.storyPo!, invoiceDate: today(s), reference: String(m.reference), items: [{ poItem: 10, qty: Number(m.qty), amount: Number(m.net) }], taxAmount: 0, grossAmount: Number(m.gross) } });
    };
    expect(post(pro).invoices[0].paymentBlock).toBe('R');
    expect(post(learner).invoices[0].paymentBlock).toBe('');
  });
});

describe('planned delivery costs and the full cycle', () => {
  it('clears freight/customs clearing with the forwarder invoice and GR/IR is zero after the cycle', () => {
    const s = story(7);
    const po = s.story.storyPo!;
    const t = tAccounts(s, { po });
    const bal = (a: string) => t.find((x) => x.account === a)?.balance ?? 0;
    expect(bal('FREIGHT_CLR')).toBeCloseTo(0, 2);
    expect(bal('CUSTOMS_CLR')).toBeCloseTo(0, 2);
    expect(bal('GRIR')).toBeCloseTo(0, 2);
    expect(bal('VENDOR')).toBeCloseTo(0, 2);
    expect(bal('EXCH_DIFF')).toBeGreaterThan(0); // the rupee weakened during the voyage
    expect(s.story.cycleComplete).toBe(true);
    const flow = documentFlow(s, po);
    expect(new Set(flow.nodes.map((n) => n.kind))).toEqual(new Set(['PR', 'RFQ', 'PO', 'GR', 'QI', 'INV', 'PAY']));
  });
});

describe('scheduling agreement and ERS', () => {
  it('creates schedule lines, a line-side GR and an ERS invoice without a vendor invoice', () => {
    let s = free();
    s = run(s, { type: 'CREATE_SA', vendor: 'V-100003', material: 'RM-1003', targetQty: 100, validTo: addDays(today(s), 365), netPrice: 18_400 });
    const sa = s.pos[0].number;
    expect(s.pos[0].kind).toBe('LP');
    s = run(s, { type: 'MAINTAIN_SCHEDULE', sa, lines: [{ date: addDays(today(s), 1), qty: 8 }, { date: addDays(today(s), 2), qty: 8 }] });
    expect(s.scheduleLines).toHaveLength(2);
    expect(execute(s, { type: 'POST_GR_SA', sa, line: 1, qty: 8 }).ok).toBe(false);
    s = advanceUntil(s, (x) => x.scheduleLines[0].arrived, 3);
    const ln01 = qty(s, 'RM-1003', 'UNR', 'LN01');
    s = run(s, { type: 'POST_GR_SA', sa, line: 1, qty: 8 });
    expect(qty(s, 'RM-1003', 'UNR', 'LN01')).toBe(ln01 + 8);
    expect(execute(s, { type: 'POST_INVOICE', input: { po: sa, invoiceDate: today(s), reference: 'X', items: [{ poItem: 10, qty: 8, amount: 147_200 }], taxAmount: 0, grossAmount: 147_200 } }).message.text).toMatch(/MRRL/);
    s = run(s, { type: 'ERS_SETTLE' });
    expect(s.invoices[0].origin).toBe('MRRL');
    expect(s.invoices[0].items[0].qty).toBe(8);
    expect(grirBalance(s, sa)).toBeCloseTo(0, 2);
  });
});

describe('subcontracting', () => {
  it('541 creates special stock O with no FI; 101 + 543 consumes it; pack value = components + fee', () => {
    let s = free();
    s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100006', currency: 'INR', incoterms: 'DAP', incotermsPlace: '', purchasingGroup: '001', items: [{ material: 'SF-2001', qty: 100, netPrice: 2_600, sloc: 'RM01', deliveryDate: addDays(today(s), 7), itemCategory: 'L' }] } });
    const po = s.pos[0].number;
    expect(s.pos[0].components.map((c) => [c.material, c.qty])).toEqual([['RM-1001', 18_000], ['RM-1002', 100]]);
    const fiBefore = s.fiDocs.length;
    const cellsBefore = qty(s, 'RM-1001');
    s = run(s, { type: 'PROVIDE_COMPONENTS', po });
    expect(s.fiDocs.length).toBe(fiBefore);
    expect(qty(s, 'RM-1001')).toBe(cellsBefore - 18_000);
    expect(s.stock.filter((r) => r.special === 'O' && r.material === 'RM-1001').reduce((a, r) => a + r.qty, 0)).toBe(18_000);
    s = advanceUntil(s, (x) => x.shipments.some((sh) => sh.po === po && sh.stage === 'gate'), 4);
    const val = (m: string) => s.valuation.find((v) => v.material === m)!;
    const compValue = 18_000 * (val('RM-1001').valueInr / val('RM-1001').qty) + 100 * (val('RM-1002').valueInr / val('RM-1002').qty);
    s = run(s, { type: 'POST_GR_SUBCON', po, item: 10, qty: 100 });
    expect(s.stock.some((r) => r.special === 'O')).toBe(false);
    expect(qty(s, 'SF-2001')).toBe(100);
    const packValue = s.valuation.find((v) => v.material === 'SF-2001')!.valueInr;
    expect(packValue).toBeCloseTo(compValue + 100 * 2_600, 0);
    expect(grirBalance(s, po)).toBeCloseTo(-260_000, 2);
    expect(s.matDocs[s.matDocs.length - 1].items.map((i) => i.movementType)).toEqual(['101', '543', '543']);
  });
});

describe('account assignment and services', () => {
  it('account-assigned GR posts to cost-centre expense and creates no stock', () => {
    let s = free();
    s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100009', currency: 'INR', incoterms: 'DAP', incotermsPlace: '', purchasingGroup: '003', items: [{ material: 'NV-9001', qty: 200, netPrice: 145, sloc: '', deliveryDate: today(s), accountAssignment: 'K', costCenter: '4100' }] } });
    const po = s.pos[0].number;
    s = run(s, { type: 'SEND_PO', number: po });
    s = advanceUntil(s, (x) => x.shipments[0].stage === 'gate', 5);
    s = run(s, { type: 'POST_GR', po, item: 10, qty: 200, deliveryNoteQty: 200 });
    expect(s.stock.some((r) => r.material === 'NV-9001')).toBe(false);
    const gr = s.fiDocs[s.fiDocs.length - 1];
    expect(gr.lines.find((l) => l.dc === 'D')!.account).toBe('COSTCENTER_EXP');
    expect(gr.lines.find((l) => l.dc === 'D')!.costCenter).toBe('4100');
  });
  it('a service entry sheet acts as the GR for a service PO', () => {
    let s = free();
    s = run(s, { type: 'CREATE_PO', input: { vendor: 'V-100008', currency: 'INR', incoterms: '', incotermsPlace: '', purchasingGroup: '003', items: [{ material: 'SV-9501', qty: 1, netPrice: 48_000, sloc: '', deliveryDate: today(s), itemCategory: 'D', accountAssignment: 'K', costCenter: '4100' }] } });
    const po = s.pos[0].number;
    s = run(s, { type: 'SEND_PO', number: po });
    expect(execute(s, { type: 'POST_GR', po, item: 10, qty: 1, deliveryNoteQty: 1 }).message.text).toMatch(/service entry sheet/);
    s = advanceUntil(s, (x) => x.shipments[0].stage === 'gate', 4);
    s = run(s, { type: 'CREATE_SES', po, item: 10, valueInr: 48_000, description: 'Calibration' });
    expect(grirBalance(s, po)).toBeCloseTo(-48_000, 2);
    s = run(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'PCS-1', items: [{ poItem: 10, qty: 1, amount: 48_000 }], taxAmount: 8_640, grossAmount: 56_640 } });
    expect(grirBalance(s, po)).toBeCloseTo(0, 2);
  });
});

describe('payments', () => {
  it('captures the 2% cash discount when paid within 10 days and clears the vendor item', () => {
    const g = domesticPoAtGate(100);
    const po = g.po;
    let s = g.s;
    s = run(s, { type: 'POST_GR', po, item: 10, qty: 100, deliveryNoteQty: 100 });
    s = run(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'DTR-1', items: [{ poItem: 10, qty: 100, amount: 165_000 }], taxAmount: 29_700, grossAmount: 194_700 } });
    const cash = s.cashInr;
    s = run(s, { type: 'PAYMENT_RUN', params: { runDate: today(s), runId: 'T1', nextRunDate: addDays(today(s), 7), method: 'T' } });
    expect(s.openItems[0].cleared).toBe(true);
    expect(s.payments[0].discountInr).toBeCloseTo(194_700 * 0.02, 2);
    expect(cash - s.cashInr).toBeCloseTo(194_700 * 0.98, 2);
    expect(tAccounts(s, { po }).find((t) => t.account === 'VENDOR')!.balance).toBeCloseTo(0, 2);
  });
  it('pays without discount after the discount period, and excludes blocked items', () => {
    const g = domesticPoAtGate(100);
    const po = g.po;
    let s = g.s;
    s = run(s, { type: 'POST_GR', po, item: 10, qty: 100, deliveryNoteQty: 100 });
    s = run(s, { type: 'POST_INVOICE', input: { po, invoiceDate: today(s), reference: 'DTR-2', items: [{ poItem: 10, qty: 100, amount: 165_000 }], taxAmount: 0, grossAmount: 165_000 } });
    s = run(s, { type: 'ADVANCE', minutes: 12 * MIN_PER_DAY });
    s = run(s, { type: 'MANUAL_PAYMENT', vendor: 'V-100004', openItemIds: [s.openItems[0].id] });
    expect(s.payments[0].discountInr).toBe(0);
    expect(s.openItems[0].cleared).toBe(true);
    const blocked = { ...s, openItems: [{ ...s.openItems[0], cleared: false, blocked: true }] };
    const prop = proposePayments(blocked, { runDate: today(s), runId: 'X', nextRunDate: addDays(today(s), 30), method: 'T' });
    expect(prop.vendors).toHaveLength(0);
    expect(prop.exceptions[0].reason).toMatch(/block/);
  });
});

describe('determinism, practice lab and projections', () => {
  it('the same seed and commands produce identical states', () => {
    const a = story(5);
    const b = story(5);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
  it('builds the practice lab with documents waiting at each step', () => {
    const s = createPracticeState();
    expect(s.mode).toBe('practice');
    expect(s.prs.some((p) => !p.released)).toBe(true);
    expect(s.pos.some((p) => p.releaseRequired && !p.released)).toBe(true);
    expect(s.inspLots.some((l) => l.resultsRecorded && !l.decision)).toBe(true);
    expect(s.invoices.some((i) => i.paymentBlock === 'R')).toBe(true);
    expect(s.openItems.some((o) => !o.cleared && !o.blocked)).toBe(true);
    expect(s.shipments.some((sh) => sh.kind === 'service' && sh.stage === 'gate')).toBe(true);
  });
  it('projects every documented table', () => {
    const s = story(7);
    for (const t of tableMeta) {
      const data = projectTable(s, t.name);
      expect(data.columns.length, t.name).toBeGreaterThan(0);
      for (const r of data.rows) expect(r.length, t.name).toBe(data.columns.length);
    }
    expect(projectTable(s, 'EBAN').rows.length).toBe(1);
    expect(projectTable(s, 'REGUH').rows.length).toBe(2);
  });
});
