// Physique 3 DDL (cavalement u, dérive v, lacet r) — pas de temps fixe. Aucune dépendance à Three.js.
// Repère : X est, Y sud (carte, nord en haut). Cap h : avant = (cos h, sin h), tribord = (-sin h, cos h).
// r > 0 = le bateau tourne vers tribord. Corps : x avant, y tribord.
import { waveDragFx } from './seaway.js';
import { RHO_W, RHO_A } from './boats.js';

export const LEVER_RATE = 1.04;   // course de la manette par seconde (0,4 à l'origine, 0,52 ensuite, puis × 2 : butée avant en moins d'une seconde)
export const HELM_K = 1.5;        // réactivité de la barre : roue et safran 50 % plus vifs qu'à l'origine
export const HELM_SENS = 3.6;     // sensibilité de la barre : safran par degré de roue × 3,6 par rapport à l'origine (1,8 puis × 2)
export const FENDER = 0.18;       // épaisseur d'un pare-battage gonflé (m) : écarte la coque du ponton

export function createState(p, x, y, h) {
  return {
    x, y, h, u: 0, v: 0, r: 0,
    wheel: 0, rudder: 0, lever: 0, steerHold: 0,
    n: p.nIdle ?? 0.3, gear: 0, shiftT: 0, open: p.prop === 'fixed' ? 1 : 0.5,
    T: 0, rudFy: 0, windFy: 0, windFx: 0,
    bt: 0, btF: 0, btHeat: 0, btCut: false,           // propulseur d'étrave : consigne réelle -1..1, force, échauffement
    fenders: [],                                      // pare-battages sortis : [{ side: ±1, x: position le long de la coque }]
    // catamaran : deux moteurs indépendants (0 = bâbord, 1 = tribord), chacun avec sa manette, son inverseur, son régime
    eng: p.twin ? p.engines.map(() => ({ lever: 0, n: p.nIdle ?? 0.3, gear: 0, shiftT: 0, open: p.prop === 'fixed' ? 1 : 0.5, T: 0 })) : null,
    inContact: new Set(), cN: new Map(), events: [], hits: 0, maxImpact: 0, contactNow: false,
  };
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sgn = x => (x >= 0 ? 1 : -1);
// met toutes les manettes à la même position (tests, réinitialisation)
export function setLevers(s, v) { s.lever = v; if (s.eng) for (const e of s.eng) e.lever = v; }

function CL(alpha, rev) {
  const a = Math.abs(alpha), as = 0.42, k = 3.2;
  const c = a < as ? k * a : k * as * (1 - 0.35 * Math.min((a - as) / 0.4, 1));
  return Math.sign(alpha) * c * (rev ? 0.6 : 1);
}

function rudderForces(s, p, T, out) {
  let Fx = 0, Fy = 0, N = 0;
  const uu = Math.max(s.u, 0), totA = p.rudders.reduce((a, b) => a + b.A, 0);
  for (const rd of p.rudders) {
    // catamaran : chaque safran est dans le flux de SON hélice
    const Tr = rd.eng !== undefined ? s.eng[rd.eng].T : T, share = rd.eng !== undefined ? 1 : rd.A / totA;
    const dv = Tr > 0 && p.washK > 0 ? p.washK * (Math.sqrt(uu * uu + 2 * Tr / (RHO_W * p.Ad)) - uu) : 0;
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
    const lim = 0.75 * Math.abs(Tr) * share;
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
  if (p.resist) out.Fx += -p.resist(s.u);                    // carène planante (semi-rigide)
  else {
    const extra = (gearNeutral && p.prop === 'fixed') ? 0.1 : 0;
    out.Fx += -(p.Cx * (1 + extra)) * s.u * cu - p.Rlin * s.u;
  }
  out.Fy += Fy; out.N += N;
}

// Un moteur : manette -> inverseur (passage par le point mort) -> régime -> poussée. e = s (monomoteur) ou s.eng[i].
function engineThrust(e, s, p) {
  const l = e.lever, al = Math.abs(l);
  const want = al < 0.05 ? 0 : sgn(l);
  if (want !== e.gear) {
    if (e.gear !== 0) { e.gear = 0; e.shiftT = p.shiftTime ?? 0.7; }
    else if (e.shiftT <= 0) e.gear = want;
  }
  const n0 = p.nIdle ?? 0.3;
  const nTarget = n0 + (1 - n0) * (al < 0.05 ? 0 : al);
  const rate = nTarget > e.n ? 1 / (p.spoolUp ?? 1.4) : 1 / (p.spoolDown ?? 0.9);
  e.n += clamp(nTarget - e.n, -rate * s.dt, rate * s.dt);
  // hélice repliable
  if (p.prop === 'folding') {
    if (e.gear === 0 && s.u > 1.5) e.open = Math.max(0, e.open - s.dt);
    else if (e.gear !== 0) e.open = Math.min(1, e.open + s.dt * (e.gear < 0 ? 1.0 : 2.5));
  }
  let T = 0;
  if (e.gear !== 0 && e.shiftT <= 0) {
    const g = e.gear, eff = (g > 0 ? p.effFwd : p.effRev) * (p.prop === 'fixed' ? 1 : 0.3 + 0.7 * e.open);
    const f = g > 0 ? clamp(1 - s.u / p.vpitch, 0, 1) : (s.u > 0 ? 0.7 : clamp(1 - (s.u / p.vRev) ** 2, 0, 1));   // en arrière la poussée s'annule à vRev
    T = g * p.T0 * eff * e.n * e.n * f;
  }
  e.T = T;
  return T;
}
// Catamaran : deux hélices écartées de ±y -> moment de lacet -y·T (bâbord en avant : l'étrave part sur tribord).
// Hélices à pas contraires (tournant vers l'extérieur) : l'effet de pas de chacune agit à l'arrière.
function twinPropForces(s, p, out) {
  const fade = 1 / (1 + Math.pow(Math.abs(s.u) / 1.0, 2));
  let Ts = 0;
  p.engines.forEach((E, i) => {
    const T = engineThrust(s.eng[i], s, p); Ts += T;
    out.Fx += T; out.N += -E.y * T;
    if (T !== 0) { const Fy = E.handed * (T < 0 ? -1 : 0.25) * p.walk * Math.abs(T) * fade; out.Fy += Fy; out.N += p.xProp * Fy; }
  });
  // résumé pour l'affichage (le détail par moteur est dans s.eng)
  const [a, b] = s.eng;
  s.T = Ts; s.lever = (a.lever + b.lever) / 2; s.n = Math.max(a.n, b.n); s.gear = a.gear || b.gear; s.shiftT = Math.max(a.shiftT, b.shiftT);
}
function propForces(s, p, out) {
  if (p.twin) return twinPropForces(s, p, out);
  const T = engineThrust(s, s, p);
  s.T = T;
  if (p.outboard) {
    // hors-bord : la poussée suit l'orientation du moteur (barre à tribord -> poupe poussée vers bâbord en avant,
    // vers tribord en arrière) — on gouverne aussi en marche arrière et à l'arrêt, dès qu'il y a de la poussée
    const fy = -T * Math.sin(s.rudder);
    out.Fx += T * Math.cos(s.rudder); out.Fy += fy; out.N += p.xProp * fy;
  } else out.Fx += T;
  // effet d'hélice (transversal), fort en marche arrière et à faible vitesse d'eau
  if (T !== 0) {
    const fade = 1 / (1 + Math.pow(Math.abs(s.u) / 1.0, 2));
    // hélice à droite : marche AR -> poupe à bâbord (Fy<0) ; marche AV -> poupe à tribord (faible)
    const Fy = p.handed * (T < 0 ? -1 : 0.25) * p.walk * Math.abs(T) * fade;
    out.Fy += Fy; out.N += p.xProp * Fy;
  }
}

// Propulseur d'étrave électrique : ~0,3 s pour monter en régime, perd l'essentiel de son effet au-delà de 2–3 nd,
// protection thermique (coupure après ~2 min 30 cumulées, réarmement une fois refroidi).
function bowThrusterForces(s, p, want, out) {
  if (s.btCut && s.btHeat < p.btHeatMax * 0.8) s.btCut = false;
  const target = s.btCut ? 0 : want;
  s.bt += clamp(target - s.bt, -s.dt / 0.3, s.dt / 0.3);
  const on = Math.abs(s.bt) > 0.05;
  s.btHeat = on ? s.btHeat + s.dt * Math.abs(s.bt) : Math.max(0, s.btHeat - s.dt * 0.25);
  if (s.btHeat > p.btHeatMax) s.btCut = true;
  const eff = 1 / (1 + Math.pow(s.u / 1.2, 2));
  const Fy = p.btT * s.bt * eff;
  s.btF = Fy; out.Fy += Fy; out.N += p.btX * Fy;
}

// Demi-largeur de la coque à l'abscisse x : bordé lissé (interpolation des sommets des cercles de collision),
// pas le festonnage entre cercles. 0 au-delà de l'étrave et du tableau.
export function hullHalfBeam(p, x) {
  if (p.halfBeam) return p.halfBeam(x);
  const cs = p.circles;
  if (x <= cs[0].x) return Math.max(0, cs[0].r - (cs[0].x - x));
  for (let i = 1; i < cs.length; i++) if (x <= cs[i].x) {
    const a = cs[i - 1], b = cs[i], t = (x - a.x) / (b.x - a.x);
    return Math.abs(a.y) + a.r + t * (Math.abs(b.y) + b.r - Math.abs(a.y) - a.r);
  }
  const l = cs[cs.length - 1]; return Math.max(0, l.r - (x - l.x));
}
const FENDER_R = 0.11, FENDER_K = 60000;   // pare-battage vu de dessus (rayon) et raideur initiale à l'écrasement (N/m), progressive
// un pare-battage se raidit fortement quand il est écrasé (air comprimé) : F = k·x·(1 + 4·(x / 0,6·épaisseur)²)
const fenderSpring = pen => FENDER_K * pen * (1 + 4 * (pen / (0.6 * FENDER)) ** 2);
// profondeur du centre au-delà de la face d'entrée (normale n) d'un rectangle
function depthIn(o, px, py, nx, ny) {
  if (Math.abs(nx) >= Math.abs(ny)) return nx < 0 ? px - o.x0 : o.x1 - px;
  return ny < 0 ? py - o.y0 : o.y1 - py;
}

// Contacts : cercles de coque + pare-battages sortis (petits corps souples qui dépassent de la coque de FENDER).
// Un pare-battage ne protège que là où il est : entre deux, ou à l'étrave, c'est la coque qui touche.
function collide(s, p, obstacles, out, dyn) {
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  const now = new Set();
  const nC = Math.min(p.circles.length, 7);   // raideur par cercle : celle d'une coque à 7 cercles (catamaran : 22 cercles)
  const kN = p.m * 70, ceff = 2 * 0.5 * Math.sqrt(kN * p.m / nC * 2);
  const vx = s.u * c - s.v * sn, vy = s.u * sn + s.v * c;
  const P = p.circles.map(cc => ({ bx: cc.x, by: cc.y, r: cc.r, fender: false }));
  for (const f of s.fenders) { const hb = hullHalfBeam(p, f.x); if (hb > 0.3) P.push({ bx: f.x, by: f.side * (hb + FENDER - FENDER_R), r: FENDER_R, fender: true }); }
  for (const C of P) {
    const rx = C.bx * c - C.by * sn, ry = C.bx * sn + C.by * c;
    C.px = s.x + rx; C.py = s.y + ry; C.vx = vx - s.r * ry; C.vy = vy + s.r * rx;
  }
  const apply = (C, fwx, fwy) => {            // force monde appliquée au point de contact C du joueur
    const fxb = fwx * c + fwy * sn, fyb = -fwx * sn + fwy * c;
    out.Fx += fxb; out.Fy += fyb; out.N += C.bx * fyb - C.by * fxb;
  };
  const hit = (key, vn, kind, x, y, pr) => {
    now.add(key);
    if (!s.inContact.has(key) && vn < -0.12) {
      s.events.push({ speed: -vn, kind, x, y, prot: pr });
      if (-vn > s.maxImpact) s.maxImpact = -vn;
      if (pr !== 'pare-battage' && -vn > (pr ? 0.9 : 0.35)) s.hits++;   // les flotteurs d'un semi-rigide encaissent un contact modéré
    }
  };
  const cFend = 2 * 0.6 * Math.sqrt(FENDER_K * p.m * 0.25);
  // obstacles fixes (pontons, catways, quais, digue)
  for (let ci = 0; ci < P.length; ci++) {
    const C = P[ci], r = C.r, px = C.px, py = C.py, pr = C.fender ? 'pare-battage' : p.softHull ? 'flotteur' : null;
    for (let oi = 0; oi < obstacles.length; oi++) {
      const o = obstacles[oi], key = oi * 32 + ci, n0 = s.cN.get(key);
      if (o.kind === 'limite') continue;   // bord de la zone de navigation : frein progressif (limitBrake), pas un mur
      if (!n0 && (px < o.x0 - r || px > o.x1 + r || py < o.y0 - r || py > o.y1 + r)) continue;
      const qx = clamp(px, o.x0, o.x1), qy = clamp(py, o.y0, o.y1);
      const dx = px - qx, dy = py - qy, d = Math.hypot(dx, dy);
      let nx, ny, dist, flipped = false;
      if (d > 1e-6) {
        nx = dx / d; ny = dy / d; dist = d;
        // traversée à grande vitesse : le centre est ressorti de l'autre côté -> on garde la face d'entrée
        if (n0 && nx * n0[0] + ny * n0[1] < 0) { nx = n0[0]; ny = n0[1]; dist = -depthIn(o, px, py, nx, ny); flipped = true; }
      } else if (n0) { nx = n0[0]; ny = n0[1]; dist = -depthIn(o, px, py, nx, ny); flipped = true; }
      else { // centre à l'intérieur sans historique : sortir par la face la plus proche
        const dl = px - o.x0, dr = o.x1 - px, dt = py - o.y0, db = o.y1 - py, m = Math.min(dl, dr, dt, db);
        if (m === dl) { nx = -1; ny = 0; } else if (m === dr) { nx = 1; ny = 0; } else if (m === dt) { nx = 0; ny = -1; } else { nx = 0; ny = 1; }
        dist = -m;
      }
      const pen = r - dist;
      if (pen <= 0) continue;
      if (!flipped) s.cN.set(key, [nx, ny]);
      const vn = C.vx * nx + C.vy * ny;
      const Fn = C.fender
        ? Math.max(0, fenderSpring(pen) + (vn < 0 ? -vn * cFend : 0))
        : Math.max(0, kN / nC * 2 * (pr ? 0.3 : 1) * pen + (vn < 0 ? -vn * ceff * (pr ? 0.8 : 1) : 0));
      const vt = -C.vx * ny + C.vy * nx, Ft = -clamp(vt * 8000, -0.3 * Fn, 0.3 * Fn);
      apply(C, Fn * nx - Ft * ny, Fn * ny + Ft * nx);
      hit(key, vn, o.kind || 'obstacle', px - nx * r, py - ny * r, pr);
    }
  }
  // corps dynamiques : bateaux amarrés (défenses) et bouées — action / réaction
  if (dyn) {
    const bodies = [...dyn.boats, ...dyn.buoys, ...(dyn.traffic || [])];
    for (let bi = 0; bi < bodies.length; bi++) {
      const b = bodies[bi], isBoat = b.kind === 'bateau';
      const reach = p.L / 2 + (isBoat ? b.R : b.r) + 1.5;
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
          const C = P[ci], key = 1e6 + bi * 1000 + cj * 32 + ci, n0 = s.cN.get(key);
          const pr = C.fender ? 'pare-battage' : p.softHull ? 'flotteur' : null;
          const dx = C.px - bx, dy = C.py - by, d = Math.hypot(dx, dy);
          if (!n0 && d >= C.r + q.r) continue;
          let nx, ny, dist, flipped = false;
          if (d > 1e-6) { nx = dx / d; ny = dy / d; dist = d; } else if (n0) { nx = n0[0]; ny = n0[1]; dist = 0; } else continue;
          if (n0 && nx * n0[0] + ny * n0[1] < 0) { nx = n0[0]; ny = n0[1]; dist = dx * nx + dy * ny; flipped = true; }
          const pen = C.r + q.r - dist;
          if (pen <= 0) continue;
          if (!flipped) s.cN.set(key, [nx, ny]);
          const rvx = C.vx - bvx, rvy = C.vy - bvy, vn = rvx * nx + rvy * ny;
          const Fn = Math.max(0, (C.fender ? Math.min(kF * pen, fenderSpring(pen)) : kF * (pr ? 0.6 : 1) * pen) + (vn < 0 ? -vn * cF : 0));
          const vt = -rvx * ny + rvy * nx, Ft = -clamp(vt * 3000, -0.2 * Fn, 0.2 * Fn);
          const fwx = Fn * nx - Ft * ny, fwy = Fn * ny + Ft * nx;
          apply(C, fwx, fwy);
          b.fx -= fwx; b.fy -= fwy;
          if (isBoat) b.n += qx * (-fwy) - qy * (-fwx); else b.hitT = 1.2;
          hit(key, vn, isBoat ? 'bateau' : 'bouée', bx + nx * q.r, by + ny * q.r, pr);
        }
      }
    }
  }
  for (const k of s.cN.keys()) if (!now.has(k)) s.cN.delete(k);
  s.inContact = now; s.contactNow = now.size > 0;
}

