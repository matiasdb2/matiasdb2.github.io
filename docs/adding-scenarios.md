# Adding a scenario

Scenarios are data files in `src/data/scenarios/`. Register new ones in `src/data/scenarios/index.ts`. Use `retail.ts` as a template.

## Brief

`title`, `industry`, `difficulty`, `context`, `existingInfrastructure`, `objectives`, `functionalRequirements`, `nonFunctionalRequirements`, `constraints`, `budget.monthlyUSD`, `workloads`, `dataVolumes`, `securityGovernance` and `successCriteria` are displayed as written. Keep numbers realistic and label the budget as illustrative.

`profile` (`WorkloadProfile`) feeds the validation rules: streaming, latency, sensitive data, private networking, users, and so on.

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

Run `npm test` afterwards. It checks that ids are unique and that candidates exist.
