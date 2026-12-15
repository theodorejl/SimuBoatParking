// Trimaran volant de la classe Ultim (SVR Lazartigue, plan VPLP mis à l'eau en 2021). Physique pure (aucune dépendance à
// Three.js), testable en Node.
//
// Ce que disent les sources (JOURNAL.md §8.4) :
//  - 32 m × 23 m, environ 15 t, tirant d'eau 4,5 m, tirant d'air 37 m ; 425 m² de toile au près, 645 m² au portant ; voiles
//    d'avant J0 à J3 (Yachting World 2021, VPLP, bateaux.com 2022).
//  - Il vole sur quatre appuis : le foil du flotteur sous le vent, la dérive (avec volet et plan porteur en T), le safran central
//    et le safran du flotteur (bateaux.com). Le foil est en L : partie verticale en S, aile horizontale de 4 m au bout, rotule qui
//    permet de le monter et de le descendre ; on règle son « rake » (incidence) et sa hauteur (Yachting World 2021).
//  - Le pilotage automatique du vol est interdit en Ultim : tous les réglages de foils sont manuels, à l'hydraulique dont la
//    pression vient des moulins à café (Yachting World 2021 et 2026).
//  - Décollage dès 12 nœuds de vent ; « le trimaran ne doit pas être au-dessus de 8-9 nœuds pour permettre le mouvement de
//    descente » du foil, tant sa poussée est forte (bateaux.com). On en tire la règle du jeu : un foil DANS L'EAU ne descend que
//    sous 9 nd ; un foil au vent, hors de l'eau, descend à toute vitesse. Lecture du texte, signalée comme telle au journal.
//  - 40 nd est la norme au reaching ; ≈ 40 nd sous 25 nd de vent à 65–70° du vent réel, 60–65 nd de vent apparent ; record de
//    892 milles en 24 h (37,2 nd de moyenne), pointes au-delà de 50 nd (Yachting World, Wikipédia « Ultim »).
//
// HYPOTHÈSES DU JEU (non publiées) : positions et surfaces des appendices, part de portance de la partie en S du foil, répartition
// de la toile entre grand-voile et J0–J3, surfaces des ris, inerties, coefficients de traînée des coques qui touchent, seuil de
// cavitation. Calées pour retrouver les vitesses publiées (tests/ultim.test.mjs).
//
// Repères : monde x est, y sud ; cap h (rad) 0 = est, croissant = vers tribord. Bateau : x avant, y tribord, z HAUT (m, depuis
// le centre de gravité). Gîte φ > 0 : tribord enfonce. Assiette θ > 0 : étrave haute. Pilonnement z = hauteur du centre de
// gravité au-dessus de l'eau calme.

// Coefficients d'une tranche de voile (grand-voile lattée sur mât-aile, voiles d'avant sur enrouleur) : même forme que coeffs()
// du mode voile (pente de portance selon l'allongement, portance nulle à −90 × creux, faseyement, plaque plane décrochée), mais
// décrochage plus franc et portance max plus haute (≈ 1,4–1,5) : profils de course, mât-aile qui recolle l'écoulement.
export function rigCoeffs(al, camber, AR, par = 0.02) {
  const sl = 0.1097 / (1 + 2 / AR) * 1.1, a0 = -90 * camber, CLmax = 1.25 + 3.5 * camber, as = a0 + CLmax / sl;
  const CLa = clamp(al >= a0 ? sl * (al - a0) : 0.6 * sl * (al - a0), -1, CLmax);
  const ar = al * DEG, sa = Math.sin(ar), ca = Math.cos(ar), CLf = 1.38 * sa * Math.abs(ca), CDf = 1.25 * sa * sa + 0.05;
  const att = 1 / (1 + Math.exp((al - as - 1) / 1.0)), lu = sstep(a0 - 4, a0 + 6, al), kLu = 0.3 + 0.7 * lu;
  const CL = att * CLa * kLu + (1 - att) * CLf;
  const CD = par + att * CLa * CLa * kLu * kLu / (Math.PI * AR * 0.85) + (1 - att) * CDf + 0.05 * (1 - lu) * att;
  return { CL, CD, att, luff: al < a0 + 5 };
}

export const KN = 0.514444, G = 9.81, RHO_W = 1025, RHO_A = 1.225, DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
const slope = AR => 2 * Math.PI * AR / (AR + 2) * 0.9;       // pente de portance d'une aile d'allongement AR (/rad)

