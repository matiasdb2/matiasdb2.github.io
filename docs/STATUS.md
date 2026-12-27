# Architecture Studio: implementation status

Last updated 2026-12-26. Deployed from `main` to GitHub Pages by `.github/workflows/deploy.yml`.

## Site

- **Pages:** landing (live evaluation of the reference design, with its estimated monthly cost highlighted), scenario library with collapsible levels, scenario briefs, Studio, Story Mode, About (the portfolio content, with experience, certifications and technologies as tabs), and 404. The snake easter egg is still in the footer.
- **Routing:** a custom history router. `404.html` is a copy of `index.html`, so deep links work on Pages. `CNAME` is copied into the build.
- **Theme:** System, Light and Dark. Light is "Arctic Blueprint", dark is "Midnight Observatory"; both come from the tokens in `src/styles/index.css`, mirrored in `PALETTE` in `src/theme.ts`. The choice is saved and applied before first paint; in System mode the page follows the system setting and reacts to changes to it. A theme change never remounts the diagram. Three tokens differ from the design palette, for contrast: light `muted` is #5c6f86 (4.6:1 on raised surfaces), light `secondary` is #007a7e (the palette's #007f83 gives 4.48:1 on the page), and `line-strong` uses the palette's interactive border (#687e99 / #7189a9) because the strong border fell below 3:1 on the page (light) and on raised surfaces (dark). They are noted in `src/styles/index.css`.

## Studio

