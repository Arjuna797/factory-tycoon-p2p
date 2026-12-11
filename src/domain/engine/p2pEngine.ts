import { produce, type Draft } from 'immer';
import type { GameState, InspectionLot, PoItem, PurchaseOrder, SampleResult, Shipment, Sloc, SupplierInvoice, VendorOpenItem } from '../documents/types';
import type { Command, DcInvoiceInput, InvoiceInput, PaymentRunParams, PoInput } from './commands';
import { commandTcode } from './commands';
import type { EngineEvent, StatusMessage } from './events';
import {
  type Ctx,
  type D,
  DomainError,
  assertPositiveQty,
  availableQty,
  changeStock,
  completeStep,
  docEvent,
  fail,
  getMaterial,
  getPo,
  getVendor,
  inventoryAccount,
  issueFifo,
  line,
  nextId,
  ok,
  postFi,
  postMatDoc,
  raiseAlert,
  sendInbox,
  tcodeUnlockedMessage,
  today,
  valueIn,
  valueOut,
  valuationRow,
} from './engineCore';
import { nextNumber } from './numberRange';
import { round2, formatInr } from './money';
import { addDays, dateOf, dayIndexOf, formatDate, formatGameDateTime, minutesAtDate, MIN_PER_DAY, MIN_PER_HOUR, yearOf } from './simClock';
import { gameConfig } from '@/config/gameConfig';
import { prices } from '@/config/prices';
import { tolerances } from '@/config/tolerances';
import { boms } from '../masterData/bom';
import { prValuationPriceInr, plannedDeliveryCosts, evaluateQuotes, findInfoRecord, poValueInr } from './pricing';
import { threeWayMatch } from './threeWayMatch';
import { proposePayments, termsFor } from './postingRules';
import { mrpProposals } from './mrp';
import { rand, randInt, randRange } from './rng';
import { rollDailyEvents, eventTexts } from './randomEvents';
import { isUnlocked, unlockChapter } from '../transactions/unlocks';
import { grirBalance } from './scoring';

export interface CommandResult {
  ok: boolean;
  state: GameState;
  events: EngineEvent[];
  message: StatusMessage;
}

const PALLET_SIZE = 4000;

/** The single entry point: validates a command against the current state and returns the new state plus events. */
export function execute(state: GameState, cmd: Command): CommandResult {
  const events: EngineEvent[] = [];
  let message: StatusMessage = { severity: 'info', text: '' };
  try {
    const next = produce(state, (draft) => {
      const ctx: Ctx = { d: draft, events };
      const tcode = commandTcode[cmd.type];
      if (tcode && !isUnlocked(tcode, draft.mode, draft.story.chapter)) fail(tcodeUnlockedMessage(tcode, unlockChapter[tcode] ?? 1));
      handle(ctx, cmd);
      if (ctx.message) message = ctx.message;
    });
    return { ok: true, state: next, events, message };
  } catch (e) {
    if (e instanceof DomainError) {
      const counted = produce(state, (d) => {
        if (cmd.type !== 'ADVANCE' && cmd.type !== 'VIEW') d.score.errors += 1;
      });
      return { ok: false, state: counted, events: [], message: { severity: 'error', text: e.message } };
    }
    throw e;
  }
}

function handle(ctx: Ctx, cmd: Command): void {
  switch (cmd.type) {
    case 'ADVANCE':
      return advance(ctx, cmd.minutes, cmd.realSeconds ?? 0);
    case 'SET_SPEED':
      ctx.d.speed = cmd.speed;
      return ok(ctx, cmd.speed === 0 ? 'Simulation paused' : `Simulation speed ${cmd.speed}×`, 'info');
    case 'VIEW':
      return view(ctx, cmd.tcode);
    case 'CREATE_PR':
      return createPr(ctx, cmd);
    case 'RELEASE_PR':
      return releasePr(ctx, cmd.number);
    case 'CREATE_RFQ':
      return createRfq(ctx, cmd.prNumber, cmd.vendors, cmd.deadline);
    case 'MAINTAIN_QUOTATION':
      return maintainQuotation(ctx, cmd.rfq, cmd.price, cmd.leadDays, cmd.incoterms);
    case 'SELECT_QUOTATION':
      return selectQuotation(ctx, cmd.rfq);
    case 'CREATE_PO':
      return createPo(ctx, cmd.input);
    case 'RELEASE_PO':
      return releasePo(ctx, cmd.number);
    case 'SEND_PO':
      return sendPo(ctx, cmd.number);
    case 'POST_GR':
      return postGr(ctx, cmd.po, cmd.item, cmd.qty, cmd.deliveryNoteQty, cmd.batch ?? '', cmd.deliveryNote ?? '');
    case 'RECORD_RESULTS':
      return recordResults(ctx, cmd.lot);
    case 'USAGE_DECISION':
      return usageDecision(ctx, cmd.lot, cmd.acceptedQty, cmd.rejectedQty);
    case 'RETURN_DELIVERY':
      return returnDelivery(ctx, cmd.po, cmd.item, cmd.qty, cmd.batch, cmd.reason);
    case 'POST_INVOICE':
      return postInvoice(ctx, cmd.input);
    case 'POST_DC_INVOICE':
      return postDcInvoice(ctx, cmd.input);
    case 'RELEASE_INVOICE':
      return releaseInvoice(ctx, cmd.number);
    case 'CLEAR_GRIR':
      return clearGrir(ctx, cmd.po);
    case 'PAYMENT_RUN':
      return paymentRun(ctx, cmd.params);
    case 'MANUAL_PAYMENT':
      return manualPayment(ctx, cmd.vendor, cmd.openItemIds);
    case 'CREATE_SA':
      return createSa(ctx, cmd.vendor, cmd.material, cmd.targetQty, cmd.validTo, cmd.netPrice);
    case 'MAINTAIN_SCHEDULE':
      return maintainSchedule(ctx, cmd.sa, cmd.lines);
    case 'POST_GR_SA':
      return postGrSa(ctx, cmd.sa, cmd.line, cmd.qty);
    case 'ERS_SETTLE':
      return ersSettle(ctx, cmd.vendor);
    case 'PROVIDE_COMPONENTS':
      return provideComponents(ctx, cmd.po);
    case 'POST_GR_SUBCON':
      return postGrSubcon(ctx, cmd.po, cmd.item, cmd.qty);
    case 'CREATE_SES':
      return createSes(ctx, cmd.po, cmd.item, cmd.valueInr, cmd.description);
    case 'MRP_RUN':
      return mrpRun(ctx);
    case 'MARK_READ': {
      const list = cmd.kind === 'alert' ? ctx.d.alerts : ctx.d.inbox;
      for (const x of list) if (!cmd.id || x.id === cmd.id) x.read = true;
      return;
    }
    case 'HINT_USED':
      ctx.d.score.hintsUsed += 1;
      return;
  }
}

// ═════════════════════════ Display transactions (Chapter 1 & reports) ═════════════════════════

const viewSteps: Record<string, string> = { MM03: '1.1', BP: '1.2', ME13: '1.3', ME03: '1.4', MMBE: '1.5', MD04: '2.2', ME23N: '4.4', ME2M: '4.4', FBL1N: '7.1', ME61: '10.3' };

function view(ctx: Ctx, tcode: string): void {
  const step = viewSteps[tcode];
  if (step === '4.4' && !ctx.d.story.storyPo) return;
  if (step) completeStep(ctx, step, false);
}

// ═════════════════════════ Requisitions ═════════════════════════

function createPr(ctx: Ctx, c: Extract<Command, { type: 'CREATE_PR' }>): void {
  const { d } = ctx;
  const m = getMaterial(d, c.material);
  assertPositiveQty(c.qty);
  if ((c.plant ?? '1000') !== gameConfig.plant) fail(`Plant ${c.plant} is not assigned to company code 1000. Use plant 1000.`);
  if (!c.deliveryDate || dayIndexOf(c.deliveryDate) < dayIndexOf(today(d))) fail('Delivery date must be today or later.');
  if (!['001', '002', '003'].includes(c.purchasingGroup)) fail('Purchasing group must be 001, 002 or 003 (F4).');
  const acct = c.accountAssignment ?? '';
  const cat = c.itemCategory ?? '';
  if (m.type === 'FERT') fail(`${m.id} is a finished product made in-house — it cannot be requisitioned.`);
  if (!m.stocked && acct !== 'K') fail(`${m.id} is not stock-managed: enter account assignment category K and cost centre 4100.`);
  if (acct === 'K') {
    if (c.costCenter !== '4100') fail('Account assignment K requires cost centre 4100 (Assembly).');
    if (d.mode === 'story' && d.story.chapter < 10) fail(tcodeUnlockedMessage('Account assignment K', 10));
  }
  if (m.type === 'DIEN' && cat !== 'D') fail('Services need item category D.');
  if (m.stocked && !c.sloc) fail('Storage location is required for stock material (RM01, LN01 or FG01).');
  const price = prValuationPriceInr(d as GameState, m.id);
  const value = round2(price * c.qty);
  const releaseRequired = value > gameConfig.releaseThresholdInr;
  const number = nextNumber(d.counters, 'PR');
  d.prs.push({
    number, item: 10, material: m.id, description: m.description, qty: c.qty, unit: m.baseUnit, deliveryDate: c.deliveryDate,
    plant: gameConfig.plant, sloc: acct === 'K' ? '' : c.sloc, purchasingGroup: c.purchasingGroup, valuationPriceInr: price,
    accountAssignment: acct, costCenter: c.costCenter ?? '', itemCategory: cat, releaseRequired, released: !releaseRequired,
    status: releaseRequired ? 'open' : 'released', createdAt: d.now, createdBy: 'player', rfqNumbers: [],
  });
  docEvent(ctx, 'PR', number, 'control', 'purchasing', `PR ${number}`);
  if (m.id === 'RM-1001') completeStep(ctx, '2.3');
  ok(ctx, `Purchase requisition ${number} created${releaseRequired ? ` — value ${formatInr(value, { compact: true })} needs release (ME54N)` : ''}`);
}

function releasePr(ctx: Ctx, number: string): void {
  const { d } = ctx;
  const pr = d.prs.find((p) => p.number === number) ?? fail(`Purchase requisition ${number} does not exist.`);
  if (pr.released) fail(`Purchase requisition ${number} is already released.`);
  pr.released = true;
  pr.status = 'released';
  if (pr.material === 'RM-1001') completeStep(ctx, '2.4');
  ok(ctx, `Purchase requisition ${number} released — it can now be converted to an RFQ or PO`);
}

// ═════════════════════════ Sourcing: RFQ → Quotation → Comparison ═════════════════════════

function createRfq(ctx: Ctx, prNumber: string, vendors: string[], deadline: string): void {
  const { d } = ctx;
  const pr = d.prs.find((p) => p.number === prNumber) ?? fail(`Purchase requisition ${prNumber} does not exist.`);
  if (!pr.released) fail(`PR ${prNumber} is not released. Release it in ME54N first.`);
  if (pr.status === 'ordered') fail(`PR ${prNumber} has already been converted to PO ${pr.poNumber}.`);
  const unique = [...new Set(vendors)];
  if (unique.length === 0) fail('Select at least one vendor for the RFQ.');
  if (!deadline || dayIndexOf(deadline) <= dayIndexOf(today(d))) fail('Quotation deadline must be in the future.');
  const created: string[] = [];
  for (const v of unique) {
    getVendor(d, v);
    if (!findInfoRecord(d as GameState, v, pr.material) && !d.sourceList.some((s) => s.material === pr.material && s.vendor === v)) fail(`Vendor ${v} is not a known source for ${pr.material} (no info record or source-list entry).`);
    if (d.rfqs.some((r) => r.prNumber === prNumber && r.vendor === v && r.status !== 'rejected')) fail(`An RFQ for PR ${prNumber} has already been sent to ${v}.`);
    const number = nextNumber(d.counters, 'RFQ');
    const replyAt = d.now + gameConfig.quoteReplyDays * MIN_PER_DAY + (v === 'V-100002' ? 6 * MIN_PER_HOUR : 0);
    d.rfqs.push({ number, prNumber, vendor: v, material: pr.material, qty: pr.qty, deadline, createdAt: d.now, replyAt, replyReceived: false, status: 'sent' });
    pr.rfqNumbers.push(number);
    created.push(number);
    docEvent(ctx, 'RFQ', number, 'purchasing', 'sourcing', `RFQ → ${v}`);
  }
  pr.status = 'rfq';
  if (pr.material === 'RM-1001' && d.rfqs.filter((r) => r.prNumber === prNumber).length >= 2) completeStep(ctx, '3.1');
  ok(ctx, `RFQ${created.length > 1 ? 's' : ''} ${created.join(', ')} sent — replies expected in about ${gameConfig.quoteReplyDays} game days`);
}

