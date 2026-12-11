import type { ModuleChip, ZoneId } from '../documents/types';
import type { DocColorKey } from '@/config/palette';
import { unlockChapter } from './unlocks';

export interface TxInput {
  label: string;
  tech: string;
  help: string;
}

export interface TxEntry {
  dr: string;
  cr: string;
}

export interface TransactionDef {
  tcode: string;
  name: string;
  module: ModuleChip;
  zone: ZoneId;
  doc?: DocColorKey;
  menu: string[];
  why: { simple: string; sap: string };
  analogy: string;
  prev: string[];
  next: string[];
  inputs: TxInput[];
  onSave: {
    documents: string;
    tables: string[];
    stock: string;
    accounting: TxEntry[] | 'none';
    status: string;
    event3d: string;
  };
  errors: { msg: string; fix: string }[];
  unlockChapter: number;
}

type Def = Omit<TransactionDef, 'unlockChapter'>;

const I = (label: string, tech: string, help: string): TxInput => ({ label, tech, help });
const MM = ['Logistics', 'Materials Management'];
const PUR = [...MM, 'Purchasing'];
const IM = [...MM, 'Inventory Management'];
const IV = [...MM, 'Logistics Invoice Verification'];
const AP = ['Accounting', 'Financial Accounting', 'Accounts Payable'];

