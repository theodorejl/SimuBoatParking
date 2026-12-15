// Trafic de bateaux : arrivées au port, départs, bateaux qui passent au large. Pure logique (testée sans navigateur).
// Les bateaux du trafic sont CINÉMATIQUES : ils suivent des trajets (chenal d'entrée, allées, places) à vitesse maîtrisée.
// Ils ont pourtant une vraie coque pour le joueur (cercles de collision, vitesse) : un contact est un choc comme avec un voisin.
// Règles : circulation à droite (chenal et allées), vitesse limitée par zone, arrêt devant un obstacle (bateau du trafic ou joueur),
// pivot sur place au milieu de l'allée pour entrer dans une place ou en sortir (étrave d'abord pour entrer, marche arrière pour sortir).
import { BOATS, SAILBOATS, CATS, makeParams, KN } from './boats.js';

export const TRAFFIC_MODES = {
  none: { n: 'Aucun', d: 'Port et mer vides : seuls les voisins amarrés.' },
  mod: { n: 'Modéré', d: 'Quelques bateaux qui entrent, sortent ou passent au large.', berths: 3, maxActive: 4, every: 30, passers: 2, dwell: [25, 90], yacht: false },
  int: { n: 'Intense', d: 'Port animé : manœuvres fréquentes, passages rapides au large, un yacht.', berths: 8, maxActive: 9, every: 9, passers: 5, dwell: [10, 40], yacht: true },
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const RIB = BOATS.find(b => b.id === 'rib10'), YACHT = BOATS.find(b => b.id === 'y30');
const PARAMS = new Map(); const paramsOf = bt => { if (!PARAMS.has(bt.id)) PARAMS.set(bt.id, makeParams(bt, {})); return PARAMS.get(bt.id); };
const cruiseOf = bt => (bt === RIB ? 14 : bt === YACHT ? 14 : bt.type === 'cat' || CATS.includes(bt) ? 7 : 6) * KN;   // vitesse de croisière au large

function rngOf(seed) { let st = seed >>> 0; return () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- trajets ----------
function smooth(pts, it = 3) {   // Chaikin : coins arrondis, extrémités conservées
  for (let k = 0; k < it; k++) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; o.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); } o.push(pts[pts.length - 1]); pts = o; }
  return pts;
}
function makePath(pts, rev, vmax, sm = true) {
  const clean = [pts[0]]; for (const p of pts.slice(1)) if (Math.hypot(p[0] - clean[clean.length - 1][0], p[1] - clean[clean.length - 1][1]) > 0.3) clean.push(p);
  const P = sm && clean.length > 2 ? smooth(clean) : clean, cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { k: 'path', P, cum, S: cum[cum.length - 1], rev, vmax, i: 0 };
}
function pathAt(leg, s) {   // position et tangente à l'abscisse s
  const { P, cum } = leg; let i = leg.i; while (i < P.length - 2 && cum[i + 1] < s) i++; leg.i = i;
  const a = P[i], b = P[i + 1], d = Math.max(1e-9, cum[i + 1] - cum[i]), t = clamp((s - cum[i]) / d, 0, 1), tx = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx, ty };
}

// ---------- géométrie du port ----------
function geom(layout) {
  const gx = (layout.gap[0] + layout.gap[1]) / 2;
  // bassin : voie de l'est vers l'ouest au nord (y 118), de l'ouest vers l'est au sud (y 126) : circulation à droite
  return { gx, laneIn: gx + 6, laneOut: gx - 6, yW: 118, yE: 126 };
}
const offOf = f => clamp(0.2 * f.fw, 2.5, 5);
const fairwayOf = (layout, b) => layout.fairways.find(f => f.id === b.fairway);
const restPose = (b, bt) => ({ x: b.xs + b.dir * (bt.loa / 2 + 0.7), y: b.yc, h: wrapPi(b.axis + Math.PI) });   // étrave vers le ponton-mère
const fits = (b, bt) => bt.loa <= b.fl - 0.3 && bt.beam + 0.5 <= b.clear;