function maintainQuotation(ctx: Ctx, rfqNo: string, price: number, leadDays: number, incoterms: string): void {
  const { d } = ctx;
  const rfq = d.rfqs.find((r) => r.number === rfqNo) ?? fail(`RFQ ${rfqNo} does not exist.`);
  if (!rfq.replyReceived) fail(`Vendor ${rfq.vendor} has not replied yet — reply expected ${formatGameDateTime(rfq.replyAt)}. Fast-forward the clock.`);
  if (!(price > 0)) fail('Enter the quoted net price (greater than zero).');
  if (!(leadDays > 0)) fail('Enter the quoted delivery time in days.');
  if (!incoterms) fail('Enter the Incoterms from the quotation.');
  const v = getVendor(d, rfq.vendor);
  rfq.quotation = { price: round2(price * 10000) / 10000, currency: v.currency, leadDays, incoterms, enteredAt: d.now };
  rfq.status = 'quoted';
  const siblings = d.rfqs.filter((r) => r.prNumber === rfq.prNumber);
  if (rfq.material === 'RM-1001' && siblings.length >= 2 && siblings.every((r) => r.quotation)) completeStep(ctx, '3.2');
  ok(ctx, `Quotation for RFQ ${rfqNo} saved: ${v.currency} ${price} per unit, ${leadDays} days, ${incoterms}`);
}

function selectQuotation(ctx: Ctx, rfqNo: string): void {
  const { d } = ctx;
  const win = d.rfqs.find((r) => r.number === rfqNo) ?? fail(`RFQ ${rfqNo} does not exist.`);
  if (!win.quotation) fail(`RFQ ${rfqNo} has no quotation yet — maintain it in ME47.`);
  const siblings = d.rfqs.filter((r) => r.prNumber === win.prNumber);
  const ranking = evaluateQuotes(d as GameState, siblings as GameState['rfqs']);
  for (const r of siblings) {
    if (r.number === rfqNo) r.status = 'accepted';
    else if (r.status !== 'rejected') {
      r.status = 'rejected';
      sendInbox(ctx, { at: d.now, from: 'Purchasing (system output)', subject: `Rejection letter sent to ${r.vendor}`, body: `RFQ ${r.number} was not accepted. Output type ABSA printed and sent.`, kind: 'info', ref: r.number });
    }
  }
  const rec = d.infoRecords.find((i) => i.vendor === win.vendor && i.material === win.material);
  if (rec) {
    rec.price = win.quotation.price;
    rec.plannedDeliveryDays = win.quotation.leadDays;
  }
  d.story.bestQuoteChosen = ranking[0]?.rfq === rfqNo;
  if (win.material === 'RM-1001') completeStep(ctx, '3.3');
  ok(ctx, `Quotation ${rfqNo} (${win.vendor}) accepted — info record updated, rejection output created for the others`);
}

// ═════════════════════════ Purchase orders ═════════════════════════

function createPo(ctx: Ctx, input: PoInput): void {
  const { d } = ctx;
  const v = getVendor(d, input.vendor);
  if (input.currency !== v.currency) fail(`Vendor ${v.id} invoices in ${v.currency}; the PO currency must be ${v.currency}.`);
  if (!input.items.length) fail('Enter at least one PO item.');
  if (!['001', '002', '003'].includes(input.purchasingGroup)) fail('Purchasing group must be 001, 002 or 003.');
  const items: PoItem[] = [];
  const components: PurchaseOrder['components'] = [];
  input.items.forEach((ii, idx) => {
    const m = getMaterial(d, ii.material);
    assertPositiveQty(ii.qty);
    if (!(ii.netPrice > 0)) fail(`Item ${(idx + 1) * 10}: enter a net price greater than zero.`);
    const cat = ii.itemCategory ?? '';
    const acct = ii.accountAssignment ?? '';
    if (d.mode === 'story' && cat === 'L' && d.story.chapter < 9) fail(tcodeUnlockedMessage('Item category L (subcontracting)', 9));
    if (d.mode === 'story' && (cat === 'D' || acct === 'K') && d.story.chapter < 10) fail(tcodeUnlockedMessage('Account-assigned and service items', 10));
    if (m.type === 'FERT') fail(`${m.id} is produced in-house and cannot be purchased.`);
    if (m.type === 'HALB' && cat !== 'L') fail(`${m.id} is semi-finished: buy it only as a subcontracting item (category L).`);
    if (cat === 'L' && !boms[m.id]) fail(`No BOM for ${m.id}: subcontracting needs components to provide.`);
    if (m.type === 'DIEN' && cat !== 'D') fail('Services require item category D.');
    if (!m.stocked && acct !== 'K') fail(`${m.id} is not stock-managed: use account assignment K with cost centre 4100.`);
    if (acct === 'K' && ii.costCenter !== '4100') fail('Account assignment K requires cost centre 4100.');
    if (m.stocked && acct !== 'K' && !ii.sloc) fail(`Item ${(idx + 1) * 10}: storage location is required.`);
    const srcs = d.sourceList.filter((s) => s.material === m.id && !s.blocked);
    if (srcs.length && !srcs.some((s) => s.vendor === v.id)) fail(`No source of supply: ${v.id} is not in the source list for ${m.id}. Maintain the source list (ME01) or choose ${srcs.map((s) => s.vendor).join(' / ')}.`);
    if (ii.prNumber) {
      const pr = d.prs.find((p) => p.number === ii.prNumber) ?? fail(`PR ${ii.prNumber} does not exist.`);
      if (!pr.released) fail(`PR ${pr.number} is not released (ME54N).`);
      if (pr.status === 'ordered') fail(`PR ${pr.number} is already converted to PO ${pr.poNumber}.`);
      if (pr.material !== m.id) fail(`PR ${pr.number} is for ${pr.material}, not ${m.id}.`);
    }
    if (ii.rfqNumber) {
      const rfq = d.rfqs.find((r) => r.number === ii.rfqNumber) ?? fail(`RFQ ${ii.rfqNumber} does not exist.`);
      if (rfq.status !== 'accepted') fail(`Quotation ${rfq.number} was not accepted in ME49.`);
      if (rfq.vendor !== v.id) fail(`Quotation ${rfq.number} belongs to ${rfq.vendor}, not ${v.id}.`);
    }
    const item = (idx + 1) * 10;
    items.push({
      item, material: m.id, description: m.description, qty: ii.qty, unit: m.baseUnit, netPrice: round2(ii.netPrice * 10000) / 10000, currency: input.currency,
      sloc: acct === 'K' || cat === 'D' ? '' : ii.sloc, deliveryDate: ii.deliveryDate || addDays(today(d), m.plannedDeliveryDays), itemCategory: cat, accountAssignment: acct,
      costCenter: ii.costCenter ?? '', prNumber: ii.prNumber, rfqNumber: ii.rfqNumber, grBasedIv: input.grBasedIv ?? true,
      grQty: 0, returnedQty: 0, invoicedQty: 0, sesValue: 0, deliveryCompleted: false,
    });
    if (cat === 'L') for (const b of boms[m.id]) components.push({ item, material: b.component, qty: b.qty * ii.qty, providedQty: 0, consumedQty: 0 });
  });
  const conditions: PurchaseOrder['conditions'] = items.map((i) => ({ type: 'PB00' as const, label: `Gross price item ${i.item}`, amount: round2(i.qty * i.netPrice), currency: input.currency }));
  if (v.country !== 'IN') {
    const fwd = input.forwarder ?? '';
    if (!(input.freightInr && input.freightInr > 0) || !(input.customsInr && input.customsInr > 0)) fail('Import PO: planned delivery costs are missing — add freight (FRB1) and customs duty (ZCUS) conditions.');
    if (fwd !== 'V-100007') fail('Import PO: freight and customs must be assigned to the forwarder V-100007 (BlueWave Logistics).');
    conditions.push({ type: 'FRB1', label: 'Freight (value)', amount: round2(input.freightInr), currency: 'INR', vendor: fwd });
    conditions.push({ type: 'ZCUS', label: 'Customs duty (illustrative)', amount: round2(input.customsInr), currency: 'INR', vendor: fwd });
  }
  const number = nextNumber(d.counters, 'PO');
  const po: PurchaseOrder = {
    number, kind: 'NB', vendor: v.id, currency: input.currency, exchangeRate: input.currency === 'USD' ? d.usdInr : 1, incoterms: input.incoterms || v.incoterms,
    incotermsPlace: input.incotermsPlace, paymentTerms: input.paymentTerms ?? v.paymentTerms, purchasingGroup: input.purchasingGroup, items, conditions,
    createdAt: d.now, releaseRequired: false, released: true, outputSent: false, acknowledged: false, ers: v.ers, components, closed: false,
  };
  po.releaseRequired = poValueInr(po) > gameConfig.releaseThresholdInr;
  po.released = !po.releaseRequired;
  d.pos.push(po);
  for (const it of items) {
    if (!it.prNumber) continue;
    const pr = d.prs.find((p) => p.number === it.prNumber);
    if (pr) {
      pr.status = 'ordered';
      pr.poNumber = number;
    }
  }
  docEvent(ctx, 'PO', number, 'purchasing', 'sourcing', `PO ${number}`);
  const first = items[0];
  if (first.material === 'RM-1001' && first.itemCategory === '' && v.country === 'CN' && !d.story.storyPo && d.mode === 'story' && d.story.chapter === 4) {
    d.story.storyPo = number;
    completeStep(ctx, '4.1');
  }
  if (first.itemCategory === 'L') completeStep(ctx, '9.1');
  ok(ctx, `Purchase order ${number} created — ${formatInr(poValueInr(po), { compact: true })}${po.releaseRequired ? ', release required (ME29N)' : ''}. No FI posting: a PO is a commitment, not a liability`);
}

function releasePo(ctx: Ctx, number: string): void {
  const po = getPo(ctx.d, number);
  if (!po.releaseRequired || po.released) fail(`PO ${number} does not require release or is already released.`);
  po.released = true;
  if (number === ctx.d.story.storyPo) completeStep(ctx, '4.2');
  ok(ctx, `Purchase order ${number} released — output can now be transmitted (ME9F)`);
}

function newShipment(ctx: Ctx, po: Draft<PurchaseOrder>, kind: Shipment['kind'], qty: number, departAt: number, portAt: number, arriveAt: number): void {
  const { d } = ctx;
  d.shipments.push({ id: nextId(d, 'SHP', 'SHP'), po: po.number, vendor: po.vendor, kind, mode: kind === 'import' ? 'sea' : 'road', qty, departAt, portAt, arriveAt, stage: 'preparing', delayDays: 0, events: [] });
}

