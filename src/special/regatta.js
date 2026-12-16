// Régate d'une classe de bateaux de course (Ultim, IMOCA) : parcours tracé par rapport au vent (il vient du nord, y < 0), lignes
// de départ et d'arrivée, bouées, classement, abordages, et tactique des concurrents (louvoyage, empannages, préparation des
// foils). Logique pure, testable en Node. Repère monde : x est, y sud. Les longueurs (parcours, ligne, grille, distances de la
// tactique) dépendent de la classe : profil PROFILES[...] porté par le parcours (course.prof), l'Ultim par défaut.
import { KN, DEG, wrap, flightInfo } from '../physics/ultim.js';
import { trueWind } from '../physics/ultimBot.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Parcours (m). Une ligne se franchit dans le sens de dir ; une bouée se passe à moins de prof.pass mètres (PASS en Ultim).
export const PASS = 220, LINE_HALF = 450;
// Profils de classe. scale : échelle des parcours ; pass : rayon de passage d'une bouée ; lineHalf : demi-ligne de départ et
// d'arrivée ; lane : écart des couloirs ; back : recul de la grille (premier bord au près, sinon) ; k : échelle des distances de
// la tactique ; vmg : angles au vent de près et de portant (°) selon le vent réel (nd), calés sur la polaire de la classe.
export const PROFILES = {
  ultim: { id: 'ultim', scale: 1, pass: PASS, lineHalf: LINE_HALF, lane: 170, back: [300, 700], k: 1,
    vmg: tws => ({ up: tws < 11 ? 55 : tws < 15 ? 50 : 46, down: tws < 14 ? 128 : tws < 20 ? 135 : 140 }) },
  imoca: { id: 'imoca', scale: 0.5, pass: 110, lineHalf: 240, lane: 90, back: [160, 360], k: 0.5,
    vmg: tws => ({ up: tws < 15 ? 45 : tws < 17 ? 50 : 55, down: tws < 9 ? 135 : tws < 13 ? 125 : tws < 23 ? 135 : tws < 28 ? 140 : 145 }) },
};
export const COURSES = [
  { id: 'tri', n: 'Triangle côtier', d: 'Reaching, largue puis remontée au vent : 7,9 milles',
    marks: [{ x: 4500, y: -1500 }, { x: -500, y: 3000 }], finish: { x: 0, y: -150, dir: [0, -1] } },
  { id: 'reach', n: 'Aller-retour au travers', d: 'Au reaching, le plus rapide : 5,4 milles',
    marks: [{ x: 5000, y: -500 }], finish: { x: 0, y: 0, dir: [-1, 0] } },
  { id: 'banane', n: 'Banane au vent', d: 'Remontée au vent puis portant : 3,9 milles',
    marks: [{ x: 0, y: -3500 }], finish: { x: 0, y: 300, dir: [0, 1] } },
];

export function buildCourse(id, prof = PROFILES.ultim) {
  const c = COURSES.find(k => k.id === id) || COURSES[0], m0 = c.marks[0], L = Math.hypot(m0.x, m0.y), k = prof.scale;
  const start = { x: 0, y: 0, dir: [m0.x / L, m0.y / L] };
  const legs = [...c.marks.map((m, i) => ({ kind: 'mark', x: m.x * k, y: m.y * k, n: `Bouée ${i + 1}` })), { kind: 'line', ...c.finish, x: c.finish.x * k, y: c.finish.y * k, n: 'Arrivée' }];
  let total = 0, px = 0, py = 0; for (const l of legs) { total += Math.hypot(l.x - px, l.y - py); px = l.x; py = l.y; }
  return { id: c.id, n: c.n, start, legs, total, prof };
}
const profOf = course => course.prof || PROFILES.ultim;
// signe d'un point par rapport à une ligne (> 0 : franchie), et écart latéral au centre
export function lineSide(line, x, y) {
  const d = line.dir, dx = x - line.x, dy = y - line.y;
  return { along: dx * d[0] + dy * d[1], lat: -dx * d[1] + dy * d[0] };
}

