// Catamaran solaire à moteurs (version « Powercat » du SeaZen SRE 23) : coques planantes qui DÉJAUGENT, deux hors-bord
// électriques à trim électrique, panneaux solaires, batterie. Pas de foils : SeaZen n'en a pas, et la demande du jeu est
// « un moteur qui permet de déjauger et d'aller à 20 nœuds ».
//
// Sources et hypothèses (voir JOURNAL.md §8.3) :
//  - SeaZen SRE 23 (seazen.fr) : 7,5 × 2,5 m, ≈ 1,8 t en charge, 1,6 kWp de solaire, batterie 5 à 23 kWh, moteur 3 à 20 kW,
//    vitesse de coque 7 nd. La version « Powercat » (console centrale) a un hors-bord électrique.
//  - Jeu : DEUX hors-bord électriques de 25 kW (50 kW) à trim électrique, pour déjauger et tenir 20 nd ; 1,9 t ; coques
//    planantes de 0,85 m au bouchain, V de 15° : HYPOTHÈSES calées, pas des données du constructeur. Avec 40 kW, le calcul
//    plafonne vers 18,5 nd.
//  - Résistance : en régime archimédien, frottement ITTC-57 (forme 1,22) + vague (bosse vers Froude 0,6, 14 % du poids) ;
//    en régime planant, méthode de Savitsky (1964) coque par coque (portance, centre de poussée, assiette, longueur mouillée) ;
//    passage de l'un à l'autre entre Froude volumique 1,4 et 2,4 (≈ 9,5 à 16 nd). Le trim des moteurs décale l'assiette.
//  - Hélices : quantité de mouvement (disque de 0,33 m par moteur), rendement de pales 0,52 à basse vitesse (hélice de
//    planing hors de son point) → 0,72 en route ; moteur + variateur 0,90 et 0,15 kW de pertes fixes par moteur ; couple
//    maxi : à l'arrêt l'hélice n'absorbe que 78 % de la puissance.
//  - Manette : elle règle le régime ; la puissance suit le cube du régime (loi d'hélice).
//  - Solaire : G = 1000·sin(h)^1,15 W/m² (ciel clair), panneaux à plat, rendement global 0,82 ; sous un gros nuage 14 %.
export const KN = 0.514444, G0 = 9.81, RHO = 1025, NU = 1.19e-6;
const D2R = Math.PI / 180;
export const SOLAR_BOAT = {
  name: 'Catamaran solaire', L: 7.5, Lwl: 7.0, B: 2.5, m: 1900, S0: 11, draft: 0.45,
  b: 0.85, beta: 15, lcg: 2.7,                // coque planante : largeur au bouchain (m), V (°), centre de gravité depuis le tableau (m)
  Iz: 1900 * (0.3 * 7.5) ** 2 * 2.4,          // inertie en lacet (rayon de giration 0,3 L, masse ajoutée, ombrière et poids de la poupe) : le lacet s'installe en ≈ 1,5 s
  mxk: 1.08, myk: 1.9,                        // masses ajoutées (avance, dérive)
  pMax: 50, nMot: 2, etaPT: 0.90, pLoss: 0.15, propD: 0.33, etaB0: 0.52, etaB1: 0.72, wake: 0.04,
  appCdA: 0.003,                              // embases des deux hors-bord (m²)
  trimMin: -4, trimMax: 6,                    // trim des hors-bord (°), 0 = neutre
  airX: 3.0, airY: 11,                        // CdA de l'air de face et de travers (m²)
  kwp: 1.6, derate: 0.82, battery: 23, hotel: 0.28,
};
// Semi-rigide de 10 m (code secret de la manette) : un seul hors-bord, coque en V profond de 3,6 t, bien plus léger et nerveux que le catamaran.
export const RIB_BOAT = { ...SOLAR_BOAT, name: 'Semi-rigide 10 m', L: 10.0, Lwl: 9.0, B: 3.4, m: 3600, S0: 18, draft: 0.65, b: 1.25, beta: 22, lcg: 3.6,
  Iz: 3600 * (0.3 * 10) ** 2 * 2.2, nMot: 1, appCdA: 0.004, airX: 3.6, airY: 14, foil: false };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