function sendPo(ctx: Ctx, number: string): void {
  const { d } = ctx;
  const po = getPo(d, number);
  if (po.kind === 'LP') fail('Scheduling agreements are transmitted with their delivery schedules (ME38).');
  if (po.releaseRequired && !po.released) fail(`PO ${number} is not released — approve it in ME29N first.`);
  if (po.outputSent) fail(`Output for PO ${number} has already been sent.`);
  po.outputSent = true;
  const v = getVendor(d, po.vendor);
  const qty = po.items.reduce((s, i) => s + i.qty, 0);
  const item = po.items[0];
  if (v.country !== 'IN') {
    const departAt = d.now + gameConfig.vendorPrepDays * MIN_PER_DAY;
    const portAt = departAt + gameConfig.voyageDays * MIN_PER_DAY;
    newShipment(ctx, po, 'import', qty, departAt, portAt, portAt + gameConfig.roadDaysFromPort * MIN_PER_DAY);
    if (d.mode === 'story' && number === d.story.storyPo) {
      d.priceFactor[po.vendor] = 1 + 0.06 / 2.1;
      d.events.push({ id: nextId(d, 'EVT', 'EV'), at: departAt + 8 * MIN_PER_DAY, kind: 'fxMove', applied: false, payload: { rate: 84.1 } });
      d.events.push({ id: nextId(d, 'EVT', 'EV'), at: departAt + 10 * MIN_PER_DAY, kind: 'portCongestion', applied: false, payload: { days: 2 } });
      d.nextLotDefects = 1;
      sendInbox(ctx, { at: d.now + 6 * MIN_PER_HOUR, from: v.name, subject: 'Notice: lithium carbonate surcharge', body: 'Due to raw-material costs, cells shipped from December will be invoiced at USD 2.16 per cell. We apologise for the short notice.', kind: 'info', ref: number });
    }
  } else if (item.itemCategory === 'L') {
    // Subcontracting: packs come back after components are provided (ME2O / 541).
  } else if (item.itemCategory === 'D') {
    newShipment(ctx, po, 'service', 1, d.now, d.now, d.now + 2 * MIN_PER_DAY);
  } else {
    const lead = Math.max(2, findInfoRecord(d as GameState, po.vendor, item.material)?.plannedDeliveryDays ?? gameConfig.domesticLeadDays);
    newShipment(ctx, po, 'domestic', qty, d.now + MIN_PER_DAY, d.now + MIN_PER_DAY, d.now + lead * MIN_PER_DAY);
  }
  sendInbox(ctx, { at: d.now + 4 * MIN_PER_HOUR, from: v.name, subject: `Order acknowledgement — PO ${number}`, body: `We confirm your purchase order ${number}. ${v.country !== 'IN' ? `Goods will be ready for loading at the port of Shenzhen in ${gameConfig.vendorPrepDays} days (FOB).` : 'Delivery as per the requested date.'}`, kind: 'ack', ref: number });
  docEvent(ctx, 'PO', number, 'purchasing', 'sourcing', `Output → ${po.vendor}`);
  if (number === d.story.storyPo) completeStep(ctx, '4.3');
  ok(ctx, `Output for PO ${number} transmitted to ${v.name} (status: sent)`);
}

// ═════════════════════════ Goods receipt & quality ═════════════════════════

function generateSamples(ctx: Ctx, pallets: number, defectivePallets: number[]): SampleResult[] {
  const h = ctx.d;
  const out: SampleResult[] = [];
  for (let i = 0; i < 10; i++) {
    const pallet = Math.min(pallets, Math.floor(((i + 0.5) * pallets) / 10) + 1);
    const bad = defectivePallets.includes(pallet);
    out.push({
      sample: i + 1,
      pallet,
      voltage: round2(bad ? randRange(h, 3.52, 3.57) : randRange(h, 3.6, 3.68)),
      resistanceMOhm: round2(bad ? randRange(h, 36, 46) : randRange(h, 14, 21)),
      capacityAh: round2(bad ? randRange(h, 4.6, 4.78) : randRange(h, 4.92, 5.08)),
      pass: !bad,
    });
  }
  return out;
}

export const inspectionSpec = { voltageMin: 3.55, voltageMax: 3.7, resistanceMax: 25, capacityMin: 4.85 };

function openShipment(d: D, po: string): Draft<Shipment> | undefined {
  return d.shipments.find((s) => s.po === po && s.stage !== 'received');
}

function scheduleVendorInvoice(ctx: Ctx, po: Draft<PurchaseOrder>, qty: number, delayMinutes: number): void {
  const { d } = ctx;
  const v = getVendor(d, po.vendor);
  const item = po.items[0];
  const factor = d.priceFactor[po.vendor] ?? 1;
  const unit = round2(item.netPrice * factor * 10000) / 10000;
  const net = round2(qty * unit);
  const tax = v.country === 'IN' ? round2(net * prices.gstPct) : 0;
  const ref = `${v.id.slice(-3)}/INV/${dateOf(d.now).slice(2, 7).replace('-', '')}/${String(randInt(d, 100, 999))}`;
  sendInbox(ctx, {
    at: d.now + delayMinutes, from: v.name, subject: `Invoice ${ref} for PO ${po.number}`,
    body: `Please find our invoice for ${qty.toLocaleString('en-IN')} ${item.unit} of ${item.description} at ${po.currency} ${unit} per unit.${tax ? ` GST 18%: ₹${tax.toLocaleString('en-IN')}.` : ''} Total ${po.currency} ${(net + tax).toLocaleString('en-IN', { minimumFractionDigits: 2 })}.`,
    kind: 'invoice', ref: po.number,
    data: { po: po.number, poItem: item.item, qty, unitPrice: unit, net, tax, gross: round2(net + tax), reference: ref, invoiceDate: dateOf(d.now + delayMinutes), currency: po.currency },
  });
}

function postGr(ctx: Ctx, poNo: string, itemNo: number, qty: number, deliveryNoteQty: number, batchIn: string, deliveryNote: string): void {
  const { d } = ctx;
  const po = getPo(d, poNo);
  if (po.kind === 'LP') fail('This is a scheduling agreement: choose "GR for scheduling agreement" in MIGO.');
  const it = po.items.find((i) => i.item === itemNo) ?? fail(`Item ${itemNo} does not exist in PO ${poNo}.`);
  if (it.itemCategory === 'L') fail('Subcontracting item: receive it with "GR for subcontracting" (101 + 543).');
  if (it.itemCategory === 'D') fail('Services are confirmed with a service entry sheet (ML81N), not a goods receipt.');
  if (po.releaseRequired && !po.released) fail(`PO ${poNo} is not released (ME29N).`);
  if (!po.outputSent) fail(`PO ${poNo} was never transmitted to the vendor (ME9F) — there is nothing to receive.`);
  const shp = openShipment(d, poNo) ?? fail(`No open inbound delivery for PO ${poNo}. Everything ordered has already been received.`);
  if (shp.stage !== 'gate') fail(`Goods have not arrived yet — shipment ${shp.id} is at stage "${shp.stage}", ETA ${formatGameDateTime(shp.arriveAt)}. Fast-forward the clock.`);
  assertPositiveQty(qty);
  const tol = tolerances[d.difficulty];
  const open = it.qty - (it.grQty - it.returnedQty);
  if (qty > open * (1 + tol.overDeliveryPct) + 1e-9) fail(`Over-delivery tolerance exceeded: open quantity ${open.toLocaleString('en-IN')}, tolerance ${(tol.overDeliveryPct * 100).toFixed(0)}%. Receive at most ${Math.floor(open * (1 + tol.overDeliveryPct)).toLocaleString('en-IN')}.`);
  const m = getMaterial(d, it.material);
  const batch = m.batchManaged ? batchIn.trim().toUpperCase() : '';
  if (m.batchManaged && !/^[A-Z0-9]{4,10}$/.test(batch)) fail(`${m.id} is batch-managed: enter a batch (4–10 letters/digits, e.g. CELL2612A).`);
  const isK = it.accountAssignment === 'K';
  const rate = po.currency === 'USD' ? po.exchangeRate : 1;
  const goods = round2(qty * it.netPrice * rate);
  const dc = plannedDeliveryCosts(po as PurchaseOrder, it as PoItem, qty);
  const stockType = m.qiOnGr ? 'QI' : 'UNR';
  const sloc = (it.sloc || 'RM01') as Sloc;
  if (!isK) {
    changeStock(ctx, { material: m.id, sloc, batch, type: stockType }, qty);
    valueIn(d, m.id, qty, goods + dc.freight + dc.customs);
  }
  const fiLines = isK
    ? [line('COSTCENTER_EXP', 'D', goods, `GR ${m.id} → cost centre 4100`, { costCenter: '4100', po: poNo, material: m.id }), line('GRIR', 'C', goods, 'GR/IR clearing', { po: poNo, material: m.id })]
    : [
        line(inventoryAccount(d, m.id), 'D', goods + dc.freight + dc.customs, `GR ${m.id} at PO price + delivery costs`, { material: m.id, po: poNo }),
        line('GRIR', 'C', goods, 'GR/IR clearing (goods)', { po: poNo, material: m.id }),
        line('FREIGHT_CLR', 'C', dc.freight, 'Planned freight (FRB1)', { po: poNo, vendor: 'V-100007' }),
        line('CUSTOMS_CLR', 'C', dc.customs, 'Planned customs (ZCUS)', { po: poNo, vendor: 'V-100007' }),
      ];
  const fiDoc = postFi(ctx, 'WE', 'MIGO 101', poNo, fiLines);
  const doc = postMatDoc(ctx, `GR for PO ${poNo}`, [{ material: m.id, qty, movementType: '101', sloc: isK ? '' : sloc, batch, stockType: isK ? '' : stockType, po: poNo, poItem: itemNo, valueInr: goods, costCenter: isK ? '4100' : undefined }], deliveryNote);
  doc.fiDoc = fiDoc;
  it.grQty += qty;
  it.deliveryCompleted = qty >= open * (1 - tol.underDeliveryPct);
  if (it.deliveryCompleted || po.items.every((x) => x.grQty > 0)) shp.stage = 'received';
  const st = d.vendorStats[po.vendor];
  st.deliveries += 1;
  if (dayIndexOf(today(d)) <= dayIndexOf(it.deliveryDate)) st.onTime += 1;
  const kind = shp.kind === 'import' ? 'import' : 'domestic';
  ctx.events.push({ type: 'TruckUnloaded', ref: poNo, pallets: Math.max(1, Math.ceil(qty / PALLET_SIZE)), kind });
  docEvent(ctx, 'GR', doc.number, 'dock', isK ? 'finance' : 'store', `GR ${doc.number}`);
  let lotNo = '';
  if (m.qiOnGr) {
    const pallets = Math.max(1, Math.ceil(qty / PALLET_SIZE));
    const defects: number[] = [];
    for (let i = 0; i < d.nextLotDefects; i++) defects.push(d.mode === 'story' ? Math.min(pallets, 17) : randInt(d, 1, pallets));
    d.nextLotDefects = 0;
    if (rand(d) < (po.vendor === 'V-100002' ? 0.12 : 0.02) && d.mode !== 'story') defects.push(randInt(d, 1, pallets));
    // Make sure at least one sampled pallet reveals a planted defect.
    const sampled = Array.from({ length: 10 }, (_, i) => Math.min(pallets, Math.floor(((i + 0.5) * pallets) / 10) + 1));
    const visible = defects.map((p) => sampled.reduce((best, s) => (Math.abs(s - p) < Math.abs(best - p) ? s : best), sampled[0]));
    lotNo = nextNumber(d.counters, 'INSPLOT');
    const lot: InspectionLot = { number: lotNo, material: m.id, batch, po: poNo, matDoc: doc.number, qty, pallets, createdAt: d.now, samples: generateSamples(ctx, pallets, visible), resultsRecorded: false, returnedQty: 0 };
    d.inspLots.push(lot);
    docEvent(ctx, 'QI', lotNo, 'dock', 'quality', `Inspection lot ${lotNo}`);
  } else {
    scheduleVendorInvoice(ctx, po, qty, MIN_PER_DAY);
  }
  if (po.conditions.some((c) => c.type === 'FRB1')) {
    const fr = round2(dc.freight);
    const cu = round2(dc.customs);
    sendInbox(ctx, { at: d.now + 12 * MIN_PER_HOUR, from: 'BlueWave Logistics', subject: `Freight & customs invoice for PO ${poNo}`, body: `Ocean freight Shenzhen → Nhava Sheva and road haulage to Pune: ₹${fr.toLocaleString('en-IN')}. Customs duty paid on your behalf: ₹${cu.toLocaleString('en-IN')}.`, kind: 'dc-invoice', ref: poNo, data: { po: poNo, freight: fr, customs: cu, gross: round2(fr + cu), reference: `BWL/${dateOf(d.now).slice(2, 7).replace('-', '')}/${randInt(d, 1000, 9999)}`, invoiceDate: dateOf(d.now + 12 * MIN_PER_HOUR) } });
  }
  if (poNo === d.story.storyPo) completeStep(ctx, '5.1');
  checkReorder(ctx);
  const noteWarn = deliveryNoteQty && deliveryNoteQty !== qty ? ` Delivery note said ${deliveryNoteQty.toLocaleString('en-IN')} — difference recorded.` : '';
  ok(ctx, `Material document ${doc.number} posted${m.qiOnGr ? ` to quality-inspection stock; inspection lot ${lotNo} created` : isK ? ' to cost centre 4100 (no stock)' : ''}.${noteWarn}`, noteWarn ? 'warning' : 'success');
}

