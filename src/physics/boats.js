// Données des bateaux. Valeurs TYPIQUES de leur classe (pas des fiches constructeur exactes).
export const KN = 0.514444;          // m/s par nœud
export const RHO_W = 1025, RHO_A = 1.225;
const G = 9.81;

// btKgf : poussée du propulseur d'étrave (dimensionnement type Sleipner/Side-Power : SE40 26–34 ft, SE60 29–38 ft,
// SE80 35–48 ft, SE100 35–55 ft, SE130 au-delà / bateaux à fort fardage).
export const BOATS = [
  { id: 'c30', type: 'voilier', name: 'Croiseur 30', ft: 30, loa: 9.3,  beam: 3.3, draft: 1.65, disp: 4800,  hp: 21, vmaxKn: 6.0, mast: 13.5, btKgf: 40 },
  { id: 'c35', type: 'voilier', name: 'Croiseur 35', ft: 35, loa: 10.7, beam: 3.6, draft: 1.75, disp: 6300,  hp: 30, vmaxKn: 6.5, mast: 15.0, btKgf: 60 },
  { id: 'd41', type: 'voilier', name: 'Dufour 41',   ft: 41, loa: 12.4, beam: 4.0, draft: 1.90, disp: 8400,  hp: 40, vmaxKn: 7.0, mast: 17.5, btKgf: 80 },
  { id: 'c45', type: 'voilier', name: 'Croiseur 45', ft: 45, loa: 13.7, beam: 4.3, draft: 2.00, disp: 11500, hp: 55, vmaxKn: 7.3, mast: 19.5, btKgf: 100 },
  { id: 'c50', type: 'voilier', name: 'Croiseur 50', ft: 50, loa: 15.2, beam: 4.6, draft: 2.20, disp: 15500, hp: 75, vmaxKn: 7.7, mast: 21.5, btKgf: 130 },
  // Semi-rigide 10 m : coque planante en V, flotteurs, direction par orientation du moteur.
  // Motorisation 1500 ch (6 fois la référence 250 ch -> 40 nd ; 750 ch -> 59,8 nd auparavant, puis × 2).
  // Vitesse max voulue : le double de la version 750 ch, 119,6 nd (vTarget) ; ce n'est plus un semi-rigide réaliste
  // mais un bateau de record. La poussée suit la référence (∝ P^(2/3)), la carène est recalée pour vTarget (voir ribHull).
  { id: 'rib10', type: 'semi-rigide', name: 'Semi-rigide 10 m', ft: 33, loa: 10.0, beam: 3.4, draft: 0.65, disp: 3600, hp: 1500, ref: { hp: 250, kn: 40 }, vTarget: 119.6, vmaxKn: 0, mast: 0, btKgf: 40 },
  // Catamarans de croisière, mêmes longueurs que les monocoques. Deux moteurs (hp = par moteur), pas de propulseur d'étrave.
  // Repères réels : Lagoon 40 (11,74 × 6,76 m, 10,9 t, 2 × 29 ch), Leopard 45 (13,7 × 7,36 m, ~15 t, 2 × 45 ch),
  // Lagoon 50 (14,75 × 8,10 m, ~21 t). Les 30 pieds de croisière sont rares : valeurs extrapolées.
  { id: 'k30', type: 'catamaran', name: 'Catamaran 30', ft: 30, loa: 9.3,  beam: 5.0, draft: 0.95, disp: 4500,  hp: 15, vmaxKn: 7.0, mast: 13.0, btKgf: 0 },
  { id: 'k35', type: 'catamaran', name: 'Catamaran 35', ft: 35, loa: 10.7, beam: 5.9, draft: 1.10, disp: 7500,  hp: 21, vmaxKn: 7.5, mast: 15.5, btKgf: 0 },
  { id: 'k41', type: 'catamaran', name: 'Catamaran 41', ft: 41, loa: 12.4, beam: 7.0, draft: 1.30, disp: 11500, hp: 40, vmaxKn: 8.0, mast: 19.0, btKgf: 0 },
  { id: 'k45', type: 'catamaran', name: 'Catamaran 45', ft: 45, loa: 13.7, beam: 7.4, draft: 1.45, disp: 15000, hp: 45, vmaxKn: 8.3, mast: 21.5, btKgf: 0 },
  { id: 'k50', type: 'catamaran', name: 'Catamaran 50', ft: 50, loa: 15.2, beam: 8.3, draft: 1.45, disp: 21000, hp: 57, vmaxKn: 8.5, mast: 25.0, btKgf: 0 },
  // Yacht à moteur de 30 m, hélicoptère léger sur le pont supérieur arrière. Repères réels (29–30 m, carène planante) :
  // Azimut Grande 30 Metri 29,1 × 7,07 m, tirant d'eau 2,05 m, 111 t en charge, ~29 nd ; Sunseeker 30M 104 t à mi-charge ;
  // Sanlorenzo SL96 2 × MTU 12V 2000 M96L de 1920 ch, 29 nd ; propulseur d'étrave ~310 kgf pour 30 m (tableau VETUS).
  // hp = par moteur ; vTarget : vitesse max sur laquelle la carène est calée (voir planingHull).
  { id: 'y30', type: 'yacht', name: 'Yacht 30 m', ft: 98, loa: 30.0, beam: 7.0, draft: 2.05, disp: 105000, hp: 1920, vTarget: 29, vmaxKn: 0, mast: 0, btKgf: 310 },
];
export const SAILBOATS = BOATS.filter(b => b.type === 'voilier');
export const isRib = b => b.type === 'semi-rigide';
export const isCat = b => b.type === 'catamaran';
export const CATS = BOATS.filter(isCat);
export const isYacht = b => b.type === 'yacht';