// Bord de la zone de navigation : pas un mur (à 120 nd un ressort renverrait le bateau en tête-à-queue) mais un frein
// progressif : la vitesse d'approche est limitée à √(2·a·écart), nulle au bord ; le glissement le long du bord reste libre.
export const LIM_DECEL = 6;   // m/s² : freinage de 120 nd sur ~315 m, imperceptible à 6 nd (0,8 m)
function limitBrake(s, p, obstacles) {
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  let vx = s.u * c - s.v * sn, vy = s.u * sn + s.v * c, touched = false;
  for (const o of obstacles) {
    if (o.kind !== 'limite') continue;
    const qx = clamp(s.x, o.x0, o.x1), qy = clamp(s.y, o.y0, o.y1);
    let nx = s.x - qx, ny = s.y - qy, d = Math.hypot(nx, ny);
    if (d > 1e-6) { nx /= d; ny /= d; }
    else {   // centre dans la bande interdite : sortir par la face la plus proche
      const dl = s.x - o.x0, dr = o.x1 - s.x, dtp = s.y - o.y0, db = o.y1 - s.y, m = Math.min(dl, dr, dtp, db);
      [nx, ny] = m === dl ? [-1, 0] : m === dr ? [1, 0] : m === dtp ? [0, -1] : [0, 1]; d = -m;
    }
    const gap = d - p.L / 2 - 0.5, vn = vx * nx + vy * ny, vIn = Math.sqrt(2 * LIM_DECEL * Math.max(0, gap));
    if (-vn > vIn) { const dv = -vn - vIn; vx += dv * nx; vy += dv * ny; touched = true; }
    if (gap < 0) { s.x -= gap * nx; s.y -= gap * ny; }
  }
  if (touched) { s.u = vx * c + vy * sn; s.v = -vx * sn + vy * c; }
}

