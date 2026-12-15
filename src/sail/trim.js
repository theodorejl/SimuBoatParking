// Panneau de réglage (logique pure, testable) : les lignes affichées, numérotées comme les touches du clavier ; l'écoute et le
// chariot de génois « sous le vent » choisis automatiquement ; le winch sur lequel passe la ligne qu'on règle (le piano : on
// ouvre son taquet, on la met au winch, on règle, on referme) ; la plage de réglage où la voile pousse le mieux, calculée avec
// la même physique que le bateau.
import { sailForces } from '../physics/sails.js';
import { HULL, GZ } from '../physics/sailsim.js';
import { LINE, WINCHES, winchFor } from './lines.js';

const D2R = Math.PI / 180;
// side : +1 vent de tribord (voiles à bâbord), −1 vent de bâbord
export const leeJib = side => (side > 0 ? 'jsP' : 'jsS');
export const leeCar = side => (side > 0 ? 'jcP' : 'jcS');

// groupes et lignes, dans l'ordre du panneau ; « k » = touche
export function trimRows(spiOn, side) {
  const front = spiOn
    ? { title: 'Spinnaker', rows: [{ k: '7', id: 'spiSheet', label: 'Écoute spi' }, { k: '8', id: 'spiGuy', label: 'Bras spi' }, { k: '9', id: 'spiUp', label: 'Drisse spi' }] }
    : { title: 'Génois', rows: [{ k: '7', id: leeJib(side), label: 'Écoute génois' }, { k: '8', id: leeCar(side), label: 'Chariot génois' }, { k: '9', id: 'furl', label: 'Enrouleur' }] };
  return [
    { title: 'Grand-voile', rows: [{ k: '1', id: 'ms', label: 'Écoute GV' }, { k: '2', id: 'trav', label: 'Chariot GV' }, { k: '3', id: 'vang', label: 'Hale-bas' }, { k: '4', id: 'cunn', label: 'Cunningham' }, { k: '5', id: 'outh', label: 'Bordure' }, { k: '6', id: 'reef', label: 'Ris' }] },
    front,
    { title: 'Mât', rows: [{ k: '0', id: 'back', label: 'Pataras' }] },
  ];
}
export const rowForKey = (spiOn, side, key) => { for (const g of trimRows(spiOn, side)) for (const r of g.rows) if (r.k === key) return r; return null; };

export { winchFor };
export const winchName = wid => { const w = WINCHES.find(x => x.id === wid); return w ? w.name.replace('Winch de ', 'winch de ') : 'à la main'; };

