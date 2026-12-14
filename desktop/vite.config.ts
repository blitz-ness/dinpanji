import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));

// The page reuses the phone app's sync and computer-time code from ../src,
// which finds tinybase and the crypto libraries in the repo's own node_modules.
export default defineConfig({
  clearScreen: false,
  resolve: { alias: { '@': `${root}src` } },
  server: { port: 1420, strictPort: true, fs: { allow: [root] } },
  build: { target: ['es2022', 'chrome110', 'safari16'], outDir: 'dist', emptyOutDir: true },
});