const st = (xs, zk, w) => xs.map((x, i) => ({ x, zk: zk[i], w: w[i] }));
export const ULTIM = {
  name: 'Ultim', L: 32, B: 23, m: 15000, z0: 1.7,                     // z0 : hauteur du centre de gravité à l'arrêt
  Ix: 15000 * 6.2 ** 2, Iy: 15000 * 8.5 ** 2, Iz: 15000 * 9.5 ** 2, mx: 1.03, my: 1.15,
  // coques : stations (x, quille z) et poids (m de longueur représentée) ; b = largeur à la flottaison
  hulls: [
    { id: 'main', y: 0, b: 1.4, st: st([-14, -7, 0, 7, 14], [-2.1, -2.3, -2.3, -2.25, -1.8], [4, 7, 7, 7, 5]) },
    { id: 'P', y: -10.5, b: 1.0, st: st([-12, -6, 0, 6, 12.5], [-1.45, -1.6, -1.6, -1.55, -1.2], [3.5, 6, 6, 6, 4.5]) },
    { id: 'S', y: 10.5, b: 1.0, st: st([-12, -6, 0, 6, 12.5], [-1.45, -1.6, -1.6, -1.55, -1.2], [3.5, 6, 6, 6, 4.5]) },
  ],
  // foils en L des flotteurs : puits à x, partie en S de longueur len·pos sous la quille du flotteur, aile horizontale au bout
  // (envergure 4 m vers l'intérieur). kS : part de la partie en S qui porte, aS : son vrillage (incidence en plus de celle de
  // l'aile) — hypothèses : c'est elle qui donne au vol sa stabilité de hauteur (plus le foil sort de l'eau, moins il porte).
  foil: { x: 4.0, y: 10.5, zTop: -1.6, len: 3.8, c: 0.72, kS: 0.4, aS: 3.0, span: 4.0, S: 2.4, AR: 6.7, a0: 3.0, rake: [-3, 6] },
  board: { x: 6.0, y: 0, zTop: -2.3, len: 3.9, c: 0.95, S: 1.6, AR: 5, a0: 2, kFlap: 0.55, flap: [-4, 8] },
  rudC: { x: -15, y: 0, zTop: -2.1, len: 3.3, c: 0.7, S: 0.8, AR: 5 },
  rudF: { x: -12.5, y: 10.5, zTop: -1.45, len: 2.4, c: 0.55, S: 0.4, AR: 5 },
  elev: [-3, 5], helmMax: [25, 6],                                // élévateurs (°) ; barre max à l'arrêt / à 40 nd (°)
  CLmax: 1.0, CD0: 0.0075, cav: [21.5, 28.5],                        // cavitation : de ≈ 42 à 55 nd (m/s)
  vent: { on: 0.16, off: 0.6 },                                      // ventilation : profondeur d'entrée / de sortie (m)
  // gréement : hauteurs au-dessus de l'eau à l'arrêt (m), x du centre de poussée, poids des 3 tranches (bas, milieu, haut)
  rig: {
    main: { A: 285, foot: 2.6, head: 36.5, AR: 4.6, camber: 0.10, x: -1.5, w: [0.45, 0.33, 0.22] },
    jibs: [
      { n: 'J0', A: 360, foot: 2.2, head: 35, AR: 2.4, camber: 0.14, x: 9.5, w: [0.55, 0.32, 0.13], twist: 10, lead: 14 },
      { n: 'J1', A: 140, foot: 2.4, head: 31, AR: 4.2, camber: 0.11, x: 8.5, w: [0.56, 0.32, 0.12], twist: 6, lead: 7 },
      { n: 'J2', A: 95, foot: 2.6, head: 27, AR: 4.0, camber: 0.10, x: 8.0, w: [0.56, 0.32, 0.12], twist: 6, lead: 7 },
      { n: 'J3', A: 55, foot: 3.0, head: 21, AR: 3.6, camber: 0.09, x: 7.5, w: [0.56, 0.32, 0.12], twist: 6, lead: 8 },
    ],
    reefs: [1, 0.8, 0.63, 0.48],                                     // surface de grand-voile restante : 0 à 3 ris
    CdA: 13, zW: 3.5, foilCdA: 1.6, alpha: 0.12,                     // fardage de la plate-forme ; foil sorti de l'eau ; gradient
  },
  // vitesses des réglages (hydraulique au moulin, winchs) : par seconde
  rates: { rake: 1.2, elev: 1.0, flap: 2.0, posDown: 1 / 60, posUp: 1 / 40, ms: 0.25, trav: 0.2, js: 0.25, jib: 1 / 10, reef: 1 / 30, helm: 8 },
  posLimitKn: 9,                                                      // un foil dans l'eau ne descend plus au-delà (bateaux.com)
};
export const JIB_NAMES = ULTIM.rig.jibs.map(j => j.n);

