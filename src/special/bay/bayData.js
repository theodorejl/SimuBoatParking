// Accès pur (sans three.js, testable en Node) aux données cuites de la baie de Beaulieu / Saint-Jean-Cap-Ferrat
// (tools/bay/bake.mjs). Repère du jeu : x est, y sud. Hauteurs en mètres au-dessus de l'eau ; sur une bande de 9 m de part et
// d'autre du trait de côte, h = 0,35 × distance signée (positive à terre) : le trait de côte est donc exactement la courbe h = 0.
export const SLOPE = 0.35;
export function makeBay({ json, height, cls, coarse }) {
  const G = json.grid, CO = json.coarse, nx = G.nx, ny = G.ny, c = G.c, x0 = G.x0, y0 = G.y0;
  const fine = (i, j) => height[j * nx + i] / 20, crs = (i, j) => coarse[Math.max(0, Math.min(CO.ny - 1, j)) * CO.nx + Math.max(0, Math.min(CO.nx - 1, i))] / 10;
  function hAt(x, y) {
    const fx = (x - x0) / c, fy = (y - y0) / c;
    if (fx >= 0 && fy >= 0 && fx <= nx - 1 && fy <= ny - 1) {
      const i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(ny - 2, Math.floor(fy)), tx = fx - i, ty = fy - j;
      return (fine(i, j) * (1 - tx) + fine(i + 1, j) * tx) * (1 - ty) + (fine(i, j + 1) * (1 - tx) + fine(i + 1, j + 1) * tx) * ty;
    }
    const cx = (x - CO.x0) / CO.c, cy = (y - CO.y0) / CO.c, i = Math.floor(cx), j = Math.floor(cy), tx = cx - i, ty = cy - j;
    return (crs(i, j) * (1 - tx) + crs(i + 1, j) * tx) * (1 - ty) + (crs(i, j + 1) * (1 - tx) + crs(i + 1, j + 1) * tx) * ty;
  }
  // distance (m) du point au solide des jetées : rectangles le long des tracés
  const solids = json.breakwaters.map(pl => ({ pl, hw: 4.5 }));
  function distSolid(x, y) {
    let best = 1e9;
    for (const { pl, hw } of solids) for (let k = 0; k + 1 < pl.length; k++) {
      const [ax, ay] = pl[k], [bx, by] = pl[k + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)), d = Math.hypot(x - ax - dx * t, y - ay - dy * t) - hw;
      if (d < best) best = d;
    }
    return best;
  }
  // distance à la terre ferme (m), exacte à moins de 9 m, sinon « au moins 9 »
  function clearance(x, y) {
    const h = hAt(x, y), d = h >= 0 ? 0 : h > -3.1 ? -h / SLOPE : 9;
    return Math.max(0, Math.min(d, distSolid(x, y)));
  }
  return { json, hAt, clearance, distSolid, fine, grid: G, coarseGrid: CO, cls, height, coarse };
}
