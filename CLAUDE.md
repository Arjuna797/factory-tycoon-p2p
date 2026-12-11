# CLAUDE.md — project conventions for Factory Tycoon: P2P Edition

## Commands
| Task | Command |
|---|---|
| Dev server | `npm run dev` (http://localhost:5173) |
| Type-check | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests | `npm test` (Vitest, `tests/unit`) |
| Headless story run | `npm run simulate` |
| E2E + screenshots | `npm run e2e` (Playwright, needs `npm run build` first; writes `docs/screenshots/`) |
| Production build | `npm run build` (base path `/factory-tycoon-p2p/`, override with `VITE_BASE`) |

## Architecture rules
- `src/domain/**` is **pure TypeScript** — no React, three.js, Zustand or DOM. ESLint enforces this with `no-restricted-imports`.
- The engine API is one function: `execute(state, command) → { ok, state, events, message }` (`src/domain/engine/p2pEngine.ts`). It uses immer and never mutates its input.
- UI and 3D never change game data directly. They dispatch commands through `useGame().dispatch` and react to `EngineEvent`s published on the event bus (`src/state/eventBus.ts`).
- All randomness goes through the seeded RNG stored in `GameState.rngState` → loads replay identically.
- Teaching content for every T-code lives in one registry: `src/domain/transactions/registry.ts`. Story steps: `steps.ts`. Locks: `unlocks.ts`.
- Master data, prices, tolerances, number ranges and credits are config (`src/config`, `src/domain/masterData`) so teachers can edit them.

## Conventions
- TypeScript `strict`, no `any`. Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Money is INR in FI; PO prices keep the document currency (USD for imports) with the PO exchange rate.
- Item numbers are SAP-style (10, 20 …). Document numbers come from `src/config/numberRanges.ts`.
- CSS: design tokens in `src/styles/tokens.css`; component styles in `src/styles/app.css`. No CSS framework.
- Every accounting entry shown in the UI carries a "Simplified" badge.

## Decisions & defaults (recorded per the brief)
- **TypeScript 5.9** instead of the newer 7.x native compiler: typescript-eslint and the Vite toolchain are verified against 5.9.
- **No downloaded HDRI**: the workspace could not fetch third-party assets, so the environment map is generated at runtime with drei `<Environment>` + `<Lightformer>` panels (skylight strips, windows). Zero licence risk, no network at runtime. A CC0 HDRI can be dropped into `public/hdri/` later.
- **Audio** is synthesised by `scripts/make-audio.py` (our own CC0 WAVs) and played with Howler. Muted until the first user interaction.
- **Fonts**: Inter + JetBrains Mono via @fontsource (self-hosted, no CDN).
- **Labels in 3D** use drei `<Html>` (CSS-styled), not troika text, to avoid runtime font downloads.
- **Time**: 1× = 6 game minutes per real second (1 game hour ≈ 10 s). The "Next event" button fast-forwards to the next scheduled happening.
- **Story pacing**: production starts with Chapter 2. Opening cell stock (61,200) sits just above the reorder point (60,000) so the alarm fires within one game day.
- **Scripted story events**: on the first import PO, VoltCell announces a surcharge (USD 2.10 → 2.16), the rupee moves 83.50 → 84.10 mid-voyage, the port is congested for 2 days and one pallet is defective — so MRBR, exchange differences and returns are all exercised.
- **Routing**: no client-side router (screens are state-driven), so GitHub Pages never 404s on refresh.
- **Credits**: institution was not provided — "Independent Project" is used; edit `src/config/credits.ts`.
