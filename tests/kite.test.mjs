// Kiteboat SP80 : lois de vol du mode expert d'Aether Swiss Kite (5-Code), écarts assumés (terme statique, fenêtre à 80°, décrochage
// au bord), événements (rupture, kite à l'eau, décollage), gréement verrouillé, repères, coque planante + dérive, barre, vitesses calées.
import { RHO_AIR, KITE, createKite, stepKite, fly, windFactor, toggleDeploy, setRig, kiteRig, norm180 } from '../src/physics/kite.js';
import { SP80, KN, G, createKiteboat, stepKiteboat, resistance, planing, windFor } from '../src/physics/kiteboat.js';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const DT = 1 / 120;
// aile en vol à une position donnée ; un pas infinitésimal pour lire la tension sans la déplacer
const at = (area, az, el, Wa, trim = 1, opt = {}) => { const k = Object.assign(createKite(area, 100, opt.edge ?? 1, opt.win ?? 88), { az, el, trim, dir: opt.dir ?? 0, pin: 0 }); fly(k, { Wa, down: 0 }, 0, 1e-7); return k; };

ok('masse volumique de l’air 1,225 kg/m³', RHO_AIR === 1.225);
ok('facteur de puissance cos(élévation)·cos(azimut) : 1 au centre, 0 au bord et au zénith', windFactor(0, 0) === 1 && windFactor(90, 0) < 1e-9 && windFactor(0, 90) < 1e-9 && near(windFactor(60, 60), 0.25, 1e-9));

// --- lois de 5-Code (kiteStepManual) ---
{
  const k = at(35, 10, 30, 12, 0.6), LD = 4.2 * (0.5 + 0.5 * 0.6), wf = windFactor(30, 10);
  ok('finesse 4,2·(0,5 + 0,5·réglage) et vitesse de l’aile vt = Wa·wf·LD + 0,12·Wa', near(k.vt, 12 * wf * LD + 0.12 * 12, 1e-9), `vt ${k.vt.toFixed(2)} m/s`);
  const T = 0.5 * RHO_AIR * 35 * KITE.CL * (0.1 + 0.9 * 0.6) * 144 * (wf * wf * (1 + LD * LD) + KITE.KS) / 1000;
  ok('tension ½ρ·S·CL·(0,1 + 0,9·réglage)·Va², Va² = Wa²·(wf²·(1 + LD²) + KS)', near(k.T, T, 1e-9), `${k.T.toFixed(2)} kN`);
  const lineF = Math.min(1.5, Math.max(0.75, Math.sqrt(200 / 100))), om = Math.min(75, (18 + 30 * Math.sqrt(Math.min(1.6, k.vt / 22))) * lineF);
  const m = at(35, 0, 30, 12, 0.6, { dir: 0 }); const el0 = m.el; fly(m, { Wa: 12, down: 0 }, 0, 0.01);
  ok('cap 0 : l’aile monte de ω·dt, ω = min(75, (18 + 30·√(vt/22))·√(200/L))', near(m.el - el0, om * 0.01, 1e-6), `ω ${om.toFixed(1)} °/s`);
  const s = at(35, 0, 30, 12, 0.6, { dir: 0 }), d0 = s.dir; fly(s, { Wa: 12, down: 0 }, 1, 0.01);
  ok('→ tourne l’aile de (80 + 50·vt/25)·agilité °/s', near(s.dir - d0, (80 + 50 * Math.min(1, s.vt / 25)) * s.agil * 0.01, 1e-6), `agilité ${s.agil.toFixed(2)}`);
  ok('agilité (25/S)^0,3 : petite aile plus vive', kiteRig(20, 100).agil > kiteRig(50, 100).agil && near(kiteRig(25, 100).agil, 1, 1e-9));
  ok('lignes longues : aile plus lente (√(200/L), borné 0,75–1,5)', kiteRig(35, 25).lineF === 1.5 && kiteRig(35, 200).lineF === 1 && near(kiteRig(35, 100).lineF, Math.SQRT2, 1e-9));
  const c = at(35, 0, 20, 12), z = at(35, 0, 86, 12), e = at(35, 87, 20, 12);
  ok('puissance maximale au centre de la fenêtre', c.T > 10 * z.T && c.T > 10 * e.T, `${c.T.toFixed(1)} kN, zénith ${z.T.toFixed(1)}, bord ${e.T.toFixed(1)}`);
  ok('tension ∝ vent apparent² et ∝ surface', near(at(35, 0, 20, 24).T / c.T, 4, 1e-6) && near(at(50, 0, 20, 12).T / at(25, 0, 20, 12).T, 2, 1e-6));
  ok('écart assumé : une aile immobile au zénith tire encore ≈ 3 % (terme statique KS)', near(z.T / c.T, 0.03, 0.015), `${(100 * z.T / c.T).toFixed(1)} %`);
  const w = createKite(35, 100, 1, 80); Object.assign(w, { az: 79, el: 20, dir: 90, pin: 0 }); for (let i = 0; i < 120; i++) fly(w, { Wa: 12, down: 0 }, 0, DT);
  ok('fenêtre du SP80 arrêtée à 80° (5-Code : 88°), plafond 88° en élévation', w.az === 80 && w.pin > 0.9, `az ${w.az}`);
  const p = createKite(35, 100, 0.7, 80); Object.assign(p, { az: 79.9, el: 20, dir: 90, pin: 0 }); fly(p, { Wa: 12, down: 0 }, 0, 1e-7); const free = p.T;
  for (let i = 0; i < 120; i++) { p.dir = 90; fly(p, { Wa: 12, down: 0 }, 0, DT); }
  ok('écart assumé : une aile plaquée contre le bord décroche (elle ne file plus)', p.T < 0.6 * free, `${free.toFixed(1)} → ${p.T.toFixed(1)} kN`);
  const sl = createKite(35); Object.assign(sl, { deployed: true, dep: 1, az: 0, el: 40, dir: 90 }); const e0 = sl.el; stepKite(sl, { Wa: 0.5, down: 0 }, {}, 0.1);
  ok('aile trop lente (vt < 2,5 m/s) : elle retombe doucement', sl.el < e0);
}

