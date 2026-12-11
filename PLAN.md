# PLAN.md — build plan

| Phase | Scope | Status |
|---|---|---|
| 0 | Vite + React + TS strict scaffold, ESLint/Prettier/Vitest, tokens.css, config (credits, palette, prices, tolerances, number ranges), CLAUDE.md | ✅ |
| 1 | Pure-TS domain engine: master data, documents, `execute()` command handlers for all 10 chapters, postings, 3-way match, MRP/MD04, F110 proposal, sim clock, seeded random events, scoring, SE16N projections, document flow, T-accounts; Vitest suite; `npm run simulate` | ✅ |
| 2 | UI shell: splash, main menu, top bar, command field, Easy Access, Transaction Card, status bar, mentor panel, alerts/inbox, save/load (IndexedDB + JSON) | ✅ |
| 3 | Transaction screens for every T-code in Appendix B, wired to the engine | ✅ |
| 4 | 3D plant: procedural hall, zones, scooters (instanced), racks, dock, lab, offices, subcontractor building, lighting/environment, camera director, quality presets | ✅ |
| 5 | Engine-event-driven VFX: document beams, reorder beacon, truck/forklift, ship voyage on holo map, QA scan, andon/line stop, van, payment beam | ✅ |
| 6 | Chapters 8–10 UI, Free Play, Practice Lab, random events, scoring/scorecards, KPI dashboard | ✅ |
| 7 | Onboarding tutorial, glossary, How to Play, field help, Data Model view, SE16N, Document Flow, T-accounts | ✅ |
| 8 | Intro cinematic, audio, accessibility, responsive layout, performance presets | ✅ |
| 9 | README, docs, diagrams, screenshots, LICENSE, CREDITS, GitHub Actions Pages deploy | ✅ |
