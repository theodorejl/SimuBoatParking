// Visites guidées : chaque page charge le module, et chaque cible écrite en dur existe dans le HTML de la page.
import { readFileSync } from 'node:fs';
import { PAGES } from '../src/tour/content.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} ${detail}`); if (!ok) fails++; };
const FILE = { index: 'index.html', voile: 'voile.html', seazen: 'seazen.html', kiteboat: 'kiteboat.html', ultim: 'ultim.html', imoca: 'imoca.html', speciaux: 'speciaux.html' };
const ids = html => new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));

for (const [page, file] of Object.entries(FILE)) {
  const html = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  check(`${file} charge src/tour/boot.js`, html.includes('/src/tour/boot.js'));
  const def = PAGES[page], have = ids(html);
  check(`${page} : des visites de menu`, !!def && def.menus.length > 0);
  // ids créés par le script de la page (pas dans le HTML) : on les accepte si le mot figure dans un de ses modules
  for (const [kind, groups] of [['menu', def.menus.map(m => ({ root: m.root, steps: m.steps }))], ['partie', def.game ? [{ root: null, steps: def.game }] : []]]) {
    for (const g of groups) {
      if (g.root) check(`${page}/${kind} : racine ${g.root}`, have.has(g.root.slice(1)));
      for (const st of g.steps) {
        check(`${page}/${kind} « ${st.title} » : texte`, typeof st.title === 'string' && st.title.length > 2 && typeof st.text === 'string' && st.text.length > 20);
        if (typeof st.at === 'string' && st.at.startsWith('#')) check(`${page}/${kind} « ${st.title} » : cible ${st.at}`, have.has(st.at.slice(1)));
      }
    }
  }
  if (def.game) check(`${page} : le panneau d'aide existe`, have.has('help') || have.has('shelp'));
}
console.log(fails ? `\n${fails} ÉCHEC(S)` : '\nvisites guidées OK');
process.exit(fails ? 1 : 0);