// --- sortie, rentrée, événements ---
{
  const k = createKite(35, 100, 1, 80);
  ok('Espace : sortie depuis le zénith (θ 80°, ψ 90°)', toggleDeploy(k) === true && k.el === 80 && k.dir === 90 && k.az === 0);
  stepKite(k, { Wa: 15, down: 0 }, {}, 0.5);
  ok('montée (déploiement < 0,6) : ne tire pas encore', k.state === 'launch' && k.T === 0);
  for (let i = 0; i < 60; i++) stepKite(k, { Wa: 15, down: 0 }, {}, DT);
  ok('…puis en vol (déploiement +0,8/s)', k.state === 'flying' && k.T > 0);
  ok('gréement verrouillé kite sorti', setRig(k, 50, 200) === false && k.area === 35);
  toggleDeploy(k); for (let i = 0; i < 160; i++) stepKite(k, { Wa: 15, down: 0 }, {}, DT);
  ok('kite rentré : gréement modifiable, limite 1,15 kN/m²', k.state === 'stowed' && setRig(k, 50, 200) === true && k.area === 50 && k.L === 200 && near(k.tmax, 57.5, 1e-9));
  const o = createKite(25); Object.assign(o, { deployed: true, dep: 1 }); let ev = [];
  for (let i = 0; i < 240 && !ev.length; i++) { Object.assign(o, { az: 0, el: 20, trim: 1, dir: 90 }); stepKite(o, { Wa: 40, down: 0 }, {}, DT); ev = [...o.events]; }
  ok('surcharge plus d’1 s : la ligne casse, aile au tapis 4 s', ev.includes('line_break') && near(o.crashed, 4, 1e-9) && o.state === 'flying');
  stepKite(o, { Wa: 40, down: 0 }, {}, DT); ok('…aile à l’eau, ne tire plus', o.state === 'crashed' && o.T === 0);
  const w = createKite(25); Object.assign(w, { deployed: true, dep: 1, el: 1, dir: 180 }); stepKite(w, { Wa: 8, down: 0 }, {}, DT);
  ok('aile à moins de 1,5° : elle touche l’eau', w.events.includes('kite_water'));
}