// vitesse limite par zone (m/s)
function vLimit(x, y, cruise) {
  if (y > 400) return cruise;
  if (y > 170) return Math.min(cruise, 6 * KN);
  if (y > 128) return Math.min(cruise, 4 * KN);
  return Math.min(cruise, 3 * KN);
}

// ---------- création ----------
// Réserve des places libres pour le trafic (elles ne sont plus proposées au joueur). exclude : place cible du joueur ; ses voisines immédiates restent libres.
export function reserveBerths(layout, mode, exclude) {
  const M = TRAFFIC_MODES[mode]; if (!M || !M.berths || layout.trafficBerths) return layout.trafficBerths || [];
  const nb = (a, c) => a && c && a.fairway === c.fairway && a.dir === c.dir && Math.abs(+a.id.slice(2) - +c.id.slice(2)) <= 1;
  const cand = layout.berths.filter(b => b.free && !b.rot && !nb(b, exclude) && b !== exclude);
  const out = []; for (let i = 0; i < cand.length && out.length < M.berths; i += Math.max(1, Math.floor(cand.length / M.berths))) out.push(cand[i]);
  for (const b of cand) if (out.length < M.berths && !out.includes(b)) out.push(b);
  out.forEach(b => { b.free = false; b.reserved = true; b.tr = { boat: null, booked: false }; });
  return layout.trafficBerths = out;
}

export function createTraffic(layout, mode, { seed = 1, player = null } = {}) {
  const M = TRAFFIC_MODES[mode];
  const tr = { rows: {}, mode, M, layout, boats: [], berths: layout.trafficBerths || [], t: 0, next: 5, rng: rngOf(seed * 7919 + 13), nid: 1, G: geom(layout), stats: { spawned: 0, arrived: 0, departed: 0, passed: 0, blocked: 0 }, pool: [] };
  for (const b of tr.berths) b.tr = { boat: null, booked: false };
  if (!M || !M.berths) return tr;
  populate(tr, player);
  return tr;
}

function newBoat(tr, bt, x, y, h, tag) {
  const p = paramsOf(bt), b = { id: tr.nid++, kind: 'bateau', boat: bt, p, x, y, h, vx: 0, vy: 0, w: 0, fx: 0, fy: 0, n: 0, R: Math.hypot(p.L / 2, bt.beam / 2), L: p.L, B: bt.beam, legs: [], leg: null, v: 0, tag, cruise: cruiseOf(bt), blockT: 0, side: 0, off: 0, berth: null, gone: false, hitT: 0 };
  tr.boats.push(b); tr.stats.spawned++; return b;
}
const crowded = (tr, me, x, y, d) => tr.boats.some(o => o !== me && Math.hypot(o.x - x, o.y - y) < d);
const pickBoat = (tr, pred) => { const pool = [...SAILBOATS, ...CATS, RIB].filter(pred); return pool.length ? pool[Math.floor(tr.rng() * pool.length)] : null; };

