# App architecture

```
src/
  types/            Domain types (components, architecture, scenarios, evaluation)
  data/             Pure data: component catalogue (search aliases in components/aliases.ts), scenarios,
                    lessons, glossary, illustrative prices, sample
  engine/           Pure TypeScript, no React — fully unit-tested
    conditions.ts          Declarative property conditions → capabilities
    dependency-engine.ts   ArchitectureGraph: edge classification, data paths, dependencies
    rules/                 Validation rules (foundation, sources, security and network, operations, cost-efficiency)
    requirements.ts        Declarative scenario requirement checks
    cost-calculator.ts     Cost models keyed by component pricingKey
    scoring-engine.ts      Weighted dimension scores with caps
    evaluate.ts            evaluateArchitecture(arch) → { graph, cost, validation, score }
    lesson.ts              evaluateLesson(lesson, arch, selection): each step checked against the design
    connection-explainer.ts  Plain-language meaning of a classified edge (what moves, what keeps the data)
    assistant/             Interface boundary for a future AI assistant (no implementation)
  store/            Zustand stores: architecture, selection, undo/redo, autosave draft; lesson progress
                    (UI state only, never saved with a design)
  utils/            Persistence (localStorage) and exporters (JSON, Mermaid, Markdown, CSV, PNG)
  components/       UI: canvas (React Flow), library, inspector, validation, budget, scorecard
  pages/            Landing, Scenarios, Studio (lazy-loaded), About (portfolio)
  router.tsx        Tiny history router (no dependency)
  theme.ts          System / Light / Dark mode; PALETTE mirrors the CSS tokens for React Flow, charts and PNG export
```

## Data flow

1. The UI mutates the `Architecture` only through store actions. Undoable actions push a snapshot.
2. `StudioPage` memoises `evaluateArchitecture(arch)` and passes the result to every panel. The engine is synchronous and deterministic, so there is no hidden state.
3. The engine reasons on **capabilities**, not component names. A component grants capabilities, possibly conditioned on its configuration: for example, Data Factory grants `onprem-connectivity` only when `selfHostedIR` is on. Rules and scenario requirements ask questions like "is there a data path from `stream-ingestion` to `lake-storage`?". Alternative services can therefore satisfy the same requirement.
4. Edges are classified by meaning (data, control, secrets, identity, governance, network, telemetry, deploy, source). An edge is flagged as reversed when it was drawn against the data flow. The Inspect panel explains an edge from its kind and its endpoints' categories only; it does not infer formats, schedules or credentials.
5. Lessons and themes never touch the `Architecture` document. A lesson opens its own example through `loadArchitecture` (so the previous design stays in undo history), and a theme change re-renders colours without remounting the canvas.

## Canvas layers

Zones are z −10, edges −3 to −1, components 20 and text notes 5. React Flow adds the selected component's z-index to its connected edges (−1 + 20 = 19), so an edge's wide hit area never covers a component it crosses. Data edges are solid, every other kind is dashed, and nothing animates continuously.

## Scoring

Each finding gives credit to its dimension: passed 1, recommendation 0.85, warning 0.45, error 0. Dimensions are weighted (see `DIMENSIONS` in `scoring-engine.ts`). Caps stop a cheap-but-insecure design from scoring well:

| Condition | Maximum score |
| --- | --- |
| Unmet mandatory security requirement | 55 |
| Any security error | 59 |
| Any other error | 74 |
| Unmet *must* requirement | 79 |

The studio shows the method under **Score → How the score is calculated**.

## Deployment

See [deployment.md](deployment.md).