// --- repères et vent apparent ---
{
  const s = createKiteboat(0, 0, 0, 35, 100); stepKiteboat(s, { x: 0, y: -14 }, { rud: 0 }, DT);
  ok('cap est, vent du sud (Y sud) : il arrive par tribord (AWA +90°) et souffle vers bâbord (lit du vent −90°)', near(s.awaDeg, 90, 1) && near(s.kite.down, -90, 1), `awa ${s.awaDeg.toFixed(0)}°`);
  const wv = windFor(20, 120, 0); ok('windFor : 20 nd venant de 120° tribord', near(Math.hypot(wv.x, wv.y) / KN, 20, 1e-9) && near(norm180(Math.atan2(-wv.y, -wv.x) * 180 / Math.PI), 120, 1e-9));
}

// --- coque planante, dérive, décollage ---
{
  const W = SP80.m * G;
  ok('pas de foil : la coque passe au planing vers 4,5–7,5 m/s', planing(0) === 0 && planing(4.5) === 0 && planing(7.5) === 1);
  const R = u => resistance(u, W, 0, 0).total;
  ok('bosse de traînée avant le planing, puis traînée de planing plus faible', R(4.5) > R(2) && R(4.5) > R(8), `${(R(2) / 1000).toFixed(2)} / ${(R(4.5) / 1000).toFixed(2)} / ${(R(8) / 1000).toFixed(2)} kN`);
  ok('dérive superventilée : finesse dégradée au-delà de 18 m/s', resistance(34, W, 8000, 0).fin > 2 * (8000 / 12), `${(resistance(34, W, 8000, 0).fin / 1000).toFixed(2)} kN pour 8 kN latéraux`);
  const s = createKiteboat(0, 0, 0, 35, 100); toggleDeploy(s.kite); s.kite.dep = 1; const wv = windFor(32, 120, 0); let ev = [];
  for (let i = 0; i < 120 && !ev.includes('loft'); i++) { Object.assign(s.kite, { az: 0, el: 60, dir: 90, trim: 1 }); stepKiteboat(s, wv, { rud: 0 }, DT); ev = [...s.events]; }
  ok('aile haute et bordée qui soulève plus que le poids + l’appui de la dérive : la sécurité la largue', ev.includes('loft') && s.kite.crashed > 3);
}

