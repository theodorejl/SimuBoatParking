// Catamaran solaire (inspiré du SeaZen SRE23, version « Powercat » à foils) : avance, dérive, lacet,
// déjaugeage par foils, moteurs électriques, panneaux solaires, batterie.
//
// Sources et hypothèses (voir JOURNAL.md §6) :
//  - SeaZen SRE23 (seazen.fr) : 7,5 m × 2,5 m, 1,8 t en charge, tirant d'eau 0,5 m, 1,6 kWp de solaire, batterie 5 à 23 kWh,
//    moteur 3 à 20 kW, vitesse de coque 7 nd, croisière 2–12 nd. Le site ne donne NI surface de panneaux, NI autonomie, NI foils.
//  - Demande du jeu : « un moteur qui permet de déjauger et d'aller à 20 nœuds » → 2 × 20 kW (40 kW) et des foils : HYPOTHÈSE de jeu,
//    pas une donnée du constructeur. Masse portée à 2,0 t (batterie 23 kWh, moteurs, foils).
//  - Résistance : frottement ITTC-57 + résiduelle en fonction du nombre de Froude (bosse vers Fn 0,6, ressource de planage ensuite),
//    foils = portance ∝ u², finesse 16 ; coefficients CALÉS (non issus d'essais).
//  - Solaire : G = 1000·sin(h)^1,15 W/m² (ciel clair, ordre de grandeur), panneau à plat, rendement global 0,82 (température,
//    MPPT, câblage) ; sous un gros nuage on garde 10–25 % (diffus) : on prend 14 %.
export const KN = 0.514444, G0 = 9.81, RHO = 1025;
export const SOLAR_BOAT = {
  name: 'Catamaran solaire', L: 7.5, B: 2.5, m: 2000, Sw: 11, draft: 0.5,
  Iz: 2000 * (0.3 * 7.5) ** 2 * 1.4,       // inertie en lacet (rayon de giration 0,3 L, + masse ajoutée)
  mxk: 1.1, myk: 1.9,                      // masses ajoutées (avance, dérive)
  pMax: 40, etaM: 0.92, etaP: 0.72, tMax: 5500,   // kW électrique, rendements moteur et hélice, poussée statique (N)
  foilSCL: 0.55, foilLD: 16, strutCdA: 0.006, phiMax: 0.92,
  windA: 8, windCd: 0.9,
  kwp: 1.6, derate: 0.82, battery: 23, hotel: 0.28,
};
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

export function cf(u, L) { const Re = Math.max(1e5, Math.abs(u) * L / 1.19e-6); return 0.075 / (Math.log10(Re) - 2) ** 2; }
// résiduelle / poids : bosse vers Fn 0,6 puis traînée de carène semi-planante qui reste forte
export function rr(Fn) { return 0.004 + 0.085 * Math.exp(-(((Fn - 0.62) / 0.2) ** 2)) + 0.26 * sstep(0.6, 1.4, Fn); }
export const phiOf = (u, fd, p = SOLAR_BOAT) => Math.min(p.phiMax, fd * 0.5 * RHO * u * u * p.foilSCL / (p.m * G0));

// Détail de la résistance (N), pour l'affichage pédagogique
export function resistance(u, fd = 0, p = SOLAR_BOAT) {
  const a = Math.abs(u), W = p.m * G0, Fn = a / Math.sqrt(G0 * p.L), phi = phiOf(a, fd, p);
  const q = 0.5 * RHO * a * a;
  const fric = q * p.Sw * cf(a, p.L) * Math.pow(1 - phi, 0.6);
  const wave = W * (1 - phi) * rr(Fn);
  const Lf = phi * W, foil = Lf / p.foilLD + q * p.strutCdA * fd;
  return { fric, wave, foil, total: fric + wave + foil, phi, Fn };
}

// Ensoleillement
export const irradiance = elevDeg => elevDeg <= 0 ? 0 : 1000 * Math.pow(Math.sin(elevDeg * Math.PI / 180), 1.15);
export const solarKW = (elevDeg, cloudK = 1, p = SOLAR_BOAT) => p.kwp * irradiance(elevDeg) / 1000 * p.derate * cloudK;

export function createSolarState(x, y, h, soc0 = 6) {
  return { x, y, h, u: 0, v: 0, r: 0, thr: 0, thrCmd: 0, rud: 0, fd: 0, foilCmd: 0, phi: 0, soc: soc0, soc0, socFull: SOLAR_BOAT.battery,
    pElec: 0, pSolar: 0, pBatt: 0, pShaft: 0, thrust: 0, R: null, speed: 0, dist: 0,
    E: { prop: 0, solar: 0, hotel: 0, batt: 0, spilled: 0 }, limp: 0, t: 0, ax: 0, rollExt: 0 };
}

