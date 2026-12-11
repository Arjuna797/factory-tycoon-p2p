# PROGRESS.md

## Phase 0 — scaffold ✅
Vite 8 + React 19 + TypeScript 5.9 (strict), ESLint 10 flat config with a domain-purity rule, Prettier, Vitest 5. Design tokens and all config files.

## Phase 1 — domain engine ✅
- `execute(state, command)` covers 30 commands across Chapters 1–10 plus the sim clock (hourly 261 backflush, daily dispatch/holding/downtime, shipments, RFQ replies, JIT trucks, scripted & random events).
- 28 unit tests (Section 17 list + determinism, practice lab, table projections). `npm run simulate` plays the whole story: GR/IR for the import PO and for all POs ends at ₹0.00.

## Phases 2–3 — UI shell & transaction screens ✅
Splash, main menu over the live 3D plant, top bar (clock, speeds, Next event, cash, KPIs), command field with autocomplete, `/n`, recent & favourite T-codes, SAP Easy Access tree, Transaction Card (simple/SAP wording), mentor objectives, toasts, inbox, alerts, SAP-style status bar. 39 transaction screens wired to the engine. Save/Load: 3 slots + autosave (IndexedDB), thumbnails, JSON export/import with zod.

## Phases 4–5 — 3D plant & VFX ✅
Procedural hall with cutaway walls/roof, trusses, skylights, fans, god-ray slabs, dust motes; high-bay racks with pallets driven by stock (QI amber, blocked red) and live counters; reorder beacon; assembly line with moving scooters, tool balancers, sparks, andon; pack station robot; 300+ instanced original scooters; workers and AGVs; mezzanine offices with holographic sourcing map and live ship marker; control-room screens; dock with weighbridge, animated trucks (arrive → weigh → reverse → unload → leave), roller doors, forklift; quality-lab scanner and UD pulse; subcontractor building and van. Document beams with persistent trails and cycle-complete sequence. GSAP camera director with zone flights, intro and cycle cinematics; post-processing presets.

## Phases 6–8 — Chapters 8–10, data views, onboarding, polish ✅
Free Play (random events, MRP Live), Practice Lab, chapter scorecards, KPI dashboard, Document Flow & Data Model (React Flow), SE16N, T-accounts, world-map tracker, tutorial coach marks, glossary, How to Play, controls, quizzes, settings (quality, audio, captions, reduced motion, text size, wording), keyboard shortcuts, responsive layout.

## Phase 9 — Docs & deploy ✅
README with diagrams, docs/, LICENSE (MIT), CREDITS, GitHub Actions Pages workflow, Playwright smoke + screenshot specs.
