import type { Draft } from 'immer';
import type {
  AcdocaLine,
  AccountingDocument,
  Alert,
  GameState,
  GlAccount,
  InboxMessage,
  MatDocItem,
  Material,
  MaterialDocument,
  PurchaseOrder,
  Sloc,
  StockType,
  Vendor,
} from '../documents/types';
import type { DocColorKey } from '@/config/palette';
import type { EngineEvent, StatusMessage } from './events';
import { nextNumber } from './numberRange';
import { round2 } from './money';
import { dateOf, yearOf } from './simClock';
import { stepById, stepsOfChapter, storySteps, FINAL_CHAPTER } from '../transactions/steps';
import { chapterScore } from './scoring';
import type { ZoneId } from '../documents/types';

export type D = Draft<GameState>;

export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainError';
  }
}

export function fail(message: string): never {
  throw new DomainError(message);
}

export interface Ctx {
  d: D;
  events: EngineEvent[];
  message?: StatusMessage;
}

export const today = (d: D): string => dateOf(d.now);

export function getMaterial(d: D, id: string): Draft<Material> {
  return d.materials.find((m) => m.id === id) ?? fail(`Material ${id || '(blank)'} does not exist. Use F4 value help to pick a valid material.`);
}

export function getVendor(d: D, id: string): Draft<Vendor> {
  return d.vendors.find((v) => v.id === id) ?? fail(`Supplier ${id || '(blank)'} does not exist (BP / LFA1).`);
}

export function getPo(d: D, number: string): Draft<PurchaseOrder> {
  return d.pos.find((p) => p.number === number) ?? fail(`Purchasing document ${number || '(blank)'} does not exist.`);
}

export function assertPositiveQty(qty: number, label = 'Quantity'): void {
  if (!Number.isFinite(qty) || qty <= 0) fail(`${label} must be greater than zero.`);
  if (!Number.isInteger(qty)) fail(`${label} must be a whole number of base units.`);
}

// ───────────────────────── Stock ─────────────────────────

export interface StockKey {
  material: string;
  sloc: Sloc;
  batch: string;
  type: StockType;
  special?: 'O';
  specialVendor?: string;
}

export function changeStock(ctx: Ctx, key: StockKey, delta: number): void {
  const { d } = ctx;
  const row = d.stock.find(
    (r) => r.material === key.material && r.sloc === key.sloc && r.batch === key.batch && r.type === key.type && (r.special ?? '') === (key.special ?? '') && (r.specialVendor ?? '') === (key.specialVendor ?? ''),
  );
  if (row) {
    row.qty += delta;
    if (row.qty < -1e-9) fail(`Deficit of ${key.type} stock for ${key.material} ${key.batch ? `batch ${key.batch}` : ''} in ${key.sloc}.`);
    if (row.qty === 0) d.stock.splice(d.stock.indexOf(row), 1);
  } else {
    if (delta < 0) fail(`No ${key.type} stock for ${key.material} in ${key.sloc}.`);
    d.stock.push({ ...key, qty: delta });
  }
  ctx.events.push({ type: 'StockChanged', material: key.material, sloc: key.sloc, delta, stockType: key.special ?? key.type });
}

export function availableQty(d: D, material: string, opts: { sloc?: Sloc; type?: StockType; batch?: string; special?: 'O'; vendor?: string } = {}): number {
  const type = opts.type ?? 'UNR';
  return d.stock
    .filter(
      (r) =>
        r.material === material &&
        r.type === type &&
        (opts.sloc ? r.sloc === opts.sloc : true) &&
        (opts.batch !== undefined ? r.batch === opts.batch : true) &&
        (opts.special ? r.special === opts.special && r.specialVendor === opts.vendor : !r.special),
    )
    .reduce((s, r) => s + r.qty, 0);
}

/** Issues stock first-in-first-out across batches. Returns the batches used. */
export function issueFifo(ctx: Ctx, material: string, sloc: Sloc, qty: number, opts: { type?: StockType; special?: 'O'; vendor?: string } = {}): { batch: string; qty: number }[] {
  const { d } = ctx;
  const type = opts.type ?? 'UNR';
  const rows = d.stock
    .filter((r) => r.material === material && r.sloc === sloc && r.type === type && (opts.special ? r.special === opts.special && r.specialVendor === opts.vendor : !r.special))
    .map((r) => ({ batch: r.batch, qty: r.qty }))
    .sort((a, b) => a.batch.localeCompare(b.batch));
  const total = rows.reduce((s, r) => s + r.qty, 0);
  if (total < qty) fail(`Insufficient ${type} stock of ${material} in ${sloc}: need ${qty.toLocaleString('en-IN')}, have ${total.toLocaleString('en-IN')}.`);
  const used: { batch: string; qty: number }[] = [];
  let left = qty;
  for (const r of rows) {
    if (left <= 0) break;
    const take = Math.min(r.qty, left);
    changeStock(ctx, { material, sloc, batch: r.batch, type, special: opts.special, specialVendor: opts.vendor }, -take);
    used.push({ batch: r.batch, qty: take });
    left -= take;
  }
  return used;
}

