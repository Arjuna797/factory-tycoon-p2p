# Data model (simplified SAP tables)

The game keeps its state as typed documents (`src/domain/documents/types.ts`). `src/domain/tables/projections.ts` projects that state into **32 SAP-like tables** that you can browse in-game with **SE16N** and see pulse in the **Data Model** view.

```mermaid
erDiagram
  MARA ||--o{ MARC : "plant data"
  MARC ||--o{ MARD : "storage location stock"
  MARA ||--o{ MCHA : "batches"
  MARA ||--o{ MBEW : "valuation"
  BUT000 ||--|| LFA1 : "supplier role"
  LFA1 ||--o{ LFB1 : "company code data"
  LFA1 ||--o{ LFM1 : "purchasing org data"
  LFA1 ||--o{ EINA : "info records"
  MARA ||--o{ EINA : "info records"
  EINA ||--o{ EINE : "purch org conditions"
  MARA ||--o{ EORD : "source list"
  MARA ||--o{ EBAN : "requested in"
  EBAN }o--o| EKPO : "converted to"
  LFA1 ||--o{ EKKO : "supplies"
  EKKO ||--|{ EKPO : "items"
  EKPO ||--o{ EKET : "schedule lines"
  EKPO ||--o{ EKBE : "PO history"
  EKPO ||--o{ RESB : "subcontracting components"
  EKPO ||--o{ MATDOC : "goods movements"
  MATDOC ||--o| QALS : "inspection lot"
  QALS ||--o| QAVE : "usage decision"
  RBKP ||--|{ RSEG : "invoice items"
  RSEG }o--|| EKPO : "matched to"
  RBKP ||--|| BKPF : "accounting document"
  BKPF ||--|{ ACDOCA : "universal journal lines"
  LFA1 ||--o{ REGUH : "payments"
```


## Tables

| Group | Table | Meaning | Key | Written by |
|---|---|---|---|---|
| Material | MARA | General material data | MATNR | seed |
| Material | MARC | Plant data / MRP (reorder point, safety stock) | MATNR, WERKS | seed |
| Material | MBEW | Valuation — moving-average price, stock value | MATNR, BWKEY | every valuated movement, MIRO price differences |
| Material | MCHA | Batches | MATNR, CHARG | MIGO 101 (batch-managed) |
| Inventory | MARD | Storage-location stock (LABST / INSME / SPEME) | MATNR, WERKS, LGORT | MIGO, QA11, 261 |
| Inventory | MCHB | Batch stock | MATNR, WERKS, LGORT, CHARG | MIGO, QA11 |
| Inventory | MSLB | Special stock O at the subcontractor | MATNR, LIFNR, CHARG | ME2O 541, MIGO 543 |
| Inventory | MATDOC | Material documents (all movement types) | MBLNR, MJAHR, ZEILE | MIGO, QA11, 261, 541, 543 |
| Supplier | BUT000 / LFA1 / LFB1 / LFM1 | Business partner, supplier general / company code / purchasing org data | PARTNER / LIFNR | seed |
| Purchasing | EINA / EINE | Purchasing info record (general / conditions) | INFNR | seed, ME49 updates price |
| Purchasing | EORD | Source list | MATNR, WERKS, ZEORD | seed |
| Purchasing | EBAN | Purchase requisitions | BANFN, BNFPO | ME51N, MD01N, ME54N |
| Purchasing | EKKO / EKPO | Purchasing documents (RFQ A, PO F, scheduling agreement L) | EBELN (, EBELP) | ME41, ME47, ME21N, ME31L |
| Purchasing | EKET | Schedule lines | EBELN, EBELP, ETENR | ME21N, ME38 |
| Purchasing | EKBE | PO history (1 = GR, 2 = IR, 9 = SES) | EBELN, EBELP, BELNR | MIGO, MIRO, MRRL, ML81N |
| Purchasing | RESB | Subcontracting component reservations | EBELN, EBELP, MATNR | ME21N (item cat. L) |
| Purchasing | ESSR | Service entry sheets | LBLNI | ML81N |
| Quality | QALS / QAVE | Inspection lot / usage decision | PRUEFLOS | MIGO 101 / QA11 |
| Invoice | RBKP / RSEG | Invoice header / items | BELNR, GJAHR (, BUZEI) | MIRO, MRRL |
| Accounting | BKPF / ACDOCA | Accounting header / universal journal lines | BELNR (, DOCLN) | every FI-relevant posting |
| Accounting | BSIK / BSAK | Vendor open / cleared items (views) | LIFNR, BELNR | MIRO, MRRL, F110, F-53 |
| Payment | REGUH / REGUP | Payment run — payees / paid items | LAUFD, LAUFI | F110, F-53 |

## Simplified accounting (shown in the T-account viewer)

| Event | Entry |
|---|---|
| GR for stock material (101) | Dr Inventory / Cr GR/IR clearing |
| GR with planned delivery costs | + Dr Inventory / Cr Freight clearing, Cr Customs clearing |
| GR for consumable with account assignment K | Dr Cost-centre expense / Cr GR/IR clearing |
| QI → Unrestricted (321), → Blocked (350) | No accounting entry |
| Return to vendor (122) | Dr GR/IR clearing / Cr Inventory |
| Goods issue to production (261) | Dr Consumption / Cr Inventory |
| Transfer to subcontractor (541) | No accounting entry (stock still owned) |
| Subcontracting GR (101 + 543) | Dr Pack inventory (components + fee) / Cr Component inventory, Cr GR/IR (fee) |
| Supplier invoice (MIRO / MRRL) | Dr GR/IR (+ input tax, price & exchange differences) / Cr Vendor |
| Forwarder invoice for delivery costs | Dr Freight & Customs clearing / Cr Vendor (forwarder) |
| Payment (F110 / F-53) | Dr Vendor / Cr Bank (Cr Cash discount received if paid early) |

All entries are simplified for learning. `npm test` checks that every FI document balances and that GR/IR for each PO is zero after a complete cycle.
