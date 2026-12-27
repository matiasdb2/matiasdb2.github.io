# Story Mode refactor: plan

Phase 0 deliverable for `STORY_MODE_SPEC.md`, delivered in releases (section 7). Status on 2026-12-26: Releases 1 to 8 are done, with all 35 levels in production. Section 1 describes the site before Story Mode. The repository is the source of truth; where the spec and the repository disagree, this plan says so and records the decision.

## 1. Current state

| Area | Finding |
|---|---|
| Stack | Vite 8, React 19, TypeScript 7, Tailwind v4, `@xyflow/react` 13 (React Flow), zustand 5, Recharts 3, lucide-react, `html-to-image`, `@fontsource-variable/inter`. Custom history router in `src/router.tsx` (no routing dependency). |
| Build and deploy | `npm run build` runs the typecheck and the Vite build. A plugin in `vite.config.ts` copies `CNAME` into `dist/` and writes `dist/404.html` as a copy of `index.html`, so deep links work on GitHub Pages. `.github/workflows/deploy.yml` (Node 22) runs typecheck, Vitest, build, an output check (`index.html`, `404.html`, `CNAME`) and Playwright, then deploys `main` with `actions/deploy-pages`. Custom domain: `matiasbertuzzi.com.ar`. |
| Canvas | `src/components/architecture-canvas/ArchitectureCanvas.tsx`: React Flow with typed, classified edges (data solid, others dashed), zones and text labels (`annotations.tsx`), Align (`utils/align.ts`), Find, minimap, legend, "Connect to…" without dragging, snap to a 20 px grid. Layers: zones −10, edges −3 to −1, text 5, components 20. |
| State | `src/store/architecture-store.ts`: one global zustand store (architecture, selection, undo/redo, autosaved draft). `src/store/lesson-store.ts`: lesson progress, UI only. Persistence in `src/utils/persistence.ts` (localStorage), schema v2 with migrations in `src/engine/migrations.ts`, import with a report in `src/utils/exporters.ts` and a preview dialog in `src/components/studio/ImportPreview.tsx`. |
| Engine | Pure TypeScript in `src/engine/`. `evaluateArchitecture(arch)` returns graph, cost, validation and score. It reasons on capabilities, not component types, so alternative designs pass the same checks. 21 validation rules; declarative scenario checks (capability, path, property, every-property, environments, budget, all, any); seven-dimension score with caps. |
| Catalogue | 58 components in 11 categories in `src/data/components/*.ts`, including 12 source systems. Each has properties, capabilities (some conditional on settings), dependencies, a cost model key and Learn text. |
| Existing examples | 15 guided scenarios (5 Easy, 5 Medium, 5 Hard) in `src/data/scenarios/`, the reference lakehouse in `src/data/samples/reference-lakehouse.ts`, and the guided lesson "Build your first batch data pipeline" (8 steps) in `src/data/lessons/first-pipeline.ts`. |
| Spanish strings | None. `src/`, `index.html`, `e2e/`, `public/snake.js`, `docs/` and `README.md` were searched for accented characters and common Spanish words. The site is already English. |
| Bundle size | From the Dec 22 build: main chunk 784 KB (228 KB gzip), Studio chunk 785 KB (236 KB gzip). The Studio is lazy-loaded. |
| Tests | 214 Vitest unit tests and 21 Playwright runs (desktop 1440×900 and Pixel 7). |

## 2. Decisions taken in Phase 0

