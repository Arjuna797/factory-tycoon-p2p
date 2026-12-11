# Factory Tycoon: P2P Edition

**Run a living 3D electric-scooter plant — and master the complete SAP MM Procure-to-Pay cycle.**

▶ **Live demo:** https://arjuna797.github.io/factory-tycoon-p2p/ *(available once GitHub Pages is enabled — see [Deploy](#deploy-to-github-pages-free))*

![Main menu over the live 3D plant](docs/screenshots/main-menu.png)

You are the procurement lead at **VoltRide Mobility Pvt. Ltd.**, Plant 1000 (Pune EV Plant). The pack line eats lithium-ion cells every game hour. When stock falls below the reorder point an amber beacon starts spinning over the racks — and you drive the whole P2P cycle with **real SAP T-codes**: requisition, RFQs, price comparison, an import purchase order with freight and customs, goods receipt into quality inspection, usage decision, invoice verification with a 3-way match, and the payment run. Every document you save flies across the plant as a glowing card, and the 3D factory reacts: trucks reverse into the dock, the lab scanner sweeps the pallet, the andon turns red when the line starves.

> Educational, simplified, fictional — not affiliated with SAP SE. See the [disclaimer](#disclaimer).

---

## Features

- **The full P2P cycle in 10 chapters** — master data, MRP and requisitions, RFQ/quotations/ME49, import PO with planned delivery costs, GR to QI stock, QA32/QA11, returns (122), MIRO with 3-way match and payment block R, MRBR, MR11, FBL1N, F110/F-53, scheduling agreements with **ERS** (ME31L/ME38/MRRL), **subcontracting** (ME21N L, ME2O 541, MIGO 101+543), **account-assigned consumables (K)**, **services** (D + ML81N) and **vendor evaluation** (ME61).
- **39 T-codes** with clean, enterprise-style screens: command field with autocomplete and `/n`, SAP Easy Access menu, F1 field help with technical names (MATNR, EBELN, BWART…), F4 value help, inline validation, SAP-style status bar.
- **Transaction Card** for every T-code: why it exists, previous/next step, inputs, and exactly what happens on save — documents, tables, stock, a mini T-account, and the 3D event. Toggle *Explain simply* / *SAP terms*.
- **Real data you can inspect** — interactive **Document Flow** (React Flow), **Data Model** ER diagram that pulses the tables a T-code touches, **SE16N** data browser over 32 SAP-like tables built from *your* save, **T-account viewer** (GR/IR ends at ₹0.00 after a complete cycle), **KPI dashboard**, **world-map shipment tracker**.
- **Cinematic 3D plant** — procedural building, high-bay racks with live counters, an assembly line with tool balancers and AGVs, 300+ instanced scooters, holographic sourcing table, quality lab scanner, trucks, forklift, subcontractor van; selective bloom, ambient occlusion, ACES tone mapping, SMAA; Low/Medium/High/Ultra presets with automatic downgrade.
- **Onboarding** — "I'm new to SAP" vs "I know SAP", spotlight tutorial, mentor objectives (Ananya Rao, Head of Procurement), searchable glossary, How to Play, controls reference, smart hints, optional 5-question quiz per chapter.
- **Save / Load** — 3 slots + autosave in IndexedDB, thumbnails, JSON export/import validated with **zod**, versioned save schema with migrations, deterministic seeded engine (a loaded game replays identically).
- **Modes & difficulty** — Story, Free Play (random events, MRP Live), Practice Lab (documents waiting at every step); Learner / Professional / Auditor tolerances.
- **No backend, no tracking, no API keys** — a static site that hosts free on GitHub Pages.

## Screenshots

| | |
|---|---|
| ![Plant overview](docs/screenshots/overview.png) | ![Assembly line](docs/screenshots/zone-assembly.png) |
| ![Raw material store](docs/screenshots/zone-store.png) | ![Purchasing office](docs/screenshots/zone-purchasing.png) |

*(Regenerate with `SHOTS=1 npm run e2e -- screenshots` after `npm run build`.)*

## How to play

1. **New game → Story.** Pick *I'm new to SAP* for the guided tutorial.
2. Follow the **objectives** on the right. Type the T-code in the **command field** (press `T`) or click a zone label in the plant.
3. Read the **Transaction Card**, fill the screen, press **Save/Post**. The status bar confirms (✔), warns (⚠) or explains errors (✖).
4. Use **Next event** to fast-forward to quotation replies, the ship's arrival, vendor invoices and JIT trucks.
5. Open the top-bar views — Document Flow, Data Model, SE16N, T-accounts, KPIs, Map — to see the data you created.

| Key | Action |
|---|---|
| `T` | Focus the command field |
| `1`–`0` | Fly to a zone |
| `Space` | Pause / resume the clock |
| `[` / `]` | Slower / faster (1×, 5×, 20×) |
| `N` | Next scheduled event |
| `Esc` | Close screen / pause menu |
| `Shift`+`S` / `Shift`+`L` | Quick save / quick load |
| `H` · `K` · `D` | Help · KPI dashboard · Document flow |

## The P2P steps

| # | T-code | Purpose | Next |
|---|---|---|---|
| 1.1 | MM03 | Display material RM-1001 (MRP, quality, valuation views) | BP |
| 1.2 | BP | Display supplier VoltCell (terms, Incoterms, bank) | ME13 |
| 1.3 | ME13 | Purchasing info record — price & planned delivery time | ME03 |
| 1.4 | ME03 | Source list — allowed / fixed vendors | MMBE |
| 1.5 | MMBE | Stock overview — unrestricted, QI, blocked | MD04 |
| 2.1 | MIGO 261 | Production consumes cells (automatic, hourly) | MD04 |
| 2.2 | MD04 | Stock/requirements list — when do we run short? | ME51N |
| 2.3 | ME51N | Create purchase requisition | ME54N |
| 2.4 | ME54N | Release the requisition (value > ₹10 lakh) | ME41 |
| 3.1 | ME41 | RFQs to VoltCell and Cellforce | ME47 |
| 3.2 | ME47 | Maintain quotations from vendor replies | ME49 |
| 3.3 | ME49 | Price comparison — landed cost + quality & lead-time risk | ME21N |
| 4.1 | ME21N | Import PO (USD, FOB Shenzhen, FRB1 freight + ZCUS customs) | ME29N |
| 4.2 | ME29N | Release the PO | ME9F |
| 4.3 | ME9F | Transmit output — the ship departs | ME23N |
| 4.4 | ME23N | Track ETA and PO history | MIGO |
| 5.1 | MIGO 101 | Goods receipt into QI stock, batch CELL2612A | QA32 |
| 5.2 | QA32 | Record inspection results (sample mini-game) | QA11 |
| 5.3 | QA11 | Usage decision — 321 accept / 350 block | MIGO 122 / MIRO |
| 5.4 | MIGO 122 | Return the rejected pallet | MIRO |
| 6.1 | MIRO | Supplier invoice with 3-way match (price variance → block R) | MRBR |
| 6.2 | MIRO | Forwarder invoice — planned delivery costs | F110 |
| 6.3 | MRBR | Release the blocked invoice | FBL1N |
| 6.4 | MR11 | GR/IR maintenance (advanced) | — |
| 7.1 | FBL1N | Vendor line items | F110 |
| 7.2 | F110 | Automatic payment run (or F-53 manual) | Cycle complete |
| 8.x | ME31L → ME38 → MIGO → MRRL → F110 | Scheduling agreement, JIT, ERS | Chapter 9 |
| 9.x | ME21N (L) → ME2O 541 → MIGO 101+543 → MIRO → F110 | Subcontracting battery packs | Chapter 10 |
| 10.x | ME21N (K) / (D) → MIGO / ML81N → MIRO → F110 → ME61 | Consumables, services, vendor evaluation | Free Play |

## Diagrams

### Simplified SAP table model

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

### P2P process flow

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

### Architecture

```mermaid
flowchart TB
  UI["React UI<br/>menus, transaction screens, cards"] -->|commands| STORE["Zustand stores"]
  STORE -->|commands| ENGINE["Domain engine (pure TS)<br/>documents, postings, rules, MRP, sim clock"]
  ENGINE -->|events| BUS["Event bus"]
  BUS --> UI
  BUS --> SCENE["3D scene (React Three Fiber)<br/>zones, actors, VFX, camera director"]
  STORE <--> PERSIST["Persistence<br/>IndexedDB + JSON export/import"]
  ENGINE --> SEED["Seed data & config<br/>materials, vendors, prices, tolerances"]
```

More detail: [docs/DATA_MODEL.md](docs/DATA_MODEL.md) · [docs/P2P_GUIDE.md](docs/P2P_GUIDE.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Tech stack

Vite · TypeScript (strict, no `any`) · React 19 · three.js via React Three Fiber + drei · @react-three/postprocessing (Bloom, N8AO, SMAA, ACES, Vignette, DoF) · Zustand + Immer · GSAP (camera) · Framer Motion (UI) · React Flow (diagrams) · Recharts · idb-keyval + zod · Howler · Inter & JetBrains Mono (self-hosted) · Vitest · Playwright · ESLint + Prettier.

## Run locally

Requires **Node.js 20 or newer** (LTS recommended) — download from https://nodejs.org.

**Quick start:** clone the repo (or use *Code → Download ZIP* on GitHub), open a terminal in the project folder, then run `npm install` followed by `npm run dev`.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 28 domain/persistence unit tests
npm run simulate   # plays the whole story headlessly and prints the document flow + T-accounts
npm run build      # production build in dist/ (base path /factory-tycoon-p2p/)
npm run preview    # serve the build at http://localhost:4173/factory-tycoon-p2p/
npm run e2e        # Playwright smoke test (after build)
```

Teachers can change prices, tolerances, opening stock, number ranges and the credits in `src/config/` and `src/domain/masterData/`.

## Deploy to GitHub Pages (free)

1. Create a repository named **`factory-tycoon-p2p`** and push this project to the `main` branch.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml` (lint → tests → build → deploy). The site appears at `https://<your-username>.github.io/factory-tycoon-p2p/`.

Renamed the repo? The workflow sets `VITE_BASE=/<repo-name>/` automatically. The same `dist/` folder can also be hosted free on **Netlify** or **Cloudflare Pages** (build `npm run build`, output `dist`; set `VITE_BASE=/` when serving from a domain root).

**Vercel:** import the repo with the Vite preset — no settings needed. The build detects Vercel and serves the game from the root, e.g. https://factory-tycoon-p2p.vercel.app.

## Developed by

**Parth Joshi** — SAP MM enthusiast · Independent Project · 2026
GitHub: [Arjuna797](https://github.com/Arjuna797) · Built with React, Three.js (React Three Fiber) and TypeScript, with AI assistance (Claude Code).

## Disclaimer

Factory Tycoon: P2P Edition is an independent educational project. It is not affiliated with, endorsed by or sponsored by SAP SE. SAP, S/4HANA and other SAP product names are trademarks of SAP SE. All companies, people, prices and data in the game are fictional, and SAP processes and accounting entries are simplified for learning — real configurations vary by company.

## License

[MIT](LICENSE) © 2026 Parth Joshi. Asset credits in [CREDITS.md](CREDITS.md).
