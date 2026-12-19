import { line, arc, joinPaths, followLeg, spinLeg, stopLeg } from './pilot.js';
// Allée en L (D) : le coude est trop serré pour être pris en roulant (rayon de giration du voilier ≈ sa longueur) : on remonte l'allée jusqu'au
// milieu du coude, on pivote sur place de 90° à droite, on longe le bras jusqu'en face de la place, puis on fait comme dans une allée droite.
// Renvoie les étapes qui précèdent le pivot final.
function legsL(ctx, opt) {
  const { berth: b, fairway: f } = ctx, yA = (f.arm.y0 + f.arm.y1) / 2 + (opt.yc ?? 0), xs = b.cx + (opt.xs ?? 0), vLane = opt.vLane ?? 1.3;
  const north = line({ x: f.xc, y: b.cy + 80 }, { x: f.xc, y: yA - 3 }), east = line({ x: f.xc, y: yA }, { x: xs + 3, y: yA }, 0.5);
  const remN = s => s.y - yA, remE = s => xs - s.x;
  return [
    followLeg({ id: 'lane', title: 'Remonter l’allée', text: 'On remonte l’allée au milieu, lentement : le coude à droite est trop serré pour être pris en roulant.', path: north, dir: 1, v: vLane, end: (P, s) => remN(s) < 16 }),
    followLeg({ id: 'approach', title: 'Ralentir au coude', text: 'On ralentit pour s’arrêter au milieu du coude, en face du bras.', path: north, dir: 1, vAt: (P, s) => Math.max(0.25, Math.min(vLane, Math.sqrt(Math.max(0, remN(s))) * 0.32)), end: (P, s) => remN(s) < 0.4 || P.legT > 80 }),
    stopLeg({ id: 'stop', title: 'S’arrêter dans le coude', text: 'On casse l’erre d’un coup de marche arrière, puis point mort.' }),
    spinLeg({ id: 'spinC', title: 'Pivoter dans le coude', text: 'On tourne sur place de 90° à droite : coup d’avant barre à fond, puis coup d’arrière barre inversée.', target: 0, kick: opt.kick ?? 0.5 }),
    stopLeg({ id: 'stopC', title: 'Se stabiliser', text: 'On laisse le bateau se calmer, face au bras de l’allée.', vEnd: 0.3 }),
    followLeg({ id: 'arm', title: 'Longer le bras', text: 'On avance au milieu du bras, puis on ralentit en face de la place.', path: east, dir: 1, kct: opt.kct ?? 0.12, bowAssist: true,
      vAt: (P, s) => Math.max(0.25, Math.min(vLane, Math.sqrt(Math.max(0, remE(s))) * 0.32)), end: (P, s) => remE(s) < 0.5 || P.legT > 90 }),
    stopLeg({ id: 'stopP', title: 'S’arrêter en face de la place', text: 'On s’arrête juste en face de la place, avant de pivoter vers elle.' }),
  ];
}
// chemin d'entrée : de s à un point g situé blend mètres plus loin dans le sens d d'entrée mais aligné sur l'axe de la place, puis jusqu'à tail
function alignPath(s, tail, dx, dy, blend) {
  const a = (s.x - tail.x) * dx + (s.y - tail.y) * dy, k = a + blend, g = { x: tail.x + dx * k, y: tail.y + dy * k };
  return [...line({ x: s.x, y: s.y }, g, 0.5), ...line(g, tail, 0.5).slice(1)];
}
export function planBowSpin(ctx, opt = {}) {
  const { berth: b, fairway: f, p } = ctx, side = Math.sign(b.cx - f.xc) || 1;
  const xl = (opt.xl ?? f.xc) + (opt.xo ?? 0), yStop = b.cy + (opt.yAhead ?? 0), hIn = Math.atan2(-b.uy, -b.ux);
  const tail = { x: b.cx + b.ux * (opt.pull ?? 0.6), y: b.cy + b.uy * (opt.pull ?? 0.6) };
  const lane = line({ x: xl, y: b.cy + 45 }, { x: xl, y: yStop - 3 }), LL = f.L ? legsL(ctx, opt) : null;
    return [
    ...(LL || []),
    ...(LL ? [] : [followLeg({ id: 'lane', title: 'Remonter l’allée', text: 'On remonte au milieu de l’allée, lentement.', path: lane, dir: 1, v: opt.vLane ?? 1.3, end: (P, s) => s.y < yStop + 14 }),
    followLeg({ id: 'approach', title: 'Ralentir en face de la place', text: 'On ralentit pour s’arrêter juste en face de la place.', path: lane, dir: 1,
      vAt: (P, s) => Math.max(0.25, Math.min(1.3, Math.sqrt(Math.max(0, s.y - yStop)) * 0.32)), end: (P, s) => s.y < yStop + 0.4 || P.legT > 80 }),
    stopLeg({ id: 'stop', title: 'S’arrêter', text: 'On casse l’erre d’un coup de marche arrière, puis point mort.' })]),
    spinLeg({ id: 'spin', title: 'Pivoter vers la place', text: 'On tourne sur place : coup d’avant barre à fond, puis coup d’arrière barre inversée.', target: hIn, kick: opt.kick ?? 0.5 }),
    stopLeg({ id: 'stop2', title: 'Se stabiliser', text: 'On laisse le bateau se calmer, face à la place.', vEnd: 0.3 }),
    followLeg({ id: 'enter', title: 'Entrer tout droit', text: 'Dans l’axe de la place, on avance à petits coups, sans toucher aux catways.', pathFn: (P, s) => alignPath(s, tail, -b.ux, -b.uy, opt.blend ?? 10), dir: 1, bowAssist: true, kct: opt.kct ?? 0.12,
      vAt: (P, s) => { const rem = Math.hypot(tail.x - s.x, tail.y - s.y); return Math.max(0.15, Math.min(0.9, 0.1 + rem * 0.2)); },
      end: (P, s) => Math.hypot(tail.x - s.x, tail.y - s.y) < 0.6 && Math.hypot(s.u, s.v) < 0.2 }),
  ];
}