1. **No translation of the existing site.** It is already English. The spec's "move from Spanish to English" step drops out.
2. **Languages.** Story Mode, the main menu and the homepage Settings panel are bilingual: English and Rioplatense Spanish with voseo ("conectá", "elegí"). Free Mode (Studio, scenarios, landing, About, catalogue Learn text, rule findings) stays English only. Product names (Delta Lake, Unity Catalog, Lakeflow) stay in English in both languages.
3. **No new component types.** The seven concepts the catalogue does not model become story-only settings on existing components (section 4).
4. **Free Mode is unchanged.** Story-only settings are hidden in Free Mode, no Free Mode rule reads them, and their defaults leave every current evaluation identical. A fingerprint test proves it.
5. **Product naming.** Levels 21–25 say "Declarative Automation Bundles (formerly Databricks Asset Bundles)", the catalogue's current name, as the copy rules require.
6. **Settings on the homepage.** A Settings button next to the two mode buttons: language, theme, sound, reduced motion.
7. **Gradual delivery, trunk-based.** Story Mode ships in releases, starting with the five Chapter 1 levels. Each change is a short-lived branch merged to `main` and deployed.

## 3. Reuse and coupling

**Shared by both modes, reused as is:** the catalogue, `evaluateArchitecture` and its graph, the requirement-check format (`RequirementCheck` in `src/engine/requirements.ts`), the lesson-check format (`LessonCheck` in `src/engine/lesson.ts`), rule findings (what / why / fix / evidence), the theme tokens and `PALETTE`, `useSessionFlag`, the `Button` and `SectionLabel` helpers, the import dialog pattern.

**Coupled, must be extracted:**

| Coupling | Fix |
|---|---|
| `ArchitectureCanvas`, `ComponentLibrary` and `Inspector` call the global `useArchitectureStore` directly. Story Mode needs its own diagram per level. | Add a `createArchitectureStore()` factory and an `ArchitectureStoreContext` whose default value is the existing global store. Components read the store from context. Free Mode passes nothing and keeps today's behaviour. |
| The library always lists all 58 components. | An optional `allowedTypes` prop on the canvas and library; drops of other types are refused. |
| Library rows and the Inspector show English catalogue text. | An optional per-level text override (`{ en, es }` name hint and description) supplied by Story Mode. |
| `StudioPage` owns layout, tour, lesson and URL handling. | Not extracted. Story Mode gets its own page and reuses the canvas and panels, not the page. |

## 4. Story-only settings

A new `scope?: 'story'` field on `PropertyDefinition` (`src/types/architecture.ts`) hides a setting in Free Mode. Defaults are in bold.

| # | Concept | Component(s) | Setting | Options | Story check |
|---|---|---|---|---|---|
| 1 | Quarantine | Lakeflow Declarative Pipelines | `expectationAction`, shown when Data-quality expectations is on | **warn**, drop, fail, quarantine | Pass needs quarantine (or fail where the brief says stop). Drop is the "bad rows silently dropped" anti-pattern. |
| 2 | MERGE / upserts | Serverless Compute, Classic Compute, Lakeflow Declarative Pipelines | `writeMode` | **append**, overwrite, merge | Upsert levels need merge on the step that writes the target table. |
| 3 | Idempotent loads | none | Derived in `src/engine/story/checks.ts` | | Idempotent when the write mode is merge or overwrite, or when it appends from an incremental, checkpointed reader (Auto Loader, streaming tables, Structured Streaming with checkpoints on the lake). A plain append fails. |
| 4 | Data layout | Delta Lake | `dataLayout` | **none**, partitioning, Z-order, liquid clustering | Layout levels need liquid clustering for full points; Z-order passes. Partitioning is the anti-pattern below many terabytes. Bucketing is left out: the Delta documentation does not offer it. |
| 5 | Secret scopes | Serverless Compute, Classic Compute | `secretStore`, shown when "Calls other systems with a stored credential" is Yes | **Key Vault-backed scope**, Databricks-backed scope, Unity Catalog connection, in code | "In code" fails a mandatory check. A Key Vault-backed scope needs a Key Vault on the canvas. |
| 6 | Cost attribution | Classic Compute, Serverless Compute, Lakeflow Declarative Pipelines, SQL Warehouse | `costAttribution` | **none**, tags, serverless usage policy (serverless only, Public Preview) | Levels 31–35 need tags or a usage policy on every compute. The text says these attribute spend and do not limit it. |
| 7 | Separate bronze, silver and gold boxes | Delta Lake | `layer` | **all layers**, bronze, silver, gold | With a layer chosen, the Medallion setting is hidden. Levels 6–10 need a path bronze → silver → gold through processing (existing path check). |
| 8 | Private storage | ADLS Gen2 | `storagePublicAccess` | **enabled**, disabled | Level 34 needs it disabled, with an approved private endpoint connected to the storage. Added with Chapter 7. |

