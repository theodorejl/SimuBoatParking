// Clapot du port : somme de 5 trains d'onde (dispersion eau profonde ω² = g·k).
// Les mêmes paramètres pilotent le shader de l'eau et le mouvement des coques (pilonnement, roulis, tangage).
const G = 9.81;
const BASE = [ // [écart d'angle / vent (rad), longueur d'onde (m), amplitude relative, phase]
  [0.0, 11, 1.0, 0.0], [0.55, 6.5, 0.55, 1.7], [-0.45, 4.2, 0.4, 3.1], [1.2, 2.6, 0.22, 4.4], [-1.05, 1.7, 0.15, 5.9],
];
const SUM = BASE.reduce((a, b) => a + b[2], 0);

// heightCm : hauteur creux-à-crête réglée au menu (0 à 200 cm) = 2 × somme des amplitudes.
// Plus la mer grossit, plus les longueurs d'onde s'allongent (cambrure réaliste : λ ∝ √H au-delà de 20 cm).
// Avec { ampM, periodS } (mode manœuvre) : amplitude = demi-creux, longueur d'onde donnée par la période (λ = gT²/2π),
// et hauteur plafonnée au déferlement (H ≤ λ/7).
export function waveSet(windFromDeg, kn, heightCm, set) {
  const th = windFromDeg * Math.PI / 180, a0 = Math.atan2(Math.cos(th), -Math.sin(th));
  let H = heightCm === undefined ? (0.012 + 0.0042 * kn) * 3.2 : Math.max(0, heightCm) / 100, limited = false, sc;
  if (set) {
    const L0 = G * set.periodS ** 2 / (2 * Math.PI), want = 2 * Math.max(0, set.ampM);
    H = Math.min(want, L0 / 7); limited = want > H + 1e-9; sc = L0 / BASE[0][1];
  } else sc = Math.min(4.5, Math.max(1, Math.sqrt(H / 0.2)));
  const A = H / 2;
  const ws = BASE.map(([da, lam, ra, ph]) => {
    const a = a0 + da, k = 2 * Math.PI / (lam * sc);
    return { dx: Math.cos(a), dy: Math.sin(a), k, w: Math.sqrt(G * k), amp: A * ra / SUM, ph };
  });
  ws.H = H; ws.limited = limited; ws.dir = a0;   // direction de propagation du train principal
  return ws;
}

// Abri du port : derrière la digue la houle est réduite à `k` de sa hauteur, puis revient à 100 % au large (rampe lisse en y).
export function shelterAt(ws, y) {
  const q = ws.shelter; if (!q) return 1;
  const u = Math.min(1, Math.max(0, (y - q.y0) / (q.y1 - q.y0)));
  return q.k + (1 - q.k) * u * u * (3 - 2 * u);
}
export function waveHeight(ws, x, y, t) {
  let h = 0;
  for (const w of ws) h += w.amp * Math.sin((w.dx * x + w.dy * y) * w.k - w.w * t + w.ph);
  return h * shelterAt(ws, y);
}
