---
name: extend-catalog
description: Use when adding or changing an Azure/Databricks component, a validation rule, a cost model, a price, or a guided scenario in Architecture Studio.
---

# Extending the catalogue

Everything here is data plus pure engine functions. Read the matching doc first, because it is the source of truth:

- Component: `docs/adding-components.md` (definition in `src/data/components/<category>.ts`, icon map in `src/components/ui/index.tsx`, capabilities in `src/types/architecture.ts` + `src/data/capabilities.ts`, cost model in `src/engine/cost-calculator.ts`, prices in `src/data/pricing/illustrative-prices.ts`).
- Scenario: `docs/adding-scenarios.md` (data in `src/data/scenarios/`, register it in `index.ts`, use `retail.ts` as a template).
- Rules: `src/engine/rules/*.ts`. Return `Finding`s with what / why / fix / suggested components. Reason on capabilities, not component `type`.
- Architecture and pricing background: `docs/architecture.md`, `docs/pricing.md`.

## Constraints

- In scope: Azure-native services, Azure Databricks features, source systems, and Terraform as the IaC tool. No other clouds and no third-party CI.
- A component `type` is stored in saved architectures, so never rename it.
- Prices are illustrative list prices. Keep the disclaimer wording intact.
- User-facing text follows the `site-copy` skill.
- Run `npm test` afterwards. The catalogue-integrity tests check pricing models, property defaults and scenario candidates.