function circlesFor(boat, L) {
  return [-0.46, -0.32, -0.16, 0, 0.16, 0.32, 0.46].map((f, i) => {
    const k = [0.55, 0.85, 1, 1, 0.95, 0.7, 0.3][i];
    const r = Math.max(0.35, boat.beam / 2 * k), lim = L / 2 - r;
    return { x: Math.max(-lim, Math.min(lim, f * L)), y: 0, r };
  });
}
function strips(L, wraw) {
  const xs = [], ws = [], sw = wraw.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 9; i++) { xs.push((-0.45 + 0.1125 * i) * L); ws.push(wraw[i] / sw); }
  return { xs, ws };
}
const bowThruster = (boat, L) => ({ btT: boat.btKgf * G, btX: (isRib(boat) ? 0.36 : 0.40) * L, btHeatMax: 150 });

// opts: { prop: 'fixed'|'folding', rudders: 1|2, handed: 1 (hélice à droite) | -1 } — ignorés pour le semi-rigide
// Marche arrière : la poussée s'annule à vRev (nœuds). Hélice en sens inverse = mauvais rendement et cavitation ;
// un voilier ne dépasse guère 3 à 4 nd en arrière, un hors-bord de 1500 ch environ 8 nd (au-delà il ventile), un yacht 7 nd.
const VREV_KN = { mono: 4.6, cat: 5.4, rib: 9.5, yacht: 8.6 };
export function makeParams(boat, opts = {}) {
  const p = makeParamsBase(boat, opts);
  p.vRev = VREV_KN[isRib(boat) ? 'rib' : isCat(boat) ? 'cat' : isYacht(boat) ? 'yacht' : 'mono'] * KN;
  return p;
}
function makeParamsBase(boat, opts = {}) {
  if (isRib(boat)) return ribParams(boat, opts);
  if (isCat(boat)) return catParams(boat, opts);
  if (isYacht(boat)) return yachtParams(boat);
  const prop = opts.prop || 'fixed';
  const nr = opts.rudders || 1;
  const handed = opts.handed || 1;
  const L = boat.loa, m = boat.disp, vmax = boat.vmaxKn * KN;
  const T0 = 115 * boat.hp;                 // poussée statique N
  const vref = vmax * 1.12, vpitch = 1.6 * vref;
  const Cx = T0 * (1 - vref / vpitch) / (vref * vref);
  const Iz = m * Math.pow(0.27 * L, 2);
  const Aside = 0.5 * L * boat.draft;       // surface latérale immergée équivalente
  const Cq = 0.5 * RHO_W * 0.9 * Aside;     // traînée latérale quadratique
  const Kl = 0.5 * RHO_W * 2.0 * Aside * 0.25; // portance quille (∝ vitesse avant)
  const Ar = 0.010 * L * L;                // surface totale de safran(s)
  const rudders = nr === 1
    ? [{ x: -0.45 * L, y: 0, A: Ar, fw: 0.35 }]
    : [-1, 1].map(sg => ({ x: -0.45 * L, y: sg * 0.26 * boat.beam, A: 0.6 * Ar, fw: 0.005 }));
  const D = 0.035 * L;
  return {
    boat, prop, nRudders: nr, handed, L, m, vmax, T0, vpitch, Cx, outboard: false,
    mx: m * 1.08, my: m * 1.9, Izt: Iz * 1.7, Cq, Kl, strips: strips(L, [.01, .02, .05, .10, .26, .30, .16, .07, .03]),
    Rlin: 90 + 8 * m / 1000,
    rudders, Ad: Math.PI * D * D / 4, washK: 0.8, xProp: -0.40 * L,
    effFwd: prop === 'fixed' ? 1.0 : 0.93,
    effRev: prop === 'fixed' ? 0.72 : 0.50,
    walk: prop === 'fixed' ? 0.30 : 0.25,
    // moteur : régime ralenti/max (diesel), montée/descente en régime, durée de passage de l'inverseur
    nIdle: 0.3, rpmMax: 3000, spoolUp: 1.4, spoolDown: 0.9, shiftTime: 0.7,
    // vent
    Alat: 0.17 * L * L, Afront: 0.045 * L * L, xCE: 0.08 * L,
    circles: circlesFor(boat, L), softHull: false,
    wheelLock: 330, rudderMax: 35, rudderRate: 12,
    ...bowThruster(boat, L),
  };
}