// ----- réglages : valeurs initiales -----
export function defaultSet() {
  return { rakeP: 2.5, rakeS: 2.5, posP: 1, posS: 1, elev: 1.0, flap: 2.0, ms: 0.35, trav: 0.45, js: 0.35, jib: 1, reef: 0 };
}

export function createUltim(x, y, h, opt = {}) {
  const P = opt.P || ULTIM, set = { ...defaultSet(), ...(opt.set || {}) };
  return {
    P, x, y, h, u: opt.u || 0, v: 0, r: 0, z: P.z0 + 0.02, w: 0, th: 0, q: 0, ph: 0, p: 0,
    cmd: { ...set }, act: { ...set, jibA: 1, reefA: set.reef }, helm: 0, helmCmd: 0,
    vent: { P: 0, S: 0, board: 0, rudC: 0, rudF: 0 }, t: 0, dist: 0,
    last: null, events: [], capsized: false, crash: 0, lee: 1, maxKn: 0,
  };
}

// ----- vent apparent et voiles -----
// wv : vitesse de l'AIR à 10 m (m/s, repère monde). Renvoie forces et moments (repère bateau) + mesures pour l'interface.
export function sailForces(s, wv) {
  const P = s.P, R = P.rig, c = Math.cos(s.h), sn = Math.sin(s.h);
  const bx = c * wv.x + sn * wv.y, by = -sn * wv.x + c * wv.y;          // air, repère bateau (10 m)
  const lift = s.z - P.z0, cph = Math.cos(s.ph);
  const out = { X: 0, Y: 0, Z: 0, K: 0, M: 0, N: 0, sec: [], awa: 0, aws: 0, beta: 0 };
  const a = s.act, side = (k, z) => {                                    // vent apparent à la hauteur z (m au-dessus de l'eau)
    const g = Math.pow(Math.max(z, 1) / 10, R.alpha), fx = s.u - g * bx, fy = (s.v - g * by) * cph;
    return { V: Math.hypot(fx, fy), beta: Math.atan2(fy, fx) };
  };
  const ap10 = side(0, 10 + lift); out.awa = ap10.beta / DEG; out.aws = ap10.V; out.beta = ap10.beta;
  s.lee = ap10.beta >= 0 ? -1 : 1;                                      // côté sous le vent (signe de y) : vent de tribord → bâbord
  const add = (A, cl, cd, beta, V, z, x) => {
    const q = 0.5 * RHO_A * V * V, sg = beta >= 0 ? 1 : -1;
    const fx = q * A * (cl * sg * Math.sin(beta) - cd * Math.cos(beta)), fy = q * A * (-cl * sg * Math.cos(beta) - cd * Math.sin(beta));
    const zb = z - P.z0;                                                  // hauteur depuis le centre de gravité
    out.X += fx; out.Y += fy * cph; out.Z += -fy * Math.sin(s.ph); out.K += fy * zb; out.M += -fx * zb; out.N += fy * x;
  };
  // grand-voile : angle de bôme (chariot, puis écoute choquée en grand) et vrillage (écoute)
  const m = R.main, mA = m.A * (R.reefs[Math.floor(a.reefA)] + (R.reefs[Math.min(3, Math.ceil(a.reefA))] - R.reefs[Math.floor(a.reefA)]) * (a.reefA % 1));
  const headM = m.foot + (m.head - m.foot) * Math.sqrt(mA / m.A);
  const boom = -5 + 35 * a.trav + 50 * Math.max(0, a.ms - 0.55) / 0.45, twist = 3 + 22 * a.ms;
  out.boom = boom; out.mainA = mA;
  let flapM = 0, flapJ = 0, attM = 0, attJ = 0;
  for (let i = 0; i < 3; i++) {
    const hr = (i + 0.5) / 3, z = m.foot + (headM - m.foot) * hr + lift, ap = side(0, z);
    const al = Math.abs(ap.beta) / DEG - boom - twist * hr, k = rigCoeffs(al, m.camber * (1 - 0.35 * a.ms), m.AR, 0.025);
    add(mA * m.w[i], k.CL, k.CD, ap.beta, ap.V, z, m.x);
    if (k.luff) flapM += m.w[i]; attM += m.w[i] * k.att; out.sec.push({ sail: 'main', al, cl: k.CL, luff: k.luff });
  }
  // voile d'avant : angle d'écoute ; surface réduite pendant un changement de voile (on roule l'une, on déroule l'autre)
  const j = R.jibs[a.jib], jA = j.A * a.jibA, jd = j.lead + 50 * a.js;
  out.jibAng = jd; out.jibA = jA;
  if (jA > 1) for (let i = 0; i < 3; i++) {
    const hr = (i + 0.5) / 3, z = j.foot + (j.head - j.foot) * hr * 0.92 + lift, ap = side(0, z);
    const al = Math.abs(ap.beta) / DEG - jd - j.twist * hr, k = rigCoeffs(al, j.camber, j.AR, 0.02);
    add(jA * j.w[i], k.CL, k.CD, ap.beta, ap.V, z, j.x);
    if (k.luff) flapJ += j.w[i]; attJ += j.w[i] * k.att; out.sec.push({ sail: 'jib', al, cl: k.CL, luff: k.luff });
  }
  // fardage de la plate-forme (coques, bras, filets), et des foils descendus mais sortis de l'eau
  const V = ap10.V, qa = 0.5 * RHO_A * V * V, dirx = -Math.cos(ap10.beta), diry = -Math.sin(ap10.beta);
  const fa = R.CdA + R.foilCdA * ((s.last && s.last.foilAir) || 0), zW = R.zW - P.z0 + lift;
  out.X += qa * fa * dirx; out.Y += qa * fa * diry; out.K += qa * fa * diry * zW; out.M += -qa * fa * dirx * zW;
  out.luffM = flapM; out.luffJ = flapJ; out.attM = attM; out.attJ = attJ;
  return out;
}

