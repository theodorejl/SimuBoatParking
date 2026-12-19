// Parcours du multijoueur de SeaZen : des portes (deux bouées, un passage) à franchir dans l'ordre. Fonctions pures, sans three.js.
// Course : départ plein est, ligne droite, deux slaloms (sinusoïdes, le second plus serré) séparés de lignes droites, arrivée en ligne droite.
// Rayon de virage mesuré du bateau : ≈ 17 m à 8 nd, 24 m à 11 nd, 36 m à 14 nd, 63 m à 19 nd : les slaloms se passent jusqu'à 17 nd environ (rayon de trajectoire visé ≈ 70 m), pas à 20 nd.
// Magali : un tour de cercle (6 portes, puis l'arrivée sur la ligne de départ) : ≈ 800 m, soit environ 2 min à une allure raisonnable.
export const GATE_W = 36;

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

const SEGS = [{ k: 'str', len: 70, step: 35 }, { k: 'sla', len: 225, lam: 180, amp: 42 }, { k: 'str', len: 35, step: 35 }, { k: 'sla', len: 160, lam: 160, amp: 32 }, { k: 'str', len: 35, step: 35 }, { k: 'sla', len: 180, lam: 240, amp: 50 }, { k: 'str', len: 50, step: 50 }];
// k : échelle du parcours (1 pour le moteur de base, 3 avec les 1 100 kW qui vont trois fois plus vite)
export function sinuous(x0 = 300, y0 = -300, k = 1) {
  const SG = SEGS.map(g => ({ ...g, len: g.len * k, step: g.step && g.step * k, lam: g.lam && g.lam * k, amp: g.amp && g.amp * k })), w = GATE_W * (1 + (k - 1) / 2);
  const gates = []; let s0 = 0;
  const off = (s) => { let o = 0, a = 0; for (const g of SG) { if (s >= a && s <= a + g.len) { if (g.k === 'sla') o = g.amp * Math.sin(2 * Math.PI * (s - a) / g.lam); return o; } a += g.len; } return 0; };
  const slope = (s) => (off(s + 0.5) - off(s - 0.5)) / 1;
  for (const g of SG) {
    const step = g.k === 'sla' ? g.lam / 4 : g.step, n = Math.round(g.len / step);
    for (let i = 1; i <= n; i++) { const s = s0 + i * step; gates.push(gateAt(x0 + s, y0 + off(s), 1, slope(s), w)); }
    s0 += g.len;
  }
  let L = 0, px = x0, py = y0; for (let s = 1; s <= s0; s += 0.5) { const x = x0 + s, y = y0 + off(s); L += Math.hypot(x - px, y - py); px = x; py = y; }
  // grille de départ : rangées de 4 bateaux de front, une rangée de plus 16 m derrière
  const starts = (n) => Array.from({ length: n }, (_, i) => { const row = Math.floor(i / 4), cols = Math.min(4, n - row * 4); return { x: x0 - 30 * k - row * 16 * k, y: y0 + (i % 4 - (cols - 1) / 2) * 11 * Math.min(k, 1.5), h: 0 }; });
  return { kind: 'course', gates, length: L, starts, centre: { x: x0 + s0 / 2, y: y0 }, laps: false };
}
// pas de bouée sur la ligne de départ : les portes sont décalées d'un demi-pas
export function loop(cx = 900, cy = -300, R = 130, n = 6) {
  const w = 34 * (1 + (R / 130 - 1) / 2);
  const gates = []; for (let k = 1; k <= n; k++) { const th = -Math.PI / 2 + (k - 0.5) * 2 * Math.PI / n; gates.push(gateAt(cx + R * Math.cos(th), cy + R * Math.sin(th), -Math.sin(th), Math.cos(th), 34)); }
  // la porte est perpendiculaire au sens de marche : son segment est le rayon
  for (const g of gates) { const rx = g.c.x - cx, ry = g.c.y - cy, l = Math.hypot(rx, ry); g.p = { x: g.c.x + rx / l * w / 2, y: g.c.y + ry / l * w / 2 }; g.q = { x: g.c.x - rx / l * w / 2, y: g.c.y - ry / l * w / 2 }; }
  { const th = -Math.PI / 2 + 2 * Math.PI, g = gateAt(cx + R * Math.cos(th), cy + R * Math.sin(th), -Math.sin(th), Math.cos(th), w); gates.push(g); }   // arrivée = ligne de départ
  const starts = (m) => Array.from({ length: m }, (_, i) => { const row = Math.floor(i / 4), cols = Math.min(4, m - row * 4), th = -Math.PI / 2 - 0.06 - row * 16 * (R / 130) / R, rr = R + (i % 4 - (cols - 1) / 2) * 11 * Math.min(R / 130, 1.5);
    return { x: cx + rr * Math.cos(th), y: cy + rr * Math.sin(th), h: Math.atan2(Math.cos(th), -Math.sin(th)) }; });
  return { kind: 'loop', gates, length: 2 * Math.PI * R, starts, centre: { x: cx, y: cy }, laps: false, R };
}
