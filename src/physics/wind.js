// Vent : direction d'où il vient (compas, 0=N), force moyenne (nœuds), rafales, variations de direction.
// Les rafales forment un CHAMP SPATIAL qui se déplace avec le vent : la même fonction est utilisée par la
// physique (au point où se trouve chaque bateau) et par le shader de l'eau (zones plus sombres = risées).
import { KN } from './boats.js';

function gauss(rng) { let u = 0; while (!u) u = rng(); const v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const sstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

export function createWind(cfg, rng = Math.random) {
  const c = { fromDeg: 0, kn: 10, gustPct: 30, shiftDeg: 10, ...cfg };
  return { cfg: c, rng, g: 0, d: 0, t: 0, gf: 1, gd: 0, kn: c.kn, fromDeg: c.fromDeg };
}

export function updateWind(w, dt) {
  const c = w.cfg; w.t += dt;
  const ou = (x, tau) => x + (-x / tau) * dt + Math.sqrt(2 * dt / tau) * gauss(w.rng);
  w.g = ou(w.g, 8); w.d = ou(w.d, 16);
  w.gf = 1 + (c.gustPct / 100) * 0.25 * Math.max(-1.5, Math.min(1.5, w.g)); // fluctuation globale lente
  w.gd = c.shiftDeg * 0.6 * w.d;                                             // bascule globale lente
  const a = windAt(w, 90, 70); w.kn = a.kn; w.fromDeg = a.fromDeg;
  return w;
}

export function windDirs(w) { const th = w.cfg.fromDeg * Math.PI / 180; return { tx: -Math.sin(th), ty: Math.cos(th) }; }
export function gustAdvect(w) { return w.t * w.cfg.kn * KN * 0.7; }

// Champ de rafales [-1, 1] — identique au GLSL de src/render/water.js
export function gustField(w, x, y) {
  const { tx, ty } = windDirs(w), adv = gustAdvect(w);
  const a = x * tx + y * ty - adv, b = -x * ty + y * tx;
  return Math.sin(a * 0.042 + 1.3 * Math.sin(b * 0.029 + 0.7)) * Math.sin(b * 0.051 + 0.9 * Math.sin(a * 0.023 + 1.9));
}

// Vent local au point (x, y) du plan (X est, Y sud)
export function windAt(w, x, y) {
  const c = w.cfg, g = gustField(w, x, y);
  const patch = sstep(0.15, 0.85, g), lull = sstep(0.25, 0.85, -g), amp = c.gustPct / 100;
  const kn = c.kn * Math.max(0.1, w.gf + amp * (0.75 * patch - 0.3 * lull));   // « 35 % » ≈ rafales à +35 % au cœur d'une risée
  return { kn, fromDeg: c.fromDeg + w.gd + c.shiftDeg * 0.6 * patch, gust: patch, lull };
}

// vitesse de l'air (m/s) dans le repère monde (X est, Y sud) pour un échantillon {kn, fromDeg}
export function windVector(o) {
  const th = o.fromDeg * Math.PI / 180, v = o.kn * KN;
  return { x: -Math.sin(th) * v, y: Math.cos(th) * v };
}
