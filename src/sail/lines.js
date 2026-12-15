// Les manœuvres courantes (« lignes ») du piano : ce qu'elles règlent, leur tension, et comment on les tire (à la main ou au winch).
// Logique pure (testable) : le piano affiché dans la page s'appuie dessus.
export const WINCHES = [
  { id: 'wP', name: 'Winch de cockpit bâbord', cap: 18, kind: 'primaire' }, { id: 'wS', name: 'Winch de cockpit tribord', cap: 18, kind: 'primaire' },
  { id: 'wCP', name: 'Winch de rouf bâbord', cap: 10, kind: 'secondaire' }, { id: 'wCS', name: 'Winch de rouf tribord', cap: 10, kind: 'secondaire' },
];
// haul : sens de la valeur quand on BORDE (+1 : la valeur augmente, −1 : elle diminue) ; rate : variation par seconde (touche
// maintenue ; un appui bref donne un cran de 0,08 s, soit 2 % sur une écoute)
export const LINES = [
  { id: 'ms', key: 'ms', grp: 'GV', name: 'Écoute de grand-voile', short: 'Écoute GV', color: '#ffd166', haul: -1, rate: 0.25, lo: 0, hi: 1, low: 'bordée', high: 'choquée', what: 'Règle l\'angle de la bôme (puissance) ET la tension de chute (vrillage).' },
  { id: 'trav', key: 'trav', grp: 'GV', name: 'Chariot de grand-voile (traveller)', short: 'Chariot GV', color: '#f4a261', haul: -1, rate: 0.6, lo: -1, hi: 1, low: 'au vent', high: 'sous le vent', what: 'Règle l\'angle de la bôme sans toucher au vrillage : le descendre sous le vent dépuissance en gardant la chute tendue.' },
  { id: 'vang', key: 'vang', grp: 'GV', name: 'Hale-bas (vang)', short: 'Hale-bas', color: '#e76f51', haul: 1, rate: 0.35, lo: 0, hi: 1, low: 'lâche', high: 'serré', what: 'Tient la bôme vers le bas quand l\'écoute est choquée : réduit le vrillage au portant.' },
  { id: 'cunn', key: 'cunn', grp: 'GV', name: 'Cunningham', short: 'Cunningham', color: '#2a9d8f', haul: 1, rate: 0.35, lo: 0, hi: 1, low: 'lâche', high: 'tendu', what: 'Tend le guindant : avance le creux et aplatit l\'avant de la voile quand le vent monte.' },
  { id: 'outh', key: 'outh', grp: 'GV', name: 'Étarque-point (bordure)', short: 'Étarque-point', color: '#8ab17d', haul: 1, rate: 0.35, lo: 0, hi: 1, low: 'lâche', high: 'serré', what: 'Tend la bordure : aplatit le bas de la voile (moins de creux, moins de puissance).' },
  { id: 'back', key: 'back', grp: 'GV', name: 'Pataras (backstay)', short: 'Pataras', color: '#b5838d', haul: 1, rate: 0.3, lo: 0, hi: 1, low: 'lâche', high: 'tendu', what: 'Cintre le mât et tend l\'étai : aplatit la grand-voile et le génois, avance le creux.' },
  { id: 'reef', key: 'reef', grp: 'GV', name: 'Prise de ris (1 puis 2)', short: 'Ris', color: '#9d4edd', haul: 1, rate: 0.5, lo: 0, hi: 2, step: true, low: 'aucun', high: '2 ris', what: 'Réduit la surface de grand-voile et abaisse le centre de voilure.' },
  { id: 'jsP', key: 'jsP', grp: 'Génois', name: 'Écoute de génois bâbord', short: 'Écoute gén. B', color: '#ef476f', haul: -1, rate: 0.25, lo: 0, hi: 1, low: 'bordée', high: 'choquée', side: 'P', what: 'Règle l\'angle du génois (incidence) et sa tension de chute. Utile seulement quand le génois est sous le vent : côté bâbord ici.' },
  { id: 'jsS', key: 'jsS', grp: 'Génois', name: 'Écoute de génois tribord', short: 'Écoute gén. T', color: '#06d6a0', haul: -1, rate: 0.25, lo: 0, hi: 1, low: 'bordée', high: 'choquée', side: 'S', what: 'Même chose, côté tribord.' },
  { id: 'jcP', key: 'jcP', grp: 'Génois', name: 'Chariot de génois bâbord', short: 'Chariot gén. B', color: '#ff8fab', haul: -1, rate: 0.35, lo: 0, hi: 1, low: 'avant', high: 'arrière', side: 'P', what: 'Avancé : chute plus tendue, pied plus creux. Reculé : chute qui vrille, pied plus plat.' },
  { id: 'jcS', key: 'jcS', grp: 'Génois', name: 'Chariot de génois tribord', short: 'Chariot gén. T', color: '#5de0c0', haul: -1, rate: 0.35, lo: 0, hi: 1, low: 'avant', high: 'arrière', side: 'S', what: 'Même chose, côté tribord.' },
  { id: 'furl', key: 'furl', grp: 'Génois', name: 'Enrouleur de génois', short: 'Enrouleur', color: '#cdb4db', haul: -1, rate: 0.2, lo: 0.4, hi: 1, low: 'roulé', high: 'déroulé', what: 'Enroule le génois pour réduire sa surface (plus plat, centre de voilure plus bas).' },
  { id: 'spiUp', key: 'spiUp', grp: 'Spi', name: 'Drisse de spinnaker', short: 'Drisse spi', color: '#fb8500', haul: 1, rate: 0.2, lo: 0, hi: 1, low: 'affalé', high: 'hissé', what: 'Hisse (↑) ou affale (↓) le spinnaker. Le génois est alors roulé.' },
  { id: 'spiGuy', key: 'spiGuy', grp: 'Spi', name: 'Bras de spinnaker', short: 'Bras spi', color: '#ffb703', haul: 1, rate: 0.25, lo: 0, hi: 1, low: 'tangon avant', high: 'tangon arrière', what: 'Oriente le tangon : l\'idéal est perpendiculaire au vent apparent.' },
  { id: 'spiSheet', key: 'spiSheet', grp: 'Spi', name: 'Écoute de spinnaker', short: 'Écoute spi', color: '#219ebc', haul: -1, rate: 0.25, lo: 0, hi: 1, low: 'bordée', high: 'choquée', what: 'Règle l\'ouverture : on choque jusqu\'à ce que le guindant commence à rentrer, puis on reborde un peu.' },
];
export const LINE = Object.fromEntries(LINES.map(l => [l.id, l]));

