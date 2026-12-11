# Architecture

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


## Layers

| Layer | Folder | Rules |
|---|---|---|
| Config | `src/config` | Credits, palette, prices, tolerances, number ranges, glossary, quiz, world map. Plain data. |
| Domain | `src/domain` | **Pure TypeScript** (ESLint forbids React/three/Zustand imports). `execute(state, command)` returns `{ ok, state, events, message }` using Immer; never mutates input. |
| State | `src/state` | Zustand stores: `gameStore` (adapter around `execute` + clock tick), `uiStore` (screens, modals, camera focus, toasts), `settingsStore` (persisted separately from saves), `eventBus`. |
| UI | `src/ui`, `src/app` | React screens, transaction screens, Transaction Card, views (Document Flow, Data Model, SE16N, T-accounts, KPIs, map). They only dispatch commands. |
| Scene | `src/scene` | React Three Fiber. Reads game state for steady visuals (stock pallets, beacon, docked trucks) and listens to engine events for one-off effects (document beams, scans, pulses). |
| Persistence | `src/persistence` | IndexedDB slots (idb-keyval), JSON export/import, zod validation, versioned migrations. |

## Engine highlights

- **Commands** (`commands.ts`): 30 command types from `CREATE_PR` to `PAYMENT_RUN`, each mapped to its T-code for Story-mode locks.
- **Events** (`events.ts`): `DocumentCreated`, `StockChanged`, `FiPosted`, `AlertRaised`, `StepCompleted`, `ChapterCompleted`, `CycleComplete`, `TruckArrived`, `InspectionResults`, `UsageDecision`, `PaymentPosted`, `LineStatus`, `ReorderAlarm` …
- **Sim clock** (`ADVANCE`): hourly back-flush (261) for the pack line and assembly, daily dealer dispatch, holding and downtime costs, overdue checks, shipment stages, RFQ replies, JIT trucks, scripted and random events. `minutesToNextEvent` powers the *Next event* button.
- **Determinism**: all randomness comes from a mulberry32 RNG whose state is saved in the game state.
- **Scripts**: `storyPlaythrough.ts` plays every chapter (used by tests and `npm run simulate`); `practice.ts` builds the Practice Lab state with the same engine.

## Testing

- `npm test` — 28 Vitest tests: number ranges, reorder trigger, PR→RFQ→PO links, GR tolerances, QI/321/350/122, 3-way match and MRBR, planned delivery costs, GR/IR = 0, scheduling agreement + ERS, subcontracting (541/543, pack value), account assignment K, services, cash discount, determinism, save/load round-trip and migration.
- `npm run e2e` — Playwright: new game → tutorial → Chapter 1 → create and release a PR through the UI; `SHOTS=1` regenerates `docs/screenshots/`.
