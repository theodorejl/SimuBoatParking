import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { lanControl } from './tools/lan-plugin.mjs';
// Pages : simulateur de manœuvres de port (index.html, avec l'accueil), réglage de voiles (voile.html), catamaran solaire
// SeaZen (seazen.html : course chronométrée et défi énergie), sommaire des bateaux spéciaux (speciaux.html), kiteboat SP80
// (kiteboat.html), trimaran volant Ultim (ultim.html), IMOCA à foils Initiatives-Cœur (imoca.html).
export default defineConfig({
  plugins: [lanControl()],   // relais des manettes sur le Wi-Fi local (serveur de développement seulement)
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), sbs: resolve(__dirname, 'sbs.html'), pochette: resolve(__dirname, 'pochette.html'), voile: resolve(__dirname, 'voile.html'), seazen: resolve(__dirname, 'seazen.html'), speciaux: resolve(__dirname, 'speciaux.html'), kiteboat: resolve(__dirname, 'kiteboat.html'), ultim: resolve(__dirname, 'ultim.html'), imoca: resolve(__dirname, 'imoca.html'), manette: resolve(__dirname, 'manette.html') } } },
});
