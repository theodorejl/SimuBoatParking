// Amarres du joueur : 4 aussières (pointes avant bâbord / tribord, gardes arrière bâbord / tribord) que le joueur frappe sur des taquets
// du ponton, puis règle (lâche → tendue). Chaque aussière est un ressort qui ne travaille qu'en tension, avec un peu d'amortissement.
// Pure logique ; main.js gère la souris et le dessin.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FW = 0.5;   // largeur d'un catway (comme layout.js)

export const LINES = [
  { id: 'avb', n: 'Pointe avant bâbord', lx: 0.40, ly: -0.30 },
  { id: 'avt', n: 'Pointe avant tribord', lx: 0.40, ly: 0.30 },
  { id: 'arb', n: 'Garde arrière bâbord', lx: -0.44, ly: -0.42 },
  { id: 'art', n: 'Garde arrière tribord', lx: -0.44, ly: 0.42 },
];

// taquets autour d'une place (sur les deux catways et au pied de l'estacade) ou le long du ponton visiteur
export function cleatsOf(tgt) {
  const out = [];
  if (!tgt) return out;
  if (tgt.alongside) {
    const x0 = tgt.x - tgt.len / 2 - 2, x1 = tgt.x + tgt.len / 2 + 2;
    for (let x = x0, i = 0; x <= x1 + 1e-6; x += 2.4, i++) out.push({ id: 'Q' + i, x, y: (tgt.face ?? 138) + 0.15, z: 0.5 });
    return out;
  }
  const vx = -tgt.uy, vy = tgt.ux, lat = (tgt.clear + FW) / 2 - FW / 2 + 0.05;
  for (const side of [-1, 1]) for (const f of [0.12, 0.34, 0.56, 0.78, 0.96]) {
    const t = f * tgt.fl; out.push({ id: `${side < 0 ? 'b' : 't'}${Math.round(f * 100)}`, x: tgt.sx + tgt.ux * t + vx * side * lat, y: tgt.sy + tgt.uy * t + vy * side * lat, z: 0.5 });
  }
  for (const side of [-1, 1]) out.push({ id: `e${side < 0 ? 'b' : 't'}`, x: tgt.sx + vx * side * (tgt.clear / 2 - 0.3), y: tgt.sy + vy * side * (tgt.clear / 2 - 0.3), z: 0.5 });   // taquets de l'estacade, au fond de la place
  return out;
}

export function createMooring() { return { lines: LINES.map(l => ({ ...l, cleat: null, free: false, g: 0.3, d0: 0, len: 0, T: 0, d: 0 })) }; }
const lenOf = ln => ln.d0 + 1.0 - 1.15 * ln.g;   // g = 0 : 1 m de mou ; g = 1 : 15 cm trop courte (tendue)
export function boatPoint(s, p, ln) { const L = p.boat.loa, B = p.boat.beam, c = Math.cos(s.h), sn = Math.sin(s.h), lx = ln.lx * L, ly = ln.ly * B; return { x: s.x + lx * c - ly * sn, y: s.y + lx * sn + ly * c, lx, ly }; }
// free : amarre frappée avant que le bateau soit dans sa place. L'équipier la tient en main (aucun effort, la longueur suit) jusqu'à secure().
export function attach(m, id, cleat, s, p, free = false) { const ln = m.lines.find(l => l.id === id); if (!ln) return null; ln.free = free; const a = boatPoint(s, p, ln); ln.cleat = cleat; ln.d0 = Math.hypot(cleat.x - a.x, cleat.y - a.y); ln.len = lenOf(ln); return ln; }
export function detach(m, id) { const ln = m.lines.find(l => l.id === id); if (ln) { ln.cleat = null; ln.T = 0; } }
export function secure(m) { for (const ln of m.lines) ln.free = false; }
// avec s et p : le réglage reprend le mou depuis la distance actuelle au taquet
export function setTension(ln, g, s, p) {
  ln.g = clamp(g, 0, 1); if (!ln.cleat) return;
  if (s) { const a = boatPoint(s, p, ln); ln.d0 = Math.hypot(ln.cleat.x - a.x, ln.cleat.y - a.y); ln.free = false; }
  ln.len = lenOf(ln);
}

// forces de chaque aussière au point d'attache (repère monde), à passer à sim.js via s.exts
export function stepMooring(m, s, p) {
  const k = p.m * 1.5, c = 2 * 0.3 * Math.sqrt(k * p.m), out = [], cs = Math.cos(s.h), sn = Math.sin(s.h), vx = s.u * cs - s.v * sn, vy = s.u * sn + s.v * cs;
  for (const ln of m.lines) {
    if (!ln.cleat) { ln.T = 0; continue; }
    const a = boatPoint(s, p, ln), dx = ln.cleat.x - a.x, dy = ln.cleat.y - a.y, d = Math.max(1e-6, Math.hypot(dx, dy)), ux = dx / d, uy = dy / d;
    const pvx = vx - s.r * a.ly * cs - s.r * a.lx * sn, pvy = vy + s.r * a.lx * cs - s.r * a.ly * sn, away = -(pvx * ux + pvy * uy);
    ln.d = d; if (ln.free) { ln.d0 = d; ln.len = lenOf(ln); ln.T = 0; continue; }
    const ext = d - ln.len; let T = ext > 0 ? k * ext + (away > 0 ? c * away : 0) : 0; T = clamp(T, 0, 12 * p.m);
    ln.T = T; if (T > 0) out.push({ fx: ux * T, fy: uy * T, lx: a.lx, ly: a.ly });
  }
  return out;
}
export const tensionPct = (ln, p) => clamp(100 * ln.T / (0.08 * p.m * 9.81), 0, 999);

// jugement : toutes les aussières frappées et réglées (ni lâches ni trop raides), et le bateau tient en place
export function judge(m, p) {
  const hints = [];
  for (const ln of m.lines) {
    if (!ln.cleat) hints.push(`${ln.n} : à frapper`);
    else if (ln.g < 0.5) hints.push(`${ln.n} : trop lâche`);
    else if (ln.g > 0.96 || tensionPct(ln, p) > 90) hints.push(`${ln.n} : trop tendue`);
    else if (ln.d0 > 1.2 * p.boat.loa) hints.push(`${ln.n} : taquet trop loin`);
  }
  return { ok: hints.length === 0, hints, attached: m.lines.filter(l => l.cleat).length };
}
