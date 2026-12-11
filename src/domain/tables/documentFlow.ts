import type { GameState, GlAccount } from '../documents/types';
import type { DocColorKey } from '@/config/palette';
import { dateOf } from '../engine/simClock';
import { grirBalance } from '../engine/scoring';

export interface FlowNode {
  id: string;
  kind: DocColorKey;
  title: string;
  number: string;
  date: string;
  amount: string;
  status: string;
  column: number;
  tcode: string;
}

export interface FlowEdge {
  from: string;
  to: string;
}

const COL: Record<DocColorKey, number> = { PR: 0, RFQ: 1, PO: 2, GR: 3, QI: 4, INV: 5, PAY: 6 };
const fmt = (n: number, cur = 'INR') => (cur === 'USD' ? `USD ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}` : `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`);

/** Document flow for one purchasing document: PR → RFQ → PO → GR → Inspection → Invoice → Payment. */
export function documentFlow(s: GameState, poNumber: string): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const po = s.pos.find((p) => p.number === poNumber);
  if (!po) return { nodes: [], edges: [] };
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const add = (n: Omit<FlowNode, 'column'>) => nodes.push({ ...n, column: COL[n.kind] });
  const poId = `PO-${po.number}`;
  const prs = s.prs.filter((p) => p.poNumber === po.number);
  for (const pr of prs) {
    add({ id: `PR-${pr.number}`, kind: 'PR', title: 'Purchase requisition', number: pr.number, date: dateOf(pr.createdAt), amount: `${pr.qty.toLocaleString('en-IN')} ${pr.unit}`, status: pr.status, tcode: 'ME53N' });
    for (const rfqNo of pr.rfqNumbers) {
      const r = s.rfqs.find((x) => x.number === rfqNo);
      if (!r) continue;
      add({ id: `RFQ-${r.number}`, kind: 'RFQ', title: `RFQ / quotation · ${r.vendor}`, number: r.number, date: dateOf(r.createdAt), amount: r.quotation ? `${r.quotation.currency} ${r.quotation.price}/EA` : '—', status: r.status, tcode: 'ME47' });
      edges.push({ from: `PR-${pr.number}`, to: `RFQ-${r.number}` });
      if (r.status === 'accepted') edges.push({ from: `RFQ-${r.number}`, to: poId });
    }
    if (!pr.rfqNumbers.length) edges.push({ from: `PR-${pr.number}`, to: poId });
  }
  const goods = po.items.reduce((sum, i) => sum + i.qty * i.netPrice, 0);
  add({ id: poId, kind: 'PO', title: po.kind === 'LP' ? 'Scheduling agreement' : 'Purchase order', number: po.number, date: dateOf(po.createdAt), amount: fmt(goods, po.currency), status: po.closed ? 'closed' : po.outputSent ? 'sent' : po.released ? 'released' : 'awaiting release', tcode: 'ME23N' });
  for (const m of s.matDocs) {
    const its = m.items.filter((i) => i.po === po.number);
    if (!its.length) continue;
    const mv = [...new Set(its.map((i) => i.movementType))].join('+');
    const id = `GR-${m.number}`;
    add({ id, kind: 'GR', title: `Material document (${mv})`, number: m.number, date: m.postingDate, amount: `${its[0].qty.toLocaleString('en-IN')} ${its[0].material}`, status: mv === '122' ? 'returned' : 'posted', tcode: 'MIGO' });
    edges.push({ from: poId, to: id });
    for (const lot of s.inspLots.filter((l) => l.matDoc === m.number)) {
      const lid = `QI-${lot.number}`;
      add({ id: lid, kind: 'QI', title: 'Inspection lot', number: lot.number, date: dateOf(lot.createdAt), amount: lot.decision ? `${lot.decision.acceptedQty.toLocaleString('en-IN')} acc. / ${lot.decision.rejectedQty.toLocaleString('en-IN')} rej.` : `${lot.qty.toLocaleString('en-IN')} EA`, status: lot.decision ? `UD ${lot.decision.code}` : lot.resultsRecorded ? 'results recorded' : 'open', tcode: 'QA11' });
      edges.push({ from: id, to: lid });
    }
  }
  for (const sh of s.ses.filter((x) => x.po === po.number)) {
    add({ id: `GR-${sh.number}`, kind: 'GR', title: 'Service entry sheet', number: sh.number, date: dateOf(sh.createdAt), amount: fmt(sh.valueInr), status: 'accepted', tcode: 'ML81N' });
    edges.push({ from: poId, to: `GR-${sh.number}` });
  }
  for (const inv of s.invoices.filter((i) => i.items.some((x) => x.po === po.number))) {
    const id = `INV-${inv.number}`;
    add({ id, kind: 'INV', title: inv.items.some((x) => x.deliveryCost) ? `Delivery-cost invoice · ${inv.vendor}` : inv.origin === 'MRRL' ? 'ERS invoice (MRRL)' : 'Supplier invoice', number: inv.number, date: inv.postingDate, amount: fmt(inv.grossAmount, inv.currency), status: inv.paymentBlock === 'R' ? 'blocked (R)' : 'free for payment', tcode: 'MIRO' });
    const grSrc = nodes.filter((n) => n.kind === 'QI' || n.kind === 'GR');
    edges.push({ from: grSrc.length ? grSrc[grSrc.length - 1].id : poId, to: id });
    const oi = s.openItems.find((o) => o.id === inv.vendorItemId);
    const pay = oi?.clearingDoc ? s.payments.find((p) => p.number === oi.clearingDoc) : undefined;
    if (pay) {
      const pid = `PAY-${pay.number}`;
      if (!nodes.some((n) => n.id === pid)) add({ id: pid, kind: 'PAY', title: `Payment ${pay.manual ? '(F-53)' : `run ${pay.runId}`}`, number: pay.number, date: pay.runDate, amount: fmt(pay.paidInr), status: pay.discountInr ? `discount ₹${pay.discountInr.toLocaleString('en-IN')}` : 'cleared', tcode: 'F110' });
      edges.push({ from: id, to: pid });
    }
  }
  return { nodes, edges };
}

export interface TAccount {
  account: GlAccount;
  debit: number;
  credit: number;
  balance: number;
  entries: { doc: string; dc: 'D' | 'C'; amount: number; text: string; date: string }[];
}

export function tAccounts(s: GameState, filter?: { po?: string }): TAccount[] {
  const map = new Map<GlAccount, TAccount>();
  for (const f of s.fiDocs) {
    for (const l of f.lines) {
      if (filter?.po && l.po !== filter.po) continue;
      const t = map.get(l.account) ?? { account: l.account, debit: 0, credit: 0, balance: 0, entries: [] };
      if (l.dc === 'D') t.debit += l.amountInr;
      else t.credit += l.amountInr;
      t.entries.push({ doc: f.number, dc: l.dc, amount: l.amountInr, text: l.text, date: f.postingDate });
      map.set(l.account, t);
    }
  }
  for (const t of map.values()) {
    t.debit = Math.round(t.debit * 100) / 100;
    t.credit = Math.round(t.credit * 100) / 100;
    t.balance = Math.round((t.debit - t.credit) * 100) / 100;
  }
  return [...map.values()];
}

export { grirBalance };
