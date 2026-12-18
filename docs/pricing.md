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
- **Environments:** an environment-scoped component costs `prod × (1 + nonProdFactor × nonProdEnvCount)`. Shared services such as Entra ID and Azure DevOps users are counted once.

## Updating prices

Edit the values in `illustrative-prices.ts` and keep the units consistent. Then run `npm test`; the cost-calculator tests pin the formulas, not the prices, except for one worked example you may need to update.
