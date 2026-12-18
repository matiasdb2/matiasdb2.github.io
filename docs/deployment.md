# Deployment (GitHub Pages)

The site is a static Vite build served by GitHub Pages at the custom domain in `CNAME` (`matiasbertuzzi.com.ar`).

- `vite.config.ts` contains a small plugin that copies `CNAME` into `dist/` and writes `dist/404.html` as a copy of `index.html`. As a result, deep links such as `/studio` or `/about` load the app on Pages, and the client router takes over.
- `.github/workflows/deploy.yml` runs the typecheck, unit tests, build, output check and Playwright e2e on every PR and push. On `main` it uploads `dist/` and deploys it with `actions/deploy-pages`.

## One-time switch (required before merging to `main`)

The old site was served straight from the repository root, which is the "Deploy from a branch" mode. The new site must be built first, so do this:

1. Go to **GitHub → repository Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. Check that the custom domain still shows `matiasbertuzzi.com.ar` and that **Enforce HTTPS** is on.
3. Merge to `main`. The workflow deploys, and you can follow it under the Actions tab and the `github-pages` environment.

If you merge without step 1, Pages keeps serving the raw repository root. The page that results is a source `index.html` with no built assets, so it renders blank.