// tension de la ligne (kN) à partir des charges calculées par la physique
export function lineLoad(id, tr, F, side) {
  const L = F ? F.loads : { ms: 0, js: 0, spiSheet: 0, spiGuy: 0 }, ms = L.ms, js = L.js;
  switch (id) {
    case 'ms': return ms;
    case 'trav': return 0.45 * ms;
    case 'vang': return 0.7 * ms * (0.2 + tr.vang);
    case 'cunn': return 0.4 * ms * (0.3 + tr.cunn);
    case 'outh': return 0.35 * ms * (0.3 + tr.outh);
    case 'back': return 1.2 * (ms + js) * (0.2 + tr.back);
    case 'reef': return 0.2 * ms;
    case 'jsP': return side > 0 ? js : 0.05 + 0.02 * js;    // vent de tribord : le génois est à bâbord, son écoute porte
    case 'jsS': return side < 0 ? js : 0.05 + 0.02 * js;
    case 'jcP': return side > 0 ? 0.4 * js : 0.05;
    case 'jcS': return side < 0 ? 0.4 * js : 0.05;
    case 'furl': return 0.15 * js;
    case 'spiUp': return 0.5 * L.spiSheet;
    case 'spiSheet': return L.spiSheet;
    case 'spiGuy': return L.spiGuy;
  }
  return 0;
}

