import type { GameState, VendorOpenItem } from '../documents/types';
import type { PaymentRunParams } from './commands';
import { paymentTermsInfo } from '../masterData/vendors';
import { addDays, dayIndexOf } from './simClock';
import { round2 } from './money';

/** Appendix A — the simplified accounting cheat sheet shown in the T-account viewer. */
export const accountingCheatSheet: { event: string; entry: string }[] = [
  { event: 'GR for stock material (101)', entry: 'Dr Inventory / Cr GR/IR clearing' },
  { event: 'GR with planned delivery costs', entry: '+ Dr Inventory / Cr Freight clearing, Cr Customs clearing' },
  { event: 'GR for consumable with account assignment K', entry: 'Dr Cost-centre expense / Cr GR/IR clearing' },
  { event: 'QI → Unrestricted (321), Unrestricted → Blocked (350)', entry: 'No accounting entry' },
  { event: 'Return to vendor (122)', entry: 'Dr GR/IR clearing / Cr Inventory' },
  { event: 'Goods issue to production (261)', entry: 'Dr Consumption / Cr Inventory' },
  { event: 'Transfer to subcontractor (541)', entry: 'No accounting entry (stock still owned)' },
  { event: 'Subcontracting GR (101 + 543)', entry: 'Dr Pack inventory (components + fee) / Cr Component inventory, Cr GR/IR (fee)' },
  { event: 'Supplier invoice (MIRO / MRRL)', entry: 'Dr GR/IR (+ input tax) / Cr Vendor; price difference → inventory; exchange difference separately' },
  { event: 'Forwarder invoice for delivery costs', entry: 'Dr Freight & Customs clearing / Cr Vendor (forwarder)' },
  { event: 'Payment (F110 / F-53)', entry: 'Dr Vendor / Cr Bank (Cr Cash discount received if paid early)' },
];

export const accountLabels: Record<string, string> = {
  INVENTORY_RM: 'Inventory — raw materials',
  INVENTORY_SF: 'Inventory — semi-finished packs',
  GRIR: 'GR/IR clearing',
  FREIGHT_CLR: 'Freight clearing',
  CUSTOMS_CLR: 'Customs clearing',
  VENDOR: 'Vendors (accounts payable)',
  BANK: 'Bank',
  CONSUMPTION: 'Consumption (261)',
  COSTCENTER_EXP: 'Cost-centre expense 4100',
  CASH_DISCOUNT: 'Cash discount received',
  EXCH_DIFF: 'Exchange-rate differences',
  INPUT_TAX: 'Input tax (GST)',
  REVENUE: 'Sales revenue (outside P2P)',
  DOWNTIME_COST: 'Line downtime cost',
  HOLDING_COST: 'Inventory holding cost',
  PRICE_DIFF: 'Price differences',
};

export function termsFor(baseline: string, termsKey: string) {
  const t = paymentTermsInfo[termsKey] ?? paymentTermsInfo.NT30;
  return {
    dueDate: addDays(baseline, t.netDays),
    discountDate: t.discountDays ? addDays(baseline, t.discountDays) : baseline,
    discountPct: t.discountPct,
  };
}

export interface ProposalItem {
  item: VendorOpenItem;
  discountInr: number;
  payInr: number;
  reason: string;
}

export interface PaymentProposal {
  vendors: { vendor: string; items: ProposalItem[]; total: number; discount: number }[];
  exceptions: { item: VendorOpenItem; reason: string }[];
  total: number;
}

/** F110 proposal: which open items are due (or worth paying early for discount) by the next run date. */
export function proposePayments(state: GameState, params: PaymentRunParams): PaymentProposal {
  const run = dayIndexOf(params.runDate);
  const next = dayIndexOf(params.nextRunDate);
  const byVendor = new Map<string, ProposalItem[]>();
  const exceptions: PaymentProposal['exceptions'] = [];
  for (const oi of state.openItems) {
    if (oi.cleared) continue;
    if (params.vendors?.length && !params.vendors.includes(oi.vendor)) continue;
    if (oi.blocked) {
      exceptions.push({ item: oi, reason: 'Payment block R — release in MRBR first' });
      continue;
    }
    const discountOpen = oi.discountPct > 0 && run <= dayIndexOf(oi.discountDate);
    const dueByNext = dayIndexOf(oi.dueDate) <= next;
    if (oi.amountInr < 0 || discountOpen || dueByNext) {
      const discountInr = discountOpen && oi.amountInr > 0 ? round2(oi.amountInr * oi.discountPct) : 0;
      const reason = oi.amountInr < 0 ? 'Credit memo offset' : discountOpen ? `Pay early — ${(oi.discountPct * 100).toFixed(0)}% discount until ${oi.discountDate}` : `Due ${oi.dueDate}`;
      const list = byVendor.get(oi.vendor) ?? [];
      list.push({ item: oi, discountInr, payInr: round2(oi.amountInr - discountInr), reason });
      byVendor.set(oi.vendor, list);
    } else {
      exceptions.push({ item: oi, reason: `Not yet due (due ${oi.dueDate}) — will be picked up by a later run` });
    }
  }
  const vendors: PaymentProposal['vendors'] = [];
  for (const [vendor, items] of byVendor) {
    const total = round2(items.reduce((s, i) => s + i.payInr, 0));
    const discount = round2(items.reduce((s, i) => s + i.discountInr, 0));
    if (total <= 0) {
      for (const i of items) exceptions.push({ item: i.item, reason: 'Vendor balance is not a payable amount (credit exceeds debit)' });
      continue;
    }
    vendors.push({ vendor, items, total, discount });
  }
  return { vendors, exceptions, total: round2(vendors.reduce((s, v) => s + v.total, 0)) };
}