// ----- hydrodynamique : appendices et coques -----
// Profondeur d'un point du bateau (m sous la surface, < 0 : hors de l'eau)
function depthAt(s, xb, yb, zb, env) {
  const zw = s.z + zb * Math.cos(s.ph) * Math.cos(s.th) + xb * Math.sin(s.th) - yb * Math.sin(s.ph);
  let eta = 0;
  if (env && env.wave) { const c = Math.cos(s.h), sn = Math.sin(s.h); eta = env.wave(s.x + c * xb - sn * yb, s.y + sn * xb + c * yb); }
  return eta - zw;
}
// facteur de surface libre d'une aile horizontale à la profondeur d (corde c)
const surf = (d, c) => d <= 0 ? 0 : (1 - 0.5 * Math.exp(-2 * d / c)) * sstep(0, 0.35 * c, d);

function hydro(s, env, F) {
  const P = s.P, u = Math.max(0.3, s.u), q = 0.5 * RHO_W * u * u, cav = sstep(P.cav[0], P.cav[1], s.u), a = s.act;
  const info = { foil: {}, tip: {}, hulls: {}, foilAir: 0 };
  // aile horizontale (portance verticale) au point (x, y, z) ; set = calage (°) ; ventKey : état de ventilation
  const wing = (key, x, y, z, S, AR, set, c) => {
    const d = depthAt(s, x, y, z, env), vk = s.vent[key] || 0;
    if (d <= 0) { s.vent[key] = 0; return { d, L: 0, D: 0 }; }
    if (!vk && d < P.vent.on && s.u > 6) s.vent[key] = 1; else if (vk && d > P.vent.off) s.vent[key] = 0;
    const w = s.w + s.q * x - s.p * y, al = set * DEG + s.th - w / u;
    const CLm = P.CLmax * (1 - 0.5 * cav), CLr = clamp(slope(AR) * al, -CLm, CLm) * surf(d, c) * (s.vent[key] ? 0.2 : 1);
    const CD = P.CD0 + CLr * CLr / (Math.PI * AR * 0.85) + 0.02 * cav + (s.vent[key] ? 0.05 : 0) + (Math.abs(slope(AR) * al) > CLm ? 0.04 : 0);
    const L = q * S * CLr, D = q * S * CD;
    F.Z += L; F.X -= D; F.M += L * x + D * z; F.K += -L * y; F.N += D * y;
    return { d, L, D, al: al / DEG, vent: !!s.vent[key] };
  };
  // partie verticale (effort latéral) entre zTop et zTop − len ; kS : part qui porte aussi verticalement (foil en S)
  const strut = (x, y, zTop, len, c, steer, kS = 0, setV = 0) => {
    const dTop = depthAt(s, x, y, zTop, env), dBot = depthAt(s, x, y, zTop - len, env);
    const li = clamp(dBot - Math.max(dTop, 0), 0, len); if (li <= 0.01) return { li: 0, Y: 0, D: 0, L: 0 };
    const zc = zTop - len + li / 2, A = li * c, ARe = Math.max(0.6, 1.6 * li / c);
    // en marche arrière (bout au vent), l'eau arrive par l'arrière : la barre agit à l'envers
    // pression dynamique locale (aussi en marche arrière : la barre reste efficace quand le bateau recule)
    const ur = s.u - s.r * y, ul = Math.max(0.3, Math.abs(ur)), vl = s.v + s.r * x + s.p * zc, beta = Math.atan2(vl, ul) + steer * (ur < 0 ? -1 : 1);
    const ql = 0.5 * RHO_W * ul * ul, sgu = ur < 0 ? -1 : 1;
    const CLm = 0.9 * (1 - 0.5 * cav), CL = clamp(slope(ARe) * beta, -CLm, CLm), Y = -ql * A * CL;
    const D = ql * A * (P.CD0 + CL * CL / (Math.PI * ARe * 0.8) + 0.02 * cav) * sgu;
    F.Y += Y; F.X -= D; F.N += Y * x + D * y; F.K += Y * zc; F.M += D * zc;
    let L = 0;
    if (kS > 0) {                                                         // partie en S du foil : porte comme une aile de faible allongement
      const w = s.w + s.q * x - s.p * y, al = setV * DEG + s.th - w / Math.max(0.3, s.u), CLv = clamp(slope(4) * al, -0.9, 0.9) * kS * (1 - 0.5 * cav);
      L = q * A * CLv; F.Z += L; F.M += L * x; F.K += -L * y; F.X -= q * A * CLv * CLv / (Math.PI * 4 * 0.8);
    }
    return { li, Y, D, L };
  };
  // foils des flotteurs (P = bâbord y < 0, S = tribord y > 0)
  for (const k of ['P', 'S']) {
    const sg = k === 'P' ? -1 : 1, fo = P.foil, pos = a['pos' + k], rake = a['rake' + k];
    if (pos < 0.02) { info.foil[k] = { li: 0, L: 0, Y: 0, d: -1, tipD: -1 }; continue; }
    const len = fo.len * pos, yS = sg * fo.y, yT = sg * (fo.y - fo.span / 2), zT = fo.zTop - len;
    const sh = strut(fo.x, yS, fo.zTop, len, fo.c, 0, fo.kS, rake + fo.a0 + fo.aS);
    const tp = wing(k, fo.x, yT, zT, fo.S * sstep(0.05, 0.4, pos), fo.AR, rake + fo.a0, fo.S / fo.span);
    info.foil[k] = { li: sh.li, L: sh.L + tp.L, Ls: sh.L, Lt: tp.L, Y: sh.Y, tipD: tp.d, al: tp.al, vent: tp.vent, D: sh.D + tp.D };
    if (tp.d < 0 && sh.li < 0.05) info.foilAir += pos;
  }
  // dérive (volet sur le plan porteur en T), safran central, safran du flotteur sous le vent (les deux safrans de flotteur existent ;
  // celui du flotteur au vent est presque toujours hors de l'eau)
  const bd = P.board, hd = s.helm * DEG;
  const bS = strut(bd.x, 0, bd.zTop, bd.len, bd.c, 0), bT = wing('board', bd.x, 0, bd.zTop - bd.len, bd.S, bd.AR, bd.a0 + bd.kFlap * a.flap, bd.S / 2.4);
  const rc = P.rudC, rS = strut(rc.x, 0, rc.zTop, rc.len, rc.c, hd), rT = wing('rudC', rc.x, 0, rc.zTop - rc.len, rc.S, rc.AR, a.elev, rc.S / 2);
  let rfL = 0, rfY = 0;
  for (const sg of [-1, 1]) {
    const rf = P.rudF, y = sg * rf.y, sS = strut(rf.x, y, rf.zTop, rf.len, rf.c, hd), sT = wing(sg < 0 ? 'rudFP' : 'rudFS', rf.x, y, rf.zTop - rf.len, rf.S, rf.AR, a.elev, rf.S / 1.4);
    rfL += sT.L; rfY += sS.Y;
  }
  info.board = { L: bT.L, Y: bS.Y, d: bT.d, vent: bT.vent }; info.rud = { L: rT.L + rfL, Y: rS.Y + rfY, d: rT.d, vent: rT.vent };
  // coques : poussée d'Archimède par tranches, portance dynamique et traînée quand elles touchent
  let wet = 0;
  for (const H of P.hulls) {
    let imm = 0, Dh = 0;
    for (const t of H.st) {
      const d = depthAt(s, t.x, H.y, t.zk, env); if (d <= 0) continue;
      const di = Math.min(d, 2.6), A = H.b * di * 0.8, B = RHO_W * G * A * t.w;
      const ul = s.u - s.r * H.y, wl = s.w + s.q * t.x - s.p * H.y, vl = s.v + s.r * t.x;
      // portance dynamique : la coque fine ne « plane » qu'à grande vitesse (au-delà de ≈ 12–25 nd) ; en dessous, coque de déplacement
      const qd = 0.5 * RHO_W * ul * Math.abs(ul), Ldyn = Math.max(0, qd) * H.b * Math.min(di, 0.8) * t.w / 7 * 0.35 * sstep(6, 13, Math.abs(ul));
      const damp = -RHO_W * H.b * t.w * (0.6 * Math.abs(wl) + 0.8) * wl;
      const Fz = B + Ldyn + damp;
      const Dx = (Ldyn * 0.25 + Math.abs(qd) * ((H.b + 2 * di) * t.w * 0.0022 + H.b * di * 0.012 * (t.w / 7))) * Math.sign(ul);
      const Yl = -0.5 * RHO_W * 0.9 * di * t.w * Math.abs(vl) * vl - 0.5 * RHO_W * Math.abs(ul) * di * t.w * 0.6 * vl;
      const zc = t.zk + di / 2;
      F.Z += Fz; F.X -= Dx; F.Y += Yl; F.M += Fz * t.x + Dx * zc; F.K += -Fz * H.y + Yl * zc; F.N += Yl * t.x + Dx * H.y;
      imm += A * t.w; Dh += Dx;
    }
    info.hulls[H.id] = { vol: imm, D: Dh }; wet += imm;
  }
  info.wet = wet;
  return info;
}

