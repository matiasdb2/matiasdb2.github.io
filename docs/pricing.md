# Pricing model

**All prices are illustrative.** They approximate public Azure and Azure Databricks list prices (pay-as-you-go, USD) as orders of magnitude for learning trade-offs. They are not quotes and are not updated automatically.

## Where things live

- `src/data/pricing/illustrative-prices.ts`: every unit price, with label, unit and group, plus the disclaimer text. This is the only place numbers live.
- `src/engine/cost-calculator.ts`: `COST_MODELS[pricingKey]` turns component properties into cost lines (quantity × unit price). Models never hardcode prices; they call `price(key)`.
- `Architecture.assumptions` (`CostAssumptions`): user-editable settings, all exposed in the Cost panel.
  - `nonProdFactor`: the size of a non-production environment relative to production.
  - `regionFactor`: a multiplier applied to all prices.
  - `hoursPerMonth`.
  - `priceOverrides`: per-key overrides of any unit price.

## Formulas

- **Classic compute:** `(workers × avg utilisation + driver) × hours × (DBU/h × DBU price + VM price)`. Photon multiplies DBUs; spot workers discount the VM part.
- **Serverless:** DBUs × serverless rate. Standard mode applies `serverless.standardModeFactor`.
- **ADLS:** capacity split across tiers when lifecycle tiering is on, times the redundancy multiplier, plus operations.
- **Model tokens:** pay-per-token endpoints and Azure OpenAI cost input and output tokens per million. A pay-per-token endpoint with no token volume is marked incomplete rather than shown as free.
- **Databricks Apps:** DBUs per running hour by size (Medium 0.5, Large 1, XLarge 3) × hours × days × `dbu.apps`. Apps are billed while running, with or without users. `dbu.apps` uses the all-purpose serverless rate Databricks shows for Apps (an AWS US East example, December 2026); no Azure rate was published on that page.
- **AI Functions:** inference is added to the compute that calls the functions (SQL warehouse, serverless compute or pipeline): thousands of rows or pages × `aiFunctions.light | extract | parse`. The rates are midpoints of the per-1,000 estimates on the Databricks AI Functions pricing page (US East, December 2026); real cost varies with text length and document complexity. `ai_query` tokens are billed on the model endpoint it calls.
- **Not estimated:** Unity Gateway usage tracking and inference tables are billed per KB of logged payload, and no rate is published. The estimate leaves them out and marks the component incomplete. AI/BI dashboards have no separate charge; Genie is free for users until 31 January 2027.
- **Environments:** an environment-scoped component costs `prod × (1 + nonProdFactor × nonProdEnvCount)`. Shared services such as Entra ID and Azure DevOps users are counted once.

## Updating prices

Edit the values in `illustrative-prices.ts` and keep the units consistent. Then run `npm test`; the cost-calculator tests pin the formulas, not the prices, except for one worked example you may need to update.
