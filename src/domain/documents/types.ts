/**
 * Domain document types. Pure data — every object here is JSON-serialisable so the
 * whole GameState can be saved, exported and replayed deterministically.
 */

export type Difficulty = 'learner' | 'professional' | 'auditor';
export type GameMode = 'story' | 'free' | 'practice';
export type Currency = 'INR' | 'USD';
export type StockType = 'UNR' | 'QI' | 'BLK';
export type MaterialType = 'ROH' | 'HALB' | 'FERT' | 'NLAG' | 'DIEN';
export type ItemCategory = '' | 'L' | 'D';
export type AccountAssignment = '' | 'K';
export type Sloc = 'RM01' | 'LN01' | 'FG01';
export type MovementType = '101' | '122' | '261' | '321' | '350' | '541' | '543';
export type PaymentTermsKey = 'NT30' | 'NT45' | 'NT15' | 'D210';
export type ModuleChip = 'MM-PUR' | 'MM-IM' | 'MM-IV' | 'QM' | 'FI-AP' | 'PP-MRP' | 'MM-SRV' | 'BC';

export type ZoneId =
  | 'purchasing'
  | 'sourcing'
  | 'dock'
  | 'quality'
  | 'store'
  | 'packStation'
  | 'assembly'
  | 'subcontractor'
  | 'finance'
  | 'control'
  | 'plantHead';

// ───────────────────────── Master data ─────────────────────────

export interface Material {
  id: string;
  description: string;
  type: MaterialType;
  baseUnit: string;
  procurement: string;
  batchManaged: boolean;
  qiOnGr: boolean;
  reorderPoint: number;
  safetyStock: number;
  maxStock: number;
  plannedDeliveryDays: number;
  purchasingGroup: '001' | '002' | '003';
  valuation: 'V' | 'S';
  /** Price in INR used for valuation of opening stock and PR value estimates. */
  standardPriceInr: number;
  stocked: boolean;
  weightKg: number;
  notes: string;
}

export interface Vendor {
  id: string;
  name: string;
  country: 'CN' | 'IN';
  city: string;
  currency: Currency;
  paymentTerms: PaymentTermsKey;
  incoterms: string;
  bank: string;
  role: string;
  ers: boolean;
  purchasingGroup: '001' | '002' | '003';
  lat: number;
  lon: number;
}

export interface InfoRecord {
  id: string;
  vendor: string;
  material: string;
  price: number;
  currency: Currency;
  per: number;
  plannedDeliveryDays: number;
  minQty: number;
}

export interface SourceListEntry {
  material: string;
  vendor: string;
  fixed: boolean;
  blocked: boolean;
  validFrom: string;
  validTo: string;
}

export interface BomItem {
  component: string;
  qty: number;
}

// ───────────────────────── Stock & valuation ─────────────────────────

export interface StockRow {
  material: string;
  sloc: Sloc;
  batch: string;
  type: StockType;
  qty: number;
  /** Special stock: 'O' = material provided to vendor (subcontracting). */
  special?: 'O';
  specialVendor?: string;
}

export interface Valuation {
  material: string;
  qty: number;
  valueInr: number;
}

// ───────────────────────── Purchasing documents ─────────────────────────

export type PrStatus = 'open' | 'released' | 'rfq' | 'ordered' | 'closed';

export interface PurchaseRequisition {
  number: string;
  item: number;
  material: string;
  description: string;
  qty: number;
  unit: string;
  deliveryDate: string;
  plant: string;
  sloc: Sloc | '';
  purchasingGroup: string;
  valuationPriceInr: number;
  accountAssignment: AccountAssignment;
  costCenter: string;
  itemCategory: ItemCategory;
  releaseRequired: boolean;
  released: boolean;
  status: PrStatus;
  createdAt: number;
  createdBy: 'player' | 'mrp';
  poNumber?: string;
  rfqNumbers: string[];
}

export interface Rfq {
  number: string;
  prNumber: string;
  vendor: string;
  material: string;
  qty: number;
  deadline: string;
  createdAt: number;
  replyAt: number;
  replyReceived: boolean;
  quotation?: { price: number; currency: Currency; leadDays: number; incoterms: string; enteredAt: number };
  status: 'sent' | 'quoted' | 'accepted' | 'rejected';
}

export interface PoCondition {
  type: 'PB00' | 'FRB1' | 'ZCUS';
  label: string;
  amount: number;
  currency: Currency;
  /** For delivery costs: the vendor who will invoice them (freight forwarder). */
  vendor?: string;
}