function recordResults(ctx: Ctx, lotNo: string): void {
  const lot = ctx.d.inspLots.find((l) => l.number === lotNo) ?? fail(`Inspection lot ${lotNo} does not exist.`);
  if (lot.resultsRecorded) fail(`Results for lot ${lotNo} are already recorded.`);
  lot.resultsRecorded = true;
  ctx.events.push({ type: 'InspectionResults', lot: lotNo, results: lot.samples.map((s) => s.pass) });
  if (lot.po === ctx.d.story.storyPo) completeStep(ctx, '5.2');
  const failed = lot.samples.filter((s) => !s.pass);
  ok(ctx, failed.length ? `Results recorded: ${failed.length} sample(s) out of specification (pallet ${[...new Set(failed.map((f) => f.pallet))].join(', ')})` : 'Results recorded: all samples within specification', failed.length ? 'warning' : 'success');
}

function usageDecision(ctx: Ctx, lotNo: string, accepted: number, rejected: number): void {
  const { d } = ctx;
  const lot = d.inspLots.find((l) => l.number === lotNo) ?? fail(`Inspection lot ${lotNo} does not exist.`);
  if (!lot.resultsRecorded) fail('Record the inspection results (QA32) before making the usage decision.');
  if (lot.decision) fail(`Usage decision for lot ${lotNo} has already been made.`);
  if (accepted < 0 || rejected < 0 || !Number.isInteger(accepted) || !Number.isInteger(rejected)) fail('Quantities must be whole, non-negative numbers.');
  if (accepted + rejected !== lot.qty) fail(`Accepted + rejected must equal the lot quantity ${lot.qty.toLocaleString('en-IN')}.`);
  const items = [];
  if (accepted > 0) {
    changeStock(ctx, { material: lot.material, sloc: 'RM01', batch: lot.batch, type: 'QI' }, -accepted);
    changeStock(ctx, { material: lot.material, sloc: 'RM01', batch: lot.batch, type: 'UNR' }, accepted);
    items.push({ material: lot.material, qty: accepted, movementType: '321' as const, sloc: 'RM01' as const, batch: lot.batch, stockType: 'UNR' as const, valueInr: 0, text: 'QI → unrestricted' });
  }
  if (rejected > 0) {
    changeStock(ctx, { material: lot.material, sloc: 'RM01', batch: lot.batch, type: 'QI' }, -rejected);
    changeStock(ctx, { material: lot.material, sloc: 'RM01', batch: lot.batch, type: 'BLK' }, rejected);
    items.push({ material: lot.material, qty: rejected, movementType: '350' as const, sloc: 'RM01' as const, batch: lot.batch, stockType: 'BLK' as const, valueInr: 0, text: 'QI → blocked' });
  }
  postMatDoc(ctx, `Usage decision lot ${lotNo}`, items);
  lot.decision = { code: rejected === 0 ? 'A' : accepted === 0 ? 'R' : 'P', acceptedQty: accepted, rejectedQty: rejected, decidedAt: d.now };
  const po = d.pos.find((p) => p.number === lot.po);
  if (po) {
    const st = d.vendorStats[po.vendor];
    st.lotsInspected += 1;
    st.qtyAccepted += accepted;
    st.qtyRejected += rejected;
    if (rejected === 0) scheduleVendorInvoice(ctx, po, lot.qty, 6 * MIN_PER_HOUR);
  }
  ctx.events.push({ type: 'UsageDecision', lot: lotNo, accepted, rejected });
  if (lot.po === d.story.storyPo) completeStep(ctx, '5.3');
  checkReorder(ctx);
  ok(ctx, `Usage decision saved: ${accepted.toLocaleString('en-IN')} accepted to unrestricted (321)${rejected ? `, ${rejected.toLocaleString('en-IN')} blocked (350) — return them with MIGO 122` : ''}. No accounting entry.`);
}

function returnDelivery(ctx: Ctx, poNo: string, itemNo: number, qty: number, batch: string, reason: string): void {
  const { d } = ctx;
  const po = getPo(d, poNo);
  const it = po.items.find((i) => i.item === itemNo) ?? fail(`Item ${itemNo} does not exist in PO ${poNo}.`);
  assertPositiveQty(qty);
  if (!reason) fail('Enter a return reason (e.g. 0001 Poor quality).');
  const blocked = availableQty(d, it.material, { sloc: 'RM01', type: 'BLK', batch });
  if (qty > blocked) fail(`Only ${blocked.toLocaleString('en-IN')} units of batch ${batch || '—'} are in blocked stock.`);
  if (qty > it.grQty - it.returnedQty) fail('Cannot return more than was received.');
  const rate = po.currency === 'USD' ? po.exchangeRate : 1;
  const value = round2(qty * it.netPrice * rate);
  changeStock(ctx, { material: it.material, sloc: 'RM01', batch, type: 'BLK' }, -qty);
  const val = valuationRow(d, it.material);
  val.qty -= qty;
  val.valueInr = round2(val.valueInr - value);
  const fiDoc = postFi(ctx, 'WE', 'MIGO 122', poNo, [line('GRIR', 'D', value, 'Return delivery — reverse GR/IR', { po: poNo, material: it.material }), line(inventoryAccount(d, it.material), 'C', value, 'Return delivery to vendor', { po: poNo, material: it.material })]);
  const doc = postMatDoc(ctx, `Return to vendor — ${reason}`, [{ material: it.material, qty, movementType: '122', sloc: 'RM01', batch, stockType: 'BLK', po: poNo, poItem: itemNo, valueInr: value }]);
  doc.fiDoc = fiDoc;
  it.returnedQty += qty;
  const lot = d.inspLots.find((l) => l.po === poNo && l.batch === batch);
  if (lot) {
    lot.returnedQty += qty;
    if (lot.decision && lot.returnedQty >= lot.decision.rejectedQty) scheduleVendorInvoice(ctx, po, it.grQty - it.returnedQty, 6 * MIN_PER_HOUR);
  }
  d.score.rejectedHandled += 1;
  d.vendorStats[po.vendor].serviceScore = Math.max(40, d.vendorStats[po.vendor].serviceScore - 5);
  ctx.events.push({ type: 'ReturnDelivery', po: poNo, qty });
  docEvent(ctx, 'GR', doc.number, 'dock', 'sourcing', `Return ${doc.number}`);
  if (poNo === d.story.storyPo) completeStep(ctx, '5.4');
  ok(ctx, `Return delivery ${doc.number} posted (122): ${qty.toLocaleString('en-IN')} units back to ${po.vendor}; GR/IR reversed by ${formatInr(value)}`);
}

// ═════════════════════════ Invoice verification ═════════════════════════

function createOpenItem(ctx: Ctx, vendor: string, invoice: string, fiDoc: string, amountInr: number, invoiceDate: string, reference: string, po: string, blocked: boolean): string {
  const { d } = ctx;
  const v = getVendor(d, vendor);
  const t = termsFor(invoiceDate, v.paymentTerms);
  const id = `OI-${invoice}`;
  const oi: VendorOpenItem = { id, vendor, invoice, fiDoc, amountInr: round2(amountInr), baselineDate: invoiceDate, dueDate: t.dueDate, discountDate: t.discountDate, discountPct: t.discountPct, blocked, cleared: false, reference, po };
  d.openItems.push(oi);
  return id;
}

function postInvoice(ctx: Ctx, input: InvoiceInput): void {
  const { d } = ctx;
  const po = getPo(d, input.po);
  const v = getVendor(d, po.vendor);
  if (po.ers) fail(`Vendor ${v.id} is flagged for Evaluated Receipt Settlement — invoices are created automatically with MRRL.`);
  if (!input.reference.trim()) fail('Enter the vendor\'s invoice reference.');
  if (d.invoices.some((i) => i.vendor === v.id && i.reference === input.reference.trim() && !i.creditMemo === !input.creditMemo)) fail(`Duplicate invoice check: reference ${input.reference} from ${v.id} is already posted.`);
  if (!input.invoiceDate || dayIndexOf(input.invoiceDate) > dayIndexOf(today(d))) fail('Invoice date cannot be in the future.');
  if (!input.items.length) fail('Select at least one PO item.');
  const sum = round2(input.items.reduce((s, i) => s + i.amount, 0) + input.taxAmount);
  const diff = round2(input.grossAmount - sum);
  if (Math.abs(diff) > 0.01) fail(`Balance is not zero (difference ${po.currency} ${diff.toFixed(2)}). The gross amount must equal item amounts + tax.`);
  const rateNow = po.currency === 'USD' ? d.usdInr : 1;
  const poRate = po.currency === 'USD' ? po.exchangeRate : 1;
  const sign = input.creditMemo ? -1 : 1;
  const tol = tolerances[d.difficulty];
  let match: SupplierInvoice['match'] = [];
  let blockReasons: string[] = [];
  if (!input.creditMemo) {
    const res = threeWayMatch(po as PurchaseOrder, input.items, tol, poRate);
    if (res.errors.length) fail(res.errors[0]);
    match = res.lines;
    blockReasons = res.blockReasons;
  }
  const lines = [];
  for (const li of input.items) {
    const it = po.items.find((i) => i.item === li.poItem)!;
    const expense = it.accountAssignment === 'K' || it.itemCategory === 'D';
    const grVal = round2(li.qty * it.netPrice * poRate);
    const pd = round2((li.amount - li.qty * it.netPrice) * poRate);
    const exch = round2(li.amount * (rateNow - poRate));
    const pdAccount = expense ? 'COSTCENTER_EXP' : inventoryAccount(d, it.material);
    lines.push(line('GRIR', 'D', sign * grVal, `Clear GR/IR item ${li.poItem}`, { po: po.number, material: it.material }));
    lines.push(line(pdAccount, 'D', sign * pd, input.creditMemo ? 'Subsequent credit' : 'Price difference', { po: po.number, material: it.material, costCenter: expense ? '4100' : undefined }));
    lines.push(line('EXCH_DIFF', 'D', sign * exch, 'Exchange-rate difference', { po: po.number }));
    if (!expense && it.material) valueIn(d, it.material, 0, sign * pd);
    if (!input.creditMemo) it.invoicedQty += li.qty;
    if (pd !== 0 && !input.creditMemo) d.vendorStats[po.vendor].priceVariances += 1;
  }
  lines.push(line('INPUT_TAX', 'D', sign * round2(input.taxAmount * rateNow), 'Input tax'));
  const debit = round2(lines.reduce((s, l) => s + (l.dc === 'D' ? l.amountInr : -l.amountInr), 0));
  lines.push(line('VENDOR', 'C', debit, `${input.creditMemo ? 'Credit memo' : 'Invoice'} ${input.reference}`, { vendor: v.id, po: po.number }));
  const number = nextNumber(d.counters, 'INVOICE');
  const fiDoc = postFi(ctx, 'RE', input.creditMemo ? 'MIRO credit memo' : 'MIRO', input.reference, lines);
  const blocked = blockReasons.length > 0;
  const oiId = createOpenItem(ctx, v.id, number, fiDoc, debit, input.invoiceDate, input.reference, po.number, blocked);
  d.invoices.push({
    number, year: yearOf(d.now), vendor: v.id, reference: input.reference.trim(), invoiceDate: input.invoiceDate, postingDate: today(d), postedAt: d.now,
    currency: po.currency, exchangeRate: rateNow, grossAmount: input.grossAmount, taxAmount: input.taxAmount,
    items: input.items.map((i, idx) => ({ item: idx + 1, po: po.number, poItem: i.poItem, qty: i.qty, amount: i.amount })),
    match, paymentBlock: blocked ? 'R' : '', blockReasons, origin: 'MIRO', fiDoc, vendorItemId: oiId, creditMemo: !!input.creditMemo,
  });
  docEvent(ctx, 'INV', number, 'dock', 'finance', `Invoice ${number}`);
  if (blocked) {
    ctx.events.push({ type: 'InvoiceBlocked', invoice: number, reasons: blockReasons });
    raiseAlert(ctx, 'warning', `Invoice ${number} blocked for payment (R)`, blockReasons.join(' · '), 'MRBR');
  }
  if (po.number === d.story.storyPo && !input.creditMemo) completeStep(ctx, '6.1');
  if (po.items[0].itemCategory === 'L') completeStep(ctx, '9.4');
  ok(ctx, `Invoice document ${number} posted${blocked ? ' with payment block R — variance outside tolerance (release in MRBR)' : ' — 3-way match OK, free for payment'}`, blocked ? 'warning' : 'success');
}

