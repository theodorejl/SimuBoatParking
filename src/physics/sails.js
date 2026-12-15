// Aérodynamique des voiles : modèle par tranches (3 hauteurs par voile) avec gradient de vent, vrillage, creux et décrochage.
// Pur calcul (aucune dépendance à Three.js), testable en Node. Repère du bateau : x avant, y tribord, z haut (m au-dessus de l'eau).
//
// Sources et approximations (voir JOURNAL.md §5) :
//  - Vent apparent = vent vrai (avec gradient en puissance α = 0,14 depuis 10 m) – vitesse du bateau : définition classique.
//  - Portance / traînée par voile en fonction de l'incidence : pente 2π·AR/(AR+2) (aile de faible allongement), décrochage en
//    plaque plane, traînée induite CL²/(π·AR·e), traînée parasite du mât et du gréement : allure des coefficients de Hazen
//    et du VPP de l'ORC (Larsson & Eliasson, Principles of Yacht Design ; ORC VPP Documentation). Valeurs calées, pas copiées.
//  - Effets des réglages (creux, vrillage, position du creux) : qualitatifs d'après les-tutos-de-la-croisiere.com et la pratique
//    courante (Glénans, FFVoile) ; l'ordre de grandeur est calé pour qu'un croiseur de 50 pieds retrouve des vitesses plausibles.
export const RIG = {
  main: { P: 16.6, E: 5.5, area: 51, z0: 4.2, AR: 5.4, xMast: 1.6, xBoomEnd: -3.9, xCE: -0.6, name: 'Grand-voile' },
  jib: { luff: 17.4, area: 58, z0: 1.7, AR: 5.2, xTack: 6.9, xClew: -0.6, xCE: 3.0, name: 'Génois' },
  spi: { area: 175, z0: 4.0, hz: 15.5, xCE: 2.0, pole: 5.7, name: 'Spinnaker' },
  reefs: [1, 0.79, 0.6],           // surface restante de la grand-voile : 0, 1 ou 2 ris
  windage: { A: 5.5, CD: 0.75, z: 2.4, x: 0.4 },   // fardage de la coque, du rouf, du mât et du gréement
  alpha: 0.14,                     // exposant du gradient de vent
};
const RHO_A = 1.225, D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const SEC = [0.17, 0.5, 0.83];     // hauteur relative des 3 tranches
export const LUFF = 8;              // ° au-dessus de l'angle de portance nulle où le faseyement commence (voir coeffs)

export function defaultTrim() {
  return {
    ms: 0.5, trav: 0, vang: 0.3, cunn: 0.2, outh: 0.5, back: 0.3, reef: 0,        // grand-voile
    jsP: 0.5, jsS: 0.5, jcP: 0.5, jcS: 0.5, furl: 1,                              // génois (bâbord / tribord), taux de déroulement
    spiUp: 0, spiSheet: 0.5, spiGuy: 0.5,                                         // spinnaker
  };
}

// Coefficients d'une tranche. alpha en degrés mesuré depuis la corde, camber = creux relatif (flèche / corde).
export function coeffs(alphaDeg, camber, AR, parasite = 0.03) {
  const slope = 0.1097 / (1 + 2 / AR) * 1.1;                // par degré
  const a0 = -90 * camber, CLmax = 1.2 + 4 * camber, as = a0 + CLmax / slope;
  let CLa = alphaDeg >= a0 ? slope * (alphaDeg - a0) : 0.6 * slope * (alphaDeg - a0);
  CLa = clamp(CLa, -1.0, CLmax);
  const ar = alphaDeg * D2R, sa = Math.sin(ar), ca = Math.cos(ar);
  const CLf = 1.2 * sa * Math.abs(ca) * 1.15, CDf = 1.25 * sa * sa + 0.05;      // plaque plane (décrochée)
  const att = 1 / (1 + Math.exp((alphaDeg - as) / 2.2));                        // 1 = écoulement attaché
  // faseyement : dès que l'incidence passe sous a0 + LUFF, le guindant se creuse à contre (penon au vent qui se lève), la portance
  // chute et la toile qui bat ajoute de la traînée. LUFF = 8° place ce seuil juste après l'optimum de vitesse (≈ 0,05 d'écoute),
  // comme le réglage « choquer jusqu'au faseyement, reborder un peu » des écoles de voile.
  const lu = sstep(a0 - 4, a0 + LUFF, alphaDeg), kLu = 0.3 + 0.7 * lu;
  const CL = att * CLa * kLu + (1 - att) * CLf;
  const CDi = att * CLa * CLa * kLu * kLu / (Math.PI * AR * 0.5);
  const CD = parasite + CDi + (1 - att) * CDf + 0.05 * (1 - lu) * att;
  // drapeau visuel (penon au vent levé, toile qui bat) : toute incidence sous le seuil, y compris la voile choquée en grand qui
  // bat à plein (auparavant borné à a0 − 25° : une voile complètement choquée passait pour bien réglée)
  return { CL, CD, att, luff: alphaDeg < a0 + LUFF - 1, a0, as };
}

