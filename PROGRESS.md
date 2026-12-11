# PROGRESS.md

## Phase 0 — scaffold ✅
Vite 8 + React 19 + TypeScript 5.9 (strict), ESLint 10 flat config with a domain-purity rule, Prettier, Vitest 5. Design tokens and all config files.

## Phase 1 — domain engine ✅
- `execute(state, command)` covers 30 commands across Chapters 1–10 plus the sim clock (hourly 261 backflush, daily dispatch/holding/downtime, shipments, RFQ replies, JIT trucks, scripted & random events).
- 28 unit tests (Section 17 list + determinism, practice lab, table projections). `npm run simulate` plays the whole story: GR/IR for the import PO and for all POs ends at ₹0.00.
