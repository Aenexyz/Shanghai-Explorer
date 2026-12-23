import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build`         -> dist/         normal multi-file build for GitHub Pages or any static host
// `npm run build:single`  -> dist-single/  everything inlined in one index.html
const noApp = { name: 'no-app-files', transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/\s*<!-- app:start[\s\S]*?app:end -->/, '') } };
export default defineConfig({
  base: './',
  publicDir: process.env.SINGLE ? false : 'public', // home screen icon and web app manifest
  plugins: process.env.SINGLE ? [noApp, viteSingleFile()] : [],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
