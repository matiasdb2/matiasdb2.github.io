# Architecture Studio — implementation status

Feature-complete for v1 on `feature/redesign`.

## Done
- **Foundation:** Vite + React 19 + TypeScript + Tailwind v4 + @xyflow/react 13; custom history router; 404.html SPA fallback; CNAME preserved.
- **Pages:** landing (live evaluation of the reference lakehouse), scenario library and briefs, studio, about (all the original portfolio content), 404. The snake easter egg is kept in the footer.
- **Studio:**
  - Component library: search, drag or "+".
  - React Flow canvas with typed, semantic edges.
  - Inspector: Configure and Learn tabs for nodes; reverse and delete for edges.
  - Brief: guided next-decision with two hint levels, environments, a free-mode workload profile editor.
  - Validation: requirements checklist and findings with what / why / fix / suggested components.
  - Cost dashboard: Recharts; editable assumptions and price overrides.
  - Scorecard: caps, dimensions and method explanation.
  - Toolbar: undo/redo (also Ctrl/Cmd+Z), save/open/import, exports (JSON, PNG, Mermaid, Markdown summary, BOM CSV).
  - Autosaved draft; mobile layout with bottom panels.
- **Engine:** 29 components, 3 scenarios, 17 rules, declarative requirement checks, illustrative cost models, scoring.
- **AI:** an assistant interface boundary in `src/engine/assistant` that reports itself unavailable. There is no fake AI.
- **Tests:** 31 Vitest unit tests and 3 Playwright e2e tests (full guided journey, reference sample plus deep links, mobile).
- **CI/CD:** `.github/workflows/deploy.yml`. Docs are in `README.md` and `docs/`.

## Before merging to main
Switch **Settings → Pages → Source** to **GitHub Actions** (see [deployment.md](deployment.md)).

## Ideas for later
- Implement `ArchitectureAssistant` against a real model behind a server-side proxy.
- More scenarios (e.g. GenAI/RAG platform, cross-region DR).
- Code-split Recharts and React Flow further; the studio chunk is about 700 kB (213 kB gzip) and is already lazy-loaded.