// Entrée par la poupe (marche arrière), comme on le fait en Méditerranée : on s'arrête en face de la place, on pivote pour présenter
// la poupe, puis on recule droit dans la place. opt : { yAhead, blend, kct, kick, vBack }
export function planSternSpin(ctx, opt = {}) {
  const { berth: b, fairway: f } = ctx, xl = (opt.xl ?? f.xc) + (opt.xo ?? 0), yStop = b.cy + (opt.yAhead ?? 0), hOut = Math.atan2(b.uy, b.ux);   // étrave vers l'allée
  const tail = { x: b.cx + b.ux * (opt.pull ?? 0.8), y: b.cy + b.uy * (opt.pull ?? 0.8) };
  const lane = line({ x: xl, y: b.cy + 45 }, { x: xl, y: yStop - 3 }), LL = f.L ? legsL(ctx, opt) : null;
  return [
    ...(LL || []),
    ...(LL ? [] : [followLeg({ id: 'lane', title: 'Remonter l’allée', text: 'On remonte au milieu de l’allée, lentement.', path: lane, dir: 1, v: opt.vLane ?? 1.3, end: (P, s) => s.y < yStop + 14 }),
    followLeg({ id: 'approach', title: 'Ralentir en face de la place', text: 'On ralentit pour s’arrêter juste en face de la place.', path: lane, dir: 1,
      vAt: (P, s) => Math.max(0.25, Math.min(1.3, Math.sqrt(Math.max(0, s.y - yStop)) * 0.32)), end: (P, s) => s.y < yStop + 0.4 || P.legT > 80 }),
    stopLeg({ id: 'stop', title: 'S’arrêter', text: 'On casse l’erre d’un coup de marche arrière, puis point mort.' })]),
    spinLeg({ id: 'spin', title: 'Présenter la poupe', text: 'On pivote sur place pour mettre la poupe face à la place.', target: hOut, kick: opt.kick ?? 0.5 }),
    stopLeg({ id: 'stop2', title: 'Se stabiliser', text: 'On laisse le bateau se calmer, la poupe face à la place.', vEnd: 0.3 }),
    followLeg({ id: 'back', title: 'Reculer dans la place', text: 'On recule droit, lentement : en marche arrière, la barre répond mal sous 1 nœud, il faut garder un peu d’erre.', dir: -1, bowAssist: true, kct: opt.kct ?? 0.12,
      pathFn: (P, s) => alignPath(s, tail, -b.ux, -b.uy, opt.blend ?? 12),
      vAt: (P, s) => { const rem = Math.hypot(tail.x - s.x, tail.y - s.y); return Math.max(0.15, Math.min(opt.vBack ?? 0.8, 0.1 + rem * 0.2)); },
      end: (P, s) => Math.hypot(tail.x - s.x, tail.y - s.y) < 0.7 && Math.hypot(s.u, s.v) < 0.2 }),
  ];
}

// Accostage le long du ponton visiteur (bâbord au ponton, cap ouest) : trajectoire en S, parallèle au bord à l'arrivée.
// opt : { gap (m entre coque et ponton à l'arrivée), xEnd, len (longueur de l'approche), v, kct }
function hermite(p0, h0, p1, h1, m0, m1, step = 0.5) {
  const pts = [], n = 80;
  for (let i = 0; i <= n; i++) { const t = i / n, t2 = t * t, t3 = t2 * t;
    const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, d = t3 - t2;
    pts.push({ x: a * p0.x + b * m0 * Math.cos(h0) + c * p1.x + d * m1 * Math.cos(h1), y: a * p0.y + b * m0 * Math.sin(h0) + c * p1.y + d * m1 * Math.sin(h1) }); }
  return pts;
}
export function planQuay(ctx, opt = {}) {
  const { berth: q, p } = ctx, beam = p.boat.beam, gap = opt.gap ?? 0.6;
  const yEnd = q.face - beam / 2 - gap, xEnd = opt.xEnd ?? 60, xStop = opt.xStop ?? q.x, len = opt.len ?? 28;
  return [
    followLeg({ id: 'approach', title: 'Approcher en biais', text: 'On vise le ponton avec un angle de 20 à 30°, au ralenti, sans se précipiter.', kct: opt.kct ?? 0.12,
      pathFn: (P, s) => { const yMid = opt.yMid ?? q.face - 9, A = { x: xEnd + len, y: yMid }; return [...line({ x: s.x, y: s.y }, A, 0.5), ...hermite(A, Math.PI, { x: xEnd, y: yEnd }, Math.PI, len * 0.9, len * 0.9).slice(1), ...line({ x: xEnd, y: yEnd }, { x: xStop - 6, y: yEnd }, 0.5).slice(1)]; },
      dir: 1, vAt: (P, s) => { const rem = Math.max(0, s.x - xStop); return rem > (opt.slow ?? 12) ? (opt.v ?? 1.3) : Math.max(0.25, rem * (opt.vk ?? 0.1)); },
      end: (P, s) => s.x < xStop + 0.5 }),
    stopLeg({ id: 'stop', title: 'S’arrêter le long du bord', text: 'On casse l’erre d’un coup de marche arrière : le bateau se range le long du ponton.', vEnd: 0.1, hdg: Math.PI }),
  ];
}
