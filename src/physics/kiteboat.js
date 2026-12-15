// SP80 : trimaran de vitesse tracté par un kite (projet suisse de record de vitesse à la voile). Il ne vole pas : la coque centrale
// et les flotteurs déjaugent (planing), et une grande dérive superventilée, reliée au bras qui porte les lignes du kite, encaisse la
// traction latérale et plaque le bateau sur l'eau pour l'empêcher de décoller. Dynamique 3 ddl (avance, dérive, lacet)
// + kite piloté dans sa fenêtre (kite.js, mode expert d'Aether Swiss Kite).
//
// Sources : [Persico Marine — SP80](https://www.persicomarine.com/sp80.html) (10,50 × 7,50 m, 2 pilotes, kite de 20 à 50 m²,
// un « module de puissance » transmet les efforts entre le kite, la dérive et le bateau, ailerons superventilés),
// [SP80 — le défi](https://sp80.ch/the-challenge/) (58,2 nd en pointe et 48,6 nd de moyenne sur 500 m en mai 2025, objectif 80 nd
// ≈ 150 km/h ; record actuel 65,45 nd, Vestas Sailrocket II, 2012). L'utilisateur précise : pas de foils, planing, grosse dérive.
// HYPOTHÈSES (non publiées) : masse 900 kg équipage compris, finesse de la coque au planing, surface et traînée de la dérive,
// inertie, finesse de l'aile de record. Calées pour ≈ 45–55 nd de moyenne avec un bon pilote par ≈ 26–28 nd de vent, et une pointe
// vers 80 nd (150 km/h) seulement dans le vent fort, en pilotage parfait.
//
// Repère monde : x est, y sud, cap h (rad) 0 = est, croissant = vers tribord. Repère bateau : x avant, y tribord.
import { createKite, stepKite, kitePilot, kiteAlt, windAtAlt, norm180, DEG } from './kite.js';
export const KN = 0.514444, G = 9.81, RHO_W = 1025, RHO_A = 1.2;
export const SP80 = {
  name: 'SP80', L: 10.5, B: 7.5, m: 900, Iz: 9000, anchorH: 2.2, armX: 0.5,
  edge: 1, win: 80,                          // aile de 5-Code, mais fenêtre arrêtée à 80° du lit du vent (finesse ≈ 5,7) au lieu de 88°
                                             // (avec 88°, l'aile garée au bord tirerait presque à angle droit du vent : irréaliste)
  uPl: 7.5,                                  // vitesse où la coque est franchement au planing (m/s)
  LDp: 7, Sw: 6,                             // finesse de la coque au planing ; surface mouillée posée (m²)
  aeroCdA: 0.7,                              // traînée aérodynamique : fuselage, bras, flotteurs, 2 pilotes (m²)
  Af: 0.30, xf: 0.4, cant: 15 * DEG,         // dérive : surface latérale (m²), position (m), inclinaison qui plaque le bateau
  Ar: 0.06, xr: -5.0, kL: 3.8, CLmax: 0.9,   // safran ; pente de portance (/rad) et portance max des profils
  LDfin: [12, 5.5], uVent: [18, 34],         // finesse de la dérive : 12 en régime normal, 5,5 une fois superventilée (bornes en m/s)
  hullLat: 2.0,                              // surface latérale × Cx de la coque lente (m²)
  dMax0: 14 * DEG, dMax1: 1.5 * DEG,         // braquage max du safran à l'arrêt / vers 40 m/s (gouverne de plus en plus douce)
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
export const planing = (u, p = SP80) => smooth((Math.abs(u) - 4.5) / (p.uPl - 4.5));

// Résistance à l'avancement (N). Weff : charge que la coque doit porter (poids − traction verticale du kite + appui de la dérive).
// Coque : bosse de vague vers 4–5 m/s puis planing (Weff / finesse, un peu d'embruns en plus à grande vitesse).
// Dérive et safran : traînée de profil (médiocre à basse vitesse pour un profil superventilé) + effort latéral / finesse ; la finesse
// chute quand la dérive passe en régime superventilé (au-delà de ~35–65 nd), c'est ce qui borne la vitesse de pointe.
export function resistance(u, Weff, Yfin, Yrud, Wa = 0, awa = 0, p = SP80) {
  const a = Math.abs(u), q = 0.5 * RHO_W * a * a, pl = planing(a, p);
  const disp = Weff * (0.02 + 0.16 * Math.exp(-(((a - 4.5) / 2.2) ** 2))) + q * p.Sw * 0.004;
  const plan = Weff / p.LDp * (1 + 0.7 * (a / 40) ** 2);        // embruns et appendices qui sortent mal de l'eau à très grande vitesse
  const hull = (1 - pl) * disp + pl * plan;
  const cd0 = 0.005 + 0.008 * (1 - smooth((a - 8) / 22));
  const LDf = p.LDfin[0] + (p.LDfin[1] - p.LDfin[0]) * smooth((a - p.uVent[0]) / (p.uVent[1] - p.uVent[0]));
  const fin = q * (p.Af + p.Ar) * cd0 + (Math.abs(Yfin) + Math.abs(Yrud)) / LDf;
  const aero = 0.5 * RHO_A * p.aeroCdA * Wa * Wa * Math.cos(awa * DEG);
  return { hull, fin, aero, pl, total: hull + fin + Math.max(0, aero) };
}

export function createKiteboat(x, y, h, area = 35, line = 100, p = SP80) {
  return { x, y, h, u: 0, v: 0, r: 0, rud: 0, kite: createKite(area, line, p.edge, p.win), pilot: 'manual', speed: 0, dist: 0, t: 0,
    awaDeg: 0, Wa: 0, tws: 0, plane: 0, fwdN: 0, latN: 0, upN: 0, R: null, Yf: 0, Yr: 0, Weff: 0, leeway: 0, loft: 0, loftRisk: 0,
    maxU: 0, heel: 0, pitch: 0, rise: 0, cmd: { steer: 0, trimDir: 0 }, events: [] };
}

// Vent apparent à l'altitude du kite, dans le repère du bateau. wv : vitesse de l'AIR à 10 m {x, y} (repère monde).
export function kiteAir(s, wv, p = SP80) {
  const c = Math.cos(s.h), sn = Math.sin(s.h), k = s.kite;
  const tws10 = Math.hypot(wv.x, wv.y), f = tws10 > 1e-6 ? windAtAlt(tws10, kiteAlt(k, p.anchorH)) / tws10 : 0;
  const bx = s.u * c - s.v * sn, by = s.u * sn + s.v * c;
  const ax = wv.x * f - bx, ay = wv.y * f - by;
  return { Wa: Math.hypot(ax, ay), down: norm180((Math.atan2(ay, ax) - s.h) / DEG), tws10 };
}

// inp : { rud −1..1 (+ = vers tribord), steer −1..1 (← −, → +), trimDir (↓ +, ↑ −) }. En mode « débutant » (s.pilot = 'beginner'),
// le kite est piloté par kitePilot avec les mêmes commandes que le joueur ; la barre reste au joueur.
export function stepKiteboat(s, wv, inp, dt, p = SP80) {
  s.t += dt; s.events.length = 0;
  const k = s.kite, air = kiteAir(s, wv, p); air.loft = s.loftRisk;
  air.drag = s.R ? s.R.total / 1000 : 0;                          // kN : le pilote n'arrête de boucler que si l'aile garée suffit
  air.upMax = (p.m * G + 0.5 * RHO_W * s.u * s.u * p.Af * p.CLmax * Math.tan(p.cant)) / 1000;   // kN que le kite peut soulever sans décoller
  s.Wa = air.Wa; s.tws = air.tws10; s.awaDeg = norm180(air.down + 180);
  const cmd = s.pilot === 'beginner' ? kitePilot(k, air, dt) : { steer: inp.steer || 0, trimDir: inp.trimDir || 0 };
  s.cmd = cmd;
  stepKite(k, air, cmd, dt);
  for (const e of k.events) s.events.push(e);

  const W = p.m * G, ur = Math.max(Math.abs(s.u), 0.5), q = 0.5 * RHO_W * s.u * s.u;
  const Fk = k.fwd * 1000, Yk = k.lat * 1000, Up = k.up * 1000;
  // safran : braquage plafonné de plus en plus bas avec la vitesse, servo de 0,6 rad/s
  const dMax = p.dMax0 + (p.dMax1 - p.dMax0) * smooth(Math.abs(s.u) / 40);
  s.rud += clamp((inp.rud || 0) * dMax - s.rud, -0.6 * dt, 0.6 * dt);
  // efforts latéraux : dérive et safran (portance ∝ incidence, plafonnée), coque lente (traînée de travers)
  const sat = (Y, A) => clamp(Y, -q * A * p.CLmax, q * A * p.CLmax);
  const Yf = sat(q * p.Af * p.kL * (-(s.v + s.r * p.xf) / ur), p.Af);
  const Yr = sat(q * p.Ar * p.kL * (-s.rud - (s.v + s.r * p.xr) / ur), p.Ar);
  const pl = planing(s.u, p); s.plane = pl;
  const Yh = -(1 - 0.85 * pl) * 0.5 * RHO_W * p.hullLat * s.v * Math.abs(s.v);
  s.Yf = Yf; s.Yr = Yr; s.leeway = Math.atan2(s.v, ur) / DEG;
  // charge sur la coque : poids − traction verticale du kite + appui de la dérive inclinée (c'est elle qui empêche de décoller)
  const finDown = Math.abs(Yf) * Math.tan(p.cant);
  const Weff = Math.max(0, W - Up + finDown); s.Weff = Weff;
  const R = resistance(s.u, Weff, Yf, Yr, air.Wa, s.awaDeg, p); s.R = R;
  const aeroSide = 0.5 * RHO_A * p.aeroCdA * 0.6 * air.Wa * air.Wa * Math.sin(s.awaDeg * DEG);
  // décollage : le kite soulève plus que le poids + l'appui maximal de la dérive → la sécurité largue le kite
  const hold = W + q * p.Af * p.CLmax * Math.tan(p.cant);
  s.loftRisk = Up / hold;
  s.loft = Up > hold ? s.loft + dt : Math.max(0, s.loft - dt);
  if (s.loft > 0.5) { s.loft = 0; k.crashed = 4; k.overload = 0; s.events.push('loft'); s.u *= 0.6; s.v *= 0.3; }
  // équations du mouvement (masses ajoutées simplifiées)
  const mx = p.m * 1.05, my = p.m * 1.6;
  const X = Fk - Math.sign(s.u || 1) * R.total;
  const Y = Yk + Yf + Yr + Yh - aeroSide;
  const N = p.armX * Yk + p.xf * Yf + p.xr * Yr - (1500 + (1 - pl) * 6000) * s.r;
  s.u += (X / mx + s.v * s.r) * dt;
  s.v += (Y / my - s.u * s.r) * dt;
  s.r += N / p.Iz * dt;
  s.h = wrap(s.h + s.r * dt);
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  s.x += (s.u * c - s.v * sn) * dt; s.y += (s.u * sn + s.v * c) * dt;
  s.speed = Math.hypot(s.u, s.v); s.dist += s.speed * dt; s.maxU = Math.max(s.maxU, s.u);
  // attitude (visuel) : la coque se soulève un peu au planing, cabre dans la bosse, gîte peu (le bras renvoie l'effort sur la dérive)
  const hump = Math.exp(-(((Math.abs(s.u) - 4.8) / 1.8) ** 2));
  s.rise += (0.22 * pl - s.rise) * Math.min(1, dt * 2);
  s.pitch += (0.05 * hump + 0.012 * pl - s.pitch) * Math.min(1, dt * 3);
  s.heel += (clamp(Yk / 12000, -0.08, 0.08) * (1 - 0.5 * pl) - s.heel) * Math.min(1, dt * 3);   // + = gîte sur tribord
  s.fwdN = Fk; s.latN = Yk; s.upN = Up;
  return s;
}

// Vent réel (m/s, repère monde) pour un vent de tws nœuds venant d'un angle twa (°) d'un parcours orienté au cap hc (rad), côté tribord.
export function windFor(tws, twaDeg, hc = 0) {
  const from = hc + twaDeg * DEG;                            // direction d'où vient le vent (angle monde ; tribord = cap croissant)
  return { x: -Math.cos(from) * tws * KN, y: -Math.sin(from) * tws * KN };
}
