// Tenue à la mer : résistance ajoutée par la houle et tape de l'étrave dans la vague (slamming).
import { waveHeight } from './wave.js';
const RHO = 1025, G = 9.81;

// Résistance ajoutée (formule de type Gerritsma/Beukelman simplifiée) : R ≈ 0,18·ρ·g·ζa²·B²/L en mer de face,
// nulle de l'arrière, croissante avec la vitesse jusqu'à ~1 m/s. Ajoutée dans stepSim (s.sea = { H, dir }).
export function waveDragFx(sea, s, p) {
  if (!sea || !(sea.H > 0.01)) return 0;
  const za = sea.H / 2, B = p.boat.beam, L = p.boat.loa;
  const head = -(Math.cos(s.h) * Math.cos(sea.dir) + Math.sin(s.h) * Math.sin(sea.dir));   // 1 = houle de face
  const R = 0.18 * RHO * G * za * za * B * B / L;
  const ride = sea.lam ? Math.min(1, (4 * L / sea.lam) ** 2) : 1;   // houle bien plus longue que le bateau : il la suit
  return -R * ride * Math.max(0, head) * Math.min(1, Math.max(0, s.u) / 1.0);   // de l’arrière : pas de frein
}

// Détecteur de tape : l'étrave replonge dans l'eau montante plus vite que ce que la coque peut suivre.
export function createSlam() { return { prev: null, rel: 0, cd: 0, last: 0 }; }
export function stepSlam(sl, fm, ws, t, s, L, dt, rib = false) {
  const xb = s.x + Math.cos(s.h) * L * 0.45, yb = s.y + Math.sin(s.h) * L * 0.45;
  const hw = waveHeight(ws, xb, yb, t), bowZ = fm.z + fm.p * L * 0.45, bowV = fm.vz + fm.vp * L * 0.45;
  const rel = hw - bowZ;
  let ev = null;
  if (sl.prev !== null && dt > 0) {
    const vrel = (hw - sl.prev) / dt - bowV;
    sl.cd -= dt;
    const v0 = rib ? 1.6 : 1.4 + 0.06 * L;   // seuil de vitesse verticale relative (m/s)
    if (sl.rel < 0.02 && rel >= 0.02 && vrel > v0 && sl.cd <= 0 && Math.hypot(s.u, s.v) > 1.2) {
      const k = Math.min(1, (vrel - v0) / 4.5 + 0.12);
      ev = { k, x: xb, y: yb, vrel }; sl.cd = 0.7; sl.last = k;
    }
  }
  sl.prev = hw; sl.rel = rel; return ev;
}
