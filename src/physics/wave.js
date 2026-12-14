// Clapot du port : somme de 5 trains d'onde (dispersion eau profonde ω² = g·k).
// Les mêmes paramètres pilotent le shader de l'eau et le mouvement des coques (pilonnement, roulis, tangage).
const G = 9.81;
const BASE = [ // [écart d'angle / vent (rad), longueur d'onde (m), amplitude relative, phase]
  [0.0, 11, 1.0, 0.0], [0.55, 6.5, 0.55, 1.7], [-0.45, 4.2, 0.4, 3.1], [1.2, 2.6, 0.22, 4.4], [-1.05, 1.7, 0.15, 5.9],
];
const SUM = BASE.reduce((a, b) => a + b[2], 0);

export function waveSet(windFromDeg, kn) {
  const th = windFromDeg * Math.PI / 180, a0 = Math.atan2(Math.cos(th), -Math.sin(th));
  const A = (0.012 + 0.0042 * kn) * 1.6;   // somme des amplitudes (m) — clapot de port abrité
  return BASE.map(([da, lam, ra, ph]) => {
    const a = a0 + da, k = 2 * Math.PI / lam;
    return { dx: Math.cos(a), dy: Math.sin(a), k, w: Math.sqrt(G * k), amp: A * ra / SUM, ph };
  });
}

export function waveHeight(ws, x, y, t) {
  let h = 0;
  for (const w of ws) h += w.amp * Math.sin((w.dx * x + w.dy * y) * w.k - w.w * t + w.ph);
  return h;
}