// Lignes qui règlent surtout l'incidence (l'angle de la voile au vent) : elles ont un optimum net, qu'on affiche. Les réglages de
// forme et de surface (cunningham, bordure, pataras, enrouleur, ris) se jugent à la gîte et à la vitesse sur la durée : pas de plage.
export const HAS_BAND = new Set(['ms', 'trav', 'vang', 'jsP', 'jsS', 'jcP', 'jcS', 'spiSheet', 'spiGuy']);
// Plage de réglage efficace d'une ligne : on fait varier sa valeur, tout le reste fixe (vitesse, dérive, gîte du moment), et on
// garde les valeurs dont la poussée utile atteint 96 % du meilleur. Poussée utile = force vers l'avant, moins la gîte au-delà de
// 15° (convertie en traînée : sur un croiseur, au-delà de 15–20° la carène gîtée dérive et le safran qui compense freine ; les
// leçons demandent 17–20° au plus). Balayage fin (81 valeurs, 3 µs chacune) et bords interpolés au seuil : la plage n'est jamais
// réduite à un point. Renvoie { lo, hi, best, cur, flat } dans les unités de la ligne, ou null si la ligne n'agit pas.
export const KNEE = 15, SCAN = 80;
export function bandFor(id, env, tr) {
  const l = LINE[id]; if (!l || l.step || !HAS_BAND.has(id)) return null;
  if ((id === 'spiSheet' || id === 'spiGuy') && !(tr.spiUp > 0.05)) return null;
  if ((id.startsWith('js') || id.startsWith('jc') || id === 'furl') && tr.spiUp > 0.05) return null;
  const Mk = HULL.m * 9.81 * GZ(KNEE * D2R), t2 = { ...tr }, vals = [];
  for (let i = 0; i <= SCAN; i++) {
    const v = l.lo + (l.hi - l.lo) * i / SCAN; t2[l.key] = v;
    const F = sailForces(env, t2), heelX = Math.max(0, Math.abs(F.Mroll) - Mk) / Math.max(4, F.zc);
    vals.push({ v, s: F.Fx - 0.6 * heelX });
  }
  let bi = 0; for (let i = 1; i < vals.length; i++) if (vals[i].s > vals[bi].s) bi = i;
  const best = vals[bi], thr = best.s > 0 ? best.s * 0.96 : best.s - Math.abs(best.s) * 0.04 - 1;
  let a = bi, b = bi;                                                     // plage contiguë autour du meilleur
  while (a > 0 && vals[a - 1].s >= thr) a--;
  while (b < SCAN && vals[b + 1].s >= thr) b++;
  const cross = (i, j) => { const A = vals[i], B = vals[j], f = (thr - A.s) / ((B.s - A.s) || 1e-9); return A.v + (B.v - A.v) * Math.max(0, Math.min(1, f)); };
  const lo = a > 0 ? cross(a - 1, a) : vals[0].v, hi = b < SCAN ? cross(b + 1, b) : vals[SCAN].v;
  let bv = best.v;                                                        // sommet affiné (parabole sur trois points)
  if (bi > 0 && bi < SCAN) { const y0 = vals[bi - 1].s, y1 = best.s, y2 = vals[bi + 1].s, d = y0 - 2 * y1 + y2; if (d < 0) bv += Math.max(-0.5, Math.min(0.5, 0.5 * (y0 - y2) / d)) * (l.hi - l.lo) / SCAN; }
  const flat = vals.every(x => Math.abs(x.s - best.s) < Math.max(30, Math.abs(best.s) * 0.04));   // la ligne ne change presque rien
  return { lo: Math.min(lo, bv), hi: Math.max(hi, bv), best: bv, cur: tr[l.key], flat };
}
// Où en est la ligne par rapport à sa plage : 'ok', 'in' (trop bordée), 'out' (trop choquée). haul −1 : border = valeur qui baisse.
export function bandState(id, band) {
  if (!band || band.flat) return 'ok';
  const l = LINE[id], v = band.cur, pad = (l.hi - l.lo) * 0.5 / SCAN;   // une demi-maille du balayage
  if (v >= band.lo - pad && v <= band.hi + pad) return 'ok';
  const below = v < band.lo;
  return (l.haul < 0) === below ? 'in' : 'out';
}
// Mots d'état, selon la ligne
export function stateWords(id, st) {
  if (st === 'ok') return 'bien réglé';
  const sheet = /^(ms|js|spiSheet)/.test(id);
  if (id === 'trav') return st === 'in' ? 'trop au vent' : 'trop sous le vent';
  if (id === 'spiGuy') return st === 'in' ? 'tangon trop en arrière' : 'tangon trop en avant';
  if (id === 'jcP' || id === 'jcS') return st === 'in' ? 'trop en avant' : 'trop en arrière';
  if (sheet) return st === 'in' ? 'trop bordée' : 'trop choquée';
  return st === 'in' ? 'trop serré' : 'trop lâche';
}
// Libellés des deux bouts du rail affiché : ↑ (border, tirer) va toujours vers la droite
export function trimEnds(id) { const l = LINE[id]; return l.haul > 0 ? [l.low, l.high] : [l.high, l.low]; }
// Verbes des deux boutons, dans l'ordre [↑, ↓]
export const VERBS = {
  ms: ['Border', 'Choquer'], jsP: ['Border', 'Choquer'], jsS: ['Border', 'Choquer'], spiSheet: ['Border', 'Choquer'],
  trav: ['Monter au vent', 'Descendre'], vang: ['Reprendre', 'Choquer'], cunn: ['Tendre', 'Relâcher'], outh: ['Tendre', 'Relâcher'], back: ['Tendre', 'Relâcher'],
  reef: ['Prendre un ris', 'Larguer'], jcP: ['Avancer', 'Reculer'], jcS: ['Avancer', 'Reculer'], furl: ['Rouler', 'Dérouler'],
  spiUp: ['Hisser', 'Affaler'], spiGuy: ['Reculer le tangon', 'Avancer'],
};