// Catamaran : géométrie commune au modèle 3D et à la physique (entraxe des coques, demi-largeur d'une coque)
export function catGeom(boat) { const d = 0.39 * boat.beam; return { d, rh: boat.beam / 2 - d }; }

// Cercles de contact d'un catamaran : une rangée par coque (étraves aux coins extérieurs), plus une rangée sous la nacelle
// pour qu'un catway ne passe pas entre les coques. ≤ 23 cercles (+ 8 pare-battages < 32 : clés de contact).
function catCircles(boat, L) {
  const { d, rh } = catGeom(boat), out = [];
  const xs = [-0.47, -0.35, -0.235, -0.12, 0, 0.12, 0.235, 0.35, 0.47], ks = [0.9, 1, 1, 1, 1, 1, 0.95, 0.8, 0.45];
  for (const sg of [-1, 1]) xs.forEach((f, i) => { const r = Math.max(0.3, rh * ks[i]), lim = L / 2 - r; out.push({ x: Math.max(-lim, Math.min(lim, f * L)), y: sg * d, r }); });
  for (const [f, k] of [[-0.30, 0.93], [-0.10, 0.95], [0.10, 0.95], [0.26, 0.85]]) out.push({ x: f * L, y: 0, r: Math.min(k * d, L / 2 - Math.abs(f * L) - 0.1) });
  return out;
}
function catParams(boat, opts = {}) {
  const prop = opts.prop || 'fixed';
  const L = boat.loa, B = boat.beam, m = boat.disp, vmax = boat.vmaxKn * KN, { d } = catGeom(boat);
  const T0 = 115 * boat.hp;                         // poussée statique PAR moteur (embase saildrive)
  const vref = vmax * 1.12, vpitch = 1.6 * vref;
  const Cx = 2 * T0 * (1 - vref / vpitch) / (vref * vref);
  const Iz = m * (Math.pow(0.27 * L, 2) + 0.6 * d * d);   // masse répartie sur deux coques écartées
  const Aside = 0.5 * L * boat.draft * 1.1;           // deux coques peu profondes + quillons
  const Cq = 0.5 * RHO_W * 0.9 * Aside;
  const Kl = 0.5 * RHO_W * 2.0 * Aside * 0.25 * 0.5;  // quillons à faible allongement : moitié moins de portance qu'une quille
  const Ar = 0.006 * L * L, D = 0.035 * L;
  const circles = catCircles(boat, L), outer = circles.filter(c => c.y > 0);
  // demi-largeur hors tout (bord extérieur de la coque) le long de la longueur — pour les pare-battages
  const halfBeam = x => {
    if (x <= outer[0].x) return Math.max(0, d + outer[0].r - (outer[0].x - x));
    for (let i = 1; i < outer.length; i++) if (x <= outer[i].x) { const a = outer[i - 1], b = outer[i], t = (x - a.x) / (b.x - a.x); return d + a.r + t * (b.r - a.r); }
    const l = outer[outer.length - 1]; return Math.max(0, d + l.r - (x - l.x));
  };
  return {
    boat, prop, nRudders: 2, handed: 1, L, m, vmax, T0, vpitch, Cx, outboard: false, twin: true,
    engines: [{ y: -d, handed: -1 }, { y: d, handed: 1 }],          // hélices tournant vers l'extérieur
    mx: m * 1.05, my: m * 1.6, Izt: Iz * 1.6, Cq, Kl, strips: strips(L, [.06, .09, .11, .13, .15, .15, .13, .11, .07]),
    Rlin: 90 + 8 * m / 1000,
    rudders: [-1, 1].map((sg, i) => ({ x: -0.44 * L, y: sg * d, A: Ar, fw: 0.35, eng: i })),   // un safran derrière chaque hélice
    Ad: Math.PI * D * D / 4, washK: 0.8, xProp: -0.36 * L,
    effFwd: prop === 'fixed' ? 1.0 : 0.93, effRev: prop === 'fixed' ? 0.72 : 0.50, walk: prop === 'fixed' ? 0.18 : 0.15,
    nIdle: 0.3, rpmMax: 3000, spoolUp: 1.4, spoolDown: 0.9, shiftTime: 0.7,
    Alat: 0.24 * L * L, Afront: 0.11 * L * L, xCE: 0.05 * L,          // grand fardage : nacelle, rouf haut, deux coques
    circles, halfBeam, softHull: false,
    wheelLock: 330, rudderMax: 35, rudderRate: 12,
    btT: 0, btX: 0.4 * L, btHeatMax: 150,                              // pas de propulseur d'étrave
  };
}

