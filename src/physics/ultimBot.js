// Équipage automatique d'un Ultim : il barre vers un angle au vent, règle les voiles, tient la hauteur de vol et l'assiette, et
// change de foil autour des virements et empannages. Il n'agit que par les consignes que le joueur a lui aussi (s.cmd, s.helmCmd) :
// mêmes vérins, mêmes vitesses de réglage, même physique. Sert aux concurrents de la régate, au mode « équipage » et aux tests.
// skill (0–1) : temps de réaction et précision des consignes ; 1 = régleur parfait.
import { ULTIM, KN, DEG, wrap, flightInfo } from './ultim.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createCrew(skill = 1, rng = Math.random) {
  return { skill, rng, t: 0, iRake: 0, iElev: 0, iFlap: 0, hold: 0, noise: { h: 0, th: 0, pw: 0, ht: 0 }, nT: 0, lastSide: 0, sideT: 99,
    plan: null, planT: 0, twaNow: null };
}

// Réglages de vol que vise un navigant : rake du foil sous le vent (flotteur à 0,9 m), élévateurs (assiette 0,8°), volet de
// dérive (coque centrale à 1,3 m), chacun avec une part qui suit la vitesse (plus vite, plus de portance : on réduit), une part
// proportionnelle à l'écart et à sa vitesse de variation, et une part intégrale. Au décollage (sous 16 nd sans voler) : rake fort,
// volet sorti. Sert à l'équipage et, en ombre, au panneau du joueur (plage conseillée, voir ultimMain.js).
export function flightAdvice(c, s, fi, dt) {
  const P = s.P || ULTIM, kn = s.u / KN, out = {}, low = !fi.flying && kn < 16;
  const err = fi.leeH - (0.9 + c.noise.ht);
  if (low) { out.rake = 5; c.iRake = 0; }
  else {
    c.iRake = clamp(c.iRake - err * dt * 0.25, -3, 3);
    out.rake = clamp(0.5 - 2.4 * (kn - 25) / 20 + c.iRake - err * 1.2 - s.w * 2.5, P.foil.rake[0], P.foil.rake[1]);
  }
  // élévateur cabré (+) = portance à l'arrière = étrave qui plonge : pour lever l'étrave, on diminue l'élévateur
  const e2 = fi.pitch - (0.8 + c.noise.th);
  c.iElev = clamp(c.iElev + e2 * dt * 0.3, -3, 3);
  out.elev = clamp(1.0 + c.iElev + e2 * 0.8 + s.q / DEG * 0.6, P.elev[0], P.elev[1]);
  // volet de dérive : hauteur de la coque centrale (le plan porteur en T de la dérive porte le centre du bateau)
  if (low) { out.flap = 6; c.iFlap = 0; }
  else {
    const e3 = fi.main - 1.3; c.iFlap = clamp(c.iFlap - e3 * dt * 0.4, -4, 4);
    out.flap = clamp(4 - 4 * (kn - 25) / 20 + c.iFlap - e3 * 2.0 - s.w * 3, P.board.flap[0], P.board.flap[1]);
  }
  return out;
}

// angle du vent réel (°, signé : > 0 vent de tribord) et force (nd) au bateau
export function trueWind(s, wv) {
  const from = Math.atan2(-wv.y, -wv.x);
  return { twa: wrap(from - s.h) / DEG, tws: Math.hypot(wv.x, wv.y) / KN, from };
}

// Configurations de toile, de la plus puissante à la plus réduite (voile d'avant, ris). Le J0 (grand code zéro sur enrouleur)
// ne sert qu'à partir du travers. Point de départ choisi d'après la force du vent, puis ajusté à la gîte (voir crewStep).
export function sailSteps(twa) {
  return Math.abs(twa) > 80
    ? [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [3, 3]]
    : [[1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3]];
}
export function sailPlan(tws, twa) {
  const st = sailSteps(twa), i = tws < 14 ? 0 : tws < 19 ? 1 : tws < 24 ? 2 : tws < 29 ? 3 : 4;
  return { i, jib: st[i][0], reef: st[i][1] };
}

