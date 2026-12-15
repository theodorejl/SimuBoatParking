// Mouillage : profondeur, vent déformé par la falaise (rotor sous le vent), chaîne (caténaire), tenue de l'ancre, bateaux au mouillage.
// Pure logique : le bateau du joueur reçoit la force de la chaîne via s.ext (voir sim.js).
import { SAILBOATS, CATS, makeParams, KN } from './boats.js';

const G = 9.81, W_CHAIN = 22;   // chaîne de 10 mm immergée : ~22 N par mètre
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Zone de mouillage : à l'ouest du cap (qui sert de falaise). La falaise fait face à l'ouest.
export function anchorageOf(layout) {
  const c = layout.cape, yc = (c.y0 + c.y1) / 2;
  return { cliff: { x: c.x0, y0: c.y0, y1: c.y1, h: 26 }, x0: c.x0 - 310, x1: c.x0 - 80, y0: c.y0 + 18, y1: c.y1 - 12, yc,
    spawn: { x: c.x0 - 340, y: yc + 40, h: 0 }, Lw: 330 };
}

// profondeur (m) : 4,5 m au pied de la falaise, 17 m au large
export const depthAt = (an, x) => clamp(4.5 + 0.075 * (an.cliff.x - x), 4.5, 17);
export const fairleadH = L => clamp(0.6 + 0.045 * L, 0.7, 2.1);

// Vent local : dérivé du vent de base {kn, fromDeg}. Vent d'est : rotor sous la falaise (reflux contre la paroi, tourbillons de part et d'autre).
// Vent d'ouest : le vent bute contre la paroi et glisse le long d'elle.
export function localWind(an, base, x, y) {
  const th = base.fromDeg * Math.PI / 180, ux = -Math.sin(th), uy = Math.cos(th), kn = base.kn;   // sens de soufflage
  const c = an.cliff, Wc = c.y1 - c.y0, Lw = an.Lw;
  let bx = ux * kn, by = uy * kn;
  const s = c.x - x;   // distance à l'ouest de la paroi
  if (s > 0 && s < Lw * 1.4) {
    if (ux < 0) {   // sous le vent : sillage
      const E = clamp(-ux, 0, 1), p = (y - an.yc) - s * (uy / Math.abs(ux)), edge = Wc / 2 + 25;
      const k = E * Math.pow(Math.max(0, 1 - s / Lw), 1.1) * sstep(0, 1, 1.25 * (1 - (Math.abs(p) / edge) ** 2));
      const tx = -uy, ty = ux, sg = Math.tanh(p / 25);
      bx = (ux * (1 - 1.7 * k) + tx * sg * 0.95 * k) * kn; by = (uy * (1 - 1.7 * k) + ty * sg * 0.95 * k) * kn;
      const m = Math.hypot(bx, by), want = kn * (1 - 0.55 * k); if (m > 1e-6) { bx *= want / m; by *= want / m; }
    } else if (y > c.y0 - 40 && y < c.y1 + 40) {   // au vent : déviation le long de la paroi
      const k = E_(ux) * Math.pow(Math.max(0, 1 - s / 90), 1.5), sg = y > an.yc ? 1 : -1;
      bx = (ux * (1 - k) ) * kn; by = (uy * (1 - k) + sg * k * Math.abs(ux)) * kn;
      const m = Math.hypot(bx, by); if (m > 1e-6) { const want = kn * (1 - 0.5 * k); bx *= want / m; by *= want / m; }
    }
  }
  const kn2 = Math.hypot(bx, by);
  return { kn: kn2, fromDeg: ((Math.atan2(-bx, by) * 180 / Math.PI) % 360 + 360) % 360, gust: base.gust, lull: base.lull };
}
const E_ = ux => clamp(ux, 0, 1);
// cap (rad, 0 = est, π/2 = sud) d'un bateau étrave au vent
export const headWindOf = fromDeg => { const th = fromDeg * Math.PI / 180; return Math.atan2(-Math.cos(th), Math.sin(th)); };

// ---------- chaîne ----------
export function createAnchor() { return { len: 0, down: false, ax: 0, ay: 0, set: false, setT: 0, Th: 0, hold: 0, dragging: false, lb: 0, taut: false, scope: 0, depth: 0, X: 0, H: 0, held: 0, drag: 0 }; }