// vecteur vent apparent à la hauteur z : { fx, fy } = d'où il vient dans le repère du bateau (x avant, y tribord)
function apparent(env, z) {
  const k = Math.pow(Math.max(z, 1) / 10, RIG.alpha);
  const wx = env.wx * k, wy = env.wy * k;                         // air, repère monde
  const c = Math.cos(env.h), s = Math.sin(env.h);
  const bx = c * wx + s * wy, by = -s * wx + c * wy;               // air, repère bateau
  const fx = env.u - bx, fy = env.v - by;                          // « d'où il vient » = vitesse bateau − vent
  const V = Math.hypot(fx, fy);
  return { V, beta: Math.atan2(fy, fx) };                          // beta > 0 : vent venant de tribord
}

// Applique l'effet de la gîte au vent apparent (la composante latérale est vue sous cosφ)
function heeled(ap, phi) {
  const fx = ap.V * Math.cos(ap.beta), fy = ap.V * Math.sin(ap.beta) * Math.cos(phi);
  return { V: Math.hypot(fx, fy), beta: Math.atan2(fy, fx) };
}

function acc(F, fxs, fys, z, x, phi) { F.Fx += fxs; F.Fy += fys * Math.cos(phi); F.z += Math.hypot(fxs, fys) * z; F.n += Math.hypot(fxs, fys); F.x += Math.hypot(fxs, fys) * x; }

// ----- forme de la grand-voile selon les réglages -----
export function mainShape(tr, side) {
  const m = clamp(tr.ms, 0, 1), th = clamp(3 + 80 * Math.pow(m, 1.15) + 8 * tr.trav, 0, 95);     // angle de la bôme / axe
  const LT = clamp(0.9 * Math.pow(1 - m, 0.9) + 0.5 * tr.vang * Math.min(1, th / 30), 0, 1);         // tension de chute
  const twist = 4 + 22 * (1 - LT) + 4 * tr.back * 0;                                                // vrillage total (°)
  const dp = clamp(0.5 - 0.12 * tr.cunn - 0.05 * tr.back, 0.3, 0.55);                              // position du creux (fraction de corde)
  return { th, LT, twist, dp, m };
}
export function mainCamber(tr, f) {
  const base = 0.125, foot = 0.075 * (tr.outh * -1 + 0.5) * 2 * (1 - f) * 0.5;                         // étarque-point : plat quand serré
  return clamp(base + foot - 0.02 * tr.cunn - 0.04 * tr.back * (0.4 + f) - 0.012 * tr.reef, 0.03, 0.2);
}
export function jibShape(tr, side) {
  const j = clamp(side === 'P' ? tr.jsP : tr.jsS, 0, 1), p = clamp(side === 'P' ? tr.jcP : tr.jcS, 0, 1);   // p : 0 chariot avant, 1 arrière
  const th = clamp(6 + 70 * Math.pow(j, 1.1), 4, 90);
  const LT = clamp(0.8 * Math.pow(1 - j, 0.8) + 0.45 * (0.5 - p), 0, 1);
  const twist = 3 + 20 * (1 - LT);
  return { th, LT, twist, j, p };
}
export function jibCamber(tr, shape, f) {
  const fr = clamp(tr.furl, 0.4, 1);
  return clamp(0.11 + 0.05 * (0.5 - shape.p) * (1 - f) - 0.035 * tr.back + 0.04 * (1 - fr), 0.04, 0.2);
}