Concepts already modelled, no change: medallion layers, Change Data Feed, predictive optimization and time travel, expectations and data quality monitoring, triggered/continuous and streaming tables, Structured Streaming triggers, Auto Loader, Lakeflow Jobs triggers and retries, jobs vs all-purpose compute, branch policies (pull requests), automated tests and approval gates, bundle targets, Terraform remote state and plan approval, environments, Azure Monitor alerting, Unity Catalog lineage, audit, row filters, column masks and ABAC.

## 5. Story design

**Data, not code.** Levels, NPCs, dialogue and scoring rules live in `src/data/story/`. Adding a level needs no engine change. Player-facing text is `{ en: string; es: string }`.

**Level shape** (`src/types/story.ts`): `id`, `chapter`, `npc`, `dialogue` (intro, success, failure lines), `concept`, `unlocked` (component types available from this level on), `start` (optional starting diagram), `mandatory` checks, `bestPractice` checks with points, `cost` checks (unneeded components lose points), `bonus` objectives, `hints` (three tiers), `reference` solution, `failedFixture` with the reason it must fail. Checks reuse `RequirementCheck` and `LessonCheck`, plus story checks from `src/engine/story/checks.ts`.

### 5a. Level schema (step 4)

```ts
type Text = { en: string; es: string };

/** What a goal checks. Reuses the existing check formats; three story-only kinds cover what they cannot express. */
type StoryCheck =
  | { kind: 'requirement'; check: RequirementCheck }   // capability, path, property, every-property, environments, budget, all, any
  | { kind: 'lesson'; check: LessonCheck }             // node, edge, path by component type
  | { kind: 'flow'; steps: (NodeMatch | NodeMatch[])[]; loose?: boolean; through?: NodeMatch[] } // `through` limits what may sit in between; directly connected steps in order, by type and setting (e.g. bronze → compute → silver); `loose` allows other components in between
  | { kind: 'no-path'; from: NodeMatch; to: NodeMatch; except: NodeMatch } // no data route from one to the other avoids `except`
  | { kind: 'each-linked'; types: string[]; where?: PropertyCondition; from?: string[]; to?: string[] } // every node of these types is connected from / to one of the others
  | { kind: 'idempotent' }                             // every compute step that writes a table overwrites or merges, or appends only what Auto Loader hands over (section 4, row 3)
  | { kind: 'each-reaches'; from: string[]; to: Capability } // every node of these types has a data path to a provider of `to`
  | { kind: 'count'; types: string[]; min?: number; max?: number } // how many nodes of these types are on the canvas
  | { kind: 'setting'; types: string[]; condition: PropertyCondition; every?: boolean } // a setting on a component type (some, or every)
  | { kind: 'no-finding'; ruleId: string; idPrefix?: string; atLeast: 'recommendation' | 'warning' | 'error' } // reuse a Free Mode rule, e.g. `graph-hygiene` with idPrefix `reversed:`
  | { kind: 'absent'; types: string[] }                // anti-pattern components must not be on the canvas
  | { kind: 'not'; check: StoryCheck }                 // e.g. not { property dataLayout eq 'bucketing' }
  | { kind: 'all' | 'any'; checks: StoryCheck[] };

interface Goal {
  id: string;
  label: Text;                      // checklist line, plain
  category: 'flow' | 'practice' | 'cost';
  weight: number;                   // share of its category's points
  mandatory: boolean;               // unmet → FAILED
  check: StoryCheck;
  feedback: Text;                   // shown when unmet: what is wrong and why, in the NPC's business terms
  hints: [Text, Text, Text];        // 1 where to look, 2 what kind of component or setting, 3 the exact action
}

interface Level {
  id: string;                       // 'L01' … 'L35', never renamed (stored in saves)
  chapter: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  boss: boolean;                    // last level of each chapter
  npc: string;                      // id in npcs.ts
  title: Text;
  concept: Text;                    // the one new idea
  dialogue: { intro: Text[]; success: Text[]; failure: Text[] };
  unlocked: string[];               // component types newly available here (cumulative across levels)
  shownSettings?: string[];         // story-only settings this level reveals in the Inspector
  start?: Partial<Architecture>;    // optional starting diagram (nodes, edges, environments)
  choosesEnvironments?: boolean;    // the goals panel lets the player choose dev and test (prod is always on)
  budgetUSD?: number;               // used by the requirement `budget` check
  goals: Goal[];
  simplicity: { accepted: string[]; penaltyPerExtra: number }; // types that may appear without penalty
  bonus: { id: string; label: Text; check: StoryCheck }[];     // badges, no points
  reference: Architecture;          // must score S
  failedFixture: { design: Architecture; failsGoal: string };  // must be FAILED because of this goal
}
```