function postDcInvoice(ctx: Ctx, input: DcInvoiceInput): void {
  const { d } = ctx;
  const po = getPo(d, input.po);
  const fr = po.conditions.find((c) => c.type === 'FRB1');
  const cu = po.conditions.find((c) => c.type === 'ZCUS');
  if (!fr && !cu) fail(`PO ${po.number} has no planned delivery costs.`);
  if (input.vendor !== (fr?.vendor ?? cu?.vendor)) fail(`Planned delivery costs of PO ${po.number} are payable to ${fr?.vendor ?? cu?.vendor}, not ${input.vendor}.`);
  if (!input.reference.trim()) fail('Enter the forwarder\'s invoice reference.');
  if (dayIndexOf(input.invoiceDate) > dayIndexOf(today(d))) fail('Invoice date cannot be in the future.');
  const it = po.items[0];
  if (it.grQty <= 0) fail('Delivery costs are GR-based: post the goods receipt first.');
  if (d.invoices.some((i) => i.items.some((x) => x.po === po.number && x.deliveryCost))) fail(`Delivery costs for PO ${po.number} have already been invoiced.`);
  if (Math.abs(round2(input.freight + input.customs) - round2(input.grossAmount)) > 0.01) fail(`Balance is not zero: freight + customs ≠ gross amount.`);
  const planned = plannedDeliveryCosts(po as PurchaseOrder, it as PoItem, it.grQty);
  const lines = [
    line('FREIGHT_CLR', 'D', planned.freight, 'Clear planned freight', { po: po.number, vendor: input.vendor }),
    line('CUSTOMS_CLR', 'D', planned.customs, 'Clear planned customs', { po: po.number, vendor: input.vendor }),
    line(inventoryAccount(d, it.material), 'D', round2(input.freight - planned.freight + input.customs - planned.customs), 'Delivery-cost variance → inventory', { po: po.number, material: it.material }),
    line('VENDOR', 'C', input.grossAmount, `Forwarder invoice ${input.reference}`, { vendor: input.vendor, po: po.number }),
  ];
  valueIn(d, it.material, 0, round2(input.freight - planned.freight + input.customs - planned.customs));
  const number = nextNumber(d.counters, 'INVOICE');
  const fiDoc = postFi(ctx, 'RE', 'MIRO (planned delivery costs)', input.reference, lines);
  const oiId = createOpenItem(ctx, input.vendor, number, fiDoc, input.grossAmount, input.invoiceDate, input.reference, po.number, false);
  d.invoices.push({
    number, year: yearOf(d.now), vendor: input.vendor, reference: input.reference.trim(), invoiceDate: input.invoiceDate, postingDate: today(d), postedAt: d.now,
    currency: 'INR', exchangeRate: 1, grossAmount: input.grossAmount, taxAmount: 0,
    items: [
      { item: 1, po: po.number, poItem: it.item, qty: 0, amount: input.freight, deliveryCost: 'FRB1' },
      { item: 2, po: po.number, poItem: it.item, qty: 0, amount: input.customs, deliveryCost: 'ZCUS' },
    ],
    match: [], paymentBlock: '', blockReasons: [], origin: 'MIRO', fiDoc, vendorItemId: oiId, creditMemo: false,
  });
  docEvent(ctx, 'INV', number, 'dock', 'finance', `Forwarder invoice ${number}`);
  if (po.number === d.story.storyPo) completeStep(ctx, '6.2');
  ok(ctx, `Delivery-cost invoice ${number} posted: freight and customs clearing accounts cleared, ${formatInr(input.grossAmount)} payable to ${input.vendor}`);
}

function releaseInvoice(ctx: Ctx, number: string): void {
  const { d } = ctx;
  const inv = d.invoices.find((i) => i.number === number) ?? fail(`Invoice ${number} does not exist.`);
  if (inv.paymentBlock !== 'R') fail(`Invoice ${number} is not blocked for payment.`);
  inv.paymentBlock = '';
  const oi = d.openItems.find((o) => o.id === inv.vendorItemId);
  if (oi) oi.blocked = false;
  const po = inv.items[0]?.po;
  if (po && po === d.story.storyPo) completeStep(ctx, '6.3', false);
  ok(ctx, `Payment block removed from invoice ${number} — it will be picked up by the next payment run`);
}

function clearGrir(ctx: Ctx, poNo: string): void {
  const { d } = ctx;
  const po = getPo(d, poNo);
  const bal = grirBalance(d as GameState, poNo);
  if (Math.abs(bal) < 0.01) fail(`GR/IR clearing for PO ${poNo} is already balanced (0.00) — nothing to clear.`);
  const it = po.items[0];
  const expense = it.accountAssignment === 'K' || it.itemCategory === 'D';
  const target = expense ? 'COSTCENTER_EXP' : inventoryAccount(d, it.material);
  const amt = Math.abs(bal);
  const lines = bal < 0
    ? [line('GRIR', 'D', amt, 'MR11 — clear GR/IR (GR > IR)', { po: poNo }), line(target, 'C', amt, 'MR11 adjustment', { po: poNo, material: it.material })]
    : [line(target, 'D', amt, 'MR11 adjustment', { po: poNo, material: it.material }), line('GRIR', 'C', amt, 'MR11 — clear GR/IR (IR > GR)', { po: poNo })];
  if (!expense) valueIn(d, it.material, 0, bal < 0 ? -amt : amt);
  postFi(ctx, 'WL', 'MR11', poNo, lines);
  if (poNo === d.story.storyPo) completeStep(ctx, '6.4', false);
  ok(ctx, `GR/IR account maintained for PO ${poNo}: ${formatInr(amt, { decimals: 2 })} cleared — balance is now zero`);
}

// ═════════════════════════ Payment ═════════════════════════

function postPayments(ctx: Ctx, groups: { vendor: string; items: { id: string; discountInr: number }[] }[], runId: string, manual: boolean): string[] {
  const { d } = ctx;
  const total = groups.reduce((s, g) => s + g.items.reduce((a, i) => a + (d.openItems.find((o) => o.id === i.id)?.amountInr ?? 0) - i.discountInr, 0), 0);
  if (total > d.cashInr + 0.01) fail(`Insufficient bank balance: payment ${formatInr(total)} exceeds cash ${formatInr(d.cashInr)}.`);
  const docs: string[] = [];
  for (const g of groups) {
    const ois = g.items.map((i) => ({ oi: d.openItems.find((o) => o.id === i.id)!, discount: i.discountInr }));
    const gross = round2(ois.reduce((s, x) => s + x.oi.amountInr, 0));
    const discount = round2(ois.reduce((s, x) => s + x.discount, 0));
    const paid = round2(gross - discount);
    const number = nextNumber(d.counters, 'PAYMENT');
    const fiDoc = postFi(ctx, 'KZ', manual ? 'F-53' : `F110 ${runId}`, number, [
      ...ois.map((x) => line('VENDOR', 'D', x.oi.amountInr, `Clear ${x.oi.reference}`, { vendor: g.vendor, po: x.oi.po })),
      ...ois.map((x) => line('BANK', 'C', round2(x.oi.amountInr - x.discount), 'Outgoing bank transfer', { vendor: g.vendor, po: x.oi.po })),
      ...ois.map((x) => line('CASH_DISCOUNT', 'C', x.discount, 'Cash discount received', { vendor: g.vendor, po: x.oi.po })),
    ]);
    for (const x of ois) {
      x.oi.cleared = true;
      x.oi.clearingDoc = number;
      if (x.discount > 0) d.score.discountsCaptured += 1;
      else if (x.oi.discountPct > 0 && x.oi.amountInr > 0) d.score.discountsMissed += 1;
    }
    d.payments.push({ number, runId, runDate: today(d), vendor: g.vendor, method: 'T', items: ois.map((x) => ({ openItemId: x.oi.id, invoice: x.oi.invoice, amountInr: x.oi.amountInr, discountInr: x.discount })), paidInr: paid, discountInr: discount, postedAt: d.now, fiDoc, manual });
    ctx.events.push({ type: 'PaymentPosted', vendor: g.vendor, amountInr: paid, discountInr: discount });
    docEvent(ctx, 'PAY', number, 'finance', 'sourcing', `Payment ${number}`);
    docs.push(number);
  }
  afterPaymentSteps(ctx);
  return docs;
}

function itemsOfPoCleared(d: D, pred: (po: Draft<PurchaseOrder>) => boolean): boolean {
  const pos = d.pos.filter(pred);
  if (!pos.length) return false;
  return pos.some((po) => {
    const ois = d.openItems.filter((o) => o.po === po.number);
    return ois.length > 0 && ois.every((o) => o.cleared);
  });
}

function afterPaymentSteps(ctx: Ctx): void {
  const { d } = ctx;
  const storyPo = d.story.storyPo;
  if (storyPo) {
    const goodsInv = d.invoices.filter((i) => i.items.some((x) => x.po === storyPo && !x.deliveryCost));
    const dcInv = d.invoices.filter((i) => i.items.some((x) => x.po === storyPo && x.deliveryCost));
    const paid = (list: typeof goodsInv) => list.length > 0 && list.every((i) => d.openItems.find((o) => o.id === i.vendorItemId)?.cleared);
    if (paid(goodsInv)) {
      completeStep(ctx, '7.2');
      if (d.payments.some((p) => p.manual)) completeStep(ctx, '7.3', false);
    }
    if (paid(goodsInv) && paid(dcInv) && !d.story.cycleComplete && d.mode === 'story' && d.story.chapter === 7) {
      d.story.cycleComplete = true;
      ctx.events.push({ type: 'CycleComplete', po: storyPo });
      completeStep(ctx, '7.9');
    }
  }
  if (d.openItems.some((o) => o.vendor === 'V-100003' && o.cleared && d.invoices.find((i) => i.number === o.invoice)?.origin === 'MRRL')) completeStep(ctx, '8.5');
  if (itemsOfPoCleared(d, (po) => po.items[0]?.itemCategory === 'L')) completeStep(ctx, '9.5');
  if (itemsOfPoCleared(d, (po) => po.items[0]?.accountAssignment === 'K' && po.items[0]?.itemCategory === '')) completeStep(ctx, '10.1');
  if (itemsOfPoCleared(d, (po) => po.items[0]?.itemCategory === 'D')) completeStep(ctx, '10.2');
}

