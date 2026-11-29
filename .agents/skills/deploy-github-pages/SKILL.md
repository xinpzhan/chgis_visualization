---
name: deploy-github-pages
description: >-
  Verify, push, and monitor GitHub Pages CI/CD deployments for the chgis_visualization
  repository. Use when the user asks to deploy, publish, release code changes to GitHub Pages,
  update the live site, or troubleshoot a failed GitHub Pages build or 404 asset issue.
---

# Deploy CHGIS Visualization to GitHub Pages

Every push to `main` triggers `.github/workflows/deploy.yml`, which builds `dist/` with Vite
(`base: '/chgis_visualization/'`) and deploys it to `https://xinpzhan.github.io/chgis_visualization/`.

## Release & Verification Procedure

1. **Check for subpath regressions**
   Verify no source file hardcodes root-relative `/data/` URLs:
   ```bash
   grep -rn -E "['\`]/data/" src/
   ```
   Every match must be replaced with `${import.meta.env.BASE_URL}data/...`.

2. **Run local production build**
   ```bash
   npm run build
   ```
   Confirm:
   - Zero TypeScript (`tsc -b`) and Vite build errors.
   - `dist/index.html` references `/chgis_visualization/assets/...`.

3. **Commit and push to `main`**
   Inspect `git status` and `git diff` to verify no unintended or ignored files are staged,
   then commit and push to `origin main`.

4. **Monitor the GitHub Actions workflow**
   Query the latest `Deploy to GitHub Pages` run via the GitHub API using the macOS keychain
   token from `git credential fill` (never print or log the token):
   - Endpoint: `GET https://api.github.com/repos/xinpzhan/chgis_visualization/actions/runs?per_page=3`
   - Wait until `status == "completed"` and confirm `conclusion == "success"`.

5. **Smoke-test the live GitHub Pages site**
   Confirm both the app shell and preprocessed CHGIS data return HTTP 200:
   ```bash
   curl -sI https://xinpzhan.github.io/chgis_visualization/ | head -n 5
   curl -sI https://xinpzhan.github.io/chgis_visualization/data/coverage_report.json | head -n 5
   ```

## Troubleshooting
- **Map renders blank or data requests 404**: Check that `vite.config.ts` uses
  `base: '/chgis_visualization/'` for builds and all data fetches use `import.meta.env.BASE_URL`.
- **Push did not trigger a deploy**: Confirm GitHub Pages is configured with
  `build_type: "workflow"` (`Settings -> Pages -> Source: GitHub Actions`) and
  `.github/workflows/deploy.yml` exists on `main`.