// inp : { steer −1..1, dThr (variation de consigne de gaz /s), foil 0/1 }, env : { elev, cloudK, wind {x,y} en m/s (vitesse de l'air) }
export function stepSolar(s, env, inp, dt, p = SOLAR_BOAT) {
  s.t += dt;
  // gaz : consigne −0,25..1, le moteur suit avec une constante de temps courte
  s.thrCmd = clamp(s.thrCmd + (inp.dThr || 0) * dt, -0.25, 1); if (inp.thrSet != null) s.thrCmd = clamp(inp.thrSet, -0.25, 1);
  s.thr += (s.thrCmd - s.thr) * Math.min(1, dt / 0.35);
  // foils : sortie/rentrée en ≈ 4 s
  s.foilCmd = inp.foil ? 1 : 0; s.fd += clamp(s.foilCmd - s.fd, -dt / 3, dt / 4);
  // énergie : limites de la batterie (BMS)
  const socF = s.soc / p.battery, pSol = solarKW(env.elev, env.cloudK, p);
  let pCap = p.pMax; if (socF < 0.10) pCap = 6; if (socF < 0.03) pCap = Math.max(0, pSol - p.hotel); if (s.soc <= 0.005) pCap = Math.max(0, pSol - p.hotel);
  s.limp = pCap < p.pMax - 1e-6 ? (socF < 0.03 ? 2 : 1) : 0;
  const pWant = Math.abs(s.thr) * p.pMax, pElec = Math.min(pWant, pCap);
  const eta = p.etaM * p.etaP * (0.6 + 0.4 * sstep(0, 3, Math.abs(s.u)));
  const dir = Math.sign(s.thr), shaft = pElec * eta;
  let T = dir * Math.min(shaft * 1000 / Math.max(Math.abs(s.u), 0.6), p.tMax * Math.min(1, pElec / p.pMax * 2.2 + 0.1));
  if (dir < 0) T *= 0.8;
  // résistances
  const u = s.u, Rr = resistance(u, s.fd, p), phi = Rr.phi; s.phi += (phi - s.phi) * Math.min(1, dt / 0.4);
  const cu = Math.cos(s.h), su = Math.sin(s.h);
  const wx = env.wind.x - s.u * cu + s.v * su, wy = env.wind.y - s.u * su - s.v * cu;   // air relatif, repère monde puis corps
  const arx = wx * cu + wy * su, ary = -wx * su + wy * cu, aw = Math.hypot(arx, ary);
  const Fwx = 0.5 * 1.2 * p.windA * p.windCd * aw * arx, Fwy = 0.5 * 1.2 * p.windA * p.windCd * aw * ary * 1.6;
  const rudAuth = (1 - 0.75 * sstep(4, 11, Math.abs(u))) * 0.436, tgt = inp.steer * rudAuth;
  s.rud += clamp(tgt - s.rud, -dt * 0.8, dt * 0.8);
  // différentiel de poussée à basse vitesse : les pods tournent avec la barre
  const mx = p.m * p.mxk, my = p.m * p.myk;
  const Ydamp = (2600 + 1800 * Math.abs(s.u)) * (1 - 0.5 * s.phi) + 9000 * Math.abs(s.v) * (1 - 0.5 * s.phi);
  const du = (T - Math.sign(u || 1) * Rr.total + Fwx + p.m * s.v * s.r) / mx;
  const dv = (-Ydamp * s.v + Fwy - p.m * s.u * s.r) / my;
  const Nrud = 830 * s.rud * s.u * Math.abs(s.u) + Math.abs(T) * 0.5 * (s.rud / 0.436) * (1 - sstep(2, 5, Math.abs(s.u)));
  const Nr = 9000 * (1 + 0.3 * Math.abs(s.u)), dr = (Nrud - Nr * s.r) / p.Iz;
  s.ax = du; s.u += du * dt; s.v += dv * dt; s.r += dr * dt; s.h = wrap(s.h + s.r * dt);
  s.x += (s.u * cu - s.v * su) * dt; s.y += (s.u * su + s.v * cu) * dt; s.speed = Math.hypot(s.u, s.v); s.dist += s.speed * dt;
  s.R = Rr; s.thrust = T; s.pShaft = shaft; s.pElec = pElec; s.rollExt = -s.r * s.u * 0.02;
  // bilan batterie
  s.pSolar = pSol; let pB = pElec + p.hotel - pSol;   // kW > 0 : décharge
  const dE = pB * dt / 3600;
  if (pB < 0) { const room = p.battery - s.soc, chg = Math.min(-dE * 0.97, room); s.E.spilled += Math.max(0, -dE * 0.97 - chg); s.soc += chg; pB = -chg * 3600 / dt / 0.97; }
  else s.soc = Math.max(0, s.soc - dE);
  s.pBatt = pB; s.E.prop += pElec * dt / 3600; s.E.solar += pSol * dt / 3600; s.E.hotel += p.hotel * dt / 3600; s.E.batt += dE;
  return s;
}