export interface PoItem {
  item: number;
  material: string;
  description: string;
  qty: number;
  unit: string;
  netPrice: number;
  currency: Currency;
  sloc: Sloc | '';
  deliveryDate: string;
  itemCategory: ItemCategory;
  accountAssignment: AccountAssignment;
  costCenter: string;
  prNumber?: string;
  rfqNumber?: string;
  grBasedIv: boolean;
  /** Quantities posted so far (PO history summary). */
  grQty: number;
  returnedQty: number;
  invoicedQty: number;
  /** For service items: value accepted through service entry sheets. */
  sesValue: number;
  deliveryCompleted: boolean;
}

export type PoKind = 'NB' | 'LP';

export interface PurchaseOrder {
  number: string;
  kind: PoKind;
  vendor: string;
  currency: Currency;
  exchangeRate: number;
  incoterms: string;
  incotermsPlace: string;
  paymentTerms: PaymentTermsKey;
  purchasingGroup: string;
  items: PoItem[];
  conditions: PoCondition[];
  createdAt: number;
  releaseRequired: boolean;
  released: boolean;
  outputSent: boolean;
  acknowledged: boolean;
  /** Scheduling agreements only. */
  validTo?: string;
  targetQty?: number;
  ers: boolean;
  /** Subcontracting component reservations (RESB). */
  components: { item: number; material: string; qty: number; providedQty: number; consumedQty: number }[];
  closed: boolean;
}

export interface ScheduleLine {
  po: string;
  item: number;
  line: number;
  date: string;
  qty: number;
  grQty: number;
  truckDueAt: number;
  /** Minutes the truck is late (random/scripted event). */
  truckLateBy: number;
  arrived: boolean;
}

export type ShipmentStage = 'preparing' | 'sea' | 'port' | 'road' | 'gate' | 'received';

export interface Shipment {
  id: string;
  po: string;
  mode: 'sea' | 'road';
  qty: number;
  departAt: number;
  portAt: number;
  arriveAt: number;
  vendor: string;
  kind: 'import' | 'domestic' | 'subcon' | 'service';
  stage: ShipmentStage;
  delayDays: number;
  events: string[];
}

// ───────────────────────── Inventory & quality ─────────────────────────

export interface MatDocItem {
  line: number;
  material: string;
  qty: number;
  movementType: MovementType;
  sloc: Sloc | '';
  batch: string;
  stockType: StockType | '';
  po?: string;
  poItem?: number;
  valueInr: number;
  special?: 'O';
  costCenter?: string;
  text?: string;
}

export interface MaterialDocument {
  number: string;
  year: number;
  postingDate: string;
  postedAt: number;
  headerText: string;
  deliveryNote: string;
  items: MatDocItem[];
  fiDoc?: string;
}

export interface SampleResult {
  sample: number;
  pallet: number;
  voltage: number;
  resistanceMOhm: number;
  capacityAh: number;
  pass: boolean;
}

export interface InspectionLot {
  number: string;
  material: string;
  batch: string;
  po: string;
  matDoc: string;
  qty: number;
  pallets: number;
  createdAt: number;
  samples: SampleResult[];
  resultsRecorded: boolean;
  decision?: { code: 'A' | 'R' | 'P'; acceptedQty: number; rejectedQty: number; decidedAt: number };
  returnedQty: number;
}

// ───────────────────────── Invoices, services & payments ─────────────────────────

export interface InvoiceItem {
  item: number;
  po: string;
  poItem: number;
  qty: number;
  amount: number;
  /** Planned delivery cost line (freight / customs) instead of goods. */
  deliveryCost?: 'FRB1' | 'ZCUS';
}

export interface MatchLine {
  poItem: number;
  poQty: number;
  poPrice: number;
  grQty: number;
  invQty: number;
  invPrice: number;
  qtyOk: boolean;
  priceOk: boolean;
  priceVariancePct: number;
}

export interface SupplierInvoice {
  number: string;
  year: number;
  vendor: string;
  reference: string;
  invoiceDate: string;
  postingDate: string;
  postedAt: number;
  currency: Currency;
  exchangeRate: number;
  grossAmount: number;
  taxAmount: number;
  items: InvoiceItem[];
  match: MatchLine[];
  paymentBlock: '' | 'R';
  blockReasons: string[];
  origin: 'MIRO' | 'MRRL';
  fiDoc: string;
  vendorItemId: string;
  creditMemo: boolean;
}

export interface ServiceEntrySheet {
  number: string;
  po: string;
  poItem: number;
  description: string;
  valueInr: number;
  accepted: boolean;
  createdAt: number;
  fiDoc?: string;
}

export interface VendorOpenItem {
  id: string;
  vendor: string;
  invoice: string;
  fiDoc: string;
  amountInr: number;
  baselineDate: string;
  dueDate: string;
  discountDate: string;
  discountPct: number;
  blocked: boolean;
  cleared: boolean;
  clearingDoc?: string;
  reference: string;
  po: string;
  overdue?: boolean;
}