export const cf = (u, L) => { const Re = Math.max(1e5, Math.abs(u) * L / NU); return 0.075 / (Math.log10(Re) - 2) ** 2; };
const vol = p => p.m / RHO;
export const fnL = (u, p = SOLAR_BOAT) => Math.abs(u) / Math.sqrt(G0 * p.Lwl);
export const fnV = (u, p = SOLAR_BOAT) => Math.abs(u) / Math.sqrt(G0 * Math.cbrt(vol(p)));

// ---------- régime archimédien : frottement + vague (R/W, bosse vers Fn 0,6 pour une coque à tableau chargée) ----------
export const rw = Fn => 0.003 + 0.112 * sstep(0.24, 0.62, Fn) * (1 - 0.35 * sstep(0.62, 1.2, Fn));
export const tauDisp = (Fn, trim) => 0.4 + 5.6 * sstep(0.26, 0.62, Fn) + 0.32 * trim * sstep(0.3, 0.6, Fn);   // assiette (°) cabrée sur la bosse

// ---------- régime planant : Savitsky, coque par coque ----------
const clb = (cl0, beta) => cl0 - 0.0065 * beta * Math.pow(cl0, 0.6);
function cl0From(cLb, beta) { let a = cLb, b2 = cLb * 3 + 0.5; for (let i = 0; i < 50; i++) { const m = (a + b2) / 2; if (clb(m, beta) < cLb) a = m; else b2 = m; } return (a + b2) / 2; }
const liftK = (lam, Cv) => 0.012 * Math.sqrt(lam) + 0.0055 * Math.pow(lam, 2.5) / (Cv * Cv);
const lpRatio = (lam, Cv) => 0.75 - 1 / (5.21 * Cv * Cv / (lam * lam) + 2.39);
// longueur mouillée moyenne (en largeurs) pour une assiette donnée
function lamAtTau(cl0, tau, Cv, lmax) { let a = 0.3, b2 = lmax; if (Math.pow(tau, 1.1) * liftK(lmax, Cv) < cl0) return lmax; for (let i = 0; i < 50; i++) { const m = (a + b2) / 2; if (Math.pow(tau, 1.1) * liftK(m, Cv) < cl0) a = m; else b2 = m; } return (a + b2) / 2; }
// assiette naturelle (moment nul autour du centre de gravité, poussée par le CG)
function naturalTau(cl0, Cv, lmax, lcgB) {
  let a = 0.3, b2 = lmax;
  for (let i = 0; i < 50; i++) { const m = (a + b2) / 2; if (lpRatio(m, Cv) * m < lcgB) a = m; else b2 = m; }
  const lam = (a + b2) / 2; return { lam, tau: Math.pow(cl0 / liftK(lam, Cv), 1 / 1.1) };
}
export function planing(u, trim = 0, p = SOLAR_BOAT) {
  const V = Math.max(0.5, Math.abs(u)), W = p.m * G0 / 2, Cv = V / Math.sqrt(G0 * p.b), q = 0.5 * RHO * V * V;
  const cl0 = cl0From(W / (q * p.b * p.b), p.beta), lmax = p.Lwl / p.b;
  const nat = naturalTau(cl0, Cv, lmax, p.lcg / p.b);
  // trim des moteurs : il fait varier l'assiette autour de l'assiette naturelle ; trop rentré, l'étrave « laboure »
  const tauMin = Math.pow(cl0 / liftK(lmax, Cv), 1 / 1.1), want = nat.tau + 0.55 * trim, tau = clamp(Math.max(want, tauMin), 0.8, 14);
  const plow = W * 0.012 * Math.max(0, tauMin - want), lam = lamAtTau(cl0, tau, Cv, lmax);
  const Sw = lam * p.b * p.b / Math.cos(p.beta * D2R), lw = lam * p.b;
  const Df = q * Sw * (cf(V, lw) + 0.0004), Dp = W * Math.tan(tau * D2R) + plow;
  return { tau, tauNat: nat.tau, lam, Sw: 2 * Sw, fric: 2 * Df / Math.cos(tau * D2R), press: 2 * Dp, total: 2 * (Dp + Df / Math.cos(tau * D2R)) };
}