function paymentRun(ctx: Ctx, params: PaymentRunParams): void {
  const { d } = ctx;
  if (!/^[A-Z0-9]{1,5}$/.test(params.runId)) fail('Run identification must be 1–5 letters or digits (e.g. VR01).');
  if (dayIndexOf(params.runDate) !== dayIndexOf(today(d))) fail(`Run date must be today's game date (${today(d)}).`);
  if (dayIndexOf(params.nextRunDate) <= dayIndexOf(params.runDate)) fail('Next payment run date must be after the run date.');
  if (d.payments.some((p) => p.runId === params.runId && p.runDate === params.runDate)) fail(`Payment run ${params.runDate} / ${params.runId} has already been executed.`);
  const proposal = proposePayments(d as GameState, params);
  if (!proposal.vendors.length) fail('Proposal is empty: no open items are due for payment by the next run date (check blocks and due dates in FBL1N).');
  const docs = postPayments(ctx, proposal.vendors.map((v) => ({ vendor: v.vendor, items: v.items.map((i) => ({ id: i.item.id, discountInr: i.discountInr })) })), params.runId, false);
  ok(ctx, `Payment run ${params.runId} complete: ${docs.length} payment document(s) ${docs.join(', ')} — ${formatInr(proposal.total)} paid${proposal.exceptions.length ? `, ${proposal.exceptions.length} exception(s) left open` : ''}`);
}

function manualPayment(ctx: Ctx, vendor: string, ids: string[]): void {
  const { d } = ctx;
  getVendor(d, vendor);
  if (!ids.length) fail('Select the open items to clear.');
  const items = ids.map((id) => {
    const oi = d.openItems.find((o) => o.id === id && o.vendor === vendor) ?? fail(`Open item ${id} not found for ${vendor}.`);
    if (oi.cleared) fail(`Open item ${id} is already cleared.`);
    if (oi.blocked) fail(`Open item ${id} is blocked for payment (R). Release it in MRBR first.`);
    const discount = oi.discountPct > 0 && dayIndexOf(today(d)) <= dayIndexOf(oi.discountDate) ? round2(oi.amountInr * oi.discountPct) : 0;
    return { id, discountInr: discount };
  });
  const docs = postPayments(ctx, [{ vendor, items }], 'MANUAL', true);
  ok(ctx, `Outgoing payment ${docs[0]} posted — ${items.length} open item(s) cleared`);
}

// ═════════════════════════ Scheduling agreements (JIT) ═════════════════════════

function createSa(ctx: Ctx, vendor: string, material: string, targetQty: number, validTo: string, netPrice: number): void {
  const { d } = ctx;
  const v = getVendor(d, vendor);
  const m = getMaterial(d, material);
  assertPositiveQty(targetQty, 'Target quantity');
  if (!(netPrice > 0)) fail('Enter the agreed net price.');
  if (dayIndexOf(validTo) < dayIndexOf(today(d)) + 30) fail('Validity end must be at least 30 days ahead (typically 12 months).');
  const srcs = d.sourceList.filter((s) => s.material === m.id);
  if (srcs.length && !srcs.some((s) => s.vendor === v.id)) fail(`No source of supply: ${v.id} is not in the source list for ${m.id}.`);
  const number = nextNumber(d.counters, 'SA');
  d.pos.push({
    number, kind: 'LP', vendor: v.id, currency: v.currency, exchangeRate: 1, incoterms: v.incoterms, incotermsPlace: 'Pune', paymentTerms: v.paymentTerms, purchasingGroup: '002',
    items: [{ item: 10, material: m.id, description: m.description, qty: targetQty, unit: m.baseUnit, netPrice, currency: v.currency, sloc: 'LN01', deliveryDate: validTo, itemCategory: '', accountAssignment: '', costCenter: '', grBasedIv: true, grQty: 0, returnedQty: 0, invoicedQty: 0, sesValue: 0, deliveryCompleted: false }],
    conditions: [{ type: 'PB00', label: 'Gross price', amount: netPrice, currency: v.currency }],
    createdAt: d.now, releaseRequired: false, released: true, outputSent: true, acknowledged: true, validTo, targetQty, ers: v.ers, components: [], closed: false,
  });
  docEvent(ctx, 'PO', number, 'purchasing', 'sourcing', `Scheduling agreement ${number}`);
  completeStep(ctx, '8.1');
  ok(ctx, `Scheduling agreement ${number} created (type LP, valid to ${formatDate(validTo)}${v.ers ? ', ERS active' : ''})`);
}

function maintainSchedule(ctx: Ctx, saNo: string, lines: { date: string; qty: number }[]): void {
  const { d } = ctx;
  const sa = getPo(d, saNo);
  if (sa.kind !== 'LP') fail(`${saNo} is not a scheduling agreement.`);
  if (!lines.length) fail('Enter at least one schedule line.');
  const existing = d.scheduleLines.filter((l) => l.po === saNo);
  const scheduled = existing.reduce((s, l) => s + l.qty, 0);
  const add = lines.reduce((s, l) => s + l.qty, 0);
  if (scheduled + add > (sa.targetQty ?? 0)) fail(`Schedule exceeds the target quantity (${sa.targetQty}).`);
  let n = existing.length;
  for (const l of lines) {
    assertPositiveQty(l.qty);
    if (dayIndexOf(l.date) <= dayIndexOf(today(d)) - 1) fail(`Schedule line date ${l.date} is in the past.`);
    n += 1;
    const late = d.mode === 'story' && n === 2 ? 3 * MIN_PER_HOUR : 0;
    let due = minutesAtDate(l.date, 7);
    if (due <= d.now) due = d.now + 2 * MIN_PER_HOUR;
    d.scheduleLines.push({ po: saNo, item: 10, line: n, date: l.date, qty: l.qty, grQty: 0, truckDueAt: due, truckLateBy: late, arrived: false });
  }
  docEvent(ctx, 'PO', saNo, 'control', 'dock', `${lines.length} schedule line(s)`);
  completeStep(ctx, '8.2');
  ok(ctx, `${lines.length} schedule line(s) saved for ${saNo} — trucks will arrive at 07:00 on each delivery date`);
}

function postGrSa(ctx: Ctx, saNo: string, lineNo: number, qty: number): void {
  const { d } = ctx;
  const sa = getPo(d, saNo);
  const sl = d.scheduleLines.find((l) => l.po === saNo && l.line === lineNo) ?? fail(`Schedule line ${lineNo} does not exist for ${saNo}.`);
  if (!sl.arrived) fail(`The truck for schedule line ${lineNo} has not arrived yet (due ${formatGameDateTime(sl.truckDueAt + sl.truckLateBy)}).`);
  assertPositiveQty(qty);
  if (qty > sl.qty - sl.grQty) fail(`Only ${sl.qty - sl.grQty} units are open on schedule line ${lineNo}.`);
  const it = sa.items[0];
  const value = round2(qty * it.netPrice);
  changeStock(ctx, { material: it.material, sloc: 'LN01', batch: '', type: 'UNR' }, qty);
  valueIn(d, it.material, qty, value);
  const fiDoc = postFi(ctx, 'WE', 'MIGO 101 (SA)', saNo, [line('INVENTORY_RM', 'D', value, `GR ${it.material} to line-side`, { po: saNo, material: it.material }), line('GRIR', 'C', value, 'GR/IR clearing', { po: saNo, material: it.material })]);
  const doc = postMatDoc(ctx, `GR scheduling agreement ${saNo}/${lineNo}`, [{ material: it.material, qty, movementType: '101', sloc: 'LN01', batch: '', stockType: 'UNR', po: saNo, poItem: 10, valueInr: value }]);
  doc.fiDoc = fiDoc;
  sl.grQty += qty;
  it.grQty += qty;
  const st = d.vendorStats[sa.vendor];
  st.deliveries += 1;
  if (sl.truckLateBy === 0) st.onTime += 1;
  ctx.events.push({ type: 'TruckUnloaded', ref: saNo, pallets: Math.max(1, Math.ceil(qty / 12)), kind: 'jit' });
  docEvent(ctx, 'GR', doc.number, 'dock', 'assembly', `GR ${doc.number} → LN01`);
  completeStep(ctx, '8.3');
  if (d.production.lineStopped) resumeLineIfPossible(ctx);
  ok(ctx, `Material document ${doc.number} posted: ${qty} motors to line-side LN01`);
}

function ersSettle(ctx: Ctx, vendorFilter?: string): void {
  const { d } = ctx;
  const created: string[] = [];
  for (const po of d.pos) {
    if (!po.ers || (vendorFilter && po.vendor !== vendorFilter)) continue;
    for (const it of po.items) {
      const open = it.grQty - it.returnedQty - it.invoicedQty;
      if (open <= 0) continue;
      const net = round2(open * it.netPrice);
      const tax = round2(net * prices.gstPct);
      const number = nextNumber(d.counters, 'INVOICE');
      const reference = `ERS-${number}`;
      const fiDoc = postFi(ctx, 'RE', 'MRRL', reference, [
        line('GRIR', 'D', net, `ERS clear GR/IR ${po.number}`, { po: po.number, material: it.material }),
        line('INPUT_TAX', 'D', tax, 'Input tax (GST 18%)'),
        line('VENDOR', 'C', net + tax, `ERS invoice ${number}`, { vendor: po.vendor, po: po.number }),
      ]);
      const oiId = createOpenItem(ctx, po.vendor, number, fiDoc, net + tax, today(d), reference, po.number, false);
      d.invoices.push({
        number, year: yearOf(d.now), vendor: po.vendor, reference, invoiceDate: today(d), postingDate: today(d), postedAt: d.now, currency: 'INR', exchangeRate: 1,
        grossAmount: round2(net + tax), taxAmount: tax, items: [{ item: 1, po: po.number, poItem: it.item, qty: open, amount: net }],
        match: [{ poItem: it.item, poQty: it.qty, poPrice: it.netPrice, grQty: it.grQty - it.returnedQty, invQty: open, invPrice: it.netPrice, qtyOk: true, priceOk: true, priceVariancePct: 0 }],
        paymentBlock: '', blockReasons: [], origin: 'MRRL', fiDoc, vendorItemId: oiId, creditMemo: false,
      });
      it.invoicedQty += open;
      created.push(number);
      docEvent(ctx, 'INV', number, 'dock', 'finance', `ERS invoice ${number}`);
    }
  }
  if (!created.length) fail('MRRL: no goods receipts are waiting for settlement.');
  completeStep(ctx, '8.4');
  ok(ctx, `Evaluated Receipt Settlement created ${created.length} invoice(s): ${created.join(', ')} — the vendor sends no invoice`);
}

// ═════════════════════════ Subcontracting ═════════════════════════

function provideComponents(ctx: Ctx, poNo: string): void {
  const { d } = ctx;
  const po = getPo(d, poNo);
  if (!po.items.some((i) => i.itemCategory === 'L')) fail(`PO ${poNo} has no subcontracting item (category L).`);
  if (po.releaseRequired && !po.released) fail(`PO ${poNo} must be released (ME29N) before components can be provided.`);
  const open = po.components.filter((c) => c.providedQty < c.qty);
  if (!open.length) fail('All components have already been provided to the subcontractor.');
  for (const c of open) {
    const need = c.qty - c.providedQty;
    const have = availableQty(d, c.material, { sloc: 'RM01' });
    if (have < need) fail(`Not enough unrestricted ${c.material} in RM01 to provide: need ${need.toLocaleString('en-IN')}, have ${have.toLocaleString('en-IN')}.`);
  }
  const items = [];
  for (const c of open) {
    const need = c.qty - c.providedQty;
    for (const b of issueFifo(ctx, c.material, 'RM01', need)) {
      changeStock(ctx, { material: c.material, sloc: 'RM01', batch: b.batch, type: 'UNR', special: 'O', specialVendor: po.vendor }, b.qty);
      items.push({ material: c.material, qty: b.qty, movementType: '541' as const, sloc: 'RM01' as const, batch: b.batch, stockType: 'UNR' as const, po: poNo, valueInr: 0, special: 'O' as const, text: `To vendor ${po.vendor}` });
    }
    c.providedQty = c.qty;
  }
  postMatDoc(ctx, `Provide components to ${po.vendor}`, items);
  po.outputSent = true;
  const days = 2;
  newShipment(ctx, po, 'subcon', po.items[0].qty, d.now, d.now, d.now + days * MIN_PER_DAY);
  ctx.events.push({ type: 'ComponentsProvided', po: poNo });
  completeStep(ctx, '9.2');
  checkReorder(ctx);
  ok(ctx, `Components transferred to special stock O at ${po.vendor} (541) — still owned by VoltRide, no accounting entry. Packs expected in ${days} days`);
}

