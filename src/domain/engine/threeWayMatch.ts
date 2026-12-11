import type { MatchLine, PurchaseOrder } from '../documents/types';
import type { ToleranceSet } from '@/config/tolerances';
import { round2 } from './money';

export interface InvoiceLineInput {
  poItem: number;
  qty: number;
  amount: number;
}

export interface MatchResult {
  lines: MatchLine[];
  blockReasons: string[];
  errors: string[];
}

/**
 * 3-way match: PO (ordered qty & price) vs GR (received qty net of returns) vs invoice.
 * Price variance (PP) and quantity variance (DQ) beyond tolerance → payment block R.
 */
export function threeWayMatch(po: PurchaseOrder, lines: InvoiceLineInput[], tol: ToleranceSet, rate: number): MatchResult {
  const out: MatchLine[] = [];
  const blockReasons: string[] = [];
  const errors: string[] = [];
  for (const l of lines) {
    const item = po.items.find((i) => i.item === l.poItem);
    if (!item) {
      errors.push(`PO item ${l.poItem} does not exist.`);
      continue;
    }
    const isService = item.itemCategory === 'D';
    const grNet = isService ? (item.sesValue > 0 ? 1 : 0) : item.grQty - item.returnedQty;
    const openToInvoice = grNet - item.invoicedQty;
    if (item.grBasedIv && openToInvoice <= 0 && l.qty > 0) {
      errors.push(`Item ${l.poItem}: no goods receipt open for invoicing (GR-based invoice verification).`);
      continue;
    }
    const invPrice = l.qty > 0 ? l.amount / l.qty : 0;
    const variance = item.netPrice > 0 ? (invPrice - item.netPrice) / item.netPrice : 0;
    const varianceInr = Math.abs((invPrice - item.netPrice) * l.qty * rate);
    const priceOk = Math.abs(variance) <= tol.priceVariancePct + 1e-9 && varianceInr <= tol.priceVarianceAbsInr;
    const qtyOk = l.qty <= openToInvoice * (1 + tol.qtyOverInvoicePct) + 1e-9;
    if (!priceOk) blockReasons.push(`PP: item ${l.poItem} price variance ${(variance * 100).toFixed(2)}% exceeds tolerance ${(tol.priceVariancePct * 100).toFixed(1)}%`);
    if (!qtyOk) blockReasons.push(`DQ: item ${l.poItem} invoiced quantity ${l.qty} exceeds goods received not yet invoiced (${openToInvoice})`);
    out.push({
      poItem: l.poItem,
      poQty: item.qty,
      poPrice: item.netPrice,
      grQty: grNet,
      invQty: l.qty,
      invPrice: round2(invPrice * 10000) / 10000,
      qtyOk,
      priceOk,
      priceVariancePct: round2(variance * 100),
    });
  }
  return { lines: out, blockReasons, errors };
}