export interface Payment {
  number: string;
  runId: string;
  runDate: string;
  vendor: string;
  method: 'T';
  items: { openItemId: string; invoice: string; amountInr: number; discountInr: number }[];
  paidInr: number;
  discountInr: number;
  postedAt: number;
  fiDoc: string;
  manual: boolean;
}

// ───────────────────────── Accounting (simplified) ─────────────────────────

export type GlAccount =
  | 'INVENTORY_RM'
  | 'INVENTORY_SF'
  | 'GRIR'
  | 'FREIGHT_CLR'
  | 'CUSTOMS_CLR'
  | 'VENDOR'
  | 'BANK'
  | 'CONSUMPTION'
  | 'COSTCENTER_EXP'
  | 'CASH_DISCOUNT'
  | 'EXCH_DIFF'
  | 'INPUT_TAX'
  | 'REVENUE'
  | 'DOWNTIME_COST'
  | 'HOLDING_COST'
  | 'PRICE_DIFF';

export interface AcdocaLine {
  line: number;
  account: GlAccount;
  dc: 'D' | 'C';
  amountInr: number;
  vendor?: string;
  material?: string;
  po?: string;
  costCenter?: string;
  text: string;
}

export interface AccountingDocument {
  number: string;
  year: number;
  type: 'WE' | 'WA' | 'RE' | 'KZ' | 'WL' | 'SA' | 'RV' | 'UM';
  postingDate: string;
  postedAt: number;
  reference: string;
  source: string;
  lines: AcdocaLine[];
}

// ───────────────────────── Game state ─────────────────────────

export interface Alert {
  id: string;
  at: number;
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  body: string;
  tcode?: string;
  read: boolean;
}

export interface InboxMessage {
  id: string;
  at: number;
  from: string;
  subject: string;
  body: string;
  kind: 'quotation' | 'ack' | 'invoice' | 'info' | 'dc-invoice';
  ref?: string;
  data?: Record<string, number | string>;
  read: boolean;
}

export interface VendorStats {
  deliveries: number;
  onTime: number;
  lotsInspected: number;
  qtyAccepted: number;
  qtyRejected: number;
  priceVariances: number;
  quotesOnTime: number;
  serviceScore: number;
}

export interface ScoreLog {
  sequenceViolations: number;
  errors: number;
  downtimeHours: number;
  latePayments: number;
  discountsCaptured: number;
  discountsMissed: number;
  rejectedHandled: number;
  hintsUsed: number;
}

export interface ChapterScore {
  chapter: number;
  compliance: number;
  cost: number;
  timeliness: number;
  quality: number;
  cash: number;
  total: number;
  grade: string;
  completedAt: number;
}

export interface Production {
  running: boolean;
  lineStopped: boolean;
  stopReason: string;
  downtimeMinutes: number;
  packsBuilt: number;
  packWip: number;
  scootersBuilt: number;
  scootersShipped: number;
  lastHourProcessed: number;
  minutesRunning: number;
}

export interface ScheduledEvent {
  id: string;
  at: number;
  kind: 'priceIncrease' | 'portCongestion' | 'fxMove' | 'defectiveBatch' | 'lateJit';
  applied: boolean;
  payload: Record<string, number | string>;
}

export interface GameState {
  saveVersion: number;
  seed: number;
  rngState: number;
  mode: GameMode;
  difficulty: Difficulty;
  /** Game minutes elapsed since the start date at 00:00. */
  now: number;
  speed: 0 | 1 | 5 | 20;
  cashInr: number;
  usdInr: number;
  counters: Record<string, number>;
  materials: Material[];
  vendors: Vendor[];
  infoRecords: InfoRecord[];
  sourceList: SourceListEntry[];
  stock: StockRow[];
  valuation: Valuation[];
  prs: PurchaseRequisition[];
  rfqs: Rfq[];
  pos: PurchaseOrder[];
  scheduleLines: ScheduleLine[];
  shipments: Shipment[];
  matDocs: MaterialDocument[];
  inspLots: InspectionLot[];
  invoices: SupplierInvoice[];
  ses: ServiceEntrySheet[];
  openItems: VendorOpenItem[];
  payments: Payment[];
  fiDocs: AccountingDocument[];
  alerts: Alert[];
  inbox: InboxMessage[];
  vendorStats: Record<string, VendorStats>;
  production: Production;
  events: ScheduledEvent[];
  story: {
    completed: string[];
    chapter: number;
    storyPo?: string;
    scores: ChapterScore[];
    cycleComplete: boolean;
    snapshot: ScoreLog;
    chapterStartedAt: number;
    bestQuoteChosen: boolean;
  };
  score: ScoreLog;
  playtimeSec: number;
  reorderAlarm: boolean;
  /** Multiplier applied to a vendor's invoice price (random/scripted price increases). */
  priceFactor: Record<string, number>;
  /** Number of defective pallets planted in the next inspection lot (random events). */
  nextLotDefects: number;
  pendingDowntimeInr: number;
}