// Forces et moments totaux (repère bateau) — utilisé par l'intégration et par les plages vertes du panneau.
export function forces(s, env) {
  const F = { X: 0, Y: 0, Z: -s.P.m * G, K: 0, M: 0, N: 0 };
  const sa = sailForces(s, env.wv);
  F.X += sa.X; F.Y += sa.Y; F.Z += sa.Z; F.K += sa.K; F.M += sa.M; F.N += sa.N;
  const hy = hydro(s, env, F);
  return { F, sa, hy };
}

// ----- réglages : déplacement des vérins et des écoutes vers les consignes -----
function actuate(s, dt) {
  const P = s.P, r = P.rates, a = s.act, c = s.cmd, mv = (k, rate) => { a[k] += clamp(c[k] - a[k], -rate * dt, rate * dt); };
  // largage d'urgence (s.dump > 0) : écoutes et chariot filent quatre fois plus vite (on libère le bout du winch)
  const dump = s.dump > 0 ? 4 : 1; if (s.dump > 0) s.dump -= dt;
  mv('rakeP', r.rake); mv('rakeS', r.rake); mv('elev', r.elev); mv('flap', r.flap); mv('ms', r.ms * dump); mv('trav', r.trav * dump); mv('js', r.js * dump);
  const kn = Math.abs(s.u) / KN;
  for (const k of ['P', 'S']) {                                          // descente : impossible au-dessus de 9 nd si le foil est dans l'eau
    const key = 'pos' + k, d = c[key] - a[key], wet = s.last && s.last.hy.foil[k] && (s.last.hy.foil[k].li > 0.05 || s.last.hy.foil[k].tipD > 0);
    if (d > 0) { const ok = !wet || kn <= P.posLimitKn; a[key] += ok ? Math.min(d, r.posDown * dt) : 0; s.posBlocked = s.posBlocked || (!ok && k); }
    else a[key] += Math.max(d, -r.posUp * dt);
  }
  if (c.jib !== a.jib) { a.jibA = Math.max(0, a.jibA - r.jib * dt); if (a.jibA <= 0) a.jib = c.jib; }
  else a.jibA = Math.min(1, a.jibA + r.jib * dt);
  a.reefA += clamp(c.reef - a.reefA, -r.reef * dt, r.reef * dt); a.reef = Math.round(a.reefA);
  const hm = helmMax(s);
  s.helm += clamp(clamp(s.helmCmd, -1, 1) * hm - s.helm, -r.helm * dt, r.helm * dt);
}
export const helmMax = s => s.P.helmMax[0] + (s.P.helmMax[1] - s.P.helmMax[0]) * sstep(2, 20.6, Math.abs(s.u));

