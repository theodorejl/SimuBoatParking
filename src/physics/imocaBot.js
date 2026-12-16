// Équipage automatique d'un IMOCA : il barre vers un angle au vent, règle les voiles à la gîte, bascule la quille au vent, sort
// le foil sous le vent et règle son rake. Il n'agit que par les consignes que le joueur a lui aussi (s.cmd, s.helmCmd) : mêmes
// vérins, mêmes vitesses de réglage, même physique. Sert aux concurrents de la régate, aux modes assistés et aux tests.
import { IMOCA, KN, DEG, wrap, imocaInfo } from './imoca.js';
import { sailForces } from './ultim.js';
import { trueWind } from './ultimBot.js';
export { trueWind };

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createCrew(skill = 1, rng = Math.random) {
  return { skill, rng, t: 0, build: false, buildT: 0, iRake: 0, keelRel: null, Kcap: null, over: 0, trim: null, trimT: 0, noise: { h: 0, pw: 0, sh: 0 }, nT: 0, lastSide: 0, sideT: 99, plan: null, planT: 0, twaNow: null, want: null };
}

// toile : de la plus puissante à la plus réduite ([voile d'avant, ris]) selon l'allure : près (J2, J3 ; jusqu'à 80° du vent),
// reaching (FR0 ; jusqu'à 100°), portant (gennaker). Indices de voile d'avant : 0 gennaker, 1 FR0, 2 J2, 3 J3.
export const family = twa => Math.abs(twa) <= 80 ? 'up' : Math.abs(twa) <= 100 ? 'reach' : 'down';
export function sailSteps(twa) {
  const f = family(twa);
  return f === 'up' ? [[2, 0], [2, 1], [3, 1], [3, 2], [3, 3]]
    : f === 'reach' ? [[1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3]]
      : [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [3, 3]];
}
// cran de départ selon le vent réel : au portant, le vent apparent est faible, on garde le gennaker plus longtemps
const PLAN_TWS = { up: [15, 20, 25, 30], reach: [14, 19, 24, 29], down: [22, 27, 31, 35, 39] };
export function sailPlan(tws, twa) {
  const st = sailSteps(twa), th = PLAN_TWS[family(twa)];
  let i = 0; while (i < th.length && tws >= th[i]) i++; i = Math.min(i, st.length - 1);
  return { i, jib: st[i][0], reef: st[i][1] };
}

// Réglage des voiles par balayage : pour l'écoute de GV, le chariot et l'écoute de voile d'avant (l'un après l'autre), la
// valeur qui donne la plus forte poussée sans que le moment de gîte des voiles dépasse le plafond Kmax (N·m). Renvoie aussi,
// pour chacun, la plage qui garde ≥ 96 % de cette poussée (plage verte du joueur) et la part de poussée perdue à cause du
// plafond (over : 0 = toile libre, 0,3 = on perd 30 % : trop de toile).
export function sailTrim(s, wv, base, Kmax) {
  const a = s.act, t = { ms: base.ms, trav: base.trav, js: base.js }, bands = {};
  const ev = tt => sailForces({ ...s, act: { ...a, ...tt } }, wv);
  let free = -Infinity, Kfree = 0, capd = -Infinity;
  for (const k of ['trav', 'ms', 'js']) {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const v = i / 20, f = ev({ ...t, [k]: v }), over = Math.max(0, Math.abs(f.K) - Kmax);
      pts.push({ v, X: f.X, sc: f.X - 0.5 * over }); if (f.X > free) { free = f.X; Kfree = Math.abs(f.K); }
    }
    const best = pts.reduce((p, q) => (q.sc > p.sc ? q : p));
    t[k] = best.v; capd = best.sc;
    const good = pts.filter(p => best.sc > 0 && p.sc >= best.sc * 0.96);
    bands[k] = good.length ? { lo: good[0].v - 0.025, hi: good[good.length - 1].v + 0.025 } : { lo: 0.97, hi: 1 };
  }
  return { ...t, bands, Kfree, over: free > 0 ? clamp(1 - capd / free, 0, 1) : 0 };
}
// Plafond du moment de gîte des voiles, réglé sur la gîte sous le vent (visée ≈ 18°, anticipée sur la vitesse de roulis) :
// intégral borné par ce que les voiles donnent sans plafond (pas d'emballement), plus une part proportionnelle.
// Pendant un virement et tant que la quille bascule, le plafond ne dépasse pas non plus ce qu'elle peut tenir là où elle est
// (≈ 90 kN·m dans l'axe, 205 basculée à 38°) : on reste choqué. En route, le foil sous le vent redresse aussi, la quille peut
// alors revenir vers l'axe sans brider les voiles. On reborde lentement, on choque vite.
export function heelCap(c, s, fi, dt, target = 18, turning = false) {
  const heelL = fi.heelLee + 0.5 * s.p / DEG * s.lee, e = target - heelL;
  const moving = turning || Math.abs(s.cmd.keel - s.act.keel) > 8, kMax = moving ? 90e3 + 3e3 * clamp(fi.keelRel, 0, 38) : 360e3;
  if (c.Kcap === null) c.Kcap = 150e3;
  if (s.dump > 0) c.Kcap = Math.min(c.Kcap, 60e3);                     // après un couché, on revient doucement
  else c.Kcap = clamp(c.Kcap + (e > 0 ? Math.min(e * 2500, 25e3) : e * 7000) * dt, 10e3, Math.min(kMax * 1.15, c.Kfree ? Math.max(30e3, c.Kfree * 1.2) : 400e3));
  return clamp(c.Kcap + 7000 * Math.min(e, 2), 5e3, kMax * 1.25);
}

