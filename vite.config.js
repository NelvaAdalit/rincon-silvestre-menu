import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 3000, open: false },
  build: {
    outDir: 'dist',
    sourcemap: false,
    // La CSP no permite fuentes "data:", así que nada se incrusta en el CSS.
    assetsInlineLimit: 0,
    rollupOptions: { input: { menu: 'index.html', admin: 'admin.html' } }
  }
});
