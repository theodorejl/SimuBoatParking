// Données des 5 voiliers. Valeurs TYPIQUES de leur classe (pas des fiches constructeur exactes).
export const KN = 0.514444;          // m/s par nœud
export const RHO_W = 1025, RHO_A = 1.225;

export const BOATS = [
  { id: 'c30', name: 'Croiseur 30', ft: 30, loa: 9.3,  beam: 3.3, draft: 1.65, disp: 4800,  hp: 21, vmaxKn: 6.0, mast: 13.5 },
  { id: 'c35', name: 'Croiseur 35', ft: 35, loa: 10.7, beam: 3.6, draft: 1.75, disp: 6300,  hp: 30, vmaxKn: 6.5, mast: 15.0 },
  { id: 'd41', name: 'Dufour 41',   ft: 41, loa: 12.4, beam: 4.0, draft: 1.90, disp: 8400,  hp: 40, vmaxKn: 7.0, mast: 17.5 },
  { id: 'c45', name: 'Croiseur 45', ft: 45, loa: 13.7, beam: 4.3, draft: 2.00, disp: 11500, hp: 55, vmaxKn: 7.3, mast: 19.5 },
  { id: 'c50', name: 'Croiseur 50', ft: 50, loa: 15.2, beam: 4.6, draft: 2.20, disp: 15500, hp: 75, vmaxKn: 7.7, mast: 21.5 },
];

// opts: { prop: 'fixed'|'folding', rudders: 1|2, handed: 1 (hélice à droite) | -1 }
export function makeParams(boat, opts = {}) {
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
  const xs = [], ws = [];
  const wraw = [.01, .02, .05, .10, .26, .30, .16, .07, .03];
  const sw = wraw.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 9; i++) { xs.push((-0.45 + 0.1125 * i) * L); ws.push(wraw[i] / sw); }
  const Ar = 0.010 * L * L;                // surface totale de safran(s)
  const rudders = nr === 1
    ? [{ x: -0.45 * L, y: 0, A: Ar, fw: 0.35 }]
    : [-1, 1].map(sg => ({ x: -0.45 * L, y: sg * 0.26 * boat.beam, A: 0.6 * Ar, fw: 0.005 }));
  const D = 0.035 * L;
  return {
    boat, prop, nRudders: nr, handed, L, m, vmax, T0, vpitch, Cx,
    mx: m * 1.08, my: m * 1.9, Izt: Iz * 1.7, Cq, Kl, strips: { xs, ws },
    Rlin: 90 + 8 * m / 1000,
    rudders, Ad: Math.PI * D * D / 4, washK: 0.8, xProp: -0.40 * L,
    effFwd: prop === 'fixed' ? 1.0 : 0.93,
    effRev: prop === 'fixed' ? 0.72 : 0.50,
    walk: prop === 'fixed' ? 0.30 : 0.25,
    // vent
    Alat: 0.17 * L * L, Afront: 0.045 * L * L, xCE: 0.08 * L,
    // collisions : cercles le long de l'axe
    circles: [-0.46, -0.32, -0.16, 0, 0.16, 0.32, 0.46].map((f, i) => {
      const k = [0.55, 0.85, 1, 1, 0.95, 0.7, 0.3][i];
      const r = Math.max(0.35, boat.beam / 2 * k), lim = L / 2 - r;
      return { x: Math.max(-lim, Math.min(lim, f * L)), y: 0, r };
    }),
    wheelLock: 330, rudderMax: 35,
  };
}
