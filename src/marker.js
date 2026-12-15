// Pastille de la cible à l'écran : à sa place si elle est visible, sinon collée au bord de l'écran avec une flèche.
// Fonction pure (testée sans navigateur) : sx, sy = position à l'écran en pixels (y vers le bas), front = devant la caméra.
export function placeMarker(sx, sy, front, W, H, { mx = 70, my = 118 } = {}) {
  const cx = W / 2, cy = H / 2, rx = Math.max(10, cx - mx), ry = Math.max(10, cy - my);
  const on = front && sx >= mx * 0.5 && sx <= W - mx * 0.5 && sy >= my * 0.7 && sy <= H - my * 0.7;
  if (on) return { x: sx, y: sy, on: true, ang: 0 };
  // hors champ : direction depuis le centre ; derrière la caméra, la projection est inversée
  let dx = sx - cx, dy = sy - cy; if (!front) { dx = -dx; dy = -dy; }
  if (Math.hypot(dx, dy) < 1e-6) { dx = 0; dy = 1; }   // pile derrière : en bas
  const n = Math.hypot(dx, dy); dx /= n; dy /= n;
  const t = 1 / Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2);   // intersection avec l'ellipse (les coins de l'écran restent libres : panneaux du HUD)
  return { x: cx + dx * t, y: cy + dy * t, on: false, ang: Math.atan2(dy, dx) * 180 / Math.PI };
}
export function fmtDist(d) { return d >= 1000 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d) + ' m'; }