**Points.** Each category's points are shared by its goals by weight: flow 50, practice 30, cost 20. If a level has no goals in a category, the category counts as met. Simplicity is part of the cost 20: every component whose type is not in the reference design or in `accepted` costs `penaltyPerExtra`, down to 0 for that category. Alternative designs pass because goals check capabilities and settings, and alternatives go in `accepted`.

**Hints.** Hints are per goal, shown one tier at a time, for the first unmet goal. Opening a hint never lowers the score.

**Tests that the schema makes possible:** the reference scores S; the fixture is FAILED by `failsGoal` and by no other mandatory goal; every node type in the reference and the fixture is unlocked by that level; every `Text` has non-empty `en` and `es`.

**Example (sketch of L01, Nico):**

```ts
{
  id: 'L01', chapter: 1, boss: false, npc: 'nico',
  title: { en: 'From here to there', es: 'De acá para allá' },
  concept: { en: 'A source and a destination', es: 'Un origen y un destino' },
  unlocked: ['source-sftp', 'adls'],
  goals: [{
    id: 'connect', category: 'flow', weight: 1, mandatory: true,
    label: { en: 'Connect the files to storage', es: 'Conectá los archivos con el almacenamiento' },
    check: { kind: 'lesson', check: { kind: 'path', from: ['source-sftp'], to: ['adls'] } },
    feedback: { en: 'The files still have nowhere to go.', es: 'Los archivos todavía no tienen adónde ir.' },
    hints: [/* three tiers */],
  }],
  simplicity: { accepted: [], penaltyPerExtra: 10 },
  bonus: [], /* reference, failedFixture */
}
```

The exact titles and lines are written in step 5.

**Scoring** (`src/engine/story/scoring.ts`, pure, no DOM): any unmet mandatory check gives FAILED. Otherwise flow 50, best practice 30, cost and simplicity 20. Grades: S 95–100, A 85–94, B 70–84, C 55–69, D below 55. D or better unlocks the next level. The result shows the breakdown. This is separate from the Free Mode seven-dimension score, which stays as it is.

**Progress** (`src/engine/story/progress.ts`): rank and unlocks are worked out from best results, never stored. Ranks: Novice 1–5, Rookie 6–10, Trainee 11–15, Apprentice 16–20, Engineer 21–25, Senior 26–30, Architect 31–35; clearing level 35 grants Principal Architect.