// Semi-rigide : la poussée est ORIENTÉE avec le moteur (pas de safran) ; seule l'embase donne un peu de portance.
// Résistance de carène planante : déplacement -> bosse (Fn≈0,5) -> déjaugeage, calée pour atteindre vmax.
// Carène : calée pour que la motorisation de référence (250 ch) donne 40 nd, valeur typique d'un 10 m.
// Motorisation réelle : poussée statique ∝ P^(2/3) (même diamètre d'hélice), hélice au pas adapté à la nouvelle vitesse ;
// la vitesse max sort de l'équilibre poussée = résistance sur cette même carène.
const PITCH = 1.6 * 1.12;                            // vitesse de pas / vitesse max
function ribHull(boat) {
  const L = boat.loa, W = boat.disp * G, sqgL = Math.sqrt(G * L), ref = boat.ref || { hp: boat.hp, kn: boat.vmaxKn };
  const fn0 = Fn => 0.23 * Fn * Fn / (1 + Math.pow(Fn / 0.55, 4)) + 0.075 * Math.exp(-Math.pow((Fn - 0.5) / 0.2, 2));
  const Rlin = 60, Arud = 0.0025 * L * L, Afront = 0.04 * L * L;
  const app = v => 0.015 * 0.5 * RHO_W * v * v * Arud + 0.5 * RHO_A * 0.8 * Afront * v * v;   // embase + fardage
  const T0r = 70 * ref.hp, kT = 1 - 1 / PITCH, T0 = T0r * Math.pow(boat.hp / ref.hp, 2 / 3);
  // carène calée sur la référence (poussée T0r à ref.kn), ou sur la vitesse voulue vTarget avec la poussée réelle T0
  const [Tc, vr] = boat.vTarget ? [T0, boat.vTarget * KN] : [T0r, ref.kn * KN], FnR = vr / sqgL;
  const kFric = (Tc * kT - Rlin * vr - app(vr) - W * fn0(FnR)) / (W * FnR * FnR);
  const resist = u => { const Fn = Math.abs(u) / sqgL; return W * (fn0(Fn) + kFric * Fn * Fn) * (u < 0 ? 1.6 : 1) * Math.sign(u) + Rlin * u; };
  let lo = 0.5, hi = 120;
  for (let i = 0; i < 60; i++) { const v = (lo + hi) / 2; if (resist(v) + app(v) < T0 * kT) lo = v; else hi = v; }
  return { L, W, sqgL, Rlin, Arud, Afront, resist, T0, vmax: lo, vpitch: PITCH * lo, kFric };
}
for (const b of BOATS) if (isRib(b)) b.vmaxKn = Math.round(ribHull(b).vmax / KN * 10) / 10;

