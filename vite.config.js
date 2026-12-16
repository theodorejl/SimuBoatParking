import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// Pages : simulateur de manœuvres de port (index.html, avec l'accueil), réglage de voiles (voile.html), bateaux spéciaux
// (speciaux.html : catamaran solaire), kiteboat SP80 (kiteboat.html), trimaran volant Ultim (ultim.html),
// IMOCA à foils Initiatives-Cœur (imoca.html).
export default defineConfig({
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), voile: resolve(__dirname, 'voile.html'), speciaux: resolve(__dirname, 'speciaux.html'), kiteboat: resolve(__dirname, 'kiteboat.html'), ultim: resolve(__dirname, 'ultim.html'), imoca: resolve(__dirname, 'imoca.html') } } },
});