// Un pas de simulation. env : { wv (air à 10 m, m/s monde), wave(x, y) → hauteur d'eau (m) ou null }
export function stepUltim(s, env, dt) {
  const P = s.P; s.posBlocked = false;
  actuate(s, dt);
  const r = forces(s, env), F = r.F;
  s.last = { ...r, foilAir: r.hy.foilAir };
  // intégration semi-implicite
  s.u += (F.X / (P.m * P.mx) + s.v * s.r) * dt;
  s.v += (F.Y / (P.m * P.my) - s.u * s.r) * dt;
  s.r += F.N / P.Iz * dt;
  s.w += F.Z / P.m * dt; s.q += F.M / P.Iy * dt; s.p += F.K / P.Ix * dt;
  s.z += s.w * dt; s.th += s.q * dt; s.ph += s.p * dt;
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  s.x += (s.u * c - s.v * sn) * dt; s.y += (s.u * sn + s.v * c) * dt; s.h = wrap(s.h + s.r * dt);
  s.t += dt; s.dist += Math.hypot(s.u, s.v) * dt; s.maxKn = Math.max(s.maxKn, s.u / KN);
  // chavirage : la gîte passe 32° (le flotteur au vent est à la verticale du flotteur sous le vent : plus rien ne le retient)
  if (!s.capsized && Math.abs(s.ph) > 32 * DEG) { s.capsized = true; s.events.push({ t: s.t, k: 'capsize' }); }
  if (!s.capsized && s.th < -7 * DEG && s.u > 10 && !s.nose) { s.nose = true; s.events.push({ t: s.t, k: 'nose' }); }
  if (s.nose && s.th > -2 * DEG) s.nose = false;
  return r;
}

