/** Illustrative number ranges (first number assigned). Real systems configure these per client. */
export const numberRanges = {
  PR: 1000000001,
  RFQ: 6000000001,
  PO: 4500000001,
  SA: 5500000001,
  MATDOC: 5000000001,
  INSPLOT: 10000000001,
  INVOICE: 5105600001,
  FIDOC: 100000001,
  PAYMENT: 1500000001,
  SES: 1000000001,
} as const;

export type NumberRangeKey = keyof typeof numberRanges;

export const numberRangeDigits: Record<NumberRangeKey, number> = {
  PR: 10,
  RFQ: 10,
  PO: 10,
  SA: 10,
  MATDOC: 10,
  INSPLOT: 12,
  INVOICE: 10,
  FIDOC: 10,
  PAYMENT: 10,
  SES: 10,
};