// Réglages d'un bateau mis en route à cet angle au vent : toile du plan de voilure, quille déjà basculée au vent (TWA > 0 :
// vent de tribord, le bulbe va à tribord, quille > 0), foil sous le vent sorti, l'autre rentré, écoutes choquées (l'équipage
// borde ensuite).
export function startSet(tws, twa) {
  const pl = sailPlan(tws, twa), sd = twa >= 0 ? 1 : -1, kr = clamp(38 * (tws - 6) / 6, 0, IMOCA.keel.max);
  return { jib: pl.jib, reef: pl.reef, keel: sd * kr, posP: sd > 0 ? 1 : 0, posS: sd > 0 ? 0 : 1, ms: 0.8, trav: 0.6, js: 0.8 };
}

// Réglages de quille et de foil que vise un navigant (sert à l'équipage et, en ombre, au panneau du joueur) :
//  - quille : basculée au vent tant que le bateau gîte sous le vent de plus de 12° (jusqu'aux 38° de la jauge), ramenée vers
//    le centre s'il gîte moins (sinon, au travers dans le petit temps, le bulbe fait gîter au vent) ; en virement, ramenée au
//    centre en passant le lit du vent (avant, elle tient encore le bateau sur l'ancien bord) ;
//  - rake du foil sous le vent : le foil porte ≈ 55 % du poids ; moins s'il ventile, si l'arrière va sortir (pas de vol
//    sans élévateur) ou si le bateau gîte au vent (aux allures rapides, sa portance soulève le bord sous le vent) ; tout
//    le rake sous 10 nd.
export function trimAdvice(c, s, tw, fi, dt, turning = false) {
  const P = s.P || IMOCA, kn = s.u / KN, out = {};
  if (c.keelRel === null) c.keelRel = clamp(38 * (tw.tws - 6) / 6, 0, 38);
  if (!(s.dump > 0)) c.keelRel = clamp(c.keelRel + clamp((fi.heelLee - 12) * 1.2, -6, 6) * dt, 0, P.keel.max);  // figée pendant un largage
  // en virement, la quille reste au vent de l'ancien bord jusqu'à l'approche du lit du vent, puis passe au centre
  out.keelRel = turning ? c.keelRel * clamp((Math.abs(tw.twa) - 12) / 20, 0, 1) : c.keelRel;
  if (kn < 10) { out.rake = P.foil.rake[1]; c.iRake = 0; }
  else {
    // part visée : 55 %, moins si le bateau gîte au vent (le foil sous le vent le soulève) ou si l'arrière va sortir
    const tgt = 0.55 + c.noise.sh - 0.035 * clamp(6 - fi.heelLee, 0, 14);
    const err = fi.foilShare - tgt + (fi.wetLen < 5 ? (5 - fi.wetLen) * 0.15 : 0) + (fi.vent ? 0.3 : 0);
    c.iRake = clamp(c.iRake - err * dt * 1.5, -5, 5);
    out.rake = clamp(2.5 + c.iRake - err * 3, P.foil.rake[0], P.foil.rake[1]);
  }
  return out;
}

