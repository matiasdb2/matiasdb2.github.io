# Story Mode

Story Mode (`/story`) teaches data architecture in 35 levels, in English and Rioplatense Spanish. The player helps a bike shop with its data, one idea per level. It uses the same canvas, component catalogue and rules engine as Free Mode.

| Chapter | Levels | Rank | Topics |
| --- | --- | --- | --- |
| 1 | 1–5 | Novice | Storage, direction of the data, ingestion, file formats |
| 2 | 6–10 | Rookie | Medallion layers, orchestration, loads that can run twice |
| 3 | 11–15 | Trainee | Data quality, quarantine, merge, incremental processing |
| 4 | 16–20 | Apprentice | SQL warehouse, data layout, streaming, cost |
| 5 | 21–25 | Engineer | Git, pull requests, automatic deployment, bundles |
| 6 | 26–30 | Senior | Secrets, environments, infrastructure as code, monitoring |
| 7 | 31–35 | Architect | Cost attribution, access, recovery, private networking |

The last level of each chapter combines the chapter's ideas. Finishing level 35 gives the rank Principal Architect.

## Where things are

| Path | Content |
| --- | --- |
| `src/data/story/chapter1.ts` … `chapter7.ts` | The levels: text, goals, hints and designs |
| `src/data/story/characters.ts`, `sprites.ts` | The characters and their pixel portraits |
| `src/types/story.ts` | The level format and the kinds of check |
| `src/engine/story/` | Checks, scoring, and progress (ranks and unlocked levels). Pure TypeScript, no React |
| `src/store/story-store.ts`, `src/utils/story-save.ts` | The saved game, its export and its import |
| `src/components/story/`, `src/pages/StoryPage.tsx` | The level map and the level screen |
| `src/i18n/` | Interface text in both languages |
| `src/data/story/labels.ts` | Spanish names of the boxes on the level diagrams |
| `src/sound.ts` | The sounds, generated in the browser |
| `LEVELS.md` | Every level in a readable form, with its known simplifications |

## Scoring

A submission fails when a mandatory goal is not met, whatever the points. Otherwise the score adds three categories:

| Category | Points |
| --- | --- |
| Data flow | 50 |
| Best practices | 30 |
| Cost | 20 |

Each category's points are split among its goals by weight. A category without goals gives all its points. Each component of a type the level does not need takes points from the cost category. Hints never lower the score.

| Grade | S | A | B | C | D |
| --- | --- | --- | --- | --- | --- |
| Minimum score | 95 | 85 | 70 | 55 | below 55 |

A level opens when the one before it is passed, with any grade. Ranks and unlocked levels are worked out from the best scores, never stored, so an edited save cannot unlock more than its scores allow.

## Changing or adding a level

A level is data, so the engine and the interface do not change.

1. **Write the level** in its chapter file. Give every text in both languages with `t('…', '…')`. The Spanish names settings and boxes as the Spanish screen does; add new box names to `labels.ts`. Goals, feedback and hints are plain and literal. Dialogue can sound like the character.
2. **Write the goals.** Each one has a check (`StoryCheck`), feedback for when it is not met, and three hints: where to look, what kind of thing to look for, and the exact action.
   - The feedback has to be true in every state where the goal fails, including when a component is missing.
   - The third hint has to be enough to meet the goal, using the exact names on the screen.
   - Accept other valid designs, not only the reference.
3. **Give three designs:** `start` (what the player sees first), `reference` (must score 100) and `failedFixture` (must fail on one named mandatory goal).
4. **Add a story-only setting** if the catalogue cannot express the idea: a property with `scope: 'story'`, listed in the level's `shownSettings`. Free Mode never shows these settings.
5. **Update `LEVELS.md`,** and add a note there when the level simplifies something.
6. **Test it.** `levels.test.ts` checks every level's designs, text and components. Add a case that plays the level by following its third hints, and cases for the ways around its goals.

Adding levels after 35 also means changing `FINAL_LEVEL` in `progress.ts` and `STORY_LEVEL_COUNT` in `count.ts`. A level's `id` is stored in saved games, so never rename one.

## What the browser keeps

| Key | Content |
| --- | --- |
| `as.story.save` | Player name, best scores, and the design of each level |
| `as.lang` | Language |
| `as.sound` | Sound on or off |
| `as.motion` | Reduced motion |

A game can be exported to a JSON file and loaded in another browser. A loaded file is checked first, and a damaged one leaves the current game as it is.
