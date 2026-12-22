import { defineConfig } from 'vite';
// Relatieve paden: de build draait dan op elke (sub)map of statische host.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200 } });