// ───────────────────────── Valuation (moving average) ─────────────────────────

export function valuationRow(d: D, material: string) {
  let row = d.valuation.find((v) => v.material === material);
  if (!row) {
    row = { material, qty: 0, valueInr: 0 };
    d.valuation.push(row);
  }
  return row;
}

export function movingAveragePrice(d: D, material: string): number {
  const row = d.valuation.find((v) => v.material === material);
  if (row && row.qty > 0) return row.valueInr / row.qty;
  return d.materials.find((m) => m.id === material)?.standardPriceInr ?? 0;
}

export function valueIn(d: D, material: string, qty: number, valueInr: number): void {
  const row = valuationRow(d, material);
  row.qty += qty;
  row.valueInr = round2(row.valueInr + valueInr);
}

/** Removes quantity at moving-average price and returns the value removed. */
export function valueOut(d: D, material: string, qty: number): number {
  const row = valuationRow(d, material);
  if (qty >= row.qty) {
    const v = round2(row.valueInr);
    row.qty -= qty;
    row.valueInr = 0;
    if (row.qty < 0) row.qty = 0;
    return v;
  }
  const v = round2((row.valueInr / row.qty) * qty);
  row.qty -= qty;
  row.valueInr = round2(row.valueInr - v);
  return v;
}

export function inventoryAccount(d: D, material: string): GlAccount {
  return d.materials.find((m) => m.id === material)?.type === 'HALB' ? 'INVENTORY_SF' : 'INVENTORY_RM';
}

// ───────────────────────── Documents ─────────────────────────

export type LineInput = Omit<AcdocaLine, 'line'>;

export function line(account: GlAccount, dc: 'D' | 'C', amountInr: number, text: string, extra: Partial<AcdocaLine> = {}): LineInput {
  return { account, dc, amountInr: round2(amountInr), text, ...extra };
}

/** Posts a balanced FI document (simplified). Zero lines are dropped and negative amounts flip side. */
export function postFi(ctx: Ctx, type: AccountingDocument['type'], source: string, reference: string, input: LineInput[]): string {
  const { d } = ctx;
  const lines: AcdocaLine[] = [];
  for (const l of input) {
    if (Math.abs(l.amountInr) < 0.005) continue;
    const flipped = l.amountInr < 0 ? { ...l, dc: l.dc === 'D' ? ('C' as const) : ('D' as const), amountInr: -l.amountInr } : l;
    lines.push({ ...flipped, amountInr: round2(flipped.amountInr), line: lines.length + 1 });
  }
  const debit = round2(lines.filter((l) => l.dc === 'D').reduce((s, l) => s + l.amountInr, 0));
  const credit = round2(lines.filter((l) => l.dc === 'C').reduce((s, l) => s + l.amountInr, 0));
  if (Math.abs(debit - credit) > 0.011) fail(`Internal posting error: document not balanced (Dr ${debit} ≠ Cr ${credit}).`);
  if (lines.length === 0) return '';
  const number = nextNumber(d.counters, 'FIDOC');
  d.fiDocs.push({ number, year: yearOf(d.now), type, postingDate: today(d), postedAt: d.now, reference, source, lines });
  for (const l of lines) if (l.account === 'BANK') d.cashInr = round2(d.cashInr + (l.dc === 'D' ? l.amountInr : -l.amountInr));
  ctx.events.push({ type: 'FiPosted', number, docType: type, total: debit });
  return number;
}

export function postMatDoc(ctx: Ctx, headerText: string, items: Omit<MatDocItem, 'line'>[], deliveryNote = ''): MaterialDocument {
  const { d } = ctx;
  const doc: MaterialDocument = {
    number: nextNumber(d.counters, 'MATDOC'),
    year: yearOf(d.now),
    postingDate: today(d),
    postedAt: d.now,
    headerText,
    deliveryNote,
    items: items.map((it, i) => ({ ...it, line: i + 1 })),
  };
  d.matDocs.push(doc);
  return d.matDocs[d.matDocs.length - 1] as MaterialDocument;
}

