// Exercice « homme à la mer » : chute après 5 s d'accélération, dérive au vent, récupération et échecs.
import { BOATS, makeParams, KN } from '../src/physics/boats.js';
import { createState, stepSim, setLevers } from '../src/physics/sim.js';
import { createMob, stepMob, mobBearing, MOB } from '../src/physics/mob.js';
const dt = 1 / 120, calm = { x: 0, y: 0 };
let fail = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const d41 = BOATS.find(b => b.id === 'd41'), rib = BOATS.find(b => b.id === 'rib10'), k41 = BOATS.find(b => b.id === 'k41'), y30 = BOATS.find(b => b.id === 'y30');

// 1) la chute arrive après 5 s de marche avant embrayée, à l'arrière, juste à côté de la coque
for (const b of [d41, rib, k41, y30]) {
  const p = makeParams(b, {}), s = createState(p, 95, 260, Math.PI / 2), m = createMob(); let t = 0, ev = '', tEng = null;
  while (t < 20 && ev !== 'fall') { stepSim(s, p, { thr: t < 0.6 ? 1 : 0 }, calm, [], dt); const e0 = s.eng ? s.eng[0] : s; if (tEng === null && e0.gear > 0 && e0.lever > 0.2) tEng = t; ev = stepMob(m, s, p, calm, dt); t += dt; }
  const { lx, ly } = (() => { const c = Math.cos(s.h), sn = Math.sin(s.h), dx = m.x - s.x, dy = m.y - s.y; return { lx: dx * c + dy * sn, ly: -dx * sn + dy * c }; })();
  ok('chute après 5 s d\'accélération · ' + b.name, ev === 'fall' && Math.abs(t - tEng - MOB.accelS) < 0.05, (t - tEng).toFixed(2) + ' s de marche avant, ' + (s.u / KN).toFixed(1) + ' nd');
  ok('tombe à l\'arrière, contre le bord · ' + b.name, lx < -p.L / 2 + 1 && Math.abs(Math.abs(ly) - b.beam / 2 - 0.6) < 1e-6, 'x ' + lx.toFixed(1) + ' m, y ' + ly.toFixed(1) + ' m (corps)');
}
// 2) pas de chute sans marche avant (point mort ou marche arrière)
{ const p = makeParams(d41, {}), s = createState(p, 0, 0, 0), m = createMob(); setLevers(s, -0.6);
  for (let t = 0; t < 15; t += dt) { stepSim(s, p, {}, calm, [], dt); stepMob(m, s, p, calm, dt); }
  ok('pas de chute en marche arrière', m.phase === 'wait', m.phase); }
// 3) dérive sous le vent : ~1,5 % du vent, dans le sens du vent
{ const p = makeParams(d41, {}), s = createState(p, 0, 0, 0), m = createMob(); m.phase = 'water'; m.x = 500; m.y = 500; m.t = 10;
  const wv = { x: 0, y: 12 * KN };   // vent du nord de 12 nd : souffle vers le sud (+Y)
  for (let t = 0; t < 60; t += dt) stepMob(m, s, p, wv, dt);
  const d = m.y - 500, exp = 12 * KN * MOB.leeway * 60;
  ok('dérive au vent ≈ 1,5 % du vent', Math.abs(d / exp - 1) < 0.05 && Math.abs(m.x - 500) < 1e-6, d.toFixed(2) + ' m en 60 s (attendu ' + exp.toFixed(2) + ' m)'); }
// 4) récupération : personne à 1 m du flanc tribord, bateau arrêté, point mort, 2 s
const alongside = (b, setup) => { const p = makeParams(b, {}), s = createState(p, 0, 0, 0), m = createMob();
  m.phase = 'water'; m.t = 30; m.x = -0.5; m.y = b.beam / 2 + 1.0; setup && setup(s, p); let ev = '', t = 0;
  while (t < 4 && ev !== 'saved' && !ev.startsWith('fail')) { stepSim(s, p, {}, calm, [], dt); ev = stepMob(m, s, p, calm, dt); t += dt; }
  return { ev, t, m }; };
{ const r = alongside(d41); ok('récupéré le long du bord, point mort', r.ev === 'saved' && Math.abs(r.t - MOB.holdS) < 0.05, r.ev + ' en ' + r.t.toFixed(2) + ' s'); }
{ const r = alongside(d41, s => { setLevers(s, 0.06); }); ok('pas de récupération moteur embrayé', r.ev !== 'saved', r.ev || 'rien'); }
{ const r = alongside(d41, s => { s.u = 1.5; }); ok('pas de récupération en passant à 3 nd', r.ev !== 'saved', r.ev || 'rien'); }
{ const r = alongside(k41); ok('récupération sur un catamaran', r.ev === 'saved', r.ev); }
// 5) échecs : hélice embrayée tout près, ou coque qui percute la personne
{ const p = makeParams(d41, {}), s = createState(p, 0, 0, 0), m = createMob(); m.phase = 'water'; m.t = 30; m.x = p.xProp - 1.5; m.y = 0.4;
  setLevers(s, -0.3); let ev = ''; for (let t = 0; t < 3 && !ev.startsWith('fail'); t += dt) { stepSim(s, p, {}, calm, [], dt); ev = stepMob(m, s, p, calm, dt) || ev; }
  ok('échec : hélice embrayée à moins de 3 m', ev === 'fail-prop', ev); }
{ const p = makeParams(d41, {}), s = createState(p, 0, 0, 0), m = createMob(); m.phase = 'water'; m.t = 30; m.x = 12; m.y = 0.3; s.u = 2;
  let ev = ''; for (let t = 0; t < 8 && !ev.startsWith('fail'); t += dt) { stepSim(s, p, {}, calm, [], dt); ev = stepMob(m, s, p, calm, dt); }
  ok('échec : la coque percute la personne à 4 nd', ev === 'fail-hit', ev); }
{ const p = makeParams(d41, {}), s = createState(p, 0, 0, 0), m = createMob(); m.phase = 'water'; m.t = 30; m.x = 8; m.y = 0.3; s.u = 0.15;
  let ev = '', worst = ''; for (let t = 0; t < 20; t += dt) { stepSim(s, p, {}, calm, [], dt); ev = stepMob(m, s, p, calm, dt); if (ev.startsWith('fail')) worst = ev; }
  ok('contact très lent : la personne glisse le long du bord', worst === '', worst || 'pas d\'échec'); }
// 6) relèvement : devant = 0°, tribord = +90°
{ const s = { x: 0, y: 0, h: 0 }; const a = mobBearing({ x: 10, y: 0 }, s), b = mobBearing({ x: 0, y: 5 }, s);
  ok('relèvement devant / tribord', Math.abs(a.rel) < 1e-9 && Math.abs(b.rel - 90) < 1e-9 && Math.abs(b.dist - 5) < 1e-9, a.rel.toFixed(0) + '° / ' + b.rel.toFixed(0) + '°'); }
process.exit(fail ? 1 : 0);