// ----- mesures pour l'interface et le pilote automatique -----
// hauteur au-dessus de l'eau calme de la quille d'une coque (au milieu), m
export function keelHeight(s, id) {
  const H = s.P.hulls.find(h => h.id === id), t = H.st[2];
  return s.z + t.zk * Math.cos(s.ph) * Math.cos(s.th) + t.x * Math.sin(s.th) - H.y * Math.sin(s.ph);
}
export function flightInfo(s) {
  const lee = s.lee > 0 ? 'S' : 'P', wind = lee === 'S' ? 'P' : 'S', hy = s.last && s.last.hy;
  const main = keelHeight(s, 'main'), leeH = keelHeight(s, lee), windH = keelHeight(s, wind);
  const fo = hy ? hy.foil[lee] : null, tipD = fo ? fo.tipD : -1, W = s.P.m * G;
  const share = hy ? { foil: (fo ? fo.L : 0) / W, board: hy.board.L / W, rud: hy.rud.L / W, hull: 0 } : null;
  const flying = hy ? hy.wet < 0.05 : false;
  return { lee, wind, main, leeH, windH, tipD, flying, share, vent: fo ? fo.vent : false, pitch: s.th / DEG, heel: s.ph / DEG, wet: hy ? hy.wet : 0 };
}