// forme et tension horizontale pour une longueur de chaîne len, une distance horizontale X étrave–ancre et une hauteur H = fond → écubier
export function chainGeom(len, X, H) {
  const D = Math.hypot(X, H);
  if (len <= D + 1e-6) return { kind: 'taut', lb: 0, Th: 4000 + 60000 * (D - len) };
  if (len - X > H) return { kind: 'pile', lb: len - H, Th: 0 };   // bateau presque à la verticale de l'ancre : chaîne en tas au fond
  {   // caténaire tangente au fond : S = longueur suspendue, hx(S) = son étendue horizontale ; len − X = S − hx(S) <= H
    const hx = S => { const a = (S * S - H * H) / (2 * H); return a <= 1e-9 ? 0 : a * Math.acosh(1 + H / a); };
    if (len - hx(len) <= len - X) {   // assez de chaîne pour que la caténaire touche le fond
      let lo = H, hi = len;
      for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; (m - hx(m) > len - X) ? lo = m : hi = m; }
      const S = (lo + hi) / 2, a = (S * S - H * H) / (2 * H);
      return { kind: 'cat', S, a, lb: Math.max(0, len - S), Th: W_CHAIN * a };
    }
  }
  const dl = Math.max(1e-3, len - D), sag = Math.sqrt(3 * D * dl / 8);   // chaîne décollée du fond, creux parabolique
  return { kind: 'par', sag, lb: 0, Th: clamp(W_CHAIN * D * D / (8 * Math.max(sag, 0.05)), 0, 30000) };
}
// points du profil (d : distance à partir de l'ancre, z : hauteur au-dessus du fond), du fond à l'écubier
export function chainProfile(len, X, H, n = 36) {
  const g = chainGeom(len, X, H), pts = [];
  if (g.kind === 'taut') { for (let i = 0; i <= n; i++) pts.push({ d: X * i / n, z: H * i / n }); }
  else if (g.kind === 'cat') {
    pts.push({ d: 0, z: 0 }); pts.push({ d: g.lb, z: 0 });
    for (let i = 1; i <= n; i++) { const s = g.S * i / n, d = g.lb + g.a * Math.asinh(s / g.a), z = Math.sqrt(g.a * g.a + s * s) - g.a; pts.push({ d, z }); }
    const last = pts[pts.length - 1]; const f = X / Math.max(1e-6, last.d); for (const p of pts) p.d *= f;   // recale sur la distance réelle
  } else if (g.kind === 'pile') { for (let i = 0; i <= 14; i++) pts.push({ d: Math.max(0, X - 1.5) * i / 14, z: i % 2 ? 0.45 : 0 }); for (let i = 1; i <= 8; i++) pts.push({ d: X - 1.5 + 1.5 * i / 8, z: H * i / 8 }); }
  else for (let i = 0; i <= n; i++) { const t = i / n; pts.push({ d: X * t, z: Math.max(0, H * t - g.sag * 4 * t * (1 - t)) }); }
  return { g, pts };
}
// tenue de l'ancre : dépend de la portée (longueur de chaîne / hauteur), très faible tant qu'elle n'est pas crochée
export function holding(p, scope, set) { const sf = clamp((scope - 1.4) / 3.6, 0.06, 1); return Math.max(1200, 0.9 * p.m) * Math.pow(sf, 1.3) * (set ? 1 : 0.4); }

// un pas : renvoie la force horizontale (monde) exercée par la chaîne sur l'étrave, et met à jour l'état. ctl : +1 filer, −1 remonter
export function stepAnchor(a, s, p, an, dt, ctl) {
  const L = p.boat.loa, hb = fairleadH(L), c = Math.cos(s.h), sn = Math.sin(s.h), bx = s.x + c * L * 0.48, by = s.y + sn * L * 0.48, depth = depthAt(an, bx), H = depth + hb;
  a.depth = depth; a.H = H;
  // guindeau : filer vite (chaîne libre), relever lentement et moins vite sous charge
  if (ctl > 0) a.len = Math.min(120, a.len + 2.0 * dt);
  else if (ctl < 0 && a.len > 0) a.len = Math.max(0, a.len - 0.35 * dt * clamp(1 - a.Th / 6000, 0.12, 1));
  if (!a.down && a.len >= H) { a.down = true; a.ax = bx; a.ay = by; a.set = false; a.setT = 0; a.dragging = false; }
  if (a.down && a.len < H * 0.92) { a.down = false; a.set = false; a.Th = 0; a.dragging = false; }
  a.fx = a.fy = 0; a.taut = false; a.lb = 0;
  if (!a.down) { a.Th = 0; a.scope = a.len / H; return a; }
  const dx = a.ax - bx, dy = a.ay - by, X = Math.max(0.01, Math.hypot(dx, dy)), ux = dx / X, uy = dy / X;
  a.X = X; a.scope = a.len / H;
  const g = chainGeom(a.len, X, H); a.lb = g.lb; a.taut = g.kind === 'taut';
  let Th = g.Th;
  const vx = s.u * c - s.v * sn, vy = s.u * sn + s.v * c, vAway = -(vx * ux + vy * uy);
  if (a.taut && vAway > 0) Th += 6000 * vAway;   // amortit le rappel de chaîne
  a.Th = Th; a.hold = holding(p, a.scope, a.set);
  if (Th > 200) a.setT += dt; else a.setT = Math.max(0, a.setT - dt);
  if (!a.set && a.setT > 2.5) a.set = true;   // l'ancre « croche » après quelques secondes de traction
  if (Th > a.hold) {   // elle chasse : l'ancre glisse vers le bateau
    const sp = clamp(0.25 + 1.6 * (Th / a.hold - 1), 0.25, 2.5); a.ax -= ux * sp * dt; a.ay -= uy * sp * dt; a.dragging = true; a.set = false; a.setT = 0; a.drag += sp * dt;
  } else if (Th < a.hold * 0.85) a.dragging = false;
  a.fx = ux * Th; a.fy = uy * Th; a.bx = bx; a.by = by;
  return a;
}

