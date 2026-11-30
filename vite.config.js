import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the build works inside the Android WebView and from any folder.
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Android System WebView updates through Play; es2020 still runs on older devices.
    target: 'es2020',
    assetsInlineLimit: 0,
  },
  server: { host: true },
});
