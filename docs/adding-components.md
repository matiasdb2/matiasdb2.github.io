# Adding a component

Components are pure data in `src/data/components/<category>.ts`. In scope are Azure-native services and Azure Databricks features only.

1. **Add a `ComponentDefinition`** to the right category file. Copy `adls` in `storage.ts` as a template. The key fields:
   - `type`: a unique kebab-case id. It is stored in saved architectures, so never rename it.
   - `vendor`: `'azure'` or `'databricks'`. `category` and optional `secondaryCategories` decide where it appears in the library.
   - `icon`: a [lucide](https://lucide.dev) icon name. Add it to the map in `src/components/ui/index.tsx` if it isn't there yet.
   - `capabilities`: what the component provides, e.g. `'lake-storage'`. A capability can be granted conditionally with `{ capability, when: { prop, eq | gte | lte | in } }`. Add new capabilities to `Capability` in `src/types/architecture.ts` and to `CAPABILITY_LABELS` in `src/data/capabilities.ts`.
   - `properties`: the configurable fields (`number`, `select`, `boolean`) with defaults. `affects: ['cost' | 'validation']` shows effect markers in the inspector. A property with `scope: 'story'` belongs to Story Mode: Free Mode never shows it, and no Free Mode rule may read it.
   - `dependencies`: required capabilities, e.g. `{ capability: 'databricks-workspace', severity: 'error', reason: '...' }`.
   - `graph`: whether the component `acceptsData` or `emitsData`, or acts as a `control` / `secrets` / `identity` / ... provider. Edge classification uses this.
   - `environmentScoped`: true if every non-production environment runs another copy, which multiplies its cost.
   - `pricingKey`, plus `learn`, `useCases`, `limitations`, `bestPractices` and `alternatives` for the Learn tab.
2. **Add a cost model** under `pricingKey` in `COST_MODELS` (`src/engine/cost-calculator.ts`). It is a function of `(props, price, assumptions)` that returns cost lines. Put the unit prices in `src/data/pricing/illustrative-prices.ts`, not in the model. Wrap lines driven by an estimated volume in `usage(...)` and lines bounded by a minimum and maximum in `between(...)` so the estimate shows a range; mark infrastructure billed by Azure under a Databricks component with `billedBy(..., 'azure')` (see `docs/pricing.md`).
3. **Add rules** if the component brings new risks. Rules live in `src/engine/rules/*.ts` and return `Finding`s with what / why / fix / suggested components. Reason on capabilities, not on `type`, whenever possible.
4. Run `npm test`. The catalogue-integrity tests check pricing models, property defaults and scenario candidates.

## Spanish

Write the text in English, in the data. Then add its Spanish to `src/i18n/site-es.ts`, with the English text as the key. In code, wrap text in `tr('…')`, or in tx`…` when it has values. Technical terms (pipeline, lakehouse, warehouse) and product names stay in English. `src/i18n/site.test.ts` fails when a text has no Spanish.