// manette : course continue, sans cran au point mort (Espace remet la manette à zéro)
function leverInput(e, thr, dt) {
  if (thr) e.lever = clamp(e.lever + thr * LEVER_RATE * dt, -1, 1);
}

// input: { steer: -1|0|1 (bâbord=-1, tribord=+1), thr: -1|0|1 (haut=+1), thrP / thrS (catamaran : manette bâbord / tribord seule), center, neutral, bow: -1|0|1 }
export function stepSim(s, p, inp, wv, obstacles, dt, dyn) {
  s.dt = dt;
  // --- roue : tourne tant que la touche est tenue, ne revient PAS au milieu ---
  const wr = p.wheelLock / 330;   // direction plus démultipliée (semi-rigide) : la roue tourne plus vite en degrés
  const lock = p.wheelLock / HELM_SENS;   // butée de la roue
  if (inp.steer) { s.steerHold += dt; const rate = (45 + 90 * Math.min(s.steerHold / 1.5, 1)) * wr * HELM_K; s.wheel = clamp(s.wheel + inp.steer * rate * dt, -lock, lock); }
  else s.steerHold = 0;
  if (inp.center) s.wheel = 0;
  const rt = clamp(s.wheel / lock, -1, 1) * p.rudderMax * Math.PI / 180;
  const rmax = (p.rudderRate ?? 12) * HELM_K * HELM_SENS * Math.PI / 180 * dt;
  s.rudder += clamp(rt - s.rudder, -rmax, rmax);
  // --- manette : course continue ---
  if (p.twin) {
    // catamaran : thrP / thrS = manette bâbord / tribord seule ; thr = les deux ensemble
    s.eng.forEach((e, i) => {
      if (inp.neutral) e.lever = 0;
      leverInput(e, (i === 0 ? inp.thrP : inp.thrS) || inp.thr || 0, dt);
      if (e.shiftT > 0) e.shiftT -= dt;
    });
  } else {
    if (inp.neutral) s.lever = 0;
    leverInput(s, inp.thr || 0, dt);
    if (s.shiftT > 0) s.shiftT -= dt;
  }

  const out = { Fx: 0, Fy: 0, N: 0 };
  propForces(s, p, out);
  bowThrusterForces(s, p, inp.bow || 0, out);
  hullForces(s, p, out, p.twin ? s.eng.every(e => e.gear === 0) : s.gear === 0);
  rudderForces(s, p, s.T, out);
  windForces(s, p, wv, out);
  if (s.sea) out.Fx += waveDragFx(s.sea, s, p);   // résistance ajoutée par la houle
  if (s.exts) for (const e of s.exts) { const c = Math.cos(s.h), sn = Math.sin(s.h), fb = e.fx * c + e.fy * sn, fl = -e.fx * sn + e.fy * c; out.Fx += fb; out.Fy += fl; out.N += e.lx * fl - e.ly * fb; }   // aussières d'amarrage
  if (s.ext) { const c = Math.cos(s.h), sn = Math.sin(s.h), fb = s.ext.fx * c + s.ext.fy * sn, fl = -s.ext.fx * sn + s.ext.fy * c; out.Fx += fb; out.Fy += fl; out.N += fl * s.ext.lx; }   // force extérieure au point d'étrave (chaîne de mouillage)
  collide(s, p, obstacles, out, dyn);

  const mx = p.mx, my = p.my;
  const du = (out.Fx + my * s.v * s.r) / mx;
  const dvv = (out.Fy - mx * s.u * s.r) / my;
  const dr = (out.N + (my - mx) * s.u * s.v) / p.Izt;
  s.u += du * dt; s.v += dvv * dt; s.r += dr * dt;
  // amortissement visqueux de rotation faible à l'arrêt (eau)
  s.r -= s.r * Math.min(1, 0.04 * dt);
  limitBrake(s, p, obstacles);
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  s.x += (s.u * c - s.v * sn) * dt;
  s.y += (s.u * sn + s.v * c) * dt;
  s.h += s.r * dt;
  return s;
}
