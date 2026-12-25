import { defineConfig } from 'vitest/config';
// Relatieve paden: de build draait dan op elke (sub)map of statische host. `css` laat de stijltest de echte css lezen.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200 }, test: { css: true, testTimeout: 20000 } });