// ----- séquences -----
const rowOf = b => b.fairway;   // une seule manœuvre à la fois par allée (entrée ou sortie d'une place)
const lockOf = (tr, row) => (tr.rows[row] ||= { lock: null });
function legsArrive(tr, b, berth, startPts, s0) {
  const { G } = tr, f = fairwayOf(tr.layout, berth), off = offOf(f), lane = f.xc + off, yc = berth.yc, rp = restPose(berth, b.boat), yr = lane < G.laneIn ? G.yW : G.yE;
  const sy = startPts[startPts.length - 1][1];   // jalons du chenal encore devant le bateau (pas de retour en arrière)
  const pts = [...startPts, ...[360, 232, 150, 134].filter(y => y < sy - 5).map(y => [G.laneIn, y]), [G.laneIn, yr], [lane, yr], [lane, yc + 22]];
  const L1 = makePath(pts, false, (x, y) => vLimit(x, y, b.cruise));
  L1.s0 = s0 || 0; L1.endStop = true;
  const row = rowOf(berth), vf = (x, y) => Math.min(b.cruise, 3 * KN);
  b.legs = [L1, { k: 'lock', row }, Object.assign(makePath([[lane, yc + 22], [lane, yc + 8], [f.xc, yc]], false, vf), { endStop: true }), { k: 'pivot', h: rp.h },
    Object.assign(makePath([[f.xc, yc], [rp.x, yc]], false, 1.5 * KN, false), { endStop: true }),
    { k: 'dwell', t: tr.M.dwell[0] + tr.rng() * (tr.M.dwell[1] - tr.M.dwell[0]), on: () => { lockOf(tr, row).lock = null; tr.stats.arrived++; } }, ...legsDepart(tr, b, berth)];
}
function legsDepart(tr, b, berth) {
  const { G } = tr, f = fairwayOf(tr.layout, berth), off = offOf(f), yc = berth.yc, rp = restPose(berth, b.boat), rnd = () => (tr.rng() - 0.5) * 60, yo = f.xc - off < G.laneOut ? G.yE : G.yW;
  const row = rowOf(berth);
  return [
    { k: 'lock', row },
    Object.assign(makePath([[rp.x, yc], [f.xc, yc]], true, 1.2 * KN, false), { endStop: true, onEnd: () => { berth.tr.boat = null; berth.tr.booked = false; tr.stats.departed++; } }),
    { k: 'pivot', h: Math.PI / 2 },
    Object.assign(makePath([[f.xc, yc], [f.xc - off, yc + 12], [f.xc - off, yo], [G.laneOut, yo], [G.laneOut, 134], [G.laneOut, 150], [G.laneOut, 232], [G.laneOut, 360], [G.laneOut + rnd(), 600], [G.laneOut + rnd(), 770]], false, (x, y) => vLimit(x, y, b.cruise)), { releaseAt: b.L * 1.3, release: () => { lockOf(tr, row).lock = null; } }),
    { k: 'drop' },
  ];
}
function legsPass(tr, b, y, dirE) {
  const gx = tr.G.gx, a = 250 + tr.rng() * 200, c = 250 + tr.rng() * 200;
  const lo = tr.layout.passX0 ?? -1e9, hi = tr.layout.passX1 ?? 1e9, cl = v => Math.max(lo, Math.min(hi, v));   // la baie borne les passages (presqu'île à l'ouest)
  const x0 = cl(dirE ? gx - a : gx + a), x1 = cl(dirE ? gx + c : gx - c);
  b.legs = [makePath([[x0, y], [x1, y]], false, b.cruise, false), { k: 'drop', on: () => { tr.stats.passed++; } }];
  return [x0, y];
}

function populate(tr, player) {
  const M = tr.M, free = tr.berths.slice(), far = (x, y) => !player || Math.hypot(x - player.x, y - player.y) > 45;
  // bateaux déjà amarrés dans des places réservées : ils partiront après un moment
  for (const berth of free.slice(0, Math.ceil(free.length / 2))) {
    const bt = pickBoat(tr, bt => fits(berth, bt)); if (!bt) continue;
    const rp = restPose(berth, bt); if (!far(rp.x, rp.y)) continue;
    const b = newBoat(tr, bt, rp.x, rp.y, rp.h, 'departure'); b.berth = berth; berth.tr.boat = b;
    b.legs = [{ k: 'dwell', t: 3 + tr.rng() * (M.dwell[1] - 3) }, ...legsDepart(tr, b, berth)];
  }
  // quelques bateaux déjà en route
  const n = Math.max(1, Math.round(M.maxActive / 2));
  for (let i = 0; i < n; i++) spawn(tr, player, true);
}

