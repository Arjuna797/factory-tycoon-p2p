import type { GameState } from '../documents/types';
import type { Command } from './commands';
import { createNewGame } from './newGame';
import { execute } from './p2pEngine';
import { suggestedConditions } from './pricing';
import { addDays, dateOf, MIN_PER_DAY } from './simClock';

/** Runs commands and throws if any fails — used to build scripted scenarios. */
export function runScript(start: GameState, steps: (Command | ((s: GameState) => Command | null))[]): GameState {
  let s = start;
  for (const step of steps) {
    const cmd = typeof step === 'function' ? step(s) : step;
    if (!cmd) continue;
    const r = execute(s, cmd);
    if (!r.ok) throw new Error(`Scenario step ${cmd.type} failed: ${r.message.text}`);
    s = r.state;
  }
  return s;
}

const last = <T,>(arr: T[]): T => arr[arr.length - 1];

/** Practice Lab — a state with documents waiting at every step of the cycle. */
export function createPracticeState(seed = 4242): GameState {
  const s0 = createNewGame({ mode: 'practice', seed });
  const d0 = dateOf(s0.now);
  const cond = suggestedConditions(120_000, 2.1, s0.usdInr);
  return runScript(s0, [
    { type: 'CREATE_PR', material: 'RM-1001', qty: 120_000, deliveryDate: addDays(d0, 35), sloc: 'RM01', purchasingGroup: '001' },
    (s) => ({ type: 'RELEASE_PR', number: last(s.prs).number }),
    (s) => ({ type: 'CREATE_RFQ', prNumber: last(s.prs).number, vendors: ['V-100001', 'V-100002'], deadline: addDays(d0, 3) }),
    { type: 'CREATE_PR', material: 'RM-1004', qty: 400, deliveryDate: addDays(d0, 5), sloc: 'RM01', purchasingGroup: '002' },
    (s) => ({ type: 'CREATE_PO', input: { vendor: 'V-100004', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Pune', purchasingGroup: '002', items: [{ material: 'RM-1004', qty: 400, netPrice: 1650, sloc: 'RM01', deliveryDate: addDays(d0, 5), prNumber: last(s.prs).number }] } }),
    (s) => ({ type: 'SEND_PO', number: last(s.pos).number }),
    { type: 'CREATE_PO', input: { vendor: 'V-100005', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Chakan', purchasingGroup: '002', items: [{ material: 'RM-1005', qty: 200, netPrice: 3900, sloc: 'RM01', deliveryDate: addDays(d0, 5) }] } },
    (s) => ({ type: 'SEND_PO', number: last(s.pos).number }),
    { type: 'CREATE_PO', input: { vendor: 'V-100009', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Pimpri', purchasingGroup: '003', items: [{ material: 'NV-9001', qty: 300, netPrice: 145, sloc: '', deliveryDate: addDays(d0, 3), accountAssignment: 'K', costCenter: '4100' }] } },
    (s) => ({ type: 'SEND_PO', number: last(s.pos).number }),
    { type: 'CREATE_PO', input: { vendor: 'V-100008', currency: 'INR', incoterms: '', incotermsPlace: '', purchasingGroup: '003', items: [{ material: 'SV-9501', qty: 1, netPrice: 48000, sloc: '', deliveryDate: addDays(d0, 4), itemCategory: 'D', accountAssignment: 'K', costCenter: '4100' }] } },
    (s) => ({ type: 'SEND_PO', number: last(s.pos).number }),
    { type: 'ADVANCE', minutes: 2.5 * MIN_PER_DAY },
    (s) => ({ type: 'MAINTAIN_QUOTATION', rfq: s.rfqs[0].number, price: 2.1, leadDays: 35, incoterms: 'FOB' }),
    (s) => ({ type: 'MAINTAIN_QUOTATION', rfq: s.rfqs[1].number, price: 2.04, leadDays: 48, incoterms: 'FOB' }),
    (s) => ({ type: 'SELECT_QUOTATION', rfq: s.rfqs[0].number }),
    (s) => ({ type: 'CREATE_PO', input: { vendor: 'V-100001', currency: 'USD', incoterms: 'FOB', incotermsPlace: 'Shenzhen', purchasingGroup: '001', freightInr: cond.freight, customsInr: cond.customs, forwarder: 'V-100007', items: [{ material: 'RM-1001', qty: 120_000, netPrice: 2.1, sloc: 'RM01', deliveryDate: addDays(d0, 35), prNumber: s.prs[0].number, rfqNumber: s.rfqs[0].number }] } }),
    (s) => ({ type: 'RELEASE_PO', number: last(s.pos).number }),
    (s) => ({ type: 'SEND_PO', number: last(s.pos).number }),
    { type: 'ADVANCE', minutes: 2 * MIN_PER_DAY },
    // Seats have arrived: receive them. Tyres and gloves stay at the gate for MIGO practice.
    (s) => ({ type: 'POST_GR', po: s.pos[1].number, item: 10, qty: 200, deliveryNoteQty: 200 }),
    { type: 'ADVANCE', minutes: 1.2 * MIN_PER_DAY },
    (s) => ({ type: 'POST_INVOICE', input: { po: s.pos[1].number, invoiceDate: dateOf(s.now), reference: 'CSS/INV/2612/118', items: [{ poItem: 10, qty: 200, amount: 200 * 4050 }], taxAmount: 200 * 4050 * 0.18, grossAmount: 200 * 4050 * 1.18 } }),
    { type: 'CREATE_SA', vendor: 'V-100003', material: 'RM-1003', targetQty: 2400, validTo: addDays(d0, 365), netPrice: 18400 },
    (s) => ({ type: 'MAINTAIN_SCHEDULE', sa: last(s.pos).number, lines: [{ date: dateOf(s.now), qty: 8 }, { date: addDays(dateOf(s.now), 1), qty: 8 }] }),
    { type: 'CREATE_PO', input: { vendor: 'V-100006', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Bhosari', purchasingGroup: '001', items: [{ material: 'SF-2001', qty: 100, netPrice: 2600, sloc: 'RM01', deliveryDate: addDays(d0, 10), itemCategory: 'L' }] } },
    { type: 'CREATE_PR', material: 'RM-1001', qty: 60_000, deliveryDate: addDays(d0, 45), sloc: 'RM01', purchasingGroup: '001' },
    { type: 'CREATE_PR', material: 'RM-1002', qty: 300, deliveryDate: addDays(d0, 12), sloc: 'RM01', purchasingGroup: '001' },
    { type: 'CREATE_PO', input: { vendor: 'V-100003', currency: 'INR', incoterms: 'DAP', incotermsPlace: 'Pune', purchasingGroup: '001', items: [{ material: 'RM-1002', qty: 300, netPrice: 4850, sloc: 'RM01', deliveryDate: addDays(d0, 12) }] } },
    { type: 'ADVANCE', minutes: 24 * MIN_PER_DAY },
    (s) => ({ type: 'POST_GR', po: s.pos.find((p) => p.vendor === 'V-100001')!.number, item: 10, qty: 120_000, deliveryNoteQty: 120_000, batch: 'CELL2612A' }),
    (s) => ({ type: 'RECORD_RESULTS', lot: s.inspLots[0].number }),
    { type: 'ADVANCE', minutes: 13 * 60 },
    (s) => {
      const m = s.inbox.find((x) => x.kind === 'dc-invoice' && x.at <= s.now);
      return m?.data ? { type: 'POST_DC_INVOICE', input: { po: String(m.data.po), vendor: 'V-100007', invoiceDate: dateOf(s.now), reference: String(m.data.reference), freight: Number(m.data.freight), customs: Number(m.data.customs), grossAmount: Number(m.data.gross) } } : null;
    },
    { type: 'SET_SPEED', speed: 0 },
  ]);
}
