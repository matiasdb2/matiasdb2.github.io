# Architecture Studio — work in progress (≈55%)

## Run locally
Requires Node 20.19+. `npm install`, then `npm run dev` · `npm test` · `npm run build`.

## Done
- Vite + React + TypeScript + Tailwind v4 + @xyflow/react 13 foundation (replaces the static index.html).
- `src/data/` — 29 Azure/Databricks components (properties, dependencies, learning content),
  3 data-driven scenarios with declarative requirement checks, illustrative pricing table.
- `src/engine/` — UI-independent engine: dependency graph + edge classification,
  cost calculator, requirement evaluator, 17 modular validation rules, scoring with caps.
- `src/App.tsx` — **interim** single-page studio: library, canvas (add/connect/move/delete),
  properties editor, scenario selector, environments, live validation/cost/score, JSON export,
  localStorage draft.
- Vitest engine tests (`src/engine/engine.test.ts`).

## Remaining
1. Landing page, scenario library page, profile page (port content from the old
   `index.html` in git history: experience, certifications, stack, contact) and snake easter egg
   (`public/snake.js` — switch its `[data-snake-open]` binding to event delegation).
2. Zustand store with undo; guided-mode hints panel (scenario `guidance`/`candidates` data already exists);
   free-mode profile editor; assumptions/price-override panel.
3. Recharts cost dashboard, richer scorecard, edge inspector (reverse direction), mobile layout.
4. Exports: PNG (html-to-image pinned 1.11.11), Mermaid, Markdown summary, BOM CSV; JSON import;
   named saves. AI assistant interface boundary (`src/engine/assistant/`, no live AI).
5. More unit tests + Playwright e2e of the full journey.
6. Deployment: add `.github/workflows/deploy.yml` (build + actions/deploy-pages).
   **Before merging to main, switch repo Settings → Pages → Source to "GitHub Actions"** —
   otherwise Pages would serve the un-built Vite `index.html`. `CNAME` stays at the repo root and is
   copied into `dist/` by `vite.config.ts`.
7. README / docs: architecture, adding components, scenarios and pricing.
