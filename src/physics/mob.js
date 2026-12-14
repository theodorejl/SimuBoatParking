// Exercice « homme à la mer » : un équipier tombe à l'arrière après 5 s d'accélération, dérive au vent,
// et doit être récupéré le long du bord, bateau presque arrêté et moteur au point mort.
// Repères : x vers l'avant, y vers tribord (corps) ; X est, Y sud (monde), comme dans sim.js.

export const MOB = {
  accelS: 5,       // s d'accélération (marche avant, manette > 20 %) avant la chute
  leeway: 0.015,   // dérive d'une personne dans l'eau, en fraction de la vitesse du vent (gilet gonflé : environ 1 à 2 %)
  side: 2.0,       // m : à portée de main, au plus 2 m du bord
  sog: 0.5,        // m/s : bateau presque arrêté (≈ 1 nd)
  holdS: 2,        // s : tenir la position pour hisser la personne
  prop: 3,         // m : hélice embrayée à moins de 3 m de la personne = échec
  propWarn: 7,     // m : avertissement
  grace: 3,        // s après la chute : le bateau s'éloigne, l'hélice qui passe près à ce moment ne compte pas
  hit: 0.5,        // m/s : la coque qui touche la personne plus vite que ça = échec
};

export function createMob() {
  return { phase: 'wait', accT: 0, t: 0, x: 0, y: 0, vx: 0, vy: 0, side: 1, hold: 0, warn: false, result: '' };
}

const bodyOf = (s, x, y) => { const c = Math.cos(s.h), sn = Math.sin(s.h), dx = x - s.x, dy = y - s.y; return { lx: dx * c + dy * sn, ly: -dx * sn + dy * c }; };
const engaged = s => (s.eng ? s.eng.some(e => e.gear && e.shiftT <= 0) : s.gear && s.shiftT <= 0);
const forward = s => (s.eng ? s.eng.some(e => e.gear > 0 && e.lever > 0.2) : s.gear > 0 && s.lever > 0.2);

// Avance l'exercice d'un pas. wv = vent (vitesse de l'air, m/s, monde). Renvoie un événement ou '' :
// 'fall' (chute), 'warn' (hélice proche), 'hold' (récupération en cours), 'saved', 'fail-prop', 'fail-hit'.
export function stepMob(m, s, p, wv, dt) {
  if (m.phase === 'done') return '';
  if (m.phase === 'wait') {
    if (forward(s)) m.accT += dt;
    if (m.accT < MOB.accelS) return '';
    // chute par-dessus le bord, au niveau du tableau arrière, d'un côté au hasard ; la personne garde un peu de l'erre du bateau
    const c = Math.cos(s.h), sn = Math.sin(s.h), B = p.boat.beam, lx = -p.L / 2 + 0.6, ly = m.side * (B / 2 + 0.6);
    m.x = s.x + c * lx - sn * ly; m.y = s.y + sn * lx + c * ly;
    m.vx = (s.u * c - s.v * sn) * 0.3; m.vy = (s.u * sn + s.v * c) * 0.3;
    m.phase = 'water'; m.t = 0; return 'fall';
  }
  // dans l'eau : l'erre de la chute s'amortit vite, puis dérive sous le vent
  m.t += dt;
  const k = Math.min(1, dt * 1.5);
  m.vx += (wv.x * MOB.leeway - m.vx) * k; m.vy += (wv.y * MOB.leeway - m.vy) * k;
  m.x += m.vx * dt; m.y += m.vy * dt;
  const L = p.L, B = p.boat.beam, { lx, ly } = bodyOf(s, m.x, m.y);
  // vitesse de la coque au droit de la personne (translation + rotation)
  const hvx = s.u - s.r * ly, hvy = s.v + s.r * lx, hv = Math.hypot(hvx, hvy);
  // contact avec la coque : trop vite = échec ; doucement = la personne glisse le long du bord
  if (Math.abs(lx) < L / 2 && Math.abs(ly) < B / 2 + 0.25) {
    if (hv > MOB.hit) { m.phase = 'done'; m.result = 'fail-hit'; return 'fail-hit'; }
    const c = Math.cos(s.h), sn = Math.sin(s.h), sg = ly >= 0 ? 1 : -1, push = sg * (B / 2 + 0.25) - ly;
    m.x += -sn * push; m.y += c * push;
  }
  // hélice(s) embrayée(s) près de la personne
  const props = s.eng ? p.engines.map((e, i) => [p.xProp, e.y, s.eng[i]]) : [[p.xProp, 0, s]];
  let dProp = Infinity;
  for (const [px, py, e] of props) if (e.gear && e.shiftT <= 0) dProp = Math.min(dProp, Math.hypot(lx - px, ly - py));
  if (m.t > MOB.grace && dProp < MOB.prop) { m.phase = 'done'; m.result = 'fail-prop'; return 'fail-prop'; }
  const warn = m.t > MOB.grace && dProp < MOB.propWarn;
  // récupération : le long du bord, à portée de main, bateau presque arrêté, moteur(s) au point mort
  const sog = Math.hypot(s.u, s.v);
  const along = Math.abs(lx) < L / 2 - 0.3 && Math.abs(ly) < B / 2 + MOB.side;
  if (along && sog < MOB.sog && !engaged(s)) {
    m.hold += dt;
    if (m.hold >= MOB.holdS) { m.phase = 'done'; m.result = 'saved'; return 'saved'; }
    return 'hold';
  }
  m.hold = 0;
  if (warn && !m.warn) { m.warn = true; return 'warn'; }
  if (!warn) m.warn = false;
  return '';
}

// Distance et relèvement de la personne vu du bateau (degrés, + = tribord), pour l'affichage.
export function mobBearing(m, s) {
  const { lx, ly } = bodyOf(s, m.x, m.y);
  return { dist: Math.hypot(lx, ly), rel: Math.atan2(ly, lx) * 180 / Math.PI };
}