// ----- évaluation d'une voile à profil (grand-voile ou génois) -----
function evalProfile(F, env, kind, tr, sideTack, out) {
  const R = RIG[kind], sg = sideTack;                              // sg = +1 si le vent vient de tribord (voile à bâbord)
  const areaK = kind === 'main' ? RIG.reefs[tr.reef | 0] : clamp(tr.furl, 0.4, 1);
  const sh = kind === 'main' ? mainShape(tr) : jibShape(tr, sg > 0 ? 'P' : 'S');
  const A = R.area * areaK / 3;
  const H = (kind === 'main' ? R.P : R.luff) * (kind === 'main' ? areaK : Math.sqrt(clamp(tr.furl, 0.4, 1)));
  const secs = [];
  for (let k = 0; k < 3; k++) {
    const f = SEC[k], z = R.z0 + f * H;
    const ap = heeled(apparent(env, z), env.phi), th = sh.th + sh.twist * Math.pow(f, 1.5);
    const defl = out.slotDefl || 0;
    const cam = kind === 'main' ? mainCamber(tr, f) : jibCamber(tr, sh, f);
    // vecteurs dans le repère bateau (x avant, y tribord) ; sg donne le côté de la voile : la bôme est du côté sous le vent
    const wy = -Math.sin(ap.beta), wx = -Math.cos(ap.beta);                    // direction de l'air (vers où il va)
    const ct = Math.cos(th * D2R), st = Math.sin(th * D2R);
    const cx = -ct, cy = -sg * st;                                             // corde : du guindant vers la chute
    const nx = st, ny = -sg * ct;                                              // normale côté sous le vent
    const alpha = Math.atan2(wx * nx + wy * ny, wx * cx + wy * cy) / D2R - (kind === 'main' ? defl : 0) + (kind === 'jib' ? 1.5 : 0);
    const pinch = 0.5 * (1 - sstep(10 * D2R, 36 * D2R, Math.abs(ap.beta)));   // trop près du vent : voiles bordées à plat, sillage du mât, fente bouchée
    const c = coeffs(alpha, cam, R.AR, (kind === 'main' ? 0.05 : 0.045) + pinch);
    const q = 0.5 * RHO_A * ap.V * ap.V;
    let px = -wy, py = wx; if (px * nx + py * ny < 0) { px = -px; py = -py; }  // direction de la portance
    const fx = q * A * (c.CL * px + c.CD * wx), fy = q * A * (c.CL * py + c.CD * wy);
    secs.push({ f, z, alpha, att: c.att, luff: c.luff, CL: c.CL, CD: c.CD, V: ap.V, awa: ap.beta / D2R, th });
    acc(F, fx, fy, z, R.xCE, env.phi);
    out.sx += fx; out.sy += fy;
  }
  return { secs, shape: sh, area: A * 3, side: sg };
}

// ----- spinnaker symétrique (tangon, bras, écoute) : modèle par coefficients globaux -----
const SPI = [[30, 0.35, 0.35], [45, 0.62, 0.42], [60, 0.84, 0.45], [80, 0.92, 0.55], [100, 0.85, 0.70], [120, 0.62, 0.85], [140, 0.35, 0.92], [160, 0.18, 0.95], [180, 0.0, 0.95]];
function spiCoef(b) { const d = b / D2R; if (d <= SPI[0][0]) return [SPI[0][1] * d / SPI[0][0], SPI[0][2]]; for (let i = 1; i < SPI.length; i++) if (d <= SPI[i][0]) { const t = (d - SPI[i - 1][0]) / (SPI[i][0] - SPI[i - 1][0]); return [SPI[i - 1][1] + t * (SPI[i][1] - SPI[i - 1][1]), SPI[i - 1][2] + t * (SPI[i][2] - SPI[i - 1][2])]; } return [0, 0.95]; }
function evalSpi(F, env, tr, sg, out) {
  const R = RIG.spi, z = R.z0 + 0.5 * R.hz, ap = heeled(apparent(env, z), env.phi), b = Math.abs(ap.beta);
  const [CL0, CD0] = spiCoef(b);
  // tangon : orienté par le bras ; idéal = perpendiculaire au vent apparent (angle par rapport à l'axe : |β| − 90°)
  const poleDeg = 5 + 95 * clamp(tr.spiGuy, 0, 1), poleOpt = clamp(b / D2R - 90, 5, 100), dG = poleDeg - poleOpt;
  const sOpt = 0.2 + 0.6 * sstep(60 * D2R, 170 * D2R, b), dS = tr.spiSheet - sOpt;
  const eGuy = Math.exp(-((dG / 32) ** 2));
  let eSh = 1, state = 'ok';
  if (dS > 0.14) { eSh = Math.max(0.05, 1 - (dS - 0.14) * 4); state = 'colle'; }              // trop choqué : il faseye / s'effondre
  else if (dS < -0.2) { eSh = Math.max(0.4, 1 + (dS + 0.2) * 1.6); state = 'sur-bordé'; }       // trop bordé : décroche
  if (b < 45 * D2R) { eSh *= 0.2; state = 'vent trop de face'; }
  const E = eGuy * eSh * clamp(tr.spiUp, 0, 1);
  const A = R.area, q = 0.5 * RHO_A * ap.V * ap.V, wy = -Math.sin(ap.beta), wx = -Math.cos(ap.beta);
  const px = Math.abs(Math.sin(ap.beta)), py = -Math.sign(ap.beta || 1) * Math.cos(ap.beta);
  const CL = CL0 * E, CD = CD0 * (0.35 + 0.65 * E);
  const fx = q * A * (CL * px + CD * wx), fy = q * A * (CL * py + CD * wy);
  acc(F, fx, fy, z, R.xCE, env.phi); out.sx += fx; out.sy += fy;
  return { CL, CD, E, state, poleDeg, poleOpt, sOpt, awa: ap.beta / D2R, V: ap.V };
}

