import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// Deux pages : le simulateur de manœuvres de port (index.html, avec l'accueil) et le mode réglage de voiles (voile.html).
export default defineConfig({
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), voile: resolve(__dirname, 'voile.html'), speciaux: resolve(__dirname, 'speciaux.html'), kiteboat: resolve(__dirname, 'kiteboat.html') } } },
});
