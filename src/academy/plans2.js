import { line, followLeg, spinLeg, stopLeg } from './pilot.js';
// Entrée par l'étrave par demi-tour sur place : on s'arrête en face de la place, on pivote, on entre tout droit.
export function planBowSpin(ctx, opt = {}) {
  const { berth: b, fairway: f, p } = ctx, side = Math.sign(b.cx - f.xc) || 1;
  const xl = opt.xl ?? f.xc, yStop = b.cy + (opt.yAhead ?? 0), hIn = Math.atan2(-b.uy, -b.ux);
  const tail = { x: b.cx + b.ux * (opt.pull ?? 0.6), y: b.cy };
  const lane = line({ x: xl, y: b.cy + 45 }, { x: xl, y: yStop - 3 });
    return [
    followLeg({ id: 'lane', title: 'Remonter l’allée', text: 'On remonte au milieu de l’allée, lentement.', path: lane, dir: 1, v: 1.3, end: (P, s) => s.y < yStop + 14 }),
    followLeg({ id: 'approach', title: 'Ralentir en face de la place', text: 'On ralentit pour s’arrêter juste en face de la place.', path: lane, dir: 1,
      vAt: (P, s) => Math.max(0.25, Math.min(1.3, Math.sqrt(Math.max(0, s.y - yStop)) * 0.32)), end: (P, s) => s.y < yStop + 0.4 || P.legT > 80 }),
    stopLeg({ id: 'stop', title: 'S’arrêter', text: 'On casse l’erre d’un coup de marche arrière, puis point mort.' }),
    spinLeg({ id: 'spin', title: 'Pivoter vers la place', text: 'On tourne sur place : coup d’avant barre à fond, puis coup d’arrière barre inversée.', target: hIn, kick: opt.kick ?? 0.5 }),
    stopLeg({ id: 'stop2', title: 'Se stabiliser', text: 'On laisse le bateau se calmer, face à la place.', vEnd: 0.3 }),
    followLeg({ id: 'enter', title: 'Entrer tout droit', text: 'Dans l’axe de la place, on avance à petits coups, sans toucher aux catways.', pathFn: (P, s) => { const gx = s.x + (tail.x - s.x) * 0.0 + b.ux * 0; const g = { x: s.x + (opt.blend ?? 10) * Math.sign(-b.ux), y: b.cy }; return [...line({ x: s.x, y: s.y }, g, 0.5), ...line(g, tail, 0.5).slice(1)]; }, dir: 1, bowAssist: true, kct: opt.kct ?? 0.12,
      vAt: (P, s) => { const rem = Math.hypot(tail.x - s.x, tail.y - s.y); return Math.max(0.15, Math.min(0.9, 0.1 + rem * 0.2)); },
      end: (P, s) => Math.hypot(tail.x - s.x, tail.y - s.y) < 0.6 && Math.hypot(s.u, s.v) < 0.2 }),
  ];
}

// Entrée par la poupe (marche arrière), comme on le fait en Méditerranée : on s'arrête en face de la place, on pivote pour présenter
// la poupe, puis on recule droit dans la place. opt : { yAhead, blend, kct, kick, vBack }
export function planSternSpin(ctx, opt = {}) {
  const { berth: b, fairway: f } = ctx, xl = opt.xl ?? f.xc, yStop = b.cy + (opt.yAhead ?? 0), hOut = Math.atan2(b.uy, b.ux);   // étrave vers l'allée
  const tail = { x: b.cx + b.ux * (opt.pull ?? 0.8), y: b.cy };
  const lane = line({ x: xl, y: b.cy + 45 }, { x: xl, y: yStop - 3 });
  return [
    followLeg({ id: 'lane', title: 'Remonter l’allée', text: 'On remonte au milieu de l’allée, lentement.', path: lane, dir: 1, v: 1.3, end: (P, s) => s.y < yStop + 14 }),
    followLeg({ id: 'approach', title: 'Ralentir en face de la place', text: 'On ralentit pour s’arrêter juste en face de la place.', path: lane, dir: 1,
      vAt: (P, s) => Math.max(0.25, Math.min(1.3, Math.sqrt(Math.max(0, s.y - yStop)) * 0.32)), end: (P, s) => s.y < yStop + 0.4 || P.legT > 80 }),
    stopLeg({ id: 'stop', title: 'S’arrêter', text: 'On casse l’erre d’un coup de marche arrière, puis point mort.' }),
    spinLeg({ id: 'spin', title: 'Présenter la poupe', text: 'On pivote sur place pour mettre la poupe face à la place.', target: hOut, kick: opt.kick ?? 0.5 }),
    stopLeg({ id: 'stop2', title: 'Se stabiliser', text: 'On laisse le bateau se calmer, la poupe face à la place.', vEnd: 0.3 }),
    followLeg({ id: 'back', title: 'Reculer dans la place', text: 'On recule droit, lentement : en marche arrière, la barre répond mal sous 1 nœud, il faut garder un peu d’erre.', dir: -1, bowAssist: true, kct: opt.kct ?? 0.12,
      pathFn: (P, s) => { const sgn = Math.sign(-b.ux) || 1; const g = { x: s.x - sgn * (opt.blend ?? 12) * -1 * 0 + (-b.ux) * (opt.blend ?? 12), y: b.cy }; return [...line({ x: s.x, y: s.y }, g, 0.5), ...line(g, tail, 0.5).slice(1)]; },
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
