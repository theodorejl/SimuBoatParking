// Pilote de démonstration : conduit le bateau avec les MÊMES commandes que le clavier (barre, manette, propulseur),
// sur la vraie physique, et dit à chaque instant ce qu'il fait. Module pur (pas de Three.js), testé sans écran.
import { wrapPi } from '../world/layout.js';
import { HELM_SENS } from '../physics/sim.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sgn = x => (x >= 0 ? 1 : -1);

// ---------- géométrie ----------
// chemin = suite de points {x, y}, parcourue dans l'ordre ; cap = direction de la tangente
function pathLen(path) { let L = 0; for (let i = 1; i < path.length; i++) L += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); return L; }
function line(a, b, step = 1) { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step)); return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n })); }
// arc de cercle de centre c, rayon R, de l'angle a0 à a1 (radians, sens quelconque)
function arc(c, R, a0, a1, step = 0.5) { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * R / step)); return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return { x: c.x + R * Math.cos(a), y: c.y + R * Math.sin(a) }; }); }
export const joinPaths = (...ps) => ps.reduce((a, b) => a.concat(a.length ? b.slice(1) : b), []);
export { line, arc, pathLen };

// plus proche point du chemin (en cherchant à partir de l'indice i0 pour ne pas revenir en arrière) : { i, d, ct (écart signé, + = à tribord du sens de marche du chemin), along }
function nearest(path, x, y, i0) {
  let best = i0, bd = Infinity;
  for (let i = i0; i < Math.min(path.length, i0 + 80); i++) { const d = Math.hypot(path[i].x - x, path[i].y - y); if (d < bd) { bd = d; best = i; } }
  const a = path[Math.max(0, best - 1)], b = path[Math.min(path.length - 1, best + 1)];
  const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
  const ct = ((x - path[best].x) * -ty + (y - path[best].y) * tx) / tl;   // + : à droite du sens du chemin (tribord quand on le suit étrave en avant)
  return { i: best, d: bd, ct, hdg: Math.atan2(ty, tx) };
}

// ---------- boucles de commande ----------
// manette : vitesse visée vd (m/s, signée) ; en dessous de vMin on reste au point mort. Le moteur au ralenti en prise donne déjà ≈ 1,2 m/s
// (le semi-rigide moins) : on tient la vitesse par à-coups embrayé / point mort, comme un barreur, et on freine en marche arrière.
function speedCtl(P, s, vd) {
  const u = s.u, lv = s.lever;
  let want;   // manette visée
  if (vd > 0.05) {
    if (u < vd - 0.15) want = P.idle + clamp((vd - u) * 0.5, 0, 1 - P.idle);
    else if (u > vd + P.band) want = -P.brake * clamp((u - vd) / 0.5, 0.35, 1);     // trop vite : coup de marche arrière
    else if (u > vd + 0.05) want = 0;
    else want = lv > 0 ? P.idle : 0;
  } else if (vd < -0.05) {
    if (u > vd + 0.15) want = -(P.idle + clamp((u - vd) * 0.5, 0, 1 - P.idle));
    else if (u < vd - P.band) want = P.brake * clamp((vd - u) / 0.5, 0.35, 1);
    else if (u < vd - 0.05) want = 0;
    else want = lv < 0 ? -P.idle : 0;
  } else {   // arrêt demandé : on casse l'erre
    if (u > 0.25) want = -P.brake; else if (u < -0.25) want = P.brake; else want = 0;
  }
  const d = want - lv; return { thr: Math.abs(d) < 0.02 ? 0 : clamp(d * 6, -1, 1), neutral: want === 0 && Math.abs(lv) < 0.06 };
}
// barre : cap visé hd, avance (ff) en fraction de butée, vitesse de rotation visée rff ; en marche arrière le safran agit à l'envers
function helmCtl(P, s, p, hd, dir, ff = 0, rff = 0) {
  const lock = p.wheelLock / HELM_SENS;
  const e = wrapPi(hd - s.h);
  const wd = (ff + P.kh * e - P.kr * (s.r - rff)) * dir;
  return clamp((clamp(wd, -1, 1) * lock - s.wheel) / 6, -1, 1);
}

// ---------- pilote ----------
// ctx : { p, berth, mode: 'bow' | 'stern', thruster: bool, wind: { x, y } (m/s, vecteur) }
export function createPilot(ctx, legs) {
  return { ctx, legs, k: 0, t: 0, legT: 0, idle: 0.1, brake: 0.55, band: 0.12, kh: 2.2, kr: 2.0, ctMax: 0.45, Rmin: ctx.p.L * 1.0, iCt: 0, hold: 0, done: false, wait: 0 };
}

// un pas : renvoie { inp, phase: { id, title, text } }
export function pilotStep(P, s, dt) {
  P.t += dt; P.legT += dt;
  const leg = P.legs[P.k];
  if (!leg) { P.done = true; return { inp: { neutral: true }, phase: null }; }
  const p = P.ctx.p;
  if (leg.start && !leg._started) { leg._started = true; leg.start(P, s); }
  const r = leg.step(P, s, p, dt) || {};
  if (leg.end && leg.end(P, s, p)) { P.k++; P.legT = 0; P.iCt = 0; }
  return { inp: r.inp || { neutral: true }, phase: leg };
}

