// Parcours du multijoueur de SeaZen : des portes (deux bouées, un passage) à franchir dans l'ordre. Fonctions pures, sans three.js.
// Course : départ plein est, ligne droite, deux slaloms (sinusoïdes de plus en plus serrées) séparés de lignes droites, arrivée en ligne droite.
// Magali : une boucle de huit portes sur un cercle, parcourue en tournant tant que dure la partie.
export const GATE_W = 28;

// segment [a→b] coupé par le segment [c→d] ? renvoie le sens (produit scalaire du déplacement avec la direction de la porte) ou 0
export function crossing(ax, ay, bx, by, g) {
  const rx = bx - ax, ry = by - ay, sx = g.q.x - g.p.x, sy = g.q.y - g.p.y, den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return 0;
  const t = ((g.p.x - ax) * sy - (g.p.y - ay) * sx) / den, u = ((g.p.x - ax) * ry - (g.p.y - ay) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return 0;
  return rx * g.dir.x + ry * g.dir.y > 0 ? 1 : -1;
}
function gateAt(x, y, tx, ty, w = GATE_W) {
  const l = Math.hypot(tx, ty) || 1, dx = tx / l, dy = ty / l, nx = -dy, ny = dx;
  return { c: { x, y }, dir: { x: dx, y: dy }, p: { x: x + nx * w / 2, y: y + ny * w / 2 }, q: { x: x - nx * w / 2, y: y - ny * w / 2 }, w };
}

const SEGS = [{ k: 'str', len: 200, step: 100 }, { k: 'sla', len: 400, lam: 200, amp: 45 }, { k: 'str', len: 150, step: 75 }, { k: 'sla', len: 280, lam: 140, amp: 32 }, { k: 'str', len: 150, step: 75 }];
export function sinuous(x0 = 300, y0 = -300) {
  const gates = []; let s0 = 0;
  const off = (s) => { let o = 0, a = 0; for (const g of SEGS) { if (s >= a && s <= a + g.len) { if (g.k === 'sla') o = g.amp * Math.sin(2 * Math.PI * (s - a) / g.lam); return o; } a += g.len; } return 0; };
  const slope = (s) => (off(s + 0.5) - off(s - 0.5)) / 1;
  for (const g of SEGS) {
    const step = g.k === 'sla' ? g.lam / 4 : g.step, n = Math.round(g.len / step);
    for (let i = 1; i <= n; i++) { const s = s0 + i * step; gates.push(gateAt(x0 + s, y0 + off(s), 1, slope(s))); }
    s0 += g.len;
  }
  let L = 0, px = x0, py = y0; for (let s = 1; s <= s0; s++) { const x = x0 + s, y = y0 + off(s); L += Math.hypot(x - px, y - py); px = x; py = y; }
  const starts = (n) => Array.from({ length: n }, (_, i) => ({ x: x0 - 30, y: y0 + (i - (n - 1) / 2) * 11, h: 0 }));
  return { kind: 'course', gates, length: L, starts, centre: { x: x0 + s0 / 2, y: y0 }, laps: false };
}
// pas de bouée sur la ligne de départ : les portes sont décalées d'un demi-pas
export function loop(cx = 900, cy = -300, R = 260, n = 8) {
  const gates = []; for (let k = 1; k <= n; k++) { const th = -Math.PI / 2 + (k - 0.5) * 2 * Math.PI / n; gates.push(gateAt(cx + R * Math.cos(th), cy + R * Math.sin(th), -Math.sin(th), Math.cos(th), 34)); }
  // la porte est perpendiculaire au sens de marche : son segment est le rayon
  for (const g of gates) { const rx = g.c.x - cx, ry = g.c.y - cy, l = Math.hypot(rx, ry); g.p = { x: g.c.x + rx / l * 17, y: g.c.y + ry / l * 17 }; g.q = { x: g.c.x - rx / l * 17, y: g.c.y - ry / l * 17 }; }
  const starts = (m) => Array.from({ length: m }, (_, i) => ({ x: cx + (R + (i - (m - 1) / 2) * 11) * Math.cos(-Math.PI / 2 - 0.06), y: cy + (R + (i - (m - 1) / 2) * 11) * Math.sin(-Math.PI / 2 - 0.06), h: Math.atan2(Math.cos(-Math.PI / 2 - 0.06), -Math.sin(-Math.PI / 2 - 0.06)) }));
  return { kind: 'loop', gates, length: 2 * Math.PI * R, starts, centre: { x: cx, y: cy }, laps: true, R };
}