// Un pas de l'équipage. goal : { twa } ou { hdg }, prep (foil au vent sorti d'avance), power (0–1, avant le départ),
// noBuild (pas de remontée pour accélérer : pilote du joueur).
// parts : ce qu'il règle ({ helm, sails, foils, keel } : tout par défaut).
export function crewStep(c, s, wv, dt, goal, parts = {}) {
  const P = s.P || IMOCA, k = c.skill, tw = trueWind(s, wv), fi = imocaInfo(s), a = s.act, cmd = s.cmd;
  const doHelm = parts.helm !== false, doSails = parts.sails !== false, doFoils = parts.foils !== false, doKeel = parts.keel !== false;
  c.t += dt; c.nT -= dt;
  if (c.nT <= 0) { c.nT = 2 + 3 * c.rng(); const e = 1 - k; c.noise = { h: (c.rng() - 0.5) * 6 * e, pw: (c.rng() - 0.5) * 0.12 * e, sh: (c.rng() - 0.5) * 0.2 * e }; }
  // ----- barre : angle au vent visé, rejoint progressivement (≈ 2°/s) -----
  let tgt = s.h;
  if (goal.hdg !== undefined) { tgt = goal.hdg; c.twaNow = null; c.want = null; }
  else if (goal.twa !== undefined) {
    let want = goal.twa; const sg = Math.sign(want) || 1, aw = Math.abs(want), kn = s.u / KN;
    // sous la bosse de résistance (≈ 10–14 nd), entre 100 et 140° du vent, le bateau peut rester lent alors qu'il tiendrait
    // 18 nd et plus une fois lancé : on remonte à 95° pour accélérer, puis on redescend (le vent apparent a avancé). Une fois
    // par bord (réarmé à un changement d'angle visé : bouée, empannage ; ou après une molle, 60 s plus tard, sous 10 nd), à
    // partir de 11 nd de vent.
    c.sinceBuild = (c.sinceBuild || 0) + dt;
    if (c.buildWant === undefined || Math.abs(aw - c.buildWant) > 25 || Math.sign(want) !== c.buildSide || (kn < 10 && c.sinceBuild > 60)) { c.buildArm = true; c.buildWant = aw; c.buildSide = Math.sign(want); }
    if (!goal.noBuild && c.buildArm && tw.tws >= 11 && aw > 100 && aw <= 140 && kn < 14) { c.build = true; c.buildArm = false; c.buildT = 0; }
    if (c.build) { c.buildT += dt; c.sinceBuild = 0; if (kn > 18 || c.buildT > 45 || aw <= 100 || goal.noBuild) c.build = false; else want = sg * 95; }
    if (c.twaNow === null || Math.sign(c.twaNow) !== sg) c.twaNow = want;
    const d = want - c.twaNow; c.twaNow += Math.abs(d) > 40 ? d : clamp(d, -2 * dt, 2 * dt);
    tgt = tw.from - (c.twaNow + c.noise.h) * DEG; c.want = want;
  } else c.want = null;
  if (doHelm) {
    const err = wrap(tgt - s.h), gain = 0.9 + 0.6 * k, rate = clamp(err * 0.4, -0.15, 0.15), sc = Math.max(0.6, Math.sqrt(Math.max(1, s.u) / 5));
    c.iHelm = Math.abs(err) < 0.2 ? clamp((c.iHelm || 0) + err * dt * 0.15, -0.3, 0.3) : (c.iHelm || 0) * (1 - dt);
    s.helmCmd = clamp(((rate - s.r) * gain * 7 + c.iHelm * 4) / sc, -1, 1);
    if (s.u < 0.3) s.helmCmd = -Math.sign(err || 1);
  }
  const side = tw.twa >= 0 ? 1 : -1;
  const turning = goal.twa !== undefined && Math.sign(goal.twa) !== side;
  if (side !== c.lastSide) { c.lastSide = side; c.sideT = 0; } else c.sideT += dt;
  // ----- voiles : poussée maximale sous un plafond de gîte (balayage toutes les 0,2 s) ; toile réduite si l'on perd longtemps
  // plus de 42 % de poussée à cause de la gîte (ou après un couché), agrandie sous 15 % : c’est, à chaque force de vent, la
  // toile la plus rapide à 0,3 nd près (balayage du journal) -----
  if (doSails) {
    const aim = goal.twa !== undefined ? goal.twa : tw.twa, steps = sailSteps(aim), fam = family(aim);   // toile de l'angle visé
    if (!c.plan || c.plan.fam !== fam) { c.plan = { i: sailPlan(tw.tws, aim).i, fam }; c.planT = 0; }
    const Kuse = heelCap(c, s, fi, dt, 18 + c.noise.pw * 40, turning);
    c.trimT -= dt;
    if (c.trimT <= 0 || !c.trim) {
      c.trimT = 0.2; const r = sailTrim(s, wv, c.trim || cmd, Kuse);
      c.trim = r; c.over += (r.over - c.over) * 0.2; c.Kfree = r.Kfree;
    }
    c.planT += dt;
    const knocked = s.knockT > s.t - 0.5 && c.planT > 3;
    if ((knocked || (c.planT > 10 && c.over > 0.42)) && c.plan.i < steps.length - 1) { c.plan.i++; c.planT = 0; }
    else if (c.planT > 25 && c.over < 0.15 && c.plan.i > 0 && a.jibA > 0.99) { c.plan.i--; c.planT = 0; }
    c.plan.i = Math.min(c.plan.i, steps.length - 1);
    cmd.jib = steps[c.plan.i][0]; cmd.reef = steps[c.plan.i][1];
    cmd.ms = c.trim.ms; cmd.trav = c.trim.trav; cmd.js = c.trim.js;
    if (turning && Math.abs(tw.twa) < 35) cmd.js = 1;                  // virement : voile d'avant choquée jusqu'au nouveau bord
    else if (c.want !== null && Math.sign(c.want) === side && Math.abs(tw.twa) < Math.abs(c.want) - 15 && s.u < 3) { cmd.ms = Math.max(cmd.ms, 0.7); cmd.trav = 1; cmd.js = 0; }
    if (s.dump > 0) { cmd.ms = 1; cmd.trav = 1; cmd.js = 1; }           // couché : on laisse filer
    if (goal.power !== undefined && goal.power < 1 && !turning) { const e = clamp(1 - goal.power, 0, 1); cmd.ms += (1 - cmd.ms) * e; cmd.trav += (1 - cmd.trav) * e; cmd.js += (1 - cmd.js) * e; }
  }
  const adv = trimAdvice(c, s, tw, fi, dt, turning);
  // ----- quille : basculée au vent (côté du vent = signe opposé à s.lee) -----
  if (doKeel) cmd.keel = -s.lee * adv.keelRel;
  // ----- foils : celui sous le vent sorti ; celui au vent rentré une fois la manœuvre faite, sorti avant la suivante -----
  if (doFoils) {
    const lee = s.lee > 0 ? 'S' : 'P', win = lee === 'S' ? 'P' : 'S';
    cmd['pos' + lee] = Math.abs(tw.twa) < 55 && tw.tws < 9 ? 0.5 : 1;
    cmd['pos' + win] = goal.prep || turning || c.sideT < 20 ? 1 : 0;
    cmd['rake' + lee] = adv.rake; cmd['rake' + win] = P.foil.rake[1];
  }
  return { tw, fi, adv };
}
