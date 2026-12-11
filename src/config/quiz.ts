export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

/** Optional 5-question check at the end of each chapter. */
export const quizzes: Record<number, QuizQuestion[]> = {
  1: [
    { q: 'Which table holds storage-location stock?', options: ['MARA', 'MARD', 'EKPO', 'LFA1'], answer: 1, why: 'MARD stores stock per material, plant and storage location.' },
    { q: 'Where does ME21N get the proposed net price from?', options: ['The source list', 'The purchasing info record', 'The BOM', 'The vendor bank data'], answer: 1, why: 'Info records (EINA/EINE) hold vendor-material prices.' },
    { q: 'What does a "fixed" source-list entry do?', options: ['Blocks the vendor', 'Proposes that vendor automatically', 'Sets the price', 'Creates a PO'], answer: 1, why: 'A fixed source is proposed automatically in requisitions and POs.' },
    { q: 'RM-1001 has "QI on GR" active. Where does received stock go?', options: ['Unrestricted', 'Quality-inspection stock', 'Blocked', 'Special stock O'], answer: 1, why: 'Inspection type 01 posts the GR into QI stock.' },
    { q: 'Which valuation does RM-1001 use?', options: ['Standard price (S)', 'Moving-average price (V)', 'FIFO', 'No valuation'], answer: 1, why: 'Price control V — moving average.' },
  ],
  2: [
    { q: 'Which movement type is a goods issue to production?', options: ['101', '261', '321', '541'], answer: 1, why: '261 issues stock to an order; FI: Dr Consumption / Cr Inventory.' },
    { q: 'What triggers reorder-point planning?', options: ['Stock below the reorder point', 'A new vendor', 'A paid invoice', 'Month end'], answer: 0, why: 'MRP type VB proposes procurement when available stock falls below the reorder point.' },
    { q: 'What accounting entry does a purchase requisition create?', options: ['Dr Inventory / Cr GR/IR', 'None', 'Dr Vendor / Cr Bank', 'Dr Expense / Cr Vendor'], answer: 1, why: 'A PR is internal and has no FI impact.' },
    { q: 'Why did the PR need ME54N?', options: ['It was a service', 'Its value exceeded the release threshold', 'The vendor is foreign', 'It had no storage location'], answer: 1, why: 'Release strategies are typically value-based.' },
    { q: 'Which T-code shows projected stock over time?', options: ['MMBE', 'MD04', 'MB51', 'ME2M'], answer: 1, why: 'MD04 is the stock/requirements list.' },
  ],
  3: [
    { q: 'What is the vendor\'s reply to an RFQ called?', options: ['Invoice', 'Quotation', 'Acknowledgement', 'Contract'], answer: 1, why: 'Quotations are maintained in ME47.' },
    { q: 'Why might the lowest unit price not win in ME49?', options: ['Freight, duty, quality and lead time change the real cost', 'ME49 sorts alphabetically', 'USD prices are ignored', 'It always wins'], answer: 0, why: 'Effective (landed + risk) cost decides.' },
    { q: 'Which document category is an RFQ in EKKO?', options: ['F', 'A', 'L', 'K'], answer: 1, why: 'BSTYP A = RFQ; F = PO; L = scheduling agreement.' },
    { q: 'What happens to losing quotations?', options: ['Deleted', 'Rejection output is sent', 'Converted to POs', 'Paid'], answer: 1, why: 'They are marked rejected and a rejection letter can be printed.' },
    { q: 'What does choosing a winner update?', options: ['The info record', 'The bank master', 'Batch data', 'The BOM'], answer: 0, why: 'The winning price can update the purchasing info record.' },
  ],
  4: [
    { q: 'What does saving a PO post to FI?', options: ['Dr Inventory / Cr Vendor', 'Nothing — it is a commitment', 'Dr Vendor / Cr Bank', 'Dr GR/IR / Cr Vendor'], answer: 1, why: 'POs create commitments but no accounting entry.' },
    { q: 'Under FOB Shenzhen, who pays sea freight?', options: ['The seller', 'The buyer', 'The port', 'Nobody'], answer: 1, why: 'Risk and cost pass once goods are on board.' },
    { q: 'Why is BlueWave entered on the freight condition?', options: ['It is the vendor for planned delivery costs', 'It makes cells', 'It is the bank', 'It is the plant'], answer: 0, why: 'Delivery costs can be invoiced by a different vendor.' },
    { q: 'What does ME9F do?', options: ['Releases the PO', 'Transmits PO output to the vendor', 'Posts a GR', 'Pays the vendor'], answer: 1, why: 'Output processing sends the PO.' },
    { q: 'Which table stores PO schedule lines?', options: ['EKET', 'EKBE', 'EBAN', 'RSEG'], answer: 0, why: 'EKET = schedule lines; EKBE = PO history.' },
  ],
  5: [
    { q: 'GR for a PO with QI active posts stock to…', options: ['Unrestricted', 'QI stock', 'Blocked', 'Consignment'], answer: 1, why: 'Inspection type 01 at GR.' },
    { q: 'Which movement moves QI → unrestricted?', options: ['101', '321', '350', '122'], answer: 1, why: '321 via usage decision.' },
    { q: 'Does a usage decision post an FI document?', options: ['Yes, Dr Inventory', 'No — value does not change', 'Yes, Dr Expense', 'Only for blocked stock'], answer: 1, why: 'Stock-type changes within the plant are not valuated.' },
    { q: 'Return to vendor (122) posts…', options: ['Dr GR/IR / Cr Inventory', 'Dr Inventory / Cr GR/IR', 'Dr Vendor / Cr Bank', 'Nothing'], answer: 0, why: 'It reverses the GR value.' },
    { q: 'At GR, planned freight is credited to…', options: ['Vendor', 'Freight clearing', 'Bank', 'Revenue'], answer: 1, why: 'Freight clearing is later debited by the forwarder invoice.' },
  ],
  6: [
    { q: 'What three documents does the 3-way match compare?', options: ['PR, PO, GR', 'PO, GR, invoice', 'RFQ, PO, invoice', 'GR, invoice, payment'], answer: 1, why: 'PO price, GR quantity, invoice.' },
    { q: 'An invoice price 2.9% above the PO with 2% tolerance…', options: ['Is rejected', 'Posts with payment block R', 'Posts and is paid', 'Creates a new PO'], answer: 1, why: 'Variances beyond tolerance block for payment.' },
    { q: 'Where does an exchange-rate difference go?', options: ['Inventory', 'A separate exchange-difference account', 'GR/IR', 'Vendor'], answer: 1, why: 'Exchange differences are posted separately.' },
    { q: 'Which T-code releases blocked invoices?', options: ['MR11', 'MRBR', 'MRRL', 'F110'], answer: 1, why: 'MRBR.' },
    { q: 'After GR and IR for the same quantity and price, GR/IR is…', options: ['Zero', 'Equal to the vendor balance', 'Equal to inventory', 'Negative'], answer: 0, why: 'GR credits and IR debits cancel.' },
  ],
  7: [
    { q: 'F110 posts…', options: ['Dr Bank / Cr Vendor', 'Dr Vendor / Cr Bank', 'Dr GR/IR / Cr Bank', 'Nothing'], answer: 1, why: 'Payment clears the liability.' },
    { q: 'Items due before the next run date are…', options: ['Skipped', 'Paid in this run', 'Blocked', 'Deleted'], answer: 1, why: 'Otherwise they would be overdue by the next run.' },
    { q: '2/10 net 30 means…', options: ['2% discount within 10 days, else net in 30', '10% discount within 2 days', 'Pay in 2 instalments', '30% deposit'], answer: 0, why: 'Classic cash-discount terms.' },
    { q: 'Which T-code lists vendor open items?', options: ['FBL1N', 'ME2N', 'MB51', 'MD04'], answer: 0, why: 'FBL1N.' },
    { q: 'F-53 is…', options: ['A manual outgoing payment', 'An invoice', 'A GR', 'A release'], answer: 0, why: 'Same clearing result as F110, for one payment.' },
  ],
  8: [
    { q: 'A scheduling agreement has document type…', options: ['NB', 'LP', 'AN', 'FO'], answer: 1, why: 'LP.' },
    { q: 'Deliveries under a scheduling agreement are called off with…', options: ['Schedule lines', 'Separate POs', 'RFQs', 'Invoices'], answer: 0, why: 'ME38 schedule lines.' },
    { q: 'With ERS the vendor…', options: ['Sends no invoice', 'Sends two invoices', 'Must be foreign', 'Is paid in cash'], answer: 0, why: 'The buyer settles from GRs.' },
    { q: 'MRRL posts…', options: ['Dr GR/IR / Cr Vendor', 'Dr Inventory / Cr GR/IR', 'Dr Vendor / Cr Bank', 'Nothing'], answer: 0, why: 'It is an invoice posting.' },
    { q: 'A late JIT truck can cause…', options: ['A line stoppage', 'A payment block', 'An RFQ', 'A batch split'], answer: 0, why: 'Line-side stock is minimal.' },
  ],
  9: [
    { q: 'Subcontracting PO item category is…', options: ['K', 'L', 'D', 'S'], answer: 1, why: 'L.' },
    { q: 'Movement 541 posts…', options: ['Dr Inventory / Cr Bank', 'No FI entry — stock still owned', 'Dr Expense / Cr Inventory', 'Dr GR/IR / Cr Vendor'], answer: 1, why: 'Transfer to special stock O.' },
    { q: 'At GR of packs, components are consumed with…', options: ['261', '543', '122', '321'], answer: 1, why: '543 consumes components at the subcontractor.' },
    { q: 'Pack value equals…', options: ['Fee only', 'Components only', 'Components + fee', 'Sale price'], answer: 2, why: 'Components at MAP + processing fee.' },
    { q: 'The subcontractor invoices…', options: ['The full pack value', 'Only the processing fee', 'Nothing', 'The cells'], answer: 1, why: 'We already own the components.' },
  ],
  10: [
    { q: 'Account assignment K means…', options: ['Charge to a cost centre', 'Consignment', 'Subcontracting', 'Stock transfer'], answer: 0, why: 'K = cost centre.' },
    { q: 'GR for a K-item posts…', options: ['Dr Cost-centre expense / Cr GR/IR', 'Dr Inventory / Cr GR/IR', 'Nothing', 'Dr Vendor / Cr Bank'], answer: 0, why: 'No stock is created.' },
    { q: 'For a service PO the GR equivalent is…', options: ['A service entry sheet', 'A batch', 'A quotation', 'A schedule line'], answer: 0, why: 'ML81N / Manage Service Entry Sheets.' },
    { q: 'Service PO item category is…', options: ['D', 'L', 'K', 'B'], answer: 0, why: 'D.' },
    { q: 'ME61 vendor evaluation main criteria are…', options: ['Price, quality, delivery, service', 'Colour, size, weight', 'Bank, tax, address', 'Plant, sloc, batch'], answer: 0, why: 'Standard main criteria.' },
  ],
};