**Save** (`src/utils/story-save.ts`, key `as.story.save`): `schemaVersion`, player name (default Ada), current level, best score and diagram per level, settings, timestamp. Export and Load as JSON. On load: check schema, types and size; reject bad files with a clear message and leave progress untouched; render imported text as text only; confirm before overwriting; migrate older versions. Loading a save never switches the active language without confirmation.

**Languages** (`src/i18n/`, no new dependency): `en.ts` and `es.ts` for interface text, a `t()` helper and a `useLocale()` hook, built like `src/theme.ts`. Stored under `as.lang`; the first visit follows `navigator.language` (`es-*` gives Spanish). `<html lang>` follows the choice. TypeScript fails the build when a key is missing from one language.

**Settings** (homepage button, dialog): language, theme (reuses `ThemeSwitch` logic and `as.theme`), sound on/off (`as.sound`, wired in Phase 4), reduced motion (`as.motion`, defaults to the system setting). Settings live outside the story save so they work before a game starts.

**Assets:** original pixel-art sprites for Ada Delta, Nico, Victor Ledger and the other NPCs, drawn as SVG pixel grids from data (section 9). Sound generated in the browser with the Web Audio API, so there are no sound files to license. Any font or asset with a licence is recorded in `CREDITS.md`.

## 6. File-level plan

**New**

| File | Purpose |
|---|---|
| `LEVELS.md` | All 35 levels, both languages (Phase 0, step 5) |
| `CREDITS.md` | Fonts and any licensed assets |
| `src/i18n/index.ts`, `en.ts`, `es.ts` | Language module |
| `src/components/settings/SettingsDialog.tsx` | Homepage settings |
| `src/components/menu/ModeMenu.tsx` | Free Mode and Story Mode buttons |
| `src/pages/StoryPage.tsx` | Story Mode, lazy-loaded |
| `src/components/story/LevelMap.tsx`, `LevelScreen.tsx`, `DialogueBox.tsx`, `GoalChecklist.tsx`, `HintPanel.tsx`, `ResultPanel.tsx`, `Sprite.tsx`, `SaveControls.tsx` | Story UI |
| `src/types/story.ts` | Story types |
| `src/data/story/npcs.ts`, `chapters.ts`, `sprites.ts`, `levels/ch1-novice.ts` … `ch7-architect.ts` | Story content and pixel-grid sprites |
| `src/engine/story/checks.ts`, `scoring.ts`, `progress.ts` | Pure story engine |
| `src/store/story-store.ts` | Story progress state |
| `src/utils/story-save.ts` | Save, export, load, validate, migrate |
| `src/engine/story/*.test.ts`, `src/engine/free-mode-fingerprint.test.ts`, `src/i18n/i18n.test.ts` | Unit tests |
| `e2e/menu-settings.spec.ts`, `e2e/story.spec.ts` | Browser tests |

**Modified**

| File | Change |
|---|---|
| `src/store/architecture-store.ts` | `createArchitectureStore()` factory and context; the global store stays the default |
| `src/components/architecture-canvas/ArchitectureCanvas.tsx` | Read the store from context; `allowedTypes` |
| `src/components/component-library/ComponentLibrary.tsx` | Store from context; `allowedTypes`; text override |
| `src/components/properties-panel/Inspector.tsx` | Store from context; hide `scope: 'story'` settings in Free Mode |
| `src/types/architecture.ts` | `scope?: 'story'` on `PropertyDefinition` |
| `src/data/components/storage.ts`, `processing.ts`, `analytics-ai.ts` | The seven settings |
| `src/App.tsx` | `/story` route and title |
| `src/pages/LandingPage.tsx` | Mode menu and Settings button at the top |
| `index.html` | Apply the saved language to `<html lang>` before first paint |
| `docs/STATUS.md`, `docs/architecture.md`, `README.md` | Document Story Mode |

**Unchanged:** `vite.config.ts`, `CNAME`, `.github/workflows/deploy.yml` (the new tests run in the existing steps), the router, the engine rules.