export const HAND_MAX = 1.5;   // kN : au-delà, on ne borde plus à la main
// Appui bref sur ↑/↓ : un cran équivalent à 0,08 s de traction (2 % d'une écoute) ; maintenu plus de 0,22 s, la ligne défile.
export const TAP = 0.08, HOLD_DELAY = 0.22;

// Winch sur lequel passe la ligne qu'on règle (croiseur de 50 pieds, piano classique) : écoutes de génois et de spi sur le
// primaire sous le vent, bras sur le primaire au vent, le reste par les bloqueurs du rouf vers les winches de rouf. Le chariot
// de GV se règle à la main, au palan, depuis le cockpit : c'est la seule ligne soumise à la limite de force de la main.
// side : +1 vent de tribord (voiles à bâbord), −1 vent de bâbord
export function winchFor(id, side) {
  const lee = side > 0 ? 'P' : 'S', wind = side > 0 ? 'S' : 'P';
  switch (id) {
    case 'jsP': return 'wP'; case 'jsS': return 'wS';
    case 'spiSheet': return 'w' + lee; case 'spiGuy': return 'w' + wind;
    case 'trav': return null;
    case 'ms': case 'back': case 'furl': case 'jcP': case 'jcS': return 'wCS';
    default: return 'wCP';           // hale-bas, cunningham, bordure, ris, drisse de spi
  }
}
export function createControl() { return { sel: null, reefT: 0, runaway: false }; }

// Applique une action de borde (dir = +1) ou de choque (dir = −1) sur la ligne sélectionnée. Sélectionner une ligne, c'est ouvrir
// son bloqueur et la mettre au winch qui lui revient (winchFor) : le winch borde d'autant plus lentement que la charge approche de
// sa capacité, et refuse au-delà. À la main (chariot de GV) : on ne borde pas au-delà de HAND_MAX, et choquer sous charge laisse
// filer la ligne. Retourne { msg } si un conseil est utile.
export function actOnLine(ctl, tr, F, side, dir, dt) {
  const l = ctl.sel && LINE[ctl.sel]; if (!l) return null;
  const load = lineLoad(l.id, tr, F, side), wid = winchFor(l.id, side), w = wid ? WINCHES.find(x => x.id === wid) : null;
  const cap = w ? w.cap : HAND_MAX; let msg = null; ctl.runaway = false;
  if (dir > 0 && load > cap) return { msg: w ? `${w.name} : ${load.toFixed(1)} kN, au-delà de ce qu'il peut reprendre. Allégez la voile (lofez, choquez une autre écoute ou réduisez).` : `${l.short} : ${load.toFixed(1)} kN, trop dur à la main. Choquez un peu l'écoute de GV ou lofez pour soulager le chariot.` };
  let rate = l.rate;
  if (w && dir > 0) rate *= 1 - 0.45 * Math.min(1, load / w.cap);       // le winch peine sous forte charge
  if (dir < 0 && !w && load > HAND_MAX) { rate *= 2.5; ctl.runaway = true; msg = `Ça file ! ${l.short} sous ${load.toFixed(1)} kN : à la main, on ne retient pas la ligne. Choquez par petits coups.`; }
  if (l.step) {   // ris : une marche toutes les 1,2 s de traction
    ctl.reefT += dt; if (ctl.reefT > 1.2) { ctl.reefT = 0; const v = tr[l.key] + (dir * l.haul > 0 ? 1 : -1); tr[l.key] = Math.max(l.lo, Math.min(l.hi, v)); }
    return msg ? { msg } : null;
  }
  const dv = dir * l.haul * rate * dt;
  tr[l.key] = Math.max(l.lo, Math.min(l.hi, tr[l.key] + dv));
  return msg ? { msg } : null;
}