// jambes réutilisables ------------------------------------------------------------
// suivre un chemin (Stanley : cap de la tangente corrigé par l'écart latéral, plus une anticipation de la courbure).
// dir = +1 étrave en avant, -1 marche arrière ; v = vitesse (m/s, positive) ; vAt(P, s, near) = vitesse variable
export function followLeg(spec) {
  const { id, title, text, pathFn, dir, v, end, vAt, bowAssist = false, kct = 0.25, ki = 0.01, kap = 3 } = spec;
  let path = spec.path || [], idx = 0, hd = [], kappa = [];
  const prep = () => {
    hd = path.map((q, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]; return Math.atan2(b.y - a.y, b.x - a.x); });
    // courbure signée de la tangente (rad/m, > 0 : le chemin tourne vers tribord)
    kappa = path.map((q, i) => { const i0 = Math.max(0, i - kap), i1 = Math.min(path.length - 1, i + kap); let d = 0; for (let k = i0; k < i1; k++) d += Math.hypot(path[k + 1].x - path[k].x, path[k + 1].y - path[k].y); return d > 0 ? wrapPi(hd[i1] - hd[i0]) / d : 0; });
  };
  if (path.length) prep();
  const leg = {
    id, title, text,
    get path() { return path; },
    start(P, s) { idx = 0; if (pathFn) { path = pathFn(P, s); prep(); leg.path2 = path; } },
    step(P, s, p, dt) {
      const near = nearest(path, s.x, s.y, idx); idx = near.i;
      const vd = dir * (vAt ? vAt(P, s, near, path, idx) : v), sp = Math.max(0.4, Math.abs(s.u));
      P.iCt = clamp(P.iCt + near.ct * ki * dt, -0.3, 0.3);
      // cap visé du bateau : tangente (+ π en marche arrière) ; un bateau à droite du chemin (ct > 0) doit « abattre » à gauche de sa route
      const tang = hd[idx], corr = clamp(Math.atan2(near.ct * kct, sp), -P.ctMax, P.ctMax) + P.iCt;
      const want = dir > 0 ? tang - corr : tang + Math.PI - corr;
      const k = kappa[idx], ff = clamp(k * P.Rmin, -1, 1), rff = k * Math.abs(s.u) * 1;
      P.last = { id, want, tang, corr, ct: near.ct, idx };
      const steer = helmCtl(P, s, p, want, dir, ff, rff);
      const sc = speedCtl(P, s, vd);
      const inp = { steer, thr: sc.thr, neutral: sc.neutral };
      if (P.ctx.thruster && bowAssist && Math.abs(s.u) < 1.0) { const e = wrapPi(want - s.h); inp.bow = clamp(e * (P.kBow ?? 2.5) - s.r * (P.dBow ?? 3), -1, 1); if (P.bowOnly) inp.steer = clamp((0 - s.wheel) / 6, -1, 1); }
      return { inp, near };
    },
    end,
  };
  return leg;
}

// Tourner sur place (« avant et arrière ») : coup d'avant, barre toute du côté voulu, puis coup d'arrière, barre toute de l'autre côté ;
// chaque coup fait tourner dans le même sens et le bateau reste à peu près où il est. Avec le propulseur d'étrave, il suffit de lui
// laisser pousser l'étrave et de tenir le bateau en place d'un petit coup de gaz.
// spec.target : cap visé (rad) ; spec.tol : tolérance (rad) ; spec.hold : { x, y } point à ne pas quitter (facultatif)
export function spinLeg(spec) {
  const { id, title, text, target, tol = 0.07, kick = 0.5, uHi = 0.5, end } = spec;
  let mode = 1, wait = 0;
  return {
    id, title, text,
    start() { mode = 1; wait = 0; },
    step(P, s, p, dt) {
      const e = wrapPi((typeof target === 'function' ? target(P, s) : target) - s.h), sd = e >= 0 ? 1 : -1, lock = p.wheelLock / HELM_SENS;
      if (P.ctx.thruster) {
        // propulseur : poussée de l'étrave du côté voulu, freinée à l'approche du cap
        const bow = clamp(e * 3 - s.r * 6, -1, 1), sc = speedCtl(P, s, 0);
        return { inp: { bow, steer: clamp((0 - s.wheel) / 6, -1, 1), thr: sc.thr, neutral: sc.neutral } };
      }
      // bascule : le bateau a pris trop de vitesse dans un sens -> on le reprend dans l'autre
      if (mode > 0 && s.u > uHi) mode = -1; else if (mode < 0 && s.u < -uHi) mode = 1;
      const wheelDes = sd * mode * lock, want = mode * kick, d = want - s.lever;
      const brakeRot = Math.abs(e) < 0.2 && Math.abs(s.r) > 0.04 && Math.sign(s.r) === sd;   // cap presque atteint : on cesse de pousser
      return { inp: { steer: clamp((wheelDes - s.wheel) / 6, -1, 1), thr: brakeRot ? clamp((0 - s.lever) * 6, -1, 1) : clamp(d * 6, -1, 1), neutral: brakeRot && Math.abs(s.lever) < 0.06 } };
    },
    end: end || ((P, s) => Math.abs(wrapPi((typeof target === 'function' ? target(P, s) : target) - s.h)) < tol && Math.abs(s.r) < 0.03),
  };
}

// s'arrêter à peu près sur place (coup d'arrière) : fin quand la vitesse est tombée
export function stopLeg(spec) {
  const { id, title, text, end } = spec;
  return { id, title, text, step(P, s, p) { const sc = speedCtl(P, s, 0), inp = { thr: sc.thr, neutral: sc.neutral, steer: clamp((0 - s.wheel) / 6, -1, 1) };
      if (spec.hdg !== undefined) { inp.steer = helmCtl(P, s, p, spec.hdg, s.u < -0.05 ? -1 : 1); if (P.ctx.thruster) inp.bow = clamp(wrapPi(spec.hdg - s.h) * 2.5 - s.r * 3, -1, 1); }
      return { inp }; }, end: end || ((P, s) => Math.hypot(s.u, s.v) < (spec.vEnd ?? 0.25) && P.legT > 0.5) };
}
