# Architecture Studio

An interactive simulator for designing **Azure + Azure Databricks** data platforms. You pick a business scenario, drag services onto a canvas, connect and configure them, and the studio tells you what is wrong, why it matters, what it costs (illustratively) and how good the design is.

It has two modes:

- **Free Mode:** the Studio, with guided scenarios or a blank canvas.
- **Story Mode:** 35 short levels that teach data architecture one idea at a time, from storing a file to private networking.

The whole site is in English and Spanish. The switch is in the top bar.

Live at **[matiasbertuzzi.com.ar](https://matiasbertuzzi.com.ar)**. The author's portfolio lives at `/about`.

- **Scope:** Azure-native services and Azure Databricks only. Azure DevOps is the only CI/CD tool modelled, and Terraform is modelled for Azure infrastructure only.
- **Pricing:** every figure is an *illustrative* estimate built from editable unit prices. It is not a quote.
- **AI:** there is no AI yet. An interface boundary exists for a future assistant (see `src/engine/assistant`).

## Run locally

Requires Node 22+.

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (Vitest)
npm run test:e2e     # end-to-end journey (Playwright; first run: npx playwright install chromium)
npm run build        # typecheck + production build into dist/
npm run preview      # serve dist/ on :4173
```

## Documentation

| Topic | File |
| --- | --- |
| App architecture, engine and data flow | [docs/architecture.md](docs/architecture.md) |
| Adding a component | [docs/adding-components.md](docs/adding-components.md) |
| Adding a scenario | [docs/adding-scenarios.md](docs/adding-scenarios.md) |
| Story Mode: how it works and how to add a level | [docs/story-mode.md](docs/story-mode.md) |
| Pricing model and assumptions | [docs/pricing.md](docs/pricing.md) |
| Deployment | [docs/deployment.md](docs/deployment.md) |
| Implementation status | [docs/STATUS.md](docs/STATUS.md) |
| Every Story Mode level, with its known simplifications | [LEVELS.md](LEVELS.md) |
| Fonts, icons and art | [CREDITS.md](CREDITS.md) |