// Grille de départ (60 s avant le canon) : n bateaux en ligne sous la ligne de départ, prof.lane d'écart (170 m en Ultim),
// chacun avec son couloir. Premier bord au près : prof.back[0] sous la ligne (300 m), tribord amures à 60° du vent réel ; sinon
// prof.back[1] (700 m), cap sur la ligne.
export function startGrid(course, n, from) {
  const d = course.start.dir, pp = [-d[1], d[0]], dirA = Math.atan2(d[1], d[0]), beat = Math.abs(wrap(from - dirA)) < 60 * DEG;
  const P = profOf(course), back = beat ? P.back[0] : P.back[1], h = beat ? wrap(from - 60 * DEG) : dirA;
  return Array.from({ length: n }, (_, i) => {
    const lane = (i - (n - 1) / 2) * P.lane;
    return { x: course.start.x - d[0] * back + pp[0] * lane, y: course.start.y - d[1] * back + pp[1] * lane, h, lane };
  });
}
export const START_CLOCK = -60;

// état de course d'un bateau
export function createEntry(name, color, isPlayer = false) {
  return { name, color, isPlayer, leg: -1, ocs: false, started: false, finish: null, prevAlong: null, prevFinish: null, legT: [], penalty: 0, hits: 0 };
}
// Avance la course d'un bateau. clock : temps depuis le coup de canon (s, < 0 avant). Renvoie un événement éventuel.
export function raceStep(course, e, s, clock) {
  const st = lineSide(course.start, s.x, s.y), P = profOf(course); let ev = null;
  if (e.leg === -1) {
    if (e.prevAlong !== null && e.prevAlong < 0 && st.along >= 0 && Math.abs(st.lat) <= P.lineHalf) {
      if (clock < 0) { e.ocs = true; ev = 'ocs'; } else if (!e.ocs) { e.leg = 0; e.started = true; e.startT = clock; ev = 'start'; }
    }
    if (e.ocs && st.along < -20) { e.ocs = false; ev = 'ocsClear'; }          // revenu sous la ligne : départ à refaire
    e.prevAlong = st.along; return ev;
  }
  if (e.finish !== null) return null;
  const tgt = course.legs[e.leg];
  if (tgt.kind === 'mark') {
    if (Math.hypot(s.x - tgt.x, s.y - tgt.y) < P.pass) { e.legT.push(clock); e.leg++; ev = 'mark'; }
  } else {
    const f = lineSide(tgt, s.x, s.y);
    if (e.prevFinish !== null && e.prevFinish < 0 && f.along >= 0 && Math.abs(f.lat) <= P.lineHalf) { e.finish = clock + e.penalty; ev = 'finish'; }
    e.prevFinish = f.along;
  }
  return ev;
}
// distance restante (m) jusqu'à l'arrivée, par les bouées
export function remaining(course, e, s) {
  if (e.finish !== null) return 0;
  let d = 0, px = s.x, py = s.y;
  const from = e.leg < 0 ? 0 : e.leg;
  if (e.leg < 0) { d += Math.hypot(course.start.x - px, course.start.y - py); px = course.start.x; py = course.start.y; }
  for (let i = from; i < course.legs.length; i++) { const l = course.legs[i]; d += Math.hypot(l.x - px, l.y - py); px = l.x; py = l.y; }
  return d;
}
export function ranking(course, list) {
  return list.slice().sort((a, b) => {
    const A = a.e, B = b.e;
    if (A.finish !== null || B.finish !== null) return (A.finish ?? 1e9) - (B.finish ?? 1e9);
    if (A.capsized !== B.capsized) return A.capsized ? 1 : -1;
    return remaining(course, A, a.s) - remaining(course, B, b.s);
  });
}