Note: `.claude/` is local only and never committed, so the Spanish section for the `site-copy` skill is a local change.

## 7. Execution plan

### Way of working

- **Trunk-based.** Every step below is one short-lived branch off an up-to-date `main`, one PR, one merge, one deploy to production (`deploy.yml` deploys `main` to GitHub Pages). The branch is deleted after the merge. `feature/redesign` is no longer used.
- **Each merge is safe to ship on its own.** A branch either changes nothing visible, or ships something complete. Free Mode never breaks between merges.
- **Gate per branch:** `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` locally (CI runs the same), plus screenshots for anything visible. You approve the PR; nothing is committed or pushed without your go-ahead.
- **Prerequisite:** install Node 22 locally before the first branch.

### Release 1: Story Mode with levels 1–5, deployed to production

Goal: the five easiest levels (Chapter 1, `LEVELS.md`) playable on matiasbertuzzi.com.ar in English and Spanish, so we can check how development is going before committing to the other 30 levels. Release 1 deliberately leaves out what Chapter 1 does not use.

| Step | Branch | What ships | Visible in prod |
|---|---|---|---|
| R1.0 | (no branch) | Review and approve Chapter 1 in `LEVELS.md`. Commit `PLAN.md`, `LEVELS.md` on `docs/story-plan` if you want them in the repo. | No |
| R1.1 | `story/canvas-store` | `createArchitectureStore()` factory and `ArchitectureStoreContext` (global store as default); canvas, library and Inspector read the store from context; `allowedTypes` on canvas and library; Free Mode fingerprint test (reference lakehouse and the 13 scenario reference designs). | No (Free Mode unchanged, proven by the fingerprint and existing tests) |
| R1.2 | `story/engine` | `src/types/story.ts`; pure `src/engine/story/checks.ts` (requirement, lesson, each-reaches, count, setting, no-finding, all, any, not), `scoring.ts` (FAILED, 50/30/20, S–D, simplicity penalty), `progress.ts` (ranks and unlocks derived); unit tests with small fixtures. | No |
| R1.3 | `story/save` | `src/store/story-store.ts`, `src/utils/story-save.ts` (autosave under `as.story.save`, export and load as JSON, validation of schema, types and size, confirmation, migration hook for schema 1); unit tests for round trip, corrupt and oversized files. | No |
| R1.4 | `story/i18n-settings` | `src/i18n/` (`en`, `es`, `t()`, `useLocale()`, `as.lang`, `<html lang>` before first paint); Settings dialog (language, theme, reduced motion) behind a Settings button on the homepage; completeness test for both languages. | Yes: the Settings button. Language applies to the menu and settings only at this point. |
| R1.5 | `story/levels-1-5` | Chapter 1 level data (L01–L05) and NPC data (Ada, Nico, Marta) in `src/data/story/`; SVG pixel-grid sprites for the three characters; tests: every reference scores S, every fixture FAILS on its named goal, unlocked components only, both languages complete. | No (data and tests only) |
| R1.6 | `story/play` | `/story` route, lazy-loaded; level map (5 levels, locks from progress); level screen (dialogue, goals, limited palette, Submit, feedback, three hint tiers, instant retry, result breakdown); mobile layout; pixel font for the Story Mode button and game headings, recorded in `CREDITS.md`; mode menu at the top of `/` (Free Mode, Story Mode, Settings); e2e: menu, Free Mode still opens, L01 end to end in English and in Spanish, export and load a save. | Yes: Story Mode, levels 1–5 |
| R1.7 | (after deploy) | Check production: deep link `/story` works (404.html), `CNAME` intact, no console errors, desktop and phone in both languages. You playtest and we review what to change before Release 2. | |

Out of Release 1 on purpose: the seven story-only settings (Chapter 1 uses none), sound and the mute setting, levels 6–35, chunk splitting.

