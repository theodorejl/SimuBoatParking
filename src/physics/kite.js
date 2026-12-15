// Kite piloté dans sa fenêtre de vol — repris du mode EXPERT du jeu Aether Swiss Kite de l'utilisateur
// (dépôt theodorejl/5-Code, game/js/40_kite.js : kiteStepManual, toggleKiteDeploy, kiteRig). Pur calcul, sans DOM.
//
// Fenêtre de vol : quart de sphère autour du point d'attache, centré sous le vent apparent (à l'altitude du kite).
//   az  (φ dans 5-Code) : azimut dans la fenêtre, 0 = plein sous le vent, ± 88° = bords ; + = à droite quand on fait face au kite.
//   el  (θ) : élévation, 0 = surface de l'eau, 90 = zénith.
//   dir (ψ) : cap du kite DANS la fenêtre : 0 = il monte, 90 = il file vers +az, 180 = il plonge. Il avance toujours dans ce sens :
//         ← / → (lignes arrière) font tourner ce cap ; on pilote le kite comme un avion, en 8 ou en sinusoïdes.
//   trim : lignes avant, 0 = tout choqué (aile dépowerée), 1 = bordé (pleine puissance). ↓ borde, ↑ choque.
// Traction (loi de Loyd) : Va = Wa·wf·√(1+LD²), T = ½ρ·S·CL·(0,1+0,9·trim)·Va², wf = cos(el)·cos(az) ; + un terme statique (voir fly).
// Les vitesses angulaires sont « volontairement compressées » dans 5-Code (20 à 75 °/s) pour rester pilotables : repris tel quel.
export const RHO_AIR = 1.225, DEG = Math.PI / 180;
export const KITE = { CL: 1.0, LD0: 4.2, LREF: 200, TMAX_PER_M2: 1.15, KS: 0.6 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const norm180 = a => { a = (a + 180) % 360; if (a < 0) a += 360; return a - 180; };

// Gréement : surface et longueur de lignes. Tension de rupture ≈ 1,15 kN par m² ; petite aile = virages vifs (5-Code).
export function kiteRig(area, line, edge = 1, win = 88) {
  return { area, L: line, edge, win, tmax: KITE.TMAX_PER_M2 * area, agil: clamp(Math.pow(25 / area, 0.3), 0.6, 1.45), lineF: clamp(Math.sqrt(KITE.LREF / line), 0.75, 1.5) };
}
export function createKite(area = 30, line = 60, edge = 1, win = 88) {
  return { ...kiteRig(area, line, edge, win), deployed: false, dep: 0, az: 0, el: 80, dir: 90, trim: 0.6, T: 0, fwd: 0, lat: 0, up: 0, Va: 0, vt: 0, wf: 0,
    azRel: 0, down: 0, overload: 0, crashed: 0, state: 'stowed', events: [], trail: [] };
}
// Changer de gréement : seulement kite rentré (comme dans 5-Code)
export function setRig(k, area, line) {
  if (k.dep > 0.05) return false;
  Object.assign(k, kiteRig(area ?? k.area, line ?? k.L, k.edge, k.win)); k.trail.length = 0; return true;
}
// Espace : sortir / rentrer. À la sortie, l'aile repart du zénith (θ = 80°) et file sur le côté (ψ = 90°).
export function toggleDeploy(k) {
  k.deployed = !k.deployed;
  if (k.deployed) Object.assign(k, { az: 0, el: 80, dir: 90, crashed: 0, overload: 0 });
  return k.deployed;
}
export const windFactor = (el, az) => Math.max(0, Math.cos(el * DEG) * Math.cos(az * DEG));
// Altitude du kite au-dessus de l'eau, vent à cette altitude (profil en 1/7 depuis 10 m)
export const kiteAlt = (k, anchorH) => anchorH + k.L * Math.sin(Math.max(3, k.el) * DEG);
export const windAtAlt = (twsMs, alt) => twsMs * Math.pow(Math.max(alt, 10) / 10, 1 / 7);
// Position du kite (m) par rapport au point d'attache, repère du bateau : x avant, y tribord, z haut
export function kitePos(k) {
  const el = k.el * DEG, a = k.azRel * DEG, r = k.L * Math.max(k.dep, 0.04);
  return [r * Math.cos(el) * Math.cos(a), r * Math.cos(el) * Math.sin(a), r * Math.sin(el)];
}

// Un pas de pilotage manuel. air = { Wa (m/s), down (° depuis l'étrave, + tribord : sens vers lequel souffle le vent apparent) }
// inp = { steer −1..1 (← −, → +), trimDir −1..1 (↓ +, ↑ −) }
export function stepKite(k, air, inp, dt) {
  k.events.length = 0;
  k.dep = clamp(k.dep + (k.deployed ? 0.8 : -0.9) * dt, 0, 1);
  k.trim = clamp(k.trim + (inp.trimDir || 0) * 0.7 * dt, 0, 1);
  k.down = air.down;
  if (!k.deployed || k.dep < 0.6) {                    // rangé, ou en train de monter : ne tire pas encore
    k.state = k.deployed ? 'launch' : 'stowed'; k.T = k.fwd = k.lat = k.up = k.wf = k.Va = k.vt = 0;
    k.az = 0; k.el = 80; k.azRel = air.down; if (!k.deployed) k.trail.length = 0; return k;
  }
  if (k.crashed > 0) {
    k.crashed -= dt; k.T = k.fwd = k.lat = k.up = 0; k.state = 'crashed'; k.azRel = air.down + k.az;
    if (k.crashed <= 0) Object.assign(k, { az: 0, el: 70, dir: 90, trim: 0.6, overload: 0 });
    return k;
  }
  k.state = 'flying';
  fly(k, air, inp.steer || 0, dt);
  k.overload = k.T > k.tmax ? k.overload + dt : Math.max(0, k.overload - dt * 1.5);
  if (k.overload > 1.0) { k.crashed = 4; k.overload = 0; k.events.push('line_break'); }
  else if (k.el < 1.5) { k.crashed = 3.5; k.events.push('kite_water'); }
  return k;
}

// Le cœur du vol (kiteStepManual de 5-Code) : déplacement de l'aile dans la fenêtre puis traction. Partagé par stepKite et par
// la prévision du pilote automatique, pour que celui-ci obéisse exactement aux mêmes lois que le joueur.
// edge < 1 (rig.edge de 5-Code, turbo-pédalo) : aile de course qui garde de la puissance près des bords de la fenêtre ;
// sa vitesse de déplacement suit, elle, la vraie position (elle ralentit au bord et ne s'y écrase pas).
export function fly(k, air, steer, dt) {
  const wfPos = windFactor(k.el, k.az), wf = k.edge ? windFactor(k.el, k.az * k.edge) : wfPos, LD = KITE.LD0 * (0.5 + 0.5 * k.trim);
  const vt = air.Wa * wfPos * LD + 0.12 * air.Wa;                    // vitesse de l'aile en travers du vent (m/s)
  const om = Math.min(75, (18 + 30 * Math.sqrt(clamp(vt / 22, 0, 1.6))) * k.lineF);   // °/s : jamais figée au bord, jamais folle au centre
  k.dir = norm180(k.dir + steer * (80 + 50 * clamp(vt / 25, 0, 1)) * k.agil * dt);
  k.el += om * Math.cos(k.dir * DEG) * dt;
  k.az += om * Math.sin(k.dir * DEG) * dt / Math.max(Math.cos(k.el * DEG), 0.3);
  if (vt < 2.5) k.el -= (2.5 - vt) * 2 * dt;                         // vraiment trop lente : l'aile retombe doucement
  const W = k.win || 88;                                             // bord de la fenêtre (88° dans 5-Code) : l'aile y décroche
  const pinned = Math.abs(k.az) > W;
  if (pinned) k.az = Math.sign(k.az) * W;
  if (k.el > 88) k.el = 88;
  // plaquée contre le bord, elle ne file plus en travers du vent : il ne reste que la traction statique (≈ 15 % de la puissance).
  // Avec l'aile de 5-Code (edge = 1) la puissance y est déjà nulle ; pour une aile de course (edge < 1) il faut le dire.
  k.pin = (k.pin || 0) + ((pinned ? 1 : 0) - (k.pin || 0)) * Math.min(1, dt * 6);
  const wfe = wf * (1 - 0.6 * k.pin);
  // Loyd (5-Code) + terme statique KS : ce que tire une aile qui ne file pas (au bord, au zénith). ≈ 3 % de la puissance au centre,
  // négligeable pour la barge lente de 5-Code, mais c'est lui qui tire à 50 nd, quand le vent apparent est très fort.
  const Va2 = air.Wa * air.Wa * (wfe * wfe * (1 + LD * LD) + KITE.KS);
  k.wf = wfe; k.vt = vt; k.Va = Math.sqrt(Va2);
  k.T = 0.5 * RHO_AIR * k.area * KITE.CL * (0.1 + 0.9 * k.trim) * Va2 / 1000;   // kN
  k.azRel = air.down + k.az;
  const Th = k.T * Math.cos(k.el * DEG);
  k.fwd = Th * Math.cos(k.azRel * DEG); k.lat = Th * Math.sin(k.azRel * DEG); k.up = k.T * Math.sin(k.el * DEG);
  return k;
}

// Pilote automatique du kite (mode « kite assisté ») et pilote d'essai des tests. Il ne triche pas : il envoie les mêmes commandes
// que le joueur (← → ↑ ↓). Toutes les 0,15 s il essaie 81 enchaînements de commandes (← / rien / → sur 4 tranches jusqu'à 3,5 s)
// sur une copie de l'aile, avec les mêmes lois, et garde celui qui tire le plus vers l'avant sans approcher l'eau ni la rupture.
// Il choque avant d'entrer dans la zone de puissance par vent fort, puis règle pour rester entre 45 et 75 % de la rupture.
// azimut (à une élévation donnée) qui tire le plus vers l'avant, tension plafonnée à 75 % de la rupture
export function bestPullAz(k, air, el) {
  let best = null;
  const W = (k.win || 88) - 2;
  for (let az = -W; az <= W; az += 2) {
    const wf = windFactor(el, az * (k.edge || 1)), LD = KITE.LD0 * (0.5 + 0.5 * k.trim), Va2 = air.Wa * air.Wa * (wf * wf * (1 + LD * LD) + KITE.KS);
    const T = 0.5 * RHO_AIR * k.area * KITE.CL * (0.1 + 0.9 * k.trim) * Va2 / 1000;
    const f = Math.min(T, k.tmax * 0.75) * Math.cos(el * DEG) * Math.cos((air.down + az) * DEG);
    if (!best || f > best.f) best = { az, f };
  }
  return best.az;
}
// réglage de puissance qui donnerait ≈ 80 % de la rupture en plein cœur de la fenêtre : celui qu'il prend avant d'y entrer
export function safeTrim(k, air) {
  for (let tr = 1; tr > 0; tr -= 0.05) {
    const LD = KITE.LD0 * (0.5 + 0.5 * tr), Va2 = air.Wa * air.Wa * (0.72 * (1 + LD * LD) + KITE.KS);
    if (0.5 * RHO_AIR * k.area * KITE.CL * (0.1 + 0.9 * tr) * Va2 / 1000 < 0.8 * k.tmax) return tr;
  }
  return 0;
}
// en boucles : entre 45 et 75 % de la rupture ; sans puissance (zénith, bord), jamais plus bordé que le réglage prudent si le
// cœur de la fenêtre dépasserait la rupture (il garde de la marge pour y entrer). Aile garée : voir plus bas.
const trimRule = (k, tmax, safe) => k.T > tmax * 0.75 ? -1
  : k.T < tmax * 0.45 && k.trim < 1 && ((k.wf ?? 0) > 0.2 || k.trim < safe) ? 1 : (k.wf ?? 0) <= 0.2 && k.trim > safe + 0.05 ? -1 : 0;
const S3 = [-1, 0, 1], PLAN = S3.flatMap(a => S3.flatMap(b => S3.flatMap(c => S3.map(d => [a, b, c, d])))), SEG = [0.15, 0.75, 1.9, 3.5];
// Traction avant d'une aile garée bas au bord de la fenêtre, côté s (terme statique seul, bordée à fond)
export function parkPull(k, air, s, el = 20) {
  const W = k.win || 88, T = 0.5 * RHO_AIR * k.area * KITE.CL * air.Wa * air.Wa * KITE.KS / 1000;
  return T * Math.cos(el * DEG) * Math.cos((air.down + s * W) * DEG);
}
export function kitePilot(k, air, dt = 1 / 120) {
  const st = k.fp || (k.fp = { t: 0, steer: 0, mode: 'loop', ema: 0, tl: 0 });
  if (k.state !== 'flying') { st.t = 0; st.tl = 0; st.mode = 'loop'; return { steer: 0, trimDir: 0 }; }
  // stratégie : boucler dans la zone de puissance, ou garer l'aile bas au bord quand le vent apparent est assez fort pour que
  // cela tire plus en moyenne (c'est ce que font les kiteurs de vitesse)
  const side = Math.sign(bestPullAz(k, air, 20)) || 1, park = parkPull(k, air, side);
  if (st.mode === 'loop') {                                          // il apprend d'abord ce que rapportent les boucles (≥ 6 s)
    st.tl += dt; st.ema += (k.fwd - st.ema) * Math.min(1, dt / 6);
    if (st.tl > 6 && park > Math.max(1.15 * st.ema, 0.04 * k.tmax, 1.4 * (air.drag || 0))) st.mode = 'park';
  }
  else if (park < 0.8 * st.ema || park < 0.03 * k.tmax) { st.mode = 'loop'; st.tl = 0; }
  if (air.loft > 0.8) return { steer: st.steer, trimDir: -1 };       // le bateau commence à décoller : il choque
  if (st.mode === 'park') {
    const W = k.win || 88, elT = 18;
    const pinned = Math.abs(k.az) > W - 1.5 && Math.sign(k.az) === side;
    const want = side * (90 + clamp((k.el - elT) * (pinned ? 1.2 : 2), pinned ? -35 : -50, pinned ? 35 : 60));
    let err = norm180(want - k.dir);
    if (k.el < 35 && Math.abs(err) > 90) err = k.dir * side > 0 ? err : (err > 0 ? err - 360 : err + 360);   // virage par le haut
    st.steer = clamp(err / 20, -1, 1);
    return { steer: st.steer, trimDir: k.T > k.tmax * 0.75 ? -1 : k.T < k.tmax * 0.6 && k.trim < 1 ? 1 : 0 };
  }
  // garde-fou : aile sans puissance depuis plus d'1,2 s (collée au bord ou au zénith) → il plonge vers la zone de puissance
  st.dead = k.wf < 0.1 ? (st.dead || 0) + dt : k.wf > 0.3 ? 0 : (st.dead || 0);
  if (st.dead > 1.2) {
    const azT = bestPullAz(k, air, 25), want = Math.atan2((azT - k.az) * Math.cos(k.el * DEG), 25 - k.el) / DEG;
    st.steer = clamp(norm180(want - k.dir) / 25, -1, 1); st.t = 0;
    return { steer: st.steer, trimDir: trimRule(k, k.tmax, safeTrim(k, air)) };
  }
  st.t -= dt;
  if (st.t <= 0) {
    st.t = 0.15;
    let best = -Infinity, raw = -Infinity;
    const h = 1 / 40, prev = st.steer;
    const safe = st.safe = safeTrim(k, air);
    for (const pl of PLAN) {
      const c = { az: k.az, el: k.el, dir: k.dir, trim: k.trim, area: k.area, lineF: k.lineF, agil: k.agil, edge: k.edge, win: k.win, pin: k.pin, T: k.T };
      let score = 0, ov = k.overload;
      for (let t = 0, i = 0; t < SEG[3]; t += h) {
        while (t >= SEG[i]) i++;
        c.trim = clamp(c.trim + trimRule(c, k.tmax, safe) * 0.7 * h, 0, 1);   // il règle la puissance comme il le fera vraiment
        fly(c, air, pl[i], h);
        const w = Math.exp(-t / 1.5);                                // ce qui vient vite compte plus : attendre ne rapporte rien
        score += w * (c.fwd - 0.08 * Math.abs(c.lat)) * h;
        if (c.el < 9) score -= (9 - c.el) * 0.6 * k.tmax * h;        // trop près de l'eau
        score -= (c.pin || 0) * 0.12 * k.tmax * h;                   // en mode boucles, une aile collée au bord ne sert à rien
        if (c.el < 1.5) { score -= 50 * k.tmax; break; }
        if (air.upMax && c.up > 0.85 * air.upMax) score -= (c.up - 0.85 * air.upMax) * 6 * h;   // ne pas soulever le bateau
        ov = c.T > k.tmax ? ov + h : Math.max(0, ov - 1.5 * h);
        if (ov > 0.5) score -= (ov - 0.5) * 40 * k.tmax * h;          // la rupture approche
      }
      raw = Math.max(raw, score);
      if (pl[0] === prev) score += 0.003 * k.tmax;                       // un soupçon de constance (plus fort, il fige l'aile au bord)
      if (score > best) { best = score; st.steer = pl[0]; }
    }
    // aucune suite de commandes ne rapporte rien (aile collée au zénith ou au bord) : il la ramène vers la zone de puissance
    if (Math.abs(raw) < 0.05 * k.tmax) {
      const b = bestPullAz(k, air, 25), W = (k.win || 88) - 3, azT = Math.abs(b) > W - 25 ? Math.sign(b) * W : b;   // près du bord : il y glisse
      const want = Math.atan2((azT - k.az) * Math.cos(k.el * DEG), 25 - k.el) / DEG;
      st.steer = clamp(norm180(want - k.dir) / 25, -1, 1);
    }
  }
  return { steer: st.steer, trimDir: trimRule(k, k.tmax, st.safe ?? safeTrim(k, air)) };
}
