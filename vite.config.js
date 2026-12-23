import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`         -> dist/         normal multi-file build for GitHub Pages or any static host
// `npm run build:single`  -> dist-single/  everything inlined in one index.html
export default defineConfig({
  base: './',
  plugins: process.env.SINGLE ? [viteSingleFile()] : [],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