// ----- abordages : deux rectangles (32 × 23 m en Ultim ; s.P.coll = [demi-longueur, demi-largeur] sinon). On les sépare
// toujours (avec 1 m de marge) ; au premier instant du contact (fresh), les deux bateaux perdent de la vitesse — une seule fois
// par contact, sinon deux bateaux bord à bord resteraient collés.
const HL = 16.5, HB = 11.7;
const halfDims = s => (s.P && s.P.coll) || [HL, HB];
function corners(s) { const c = Math.cos(s.h), sn = Math.sin(s.h), [L, B] = halfDims(s); return [[L, B], [L, -B], [-L, -B], [-L, B]].map(([a, b]) => [s.x + c * a - sn * b, s.y + sn * a + c * b]); }
export function collide(a, b, fresh = true) {
  if (Math.hypot(a.x - b.x, a.y - b.y) > Math.hypot(...halfDims(a)) + Math.hypot(...halfDims(b))) return null;
  const A = corners(a), B = corners(b); let best = null;
  for (const s of [a, b]) for (const ang of [s.h, s.h + Math.PI / 2]) {
    const ax = Math.cos(ang), ay = Math.sin(ang), pr = P => P.map(p => p[0] * ax + p[1] * ay);
    const pa = pr(A), pb = pr(B), o = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
    if (o <= 0) return null;
    if (!best || o < best.o) best = { o, ax, ay };
  }
  const sg = ((b.x - a.x) * best.ax + (b.y - a.y) * best.ay) >= 0 ? 1 : -1, m = best.o / 2 + 0.5;
  a.x -= sg * best.ax * m; a.y -= sg * best.ay * m; b.x += sg * best.ax * m; b.y += sg * best.ay * m;
  if (fresh) { a.u *= 0.7; b.u *= 0.7; a.v *= 0.5; b.v *= 0.5; }
  return best.o;
}

// Abordages d'une flotte : list = [{ s, e }] ; mem garde l'instant du dernier contact de chaque paire (un contact qui dure ne
// compte qu'une fois). Les bateaux arrivés ou chavirés sont hors jeu. Renvoie les nouvelles paires en contact.
export function contacts(list, mem, t) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const A = list[i], B = list[j];
    if (A.s.capsized || B.s.capsized || A.e.finish !== null || B.e.finish !== null) continue;
    const k = i + '-' + j, fresh = mem[k] === undefined || t - mem[k] > 4;
    if (collide(A.s, B.s, fresh)) { if (fresh) { out.push([i, j]); A.e.hits++; B.e.hits++; } mem[k] = t; }
  }
  return out;
}

