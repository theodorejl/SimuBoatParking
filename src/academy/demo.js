// Démonstration commentée : le pilote conduit le vrai bateau du jeu avec les mêmes commandes que le clavier.
import { createPilot, pilotStep } from './pilot.js';
import { PLANS } from './runner.js';

// tuned : contenu de src/academy/tuned/<id>.json ({ plain: { opt }, thruster: { opt } }) ; renvoie ce qu'on peut montrer
export function demoChoice(tuned, wantThruster, hasThruster) {
  if (!tuned) return null;
  if (wantThruster && hasThruster && tuned.thruster) return { opt: tuned.thruster.opt, thruster: true, t: tuned.thruster.t };
  if (tuned.plain) return { opt: tuned.plain.opt, thruster: false, t: tuned.plain.t, noteNoThruster: wantThruster && hasThruster };
  return null;
}
export function createDemo(les, g, choice) {
  const ctx = { p: g.p, berth: g.target, L: g.layout, thruster: choice.thruster, fairway: g.target && g.layout.fairways.find(f => f.id === g.target.fairway) };
  const P = createPilot(ctx, PLANS[les.kind](ctx, choice.opt));
  return { P, les, thruster: choice.thruster, phase: null, phases: P.legs.map(l => ({ id: l.id, title: l.title, text: l.text })) };
}
// un pas de simulation : commandes du pilote ; met à jour la phase en cours
export function demoInput(d, s, dt) {
  const r = pilotStep(d.P, s, dt);
  if (r.phase) d.phase = r.phase;
  const inp = r.inp; if (!d.thruster) inp.bow = 0;
  return inp;
}
