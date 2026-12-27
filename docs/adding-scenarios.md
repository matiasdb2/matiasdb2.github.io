# Adding a scenario

Scenarios are data files in `src/data/scenarios/`. Register new ones in `src/data/scenarios/index.ts`. Use `retail.ts` as a template.

## Brief

`title`, `industry`, `difficulty`, `context`, `existingInfrastructure`, `objectives`, `functionalRequirements`, `nonFunctionalRequirements`, `constraints`, `budget.monthlyUSD`, `workloads`, `dataVolumes`, `securityGovernance` and `successCriteria` are displayed as written. Keep numbers realistic and label the budget as illustrative.

Optional `dataBoundary` rows state, per kind of data, whether it stays on-premises, may leave, or is not decided yet. The brief page shows them as a table. When residency applies to only some systems, say which in the brief: sources have a "Covered by the residency requirement" setting, on by default, and the residency rule skips sources where it is off.

`profile` (`WorkloadProfile`) feeds the validation rules: streaming, latency, sensitive data, private networking, users, and so on.

## Difficulty

`difficulty` is `Easy`, `Medium` or `Hard`. The library groups scenarios by level, and the aim is five per level.

- **Easy**: one or two sources, ingestion into Delta, a SQL warehouse and Power BI. No networking, streaming, sensitive data or second environment. Use the shared profile and `eltCore()` requirements in `easy.ts`, and set a budget the design meets only once the components are sized for the workload.
- **Medium**: several sources, separate environments, data quality, monitoring, and some streaming or on-premises ingestion. Private networking is not a requirement yet. Scenarios are in `medium.ts`.
- **Hard**: regulated or business-critical platforms with private networking, fine-grained access, auditability and recovery requirements. `platformControls()` in `hard.ts` adds the private network, controlled deployment, audit and environment requirements that every Hard scenario shares.

A missing control is not an error in a scenario that doesn't ask for it. Lower levels leave enterprise concerns out on purpose.

## Enterprise notes

Once every requirement is met, the Brief tab lists what an enterprise version of the design would add. The notes are in `src/data/scenarios/enterprise-notes.ts`. Each note has a `presentWhen` check, written in the same format as requirement checks, and is shown only while that check fails. A scenario can replace the shared list with its own `enterpriseNotes`.

## Requirements

Each requirement has an `id` (unique in the scenario), a `kind` (functional, non-functional, security or operational) and a `priority` (must, should or could). It also carries a declarative `check`:

| Check | Meaning |
| --- | --- |
| `{ type: 'capability', capability }` | Some component provides it. |
| `{ type: 'path', from, to }` | A directed data path connects the two capabilities. |
| `{ type: 'property', capability, condition }` | Some provider is configured so that `condition` holds, e.g. `{ prop: 'retentionYears', gte: 7 }`. |
| `{ type: 'every-property', capability, condition }` | All providers satisfy the condition. |
| `{ type: 'environments', min }` | At least `min` environments are declared. |
| `{ type: 'budget' }` | The estimated cost is within the budget. |
| `{ type: 'all' \| 'any', checks }` | Combines other checks. |

Guided mode uses `guidance`, `exploreCategories` (hint 1) and `candidates` (hint 2, with a note per component). Several candidates are welcome: the engine accepts any design that provides the capabilities.

Mandatory security requirements (`kind: 'security'`, `priority: 'must'`) cap the score at 55 while unmet.

Run `npm test` afterwards. It checks that ids are unique and that candidates exist. `src/engine/scenario-tiers.test.ts` holds a reference design per scenario. Add one for a new scenario: it must meet every requirement with no errors and stay within budget.

## Spanish

Write the text in English, in the data. Then add its Spanish to `src/i18n/site-es.ts`, with the English text as the key. In code, wrap text in `tr('…')`, or in tx`…` when it has values. Technical terms (pipeline, lakehouse, warehouse) and product names stay in English. `src/i18n/site.test.ts` fails when a text has no Spanish.