// --- pilote d'essai (kite assisté) : il n'envoie que les commandes du joueur ; barre tenue au cap ---
function run(tws, area, line, T = 80) {
  const s = createKiteboat(0, 0, 0, area, line); s.pilot = 'beginner'; toggleDeploy(s.kite);
  const wv = windFor(tws, 120, 0); let x0 = null, fl = 0, n = 0, ev = 0, maxU = 0, finDown = 0;
  for (let t = 0; t < T; t += DT) {
    stepKiteboat(s, wv, { rud: Math.max(-1, Math.min(1, -s.h * 2.5 - s.r * 1.5)) }, DT);
    n++; if (s.kite.state === 'flying') fl++; ev += s.events.length; maxU = Math.max(maxU, s.u);
    if (t > 30 && x0 === null) x0 = s.x; if (t > 30) finDown = Math.max(finDown, s.Weff - (W0 - s.upN));
  }
  return { avg: (s.x - x0) / (T - 30) / KN, max: maxU / KN, fly: fl / n, evMin: ev / (T / 60), finDown };
}
const W0 = SP80.m * G;
const r26 = run(26, 35, 100);
ok('35 m², 100 m, vent 26 nd, travers arrière : ≈ 44 nd de moyenne (SP80 2025 : 48,6 nd sur 500 m)', r26.avg > 38 && r26.avg < 56, `${r26.avg.toFixed(1)} nd, pointe ${r26.max.toFixed(1)} nd`);
ok('…aile en vol plus de 90 % du temps, au plus une casse par minute', r26.fly > 0.9 && r26.evMin <= 1, `${(100 * r26.fly).toFixed(0)} %, ${r26.evMin.toFixed(2)} év./min`);
ok('…la dérive inclinée plaque le bateau (appui > 0)', r26.finDown > 500, `${(r26.finDown / 1000).toFixed(1)} kN`);
const r20 = run(20, 35, 100), r32 = run(32, 35, 100);
ok('plus de vent, plus vite (35 m²)', r20.avg < r26.avg && r26.avg < r32.avg, `${r20.avg.toFixed(0)} < ${r26.avg.toFixed(0)} < ${r32.avg.toFixed(0)} nd`);
const s20 = run(26, 20, 25), s50 = run(26, 50, 200);
ok('plus grande aile (lignes plus longues), plus vite', s20.avg < r26.avg && r26.avg < s50.avg, `${s20.avg.toFixed(0)} < ${r26.avg.toFixed(0)} < ${s50.avg.toFixed(0)} nd`);
const top = run(38, 50, 200);
ok('objectif du SP80 (80 nd ≈ 150 km/h) à portée par 38 nd de vent, sans dépasser 100 nd', top.avg > 70 && top.max < 100, `moyenne ${top.avg.toFixed(0)} nd, pointe ${top.max.toFixed(0)} nd`);

// --- barre : vive à grande vitesse, molle à l'arrêt ; braquage plafonné avec la vitesse ---
{
  const wv = windFor(30, 120, 0), s = createKiteboat(0, 0, 0, 35, 100); s.pilot = 'beginner'; toggleDeploy(s.kite);
  for (let t = 0; t < 50; t += DT) stepKiteboat(s, wv, { rud: Math.max(-1, Math.min(1, -s.h * 2.5 - s.r * 1.5)) }, DT);
  const h0 = s.h, u0 = s.u; for (let t = 0; t < 1; t += DT) stepKiteboat(s, wv, { rud: 1 }, DT);
  const fast = (s.h - h0) * 180 / Math.PI;
  const q = createKiteboat(0, 0, 0, 35, 100); q.u = 2; const hq = q.h; for (let t = 0; t < 1; t += DT) stepKiteboat(q, { x: 0, y: 0 }, { rud: 1 }, DT);
  const slow = (q.h - hq) * 180 / Math.PI;
  ok('1 s de barre à fond : le bateau lancé tourne nettement, à 4 nd presque pas', fast > 5 && fast < 25 && slow < 3, `${(u0 / KN).toFixed(0)} nd : ${fast.toFixed(1)}° ; 4 nd : ${slow.toFixed(1)}°`);
  const sm = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); }, cap = (SP80.dMax0 + (SP80.dMax1 - SP80.dMax0) * sm(s.u / 40)) * 180 / Math.PI;
  ok('braquage plafonné avec la vitesse (14° à l’arrêt, moins de 5° au-delà de 50 nd)', Math.abs(s.rud) * 180 / Math.PI <= cap + 1e-6 && cap < 5, `${(s.rud * 180 / Math.PI).toFixed(1)}° pour ${cap.toFixed(1)}° permis à ${(s.u / KN).toFixed(0)} nd`);
}

console.log(fail ? `\n${fail} échec(s)` : '\nTous les tests du kiteboat passent.'); process.exit(fail ? 1 : 0);