function postGrSubcon(ctx: Ctx, poNo: string, itemNo: number, qty: number): void {
  const { d } = ctx;
  const po = getPo(d, poNo);
  const it = po.items.find((i) => i.item === itemNo) ?? fail(`Item ${itemNo} does not exist in PO ${poNo}.`);
  if (it.itemCategory !== 'L') fail('This item is not a subcontracting item.');
  const shp = openShipment(d, poNo) ?? fail('Components have not been provided to the subcontractor yet (ME2O / 541).');
  if (shp.stage !== 'gate') fail(`Finished packs have not arrived yet — expected ${formatGameDateTime(shp.arriveAt)}.`);
  assertPositiveQty(qty);
  if (qty > it.qty - it.grQty) fail(`Only ${it.qty - it.grQty} packs are open on this item.`);
  let compValue = 0;
  const mdItems = [];
  const lines = [];
  for (const c of po.components.filter((x) => x.item === itemNo)) {
    const per = c.qty / it.qty;
    const use = Math.round(per * qty);
    issueFifo(ctx, c.material, 'RM01', use, { special: 'O', vendor: po.vendor });
    const v = valueOut(d, c.material, use);
    compValue += v;
    c.consumedQty += use;
    mdItems.push({ material: c.material, qty: use, movementType: '543' as const, sloc: 'RM01' as const, batch: '', stockType: 'UNR' as const, po: poNo, poItem: itemNo, valueInr: v, special: 'O' as const, text: 'Consumption at subcontractor' });
    lines.push(line(inventoryAccount(d, c.material), 'C', v, `543 consume ${c.material}`, { po: poNo, material: c.material }));
  }
  const fee = round2(qty * it.netPrice);
  changeStock(ctx, { material: it.material, sloc: 'RM01', batch: '', type: 'UNR' }, qty);
  valueIn(d, it.material, qty, compValue + fee);
  lines.unshift(line('INVENTORY_SF', 'D', compValue + fee, `101 receive ${it.material} (components + fee)`, { po: poNo, material: it.material }));
  lines.push(line('GRIR', 'C', fee, 'Subcontracting fee → GR/IR', { po: poNo, material: it.material }));
  const fiDoc = postFi(ctx, 'WE', 'MIGO 101 + 543', poNo, lines);
  const doc = postMatDoc(ctx, `GR subcontracting PO ${poNo}`, [{ material: it.material, qty, movementType: '101', sloc: 'RM01', batch: '', stockType: 'UNR', po: poNo, poItem: itemNo, valueInr: round2(compValue + fee) }, ...mdItems]);
  doc.fiDoc = fiDoc;
  it.grQty += qty;
  it.deliveryCompleted = it.grQty >= it.qty;
  shp.stage = 'received';
  d.vendorStats[po.vendor].deliveries += 1;
  d.vendorStats[po.vendor].onTime += 1;
  scheduleVendorInvoice(ctx, po, qty, MIN_PER_DAY);
  ctx.events.push({ type: 'TruckUnloaded', ref: poNo, pallets: Math.max(1, Math.ceil(qty / 40)), kind: 'subcon' });
  docEvent(ctx, 'GR', doc.number, 'subcontractor', 'store', `Packs ${doc.number}`);
  completeStep(ctx, '9.3');
  ok(ctx, `Material document ${doc.number}: ${qty} packs received (101), components consumed (543). Pack value ${formatInr(compValue + fee)} = components ${formatInr(compValue)} + fee ${formatInr(fee)}`);
}

// ═════════════════════════ Services ═════════════════════════

function createSes(ctx: Ctx, poNo: string, itemNo: number, valueInr: number, description: string): void {
  const { d } = ctx;
  const po = getPo(d, poNo);
  const it = po.items.find((i) => i.item === itemNo) ?? fail(`Item ${itemNo} does not exist in PO ${poNo}.`);
  if (it.itemCategory !== 'D') fail('Service entry sheets are only for service items (category D).');
  if (!po.outputSent) fail(`PO ${poNo} has not been sent to the service provider (ME9F).`);
  const shp = d.shipments.find((s) => s.po === poNo && s.kind === 'service');
  if (!shp || shp.stage !== 'gate') fail(`The service has not been performed yet${shp ? ` — technician visit planned ${formatGameDateTime(shp.arriveAt)}` : ''}.`);
  const limit = round2(it.qty * it.netPrice - it.sesValue);
  if (!(valueInr > 0) || valueInr > limit + 0.01) fail(`Accepted value must be between ₹1 and the open PO value ${formatInr(limit)}.`);
  const number = nextNumber(d.counters, 'SES');
  const fiDoc = postFi(ctx, 'WE', 'ML81N', number, [line('COSTCENTER_EXP', 'D', valueInr, `Service ${it.material} accepted`, { po: poNo, costCenter: '4100', material: it.material }), line('GRIR', 'C', valueInr, 'GR/IR clearing (service)', { po: poNo, material: it.material })]);
  d.ses.push({ number, po: poNo, poItem: itemNo, description: description || it.description, valueInr, accepted: true, createdAt: d.now, fiDoc });
  it.sesValue = round2(it.sesValue + valueInr);
  it.grQty = 1;
  shp.stage = 'received';
  d.vendorStats[po.vendor].deliveries += 1;
  d.vendorStats[po.vendor].onTime += 1;
  scheduleVendorInvoice(ctx, po, 1, MIN_PER_DAY);
  docEvent(ctx, 'GR', number, 'assembly', 'finance', `Service entry sheet ${number}`);
  ok(ctx, `Service entry sheet ${number} accepted — acts as the goods receipt for the service (${formatInr(valueInr)} to cost centre 4100)`);
}

function mrpRun(ctx: Ctx): void {
  const { d } = ctx;
  const props = mrpProposals(d as GameState);
  if (!props.length) {
    ok(ctx, 'MRP Live run complete — no new requirements (all materials above reorder point)', 'info');
    return;
  }
  for (const p of props) {
    const m = getMaterial(d, p.material);
    const price = prValuationPriceInr(d as GameState, m.id);
    const releaseRequired = price * p.qty > gameConfig.releaseThresholdInr;
    const number = nextNumber(d.counters, 'PR');
    d.prs.push({ number, item: 10, material: m.id, description: m.description, qty: p.qty, unit: m.baseUnit, deliveryDate: p.deliveryDate, plant: '1000', sloc: m.id === 'RM-1003' ? 'LN01' : 'RM01', purchasingGroup: m.purchasingGroup, valuationPriceInr: price, accountAssignment: '', costCenter: '', itemCategory: '', releaseRequired, released: !releaseRequired, status: releaseRequired ? 'open' : 'released', createdAt: d.now, createdBy: 'mrp', rfqNumbers: [] });
    docEvent(ctx, 'PR', number, 'control', 'purchasing', `MRP PR ${number}`);
  }
  ok(ctx, `MRP Live created ${props.length} purchase requisition(s) from reorder-point planning`);
}

// ═════════════════════════ Simulation clock ═════════════════════════

function checkReorder(ctx: Ctx): void {
  const { d } = ctx;
  const m = d.materials.find((x) => x.id === 'RM-1001')!;
  const unr = availableQty(d, 'RM-1001', { sloc: 'RM01' });
  if (!d.reorderAlarm && unr < m.reorderPoint && d.production.running) {
    d.reorderAlarm = true;
    ctx.events.push({ type: 'ReorderAlarm', material: m.id, on: true });
    raiseAlert(ctx, 'warning', 'Reorder point reached — RM-1001', `Unrestricted stock ${unr.toLocaleString('en-IN')} EA is below the reorder point ${m.reorderPoint.toLocaleString('en-IN')} EA. Check MD04 and create a purchase requisition.`, 'MD04');
    completeStep(ctx, '2.1', false);
  } else if (d.reorderAlarm && unr >= m.reorderPoint) {
    d.reorderAlarm = false;
    ctx.events.push({ type: 'ReorderAlarm', material: m.id, on: false });
  }
}

function resumeLineIfPossible(ctx: Ctx): void {
  const { d } = ctx;
  const p = d.production;
  const packs = p.packWip + availableQty(d, 'SF-2001', { sloc: 'RM01' });
  if (packs >= 1 && availableQty(d, 'RM-1003', { sloc: 'LN01' }) >= 1 && availableQty(d, 'RM-1004', { sloc: 'RM01' }) >= 2 && availableQty(d, 'RM-1005', { sloc: 'RM01' }) >= 1) {
    p.lineStopped = false;
    p.stopReason = '';
    ctx.events.push({ type: 'LineStatus', stopped: false, reason: '' });
  }
}

interface TickTotals {
  cells: number;
  scooters: number;
  packs: number;
}

function hourTick(ctx: Ctx, totals: TickTotals): void {
  const { d } = ctx;
  const p = d.production;
  if (!p.running) return;
  const hour = Math.round(d.now / MIN_PER_HOUR);
  p.minutesRunning += MIN_PER_HOUR;
  const items: Parameters<typeof postMatDoc>[2] = [];
  const fi: ReturnType<typeof line>[] = [];
  const issue = (material: string, sloc: Sloc, qty: number) => {
    for (const b of issueFifo(ctx, material, sloc, qty)) {
      const v = valueOut(d, material, b.qty);
      items.push({ material, qty: b.qty, movementType: '261', sloc, batch: b.batch, stockType: 'UNR', valueInr: v });
      fi.push(line('CONSUMPTION', 'D', v, `261 ${material}`, { material, costCenter: '4100' }));
      fi.push(line(inventoryAccount(d, material), 'C', v, `261 ${material}`, { material }));
    }
  };
  const cellsPerHour = (gameConfig.production.cellsPerPack * gameConfig.production.packsPerDay) / 24;
  const packEvery = 24 / gameConfig.production.packsPerDay;
  const cellsOk = availableQty(d, 'RM-1001', { sloc: 'RM01' }) >= cellsPerHour;
  if (cellsOk) {
    issue('RM-1001', 'RM01', cellsPerHour);
    totals.cells += cellsPerHour;
    if (hour % packEvery === 0) {
      if (availableQty(d, 'RM-1002', { sloc: 'RM01' }) >= 1) {
        issue('RM-1002', 'RM01', 1);
        p.packWip += 1;
        p.packsBuilt += 1;
        totals.packs += 1;
      }
    }
  }
  const asmEvery = 24 / gameConfig.production.scootersPerDay;
  let stopReason = '';
  if (hour % asmEvery === 1) {
    const sfStock = availableQty(d, 'SF-2001', { sloc: 'RM01' });
    if (p.packWip < 1 && sfStock < 1) stopReason = 'Battery packs short (cells/BMS)';
    else if (availableQty(d, 'RM-1003', { sloc: 'LN01' }) < 1) stopReason = 'Hub motors short at line-side (LN01)';
    else if (availableQty(d, 'RM-1004', { sloc: 'RM01' }) < 2) stopReason = 'Tyres short';
    else if (availableQty(d, 'RM-1005', { sloc: 'RM01' }) < 1) stopReason = 'Seats short';
    if (!stopReason) {
      if (p.packWip >= 1) p.packWip -= 1;
      else issue('SF-2001', 'RM01', 1);
      issue('RM-1003', 'LN01', 1);
      issue('RM-1004', 'RM01', 2);
      issue('RM-1005', 'RM01', 1);
      changeStock(ctx, { material: 'FG-3001', sloc: 'FG01', batch: '', type: 'UNR' }, 1);
      p.scootersBuilt += 1;
      totals.scooters += 1;
      if (p.lineStopped) {
        p.lineStopped = false;
        p.stopReason = '';
        ctx.events.push({ type: 'LineStatus', stopped: false, reason: '' });
      }
    } else if (!p.lineStopped) {
      p.lineStopped = true;
      p.stopReason = stopReason;
      ctx.events.push({ type: 'LineStatus', stopped: true, reason: stopReason });
      raiseAlert(ctx, 'critical', 'Line stoppage — andon RED', `${stopReason}. Downtime costs ${formatInr(prices.downtimePerHourInr)} per hour.`);
    }
  }
  if (p.lineStopped) {
    p.downtimeMinutes += MIN_PER_HOUR;
    d.score.downtimeHours += 1;
    d.pendingDowntimeInr += prices.downtimePerHourInr;
  }
  if (items.length) {
    const doc = postMatDoc(ctx, 'Goods issue to production (backflush)', items);
    doc.fiDoc = postFi(ctx, 'WA', 'MIGO 261 (auto)', doc.number, fi);
  }
  checkReorder(ctx);
}