const defs: Def[] = [
  {
    tcode: 'MM03', name: 'Display Material', module: 'MM-PUR', zone: 'control', menu: [...MM, 'Material Master'],
    why: { simple: 'See everything the company knows about a part — how it is bought, planned, inspected and valued.', sap: 'Displays the material master views (MARA/MARC/MARD/MBEW). Every purchasing document copies defaults from here.' },
    analogy: 'Like reading the full product spec sheet before you order anything.',
    prev: [], next: ['BP'],
    inputs: [I('Material', 'MATNR', 'The 18-character material number, e.g. RM-1001.'), I('Plant', 'WERKS', 'Plant-level views (MRP, quality) depend on the plant — use 1000.')],
    onSave: { documents: 'None — display only', tables: ['MARA', 'MARC', 'MARD', 'MBEW'], stock: 'No change', accounting: 'none', status: 'Step 1.1 complete', event3d: 'Data Model view highlights MARA, MARC, MARD, MBEW' },
    errors: [{ msg: 'Material does not exist', fix: 'Use F4 value help to pick a material from the list.' }],
  },
  {
    tcode: 'BP', name: 'Display Business Partner (Supplier)', module: 'MM-PUR', zone: 'purchasing', menu: ['Cross-Application', 'Business Partner'],
    why: { simple: 'Check who the supplier is, where they are, how and when we pay them.', sap: 'S/4HANA maintains suppliers as business partners (BUT000) with the supplier role (LFA1), company-code data (LFB1) and purchasing-org data (LFM1).' },
    analogy: 'Like checking a contact card plus the bank details before you send a payment.',
    prev: ['MM03'], next: ['ME13'],
    inputs: [I('Business partner', 'PARTNER / LIFNR', 'Supplier number, e.g. V-100001.'), I('Role', 'BU_ROLE', 'FLVN00 (supplier) / FLVN01 (purchasing).')],
    onSave: { documents: 'None — display only', tables: ['BUT000', 'LFA1', 'LFB1', 'LFM1'], stock: 'No change', accounting: 'none', status: 'Step 1.2 complete', event3d: 'The vendor pin lights up on the global sourcing map' },
    errors: [{ msg: 'Partner not extended to purchasing org 1000', fix: 'Extend the supplier role for EKORG 1000 (LFM1) before ordering.' }],
  },
  {
    tcode: 'ME13', name: 'Display Purchasing Info Record', module: 'MM-PUR', zone: 'purchasing', menu: [...PUR, 'Master Data', 'Info Record'],
    why: { simple: 'See the agreed price and delivery time for one supplier + one material.', sap: 'Info records (EINA/EINE) store vendor-material conditions; ME21N proposes the net price and planned delivery time from them.' },
    analogy: 'Like a saved price quote from your usual shop.',
    prev: ['BP'], next: ['ME03'],
    inputs: [I('Supplier', 'LIFNR', 'Vendor number.'), I('Material', 'MATNR', 'Material number.'), I('Purchasing org', 'EKORG', 'Use 1000.')],
    onSave: { documents: 'None — display only', tables: ['EINA', 'EINE'], stock: 'No change', accounting: 'none', status: 'Step 1.3 complete', event3d: 'Data Model view highlights EINA, EINE' },
    errors: [{ msg: 'No info record for vendor/material', fix: 'Create one with ME11, or the price must be entered manually in the PO.' }],
  },
  {
    tcode: 'ME03', name: 'Display Source List', module: 'MM-PUR', zone: 'purchasing', menu: [...PUR, 'Master Data', 'Source List'],
    why: { simple: 'See which suppliers are allowed (or fixed) for a material.', sap: 'The source list (EORD) defines allowed, fixed and blocked sources per material/plant and validity period.' },
    analogy: 'Like the approved-supplier list the auditors check.',
    prev: ['ME13'], next: ['MMBE'],
    inputs: [I('Material', 'MATNR', 'Material number.'), I('Plant', 'WERKS', '1000.')],
    onSave: { documents: 'None — display only', tables: ['EORD'], stock: 'No change', accounting: 'none', status: 'Step 1.4 complete', event3d: 'Data Model view highlights EORD' },
    errors: [{ msg: 'No source of supply found', fix: 'Maintain the source list (ME01) or an info record for the vendor.' }],
  },
  {
    tcode: 'ME01', name: 'Maintain Source List', module: 'MM-PUR', zone: 'purchasing', menu: [...PUR, 'Master Data', 'Source List'],
    why: { simple: 'Add or block suppliers allowed for a material.', sap: 'Maintains EORD. In this simulation it opens the source-list display — the seed data already contains the approved sources.' },
    analogy: 'Like updating the approved-supplier list.',
    prev: ['ME03'], next: ['ME21N'],
    inputs: [I('Material', 'MATNR', 'Material.'), I('Vendor', 'LIFNR', 'Supplier to allow.'), I('Fixed', 'FLIFN', 'A fixed source is proposed automatically.')],
    onSave: { documents: 'Source-list record', tables: ['EORD'], stock: 'No change', accounting: 'none', status: 'Source list updated', event3d: '—' },
    errors: [],
  },
  {
    tcode: 'MMBE', name: 'Stock Overview', module: 'MM-IM', zone: 'store', menu: [...IM, 'Environment', 'Stock'],
    why: { simple: 'See how much stock exists — usable, under inspection and blocked — per storage location and batch.', sap: 'Reads MARD/MCHB (and MSLB for special stocks). Unrestricted-use, quality-inspection and blocked stock are separate stock types.' },
    analogy: 'Like checking the shelves, the inspection cage and the reject bin separately.',
    prev: ['ME03'], next: ['MD04'],
    inputs: [I('Material', 'MATNR', 'Material number.'), I('Plant', 'WERKS', '1000.')],
    onSave: { documents: 'None — report', tables: ['MARD', 'MCHB', 'MSLB'], stock: 'No change', accounting: 'none', status: 'Step 1.5 complete — Chapter 1 done', event3d: 'Camera flies to the raw-material store' },
    errors: [],
  },
  {
    tcode: 'MB52', name: 'Warehouse Stocks', module: 'MM-IM', zone: 'store', menu: [...IM, 'Environment', 'Stock'],
    why: { simple: 'List all stock with its value.', sap: 'Warehouse stock per material and storage location, valued at the moving-average price (MBEW).' },
    analogy: 'Like a stock-take sheet with prices.', prev: ['MMBE'], next: ['MB51'],
    inputs: [I('Plant', 'WERKS', '1000.')],
    onSave: { documents: 'None — report', tables: ['MARD', 'MBEW'], stock: 'No change', accounting: 'none', status: 'Report only', event3d: '—' }, errors: [],
  },
  {
    tcode: 'MB51', name: 'Material Document List', module: 'MM-IM', zone: 'store', menu: [...IM, 'Environment', 'List Displays'],
    why: { simple: 'See every goods movement that has been posted.', sap: 'Lists MATDOC line items by movement type (101, 122, 261, 321, 350, 541, 543 …).' },
    analogy: 'Like the gate register of everything that came in or went out.', prev: ['MIGO'], next: ['MB52'],
    inputs: [I('Material', 'MATNR', 'Optional filter.'), I('Movement type', 'BWART', 'e.g. 261 = goods issue to production.')],
    onSave: { documents: 'None — report', tables: ['MATDOC'], stock: 'No change', accounting: 'none', status: 'Report only', event3d: '—' }, errors: [],
  },
  {
    tcode: 'MD04', name: 'Stock/Requirements List', module: 'PP-MRP', zone: 'control', menu: ['Logistics', 'Production', 'MRP', 'Evaluations'],
    why: { simple: 'See how stock will develop day by day and when you will run short.', sap: 'Dynamic MRP list: stock, receipts (PR, PO, schedule lines) and requirements (dependent requirements from BOMs) projected over time.' },
    analogy: 'Like a bank balance forecast that shows the day you go overdrawn.',
    prev: ['MIGO'], next: ['ME51N'],
    inputs: [I('Material', 'MATNR', 'Material.'), I('Plant', 'WERKS', '1000.')],
    onSave: { documents: 'None', tables: ['MARC', 'MARD', 'EBAN', 'EKET'], stock: 'No change', accounting: 'none', status: 'Step 2.2 complete', event3d: 'Control-room wall shows the shortage curve' },
    errors: [],
  },
  {
    tcode: 'MD01N', name: 'MRP Live', module: 'PP-MRP', zone: 'control', menu: ['Logistics', 'Production', 'MRP', 'Planning'],
    why: { simple: 'Let the system create requisitions automatically for everything below its reorder point.', sap: 'Runs reorder-point planning (MRP type VB) for the plant and creates purchase requisitions for shortfalls.' },
    analogy: 'Like an automatic shopping list.', prev: ['MD04'], next: ['ME54N'],
    inputs: [I('Plant', 'WERKS', '1000.'), I('Scope', 'PLSCN', 'Materials with changes.')],
    onSave: { documents: 'Purchase requisitions (EBAN)', tables: ['EBAN'], stock: 'No change', accounting: 'none', status: 'PRs created by MRP', event3d: 'Violet PR cards fly to the purchasing office' },
    errors: [],
  },
  {
    tcode: 'ME51N', name: 'Create Purchase Requisition', module: 'MM-PUR', zone: 'purchasing', doc: 'PR', menu: [...PUR, 'Purchase Requisition'],
    why: { simple: 'Formally ask purchasing to buy something.', sap: 'Creates an internal purchase requisition (EBAN). No commitment to a vendor yet, no stock or accounting impact.' },
    analogy: 'Like filling a purchase request form and handing it to the buying team.',
    prev: ['MD04'], next: ['ME54N'],
    inputs: [
      I('Material', 'MATNR', 'What to buy.'), I('Quantity', 'MENGE', 'How much (base unit EA).'), I('Delivery date', 'EEIND', 'When it must arrive.'),
      I('Plant', 'WERKS', 'Receiving plant 1000.'), I('Storage location', 'LGORT', 'RM01 raw-material store.'), I('Purchasing group', 'EKGRP', '001 Electrical buys cells.'),
      I('Account assignment', 'KNTTP', 'K = cost centre (consumables) — blank for stock.'),
    ],
    onSave: { documents: 'Purchase requisition 10000000xx', tables: ['EBAN'], stock: 'No change', accounting: 'none', status: 'PR status "not released" if value > ₹10 lakh', event3d: 'A violet PR card flies from the control room to purchasing' },
    errors: [{ msg: 'Storage location is required', fix: 'Stock material needs LGORT (RM01).' }, { msg: 'Delivery date in the past', fix: 'Pick today or later.' }],
  },
  {
    tcode: 'ME54N', name: 'Release Purchase Requisition', module: 'MM-PUR', zone: 'plantHead', doc: 'PR', menu: [...PUR, 'Purchase Requisition', 'Release'],
    why: { simple: 'Approve a requisition so it can be bought.', sap: 'Sets the release indicator per the release strategy (value-based). Unreleased PRs cannot be converted into RFQs or POs.' },
    analogy: 'Like your manager signing the request form.',
    prev: ['ME51N'], next: ['ME41'],
    inputs: [I('Purchase requisition', 'BANFN', 'Number of the PR.'), I('Release code', 'FRGCO', 'Plant head (P1).')],
    onSave: { documents: 'PR status update', tables: ['EBAN'], stock: 'No change', accounting: 'none', status: 'Release indicator set — PR can be converted', event3d: 'Approval stamp in the plant-head cabin' },
    errors: [{ msg: 'PR already released', fix: 'Nothing to do — continue with ME41 or ME21N.' }],
  },
  {
    tcode: 'ME5A', name: 'List Purchase Requisitions', module: 'MM-PUR', zone: 'purchasing', doc: 'PR', menu: [...PUR, 'Purchase Requisition', 'List Displays'],
    why: { simple: 'See all requisitions and their status.', sap: 'Report over EBAN with processing status (N = not edited, A = RFQ, B = PO).' },
    analogy: 'Like the request tray on the buyer\'s desk.', prev: ['ME51N'], next: ['ME21N'],
    inputs: [I('Plant', 'WERKS', '1000.')],
    onSave: { documents: 'None — report', tables: ['EBAN'], stock: 'No change', accounting: 'none', status: 'Report only', event3d: '—' }, errors: [],
  },
  {
    tcode: 'ME41', name: 'Create RFQ', module: 'MM-PUR', zone: 'purchasing', doc: 'RFQ', menu: [...PUR, 'RFQ/Quotation', 'Request for Quotation'],
    why: { simple: 'Ask several suppliers what they would charge.', sap: 'Creates RFQs (EKKO/EKPO, document category A) with reference to the PR; one RFQ per vendor with a quotation deadline.' },
    analogy: 'Like asking three shops for a quote before buying.',
    prev: ['ME54N'], next: ['ME47'],
    inputs: [I('Reference PR', 'BANFN', 'The released PR.'), I('Vendors', 'LIFNR', 'Pick VoltCell and Cellforce.'), I('Quotation deadline', 'ANGDT', 'Date replies are due.')],
    onSave: { documents: 'RFQs 60000000xx (one per vendor)', tables: ['EKKO', 'EKPO'], stock: 'No change', accounting: 'none', status: 'PR status A (RFQ created)', event3d: 'Cyan beams travel to both vendor pins on the world map' },
    errors: [{ msg: 'PR not released', fix: 'Release it in ME54N.' }],
  },
  {
    tcode: 'ME47', name: 'Maintain Quotation', module: 'MM-PUR', zone: 'purchasing', doc: 'RFQ', menu: [...PUR, 'RFQ/Quotation', 'Quotation'],
    why: { simple: 'Type each supplier\'s reply (price, delivery time) into the system.', sap: 'Records the vendor\'s quoted conditions on the RFQ items so they can be compared in ME49.' },
    analogy: 'Like writing each quote into a comparison sheet.',
    prev: ['ME41'], next: ['ME49'],
    inputs: [I('RFQ', 'EBELN', 'The RFQ number.'), I('Net price', 'NETPR', 'From the vendor\'s reply (USD).'), I('Delivery time', 'APLFZ', 'Days.'), I('Incoterms', 'INCO1', 'e.g. FOB.')],
    onSave: { documents: 'Quotation on RFQ', tables: ['EKPO'], stock: 'No change', accounting: 'none', status: 'RFQ status "quoted"', event3d: '—' },
    errors: [{ msg: 'Vendor has not replied yet', fix: 'Fast-forward until the quotation arrives in the inbox.' }],
  },
  {
    tcode: 'ME49', name: 'Price Comparison List', module: 'MM-PUR', zone: 'purchasing', doc: 'RFQ', menu: [...PUR, 'RFQ/Quotation', 'Quotation', 'Price Comparison'],
    why: { simple: 'Compare the real total cost of each offer and choose the best supplier.', sap: 'Ranks quotations by effective price. Here: landed cost (price × rate + freight + duty) plus quality and lead-time risk from vendor history.' },
    analogy: 'Cheapest sticker price isn\'t always the cheapest deal.',
    prev: ['ME47'], next: ['ME21N'],
    inputs: [I('Collective number / PR', 'SUBMI', 'Group of RFQs for one requirement.')],
    onSave: { documents: 'Quotation accepted; rejection output for others', tables: ['EKPO', 'EINE'], stock: 'No change', accounting: 'none', status: 'Winner accepted, info record updated', event3d: 'The winning vendor pin glows' },
    errors: [],
  },
  {
    tcode: 'ME21N', name: 'Create Purchase Order', module: 'MM-PUR', zone: 'purchasing', doc: 'PO', menu: [...PUR, 'Purchase Order'],
    why: { simple: 'Place a legally binding order with the chosen supplier.', sap: 'Creates a PO (EKKO/EKPO/EKET) — document type NB. Adopts PR and quotation; conditions include gross price (PB00) and planned delivery costs (FRB1 freight, ZCUS customs).' },
    analogy: 'Like signing the order form and sending it to the supplier.',
    prev: ['ME49'], next: ['ME29N'],
    inputs: [
      I('Vendor', 'LIFNR', 'Winning supplier.'), I('Document type', 'BSART', 'NB standard PO.'), I('Currency', 'WAERS', 'USD for imports.'), I('Incoterms', 'INCO1/INCO2', 'FOB Shenzhen.'),
      I('Item category', 'PSTYP', 'blank = standard, L = subcontracting, D = service.'), I('Account assignment', 'KNTTP', 'K = cost centre.'), I('Conditions', 'KSCHL', 'PB00, FRB1, ZCUS.'), I('GR-based IV', 'WEBRE', 'Invoice only what was received.'),
    ],
    onSave: { documents: 'Purchase order 45000000xx', tables: ['EKKO', 'EKPO', 'EKET'], stock: 'No change (open PO quantity appears in MD04)', accounting: 'none', status: 'PR marked "PO created"; commitment shown in budget', event3d: 'A blue PO card flies across the world map to the vendor' },
    errors: [{ msg: 'No source of supply found', fix: 'Maintain the source list (ME01).' }, { msg: 'Planned delivery costs missing', fix: 'Add FRB1 and ZCUS with vendor V-100007.' }],
  },
  {
    tcode: 'ME29N', name: 'Release Purchase Order', module: 'MM-PUR', zone: 'plantHead', doc: 'PO', menu: [...PUR, 'Purchase Order', 'Release'],
    why: { simple: 'Approve the order before it can be sent.', sap: 'Release strategy for POs above the value limit; output and GR are blocked until released.' },
    analogy: 'Like the CFO countersigning a big cheque.',
    prev: ['ME21N'], next: ['ME9F'],
    inputs: [I('Purchase order', 'EBELN', 'PO number.'), I('Release code', 'FRGCO', 'P1 plant head.')],
    onSave: { documents: 'Release status', tables: ['EKKO'], stock: 'No change', accounting: 'none', status: 'PO released', event3d: 'Approval stamp in the plant-head cabin' },
    errors: [],
  },
  {
    tcode: 'ME9F', name: 'Output Messages (send PO)', module: 'MM-PUR', zone: 'purchasing', doc: 'PO', menu: [...PUR, 'Purchase Order', 'Messages'],
    why: { simple: 'Actually send the order to the supplier.', sap: 'Processes output (NEU) for released POs — print, e-mail or EDI. The vendor acknowledges and starts production/shipping.' },
    analogy: 'Like pressing "send" on the order e-mail.',
    prev: ['ME29N'], next: ['MIGO'],
    inputs: [I('Purchase order', 'EBELN', 'Released PO.'), I('Output type', 'KSCHL', 'NEU.')],
    onSave: { documents: 'Output record "sent"', tables: ['EKKO'], stock: 'No change', accounting: 'none', status: 'Output sent; acknowledgement follows', event3d: 'Vendor factory lights up; the ship departs on the world map' },
    errors: [{ msg: 'PO not released', fix: 'Approve it in ME29N.' }],
  },
  {
    tcode: 'ME23N', name: 'Display Purchase Order', module: 'MM-PUR', zone: 'purchasing', doc: 'PO', menu: [...PUR, 'Purchase Order'],
    why: { simple: 'Track the order — what was received, invoiced, and where the shipment is.', sap: 'Displays the PO with item details and PO history (EKBE: GR, IR, SES).' },
    analogy: 'Like a parcel-tracking page.', prev: ['ME9F'], next: ['MIGO'],
    inputs: [I('Purchase order', 'EBELN', 'PO number.')],
    onSave: { documents: 'None — display', tables: ['EKKO', 'EKPO', 'EKBE'], stock: 'No change', accounting: 'none', status: 'Step 4.4 complete', event3d: 'Shipment tracker on the world map' }, errors: [],
  },
  {
    tcode: 'ME2M', name: 'Purchase Orders by Material', module: 'MM-PUR', zone: 'purchasing', doc: 'PO', menu: [...PUR, 'Purchase Order', 'List Displays'],
    why: { simple: 'See all orders for a material.', sap: 'Report over EKPO by material with open quantities.' }, analogy: 'Like filtering your orders by product.',
    prev: ['ME21N'], next: ['MIGO'], inputs: [I('Material', 'MATNR', 'Material.')],
    onSave: { documents: 'None — report', tables: ['EKPO'], stock: 'No change', accounting: 'none', status: 'Report only', event3d: '—' }, errors: [],
  },
  {
    tcode: 'ME2N', name: 'Purchase Orders by PO Number', module: 'MM-PUR', zone: 'purchasing', doc: 'PO', menu: [...PUR, 'Purchase Order', 'List Displays'],
    why: { simple: 'See all purchase orders.', sap: 'Report over EKKO/EKPO by document number.' }, analogy: 'Like your full order history.',
    prev: ['ME21N'], next: ['ME23N'], inputs: [I('Purchasing org', 'EKORG', '1000.')],
    onSave: { documents: 'None — report', tables: ['EKKO', 'EKPO'], stock: 'No change', accounting: 'none', status: 'Report only', event3d: '—' }, errors: [],
  },
  {
    tcode: 'ME80FN', name: 'Purchasing Analysis', module: 'MM-PUR', zone: 'control', menu: [...PUR, 'Reporting'],
    why: { simple: 'See spend by supplier and how documents flow.', sap: 'General analyses on purchasing documents — values, history, open items.' }, analogy: 'Like a spend dashboard.',
    prev: ['ME2N'], next: ['ME61'], inputs: [I('Purchasing org', 'EKORG', '1000.')],
    onSave: { documents: 'None — report', tables: ['EKKO', 'EKPO'], stock: 'No change', accounting: 'none', status: 'Report only', event3d: '—' }, errors: [],
  },
  {
    tcode: 'MIGO', name: 'Goods Movement', module: 'MM-IM', zone: 'dock', doc: 'GR', menu: [...IM, 'Goods Movement'],
    why: { simple: 'Record that goods physically arrived, left or moved.', sap: 'Posts material documents: 101 GR for PO (to QI stock if inspection is active), 122 return, 261 goods issue, 541 transfer to subcontractor, 101+543 subcontracting GR.' },
    analogy: 'Like the store-keeper signing the delivery note.',
    prev: ['ME9F'], next: ['QA32'],
    inputs: [
      I('Action / reference', 'ACTION / REFDOC', 'Goods receipt → purchase order.'), I('Purchase order', 'EBELN', 'PO being delivered.'), I('Quantity in UnE', 'ERFMG', 'Quantity actually counted.'),
      I('Delivery note quantity', 'LSMNG', 'Quantity the vendor says they sent.'), I('Batch', 'CHARG', 'e.g. CELL2612A.'), I('Movement type', 'BWART', '101 / 122 / 541 / 543.'),
    ],
    onSave: { documents: 'Material document 50000000xx + FI document', tables: ['MATDOC', 'MARD', 'MCHB', 'EKBE', 'QALS', 'ACDOCA'], stock: 'QI +qty in RM01 (cells); unrestricted for non-QI materials', accounting: [{ dr: 'Inventory (PO value + planned delivery costs)', cr: 'GR/IR clearing · Freight clearing · Customs clearing' }], status: 'PO history updated; inspection lot created', event3d: 'Truck reverses in, dock door rolls up, forklift unloads pallets, counters roll up' },
    errors: [{ msg: 'Goods have not arrived yet', fix: 'Fast-forward until the truck is at the gate.' }, { msg: 'Over-delivery tolerance exceeded', fix: 'Receive only up to the open quantity plus tolerance.' }],
  },
  {
    tcode: 'QA32', name: 'Record Inspection Results', module: 'QM', zone: 'quality', doc: 'QI', menu: ['Logistics', 'Quality Management', 'Quality Inspection'],
    why: { simple: 'Test samples from the delivery against the specification.', sap: 'Results recording for the inspection lot (QALS) created by the GR with inspection type 01.' },
    analogy: 'Like a lab tech testing a few items from each box.',
    prev: ['MIGO'], next: ['QA11'],
    inputs: [I('Inspection lot', 'PRUEFLOS', 'Lot from the GR.'), I('Characteristics', 'MERKNR', 'Voltage, internal resistance, capacity.')],
    onSave: { documents: 'Inspection results', tables: ['QALS'], stock: 'No change — still in QI', accounting: 'none', status: 'Lot status RREC', event3d: 'Scanner sweeps the pallet with holographic readouts' },
    errors: [],
  },
  {
    tcode: 'QA11', name: 'Usage Decision', module: 'QM', zone: 'quality', doc: 'QI', menu: ['Logistics', 'Quality Management', 'Quality Inspection'],
    why: { simple: 'Decide what can be used and what must be rejected.', sap: 'The usage decision (QAVE) posts stock: QI → unrestricted (321) or QI → blocked (350). No accounting entry — value is unchanged.' },
    analogy: 'Like the inspector stamping boxes "OK" or "REJECT".',
    prev: ['QA32'], next: ['MIRO', 'MIGO'],
    inputs: [I('Inspection lot', 'PRUEFLOS', 'Lot.'), I('UD code', 'VCODE', 'A accept, R reject, P partial.'), I('Quantities', 'LMENGE01 / LMENGE04', 'To unrestricted / to blocked.')],
    onSave: { documents: 'Usage decision + material document (321/350)', tables: ['QAVE', 'MATDOC', 'MCHB'], stock: 'QI → Unrestricted (321); QI → Blocked (350)', accounting: 'none', status: 'Lot closed', event3d: 'Green (accepted) or red (rejected) pulse on the pallets' },
    errors: [{ msg: 'Results not recorded', fix: 'Record results in QA32 first.' }],
  },
  {
    tcode: 'MIRO', name: 'Enter Supplier Invoice', module: 'MM-IV', zone: 'finance', doc: 'INV', menu: [...IV, 'Document Entry'],
    why: { simple: 'Check the supplier\'s bill against what we ordered and received, then record what we owe.', sap: 'Logistics invoice verification: the 3-way match (PO price, GR quantity, invoice). Variances beyond tolerance (PP price, DQ quantity) post with payment block R.' },
    analogy: 'Like checking the restaurant bill against what you actually ate.',
    prev: ['QA11'], next: ['MRBR', 'FBL1N'],
    inputs: [
      I('Invoice date', 'BLDAT', 'Date on the vendor\'s invoice.'), I('Reference', 'XBLNR', 'Vendor invoice number (duplicate check).'), I('Amount', 'RMWWR', 'Gross amount incl. tax.'),
      I('Tax', 'WMWST', 'GST 18% domestic; 0 for imports here.'), I('PO reference', 'EBELN', 'Items are proposed from PO + GR.'), I('Layout', '—', 'Goods/services items or planned delivery costs.'),
    ],
    onSave: { documents: 'Invoice 51056000xx + FI document', tables: ['RBKP', 'RSEG', 'EKBE', 'ACDOCA', 'BSIK'], stock: 'No quantity change (price difference updates the moving-average value)', accounting: [{ dr: 'GR/IR clearing (+ input tax, price & exchange difference)', cr: 'Vendor' }], status: 'Free for payment, or blocked (R)', event3d: 'An orange card travels from the dock to Finance; the 3-way-match panel shows ✔/✖' },
    errors: [{ msg: 'Balance is not zero', fix: 'Gross amount must equal item amounts + tax.' }, { msg: 'Duplicate invoice', fix: 'This reference was already posted.' }, { msg: 'No goods receipt', fix: 'GR-based IV — post MIGO first.' }],
  },
  {
    tcode: 'MRBR', name: 'Release Blocked Invoices', module: 'MM-IV', zone: 'finance', doc: 'INV', menu: [...IV, 'Further Processing'],
    why: { simple: 'Review invoices stopped by the system and allow payment if the difference is justified.', sap: 'Releases payment block R after review (manual release), or keep blocked and request a credit memo.' },
    analogy: 'Like a supervisor approving an over-budget bill.',
    prev: ['MIRO'], next: ['FBL1N'],
    inputs: [I('Company code', 'BUKRS', '1000.'), I('Blocking reason', 'ZLSPR', 'R = invoice verification.')],
    onSave: { documents: 'Invoice block removed', tables: ['RBKP', 'BSIK'], stock: 'No change', accounting: 'none', status: 'Open item free for payment', event3d: 'Invoice card turns from amber to orange' },
    errors: [],
  },
  {
    tcode: 'MR11', name: 'Maintain GR/IR Clearing Account', module: 'MM-IV', zone: 'finance', menu: [...IV, 'GR/IR Account Maintenance'],
    why: { simple: 'At month end, clear small leftovers where received and invoiced quantities never matched.', sap: 'Posts an adjustment so the GR/IR balance of a PO becomes zero (to inventory or a price-difference account).' },
    analogy: 'Like writing off a few rupees of rounding in the books.',
    prev: ['MIRO'], next: [],
    inputs: [I('Purchase order', 'EBELN', 'PO with a residual GR/IR balance.')],
    onSave: { documents: 'Adjustment FI document', tables: ['BKPF', 'ACDOCA'], stock: 'No change', accounting: [{ dr: 'GR/IR clearing', cr: 'Inventory / expense (or reverse)' }], status: 'GR/IR balance = 0', event3d: '—' }, errors: [],
  },
  {
    tcode: 'MRRL', name: 'Evaluated Receipt Settlement', module: 'MM-IV', zone: 'finance', doc: 'INV', menu: [...IV, 'Automatic Settlement'],
    why: { simple: 'Create the supplier\'s invoice yourself from what you received — the supplier never sends one.', sap: 'ERS settles GRs of vendors flagged for ERS (LFM1-XERSY) using PO prices, creating invoice documents automatically.' },
    analogy: 'Like a self-billing arrangement.',
    prev: ['MIGO'], next: ['F110'],
    inputs: [I('Company code', 'BUKRS', '1000.'), I('Vendor', 'LIFNR', 'Optional.')],
    onSave: { documents: 'Invoice documents (origin ERS)', tables: ['RBKP', 'RSEG', 'ACDOCA'], stock: 'No change', accounting: [{ dr: 'GR/IR clearing + input tax', cr: 'Vendor' }], status: 'Open items created', event3d: 'Orange cards appear without any vendor mail' }, errors: [],
  },
  {
    tcode: 'FBL1N', name: 'Vendor Line Items', module: 'FI-AP', zone: 'finance', doc: 'INV', menu: [...AP, 'Account'],
    why: { simple: 'See what we owe each supplier and when it\'s due.', sap: 'Open and cleared vendor items (BSIK/BSAK views on ACDOCA) with net due and cash-discount dates.' },
    analogy: 'Like your credit-card statement.', prev: ['MIRO'], next: ['F110'],
    inputs: [I('Vendor', 'LIFNR', 'Optional filter.'), I('Status', '—', 'Open / cleared / all.')],
    onSave: { documents: 'None — report', tables: ['BSIK', 'BSAK'], stock: 'No change', accounting: 'none', status: 'Step 7.1 complete', event3d: '—' }, errors: [],
  },
  {
    tcode: 'F110', name: 'Automatic Payment Run', module: 'FI-AP', zone: 'finance', doc: 'PAY', menu: [...AP, 'Periodic Processing', 'Payments'],
    why: { simple: 'Pay every invoice that is due, in one go, taking early-payment discounts when available.', sap: 'Parameters → proposal → payment run → payment medium. Clears open items and posts Dr Vendor / Cr Bank (Cr Cash discount).' },
    analogy: 'Like a scheduled bulk bank transfer.',
    prev: ['FBL1N'], next: [],
    inputs: [I('Run date / ID', 'LAUFD / LAUFI', 'Today + e.g. VR01.'), I('Company code', 'ZBUKR', '1000.'), I('Payment method', 'ZLSCH', 'T = bank transfer.'), I('Next run date', 'NEDAT', 'Items due before this date are paid now.')],
    onSave: { documents: 'Payment documents 15000000xx', tables: ['REGUH', 'REGUP', 'BSAK', 'ACDOCA'], stock: 'No change', accounting: [{ dr: 'Vendor', cr: 'Bank (+ Cash discount received)' }], status: 'Vendor items cleared', event3d: 'A gold beam reaches the vendor pin, which turns green ✔' },
    errors: [{ msg: 'Proposal is empty', fix: 'Check due dates (next run date) and payment blocks.' }],
  },
  {
    tcode: 'F-53', name: 'Post Outgoing Payment', module: 'FI-AP', zone: 'finance', doc: 'PAY', menu: [...AP, 'Document Entry', 'Outgoing Payment'],
    why: { simple: 'Pay one supplier urgently by hand.', sap: 'Manual outgoing payment that clears selected open items — same clearing result as F110.' },
    analogy: 'Like an urgent one-off bank transfer.', prev: ['FBL1N'], next: [],
    inputs: [I('Vendor', 'LIFNR', 'Supplier.'), I('Open items', 'BELNR', 'Items to clear.'), I('Bank account', 'HKONT', '11010000.')],
    onSave: { documents: 'Payment document', tables: ['BSAK', 'ACDOCA'], stock: 'No change', accounting: [{ dr: 'Vendor', cr: 'Bank (+ Cash discount)' }], status: 'Open items cleared', event3d: 'Gold beam to the vendor pin' }, errors: [],
  },
  {
    tcode: 'ME31L', name: 'Create Scheduling Agreement', module: 'MM-PUR', zone: 'purchasing', doc: 'PO', menu: [...PUR, 'Outline Agreement', 'Scheduling Agreement'],
    why: { simple: 'Sign a long-term deal so the supplier can deliver small quantities every day.', sap: 'Outline agreement type LP with a target quantity and validity; deliveries are called off through schedule lines. ERS can settle receipts automatically.' },
    analogy: 'Like a milk subscription — one contract, daily deliveries.',
    prev: [], next: ['ME38'],
    inputs: [I('Vendor', 'LIFNR', 'V-100003.'), I('Agreement type', 'EVART', 'LP.'), I('Validity end', 'KDATE', '12 months.'), I('Target quantity', 'KTMNG', 'Year volume.'), I('Net price', 'NETPR', 'Agreed price.')],
    onSave: { documents: 'Scheduling agreement 55000000xx', tables: ['EKKO', 'EKPO'], stock: 'No change', accounting: 'none', status: 'Agreement active', event3d: 'Blue card to the local vendor' }, errors: [],
  },
  {
    tcode: 'ME38', name: 'Maintain Delivery Schedule', module: 'MM-PUR', zone: 'control', doc: 'PO', menu: [...PUR, 'Outline Agreement', 'Scheduling Agreement', 'Delivery Schedule'],
    why: { simple: 'Tell the supplier exactly how many to deliver each day.', sap: 'Creates schedule lines (EKET) on the scheduling agreement — JIT call-offs aligned to the production plan.' },
    analogy: 'Like setting a daily delivery calendar.',
    prev: ['ME31L'], next: ['MIGO'],
    inputs: [I('Agreement', 'EBELN', 'LP document.'), I('Delivery date', 'EINDT', 'Day.'), I('Scheduled quantity', 'MENGE', 'Motors per day (8).')],
    onSave: { documents: 'Schedule lines', tables: ['EKET'], stock: 'No change', accounting: 'none', status: 'Trucks appear on the timeline', event3d: 'JIT trucks scheduled for 07:00' }, errors: [],
  },
  {
    tcode: 'ME2O', name: 'Subcontracting Stock Monitoring', module: 'MM-PUR', zone: 'store', menu: [...PUR, 'Purchase Order', 'Reporting', 'Subcontracting'],
    why: { simple: 'Send our own parts to the subcontractor who assembles them for us.', sap: 'Shows component requirements (RESB) for subcontracting POs and posts transfer 541 to special stock O at the vendor — still our stock, so no accounting entry.' },
    analogy: 'Like giving your tailor the fabric — you still own it.',
    prev: ['ME21N'], next: ['MIGO'],
    inputs: [I('Vendor', 'LIFNR', 'Subcontractor.'), I('Components', 'MATNR', 'From the BOM: 180 cells + 1 BMS per pack.')],
    onSave: { documents: 'Material document (541)', tables: ['RESB', 'MSLB', 'MATDOC'], stock: 'RM01 unrestricted → special stock O at vendor', accounting: 'none', status: 'Components provided', event3d: 'A van carries pallets across the road' }, errors: [],
  },
  {
    tcode: 'ML81N', name: 'Service Entry Sheet', module: 'MM-SRV', zone: 'assembly', doc: 'GR', menu: [...MM, 'Service Entry Sheet'],
    why: { simple: 'Confirm that a service was actually performed before it is paid.', sap: 'The accepted service entry sheet acts as the goods receipt for service items (category D). Newer S/4HANA releases also offer "lean services" and the Manage Service Entry Sheets app.' },
    analogy: 'Like signing the technician\'s job card.',
    prev: ['ME21N'], next: ['MIRO'],
    inputs: [I('Purchase order', 'EBELN', 'Service PO.'), I('Value accepted', 'NETWR', 'Value of work done.'), I('Acceptance', 'KZABN', 'Accept.')],
    onSave: { documents: 'Service entry sheet', tables: ['ESSR', 'EKBE', 'ACDOCA'], stock: 'No stock', accounting: [{ dr: 'Cost-centre expense 4100', cr: 'GR/IR clearing' }], status: 'Service accepted', event3d: 'Green card from the line to Finance' }, errors: [],
  },
  {
    tcode: 'ME61', name: 'Maintain Vendor Evaluation', module: 'MM-PUR', zone: 'control', menu: [...PUR, 'Master Data', 'Vendor Evaluation'],
    why: { simple: 'Score suppliers on price, quality, delivery and service — from what actually happened.', sap: 'Vendor evaluation with main criteria price, quality, delivery, service; scores here come from your game history.' },
    analogy: 'Like rating sellers after each order.',
    prev: ['ML81N'], next: [],
    inputs: [I('Purchasing org', 'EKORG', '1000.'), I('Vendor', 'LIFNR', 'Supplier.')],
    onSave: { documents: 'Evaluation record', tables: ['LFA1'], stock: 'No change', accounting: 'none', status: 'Free Play and Practice Lab unlock', event3d: 'Vendor scorecards on the control-room wall' }, errors: [],
  },
  {
    tcode: 'SE16N', name: 'General Table Display', module: 'BC', zone: 'control', menu: ['Tools', 'ABAP Workbench', 'Overview', 'Data Browser'],
    why: { simple: 'Look at the raw data rows your actions created.', sap: 'Data browser over the simplified projections of SAP tables generated by this save.' },
    analogy: 'Like opening the spreadsheet behind the dashboard.', prev: [], next: [],
    inputs: [I('Table', 'TABNAME', 'e.g. EKBE, MATDOC, ACDOCA.')],
    onSave: { documents: 'None', tables: [], stock: 'No change', accounting: 'none', status: '—', event3d: '—' }, errors: [],
  },
];

export const registry: Record<string, TransactionDef> = Object.fromEntries(defs.map((d) => [d.tcode, { ...d, unlockChapter: unlockChapter[d.tcode] ?? 1 }]));

export const allTcodes = defs.map((d) => d.tcode);

export function findTransaction(tcode: string): TransactionDef | undefined {
  const t = tcode.trim().toUpperCase().replace(/^\/[NO]/, '');
  return registry[t];
}

export interface MenuNode {
  label: string;
  children: MenuNode[];
  tcode?: string;
}

/** Easy Access menu tree built from each transaction's menu path. */
export function buildMenuTree(): MenuNode[] {
  const root: MenuNode = { label: 'root', children: [] };
  for (const d of defs) {
    let node = root;
    for (const part of d.menu) {
      let child = node.children.find((c) => c.label === part && !c.tcode);
      if (!child) {
        child = { label: part, children: [] };
        node.children.push(child);
      }
      node = child;
    }
    node.children.push({ label: `${d.tcode} — ${d.name}`, children: [], tcode: d.tcode });
  }
  return root.children;
}