// Yacht à moteur : même modèle de carène planante que le semi-rigide (bosse vers Fn 0,5 puis déjaugeage),
// calé pour que la poussée des deux moteurs donne vTarget. Hélices d'arbre de grand pas : ~55 N de poussée
// statique par ch (au lieu de 115 pour l'hélice de voilier et 70 pour le hors-bord).
function yachtHull(boat) {
  const L = boat.loa, W = boat.disp * G, sqgL = Math.sqrt(G * L);
  // bosse plus basse que celle du semi-rigide (5 % du poids au lieu de 7,5 %) : carène longue et fine de yacht ;
  // avec 7,5 % la poussée ne passe pas la bosse et le yacht plafonne vers 18 nd
  const fn0 = Fn => 0.2 * Fn * Fn / (1 + Math.pow(Fn / 0.55, 4)) + 0.05 * Math.exp(-Math.pow((Fn - 0.5) / 0.2, 2));
  const Rlin = 900, Arud = 0.003 * L * L, Afront = 0.058 * L * L;
  const app = v => 0.015 * 0.5 * RHO_W * v * v * Arud + 0.5 * RHO_A * 0.8 * Afront * v * v;   // arbres, chaises, safrans + fardage
  const T0 = 55 * boat.hp, kT = 1 - 1 / PITCH, vr = boat.vTarget * KN, FnR = vr / sqgL;
  const kFric = (2 * T0 * kT - Rlin * vr - app(vr) - W * fn0(FnR)) / (W * FnR * FnR);
  const resist = u => { const Fn = Math.abs(u) / sqgL; return W * (fn0(Fn) + kFric * Fn * Fn) * (u < 0 ? 1.6 : 1) * Math.sign(u) + Rlin * u; };
  // vmax = vitesse de calage ; la poussée réelle 2·T0·(1 − u/vpitch) passe la bosse (vérifié dans tests/yacht.test.mjs)
  return { L, resist, T0, vmax: vr, vpitch: PITCH * vr, Rlin, Afront, kFric, app };
}
for (const b of BOATS) if (isYacht(b)) b.vmaxKn = Math.round(yachtHull(b).vmax / KN * 10) / 10;

