// Physique 3 DDL (cavalement u, dérive v, lacet r) — pas de temps fixe. Aucune dépendance à Three.js.
// Repère : X est, Y sud (carte, nord en haut). Cap h : avant = (cos h, sin h), tribord = (-sin h, cos h).
// r > 0 = le bateau tourne vers tribord. Corps : x avant, y tribord.
import { RHO_W, RHO_A } from './boats.js';

export function createState(p, x, y, h) {
  return {
    x, y, h, u: 0, v: 0, r: 0,
    wheel: 0, rudder: 0, lever: 0, blockDir: 0, steerHold: 0,
    n: 0.3, gear: 0, shiftT: 0, open: p.prop === 'fixed' ? 1 : 0.5,
    T: 0, rudFy: 0, windFy: 0, windFx: 0,
    inContact: new Set(), events: [], hits: 0, maxImpact: 0, contactNow: false,
  };
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sgn = x => (x >= 0 ? 1 : -1);

function CL(alpha, rev) {
  const a = Math.abs(alpha), as = 0.42, k = 3.2;
  const c = a < as ? k * a : k * as * (1 - 0.35 * Math.min((a - as) / 0.4, 1));
  return Math.sign(alpha) * c * (rev ? 0.6 : 1);
}

function rudderForces(s, p, T, out) {
  let Fx = 0, Fy = 0, N = 0;
  const uu = Math.max(s.u, 0);
  const dv = T > 0 ? p.washK * (Math.sqrt(uu * uu + 2 * T / (RHO_W * p.Ad)) - uu) : 0;
  for (const rd of p.rudders) {
    const up = s.u - s.r * rd.y, vq = s.v + s.r * rd.x;
    const flow = fw => {
      const ua2 = (1 - fw) * up * Math.abs(up) + fw * (up + dv) * Math.abs(up + dv);
      const Ua = Math.sign(ua2) * Math.sqrt(Math.abs(ua2));
      const sg = Ua >= 0 ? 1 : -1;
      const alpha = s.rudder * sg + Math.atan2(vq, Math.abs(Ua) + 0.02);
      const cl = CL(alpha, sg < 0);
      const q = 0.5 * RHO_W * (Ua * Ua + vq * vq);
      return { fy: -cl * q * rd.A, fx: -sg * (0.015 + 0.12 * cl * cl) * q * rd.A };
    };
    const full = flow(rd.fw), pure = flow(0);
    const lim = 0.75 * Math.abs(T) * (rd.A / p.rudders.reduce((a, b) => a + b.A, 0));
    const fy = pure.fy + clamp(full.fy - pure.fy, -lim, lim);
    const fx = pure.fx + clamp(full.fx - pure.fx, -lim, lim);
    Fx += fx; Fy += fy; N += rd.x * fy - rd.y * fx;
  }
  out.Fx += Fx; out.Fy += Fy; out.N += N; s.rudFy = Fy;
}

function windForces(s, p, wv, out) {
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  const ax = wv.x * c + wv.y * sn, ay = -wv.x * sn + wv.y * c;   // air dans le repère bateau
  const rx = ax - s.u, ry = ay - s.v, V = Math.hypot(rx, ry);
  const q = 0.5 * RHO_A * V;
  const Fx = q * 0.8 * p.Afront * rx, Fy = q * 1.2 * p.Alat * ry;
  out.Fx += Fx; out.Fy += Fy; out.N += p.xCE * Fy;
  s.windFx = Fx; s.windFy = Fy;
}

function hullForces(s, p, out, gearNeutral) {
  const { xs, ws } = p.strips;
  const cu = Math.abs(s.u);
  let Fy = 0, N = 0;
  for (let i = 0; i < xs.length; i++) {
    const vi = s.v + s.r * xs[i];
    const f = -ws[i] * (p.Cq * Math.abs(vi) * vi + p.Kl * (0.4 + cu) * vi);
    Fy += f; N += xs[i] * f;
  }
  const extra = (gearNeutral && p.prop === 'fixed') ? 0.1 : 0;
  out.Fx += -(p.Cx * (1 + extra)) * s.u * cu - p.Rlin * s.u;
  out.Fy += Fy; out.N += N;
}

function propForces(s, p, out) {
  // levier -> régime / marche
  const l = s.lever, al = Math.abs(l);
  const want = al < 0.05 ? 0 : sgn(l);
  if (want !== s.gear) {
    if (s.gear !== 0) { s.gear = 0; s.shiftT = 0.7; }
    else if (s.shiftT <= 0) s.gear = want;
  }
  const nTarget = 0.3 + 0.7 * (al < 0.05 ? 0 : al);
  const rate = nTarget > s.n ? 1 / 1.4 : 1 / 0.9;
  s.n += clamp(nTarget - s.n, -rate * s.dt, rate * s.dt);
  // hélice repliable
  if (p.prop === 'folding') {
    if (s.gear === 0 && s.u > 1.5) s.open = Math.max(0, s.open - s.dt);
    else if (s.gear !== 0) s.open = Math.min(1, s.open + s.dt * (s.gear < 0 ? 1.0 : 2.5));
  }
  let T = 0;
  if (s.gear !== 0 && s.shiftT <= 0) {
    const g = s.gear, eff = (g > 0 ? p.effFwd : p.effRev) * (p.prop === 'fixed' ? 1 : 0.3 + 0.7 * s.open);
    const f = g > 0 ? clamp(1 - s.u / p.vpitch, 0, 1) : (s.u > 0 ? 0.7 : clamp(1 + s.u / p.vpitch, 0, 1));
    T = g * p.T0 * eff * s.n * s.n * f;
  }
  s.T = T;
  out.Fx += T;
  // effet d'hélice (transversal), fort en marche arrière et à faible vitesse d'eau
  if (T !== 0) {
    const fade = 1 / (1 + Math.pow(Math.abs(s.u) / 1.0, 2));
    // hélice à droite : marche AR -> poupe à bâbord (Fy<0) ; marche AV -> poupe à tribord (faible)
    const Fy = p.handed * (T < 0 ? -1 : 0.25) * p.walk * Math.abs(T) * fade;
    out.Fy += Fy; out.N += p.xProp * Fy;
  }
}

function collide(s, p, obstacles, out, dyn) {
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  const now = new Set();
  const kN = p.m * 70, ceff = 2 * 0.5 * Math.sqrt(kN * p.m / p.circles.length * 2);
  const vx = s.u * c - s.v * sn, vy = s.u * sn + s.v * c;
  const apply = (ci, fwx, fwy) => {           // force monde appliquée au cercle ci du joueur
    const cc = p.circles[ci], fxb = fwx * c + fwy * sn, fyb = -fwx * sn + fwy * c;
    out.Fx += fxb; out.Fy += fyb; out.N += cc.x * fyb - cc.y * fxb;
  };
  const hit = (key, vn, kind, x, y) => {
    now.add(key);
    if (!s.inContact.has(key) && vn < -0.12) {
      s.events.push({ speed: -vn, kind, x, y });
      if (-vn > s.maxImpact) s.maxImpact = -vn;
      if (-vn > 0.35) s.hits++;
    }
  };
  const P = p.circles.map(cc => {
    const rx = cc.x * c - cc.y * sn, ry = cc.x * sn + cc.y * c;
    return { r: cc.r, px: s.x + rx, py: s.y + ry, vx: vx - s.r * ry, vy: vy + s.r * rx };
  });
  // obstacles fixes (pontons, catways, quais, digue)
  for (let ci = 0; ci < P.length; ci++) {
    const { r, px, py, vx: cvx, vy: cvy } = P[ci];
    for (let oi = 0; oi < obstacles.length; oi++) {
      const o = obstacles[oi];
      if (px < o.x0 - r || px > o.x1 + r || py < o.y0 - r || py > o.y1 + r) continue;
      const qx = clamp(px, o.x0, o.x1), qy = clamp(py, o.y0, o.y1);
      const dx = px - qx, dy = py - qy, d = Math.hypot(dx, dy);
      let nx, ny, pen;
      if (d > 1e-6) { nx = dx / d; ny = dy / d; pen = r - d; }
      else { // centre à l'intérieur : sortir par la face la plus proche
        const dl = px - o.x0, dr = o.x1 - px, dt = py - o.y0, db = o.y1 - py, m = Math.min(dl, dr, dt, db);
        if (m === dl) { nx = -1; ny = 0; } else if (m === dr) { nx = 1; ny = 0; } else if (m === dt) { nx = 0; ny = -1; } else { nx = 0; ny = 1; }
        pen = r + m;
      }
      if (pen <= 0) continue;
      const vn = cvx * nx + cvy * ny;
      const Fn = Math.max(0, kN / p.circles.length * 2 * pen + (vn < 0 ? -vn * ceff : 0));
      const vt = -cvx * ny + cvy * nx, Ft = -clamp(vt * 8000, -0.3 * Fn, 0.3 * Fn);
      apply(ci, Fn * nx - Ft * ny, Fn * ny + Ft * nx);
      hit(oi * 16 + ci, vn, o.kind || 'obstacle', px - nx * r, py - ny * r);
    }
  }
  // corps dynamiques : bateaux amarrés (défenses) et bouées — action / réaction
  if (dyn) {
    const bodies = [...dyn.boats, ...dyn.buoys];
    for (let bi = 0; bi < bodies.length; bi++) {
      const b = bodies[bi], isBoat = b.kind === 'bateau';
      const reach = p.L / 2 + (isBoat ? b.R : b.r) + 1;
      if ((b.x - s.x) ** 2 + (b.y - s.y) ** 2 > reach * reach) continue;
      const mB = isBoat ? b.p.m : b.m, mred = p.m * mB / (p.m + mB);
      const kF = isBoat ? 60000 : 20000, cF = 2 * 0.45 * Math.sqrt(kF * mred);
      const cb = Math.cos(isBoat ? b.h : 0), sb = Math.sin(isBoat ? b.h : 0);
      const bc = isBoat ? b.p.circles : [{ x: 0, y: 0, r: b.r }];
      for (let cj = 0; cj < bc.length; cj++) {
        const q = bc[cj], qx = q.x * cb - q.y * sb, qy = q.x * sb + q.y * cb;
        const bx = b.x + qx, by = b.y + qy, w = isBoat ? b.w : 0;
        const bvx = b.vx - w * qy, bvy = b.vy + w * qx;
        for (let ci = 0; ci < P.length; ci++) {
          const C = P[ci], dx = C.px - bx, dy = C.py - by, d = Math.hypot(dx, dy), pen = C.r + q.r - d;
          if (pen <= 0 || d < 1e-6) continue;
          const nx = dx / d, ny = dy / d, rvx = C.vx - bvx, rvy = C.vy - bvy, vn = rvx * nx + rvy * ny;
          const Fn = Math.max(0, kF * pen + (vn < 0 ? -vn * cF : 0));
          const vt = -rvx * ny + rvy * nx, Ft = -clamp(vt * 3000, -0.2 * Fn, 0.2 * Fn);
          const fwx = Fn * nx - Ft * ny, fwy = Fn * ny + Ft * nx;
          apply(ci, fwx, fwy);
          b.fx -= fwx; b.fy -= fwy;
          if (isBoat) b.n += qx * (-fwy) - qy * (-fwx); else b.hitT = 1.2;
          hit(1e6 + bi * 1000 + cj * 16 + ci, vn, isBoat ? 'bateau' : 'bouée', bx + nx * q.r, by + ny * q.r);
        }
      }
    }
  }
  s.inContact = now; s.contactNow = now.size > 0;
}

// input: { steer: -1|0|1 (bâbord=-1/Q, tribord=+1/D), thr: -1|0|1 (haut=+1), center, neutral }
export function stepSim(s, p, inp, wv, obstacles, dt, dyn) {
  s.dt = dt;
  // --- roue : tourne tant que la touche est tenue, ne revient PAS au milieu ---
  if (inp.steer) { s.steerHold += dt; const rate = 45 + 90 * Math.min(s.steerHold / 1.5, 1); s.wheel = clamp(s.wheel + inp.steer * rate * dt, -p.wheelLock, p.wheelLock); }
  else s.steerHold = 0;
  if (inp.center) s.wheel = 0;
  const rt = s.wheel / p.wheelLock * p.rudderMax * Math.PI / 180;
  const rmax = 12 * Math.PI / 180 * dt;
  s.rudder += clamp(rt - s.rudder, -rmax, rmax);
  // --- manette : butée au point mort lors du changement de sens ---
  if (inp.neutral) { s.lever = 0; s.blockDir = 0; }
  if (inp.thr) {
    if (s.blockDir === inp.thr) { /* il faut relâcher puis réappuyer */ }
    else {
      const prev = s.lever;
      s.lever = clamp(s.lever + inp.thr * 0.4 * dt, -1, 1);
      if (prev * s.lever < 0) { s.lever = 0; s.blockDir = inp.thr; }
    }
  } else s.blockDir = 0;
  if (s.shiftT > 0) s.shiftT -= dt;

  const out = { Fx: 0, Fy: 0, N: 0 };
  propForces(s, p, out);
  hullForces(s, p, out, s.gear === 0);
  rudderForces(s, p, s.T, out);
  windForces(s, p, wv, out);
  collide(s, p, obstacles, out, dyn);

  const mx = p.mx, my = p.my;
  const du = (out.Fx + my * s.v * s.r) / mx;
  const dvv = (out.Fy - mx * s.u * s.r) / my;
  const dr = (out.N + (my - mx) * s.u * s.v) / p.Izt;
  s.u += du * dt; s.v += dvv * dt; s.r += dr * dt;
  // amortissement visqueux de rotation faible à l'arrêt (eau)
  s.r -= s.r * Math.min(1, 0.04 * dt);
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  s.x += (s.u * c - s.v * sn) * dt;
  s.y += (s.u * sn + s.v * c) * dt;
  s.h += s.r * dt;
  return s;
}
