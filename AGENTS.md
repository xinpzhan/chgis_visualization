# CHGIS Visualization — Project & CI/CD Guardrails

This repository deploys automatically to GitHub Pages (`https://xinpzhan.github.io/chgis_visualization/`) via `.github/workflows/deploy.yml` on every push to `main`.

## GitHub Pages Subpath Rules
- **Never hardcode root-relative asset or data URLs** (such as `'/data/...'` or `'/assets/...'`). Always prefix static asset fetches and MapLibre GeoJSON source URLs with `import.meta.env.BASE_URL` (e.g., `` `${import.meta.env.BASE_URL}data/search_index.json` ``).
- **Keep `vite.config.ts` subpath configuration intact**: production builds (`command === 'build'`) must use `base: '/chgis_visualization/'`, while local dev (`command === 'serve'`) uses `'/'`.
- **Keep `src/vite-env.d.ts`** (`/// <reference types="vite/client" />`) so `import.meta.env.BASE_URL` passes strict TypeScript checks.
- **Keep `.github/workflows/deploy.yml`** configured for `push` to `main` and `workflow_dispatch` deploying `dist/`.

## Pre-Push Build & Cleanliness Gate
- Before committing or pushing code changes to `main`, run `npm run build` (`tsc -b && vite build`) and confirm zero TypeScript errors and that `dist/index.html` references `/chgis_visualization/assets/...`.
- Never commit ignored build/local artifacts (`dist/`, `node_modules/`, `.venv/`, `data/raw/`, `data/tgaz/`) or personal absolute filesystem paths.
- Do not run `scripts/prepare_data.py` targeting `public/data/` unless `--tgaz-dir` points to the complete TGAZ archive, or it will overwrite `public/data/towns_*.json` and drop TGAZ records.
