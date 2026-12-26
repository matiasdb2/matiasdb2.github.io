---
name: site-copy
description: Use when writing or editing any user-facing text on the site or in the Studio (headings, descriptions, buttons, labels, tooltips, empty states, meta tags, scenario summaries). Keeps a plain, technically credible engineering voice.
---

# Site copy

The site should read as if a working Data Engineer / Solutions Architect wrote it about a real tool: technical documentation crossed with a clean engineering portfolio.

## Rules

- Use short, descriptive titles: "How it works", "Validation findings", "Supported services", "Experience". No slogans, no three-word taglines ("Design. Architect. Optimize."), no metaphors ("hold up", "never gets tired", "paper trail").
- Write full sentences. Avoid fragments, keep adjectives to a minimum and use em dashes sparingly (prefer a full stop or a comma).
- Use precise terminology: current Azure / Databricks product names, and "formerly X" where a name changed.
- Never claim a capability the code doesn't have. Before describing a feature, check it in `src/` (for example, vendors in `src/data/components/*.ts`, or the Learn tab fields in `Inspector.tsx`).
- Don't cut meaningful information just to shorten text, and don't repeat the same description in several places.
- Prices are always described as illustrative estimates.
- Landing sections use a plain `h2` with no number label (removed after design review to cut noise); How it works uses icons, not numbers. The About page shows Experience, Certifications and Technologies as tabs.

## Where copy lives

- `index.html`: `<title>`, meta description, og:description.
- `src/pages/LandingPage.tsx`, `AboutPage.tsx`, `ScenariosPage.tsx`.
- `src/components/navigation/SiteChrome.tsx`: nav and footer.
- Studio: `ArchitectureCanvas.tsx` (empty state, legend, canvas buttons), `studio/BriefPanel.tsx`, `studio/StudioToolbar.tsx`, `properties-panel/Inspector.tsx`, `validation-panel/ValidationPanel.tsx`, `budget-dashboard/BudgetDashboard.tsx`, `scorecard/Scorecard.tsx`.
- Data: `src/data/scenarios/*.ts` (summary/context), `src/data/components/*.ts` (descriptions, Learn text), `src/data/pricing/illustrative-prices.ts` (disclaimer).

## After changing copy

`grep` `e2e/journey.spec.ts` for the old strings. It asserts on the h1 text, link names ("Read the brief") and button names ("Start guided design", "Validate", "Undo"…). Update any assertion you break.