// ---------- bateaux au mouillage ----------
const DENS = [   // zones de densité différente le long de la falaise
  { id: 'dense', name: 'dense', y0: 0.00, y1: 0.30, gap: 36, n: 5 },
  { id: 'moyenne', name: 'moyenne', y0: 0.30, y1: 0.64, gap: 66, n: 4 },
  { id: 'clairsemee', name: 'clairsemée', y0: 0.64, y1: 1.00, gap: 100, n: 3 },
];
export const ANCHOR_ZONES = DENS;
export function createFleet(an, seed = 1) {
  let st = (seed * 2654435761) >>> 0; const rng = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const boats = [], pool = [...SAILBOATS, ...CATS], span = an.y1 - an.y0; let id = 1;
  for (const z of DENS) {
    let tries = 0, got = 0; const ya = an.y0 + z.y0 * span, yb = an.y0 + z.y1 * span;
    while (got < z.n && tries++ < 400) {
      const bt = pool[Math.floor(rng() * pool.length)], x = an.x0 + 40 + rng() * (an.x1 - an.x0 - 40), y = ya + 15 + rng() * (yb - ya - 30);
      const depth = depthAt(an, x), H = depth + fairleadH(bt.loa), len = clamp((3.6 + rng() * 1.2) * H, 20, 48), r = Math.sqrt(Math.max(1, len * len - H * H)) * 0.8;
      if (x + r + bt.loa / 2 > an.cliff.x - 25) continue;
      if (boats.some(o => Math.hypot(o.ax - x, o.ay - y) < Math.min(z.gap, o.gap))) continue;
      const p = makeParams(bt, {}); st ^= 0;
      boats.push({ id: id++, kind: 'bateau', boat: bt, p, ax: x, ay: y, r, len, x: x - r, y, h: 0, hs: 0, vx: 0, vy: 0, w: 0, fx: 0, fy: 0, n: 0, R: Math.hypot(p.L / 2, bt.beam / 2), L: p.L, B: bt.beam, ph: rng() * 6.28, per: 6 + rng() * 5, zone: z.id, gap: z.gap, hCur: null, tag: 'mouillage' });
      got++;
    }
  }
  return { boats, rng };
}
// un pas : chaque bateau pivote autour de son ancre, étrave au vent local (avec un peu d'embardée)
export function stepFleet(fl, an, baseWind, t, dt) {
  for (const b of fl.boats) {
    const wl = localWind(an, baseWind(b.x, b.y), b.x, b.y), tgt = headWindOf(wl.fromDeg), calm = clamp(wl.kn / 6, 0.15, 1);
    if (b.hCur === null) b.hCur = tgt;
    const e = Math.atan2(Math.sin(tgt - b.hCur), Math.cos(tgt - b.hCur));
    b.hs += (e * 0.35 * calm - b.hs) * Math.min(1, dt / 4);   // vitesse de rotation lissée
    const sheer = 0.16 * clamp(wl.kn / 12, 0.1, 1) * Math.cos(t * 6.283 / b.per + b.ph) * 6.283 / b.per;
    const w = b.hs + sheer * 0.5; b.hCur += w * dt;
    const px = b.x, py = b.y, rr = b.r * (0.5 + 0.5 * clamp(wl.kn / 9, 0, 1));   // peu de vent : chaîne molle, bateau près de l'ancre
    b.h = b.hCur; b.x = b.ax - rr * Math.cos(b.h); b.y = b.ay - rr * Math.sin(b.h);
    b.vx = (b.x - px) / dt; b.vy = (b.y - py) / dt; b.w = w; b.fx = b.fy = b.n = 0;
    if (!Number.isFinite(b.vx) || Math.abs(b.vx) > 5) b.vx = b.vy = 0;
  }
}
