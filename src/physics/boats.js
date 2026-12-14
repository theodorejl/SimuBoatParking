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
  // Motorisation 750 ch (3 fois la référence). La carène est calée sur la référence typique 250 ch -> 40 nd ;
  // vmaxKn est calculée à partir de cette carène (voir ribHull).
  { id: 'rib10', type: 'semi-rigide', name: 'Semi-rigide 10 m', ft: 33, loa: 10.0, beam: 3.4, draft: 0.65, disp: 3600, hp: 750, ref: { hp: 250, kn: 40 }, vmaxKn: 0, mast: 0, btKgf: 40 },
];
export const SAILBOATS = BOATS.filter(b => b.type === 'voilier');
export const isRib = b => b.type === 'semi-rigide';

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
export function makeParams(boat, opts = {}) {
  if (isRib(boat)) return ribParams(boat, opts);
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
  const vr = ref.kn * KN, T0r = 70 * ref.hp, FnR = vr / sqgL, kT = 1 - 1 / PITCH;
  const kFric = (T0r * kT - Rlin * vr - app(vr) - W * fn0(FnR)) / (W * FnR * FnR);
  const resist = u => { const Fn = Math.abs(u) / sqgL; return W * (fn0(Fn) + kFric * Fn * Fn) * (u < 0 ? 1.6 : 1) * Math.sign(u) + Rlin * u; };
  const T0 = T0r * Math.pow(boat.hp / ref.hp, 2 / 3);
  let lo = 0.5, hi = 80;
  for (let i = 0; i < 60; i++) { const v = (lo + hi) / 2; if (resist(v) + app(v) < T0 * kT) lo = v; else hi = v; }
  return { L, W, sqgL, Rlin, Arud, Afront, resist, T0, vmax: lo, vpitch: PITCH * lo };
}
for (const b of BOATS) if (isRib(b)) b.vmaxKn = Math.round(ribHull(b).vmax / KN * 10) / 10;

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