function dailyTick(ctx: Ctx): void {
  const { d } = ctx;
  const fg = availableQty(d, 'FG-3001', { sloc: 'FG01' });
  const ship = Math.min(fg, gameConfig.production.scootersPerDay);
  if (ship > 0 && d.production.running) {
    changeStock(ctx, { material: 'FG-3001', sloc: 'FG01', batch: '', type: 'UNR' }, -ship);
    d.production.scootersShipped += ship;
    postFi(ctx, 'RV', 'Dealer dispatch (simplified)', `${ship} scooters`, [line('BANK', 'D', ship * prices.scooterSalePriceInr, 'Dealer payments received'), line('REVENUE', 'C', ship * prices.scooterSalePriceInr, `${ship} × FG-3001`)]);
  }
  const invValue = d.valuation.reduce((s, v) => s + v.valueInr, 0);
  const holding = round2(invValue * prices.holdingCostPctPerDay);
  if (holding > 0 && d.production.running) postFi(ctx, 'SA', 'Holding cost (simplified)', 'Daily', [line('HOLDING_COST', 'D', holding, 'Inventory holding cost'), line('BANK', 'C', holding, 'Warehouse & capital cost')]);
  if (d.pendingDowntimeInr > 0) {
    postFi(ctx, 'SA', 'Downtime penalty', 'Line stoppage', [line('DOWNTIME_COST', 'D', d.pendingDowntimeInr, 'Line downtime'), line('BANK', 'C', d.pendingDowntimeInr, 'Overtime & penalties')]);
    d.pendingDowntimeInr = 0;
  }
  for (const oi of d.openItems) {
    if (!oi.cleared && !oi.blocked && !oi.overdue && oi.amountInr > 0 && dayIndexOf(oi.dueDate) < dayIndexOf(today(d))) {
      oi.overdue = true;
      d.score.latePayments += 1;
      d.vendorStats[oi.vendor].serviceScore = Math.max(40, d.vendorStats[oi.vendor].serviceScore - 8);
      raiseAlert(ctx, 'warning', `Payment overdue — ${oi.vendor}`, `Open item ${oi.reference} (${formatInr(oi.amountInr)}) was due ${oi.dueDate}. Run F110.`, 'F110');
    }
  }
  if (d.mode !== 'story') {
    for (const kind of rollDailyEvents(d, d.difficulty)) applyRandomEvent(ctx, kind, {});
    if (d.mode === 'free' && d.story.chapter > 10 && mrpProposals(d as GameState).length) {
      raiseAlert(ctx, 'info', 'MRP: new requirements', 'Reorder-point planning found materials below their reorder points. Run MD01N to create requisitions.', 'MD01N');
    }
  }
}

function applyRandomEvent(ctx: Ctx, kind: string, payload: Record<string, number | string>): void {
  const { d } = ctx;
  let text = eventTexts[kind as keyof typeof eventTexts] ?? kind;
  if (kind === 'priceIncrease') {
    d.priceFactor['V-100001'] = round2((d.priceFactor['V-100001'] ?? 1) * 1.03 * 1000) / 1000;
  } else if (kind === 'portCongestion') {
    const shp = d.shipments.find((s) => s.stage === 'sea');
    if (!shp) return;
    const days = Number(payload.days ?? randInt(d, 2, 4));
    shp.delayDays += days;
    shp.portAt += days * MIN_PER_DAY;
    shp.arriveAt += days * MIN_PER_DAY;
    shp.events.push(`Port congestion +${days} days`);
    text = `Port congestion at Nhava Sheva — shipment ${shp.id} for PO ${shp.po} delayed by ${days} days (new ETA ${formatDate(dateOf(shp.arriveAt))}).`;
    sendInbox(ctx, { at: d.now, from: 'BlueWave Logistics', subject: `Delay notice — PO ${shp.po}`, body: text, kind: 'info', ref: shp.po });
  } else if (kind === 'fxMove') {
    const rate = payload.rate ? Number(payload.rate) : round2(d.usdInr * (1 + (rand(d) - 0.5) * 0.03));
    text = `USD/INR moved from ${d.usdInr.toFixed(2)} to ${rate.toFixed(2)} — open USD liabilities will post an exchange-rate difference.`;
    d.usdInr = rate;
  } else if (kind === 'defectiveBatch') {
    d.nextLotDefects += 1;
  } else if (kind === 'lateJit') {
    const sl = d.scheduleLines.find((l) => !l.arrived);
    if (!sl) return;
    sl.truckLateBy = randInt(d, 2, 5) * MIN_PER_HOUR;
  }
  ctx.events.push({ type: 'RandomEvent', kind, text });
  raiseAlert(ctx, 'info', 'Market event', text);
}

function stageFor(s: Draft<Shipment>, now: number): Shipment['stage'] {
  if (s.stage === 'received') return 'received';
  if (now >= s.arriveAt) return 'gate';
  if (s.kind !== 'import') return now >= s.departAt ? 'road' : 'preparing';
  if (now < s.departAt) return 'preparing';
  if (now < s.portAt) return 'sea';
  if (now < s.portAt + 12 * MIN_PER_HOUR) return 'port';
  return 'road';
}

function continuousChecks(ctx: Ctx): void {
  const { d } = ctx;
  for (const rfq of d.rfqs) {
    if (!rfq.replyReceived && d.now >= rfq.replyAt) {
      rfq.replyReceived = true;
      const q = prices.quotes[rfq.vendor as keyof typeof prices.quotes];
      const v = d.vendors.find((x) => x.id === rfq.vendor)!;
      const price = q ? q.priceUsd : (findInfoRecord(d as GameState, rfq.vendor, rfq.material)?.price ?? 1);
      d.vendorStats[rfq.vendor].quotesOnTime += 1;
      sendInbox(ctx, { at: d.now, from: v.name, subject: `Quotation for RFQ ${rfq.number}`, body: `Thank you for your enquiry. We offer ${rfq.qty.toLocaleString('en-IN')} × ${rfq.material} at ${v.currency} ${price.toFixed(2)} per unit, delivery ${q?.leadDays ?? 30} days, Incoterms ${q?.incoterms ?? v.incoterms}.`, kind: 'quotation', ref: rfq.number, data: { rfq: rfq.number, price, leadDays: q?.leadDays ?? 30, incoterms: q?.incoterms ?? v.incoterms } });
      raiseAlert(ctx, 'info', `Quotation received from ${v.name}`, `Enter it in ME47 for RFQ ${rfq.number}.`, 'ME47');
    }
  }
  for (const s of d.shipments) {
    const stage = stageFor(s, d.now);
    if (stage !== s.stage) {
      s.stage = stage;
      ctx.events.push({ type: 'ShipmentStage', shipment: s.id, po: s.po, stage, kind: s.kind });
      if (stage === 'gate') {
        const kind = s.kind === 'import' ? 'import' : s.kind === 'subcon' ? 'subcon' : 'domestic';
        if (s.kind === 'service') {
          sendInbox(ctx, { at: d.now, from: d.vendors.find((v) => v.id === s.vendor)?.name ?? s.vendor, subject: `Work completed — PO ${s.po}`, body: 'Our technician has completed the torque-tool calibration on the assembly line. Please confirm the service entry sheet (ML81N).', kind: 'info', ref: s.po });
          raiseAlert(ctx, 'info', 'Service performed', `Confirm the service entry sheet for PO ${s.po} in ML81N.`, 'ML81N');
        } else {
          ctx.events.push({ type: 'TruckArrived', ref: s.po, kind });
          raiseAlert(ctx, 'info', `Truck at the gate — PO ${s.po}`, `${s.qty.toLocaleString('en-IN')} units have arrived at the receiving dock. Post the goods receipt in MIGO.`, 'MIGO');
        }
      } else if (stage === 'sea') {
        raiseAlert(ctx, 'info', `Vessel departed Shenzhen — PO ${s.po}`, `ETA Nhava Sheva ${formatDate(dateOf(s.portAt))}, Pune ${formatDate(dateOf(s.arriveAt))}.`, 'ME23N');
      } else if (stage === 'port') {
        raiseAlert(ctx, 'info', `Arrived at Nhava Sheva — PO ${s.po}`, 'BlueWave is clearing customs; the truck to Pune leaves shortly.');
      }
    }
  }
  for (const sl of d.scheduleLines) {
    if (!sl.arrived && d.now >= sl.truckDueAt + sl.truckLateBy) {
      sl.arrived = true;
      ctx.events.push({ type: 'TruckArrived', ref: `${sl.po}/${sl.line}`, kind: 'jit' });
      raiseAlert(ctx, sl.truckLateBy ? 'warning' : 'info', `JIT motor truck ${sl.truckLateBy ? `arrived ${sl.truckLateBy / 60} h late` : 'arrived'}`, `Schedule line ${sl.line} of ${sl.po}: ${sl.qty} motors. Post the GR to LN01 in MIGO.`, 'MIGO');
    }
  }
  for (const ev of d.events) {
    if (!ev.applied && d.now >= ev.at) {
      ev.applied = true;
      applyRandomEvent(ctx, ev.kind, ev.payload);
    }
  }
}

function advance(ctx: Ctx, minutes: number, realSeconds: number): void {
  const { d } = ctx;
  if (!(minutes >= 0)) fail('Time can only move forward.');
  d.playtimeSec += realSeconds;
  const target = d.now + Math.min(minutes, 90 * MIN_PER_DAY);
  const totals: TickTotals = { cells: 0, scooters: 0, packs: 0 };
  let nextHour = (Math.floor(d.now / MIN_PER_HOUR) + 1) * MIN_PER_HOUR;
  while (nextHour <= target) {
    d.now = nextHour;
    continuousChecks(ctx);
    hourTick(ctx, totals);
    if (d.now % MIN_PER_DAY === 0) dailyTick(ctx);
    nextHour += MIN_PER_HOUR;
  }
  d.now = target;
  continuousChecks(ctx);
  if (totals.cells || totals.scooters) ctx.events.push({ type: 'ProductionTick', cellsIssued: totals.cells, scooters: totals.scooters, packs: totals.packs });
}

/** Minutes until the next interesting thing happens (used by the "next event" fast-forward button). */
export function minutesToNextEvent(state: GameState): number | null {
  const times: number[] = [];
  for (const r of state.rfqs) if (!r.replyReceived) times.push(r.replyAt);
  for (const s of state.shipments) {
    if (s.stage === 'received' || s.stage === 'gate') continue;
    for (const t of [s.departAt, s.portAt, s.arriveAt]) if (t > state.now) times.push(t);
  }
  for (const m of state.inbox) if (m.at > state.now) times.push(m.at);
  for (const sl of state.scheduleLines) if (!sl.arrived) times.push(sl.truckDueAt + sl.truckLateBy);
  for (const e of state.events) if (!e.applied) times.push(e.at);
  if (state.production.running && !state.reorderAlarm) {
    const unr = state.stock.filter((r) => r.material === 'RM-1001' && r.type === 'UNR' && r.sloc === 'RM01' && !r.special).reduce((s, r) => s + r.qty, 0);
    const rop = state.materials.find((m) => m.id === 'RM-1001')?.reorderPoint ?? 0;
    if (unr >= rop) {
      const perHour = (gameConfig.production.cellsPerPack * gameConfig.production.packsPerDay) / 24;
      times.push(state.now + (Math.floor((unr - rop) / perHour) + 1) * MIN_PER_HOUR + 1);
    }
  }
  const future = times.filter((t) => t > state.now);
  if (!future.length) return null;
  return Math.ceil(Math.min(...future) - state.now);
}

export const PALLET_SIZE_EA = PALLET_SIZE;