// Un pas de l'équipage. goal : { twa } (angle au vent visé, signé) ou { hdg } (cap, rad), et en option prep (foil au vent
// descendu d'avance), power (0–1 : puissance voulue), noBuild. parts : ce qu'il règle
// ({ helm, sails, flight, foils } : tout par défaut).
export function crewStep(c, s, wv, dt, goal, parts = {}) {
  const P = s.P || ULTIM, k = c.skill, tw = trueWind(s, wv), fi = flightInfo(s), kn = s.u / KN, a = s.act, cmd = s.cmd;
  const doHelm = parts.helm !== false, doSails = parts.sails !== false, doFlight = parts.flight !== false, doFoils = parts.foils !== false;
  c.t += dt; c.nT -= dt;
  if (c.nT <= 0) { c.nT = 2 + 3 * c.rng(); const e = 1 - k; c.noise = { h: (c.rng() - 0.5) * 6 * e, th: (c.rng() - 0.5) * 0.8 * e, pw: (c.rng() - 0.5) * 0.12 * e, ht: (c.rng() - 0.5) * 0.5 * e }; }
  // ----- barre : angle au vent visé, rejoint progressivement (≈ 1,5°/s) ; sans vol, on lofe au reaching pour prendre de la vitesse -----
  let tgt = s.h;
  if (goal.hdg !== undefined) { tgt = goal.hdg; c.twaNow = null; }
  else if (goal.twa !== undefined) {
    let want = goal.twa; const sg = Math.sign(want) || 1, aw = Math.abs(want), slow = !fi.flying || kn < 24;
    if (slow && aw > 115 && !goal.noBuild) want = sg * 110;                // au portant sans vol : on remonte pour décoller
    if (slow && aw < 55 && kn > 6 && !goal.noBuild) want = sg * 60;         // au près sans vol : on abat un peu
    if (c.twaNow === null || Math.sign(c.twaNow) !== sg) c.twaNow = want;   // virement ou empannage : nouveau bord
    const d = want - c.twaNow; c.twaNow += Math.abs(d) > 40 ? d : clamp(d, -1.5 * dt, 1.5 * dt);
    tgt = tw.from - (c.twaNow + c.noise.h) * DEG; c.want = want;
  } else c.want = null;
  if (doHelm) {
    const err = wrap(tgt - s.h), gain = 0.9 + 0.6 * k, rate = clamp(err * 0.35, -0.12, 0.12), sc = Math.max(0.6, Math.sqrt(Math.max(1, s.u) / 6));
    c.iHelm = Math.abs(err) < 0.2 ? clamp((c.iHelm || 0) + err * dt * 0.15, -0.3, 0.3) : (c.iHelm || 0) * (1 - dt);   // barre tenue contre l'ardeur
    s.helmCmd = clamp(((rate - s.r) * gain * 9 + c.iHelm * 4) / sc, -1, 1);
    if (s.u < 0.3) s.helmCmd = -Math.sign(err || 1);                     // bout au vent, on recule : barre inversée pour abattre
  }
  // ----- voiles -----
  const side = tw.twa >= 0 ? 1 : -1, F = s.last && s.last.sa, awa = F ? Math.abs(F.awa) : Math.abs(tw.twa);
  if (doSails) {
    const steps = sailSteps(tw.twa), up = Math.abs(tw.twa) <= 80;
    if (!c.plan || c.plan.up !== up) { c.plan = { i: sailPlan(tw.tws, tw.twa).i, up }; c.planT = 0; }
    // charge de gîte : moment des voiles / moment de redressement maximal (tout le poids sur le foil sous le vent)
    const Kmax = P.m * 9.81 * (P.foil.y - P.foil.span / 2), load = F ? Math.abs(F.K) / Kmax : 0;
    const want = 0.72 + c.noise.pw;                                        // marge de sécurité
    c.hold = clamp(c.hold + (load - want) * dt * (load > want ? 1.2 : 3), -0.3, 1.0);   // > 0 : il faut dépuissancer (on relâche vite)
    // trop de toile longtemps (on vrille beaucoup) : on réduit ; pas assez (tout bordé, ça ne gîte pas) : on renvoie de la toile
    c.planT += dt;
    if (c.planT > 8 && c.hold > 0.7 && c.plan.i < steps.length - 1) { c.plan.i++; c.planT = 0; }
    else if (c.planT > 20 && c.hold <= -0.29 && c.plan.i > 0 && a.jibA > 0.99) { c.plan.i--; c.planT = 0; }
    cmd.jib = steps[c.plan.i][0]; cmd.reef = steps[c.plan.i][1];
    const dep = clamp(c.hold, 0, 1), j = P.rig.jibs[a.jib];
    // incidence visée ≈ 8° au milieu de la grand-voile : bôme + vrillage / 2 = AWA − 8° (le vrillage dépend de l'écoute, qui
    // ouvre aussi la bôme au-delà du bout du rail de chariot) ; on dépuissance en ouvrant la bôme et en vrillant
    const twistMs = clamp(0.15 + 0.6 * dep, 0, 1), boom = awa - 8 - (3 + 22 * twistMs) * 0.5 + 18 * dep;
    if (boom <= 30) { cmd.ms = twistMs; cmd.trav = clamp((boom + 5) / 35, 0, 1); }
    else { cmd.trav = 1; cmd.ms = clamp(Math.max(twistMs, (awa + 18 * dep + 33.6) / 124.1), 0, 1); }
    cmd.js = clamp((awa - j.lead - 8 + 10 * dep) / 50, 0, 1);
    // virement : on choque la voile d'avant quand l'étrave passe dans le vent (la grand-voile bordée aide à lofer)
    if (goal.twa !== undefined && Math.sign(goal.twa) !== side && Math.abs(tw.twa) < 40) { cmd.js = 1; cmd.ms = 0; cmd.trav = 0.5; }
    // sortie de virement sans vitesse : grand-voile choquée (sinon elle ramène l'étrave dans le vent), voile d'avant bordée qui abat
    else if (c.want !== null && Math.sign(c.want) === side && Math.abs(tw.twa) < Math.abs(c.want) - 15 && s.u < 6) { cmd.ms = Math.max(cmd.ms, 0.7); cmd.trav = 1; cmd.js = 0; }
    // puissance demandée (goal.power < 1, avant le départ) : on choque progressivement écoutes et chariot vers la position libre
    if (goal.power !== undefined && goal.power < 1 && !(goal.twa !== undefined && Math.sign(goal.twa) !== side)) { const e = clamp(1 - goal.power, 0, 1); cmd.ms += (1 - cmd.ms) * e; cmd.trav += (1 - cmd.trav) * e; cmd.js += (1 - cmd.js) * e; }
  }
  // ----- foils : celui sous le vent descendu ; celui au vent relevé une fois la manœuvre faite, redescendu avant la suivante -----
  if (side !== c.lastSide) { c.lastSide = side; c.sideT = 0; } else c.sideT += dt;
  if (doFoils) {
    const lee = side > 0 ? 'P' : 'S', win = side > 0 ? 'S' : 'P';
    cmd['pos' + lee] = 1;
    const turning = goal.twa !== undefined && Math.sign(goal.twa) !== side;   // virement ou empannage en cours
    cmd['pos' + win] = goal.prep || turning || c.sideT < 25 ? 1 : 0;
  }
  // ----- vol : hauteur du flotteur sous le vent (rake du foil), assiette (élévateurs), volet de dérive selon la vitesse -----
  if (doFlight) {
    const v = flightAdvice(c, s, fi, dt), lee = fi.lee;
    cmd['rake' + lee] = v.rake; cmd[lee === 'P' ? 'rakeS' : 'rakeP'] = 2.5; cmd.elev = v.elev; cmd.flap = v.flap;
  }
  return { tw, fi };
}
