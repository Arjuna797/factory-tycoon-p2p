import type { Difficulty } from '@/domain/documents/types';

/** Invoice-verification and goods-receipt tolerances by difficulty (simplified). */
export interface ToleranceSet {
  /** PP — price variance allowed on an invoice line, as a fraction of the PO price. */
  priceVariancePct: number;
  /** Absolute cap in INR for the price variance. */
  priceVarianceAbsInr: number;
  /** DQ — quantity invoiced above (GR qty − already invoiced) is not allowed without a block. */
  qtyOverInvoicePct: number;
  /** Over/under-delivery tolerance on goods receipt vs open PO quantity. */
  overDeliveryPct: number;
  underDeliveryPct: number;
}

export const tolerances: Record<Difficulty, ToleranceSet> = {
  learner: { priceVariancePct: 0.05, priceVarianceAbsInr: 2_000_000, qtyOverInvoicePct: 0.02, overDeliveryPct: 0.1, underDeliveryPct: 0.1 },
  professional: { priceVariancePct: 0.02, priceVarianceAbsInr: 500_000, qtyOverInvoicePct: 0, overDeliveryPct: 0.05, underDeliveryPct: 0.05 },
  auditor: { priceVariancePct: 0.005, priceVarianceAbsInr: 100_000, qtyOverInvoicePct: 0, overDeliveryPct: 0.02, underDeliveryPct: 0.02 },
};