### Release 2 onward: one chapter per release

Each release is one or more short-lived branches with the same gate, and starts with writing and approving that chapter in `LEVELS.md`.

| Release | Content | Catalogue work it needs |
|---|---|---|
| R2 | Chapter 2, Rookie, levels 6–10 | `scope: 'story'` field; `layer` on Delta Lake; `writeMode` on Serverless Compute (idempotent loads); the `flow` and `each-linked` checks |
| R3 | Chapter 3, Trainee, levels 11–15 | `expectationAction` (quarantine); MERGE via `writeMode`; Auto Loader unlocked; the `idempotent` and `no-path` checks |
| R4 | Chapter 4, Apprentice, levels 16–20 | `dataLayout` (liquid clustering vs partitioning); `writeMode` on Classic Compute; budget checks, with the current cost shown in the goals panel |
| R5 | Chapter 5, Engineer, levels 21–25 | none (existing DevOps and bundle settings) |
| R6 | Chapter 6, Senior, levels 26–30 | `secretStore`; environment checks, with a control in the goals panel to choose them |
| R7 | Chapter 7, Architect, levels 31–35 (Victor Ledger, Principal Architect) | `costAttribution`; `storagePublicAccess` on ADLS Gen2; the ending on the level map |
| R8 | Polish | Sound with mute, animation pass, accessibility pass in both languages, split React Flow and Recharts into separate chunks, `README.md` and docs |

"Done" (from the spec) is reached at the end of R8: 35 levels passing tests, Free Mode unchanged, no console errors, deployed on the custom domain.

## 8. Risks

| Risk | Mitigation |
|---|---|
| Moving the canvas off the global store breaks Free Mode | The global store stays the default; existing tests plus the fingerprint test run before anything else changes |
| Concepts a diagram cannot show (MERGE, CDF, idempotency) | Modelled as settings and derived checks, decided before any level is written |
| 35 levels with fixtures in two languages is most of the effort | One chapter per step, with a completeness test |
| Spanish text runs 20–30% longer | Screenshots in both languages at every width |
| Bundle growth | Story Mode is its own lazy chunk; Phase 4 splits the large dependencies |
| Node is not installed locally | Install Node 22 before Phase 1; until then, no check can be reported as passing |

## 9. Decisions on the open questions

1. **Menu placement.** The mode menu (Free Mode, Story Mode, Settings) sits at the top of `/`, replacing the hero's two buttons. The current landing content stays below it. Free Mode opens `/studio`, Story Mode opens `/story`.
2. **Pixel font.** One open-licence (SIL OFL) pixel font, self-hosted like Inter, used only for the Story Mode button and game headings; body text, dialogue and feedback stay in Inter for readability. First candidate: Press Start 2P; fallback: Pixelify Sans. The choice is confirmed in Phase 1 by rendering á, é, í, ó, ú, ñ, ü, ¿ and ¡, and recorded in `CREDITS.md`.
3. **Sprite format.** SVG pixel grids drawn from data (`src/data/story/sprites.ts`: a palette and rows of characters per frame). They are original, crisp at any size, theme-aware, small, and reviewable in a diff. No binary sprite sheets, so `public/story/` is not needed.
4. **Dialogue and the copy rules.** NPC dialogue is exempt from the no-metaphor and no-fragment rules so each character can sound like a person. Menu, settings, goals, hints and feedback follow the `site-copy` rules in both languages.
5. **Story Mode on phones.** Below 1024 px the canvas fills the screen. Dialogue opens as an overlay at the bottom and can be dismissed. A bottom bar opens Palette, Goals and Hints as sheets, reusing the Studio's bottom-sheet pattern. Submit stays visible in the bar.
6. **Budgets and environments.** Levels use only their own checks. A level that teaches cost (Apprentice) or environments (Senior) declares a budget or an environment count as one of its checks, using the existing `budget` and `environments` check types.
