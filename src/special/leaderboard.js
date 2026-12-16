// Classement local de la course chronométrée du SeaZen : meilleurs temps par parcours, gardés dans le navigateur
// (localStorage, donc propres à cette adresse et à ce navigateur). Sans stockage (navigation privée stricte, test), le
// classement vit en mémoire le temps de la session. Format : { "<parcours>": [{ name, t, splits, date }, ...] }.
export const LB_MAX = 50;

// temps au dixième : 125,44 s → « 2:05,4 » (arrondi au dixième avant de couper en minutes)
export const fmtT10 = t => { const d = Math.round(t * 10), m = Math.floor(d / 600), r = d % 600; return `${m}:${String(Math.floor(r / 10)).padStart(2, '0')},${r % 10}`; };
// nom du joueur : sans caractères de contrôle, espaces resserrés, 20 caractères au plus ; vide = refusé par l'appelant
export const cleanName = v => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);

export function createBoard(key, storage, max = LB_MAX) {
  let st = storage; if (st === undefined) { try { st = globalThis.localStorage ?? null; } catch { st = null; } }
  let mem = '{}';
  const read = () => { try { return st ? st.getItem(key) : mem; } catch { return mem; } };
  const write = v => { mem = v; try { if (st) st.setItem(key, v); } catch { /* stockage plein ou refusé : reste en mémoire */ } };
  const load = () => { try { const o = JSON.parse(read()); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
  const valid = e => e && typeof e.name === 'string' && Number.isFinite(e.t) && e.t > 0;
  const list = course => { const a = load()[course]; return Array.isArray(a) ? a.filter(valid).sort((x, y) => x.t - y.t) : []; };
  // ajoute un temps ; à temps égal, le plus ancien reste devant. Rang compté avant la coupe à `max`.
  function add(course, entry) {
    const all = load(), a = list(course); a.push(entry); a.sort((x, y) => x.t - y.t);
    const rank = a.indexOf(entry) + 1; all[course] = a.slice(0, max); write(JSON.stringify(all));
    return { rank, total: a.length, list: a };
  }
  function clear(course) { const all = load(); delete all[course]; write(JSON.stringify(all)); }
  return { list, add, clear };
}