- **Component library:** 58 components in 11 categories. Search matches names, former names, aliases and everyday tasks ("store files", "streaming", "dashboards"), with a no-match state that clears the search. Each row shows what the service does; "Learn more" explains it without adding it. Drag onto the canvas, or add with "+": a component added with "+" goes to the first free grid slot (never on top of another) and the addition is announced.
- **Starting point:** an empty canvas offers one line on what the Studio is for and three actions: the guided lesson, an example design, or a blank canvas. When this browser holds a saved design, "Resume" comes first. Dismissible, remembered for the session, and never shown over an opened design.
- **Guided lesson:** "Build your first batch data pipeline", eight steps from a daily sales file to a report. Each step has one objective, one action, a reason and a hint on request; completion is checked against the design itself, so undo or deleting a component reopens the step. Explanatory steps say they are not checked. The lesson opens its own example (the learner's design stays in undo history) and ends with a summary and a question that opens free exploration. Content lives in `src/data/lessons`, the checks in `src/engine/lesson.ts`.
- **Canvas:** React Flow with typed edges (data, orchestration, deploy, security and governance), coloured zones and text labels, Align, Find (selects and centres a component), a collapsible legend, and a minimap. Components can be connected without dragging: select one, use "Connect to…", then select the destination (Esc cancels). Data links are solid and every other kind is dashed; nothing animates continuously. Selecting a connection marks its two ends "from" and "to". Components always sit above connections, so a connection never blocks a click on a component it crosses. The dot grid fades out below half zoom. A status card at the top right of the canvas, above the canvas tools, shows errors and warnings, the monthly cost against the budget, and the score; each opens its tab. While a lesson runs, a compact step strip sits at the top left.
- **Side panel** (collapsible) with five tabs, plus a Lesson tab while a lesson is running:
  - **Brief:** in guided mode, the next decision with two hint levels. Once the brief is met, it lists what an enterprise version would add, limited to what the design leaves out. In free mode, five workload presets (Learning, Standard production, Sensitive data, Regulated hybrid, Mission-critical) fill an editable profile. An Assumptions summary lists what is stated and what is not; the full editor (residency, egress, criticality, RTO/RPO and more) sits under Edit assumptions.
  - **Inspect:** with nothing selected, an outline lists every component and connection as a button (the keyboard and screen-reader route into the canvas). A component lists its connections; a connection explains what moves, what keeps the data and what the diagram does not say (schedule, format, credentials), with buttons to select either end, reverse or delete. Configure and Learn tabs for components. Learn answers "What is it?", "Why is it here?" and "What happens next?" (from the component's connections) first, then offers inputs and outputs, trade-offs, alternatives, common mistakes, cost and security impact, limitations and best practices as expandable sections, plus short definitions of batch, streaming, ingestion, orchestration, compute, storage and serving.
  - **AZ-104 notes** (off by default, in the Learn tab and the Validation tab): link components and findings to skills in the Microsoft Learn AZ-104 study guide. They cover only the part of AZ-104 that appears on a data architecture canvas and make no exam claims.
  - **Validation:** a requirements checklist, plus findings that explain what is wrong, why, how to fix it, and the evidence. Follow-on findings show their root cause. A "Not required for this workload" list explains controls the workload does not call for (Key Vault, Private Link, ExpressRoute, a second region, Azure Firewall).
  - **Cost:** illustrative estimates with a low–high range, a split by who bills (Azure, Databricks, AI), what each spend control does and does not do, often-missed costs, price sources per family, and editable assumptions and price overrides (marked as yours).
  - **Score:** caps, dimensions, coverage and confidence.
- **Tour:** an eight-step guided tour opens on the first visit (remembered in localStorage) and can be replayed from the Tour button. It works on desktop and on the mobile layout.
- **Toolbar:** undo and redo (also Ctrl/Cmd+Z), a real save state ("Unsaved changes" or the time of the last save to this browser), save, open, and import with a preview dialog. Exports: JSON, PNG, Mermaid, a Markdown summary and a bill of materials (CSV). The theme control sits next to the side-panel toggle.
- **Saving and layout:** an autosaved draft. Below 1024px the side panels are replaced by a bottom sheet. Between 1024px and 1280px the side panel starts collapsed, so the canvas keeps enough room.

## Story Mode

- **Content:** 35 levels in seven chapters, in English and Rioplatense Spanish, with six characters and an ending. See [story-mode.md](story-mode.md).
- **Level screen:** dialogue, goals, three hints per goal, the level's own components, and a result with points by category. Below 1024px the panels open as sheets.
- **Saving:** progress and each level's design stay in the browser, and can be exported and loaded as a file.
- **Language:** the whole site in English and Rioplatense Spanish, with a switch in the top bar. Technical terms and product names stay in English.
- **Settings:** theme, sound and motion.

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

- **Unit:** 713 Vitest tests. They cover the Story Mode levels (the reference design of each one scores 100, and levels 6 to 35 are also played by following their last hints), catalogue integrity, and a reference design for each of the 12 scenarios added with the levels and for Meridian Bank (three Private Banking approaches). `src/engine/lesson.test.ts` covers the lesson checks (selection, path, deletion, the explanatory step), `src/theme.test.ts` covers theme-mode resolution, and `src/engine/connection-explainer.test.ts` covers connection explanations and free-slot placement.
- **End-to-end:** 46 Playwright runs (desktop and mobile). They cover the guided journey, the reference sample and deep links, the About tabs, canvas selection and Find, import, the legend with the side panel open, the collapsible scenario levels, the Studio tour, the Meridian data-boundary table, and the workload presets with the AZ-104 notes. Tests start with the tour marked as seen (`playwright.config.ts`); `e2e/tour.spec.ts` starts without it. `e2e/lesson.spec.ts` walks the whole lesson and the starting point; `e2e/theme.spec.ts` covers the saved choice, System mode following `prefers-color-scheme`, and the diagram surviving a theme change. `e2e/story.spec.ts` wins at least one level in every chapter, and `e2e/accessibility.spec.ts` wins level 1 with only the keyboard. `e2e/outline.spec.ts` covers the outline, the connection explanation and its endpoints, the add announcement and non-overlapping placement, and Resume.

## Known gaps

- Retail and Manufacturing have no reference design in the tests yet.
- On a phone, the starting point covers part of the Zone and Text buttons on an empty canvas until it is dismissed.
- Library rows show the short product name (for example "Data Factory"); the full name is in "Learn more" and the accessible label.
- Contrast was checked from token values against every surface they sit on, and visually in screenshots at 1440, 1280, 1024, 768 and 390 px wide in both themes. An axe-core audit on 2026-12-26 found no issues on the pages, the Studio and a Story Mode level; it is not part of the test suite.
- No screen-reader session has been run. The outline and the lesson are driven with clicks in the tests.
- The app's own code on the homepage is about 585 kB (168 kB compressed), because the homepage evaluates the reference design and needs the whole catalogue.
- Changing the language reloads the page. The design and the progress are kept; the undo history is not.

## Ideas for later

- Implement `ArchitectureAssistant` against a real model behind a server-side proxy.
