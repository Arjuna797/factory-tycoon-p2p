export interface GlossaryTerm {
  term: string;
  short: string;
  definition: string;
  tcodes?: string[];
}

export const glossary: GlossaryTerm[] = [
  { term: 'Purchase Requisition', short: 'PR', definition: 'An internal request asking purchasing to buy something. No vendor commitment and no accounting impact.', tcodes: ['ME51N', 'ME54N', 'ME5A'] },
  { term: 'Request for Quotation', short: 'RFQ', definition: 'A request sent to one or more vendors to submit a price and delivery offer. Their reply is the quotation.', tcodes: ['ME41', 'ME47', 'ME49'] },
  { term: 'Purchase Order', short: 'PO', definition: 'A legally binding order to a vendor for goods or services at agreed prices and dates. Creates a commitment but no accounting entry.', tcodes: ['ME21N', 'ME23N'] },
  { term: 'Goods Receipt', short: 'GR', definition: 'Posting that goods have physically arrived. Increases stock and posts Dr Inventory / Cr GR/IR.', tcodes: ['MIGO'] },
  { term: 'Invoice Receipt', short: 'IR', definition: 'Posting of the vendor\'s invoice in logistics invoice verification. Clears GR/IR and creates the vendor liability.', tcodes: ['MIRO'] },
  { term: 'GR/IR clearing account', short: 'GR/IR', definition: 'A temporary account credited at goods receipt and debited at invoice receipt. When both are posted for the same quantity and price it nets to zero.', tcodes: ['MR11'] },
  { term: '3-way match', short: '3WM', definition: 'Comparing PO (what we ordered and at what price), GR (what we received) and invoice (what we are billed). Differences beyond tolerance block the invoice.', tcodes: ['MIRO', 'MRBR'] },
  { term: 'Movement type', short: 'BWART', definition: 'A 3-digit key that defines a goods movement: 101 GR, 122 return to vendor, 261 issue to production, 321 QI → unrestricted, 350 → blocked, 541 to subcontractor, 543 consumption at subcontractor.', tcodes: ['MIGO', 'MB51'] },
  { term: 'Batch', short: 'CHARG', definition: 'A quantity of material produced together with uniform properties, tracked separately (e.g. cell lot CELL2612A).', tcodes: ['MIGO', 'MMBE'] },
  { term: 'Quality-inspection stock', short: 'QI stock', definition: 'Stock that has been received but cannot be used until quality releases it with a usage decision.', tcodes: ['QA32', 'QA11'] },
  { term: 'Blocked stock', short: 'BLK', definition: 'Stock that must not be used — typically rejected goods waiting to be returned.', tcodes: ['QA11', 'MIGO'] },
  { term: 'Unrestricted-use stock', short: 'UNR', definition: 'Stock freely available for production and issue.', tcodes: ['MMBE'] },
  { term: 'Incoterms', short: 'INCO1', definition: 'International trade terms that define where risk and cost pass from seller to buyer. FOB Shenzhen: the vendor loads the ship; we pay sea freight and import costs.' },
  { term: 'Planned delivery costs', short: 'FRB1 / ZCUS', definition: 'Freight, customs and similar costs entered as PO conditions, often payable to a different vendor (the forwarder). Credited to clearing accounts at GR and cleared by the forwarder\'s invoice.', tcodes: ['ME21N', 'MIRO'] },
  { term: 'Scheduling agreement', short: 'LP', definition: 'A long-term outline agreement where deliveries are called off with schedule lines — ideal for just-in-time supply.', tcodes: ['ME31L', 'ME38'] },
  { term: 'Evaluated Receipt Settlement', short: 'ERS', definition: 'Self-billing: the buyer creates the invoice from goods receipts and PO prices; the vendor sends no invoice.', tcodes: ['MRRL'] },
  { term: 'Subcontracting', short: 'Item cat. L', definition: 'We provide components to a vendor who processes them into a finished part and charges a processing fee.', tcodes: ['ME21N', 'ME2O', 'MIGO'] },
  { term: 'Special stock O', short: 'SOBKZ O', definition: 'Material provided to a vendor (subcontractor). It is still owned by us and stays on our balance sheet.', tcodes: ['ME2O'] },
  { term: 'Account assignment', short: 'KNTTP', definition: 'Tells the system to charge a purchase to a cost object (K = cost centre) instead of stock. The GR posts to expense; no stock is created.', tcodes: ['ME21N'] },
  { term: 'Service entry sheet', short: 'SES', definition: 'Record of services performed. Its acceptance acts like a goods receipt for service POs (item category D).', tcodes: ['ML81N'] },
  { term: 'Payment block', short: 'ZLSPR R', definition: 'An indicator that stops an open item from being paid. Block R is set automatically by invoice verification when variances exceed tolerance.', tcodes: ['MRBR'] },
  { term: 'Cash discount', short: 'Skonto', definition: 'A discount for paying early, e.g. 2/10 net 30 = 2% off if paid within 10 days, otherwise full amount within 30.', tcodes: ['F110'] },
  { term: 'Release strategy', short: 'FRG', definition: 'An approval workflow for PRs and POs, usually by value. Unreleased documents cannot be processed further.', tcodes: ['ME54N', 'ME29N'] },
  { term: 'Purchasing info record', short: 'EINA/EINE', definition: 'Vendor-material specific purchasing data such as net price and planned delivery time.', tcodes: ['ME13'] },
  { term: 'Source list', short: 'EORD', definition: 'Defines which vendors are allowed, fixed or blocked for a material in a period.', tcodes: ['ME03', 'ME01'] },
  { term: 'Moving-average price', short: 'V', definition: 'A valuation method where the material\'s price is recalculated with each receipt (total value / total quantity).', tcodes: ['MM03'] },
  { term: 'Reorder point', short: 'MINBE', definition: 'Stock level that triggers replenishment in reorder-point planning (MRP type VB). Covers demand during lead time plus safety stock.', tcodes: ['MD04', 'MD01N'] },
  { term: 'Inspection lot', short: 'QALS', definition: 'A request to inspect a quantity of material — created automatically at GR when inspection type 01 is active.', tcodes: ['QA32', 'QA11'] },
  { term: 'Usage decision', short: 'UD', definition: 'The quality decision on an inspection lot that moves stock out of QI stock (accept, reject or partial).', tcodes: ['QA11'] },
  { term: 'Universal journal', short: 'ACDOCA', definition: 'The single S/4HANA table holding all accounting line items.', tcodes: ['SE16N'] },
  { term: 'Exchange-rate difference', short: 'FX diff', definition: 'When the rate on the invoice date differs from the PO/GR rate, the difference is posted to a separate account, not to inventory.', tcodes: ['MIRO'] },
  { term: 'T-code', short: 'Transaction code', definition: 'A short code that opens a transaction directly, e.g. ME21N. Prefix /n to leave the current screen first.' },
];