// ----- ensemble du gréement : forces, moments, charges des écoutes, diagnostics -----
// env : { wx, wy (air monde, m/s, à 10 m), h, u, v, phi (gîte, rad), sideM (état de bord de la GV, ±1) }
export function sailForces(env, tr) {
  const F = { Fx: 0, Fy: 0, z: 0, n: 0, x: 0 }, diag = { };
  const ap0 = heeled(apparent(env, 8), env.phi), sgn = Math.sign(ap0.beta) || 1;
  const sgM = env.sideM || sgn, sgJ = sgn;
  // génois d'abord (il dévie le flux vers la grand-voile : « effet de fente »)
  let outJ = { sx: 0, sy: 0 }, jib = null, main = null, spi = null;
  const spiOn = tr.spiUp > 0.05;
  if (!spiOn) jib = evalProfile(F, env, 'jib', tr, sgJ, outJ);
  const clJ = jib ? jib.secs.reduce((a, s) => a + s.CL, 0) / 3 : 0;
  const outM = { sx: 0, sy: 0, slotDefl: clamp(3.2 * clJ, 0, 5) };
  const F1 = F.Fx, F2 = F.Fy;
  main = evalProfile(F, env, 'main', tr, sgM, outM);
  // grand-voile à l'ombre du spinnaker au portant
  if (spiOn) { const shade = 1 - 0.45 * sstep(100 * D2R, 140 * D2R, Math.abs(ap0.beta)); F.Fx = F1 + (F.Fx - F1) * shade; F.Fy = F2 + (F.Fy - F2) * shade; outM.sx *= shade; outM.sy *= shade; }
  const outS = { sx: 0, sy: 0 };
  if (spiOn) spi = evalSpi(F, env, tr, sgJ, outS);
  // fardage
  const W = RIG.windage, apw = heeled(apparent(env, W.z), env.phi), qw = 0.5 * RHO_A * apw.V * apw.V * W.A * W.CD;
  F.Fx += qw * -Math.cos(apw.beta); F.Fy += qw * -Math.sin(apw.beta) * Math.cos(env.phi);
  const zc = F.n > 0 ? F.z / F.n : 6, xc = F.n > 0 ? F.x / F.n : 0;
  // centre de poussée : moment de lacet = x·Fy − y·Fx avec y = décalage sous le vent dû à la gîte
  const yce = zc * Math.sin(env.phi), xce = xc;
  const N = xce * F.Fy - yce * F.Fx;
  const Mroll = F.Fy * (zc + 1.1);                                // gîte : force latérale × bras (centre de dérive à 1,1 m sous l'eau), signé comme φ
  // charges d'écoute (N), rapportées au brin de l'écoute avant démultiplication
  const fMain = Math.hypot(outM.sx, outM.sy), fJib = Math.hypot(outJ.sx, outJ.sy), fSpi = Math.hypot(outS.sx, outS.sy);
  return {
    Fx: F.Fx, Fy: F.Fy, N, Mroll, zc,
    loads: { ms: 1.3 * fMain / 1000, js: 0.9 * fJib / 1000, spiSheet: 0.5 * fSpi / 1000, spiGuy: 0.55 * fSpi / 1000 },   // kN dans le palan / la manille
    main, jib, spi, awa: ap0.beta / D2R, aws: ap0.V, side: sgJ,
  };
}
