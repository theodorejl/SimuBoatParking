// Monde dynamique autour du joueur : bateaux amarrés (tenus par leurs amarres élastiques) et bouées (sur chaîne).
// Ils subissent le vent local, l'eau, les chocs du bateau du joueur, et reviennent à leur place.
import { makeParams, RHO_W, RHO_A } from './boats.js';
import { windAt, windVector } from './wind.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createDyn(layout) {
  const boats = layout.moored.map((m, i) => {
    const p = makeParams(m.boat, {});
    const b = {
      i, kind: 'bateau', boat: m.boat, p, x: m.x, y: m.y, h: m.h, vx: 0, vy: 0, w: 0, x0: m.x, y0: m.y, h0: m.h,
      fx: 0, fy: 0, n: 0, mEff: p.m * 1.4, Ieff: p.Izt, kLine: p.m * 2.0,
      R: Math.hypot(p.L / 2, m.boat.beam / 2), lines: (m.anchors || []).map(a => ({ ...a, T: 0 })), colors: m.colors,
    };
    b.cLine = 2 * 0.35 * Math.sqrt(b.kLine * b.mEff);
    const c = Math.cos(b.h), s = Math.sin(b.h);
    for (const ln of b.lines) {
      const px = b.x + ln.lx * c - ln.ly * s, py = b.y + ln.lx * s + ln.ly * c;
      ln.L0 = Math.hypot(ln.ax - px, ln.ay - py) + (ln.slack ?? 0.12);
    }
    const pad = b.R + 2;
    b.near = layout.obstacles.filter(o => o.x1 > b.x - pad && o.x0 < b.x + pad && o.y1 > b.y - pad && o.y0 < b.y + pad);
    return b;
  });
  const buoys = (layout.buoys || []).map((q, i) => ({ i, kind: 'bouee', type: q.type, x: q.x, y: q.y, vx: 0, vy: 0, ax: q.x, ay: q.y, fx: 0, fy: 0, r: q.r ?? 0.5, m: q.m ?? 150, L0: 0.8, hitT: 0 }));
  return { boats, buoys };
}

function staticContacts(px, py, r, vpx, vpy, near, k, c, apply) {
  for (const o of near) {
    if (px < o.x0 - r || px > o.x1 + r || py < o.y0 - r || py > o.y1 + r) continue;
    const qx = clamp(px, o.x0, o.x1), qy = clamp(py, o.y0, o.y1);
    const dx = px - qx, dy = py - qy, d = Math.hypot(dx, dy);
    if (d < 1e-6 || d >= r) continue;
    const nx = dx / d, ny = dy / d, pen = r - d, vn = vpx * nx + vpy * ny;
    const Fn = Math.max(0, k * pen + (vn < 0 ? -vn * c : 0));
    const vt = -vpx * ny + vpy * nx, Ft = -clamp(vt * 4000, -0.3 * Fn, 0.3 * Fn);
    apply(Fn * nx - Ft * ny, Fn * ny + Ft * nx);
  }
}

function stepBoat(b, wind, dt) {
  const p = b.p, c = Math.cos(b.h), s = Math.sin(b.h);
  const u = b.vx * c + b.vy * s, v = -b.vx * s + b.vy * c;
  // eau (traînée + amortissement) dans le repère du bateau
  let fxb = -p.Cx * u * Math.abs(u) - p.m * 0.06 * u;
  let fyb = -p.Cq * v * Math.abs(v) - p.m * 0.35 * v;
  let n = -p.Izt * 0.25 * b.w - p.Cq * 0.02 * p.L * p.L * p.L * b.w * Math.abs(b.w);
  // vent local
  const wv = windVector(windAt(wind, b.x, b.y));
  const ax = wv.x * c + wv.y * s - u, ay = -wv.x * s + wv.y * c - v, q = 0.5 * RHO_A * Math.hypot(ax, ay);
  const wfy = q * 1.2 * p.Alat * ay;
  fxb += q * 0.8 * p.Afront * ax; fyb += wfy; n += p.xCE * wfy;
  b.windFy = wfy;
  let fx = fxb * c - fyb * s + b.fx, fy = fxb * s + fyb * c + b.fy; n += b.n;
  // amarres : ne travaillent qu'en tension
  for (const ln of b.lines) {
    const rx = ln.lx * c - ln.ly * s, ry = ln.lx * s + ln.ly * c;
    const dx = ln.ax - (b.x + rx), dy = ln.ay - (b.y + ry), d = Math.hypot(dx, dy);
    ln.d = d; const ext = d - ln.L0;
    if (ext <= 0 || d < 1e-6) { ln.T = 0; continue; }
    const nx = dx / d, ny = dy / d, vpx = b.vx - b.w * ry, vpy = b.vy + b.w * rx;
    const T = Math.max(0, b.kLine * ext - b.cLine * (vpx * nx + vpy * ny));
    ln.T = T; fx += T * nx; fy += T * ny; n += rx * T * ny - ry * T * nx;
  }
  // contacts avec catways / pontons (défenses)
  const kC = p.m * 25, cC = 2 * 0.5 * Math.sqrt(kC * p.m);
  for (const cc of p.circles) {
    const rx = cc.x * c, ry = cc.x * s;
    staticContacts(b.x + rx, b.y + ry, cc.r, b.vx - b.w * ry, b.vy + b.w * rx, b.near, kC, cC, (Fx, Fy) => { fx += Fx; fy += Fy; n += rx * Fy - ry * Fx; });
  }
  b.vx += fx / b.mEff * dt; b.vy += fy / b.mEff * dt; b.w += n / b.Ieff * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.w * dt;
  b.fx = b.fy = b.n = 0;
}

function stepBuoy(q, dt) {
  const sp = Math.hypot(q.vx, q.vy), Cd = 0.5 * RHO_W * 1.0 * (2 * q.r * 0.7);
  let fx = -Cd * sp * q.vx - q.m * 0.8 * q.vx + q.fx, fy = -Cd * sp * q.vy - q.m * 0.8 * q.vy + q.fy;
  const dx = q.ax - q.x, dy = q.ay - q.y, d = Math.hypot(dx, dy);
  if (d > q.L0) { const T = 4000 * (d - q.L0); fx += T * dx / d; fy += T * dy / d; }
  q.vx += fx / (q.m * 1.5) * dt; q.vy += fy / (q.m * 1.5) * dt;
  q.x += q.vx * dt; q.y += q.vy * dt; q.fx = q.fy = 0;
  if (q.hitT > 0) q.hitT -= dt;
}

export function stepDyn(dyn, wind, dt) {
  for (const b of dyn.boats) stepBoat(b, wind, dt);
  for (const q of dyn.buoys) stepBuoy(q, dt);
}