// ---------- résistance totale (N) et assiette, pour une vitesse et un trim ----------
export function resistanceRaw(u, trim = 0, p = SOLAR_BOAT) {
  const a = Math.abs(u), W = p.m * G0, Fn = fnL(a, p), Fv = fnV(a, p), q = 0.5 * RHO * a * a;
  const wP = sstep(1.4, 2.4, Fv);                                       // part du régime planant
  const fricD = q * p.S0 * 1.22 * (cf(a, p.Lwl) + 0.0004);
  const waveD = W * rw(Fn) * (1 + 0.035 * trim * sstep(0.3, 0.6, Fn));  // trim rentré (−) : moins de cabrage sur la bosse
  let fric = fricD, wave = waveD, press = 0, tau = tauDisp(Fn, trim), Sw = p.S0, lam = p.Lwl / p.b;
  if (wP > 0) {
    const P = planing(a, trim, p);
    fric = (1 - wP) * fricD + wP * P.fric; wave = (1 - wP) * waveD; press = wP * P.press;
    tau = (1 - wP) * tau + wP * P.tau; Sw = (1 - wP) * p.S0 + wP * P.Sw; lam = (1 - wP) * lam + wP * P.lam;
  }
  const app = q * p.appCdA;
  return { fric, wave, press, app, total: fric + wave + press + app, tau, Sw, lam, wP, Fn, Fv };
}

// table précalculée (vitesse × trim) : la simulation à 120 Hz l'interpole
const TV = 0.1 * KN, NV = 361, TRIMS = []; for (let t = SOLAR_BOAT.trimMin; t <= SOLAR_BOAT.trimMax; t++) TRIMS.push(t);
let TAB = null, TAB_P = null;
// la table ne dépend pas de la puissance : une variante de puissance (withPower) partage la table de la coque d'origine
function table(p) {
  const key = p.hull || p;
  if (TAB && TAB_P === key) return TAB;
  TAB = TRIMS.map(tr => { const rows = []; for (let i = 0; i < NV; i++) rows.push(resistanceRaw(i * TV, tr, p)); return rows; }); TAB_P = key; return TAB;
}
// même bateau avec une puissance multipliée (moteur plus puissant d'un joueur) ; la coque et sa table de résistance sont inchangées
export const withPower = (p, mul) => ({ ...p, pMax: p.pMax * mul, hull: p.hull || p });
const KEYS = ['fric', 'wave', 'press', 'app', 'total', 'tau', 'Sw', 'lam', 'wP', 'Fn', 'Fv'];
export function resistance(u, trim = 0, p = SOLAR_BOAT) {
  const T = table(p), a = Math.abs(u), x = Math.min(NV - 1.001, a / TV), i = Math.floor(x), f = x - i;
  const tt = clamp(trim, p.trimMin, p.trimMax) - p.trimMin, j = Math.min(TRIMS.length - 2, Math.floor(tt)), g = tt - j, out = {};
  for (const k of KEYS) { const v00 = T[j][i][k], v01 = T[j][i + 1][k], v10 = T[j + 1][i][k], v11 = T[j + 1][i + 1][k]; out[k] = (v00 * (1 - f) + v01 * f) * (1 - g) + (v10 * (1 - f) + v11 * f) * g; }
  if (a > (NV - 1) * TV) { const r = resistanceRaw(a, trim, p); return r; }
  return out;
}
// trim qui minimise la résistance à cette vitesse (pour la plage verte de l'instrument)
export function bestTrim(u, p = SOLAR_BOAT) {
  let best = 0, bv = Infinity; for (let t = p.trimMin; t <= p.trimMax + 1e-9; t += 0.5) { const r = resistance(u, t, p).total; if (r < bv - 1e-6) { bv = r; best = t; } }
  const band = []; for (let t = p.trimMin; t <= p.trimMax + 1e-9; t += 0.5) if (resistance(u, t, p).total <= bv * 1.03) band.push(t);
  return { best, lo: Math.min(...band), hi: Math.max(...band), R: bv };
}

