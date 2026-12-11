import type { ZoneId } from '../documents/types';

export interface StoryStep {
  id: string;
  chapter: number;
  tcode: string;
  title: string;
  zone: ZoneId;
  objective: string;
  optional?: boolean;
}

export interface ChapterInfo {
  chapter: number;
  title: string;
  brief: string;
  mentor: string;
}

export const chapters: ChapterInfo[] = [
  { chapter: 1, title: 'Know your master data', brief: 'Every SAP document copies its defaults from master data. Learn the material, supplier, info record, source list and stock before you buy anything.', mentor: 'Welcome to Plant 1000. Before we spend a single rupee, I want you to know our lithium cell inside out — its planning data, who supplies it, at what price, and how much we hold.' },
  { chapter: 2, title: 'A requirement is born', brief: 'The pack line consumes cells every hour. When stock drops below the reorder point, MRP flags a shortage and you raise a purchase requisition.', mentor: 'The line is running. Keep an eye on the cell racks — when the amber beacon lights up we have crossed the reorder point. Check MD04, then raise and approve a requisition.' },
  { chapter: 3, title: 'Find the best supplier', brief: 'Request quotations from competing vendors, record their replies and compare effective landed cost — not just unit price.', mentor: 'Don\'t just re-order from habit. Ask VoltCell and Cellforce to quote, then compare landed cost, lead time and reliability before you choose.' },
  { chapter: 4, title: 'Place the import purchase order', brief: 'Convert the requisition and winning quotation into a legally binding PO with freight and customs as planned delivery costs.', mentor: 'Build the PO carefully: USD pricing, FOB Shenzhen, and BlueWave as the vendor for freight and customs. Then get it approved and transmit it.' },
  { chapter: 5, title: 'Receive and inspect', brief: 'Post the goods receipt into quality-inspection stock, test samples, decide usage and return anything defective.', mentor: 'The container is at the gate. Receive it into QI stock — nothing goes to the line until the lab clears it.' },
  { chapter: 6, title: 'Verify the invoice (3-way match)', brief: 'Match PO, GR and invoice. Variances beyond tolerance block the invoice for payment until someone reviews them.', mentor: 'VoltCell\'s invoice is in. Match it against the PO and what we actually accepted. If the price doesn\'t agree, the system will block it — that\'s the control working.' },
  { chapter: 7, title: 'Pay the supplier', brief: 'Review open items and run the automatic payment program to clear vendor liabilities, capturing cash discounts where possible.', mentor: 'Last mile: check the vendor line items and run F110. Pay on time — our supplier rating depends on it.' },
  { chapter: 8, title: 'Just-in-time motors', brief: 'Use a scheduling agreement with daily delivery schedules and Evaluated Receipt Settlement — no invoice from the vendor.', mentor: 'Motors come from across town every morning. Set up the scheduling agreement and delivery schedule, receive the truck straight to line-side, and let ERS create the invoice.' },
  { chapter: 9, title: 'Subcontract battery packs', brief: 'Provide cells and BMS boards to PowerPack Assemblers, receive finished packs and pay only the assembly fee.', mentor: 'Festive demand is beyond our pack line. We\'ll send cells and BMS boards to PowerPack Assemblers — they keep our material as special stock and charge us an assembly fee.' },
  { chapter: 10, title: 'Consumables, services and vendor evaluation', brief: 'Buy items for a cost centre without stock, procure a service with a service entry sheet, then evaluate your suppliers.', mentor: 'Two quick cycles: gloves charged straight to the assembly cost centre, and a calibration service accepted with a service entry sheet. Then we review every supplier\'s scorecard.' },
];