function yachtParams(boat) {
  const { L, resist, T0, vmax, vpitch, Rlin, Afront } = yachtHull(boat), m = boat.disp, B = boat.beam, e = 0.23 * B;   // arbres à ±1,6 m
  const Iz = m * Math.pow(0.26 * L, 2), Aside = 0.55 * L * 1.3;   // carène en V + skeg (sans les hélices)
  return {
    boat, prop: 'fixed', nRudders: 2, handed: 1, L, m, vmax, T0, vpitch, Cx: 0, resist, outboard: false, twin: true,
    engines: [{ y: -e, handed: -1 }, { y: e, handed: 1 }],          // hélices tournant vers l'extérieur
    mx: m * 1.05, my: m * 1.5, Izt: Iz * 1.5, Cq: 0.5 * RHO_W * 0.9 * Aside, Kl: 0.5 * RHO_W * 2.0 * Aside * 0.2,
    strips: strips(L, [.06, .09, .11, .13, .14, .14, .13, .11, .09]),
    Rlin,
    rudders: [-1, 1].map((sg, i) => ({ x: -0.43 * L, y: sg * e, A: 0.0013 * L * L, fw: 0.35, eng: i })),   // un safran derrière chaque hélice
    Ad: Math.PI * 1.1 * 1.1 / 4, washK: 0.8, xProp: -0.38 * L,
    effFwd: 1.0, effRev: 0.7, walk: 0.12,
    // MTU 12V 2000 : ralenti ~600 tr/min sur 2450, montée en régime lente (turbo), inverseur hydraulique
    nIdle: 0.245, rpmMax: 2450, spoolUp: 2.4, spoolDown: 1.5, shiftTime: 1.2,
    Alat: 0.18 * L * L, Afront, xCE: 0.03 * L,                     // coque haute + deux ponts de superstructure
    circles: circlesFor(boat, L), softHull: false,
    wheelLock: 330, rudderMax: 35, rudderRate: 10,
    btT: boat.btKgf * G, btX: 0.42 * L, btHeatMax: 1e9,             // propulseur hydraulique : pas de coupure thermique
  };
}

function ribParams(boat) {
  const { L, resist, T0, vmax, vpitch, Rlin, Arud, Afront } = ribHull(boat), m = boat.disp;
  const Iz = m * Math.pow(0.27 * L, 2);
  const Aside = 0.5 * L * boat.draft;
  return {
    boat, prop: 'fixed', nRudders: 0, handed: 1, L, m, vmax, T0, vpitch, Cx: 0, resist, outboard: true,
    mx: m * 1.05, my: m * 1.4, Izt: Iz * 1.5, Cq: 0.5 * RHO_W * 0.7 * Aside, Kl: 0.5 * RHO_W * 2.0 * Aside * 0.25,
    strips: strips(L, [.15, .15, .14, .13, .12, .11, .09, .07, .04]),   // coque en V plus profonde à l'arrière
    Rlin,
    rudders: [{ x: -0.5 * L - 0.4, y: 0, A: Arud, fw: 0 }],  // embase du hors-bord
    Ad: Math.PI * 0.18 * 0.18, washK: 0, xProp: -0.5 * L - 0.4,
    effFwd: 1.0, effRev: 0.6, walk: 0.08,
    nIdle: 0.13, rpmMax: 6000, spoolUp: 0.8, spoolDown: 0.6, shiftTime: 0.4,
    Alat: 0.12 * L * L, Afront, xCE: 0.02 * L,
    circles: circlesFor(boat, L), softHull: true,                      // flotteurs : contacts amortis
    wheelLock: 600, rudderMax: 32, rudderRate: 40,                       // direction hydraulique : ~3,3 tours de butée à butée
    ...bowThruster(boat, L),
  };
}