export function nextId(d: D, key: string, prefix: string): string {
  const n = (d.counters[key] ?? 1) as number;
  d.counters[key] = n + 1;
  return `${prefix}${String(n).padStart(4, '0')}`;
}

export function raiseAlert(ctx: Ctx, severity: Alert['severity'], title: string, body: string, tcode?: string): void {
  const { d } = ctx;
  d.alerts.unshift({ id: nextId(d, 'ALERT', 'AL'), at: d.now, severity, title, body, tcode, read: false });
  if (d.alerts.length > 80) d.alerts.length = 80;
  ctx.events.push({ type: 'AlertRaised', severity, title, body, tcode });
}

export function sendInbox(ctx: Ctx, msg: Omit<InboxMessage, 'id' | 'read'>): void {
  const { d } = ctx;
  d.inbox.unshift({ ...msg, id: nextId(d, 'MSG', 'MSG'), read: false });
}

export function docEvent(ctx: Ctx, doc: DocColorKey, number: string, from: ZoneId, to: ZoneId, label: string): void {
  ctx.events.push({ type: 'DocumentCreated', doc, number, from, to, label });
}

export function ok(ctx: Ctx, text: string, severity: StatusMessage['severity'] = 'success'): void {
  ctx.message = { severity, text };
}

// ───────────────────────── Story progression ─────────────────────────

const stepIndex = new Map(storySteps.map((s, i) => [s.id, i]));

/** Optional steps that become required when the situation calls for them (a rejection to return, a blocked invoice). */
export function isStepRequired(d: D | GameState, id: string): boolean {
  const step = stepById.get(id);
  if (!step) return false;
  if (!step.optional) return true;
  const po = d.story.storyPo;
  if (!po) return false;
  if (id === '5.4') return d.inspLots.some((l) => l.po === po && (l.decision?.rejectedQty ?? 0) > l.returnedQty);
  if (id === '6.3') return d.invoices.some((i) => i.items.some((x) => x.po === po) && i.paymentBlock === 'R');
  return false;
}

/**
 * Marks a story step complete if its chapter is active and all earlier required steps of the
 * chapter are done. `strict` steps count an out-of-sequence attempt as a compliance finding.
 */
export function completeStep(ctx: Ctx, id: string, strict = true): boolean {
  const { d } = ctx;
  if (d.mode !== 'story' || d.story.completed.includes(id)) return false;
  const step = stepById.get(id);
  if (!step || step.chapter !== d.story.chapter) return false;
  const idx = stepIndex.get(id) ?? 0;
  const missing = stepsOfChapter(step.chapter).filter((s) => (stepIndex.get(s.id) ?? 0) < idx && isStepRequired(d, s.id) && !d.story.completed.includes(s.id));
  if (missing.length) {
    if (strict) d.score.sequenceViolations += 1;
    return false;
  }
  d.story.completed.push(id);
  ctx.events.push({ type: 'StepCompleted', stepId: id, title: step.title });
  advanceChapters(ctx);
  return true;
}

export function advanceChapters(ctx: Ctx): void {
  const { d } = ctx;
  while (d.mode === 'story' && d.story.chapter <= FINAL_CHAPTER) {
    const required = stepsOfChapter(d.story.chapter).filter((s) => isStepRequired(d, s.id));
    if (!required.every((s) => d.story.completed.includes(s.id))) return;
    const score = chapterScore(d as GameState, d.story.chapter, d.story.snapshot);
    d.story.scores.push(score);
    ctx.events.push({ type: 'ChapterCompleted', chapter: d.story.chapter, score });
    d.story.chapter += 1;
    d.story.snapshot = { ...d.score };
    d.story.chapterStartedAt = d.now;
    if (d.story.chapter === 2) {
      d.production.running = true;
      raiseAlert(ctx, 'info', 'Production started', 'The battery-pack line and scooter assembly are now running. Watch RM-1001 stock fall in MMBE.', 'MMBE');
    }
    if (d.story.chapter > FINAL_CHAPTER) {
      raiseAlert(ctx, 'success', 'Story complete — Free Play unlocked', 'All 10 chapters are complete. Every T-code, including MD01N MRP Live, is now available.', 'MD01N');
    } else {
      raiseAlert(ctx, 'success', `Chapter ${d.story.chapter - 1} complete — grade ${score.grade}`, `Chapter ${d.story.chapter} is now unlocked.`);
    }
  }
}

export const tcodeUnlockedMessage = (tcode: string, chapter: number) => `${tcode} unlocks in Chapter ${chapter}. Finish the current chapter objectives first.`;