// ----- équilibre de vol (pour les plages vertes du panneau et les tests) -----
// Cherche, pour des réglages donnés (over : valeurs de s.act remplacées), la hauteur, l'assiette et la gîte où les forces
// verticales et les moments de tangage et de roulis s'annulent, à vitesse, dérive et cap figés (Newton à 3 inconnues).
export function equilibrium(s, env, over = {}, it = 6) {
  const e = { ...s, act: { ...s.act, ...over }, vent: { ...s.vent }, w: 0, q: 0, p: 0, r: 0, events: [] }, envS = { wv: env.wv, wave: null };
  const f = () => { const F = forces(e, envS).F; return [F.Z, F.M, F.K]; };
  const D = [0.05, 0.2 * DEG, 0.3 * DEG], keys = ['z', 'th', 'ph'], lim = [0.6, 1.0 * DEG, 2.0 * DEG];
  let r0 = f(), ok = false;
  for (let k = 0; k < it; k++) {
    const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let j = 0; j < 3; j++) { e[keys[j]] += D[j]; const r1 = f(); e[keys[j]] -= D[j]; for (let i = 0; i < 3; i++) J[i][j] = (r1[i] - r0[i]) / D[j]; }
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const d0 = det(J); if (!isFinite(d0) || Math.abs(d0) < 1e-6) break;
    const dx = [0, 1, 2].map(j => { const m = J.map((row, i) => row.map((v, c) => (c === j ? -r0[i] : v))); return det(m) / d0; });
    for (let j = 0; j < 3; j++) e[keys[j]] += clamp(dx[j], -lim[j], lim[j]);
    r0 = f();
    if (Math.abs(r0[0]) < 300 && Math.abs(r0[1]) < 3000 && Math.abs(r0[2]) < 3000) { ok = true; break; }
  }
  const fi = flightInfo(e);
  return { ok, z: e.z, th: e.th, ph: e.ph, leeH: fi.leeH, main: fi.main, windH: fi.windH, tipD: fi.tipD, pitch: fi.pitch, heel: fi.heel, X: e.last ? 0 : forces(e, envS).F.X };
}

// Valeur d'un réglage (keys : clés de s.act, dans range) pour laquelle une mesure prise à l'équilibre de vol (measure(eq)) vaut
// target : rake → hauteur du flotteur sous le vent, volet → hauteur de la coque centrale, élévateurs → assiette. La réponse est
// très raide (un quart de degré de rake déplace le flotteur d'un demi-mètre) et l'équilibre n'est calculable que près de l'état
// présent : on part du réglage actuel, on avance par pas croissants en repartant à chaque fois de l'équilibre précédent
// (continuation), puis bissection. Renvoie la valeur, le bout atteint si la cible est hors de portée, ou null.
export function settingFor(s, env, keys, range, measure, target) {
  const ks = Array.isArray(keys) ? keys : [keys], span = range[1] - range[0];
  const ev = (base, v) => { const o = {}; for (const k of ks) o[k] = v; return equilibrium(base, env, o, 6); };
  const seed = e => ({ ...s, z: e.z, th: e.th, ph: e.ph });
  let v = clamp(s.act[ks[0]], range[0], range[1]), e = ev(s, v); if (!e.ok) return null;
  let m = measure(e) - target; if (Math.abs(m) < 1e-3) return v;
  const d = span * 0.004, e1 = ev(seed(e), v + d); if (!e1.ok) return null;
  const sl = (measure(e1) - measure(e)) / d; if (!sl) return null;
  const dir = -Math.sign(m) * Math.sign(sl); let step = span * 0.012;
  for (let i = 0; i < 14; i++) {
    const vn = clamp(v + dir * step, range[0], range[1]), en = ev(seed(e), vn); if (!en.ok) return v;
    const mn = measure(en) - target;
    if (mn * m <= 0) {                                                    // cible franchie : bissection entre v et vn
      let a = v, b = vn, ea = e;
      for (let j = 0; j < 5; j++) { const c = (a + b) / 2, ec = ev(seed(ea), c); if (!ec.ok) break; const mc = measure(ec) - target; if (mc * m > 0) { a = c; ea = ec; } else b = c; }
      return (a + b) / 2;
    }
    v = vn; e = en; m = mn; step *= 1.6;
    if (vn === range[0] || vn === range[1]) return vn;
  }
  return v;
}
