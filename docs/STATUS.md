# Architecture Studio: implementation status

Last updated 2026-12-21. Deployed from `main` to GitHub Pages by `.github/workflows/deploy.yml`.

## Site

- **Pages:** landing (live evaluation of the reference design), scenario library and briefs, Studio, About (the portfolio content), and 404. The snake easter egg is still in the footer.
- **Routing:** a custom history router. `404.html` is a copy of `index.html`, so deep links work on Pages. `CNAME` is copied into the build.
- **Theme:** light and dark themes.

## Studio

- **Component library:** 58 components in 11 categories. Search, drag onto the canvas, or add with "+".
- **Canvas:** React Flow with typed edges (data, orchestration, deploy, security and governance), coloured zones and text labels, Align, Find (selects and centres a component), a collapsible legend, and a minimap.
- **Side panel** (collapsible) with five tabs:
  - **Brief:** in guided mode, the next decision with two hint levels. Once the brief is met, it lists what an enterprise version would add, limited to what the design leaves out. In free mode, a workload profile editor (residency, egress, criticality, RTO/RPO and more).
  - **Inspect:** Configure and Learn tabs for components; reverse and delete for edges.
  - **Validation:** a requirements checklist, plus findings that explain what is wrong, why, how to fix it, and the evidence.
  - **Cost:** illustrative estimates with Recharts, editable assumptions and price overrides.
  - **Score:** caps, dimensions, coverage and confidence.
- **Toolbar:** undo and redo (also Ctrl/Cmd+Z), save, open, and import with a preview dialog. Exports: JSON, PNG, Mermaid, a Markdown summary and a bill of materials (CSV).
- **Saving and layout:** an autosaved draft. Below 1024px the side panels are replaced by a bottom sheet.

## Engine

- **AI and apps:** Databricks Apps, AI/BI dashboards and Genie, Unity Gateway, AI Functions (on the compute that calls them), Model Serving, Vector Search and Azure OpenAI. Unity Catalog volumes, managed and external tables, ABAC policies, and Bicep alongside Terraform.

- **Validation:** 21 validation rules covering sources, foundation, security, residency, operations, resilience, the AI and app platform, and cost. Requirement checks are declarative.
- **Findings:** five severities: error, warning, recommendation, "decision needed" (`unknown`, kept out of the score) and passed.
- **Import:** saved designs use schema version 2, with migrations from version 1. Unknown component types are kept as placeholders.
- **Cost:** illustrative list prices, including token pricing for pay-per-token model serving. Estimates are marked incomplete when an essential usage input is missing.

## Scenarios

There are 15 guided scenarios, five per level:

| Level | Scope |
| --- | --- |
| Easy | ELT only: one source, Delta in Unity Catalog, a SQL warehouse and Power BI. No networking. |
| Medium | Several sources, two environments, data quality and alerting, some streaming or on-premises ingestion. |
| Hard | Private networking, approved deployments with infrastructure as code, audit and lineage, fine-grained access. Covers residency, cross-region recovery and a RAG assistant. |

## AI

`src/engine/assistant` defines an assistant interface that reports itself unavailable. All feedback comes from the deterministic rules engine.

## Tests

- **Unit:** 171 Vitest tests, including catalogue integrity and a reference design for each of the 12 scenarios added with the levels.
- **End-to-end:** 10 Playwright runs (desktop and mobile). They cover the guided journey, the reference sample and deep links, canvas selection and Find, import, the legend with the side panel open, and the scenario levels.

## Known gaps

- Retail, Manufacturing and Financial have no reference design in the tests yet.
- The main bundle and the Studio chunk are each about 730 kB (about 220 kB gzip). The Studio is already lazy-loaded.
- Planned next: cost ranges with sources; scoring that excludes non-applicable checks.

## Ideas for later

- Implement `ArchitectureAssistant` against a real model behind a server-side proxy.
- Split Recharts and React Flow into smaller chunks.
