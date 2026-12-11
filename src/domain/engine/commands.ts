import type { AccountAssignment, Currency, ItemCategory, PaymentTermsKey, Sloc } from '../documents/types';

export interface PoItemInput {
  material: string;
  qty: number;
  netPrice: number;
  sloc: Sloc | '';
  deliveryDate: string;
  prNumber?: string;
  rfqNumber?: string;
  itemCategory?: ItemCategory;
  accountAssignment?: AccountAssignment;
  costCenter?: string;
}

export interface PoInput {
  vendor: string;
  currency: Currency;
  incoterms: string;
  incotermsPlace: string;
  paymentTerms?: PaymentTermsKey;
  purchasingGroup: string;
  items: PoItemInput[];
  freightInr?: number;
  customsInr?: number;
  forwarder?: string;
  grBasedIv?: boolean;
}

export interface InvoiceInput {
  po: string;
  invoiceDate: string;
  reference: string;
  items: { poItem: number; qty: number; amount: number }[];
  taxAmount: number;
  grossAmount: number;
  creditMemo?: boolean;
}

export interface DcInvoiceInput {
  po: string;
  vendor: string;
  invoiceDate: string;
  reference: string;
  freight: number;
  customs: number;
  grossAmount: number;
}

export interface PaymentRunParams {
  runDate: string;
  runId: string;
  nextRunDate: string;
  vendors?: string[];
  method: 'T';
}

export type Command =
  | { type: 'ADVANCE'; minutes: number; realSeconds?: number }
  | { type: 'SET_SPEED'; speed: 0 | 1 | 5 | 20 }
  | { type: 'VIEW'; tcode: string; object?: string }
  | { type: 'CREATE_PR'; material: string; qty: number; deliveryDate: string; sloc: Sloc | ''; purchasingGroup: string; plant?: string; accountAssignment?: AccountAssignment; costCenter?: string; itemCategory?: ItemCategory }
  | { type: 'RELEASE_PR'; number: string }
  | { type: 'CREATE_RFQ'; prNumber: string; vendors: string[]; deadline: string }
  | { type: 'MAINTAIN_QUOTATION'; rfq: string; price: number; leadDays: number; incoterms: string }
  | { type: 'SELECT_QUOTATION'; rfq: string }
  | { type: 'CREATE_PO'; input: PoInput }
  | { type: 'RELEASE_PO'; number: string }
  | { type: 'SEND_PO'; number: string }
  | { type: 'POST_GR'; po: string; item: number; qty: number; deliveryNoteQty: number; batch?: string; deliveryNote?: string }
  | { type: 'RECORD_RESULTS'; lot: string }
  | { type: 'USAGE_DECISION'; lot: string; acceptedQty: number; rejectedQty: number }
  | { type: 'RETURN_DELIVERY'; po: string; item: number; qty: number; batch: string; reason: string }
  | { type: 'POST_INVOICE'; input: InvoiceInput }
  | { type: 'POST_DC_INVOICE'; input: DcInvoiceInput }
  | { type: 'RELEASE_INVOICE'; number: string }
  | { type: 'CLEAR_GRIR'; po: string }
  | { type: 'PAYMENT_RUN'; params: PaymentRunParams }
  | { type: 'MANUAL_PAYMENT'; vendor: string; openItemIds: string[] }
  | { type: 'CREATE_SA'; vendor: string; material: string; targetQty: number; validTo: string; netPrice: number }
  | { type: 'MAINTAIN_SCHEDULE'; sa: string; lines: { date: string; qty: number }[] }
  | { type: 'POST_GR_SA'; sa: string; line: number; qty: number }
  | { type: 'ERS_SETTLE'; vendor?: string }
  | { type: 'PROVIDE_COMPONENTS'; po: string }
  | { type: 'POST_GR_SUBCON'; po: string; item: number; qty: number }
  | { type: 'CREATE_SES'; po: string; item: number; valueInr: number; description: string }
  | { type: 'MRP_RUN' }
  | { type: 'MARK_READ'; kind: 'alert' | 'inbox'; id?: string }
  | { type: 'HINT_USED' };

/** T-code that each command belongs to — used for Story-mode locks and scoring. */
export const commandTcode: Partial<Record<Command['type'], string>> = {
  CREATE_PR: 'ME51N', RELEASE_PR: 'ME54N', CREATE_RFQ: 'ME41', MAINTAIN_QUOTATION: 'ME47', SELECT_QUOTATION: 'ME49',
  CREATE_PO: 'ME21N', RELEASE_PO: 'ME29N', SEND_PO: 'ME9F', POST_GR: 'MIGO', RECORD_RESULTS: 'QA32', USAGE_DECISION: 'QA11',
  RETURN_DELIVERY: 'MIGO', POST_INVOICE: 'MIRO', POST_DC_INVOICE: 'MIRO', RELEASE_INVOICE: 'MRBR', CLEAR_GRIR: 'MR11',
  PAYMENT_RUN: 'F110', MANUAL_PAYMENT: 'F-53', CREATE_SA: 'ME31L', MAINTAIN_SCHEDULE: 'ME38', POST_GR_SA: 'MIGO',
  ERS_SETTLE: 'MRRL', PROVIDE_COMPONENTS: 'ME2O', POST_GR_SUBCON: 'MIGO', CREATE_SES: 'ML81N', MRP_RUN: 'MD01N',
};