function spawn(tr, player, initial = false) {
  const M = tr.M, act = tr.boats.filter(b => b.legs.length || b.leg).filter(b => !(b.leg && b.leg.k === 'dwell')).length;
  if (!initial && act >= M.maxActive) return false;
  const passers = tr.boats.filter(b => b.tag === 'passer').length, empty = tr.berths.filter(b => !b.tr.boat && !b.tr.booked);
  const wantPass = passers < M.passers && (tr.rng() < 0.45 || !empty.length);
  if (wantPass) {
    const sea = tr.rng();
    const bt = M.yacht && tr.rng() < 0.25 ? YACHT : pickBoat(tr, () => true);
    const dirE = tr.rng() < 0.5, y = [480, 640, 900][Math.floor(tr.rng() * 3)] + (dirE ? 0 : 28);   // une voie par sens : pas de face-à-face au large
    const b = newBoat(tr, bt, 0, 0, 0, 'passer'), p0 = legsPass(tr, b, y, dirE), s0 = initial ? sea * 0.5 * b.legs[0].S : 0, px = p0[0] + (dirE ? s0 : -s0);
    if ((player && Math.hypot(px - player.x, y - player.y) < 120) || crowded(tr, b, px, y, 70)) { tr.boats.pop(); tr.stats.spawned--; return false; }
    b.x = px; b.y = y; b.h = dirE ? 0 : Math.PI; b.legs[0].s0 = s0; return true;
  }
  if (!empty.length) return false;
  const berth = empty[Math.floor(tr.rng() * empty.length)], bt = pickBoat(tr, bt => fits(berth, bt)); if (!bt) return false;
  const sx = tr.G.laneIn + (tr.rng() - 0.5) * 100, sy = initial ? 260 + tr.rng() * 360 : 480 + tr.rng() * 160;
  // départ sur le trajet : au large (nouveau bateau) ou déjà avancé (début de partie)
  const b = newBoat(tr, bt, sx, sy, -Math.PI / 2, 'arrival'); b.berth = berth; berth.tr.booked = true; berth.tr.boat = b;
  const startPts = initial ? [[tr.G.laneIn + tr.rng() * 14, sy]] : [[sx, sy]];
  legsArrive(tr, b, berth, startPts, 0);
  b.x = startPts[0][0]; b.y = startPts[0][1];
  if (crowded(tr, b, b.x, b.y, 60) || (player && Math.hypot(b.x - player.x, b.y - player.y) < 150 && !initial)) { tr.boats.pop(); tr.stats.spawned--; berth.tr.booked = false; berth.tr.boat = null; return false; }
  if (initial && player && Math.hypot(b.x - player.x, b.y - player.y) < 80) { tr.boats.pop(); tr.stats.spawned--; berth.tr.booked = false; berth.tr.boat = null; return false; }
  return true;
}

// ---------- pas de temps ----------
const ACC = 0.35, DEC = 0.7, TURN = 0.6, PIVOT = 0.35;
// Anticollision : point de plus grand rapprochement (≤ 12 s) avec chaque autre bateau, puis règle de priorité :
// on cède au joueur, à un bateau immobile, à un bateau qui arrive par tribord, ou à un bateau pile devant ; on garde son cap devant un bateau qui arrive par bâbord.
const reach = o => 0.5 * o.B + 0.12 * o.L;
// écart réel entre deux coques (cercles de collision) : le joueur est approché par 5 cercles le long de sa coque
const hullCircles = o => { const c = Math.cos(o.h || 0), s = Math.sin(o.h || 0), cs = o.p ? o.p.circles : Array.from({ length: 5 }, (_, i) => ({ x: (i - 2) * o.L / 5, r: o.B / 2 }));
  return cs.map(q => [o.x + q.x * c, o.y + q.x * s, q.r]); };
