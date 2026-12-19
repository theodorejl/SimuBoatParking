// Chargement navigateur des données cuites de la baie (fichiers servis par Vite, mis en cache par le navigateur).
import jsonUrl from './bay.json?url';
import heightUrl from './height.bin?url';
import clsUrl from './cls.bin?url';
import coarseUrl from './coarse.bin?url';
import { makeBay } from './bayData.js';
let P = null;
export function loadBay() {
  if (!P) P = Promise.all([fetch(jsonUrl).then(r => r.json()), fetch(heightUrl).then(r => r.arrayBuffer()), fetch(clsUrl).then(r => r.arrayBuffer()), fetch(coarseUrl).then(r => r.arrayBuffer())])
    .then(([json, h, c, co]) => makeBay({ json, height: new Int16Array(h), cls: new Uint8Array(c), coarse: new Int16Array(co) }));
  return P;
}
