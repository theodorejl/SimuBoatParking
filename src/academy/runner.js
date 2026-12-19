// Déroulé d'un exercice sans écran : même physique, même pas de temps que le jeu. Sert au réglage du pilote de démonstration
// (tools/academy-tune.mjs), à ses tests et à la vérification de chaque démonstration livrée.
import { makeParams } from '../physics/boats.js';
import { createState, stepSim } from '../physics/sim.js';
import { parkingStatus } from '../world/layout.js';
import { createDyn, stepDyn } from '../physics/dynamics.js';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { lessonScenario } from './lessons.js';
import { createPilot, pilotStep } from './pilot.js';
import { planBowSpin, planSternSpin, planQuay } from './plans2.js';

export const DT = 1 / 120;
export const PLANS = { bow: planBowSpin, stern: planSternSpin, quay: planQuay };
// grilles de réglage explorées par l'outil (valeurs plausibles de chaque type de manœuvre)
export const GRIDS = {
  bow: { yAhead: [1, 2.5, 4], blend: [8, 12, 16], kct: [0.06, 0.12, 0.25], kick: [0.4, 0.6], pull: [0.6, 1.0], xo: [-2, -1, 0, 1, 2], vLane: [0.9, 1.3], xs: [-4, -3, -2, -1, 0], yc: [-2, 0, 2] },
  stern: { yAhead: [1, 2.5, 4], blend: [10, 14, 20], kct: [0.06, 0.12, 0.25], kick: [0.4, 0.6], pull: [0.8, 1.2], vBack: [0.5, 0.8], xo: [-2, -1, 0, 1, 2], vLane: [0.9, 1.3], xs: [-4, -3, -2, -1, 0], yc: [-2, 0, 2] },
  quay: { yMid: [128, 130], xEnd: [52, 58], len: [12, 18, 24], slow: [8, 14], vk: [0.08, 0.12], kct: [0.08, 0.15], gap: [0.5, 0.7] },
};

// Prépare un exercice : état du bateau, vent, voisins, pilote. thruster : le joueur a-t-il le droit d'utiliser le propulseur d'étrave ?
export function setup(les, opt, { thruster = false, prop, rud = 1 } = {}) {
  const scen = lessonScenario(les), boat = scen.boat;
  const p = makeParams(boat, { prop: prop || les.prop || 'fixed', rudders: rud });
  const s = createState(p, scen.spawn.x, scen.spawn.y, scen.spawn.h); s.lever = 0;
  const wind = createWind({ ...scen.wind, gustPct: 0, shiftDeg: 0 }); updateWind(wind, 0.01);
  const dyn = createDyn(scen.layout);
  const ctx = { p, berth: scen.berth, L: scen.layout, thruster: thruster && !p.twin && boat.btKgf > 0, fairway: scen.berth && scen.layout.fairways.find(f => f.id === scen.berth.fairway) };
  const P = createPilot(ctx, PLANS[les.kind](ctx, opt));
  return { scen, p, s, wind, dyn, P, ctx };
}

// un pas de temps de simulation ; renvoie la phase en cours
export function stepOnce(R, t) {
  const { s, p, wind, dyn, P, scen } = R;
  const wv = windVector(windAt(wind, s.x, s.y));
  const { inp, phase } = pilotStep(P, s, DT);
  if (!R.ctx.thruster) inp.bow = 0;
  stepSim(s, p, inp, wv, scen.layout.obstacles, DT, dyn); stepDyn(dyn, wind, DT); updateWind(wind, DT);
  return phase;
}

// déroule jusqu'à « bien amarré » (2,5 s dans la place, vitesse presque nulle) ou fin du temps
export function runLesson(les, opt, flags = {}, tmax = 260) {
  const R = setup(les, opt, flags); let t = 0, parkT = 0, ok = false;
  while (t < tmax) {
    stepOnce(R, t); t += DT;
    const st = parkingStatus(R.s, R.p, R.scen.berth);
    if (st.inside && Math.hypot(R.s.u, R.s.v) < 0.15 && Math.abs(R.s.r) < 0.02) parkT += DT; else parkT = 0;
    if (parkT > 2.5) { ok = true; break; }
    if (R.P.done) break;
    if (R.s.hits > 0) break;   // un choc : démonstration ratée, inutile de continuer
  }
  const st = parkingStatus(R.s, R.p, R.scen.berth);
  return { ok: ok && R.s.hits === 0, hits: R.s.hits, t, lat: st.lat, off: st.off, ang: st.angDeg, R };
}