function hullGap(a, o) { let m = 1e9; const A = hullCircles(a), O = hullCircles(o); for (const p of A) for (const q of O) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1]) - p[2] - q[2]); return m; }
function blocker(tr, b, tx, ty, v, others) {
  const vref = Math.max(v, 1.5), bvx = tx * vref, bvy = ty * vref, hb = Math.atan2(ty, tx), cbs = b.p.circles, MARGIN = 2.0;
  const circlesAt = (x, y, h, cs) => { const c = Math.cos(h), s = Math.sin(h); return cs.map(q => [x + q.x * c, y + q.x * s, q.r]); };
  for (const o of others) {
    if (o === b || o.gone || (o.leg && o.leg.k === 'dwell') || (o.tag === 'departure' && o.leg && o.leg.k === 'lock' && o.berth && o.berth.tr.boat === o)) continue;   // bateau à couple dans sa place : hors des voies
    const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy); if (d > 100 + b.L + o.L) continue;
    const ovx = o.vx || 0, ovy = o.vy || 0, ocs = o.p ? o.p.circles : Array.from({ length: 5 }, (_, i) => ({ x: (i - 2) * o.L / 5, r: o.B / 2 }));
    // conflit prévu dans les 12 prochaines secondes (positions en ligne droite, coques réelles), ou déjà trop près
    let conflict = false, tHit = 99;
    for (let k = 0; k <= 24 && !conflict; k++) {
      const tt = k * 0.5, A = circlesAt(b.x + bvx * tt, b.y + bvy * tt, hb, cbs), O = circlesAt(o.x + ovx * tt, o.y + ovy * tt, o.h || 0, ocs);
      for (const p of A) { for (const q of O) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < p[2] + q[2] + MARGIN + (k > 0 ? 0.4 * vref * 0.5 : 0)) { conflict = true; tHit = tt; break; } if (conflict) break; }
    }
    if (!conflict) continue;
    const along = dx * tx + dy * ty, ly = -dx * ty + dy * tx;
    if (along < 0 && d > (b.L + o.L) / 2) continue;   // derrière : c'est à l'autre de s'écarter
    const so = Math.hypot(ovx, ovy), stat = so < 0.3, same = !stat && (ovx * tx + ovy * ty) / so > 0.5, close = tHit < 3;
    if (o.kind === 'joueur' || stat || same || close || ly > 1.5 || Math.abs(ly) <= 1.5) return o;   // sinon : bateau qui arrive par bâbord, on garde son cap
  }
  return null;
}

// zone de manœuvre libre ? (marche arrière depuis une place, pivot au milieu de l'allée) : on attend qu'aucun bateau en mouvement n'y passe.
// Les bateaux déjà arrêtés par priorité (blockT > 0) ne comptent pas : ils nous laissent la place, sinon blocage mutuel.
function zoneClear(b, x, y, r, others) {
  for (const o of others) {
    if (o === b || o.gone || (o.leg && o.leg.k === 'dwell') || (o.tag === 'departure' && o.leg && o.leg.k === 'lock' && o.berth && o.berth.tr.boat === o)) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < reach(b) + reach(o) + 1 || (o.blockT === 0 && d < r + o.L / 2 + 1.5)) return false;
  }
  return true;
}
function setVel(b, vx, vy, dt, hPrev) { b.vx = vx; b.vy = vy; b.w = wrapPi(b.h - hPrev) / dt; }

