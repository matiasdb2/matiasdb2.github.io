# Architecture Studio: implementation status

Last updated 2026-12-21. Deployed from `main` to GitHub Pages by `.github/workflows/deploy.yml`.

## Site

- **Pages:** landing (live evaluation of the reference design, with its estimated monthly cost highlighted), scenario library with collapsible levels, scenario briefs, Studio, About (the portfolio content, with experience, certifications and technologies as tabs), and 404. The snake easter egg is still in the footer.
- **Routing:** a custom history router. `404.html` is a copy of `index.html`, so deep links work on Pages. `CNAME` is copied into the build.
- **Theme:** light and dark themes.

## Studio

- **Component library:** 58 components in 11 categories. Search, drag onto the canvas, or add with "+".
- **Canvas:** React Flow with typed edges (data, orchestration, deploy, security and governance), coloured zones and text labels, Align, Find (selects and centres a component), a collapsible legend, and a minimap. A status card at the top right of the canvas, above the canvas tools, shows errors and warnings, the monthly cost against the budget, and the score; each opens its tab.
- **Side panel** (collapsible) with five tabs:
  - **Brief:** in guided mode, the next decision with two hint levels. Once the brief is met, it lists what an enterprise version would add, limited to what the design leaves out. In free mode, five workload presets (Learning, Standard production, Sensitive data, Regulated hybrid, Mission-critical) fill an editable profile. An Assumptions summary lists what is stated and what is not; the full editor (residency, egress, criticality, RTO/RPO and more) sits under Edit assumptions.
  - **Inspect:** Configure and Learn tabs for components; reverse and delete for edges.
  - **AZ-104 notes** (off by default, in the Learn tab and the Validation tab): link components and findings to skills in the Microsoft Learn AZ-104 study guide. They cover only the part of AZ-104 that appears on a data architecture canvas and make no exam claims.
  - **Validation:** a requirements checklist, plus findings that explain what is wrong, why, how to fix it, and the evidence. Follow-on findings show their root cause. A "Not required for this workload" list explains controls the workload does not call for (Key Vault, Private Link, ExpressRoute, a second region, Azure Firewall).
  - **Cost:** illustrative estimates with a low–high range, a split by who bills (Azure, Databricks, AI), what each spend control does and does not do, often-missed costs, price sources per family, and editable assumptions and price overrides (marked as yours).
  - **Score:** caps, dimensions, coverage and confidence.
- **Tour:** an eight-step guided tour opens on the first visit (remembered in localStorage) and can be replayed from the Tour button. It works on desktop and on the mobile layout.
- **Toolbar:** undo and redo (also Ctrl/Cmd+Z), save, open, and import with a preview dialog. Exports: JSON, PNG, Mermaid, a Markdown summary and a bill of materials (CSV).
- **Saving and layout:** an autosaved draft. Below 1024px the side panels are replaced by a bottom sheet.

## Engine

- **AI and apps:** Databricks Apps, AI/BI dashboards and Genie, Unity Gateway, AI Functions (on the compute that calls them), Model Serving, Vector Search and Azure OpenAI. Unity Catalog volumes, managed and external tables, ABAC policies, and Bicep alongside Terraform.

- **Validation:** 21 validation rules covering sources, foundation, security, residency, operations, resilience, the AI and app platform, and cost. Requirement checks are declarative.
- **Findings:** five severities: error, warning, recommendation, "decision needed" (`unknown`, kept out of the score) and passed.
- **Import:** saved designs use schema version 2, with migrations from version 1. Unknown component types are kept as placeholders.
- **Cost:** illustrative list prices, including token pricing for pay-per-token model serving. Each estimate has a range: autoscaling and multi-cluster sizing run from minimum to maximum, and estimated usage volumes from half to double. Estimates are marked incomplete when an essential usage input is missing or usage-billed lines come to zero. Prices link to their public source; those checked carry a date.
- **Scoring:** checks are averaged per rule and then per dimension. Satisfied dependencies earn no credit and follow-on findings count once, so adding components does not raise the score by itself. With a budget, budget fit is scored once.

## Scenarios

There are 15 guided scenarios, five per level:

| Level | Scope |
| --- | --- |
| Easy | ELT only: one source, Delta in Unity Catalog, a SQL warehouse and Power BI. No networking. |
| Medium | Several sources, two environments, data quality and alerting, some streaming or on-premises ingestion. |
| Hard | Private networking, approved deployments with infrastructure as code, audit and lineage, fine-grained access. Covers residency, cross-region recovery and a RAG assistant. In Meridian Bank, residency applies to one business unit: three different Private Banking designs pass, and the brief has a table of what may leave the datacentre. |

## AI

`src/engine/assistant` defines an assistant interface that reports itself unavailable. All feedback comes from the deterministic rules engine.

## Tests

- **Unit:** 199 Vitest tests, including catalogue integrity and a reference design for each of the 12 scenarios added with the levels and for Meridian Bank (three Private Banking approaches).
- **End-to-end:** 14 Playwright runs (desktop and mobile). They cover the guided journey, the reference sample and deep links, the About tabs, canvas selection and Find, import, the legend with the side panel open, the collapsible scenario levels, the Studio tour, the Meridian data-boundary table, and the workload presets with the AZ-104 notes. Tests start with the tour marked as seen (`playwright.config.ts`); `e2e/tour.spec.ts` starts without it.

## Known gaps

- Retail and Manufacturing have no reference design in the tests yet.
- The main bundle and the Studio chunk are each about 730 kB (about 220 kB gzip). The Studio is already lazy-loaded.

## Ideas for later

- Implement `ArchitectureAssistant` against a real model behind a server-side proxy.
- Split Recharts and React Flow into smaller chunks.
