/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync, existsSync, copyFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * GitHub Pages hosting helpers.
 *
 * - The custom domain lives in the repository-root CNAME file (kept where it has always been).
 *   It is emitted into the build output so the Pages artifact always carries it.
 * - 404.html is a copy of index.html so that deep links such as /studio or /scenarios
 *   are served by the single-page app instead of GitHub's default 404 page.
 */
function githubPages(): Plugin {
  let outDir = 'dist';
  return {
    name: 'github-pages-static-files',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const cname = resolve(root, 'CNAME');
      if (existsSync(cname)) copyFileSync(cname, resolve(outDir, 'CNAME'));
      const index = resolve(outDir, 'index.html');
      if (existsSync(index)) writeFileSync(resolve(outDir, '404.html'), readFileSync(index, 'utf8'));
    },
  };
}

export default defineConfig({
  // Served from the root of a custom domain (matiasbertuzzi.com.ar), so the base path is "/".
  base: '/',
  plugins: [react(), tailwindcss(), githubPages()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
