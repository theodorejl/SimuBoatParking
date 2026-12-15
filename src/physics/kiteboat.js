// SP80 : trimaran-foiler à kite (Swiss Speed Project, record visé > 65 nd). Dynamique 3 ddl + kite de fenêtre de vol (kite.js).
//
// Sources : [yacht.de — SP 80](https://www.yacht.de/en/regatta/races/speed-project-sp-80-achieving-the-speed-record-with-a-trimaran-and-kite/),
// [Persico Marine — SP80](https://www.persicomarine.com/sp80.html) : kite de 20 à 50 m², foil superventilé relié au bras qui porte le kite
// (donc presque pas de moment de gîte sur la coque), meilleur 58,26 nd en pointe et 48,6 nd en moyenne sur 500 m (mai 2025, WSSRC).
// Les sources se contredisent sur la taille (7 × 6 m ou 10,5 × 7,5 m) : le jeu retient 10,5 × 7,5 m. Masse (1,2 t avec pilote) et
// coefficients de résistance : HYPOTHÈSES calées pour retrouver ≈ 50 nd moyen / 58 nd de pointe avec un kite de 25 m² par ≈ 28 nd de vent.
import { createKite, stepKite, autoPilot, kiteAlt, windAtAlt, norm180, DEG } from './kite.js';
export const KN = 0.514444, G = 9.81, RHO_W = 1025;
export const SP80 = { name: 'SP80', L: 10.5, B: 7.5, m: 1200, mxk: 1.08, Iz: 1200 * (0.3 * 10.5) ** 2 * 1.3, Sw: 5, anchorH: 3.0,
  takeoff: [6, 13], CdAf: 0.010, LDf: 20, ventU: 35, aeroCdA: 0.9 };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

// résistance (N) : coque (bosse puis déjaugeage), foil (portance + traînée avec ventilation), air
export function resistance(u, p = SP80, Wa = 0) {
  const a = Math.abs(u), W = p.m * G, lift = sstep(p.takeoff[0], p.takeoff[1], a), q = 0.5 * RHO_W * a * a;
  const hull = (1 - lift) * (W * (0.025 + 0.17 * Math.exp(-(((a - 4.5) / 2.2) ** 2))) + q * p.Sw * 0.0030);
  const vent = 1 + Math.pow(a / p.ventU, 4);
  const foil = lift * W / p.LDf + q * p.CdAf * vent * (0.4 + 0.6 * lift);
  const aero = 0.5 * 1.2 * p.aeroCdA * Wa * Wa * 0.0;
  return { hull, foil, aero, total: hull + foil + aero, lift, vent };
}

export function createKiteboat(x, y, h, area = 25, line = 60) {
  return { x, y, h, u: 0, v: 0, r: 0, rud: 0, kite: createKite(area, line), pilot: 'auto', speed: 0, dist: 0, awaDeg: 0, Wa: 0, tws: 0, fwdN: 0, latN: 0, R: null, trimDir: 0, target: null, t: 0, maxU: 0, events: [] };
}

// wv : vitesse de l'AIR (m/s) à 10 m {x,y} (repère monde, y vers le sud) ; inp : { rud −1..1, steer, trimDir }
export function stepKiteboat(s, wv, inp, dt, p = SP80) {
  s.t += dt; s.events.length = 0;
  const c = Math.cos(s.h), sn = Math.sin(s.h), k = s.kite;
  // vent apparent à l'altitude du kite : vent réel (profil 1/7) moins la vitesse du bateau
  const tws10 = Math.hypot(wv.x, wv.y), alt = kiteAlt(k, p.anchorH), twsK = windAtAlt(tws10, alt), f = tws10 > 1e-6 ? twsK / tws10 : 0;
  const bx = s.u * c - s.v * sn, by = s.u * sn + s.v * c;
  const ax = wv.x * f - bx, ay = wv.y * f - by, Wa = Math.hypot(ax, ay);
  const down = norm180((Math.atan2(ay, ax) - s.h) / DEG);               // direction vers laquelle souffle le vent apparent, depuis l'étrave (+ tribord)
  s.Wa = Wa; s.tws = tws10; s.awaDeg = norm180(down + 180);
  let steer = inp.steer || 0, trimDir = inp.trimDir || 0, direct = null;
  if (s.pilot === 'auto') { const ap = autoPilot(k, { Wa, down }); steer = ap.steer; trimDir = ap.trimDir; s.target = ap.target; direct = ap.target; }
  stepKite(k, { Wa, down }, { steer, trimDir, direct }, dt); s.trimDir = trimDir;
  for (const e of k.events) s.events.push(e);
  // forces (N)
  const Fk = k.fwd * 1000, Yk = k.lat * 1000, R = resistance(s.u, p, Wa); s.R = R;
  const mx = p.m * p.mxk, my = p.m * 2.0;
  const Ydamp = 9000 + 5000 * Math.abs(s.u);                                 // foil porteur : très peu de dérive
  const du = (Fk - Math.sign(s.u || 1) * R.total + p.m * s.v * s.r) / mx;
  const dv = (Yk - Ydamp * s.v - p.m * s.u * s.r) / my;
  const rudAuth = 0.35 * (1 - 0.9 * sstep(5, 25, Math.abs(s.u)));
  s.rud += clamp((inp.rud || 0) * rudAuth - s.rud, -dt * 0.8, dt * 0.8);
  const Nr = 14000 * (1 + 0.3 * Math.abs(s.u)), N = 2300 * s.rud * s.u * Math.abs(s.u);
  const dr = (N - Nr * s.r) / p.Iz;
  s.u += du * dt; s.v += dv * dt; s.r += dr * dt; s.h = wrap(s.h + s.r * dt);
  s.x += (s.u * c - s.v * sn) * dt; s.y += (s.u * sn + s.v * c) * dt; s.speed = Math.hypot(s.u, s.v); s.dist += s.speed * dt; s.maxU = Math.max(s.maxU, s.u);
  s.fwdN = Fk; s.latN = Yk; return s;
}
