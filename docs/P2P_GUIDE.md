# P2P guide — what happens at each step

This guide follows the Story. Every step lists what you do, what the system creates and the (simplified) accounting.

```mermaid
flowchart LR
  A["Stock below reorder point<br/>MD04"] --> B["Purchase Requisition<br/>ME51N"]
  B --> C["Release PR<br/>ME54N"]
  C --> D["RFQ<br/>ME41"]
  D --> E["Quotations<br/>ME47"]
  E --> F["Price Comparison<br/>ME49"]
  F --> G["Purchase Order<br/>ME21N"]
  G --> H["Release & Send PO<br/>ME29N / ME9F"]
  H --> I["Goods Receipt to QI<br/>MIGO 101"]
  I --> J{"Usage Decision<br/>QA11"}
  J -- Accept --> K["Unrestricted stock<br/>321"]
  J -- Reject --> L["Return to vendor<br/>MIGO 122"]
  K --> M["Invoice Verification<br/>MIRO"]
  L --> M
  M --> N{"3-way match<br/>within tolerance?"}
  N -- Yes --> P["Payment Run<br/>F110"]
  N -- No --> O["Release blocked invoice<br/>MRBR"]
  O --> P
```


## Chapter 1 — Know your master data
**MM03 → BP → ME13 → ME03 → MMBE.** No documents are created. You learn that RM-1001 (Li-ion cell 21700) uses reorder-point planning (reorder point 60,000 EA, safety stock 20,000, max 180,000), has quality inspection on goods receipt, is batch-managed and valued at moving-average price; that VoltCell (V-100001) sells in USD under FOB; that the info record holds USD 2.10 and 35 days; that the source list fixes VoltCell and allows Cellforce.

## Chapter 2 — A requirement is born
Production starts. Every game hour the pack line back-flushes 60 cells with **movement 261** (Dr Consumption / Cr Inventory). Within one game day stock drops below 60,000 — the amber beacon spins. **MD04** shows the shortage date; **ME51N** creates a requisition (suggested 120,000 EA); its value (> ₹10 lakh) needs release in **ME54N**.

## Chapter 3 — Find the best supplier
**ME41** sends RFQs to VoltCell and Cellforce. Replies arrive in the inbox after ~2 game days; enter them in **ME47**. **ME49** ranks offers by *evaluated price* = landed cost (price × rate + freight + 7.5 % duty) + quality risk (historical rejection rate) + lead-time risk. Cellforce is cheaper per cell but rejects 9 % and needs 48 days — VoltCell wins.

## Chapter 4 — Place the import purchase order
**ME21N** adopts the quotation: type NB, USD at the day's rate, FOB Shenzhen, PB00 gross price plus **FRB1 freight** and **ZCUS customs** as planned delivery costs for forwarder BlueWave (V-100007). No FI posting — only a commitment. **ME29N** releases, **ME9F** transmits. The vessel leaves 3 days later; VoltCell announces a surcharge (USD 2.16), the rupee weakens to 84.10 mid-voyage and the port is congested for 2 days.

## Chapter 5 — Receive and inspect
**MIGO 101** posts 120,000 cells into **QI stock** with batch CELL2612A (Dr Inventory at PO value + delivery costs / Cr GR/IR, Freight clearing, Customs clearing) and creates an inspection lot. **QA32**: measure 10 samples — one pallet fails. **QA11**: accept 116,000 (321) and block 4,000 (350), no FI. **MIGO 122** returns the blocked pallet (Dr GR/IR / Cr Inventory).

## Chapter 6 — Verify the invoice
**MIRO** posts VoltCell's invoice for 116,000 × USD 2.16. The 3-way match flags a **2.86 % price variance** — above the 2 % tolerance (Professional) — so the invoice posts with **payment block R**. The exchange-rate difference is posted separately. A second **MIRO** (planned delivery costs) clears the freight and customs clearing accounts against BlueWave. **MRBR** releases the blocked invoice after review. **MR11** is available for residual GR/IR.

## Chapter 7 — Pay the supplier
**FBL1N** lists open items. **F110** (parameters → proposal → run → payment medium) pays everything due before the next run date: Dr Vendor / Cr Bank. The cycle-complete cinematic lights every document beam PR → RFQ → PO → GR → QI → Invoice → Payment; GR/IR for the PO is **₹0.00**.

## Chapter 8 — Just-in-time motors
**ME31L** (type LP, ERS) → **ME38** daily schedule lines of 8 motors → the truck arrives at 07:00 (one is 3 h late) → **MIGO** straight to line-side LN01 → **MRRL** creates the invoice from the receipts → **F110**.

## Chapter 9 — Subcontract battery packs
**ME21N** item category **L** for 500 × SF-2001 at the assembly fee; the BOM creates component reservations (90,000 cells + 500 BMS). **ME2O / 541** moves them to special stock O at PowerPack Assemblers (no FI). **MIGO 101 + 543** receives packs and consumes components: pack value = components at MAP + fee; the fee goes to GR/IR. **MIRO** + **F110** pay the fee.

## Chapter 10 — Consumables, services, evaluation
Gloves with account assignment **K** (cost centre 4100): GR posts Dr expense / Cr GR/IR with no stock. A calibration **service** (item category D) is confirmed with **ML81N** — the service entry sheet acts as the GR. **ME61** scores vendors on price, quality, delivery and service from your history. Free Play unlocks.
