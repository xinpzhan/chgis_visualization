import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin, type ResolvedConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function listFilesSorted(dir: string, rootDir = dir): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesSorted(fullPath, rootDir));
    } else if (entry.isFile()) {
      results.push(path.relative(rootDir, fullPath).split(path.sep).join('/'));
    }
  }
  return results.sort();
}

function computeContentHash(files: Array<{ rel: string; data: Buffer | string }>): string {
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file.rel);
    hash.update('\0');
    hash.update(file.data);
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 12);
}

function chgisPerfPlugin(): Plugin {
  let resolvedConfig: ResolvedConfig;

  return {
    name: 'chgis-perf-plugin',
    configResolved(config) {
      resolvedConfig = config;
    },
    transformIndexHtml() {
      return [
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            href: `${resolvedConfig.base}data/bootstrap_1911.json`,
            as: 'fetch',
            crossorigin: '',
            fetchpriority: 'high',
          },
          injectTo: 'head',
        },
      ];
    },
    closeBundle() {
      if (resolvedConfig.command !== 'build') return;

      const outDir = path.resolve(resolvedConfig.root, resolvedConfig.build.outDir);
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      // Shell version derived from built JS/CSS assets
      const assetsDir = path.join(outDir, 'assets');
      const assetFiles = listFilesSorted(assetsDir).map((rel) => ({
        rel: `assets/${rel}`,
        data: fs.readFileSync(path.join(assetsDir, rel)),
      }));
      const shellVersion = computeContentHash(assetFiles);

      // Data version derived from JSON data bytes plus offline tile listing/sizes
      const dataDir = path.join(outDir, 'data');
      const dataInputs: Array<{ rel: string; data: Buffer | string }> = listFilesSorted(dataDir)
        .filter((rel) => rel.endsWith('.json'))
        .map((rel) => ({
          rel: `data/${rel}`,
          data: fs.readFileSync(path.join(dataDir, rel)),
        }));

      const tilesDir = path.join(outDir, 'tiles', 'relief');
      for (const rel of listFilesSorted(tilesDir)) {
        const stat = fs.statSync(path.join(tilesDir, rel));
        dataInputs.push({
          rel: `tiles/relief/${rel}`,
          data: String(stat.size),
        });
      }
      const dataVersion = computeContentHash(dataInputs);

      const swContent = fs
        .readFileSync(swPath, 'utf8')
        .replaceAll('__SW_SHELL_VERSION__', shellVersion)
        .replaceAll('__SW_DATA_VERSION__', dataVersion);

      fs.writeFileSync(swPath, swContent, 'utf8');
    },
  };
}

export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE_URL ?? (command === 'build' ? '/chgis_visualization/' : '/'),
  plugins: [react(), tailwindcss(), chgisPerfPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/maplibre-gl/')) return 'vendor-maplibre';
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
  },
}));