function stepBoat(tr, b, dt, others) {
  const hPrev = b.h;
  b.fx = b.fy = b.n = 0;
  if (!b.leg) { b.leg = b.legs.shift(); if (!b.leg) { b.gone = true; return; } if (b.leg.on) b.leg.on(); if (b.leg.k === 'path') { b.leg.s = b.leg.s0 || 0; b.v = b.leg.s ? Math.min(b.cruise, 3) : 0; } }
  const L = b.leg;
  if (L.k === 'drop') { b.gone = true; return; }
  if (L.k === 'lock') { const r = lockOf(tr, L.row); if (!r.lock || r.lock === b) { r.lock = b; b.leg = null; } else { b.v = 0; setVel(b, 0, 0, dt, hPrev); } return; }
  if (L.k === 'dwell') { b.v = 0; setVel(b, 0, 0, dt, hPrev); L.t -= dt; if (L.t <= 0) b.leg = null; return; }
  if (L.k === 'pivot') {
    L.wait = (L.wait || 0) + dt;
    if (L.wait < 40 && !zoneClear(b, b.x, b.y, b.L / 2, others)) { b.v = 0; setVel(b, 0, 0, dt, hPrev); return; }
    const e = wrapPi(L.h - b.h), step = PIVOT * dt; b.v = 0;
    if (Math.abs(e) <= step) { b.h = L.h; if (L.onEnd) L.onEnd(); b.leg = null; } else b.h += Math.sign(e) * step;
    setVel(b, 0, 0, dt, hPrev); return;
  }
  // suivi de trajet
  if (L.rev && !L.go) {   // sortie en marche arrière : la zone d'arrivée (milieu de l'allée) doit être libre
    L.wait = (L.wait || 0) + dt; const e = L.P[L.P.length - 1];
    if (L.wait < 40 && !zoneClear(b, e[0], e[1], b.L * 0.6, others)) { b.v = 0; setVel(b, 0, 0, dt, hPrev); return; }
    L.go = true;
  }
  const s = L.s ?? 0, pt = pathAt(L, s), vmax = typeof L.vmax === 'function' ? L.vmax(pt.x, pt.y) : L.vmax;
  let vt = vmax; if (L.endStop) vt = Math.min(vt, Math.sqrt(2 * DEC * 0.8 * Math.max(0, L.S - s)) + 0.05);
  if ((b.chk = (b.chk || 0) - dt) <= 0 || (b.blkO && b.blkO.gone)) { b.chk = 0.1; b.blkO = blocker(tr, b, pt.tx, pt.ty, b.v, others); }
  const blk = b.blkO && !b.blkO.gone ? b.blkO : null;   // dans le sens du déplacement (en marche arrière : devant la poupe)
  if (blk) { b.blockT += dt; if (b.blockT === dt) tr.stats.blocked++; }
  else b.blockT = 0;
  // au large, un bateau gêné depuis plus de 4 s laisse porter à droite (règle de barre) ; dans le port il attend (voies à droite : pas de face-à-face)
  if (blk && b.blockT > 4 && b.id > blk.id && b.kind === 'bateau' && blk.kind === 'bateau' && b.y > 300 && !L.rev) b.side = 6;
  if (b.side > 0 && !blk) b.side = Math.max(0, b.side - dt);
  if (blk) vt = b.side > 0 && b.off > 7 ? Math.min(vt, 0.5 * b.cruise) : 0;   // on n'avance que lorsqu'on est assez décalé   // on attend (file d'attente) ; jamais de passage à travers un autre bateau
  let offT = b.side > 0 ? 16 : 0;
  if (offT === 0 && b.off > 0.5 && others.some(o => o !== b && !o.gone && Math.hypot(o.x - b.x, o.y - b.y) < (b.L + o.L) * 0.45 + 3 && Math.abs(o.y - b.y) < 40)) offT = b.off;   // ne pas se rabattre sur un bateau qu'on double
  b.off = (b.off || 0) + clamp(offT - (b.off || 0), -1.6 * dt, 1.6 * dt);
  b.v = b.v < vt ? Math.min(vt, b.v + ACC * dt) : Math.max(vt, b.v - (blk ? 1.8 : DEC) * dt);   // freinage d'urgence si un bateau gêne
  L.s = Math.min(L.S, s + b.v * dt); const q = pathAt(L, L.s);
  if (L.release && L.s >= L.releaseAt) { L.release(); L.release = null; }   // la rangée est libérée une fois la place dégagée
  b.x = q.x - q.ty * b.off; b.y = q.y + q.tx * b.off;   // décalage latéral à droite du trajet
  const th = Math.atan2(q.ty, q.tx), target = L.rev ? wrapPi(th + Math.PI) : th, e = wrapPi(target - b.h);
  b.h += clamp(e, -TURN * dt, TURN * dt);
  setVel(b, q.tx * b.v, q.ty * b.v, dt, hPrev);
  if (L.s >= L.S - 1e-6) { b.v = 0; setVel(b, 0, 0, dt, hPrev); if (L.onEnd) L.onEnd(); b.leg = null; }
}

// player : { x, y, h, L, B } ou null
export function stepTraffic(tr, dt, player) {
  if (!tr.M || !tr.M.berths) return;
  tr.t += dt;
  const others = player ? [...tr.boats, { x: player.x, y: player.y, vx: player.vx || 0, vy: player.vy || 0, L: player.L, B: player.B, kind: 'joueur', id: 0, gone: false }] : tr.boats;
  for (const b of tr.boats) stepBoat(tr, b, dt, others);
  for (let i = tr.boats.length - 1; i >= 0; i--) if (tr.boats[i].gone) {
    const b = tr.boats[i]; if (b.berth && b.berth.tr.boat === b) { b.berth.tr.boat = null; b.berth.tr.booked = false; }
    tr.boats.splice(i, 1); tr.pool.push(b);
  }
  if (tr.t >= tr.next) { tr.next = tr.t + tr.M.every * (0.6 + 0.8 * tr.rng()); spawn(tr, player); }
}
