// Dynamique du croiseur de 50 pieds à la voile (sans moteur) : 4 degrés de liberté — avance u, dérive v, lacet r et gîte φ.
// Les forces de voilure viennent de sails.js ; ici : carène, quille, safran, gîte (couple de redressement), bord de la grand-voile.
import { sailForces, defaultTrim, RIG } from './sails.js';
export const HULL = {
  m: 15500, L: 15.2, Lwl: 13.6, B: 4.6, S: 38,            // masse (kg), longueur, flottaison, bau, surface mouillée (m²)
  Ak: 3.3, xk: 0.5, Ar: 0.85, xr: -6.0,                   // quille : aire, position ; safran : aire, position
  GM: 1.8, Ixx: 140000, cRoll: 78000, Iz: 15500 * 3.9 * 3.9 * 1.5,
  rudMax: 34 * Math.PI / 180,
};
const RHO_W = 1025, G = 9.81, D2R = Math.PI / 180, KN = 0.514444;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

export function createSailState(x = 0, y = 0, h = 0) {
  return { x, y, h, u: 0, v: 0, r: 0, phi: 0, p: 0, wheel: 0, rudder: 0, sideM: 0, trim: defaultTrim(), pilot: null, gybe: null, tackT: 0,
    last: null, speed: 0, leeway: 0, helm: 0, rm: 0, hm: 0 };
}

// résistance à l'avancement (N) : frottement (ITTC-57) + résiduaire (courbe en Fn) + supplément de gîte
export function hullResistance(u, phi) {
  const V = Math.abs(u), Fn = V / Math.sqrt(G * HULL.Lwl);
  const Re = V * HULL.Lwl / 1.19e-6, cf = Re > 1e4 ? 0.075 / Math.pow(Math.log10(Re) - 2, 2) : 0.01;
  const Rf = 0.5 * RHO_W * HULL.S * cf * 0.95 * V * V;
  const cr = 0.0007 + 0.0125 * Math.pow(Fn / 0.3, 3) + 0.14 * Math.pow(Math.max(0, Fn - 0.31) / 0.15, 2.0);     // R_r / (Δ g)
  const Rr = HULL.m * G * cr * 0.35;
  return (Rf + Rr) * (1 + 0.55 * Math.sin(phi) ** 2 + 0.02 * Math.abs(phi));
}
export const GZ = phi => HULL.GM * Math.sin(phi) * Math.cos(clamp(0.72 * Math.abs(phi), 0, Math.PI / 2));

// wind : vent à 10 m dans le repère monde { x, y } (m/s, vitesse de l'AIR) ; inp : { steer : -1..1 (clavier) }
export function stepSail(s, wind, inp, dt) {
  const H = HULL, tr = s.trim;
  // gouvernail : roue entraînée par les touches, safran à vitesse limitée
  if (s.pilot) {   // pilote automatique : tient un cap vrai ('heading', rad) ou un angle de vent apparent ('awa', degrés, signé)
    let cmd;
    if (s.pilot.mode === 'awa') { const aw = s.last ? s.last.awa : s.pilot.target; cmd = -0.045 * (Math.abs(s.pilot.target) - Math.abs(aw)) * Math.sign(aw || 1) - 2.2 * s.r; }
    else cmd = 1.6 * wrap(s.pilot.target - s.h) - 2.2 * s.r;
    s.wheel += clamp(clamp(cmd, -1, 1) - s.wheel, -dt * 2, dt * 2);
  } else if (inp.steer) s.wheel = clamp(s.wheel + inp.steer * dt * 0.9, -1, 1);
  else if (inp.center) s.wheel += clamp(-s.wheel, -dt * 1.5, dt * 1.5);
  const rt = s.wheel * H.rudMax, rr = 10 * D2R * dt; s.rudder += clamp(rt - s.rudder, -rr, rr);
  // vent apparent et voiles
  const env = { wx: wind.x, wy: wind.y, h: s.h, u: s.u, v: s.v, phi: s.phi, sideM: s.sideM };
  const apx = sailForces(env, tr);
  // état de bord de la grand-voile : elle passe de l'autre côté quand le vent change de côté ; au portant c'est un empannage
  const beta = apx.awa * D2R;
  if (!s.sideM) s.sideM = Math.sign(beta) || 1;
  else if (Math.abs(beta) > 9 * D2R && Math.sign(beta) !== s.sideM) {
    if (Math.abs(beta) > 100 * D2R) { const swing = tr.ms; s.gybe = { sev: apx.aws * (0.3 + swing), t: 0, th: 3 + 80 * Math.pow(tr.ms, 1.15) }; }
    s.sideM = Math.sign(beta);
  }
  if (s.gybe) s.gybe.t += dt;
  const F = apx;
  const c = Math.cos(s.phi);
  // quille : portance latérale (aire efficace réduite par la gîte)
  const vk = s.v + s.r * H.xk, uu = Math.hypot(s.u, 0.2), ak = Math.atan2(vk, Math.max(Math.abs(s.u), 0.3));
  const CLk = Math.abs(ak) < 0.35 ? 4.0 * ak : Math.sign(ak) * (1.4 - 0.5 * Math.min(1, (Math.abs(ak) - 0.35) / 0.5));
  const Vk2 = s.u * s.u + vk * vk;
  let Yk = -0.5 * RHO_W * H.Ak * (0.9 + 0.1 * c) * Vk2 * CLk;
  const Xind = Math.abs(Yk) * Math.abs(Math.tan(ak)) * 0.9;
  // safran
  const vr = s.v + s.r * H.xr, ar = s.rudder + Math.atan2(vr, Math.max(Math.abs(s.u), 0.3));
  const CLr = Math.abs(ar) < 0.3 ? 3.0 * ar : Math.sign(ar) * (0.9 - 0.9 * Math.min(1, (Math.abs(ar) - 0.3) / 0.6));
  const Yr = -0.5 * RHO_W * H.Ar * (s.u * s.u + vr * vr) * CLr;
  const Xr = Math.abs(Yr) * Math.abs(Math.tan(ar)) * 0.12;
  const Rres = hullResistance(s.u, s.phi) * Math.sign(s.u || 1);
  const mx = H.m * 1.08, my = H.m * 1.9;
  const Fx = F.Fx - Rres - Xind - Xr + H.m * s.v * s.r;
  const Fy = F.Fy + Yk + Yr - H.m * s.u * s.r;
  const Nyaw = F.N + H.xk * Yk + H.xr * Yr - (12000 * (1 + 0.5 * Math.abs(s.u))) * s.r - 9000 * s.r * Math.abs(s.r) * 10;
  s.u += Fx / mx * dt; s.v += Fy / my * dt; s.r += Nyaw / H.Iz * dt;
  // gîte : couple de voilure (signé comme φ) contre redressement et amortissement ; la force latérale est déjà projetée par cos φ
  const Mh = F.Mroll, Mr = H.m * G * GZ(s.phi);
  s.p += (Mh - Mr - H.cRoll * s.p) / H.Ixx * dt; s.phi += s.p * dt; s.phi = clamp(s.phi, -1.6, 1.6);
  // intégration de la position
  const ch = Math.cos(s.h), sh = Math.sin(s.h);
  s.x += (s.u * ch - s.v * sh) * dt; s.y += (s.u * sh + s.v * ch) * dt; s.h += s.r * dt;
  s.speed = Math.hypot(s.u, s.v); s.leeway = Math.atan2(s.v, Math.max(s.u, 0.1)) / D2R;
  s.hm = Mh; s.rm = Mr; s.helm = s.rudder / D2R;
  s.last = F; s.drag = Rres; return s;
}
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export { wrap, KN };