// ----- tactique : angle au vent visé vers la cible, louvoyage et empannages, préparation des foils -----
// Angles de VMG du jeu (près, portant), calés sur la physique (JOURNAL §8.4) : au près ≈ 45–50°, au portant ≈ 135–140°.
export const vmgAngles = (tws, prof = PROFILES.ultim) => prof.vmg(tws);
// Puissance (0,15–1) qui amène le bateau sur la ligne 2 s après le coup de canon : on choque pour ne pas dépasser la vitesse
// voulue (distance à la ligne / temps restant). Réglage lent (≤ 0,12/s) : un choc brutal fait monter le flotteur, et la relance
// qui suit fait chavirer. Sert aux concurrents et à l'équipage du joueur quand il règle les voiles.
export function startPower(t, course, s, clock, dt) {
  const st = lineSide(course.start, s.x, s.y), d = course.start.dir;
  const vAl = s.u * (Math.cos(s.h) * d[0] + Math.sin(s.h) * d[1]), vWant = -st.along / (-clock + 2);
  t.power = clamp((t.power ?? 0.5) + clamp((vWant - vAl) * 0.1, -0.12, 0.12) * dt, 0.15, 1);
  return t.power;
}
export function tactic(t, course, e, s, wv, clock, others = []) {
  const P = profOf(course), K = P.k, LH = P.lineHalf, tw = trueWind(s, wv), { up, down } = vmgAngles(tw.tws, P);
  t.upA = up + (t.bias || 0); t.downA = down - (t.bias || 0);
  const dt = clamp(clock - (t.clk ?? clock), 0, 0.1); t.clk = clock;
  let tx, ty; t.power = e.leg < 0 ? (t.power ?? 0.5) : Math.min(1, (t.power ?? 1) + 0.12 * dt);
  if (e.leg < 0) {
    // avant le départ : chacun vise son couloir sur la ligne (t.lane, m depuis le centre) pour la couper au coup de canon ;
    // au-dessus de la ligne sans l'avoir coupée (départ anticipé, ou passé hors des bouées), on redescend dessous
    const st = lineSide(course.start, s.x, s.y), d = course.start.dir, pp = [-d[1], d[0]], lane = clamp(t.lane || 0, -LH + 80 * K, LH - 80 * K);
    const lx = course.start.x + pp[0] * lane, ly = course.start.y + pp[1] * lane;
    if (e.ocs || st.along > 0) t.back = true; else if (st.along < -60 * K) t.back = false;
    if (t.back) { tx = lx - d[0] * 250 * K; ty = ly - d[1] * 250 * K; }
    else {
      const up = Math.abs(wrap(tw.from - Math.atan2(d[1], d[0]))) < 60 * DEG;      // départ au près : on vise juste au-dessus de la ligne
      tx = lx + d[0] * (up ? 40 : 250) * K; ty = ly + d[1] * (up ? 40 : 250) * K;
      if (clock < 0) startPower(t, course, s, clock, dt);                 // trop tôt : on choque pour arriver au coup de canon
    }
  } else { const l = course.legs[Math.min(e.leg, course.legs.length - 1)]; tx = l.x; ty = l.y; }
  const brg = Math.atan2(ty - s.y, tx - s.x), a = wrap(tw.from - brg) / DEG, dist = Math.hypot(tx - s.x, ty - s.y);
  const side = tw.twa >= 0 ? 1 : -1;
  let twa = a, mode = 'reach';
  // louvoyage : on reste sur le même bord jusqu'à la lanière (la cible repasse alors au-delà de l'angle de près, de l'autre côté)
  const upH = t.mode === 'beat' ? t.upA + 3 : t.upA, downH = t.mode === 'run' ? t.downA - 3 : t.downA;
  if (Math.abs(a) < upH) {
    mode = 'beat'; let sd = t.mode === 'beat' && t.side ? t.side : (Math.sign(a) || side);
    if (sd * a < -t.upA) sd = -sd;
    if (e.leg < 0 && !t.back) {                                          // avant le départ : on revire avant le bout de la ligne
      const st = lineSide(course.start, s.x, s.y), d = course.start.dir, latV = s.u * (-Math.cos(s.h) * d[1] + Math.sin(s.h) * d[0]);
      if (!t.fence && Math.abs(st.lat) > LH - 90 * K && st.lat * latV > 0) t.fence = -side; else if (Math.abs(st.lat) < LH - 250 * K) t.fence = 0;
      if (t.fence) sd = t.fence;
    }
    t.side = sd; twa = sd * t.upA;
  } else if (Math.abs(a) > downH) {
    mode = 'run'; let sd = t.mode === 'run' && t.side ? t.side : (Math.sign(a) || side);
    if (sd * a < 0 && Math.abs(a) < t.downA) sd = -sd;
    t.side = sd; twa = sd * t.downA;
  } else t.side = 0;
  // évitement : un bateau devant à moins de 200 m → on s'écarte de 15° (sans changer de bord)
  // et un bateau bord à bord à moins de 70 m → on s'écarte de 8°
  for (const o of others) {
    const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy); if (d > 200 * K || d < 1) continue;
    const rel = wrap(Math.atan2(dy, dx) - s.h);                         // > 0 : il est sur notre tribord → on vient sur bâbord
    // vers bâbord = cap qui diminue = angle au vent qui augmente (twa = vent − cap)
    // (devant : si s'écarter ferait pincer au près ou changer de bord, on passe de l'autre côté, derrière lui ; bord à bord, on ne
    // s'écarte que vers l'extérieur — c'est alors à l'autre, sous le vent, d'abattre)
    const ahead = Math.abs(rel) < 0.7, turn = ahead ? 15 : (d < 90 * K && Math.abs(rel) < 2.4 ? 8 : 0), okA = n => Math.sign(n) === Math.sign(twa) && Math.abs(n) >= t.upA - 2 && Math.abs(n) <= 170;
    if (turn) { const n1 = twa + (rel > 0 ? turn : -turn), n2 = twa - (rel > 0 ? turn : -turn); twa = okA(n1) ? n1 : ahead && okA(n2) ? n2 : twa; }
  }
  const prep = mode !== 'reach' || (e.leg >= 0 && dist < 900 * K);
  t.mode = mode;
  return { twa: clamp(twa, -175, 175), prep, power: t.power };
}
export { flightInfo, KN };