// ---------- hélices : quantité de mouvement ----------
// poussée totale T (N) pour une puissance d'arbre Ps (W) à la vitesse d'entrée Va : Ps·ηb = T·(Va + w), w = vitesse induite
export const etaB = (Va, p = SOLAR_BOAT) => p.etaB0 + (p.etaB1 - p.etaB0) * sstep(0.8, 7.5, Math.abs(Va));
export function thrustFor(Ps, Va, p = SOLAR_BOAT) {
  if (Ps <= 0) return 0;
  const eb = etaB(Va, p);
  const A = p.nMot * Math.PI * (p.propD / 2) ** 2, need = T => T * (Va + 0.5 * (-Va + Math.sqrt(Va * Va + 2 * T / (RHO * A))));
  let a = 0, b = 600000; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (need(m) < Ps * eb) a = m; else b = m; } return (a + b) / 2;
}
// puissance que les hélices peuvent absorber (limite de couple à basse vitesse)
// puissance demandée par la manette (kW) et position de manette pour une puissance donnée
export const leverPower = (lever, p = SOLAR_BOAT) => p.pMax * Math.abs(lever) ** 3;
export const leverFor = (kW, p = SOLAR_BOAT) => Math.cbrt(Math.max(0, kW) / p.pMax);
export const pAvail = (u, p = SOLAR_BOAT) => p.pMax * (0.78 + 0.22 * sstep(0, 9, Math.abs(u)));

// ---------- ensoleillement ----------
export const irradiance = elevDeg => elevDeg <= 0 ? 0 : 1000 * Math.pow(Math.sin(elevDeg * D2R), 1.15);
export const solarKW = (elevDeg, cloudK = 1, p = SOLAR_BOAT) => p.kwp * irradiance(elevDeg) / 1000 * p.derate * cloudK;

// ---------- équilibre : vitesse établie et puissance (pour la courbe de consommation et les tests) ----------
// vitesse où la poussée égale la résistance pour une puissance électrique donnée (kW) ; aussi la puissance pour une vitesse
export function powerFor(u, trim = 0, p = SOLAR_BOAT) {   // kW électriques pour tenir u en eau calme
  const R = resistance(u, trim, p).total, A = p.nMot * Math.PI * (p.propD / 2) ** 2, Va = Math.abs(u) * (1 - p.wake);
  const w = 0.5 * (-Va + Math.sqrt(Va * Va + 2 * R / (RHO * A))), Ps = R * (Va + w) / etaB(Va, p);
  return elecFor(Ps / 1000, p);
}
// puissance électrique (kW) pour une puissance d'arbre (kW) : rendement du variateur et du moteur + pertes fixes par moteur
export const elecFor = (shaftKW, p = SOLAR_BOAT) => shaftKW > 0 ? shaftKW / p.etaPT + p.nMot * p.pLoss : 0;
export const shaftFor = (elecKW, p = SOLAR_BOAT) => Math.max(0, (elecKW - p.nMot * p.pLoss) * p.etaPT);
export function speedFor(kW, trim = 0, from = 0, p = SOLAR_BOAT) {   // intégration simple jusqu'à l'équilibre (garde l'hystérésis)
  let u = from; for (let i = 0; i < 6000; i++) { const Pe = Math.min(kW, pAvail(u, p)), T = thrustFor(shaftFor(Pe, p) * 1000, u * (1 - p.wake), p), R = resistance(u, trim, p).total + 0.5 * 1.2 * p.airX * u * u; u = Math.max(0, u + (T - R) / (p.m * p.mxk) * 0.05); }
  return u;
}

export function createSolarState(x, y, h, soc0 = 6) {
  return { x, y, h, u: 0, v: 0, r: 0, thr: 0, thrCmd: 0, rud: 0, trim: 0, trimCmd: 0, soc: soc0, soc0, socFull: SOLAR_BOAT.battery,
    pElec: 0, pSolar: 0, pBatt: 0, pShaft: 0, thrust: 0, R: null, speed: 0, dist: 0, tau: 0.4, rise: 0, wP: 0, fh: 0, fhs: 0, fps: 0, fv: 0, fp: 0, fq: 0, fflap: 0, fL: 0, fvent: 1, slam: 0,
    E: { prop: 0, solar: 0, hotel: 0, batt: 0, spilled: 0 }, limp: 0, t: 0, ax: 0, rollExt: 0 };
}