export const storySteps: StoryStep[] = [
  { id: '1.1', chapter: 1, tcode: 'MM03', title: 'Display material RM-1001', zone: 'control', objective: 'Open MM03 and review RM-1001 — basic, purchasing, MRP, quality and accounting views.' },
  { id: '1.2', chapter: 1, tcode: 'BP', title: 'Display supplier VoltCell', zone: 'purchasing', objective: 'Open BP and inspect supplier V-100001: currency, payment terms, Incoterms and bank.' },
  { id: '1.3', chapter: 1, tcode: 'ME13', title: 'Display purchasing info record', zone: 'purchasing', objective: 'Open ME13 to see the vendor price and planned delivery time for RM-1001.' },
  { id: '1.4', chapter: 1, tcode: 'ME03', title: 'Display source list', zone: 'purchasing', objective: 'Open ME03 to see which vendors may supply RM-1001.' },
  { id: '1.5', chapter: 1, tcode: 'MMBE', title: 'Stock overview', zone: 'store', objective: 'Open MMBE and read unrestricted, QI and blocked stock for RM-1001.' },

  { id: '2.1', chapter: 2, tcode: 'MIGO', title: 'Watch production consume cells (261)', zone: 'packStation', objective: 'Let the clock run. The pack line posts goods issues every game hour until stock falls below the reorder point (60,000 EA).' },
  { id: '2.2', chapter: 2, tcode: 'MD04', title: 'Check the stock/requirements list', zone: 'control', objective: 'Open MD04 for RM-1001 and find the date projected stock crosses safety stock.' },
  { id: '2.3', chapter: 2, tcode: 'ME51N', title: 'Create a purchase requisition', zone: 'purchasing', objective: 'Create a PR for RM-1001 (suggested 120,000 EA) for plant 1000, storage location RM01, purchasing group 001.' },
  { id: '2.4', chapter: 2, tcode: 'ME54N', title: 'Release the purchase requisition', zone: 'plantHead', objective: 'The PR value exceeds ₹10 lakh — approve it in ME54N.' },

  { id: '3.1', chapter: 3, tcode: 'ME41', title: 'Create RFQs', zone: 'purchasing', objective: 'Create RFQs for both V-100001 and V-100002 with reference to your PR.' },
  { id: '3.2', chapter: 3, tcode: 'ME47', title: 'Maintain quotations', zone: 'purchasing', objective: 'When both replies arrive in the inbox (≈2 game days), enter each price, lead time and Incoterms in ME47.' },
  { id: '3.3', chapter: 3, tcode: 'ME49', title: 'Compare prices and pick a winner', zone: 'purchasing', objective: 'Use ME49 to compare effective landed cost and choose the winning quotation.' },

  { id: '4.1', chapter: 4, tcode: 'ME21N', title: 'Create the import purchase order', zone: 'purchasing', objective: 'Adopt the PR and winning quotation into a PO (type NB, USD, FOB Shenzhen) with freight and customs conditions for BlueWave.' },
  { id: '4.2', chapter: 4, tcode: 'ME29N', title: 'Release the purchase order', zone: 'plantHead', objective: 'Approve the PO in ME29N.' },
  { id: '4.3', chapter: 4, tcode: 'ME9F', title: 'Transmit the PO', zone: 'purchasing', objective: 'Send the PO output to the vendor in ME9F.' },
  { id: '4.4', chapter: 4, tcode: 'ME23N', title: 'Track the shipment', zone: 'purchasing', objective: 'Display the PO in ME23N to follow its ETA. Fast-forward time until the truck reaches the gate.' },

  { id: '5.1', chapter: 5, tcode: 'MIGO', title: 'Post the goods receipt (101)', zone: 'dock', objective: 'Receive the delivery against the PO into quality-inspection stock with batch CELL2612A.' },
  { id: '5.2', chapter: 5, tcode: 'QA32', title: 'Record inspection results', zone: 'quality', objective: 'Measure the 10 sample cells and record the results.' },
  { id: '5.3', chapter: 5, tcode: 'QA11', title: 'Make the usage decision', zone: 'quality', objective: 'Accept good pallets into unrestricted stock; block any failed pallet.' },
  { id: '5.4', chapter: 5, tcode: 'MIGO', title: 'Return rejected goods (122)', zone: 'dock', objective: 'Return blocked cells to the vendor. (Only needed if you rejected any quantity.)', optional: true },

  { id: '6.1', chapter: 6, tcode: 'MIRO', title: 'Enter the supplier invoice', zone: 'finance', objective: 'Post VoltCell\'s invoice from the inbox against the PO. Watch the 3-way match.' },
  { id: '6.2', chapter: 6, tcode: 'MIRO', title: 'Enter the forwarder invoice', zone: 'finance', objective: 'Post BlueWave\'s freight & customs invoice as planned delivery costs.' },
  { id: '6.3', chapter: 6, tcode: 'MRBR', title: 'Release the blocked invoice', zone: 'finance', objective: 'If the invoice was blocked for price variance, review and release it.', optional: true },
  { id: '6.4', chapter: 6, tcode: 'MR11', title: 'Clear GR/IR differences (advanced)', zone: 'finance', objective: 'Period-end: clear any residual GR/IR balance on the PO.', optional: true },

  { id: '7.1', chapter: 7, tcode: 'FBL1N', title: 'Review vendor line items', zone: 'finance', objective: 'Open FBL1N and check due dates and discount dates.' },
  { id: '7.2', chapter: 7, tcode: 'F110', title: 'Run the automatic payment program', zone: 'finance', objective: 'Run F110 (parameters → proposal → payment run) to pay VoltCell and BlueWave.' },
  { id: '7.3', chapter: 7, tcode: 'F-53', title: 'Manual outgoing payment (alternative)', zone: 'finance', objective: 'Optional alternative for an urgent single payment.', optional: true },
  { id: '7.9', chapter: 7, tcode: '—', title: 'Cycle complete', zone: 'control', objective: 'All documents of the import PO are posted and paid.' },

  { id: '8.1', chapter: 8, tcode: 'ME31L', title: 'Create a scheduling agreement', zone: 'purchasing', objective: 'Create an LP scheduling agreement with V-100003 for RM-1003 (12-month validity).' },
  { id: '8.2', chapter: 8, tcode: 'ME38', title: 'Maintain the delivery schedule', zone: 'control', objective: 'Create daily schedule lines aligned to the production plan.' },
  { id: '8.3', chapter: 8, tcode: 'MIGO', title: 'Receive the JIT truck to line-side', zone: 'dock', objective: 'When the morning truck arrives, post GR against the scheduling agreement straight to LN01.' },
  { id: '8.4', chapter: 8, tcode: 'MRRL', title: 'Evaluated Receipt Settlement', zone: 'finance', objective: 'Run MRRL — the system creates the invoice from your goods receipts.' },
  { id: '8.5', chapter: 8, tcode: 'F110', title: 'Pay the motor vendor', zone: 'finance', objective: 'Run F110 for Pune Electro Motors.' },

  { id: '9.1', chapter: 9, tcode: 'ME21N', title: 'Create a subcontracting PO', zone: 'purchasing', objective: 'Order SF-2001 from V-100006 with item category L.' },
  { id: '9.2', chapter: 9, tcode: 'ME2O', title: 'Provide components (541)', zone: 'store', objective: 'Transfer cells and BMS boards to the subcontractor as special stock O.' },
  { id: '9.3', chapter: 9, tcode: 'MIGO', title: 'Receive finished packs (101 + 543)', zone: 'dock', objective: 'Receive the packs; components are consumed automatically.' },
  { id: '9.4', chapter: 9, tcode: 'MIRO', title: 'Invoice the assembly fee', zone: 'finance', objective: 'Verify the subcontractor\'s fee invoice in MIRO.' },
  { id: '9.5', chapter: 9, tcode: 'F110', title: 'Pay the subcontractor', zone: 'finance', objective: 'Pay PowerPack Assemblers in F110.' },

  { id: '10.1', chapter: 10, tcode: 'ME21N', title: 'Consumables cycle (account assignment K)', zone: 'purchasing', objective: 'Order NV-9001 gloves for cost centre 4100, receive them (no stock), invoice and pay.' },
  { id: '10.2', chapter: 10, tcode: 'ML81N', title: 'Service cycle (item category D)', zone: 'assembly', objective: 'Order SV-9501, accept the service entry sheet after the work, then invoice and pay.' },
  { id: '10.3', chapter: 10, tcode: 'ME61', title: 'Vendor evaluation', zone: 'control', objective: 'Review supplier scorecards built from your game history.' },
];

export const stepById = new Map(storySteps.map((s) => [s.id, s]));

export function stepsOfChapter(chapter: number): StoryStep[] {
  return storySteps.filter((s) => s.chapter === chapter);
}

export const FINAL_CHAPTER = 10;
