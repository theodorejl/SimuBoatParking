// Modèle de kite « fenêtre de vol » — PORT du dépôt de l'utilisateur theodorejl/5-Code (game/js/40_kite.js), sans DOM ni globales.
//
// Fenêtre de vol : quart de sphère autour du point d'attache, centré sous le vent apparent.
//   az  : azimut dans la fenêtre (°), 0 = sous le vent apparent, ± 88° = bords ;  el : élévation (°), 0 = surface, 90 = zénith.
//   dir : direction de déplacement du kite dans la fenêtre (0 = vers le haut, 90 = vers +az), commandée par les lignes arrière.
//   trim : puissance 0 (tout choqué) → 1 (bordé), commandée par les lignes avant.
// Le kite tire vers sa position : azRel = apparent_down + az (angle depuis l'étrave, + = tribord).
// Hérité de 5-Code (compressions de jeu, pas de la physique) : vitesse angulaire « volontairement compressée » (20–75 °/s),
// finesse effective LD0·(0,5 + 0,5·trim), tension limite ≈ 1,15 kN par m², Va = Wa·wf·√(1+LD²).
// Conventions : angles en degrés ici ; air = { Wa (m/s, vent apparent), down (° depuis l'étrave, + tribord) }.
export const RHO_AIR = 1.225, DEG = Math.PI / 180;
export const KITE = { CL: 1.0, LD0: 4.2, LREAL: 200, TMAX_PER_M2: 1.15 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const norm180 = a => { a = (a + 180) % 360; if (a < 0) a += 360; return a - 180; };

export function createKite(area = 25, line = 60) {
  return { area, L: line, tmax: KITE.TMAX_PER_M2 * area, agil: clamp(Math.pow(25 / area, 0.3), 0.6, 1.45),
    deployed: true, dep: 1, az: 0, el: 75, dir: 90, trim: 0.6, T: 0, fwd: 0, lat: 0, Va: 0, wf: 0, azRel: 0, overload: 0, crashed: 0,
    state: 'flying', events: [], trail: [] };
}
export const kiteAlt = (k, anchorH) => anchorH + k.L * Math.sin(Math.max(5, k.el) * DEG);
// Vent à l'altitude du kite (profil en puissance 1/7, référence 10 m)
export const windAtAlt = (twsMs, alt) => twsMs * Math.pow(Math.max(alt, 10) / 10, 1 / 7);
// Position du kite par rapport au point d'attache, repère du bateau (x avant, y tribord, z haut), m
export function kitePos(k) {
  const el = k.el * DEG, a = k.azRel * DEG, r = k.L;
  return [r * Math.cos(el) * Math.cos(a), r * Math.cos(el) * Math.sin(a), r * Math.sin(el)];
}
// Efficacité de position : 1 au centre de la fenêtre, 0 au bord et au zénith
export const windFactor = (el, az) => Math.max(0, Math.cos(el * DEG) * Math.cos(az * DEG));

export function stepKite(k, air, inp, dt) {
  k.events.length = 0;
  k.crashed > 0 || (k.trim = clamp(k.trim + (inp.trimDir || 0) * 0.7 * dt, 0, 1));   // ↓ border (+) / ↑ choquer (−) : géré par l'appelant
  if (!k.deployed) { k.state = 'stowed'; k.T = k.fwd = k.lat = 0; return k; }
  if (k.crashed > 0) {
    k.crashed -= dt; k.T = k.fwd = k.lat = 0; k.state = 'crashed';
    if (k.crashed <= 0) Object.assign(k, { az: 0, el: 70, dir: 90, trim: 0.6, overload: 0 });
    return k;
  }
  k.state = 'flying';
  const wf = windFactor(k.el, k.az), LD = KITE.LD0 * (0.5 + 0.5 * k.trim);
  const vt = air.Wa * wf * LD + 0.12 * air.Wa;                       // vitesse de l'aile en travers du vent (m/s)
  const lineF = clamp(Math.sqrt(KITE.LREAL / k.L), 0.75, 1.5);
  const om = Math.min(75, (18 + 30 * Math.sqrt(clamp(vt / 22, 0, 1.6))) * lineF);   // °/s
  if (inp.direct) {   // pilote automatique : l'aile est guidée vers sa position cible à la vitesse angulaire du modèle
    const dA = inp.direct.az - k.az, dE = inp.direct.el - k.el, d = Math.hypot(dA, dE), st = Math.min(d, om * dt);
    if (d > 1e-6) { k.az += dA / d * st; k.el += dE / d * st; }
    k.dir = norm180(Math.atan2(dA * Math.cos(k.el * DEG), dE) / DEG);
  } else {
    k.dir = norm180(k.dir + (inp.steer || 0) * (80 + 50 * clamp(vt / 25, 0, 1)) * k.agil * dt);
    k.el += om * Math.cos(k.dir * DEG) * dt;
    k.az += om * Math.sin(k.dir * DEG) * dt / Math.max(Math.cos(k.el * DEG), 0.3);
    if (vt < 2.5) k.el -= (2.5 - vt) * 2 * dt;                       // trop lent : l'aile retombe
  }
  if (Math.abs(k.az) > 88) k.az = Math.sign(k.az) * 88;              // bord de la fenêtre : l'aile décroche
  if (k.el > 88) k.el = 88;
  k.wf = wf; k.Va = air.Wa * wf * Math.sqrt(1 + LD * LD);
  k.T = 0.5 * RHO_AIR * k.area * KITE.CL * (0.1 + 0.9 * k.trim) * k.Va * k.Va / 1000;   // kN
  k.azRel = air.down + k.az;
  const Th = k.T * Math.cos(k.el * DEG);
  k.fwd = Th * Math.cos(k.azRel * DEG); k.lat = Th * Math.sin(k.azRel * DEG);
  k.overload = k.T > k.tmax ? k.overload + dt : Math.max(0, k.overload - dt * 1.5);
  if (k.overload > 1.0) { k.crashed = 4; k.overload = 0; k.events.push('line_break'); }
  else if (k.el < 1.5) { k.crashed = 3.5; k.events.push('kite_water'); }
  k.trail.push([k.az, k.el]); if (k.trail.length > 160) k.trail.shift();
  return k;
}

// Pilote automatique (« débutant ») : cherche dans la fenêtre la position qui donne la meilleure poussée AVANT sous une tension
// raisonnable, puis y guide le kite (même physique que le pilotage manuel, donc mêmes limites).
export function autoPilot(k, air, headroom = 0.8) {
  const score = (az, el) => {
    const wf = windFactor(el, az), LD = KITE.LD0 * (0.5 + 0.5 * k.trim), Va = air.Wa * wf * Math.sqrt(1 + LD * LD);
    const T = 0.5 * RHO_AIR * k.area * KITE.CL * (0.1 + 0.9 * k.trim) * Va * Va / 1000, vt = air.Wa * wf * LD + 0.12 * air.Wa;
    if (T > k.tmax * headroom || vt < 7 || el < 14) return -1e9;                 // trop de tension, aile trop lente, trop près de l'eau
    const th = T * Math.cos(el * DEG);
    return th * Math.cos((air.down + az) * DEG) - 0.05 * Math.abs(th * Math.sin((air.down + az) * DEG));
  };
  let best = null;
  for (let az = -80; az <= 80; az += 4) for (let el = 14; el <= 80; el += 4) { const f = score(az, el); if (!best || f > best.f) best = { az, el, f }; }
  if (!best || best.f < -1e8) best = { az: 0, el: 70, f: 0 };
  const cur = k.apTarget; if (cur) { const fc = score(cur.az, cur.el); if (fc > -1e8 && fc >= best.f * 0.85 - 1e-9) best = { az: cur.az, el: cur.el, f: fc }; }   // hystérésis
  k.apTarget = best;
  const dEl = best.el - k.el, dAz = (best.az - k.az) * Math.cos(k.el * DEG), want = Math.atan2(dAz, dEl) / DEG;
  const steer = clamp(norm180(want - k.dir) / 25, -1, 1);
  const trimDir = k.T > k.tmax * 0.9 ? -1 : k.T < k.tmax * 0.6 && k.trim < 0.85 ? 0.6 : 0;
  return { steer, trimDir, target: best };
}