// inp : { steer −1..1, dThr (variation de consigne de gaz /s), thrSet, dTrim (°/s) }, env : { elev, cloudK, wind {x,y} m/s }
export function stepSolar(s, env, inp, dt, p = SOLAR_BOAT) {
  s.t += dt;
  // manette des gaz : elle commande le RÉGIME des hélices (−0,6..1) ; le variateur suit en ≈ 0,35 s. La puissance absorbée
  // suit à peu près le cube du régime (loi d'hélice) : 50 % de manette ≈ 12 % de la puissance.
  s.thrCmd = clamp(s.thrCmd + (inp.dThr || 0) * dt, -0.6, 1); if (inp.thrSet != null) s.thrCmd = clamp(inp.thrSet, -0.6, 1);
  s.thr += (s.thrCmd - s.thr) * Math.min(1, dt / 0.35);
  // trim électrique des hors-bord : ≈ 2,5 °/s
  if (inp.trimSet != null) s.trimCmd = clamp(inp.trimSet, p.trimMin, p.trimMax);
  s.trimCmd = clamp(s.trimCmd + (inp.dTrim || 0) * dt, p.trimMin, p.trimMax);
  s.trim += clamp(s.trimCmd - s.trim, -2.5 * dt, 2.5 * dt);
  // énergie : limites de la batterie (BMS)
  const socF = s.soc / p.battery, pSol = solarKW(env.elev, env.cloudK, p);
  let pCap = p.pMax; if (socF < 0.10) pCap = 8; if (socF < 0.03 || s.soc <= 0.005) pCap = Math.max(0, pSol - p.hotel);
  s.limp = pCap < p.pMax - 1e-6 ? (socF < 0.03 ? 2 : 1) : 0;
  const u = s.u, Va = Math.abs(u) * (1 - p.wake), dir = Math.sign(s.thr);
  const pElec = Math.abs(s.thr) < 0.005 ? 0 : Math.min(leverPower(s.thr, p), pCap, pAvail(u, p)), shaft = shaftFor(pElec, p);
  let T = dir * thrustFor(shaft * 1000, dir * u >= 0 ? Va : 0, p); if (dir < 0) T *= 0.6;   // marche arrière : hélice peu efficace
  // résistances (eau, embases) et air
  const Rr = resistance(u, s.trim, p);
  const cu = Math.cos(s.h), su = Math.sin(s.h);
  const wx = env.wind.x - s.u * cu + s.v * su, wy = env.wind.y - s.u * su - s.v * cu;
  const arx = wx * cu + wy * su, ary = -wx * su + wy * cu, aw = Math.hypot(arx, ary);
  const Fwx = 0.5 * 1.2 * p.airX * aw * arx, Fwy = 0.5 * 1.2 * p.airY * aw * ary;
  // direction : les hors-bord pivotent (± 30°) ; l'effet vient surtout de la poussée orientée, un peu de la portance des embases
  const dMax = 30 * D2R * Math.min(1, Math.pow(12.9 / Math.max(12.9, Math.abs(u)), 0.5));   // butée réduite au-delà de 25 nd, mais assez large pour tourner encore à 75 nd
  s.rud += clamp(inp.steer * dMax - s.rud, -dt * 0.9, dt * 0.9);
  const mx = p.m * p.mxk, my = p.m * p.myk, wP = Rr.wP;
  // portance latérale des carènes : planantes, elles dérapent beaucoup plus qu'en déplacement (le bateau « glisse » vers l'extérieur du virage)
  const Ydamp = (2400 + 2600 * Math.abs(u)) * (1 - 0.72 * wP) + 9000 * Math.abs(s.v);
  const xm = 3.4, Ylift = 0.5 * RHO * u * Math.abs(u) * 0.25 * s.rud;     // embases, tabs et carènes braquées : surface latérale efficace équivalente de 0,25 m² (jeu : on doit pouvoir tourner même à très grande vitesse)
  const Ty = -T * Math.sin(s.rud) - Ylift;                                  // effort latéral à l'arrière (vers bâbord quand on vire à tribord)
  // traînée induite par le dérapage : la force latérale de la carène n'est pas gratuite, elle freine le bateau dans les virages serrés
  const Rind = Ydamp * s.v * s.v / Math.max(1.0, Math.hypot(u, s.v)), Rrud = Math.abs(T) * (1 - Math.cos(s.rud)) * 0.6;
  // foils (option, p.foil) : modèle dynamique de hauteur de vol. Portance des ailes (CL = 0,15 + 4,4·α, décrochage vers 12°) qui dépend du
  // carré de la vitesse, de l'incidence (assiette + volet − vitesse verticale/u + orbitale des vagues), de la profondeur des ailes (effet de surface,
  // ventilation si elles crèvent la surface) et de la charge en virage. L'assiette est instable (centre de gravité derrière le foyer) : un
  // « pilote de vol » (volet arrière, retard 0,15 s, débattement limité) tient 0,9 m, mais avec des oscillations, des enfoncements en virage serré,
  // des sorties d'eau et des retours brutaux sur les coques.
  // incidence de base : réduite avec la vitesse (calage variable des ailes), sinon le vol à 70 nd exigerait une incidence négative impossible
  let Rtot = Rr.total;
  if (p.foil) {
    const uu = Math.abs(u), q = 0.5 * RHO * uu * uu, ratio = Math.max(0.3, uu / 9.3), Wt = p.m * G0, nT = Math.sqrt(1 + Math.pow(uu * s.r / G0, 2)), Wr = Wt * nT;
    const rc = Math.min(ratio, 2.2), wA = Math.max(0.04, env.waveA || 0), we = 1.1 + 0.125 * uu, wdot = wA * 1.1 * 1.1 * Math.exp(-0.125 * 1.3) * (Math.cos(we * s.t) + 0.6 * Math.cos(0.77 * we * s.t + 1.3)), eta = wA * 1.4 * (Math.sin(we * s.t) + 0.6 * Math.sin(0.77 * we * s.t + 1.3));   // vitesse orbitale de l'eau (A·ω, atténuée à la profondeur des ailes) : elle ne grandit pas avec la vitesse du bateau, seule sa fréquence de rencontre augmente
    const depth = 1.3 - s.fh - eta, vent = sstep(0.1, 0.45, depth) * (1 - 0.75 * sstep(1.15, 1.7, nT) * sstep(0.2, 0.7, s.fh)), surf = 0.7 + 0.3 * sstep(0.15, 0.8, depth);
    const alpha = clamp(Math.min(0.026, (0.34 / (ratio * ratio) - 0.15) / 4.4) + (s.fp + 0.8 * s.fflap) * Math.pow(rc / ratio, 2) - (s.fv - 0.5 * wdot) / Math.max(uu, 4), -0.26, 0.26), aa = Math.abs(alpha);
    const CL = (0.15 + 4.4 * alpha) * (1 - 0.45 * sstep(0.2, 0.26, aa)), L = q * 1.25 * CL * vent * surf;
    const hk = Math.pow(ratio / rc, 2), eH = clamp(0.9 - s.fh, -0.35 * hk, 0.25 * hk),   // montée progressive ; les ailes ayant moins d'effet par degré à grande vitesse, la consigne n'est limitée que loin du plafond
     grounded = s.fh <= 0 && L < Wr;
    const cmd = uu < 6 ? 0 : clamp((0.2 * eH - 0.1 * s.fv) / (rc * rc) - 0.8 * s.fp - 0.2 * s.fq, -0.14, grounded || s.fh < 0.05 ? 0.03 : 0.14);
    s.fflap += clamp((cmd - s.fflap) * Math.min(1, dt / 0.15), -0.7 * dt, 0.7 * dt);
    const hullK = 1 - sstep(0.02, 0.12, s.fh);   // tant que les coques portent encore, elles rappellent l'assiette (sinon un coup de nez à l'atterrissage bloque le décollage)
    s.fq += (rc * rc * (2.2 * s.fp + 9 * s.fflap) - 2.6 * s.fq - hullK * (30 * s.fp + 8 * s.fq) + 0.25 * wdot / Math.max(uu, 4)) * dt; s.fp = clamp(s.fp + s.fq * dt, -0.2, 0.2);
    if (grounded) { s.fh = 0; s.fv = 0; }
    else {
      s.fv += ((L - Wr) / p.m - 0.5 * s.fv) * dt; s.fh += s.fv * dt;
      if (s.fh < 0) { const hit = -s.fv; if (hit > 0.5) { s.u *= 1 - 0.02 * Math.min(hit, 3); s.fq -= 0.25 * Math.min(hit, 3); s.slam = hit; } s.fh = 0; s.fv = 0; }
      if (s.fh > 1.4) { s.fh = 1.4; s.fv = Math.min(s.fv, 0); }
    }
    const hullFrac = s.fh <= 0 ? Math.max(0, 1 - L / Wr) : Math.max(0, 1 - s.fh / 0.2);
    Rtot = Rr.total * hullFrac + q * 1.25 * (0.012 + CL * CL / 17.6) + q * 0.012;
    s.fL = L / Wr; s.fvent = vent;
  } else { s.fh = 0; s.fv = 0; s.fp = 0; s.fq = 0; s.fflap = 0; }
  { const a = Math.min(1, dt / 0.18); s.fhs += (s.fh - s.fhs) * a; s.fps += (s.fp - s.fps) * a; }   // valeurs lissées pour l'image : plus de tremblement à l'écran
  const du = (T * Math.cos(s.rud) - Math.sign(u || 1) * (Rtot + Rind) - Math.sign(T || 1) * Rrud + Fwx + p.m * s.v * s.r) / mx;
  const dv = (-Ydamp * s.v + Fwy + Ty - p.m * u * s.r) / my;
  // stabilité de route : la force latérale de la carène s'applique 0,15 m (déplacement) à 0,6 m (planant) derrière le centre de gravité, elle ramène l'étrave dans le sens de la route
  const Nr = 3000 + 5200 * Math.abs(u), dr = (-Ty * xm - Nr * s.r + (0.15 + 0.45 * wP) * Ydamp * s.v) / p.Iz;
  s.ax = du; s.u += du * dt; s.v += dv * dt; s.r += dr * dt; s.h = wrap(s.h + s.r * dt);
  s.x += (s.u * cu - s.v * su) * dt; s.y += (s.u * su + s.v * cu) * dt; s.speed = Math.hypot(s.u, s.v); s.dist += s.speed * dt;
  s.R = Rr; s.thrust = T; s.pShaft = shaft; s.pElec = pElec; s.wP = wP;
  // attitude : assiette (lissée) et hauteur — la coque s'enfonce sur la bosse puis sort de l'eau en déjaugeant
  s.tau += (Rr.tau - s.tau) * Math.min(1, dt / 0.6);
  const squat = -0.10 * sstep(0.3, 0.6, Rr.Fn) * (1 - wP), lift = 0.16 * wP; s.rise += (squat + lift - s.rise) * Math.min(1, dt / 0.6);
  // gîte : un catamaran à ombrière haute se couche vers l'extérieur du virage (accélération centripète u·r), avec un temps de réponse de ≈ 0,5 s
  s.rollExt += (-clamp(0.42 * u * s.r / G0, -0.22, 0.22) * (1 - 2 * sstep(0.1, 0.5, s.fh)) - s.rollExt) * Math.min(1, dt / 0.5);   // sur foils, il gîte vers l'intérieur du virage
  // bilan batterie
  s.pSolar = pSol; let pB = pElec + p.hotel - pSol;   // kW > 0 : décharge
  const dE = pB * dt / 3600;
  if (pB < 0) { const room = p.battery - s.soc, chg = Math.min(-dE * 0.97, room); s.E.spilled += Math.max(0, -dE * 0.97 - chg); s.soc += chg; pB = -chg * 3600 / dt / 0.97; }
  else s.soc = Math.max(0, s.soc - dE);
  s.pBatt = pB; s.E.prop += pElec * dt / 3600; s.E.solar += pSol * dt / 3600; s.E.hotel += p.hotel * dt / 3600; s.E.batt += dE;
  return s;
}
