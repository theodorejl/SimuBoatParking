// Contact entre deux bateaux (multijoueur) : chaque coque est une capsule (segment le long de l'axe + rayon = demi-largeur).
// Si elles se chevauchent, on les écarte (le plus léger bouge le plus) et on applique une impulsion avec rebond (e = 0,32) et rotation
// autour du point de contact. Modifie directement les états (x, y, u, v, r, speed) ; renvoie null s'il n'y a pas de contact,
// sinon { x, y, closing } (point de contact, vitesse de rapprochement en m/s avant le choc, 0 si les bateaux s'éloignaient déjà).
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function segClosest(p1x, p1y, q1x, q1y, p2x, p2y, q2x, q2y) {   // points les plus proches de deux segments (Ericson, Real-Time Collision Detection)
  const d1x = q1x - p1x, d1y = q1y - p1y, d2x = q2x - p2x, d2y = q2y - p2y, rx = p1x - p2x, ry = p1y - p2y, a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y, f = d2x * rx + d2y * ry;
  const c = d1x * rx + d1y * ry, b = d1x * d2x + d1y * d2y, den = a * e - b * b; let sN = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * sN + f) / e;
  if (t < 0) { t = 0; sN = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; sN = clamp((b - c) / a, 0, 1); }
  return [p1x + d1x * sN, p1y + d1y * sN, p2x + d2x * t, p2y + d2y * t];
}

// A, B : états { x, y, h, u, v, r } ; ha, hb : { L, rad, m }
export function contact(A, B, ha, hb) {
  if (Math.hypot(A.x - B.x, A.y - B.y) > ha.L / 2 + hb.L / 2 + 1) return null;
  const fa = ha.L / 2 - ha.rad, fb = hb.L / 2 - hb.rad, ca = Math.cos(A.h), sa = Math.sin(A.h), cb = Math.cos(B.h), sb = Math.sin(B.h);
  const [x1, y1, x2, y2] = segClosest(A.x - ca * fa, A.y - sa * fa, A.x + ca * fa, A.y + sa * fa, B.x - cb * fb, B.y - sb * fb, B.x + cb * fb, B.y + sb * fb);
  let nx = x2 - x1, ny = y2 - y1, d = Math.hypot(nx, ny); const Rr = ha.rad + hb.rad; if (d >= Rr) return null;
  if (d < 1e-6) { nx = -sa; ny = ca; d = 0; } else { nx /= d; ny /= d; }
  const pen = Rr - d, ma = ha.m, mb = hb.m, wa = mb / (ma + mb), wb = ma / (ma + mb);
  A.x -= nx * pen * wa; A.y -= ny * pen * wa; B.x += nx * pen * wb; B.y += ny * pen * wb;
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rax = cx - A.x, ray = cy - A.y, rbx = cx - B.x, rby = cy - B.y;
  const vax = A.u * ca - A.v * sa - A.r * ray, vay = A.u * sa + A.v * ca + A.r * rax, vbx = B.u * cb - B.v * sb - B.r * rby, vby = B.u * sb + B.v * cb + B.r * rbx;
  const vn = (vbx - vax) * nx + (vby - vay) * ny; if (vn >= 0) return { x: cx, y: cy, closing: 0 };   // ils s'éloignent déjà : seulement écartés
  const Ia = ma * (ha.L * ha.L + 6) / 12, Ib = mb * (hb.L * hb.L + 6) / 12, ran = rax * ny - ray * nx, rbn = rbx * ny - rby * nx, e = 0.32;
  const jn = -(1 + e) * vn / (1 / ma + 1 / mb + ran * ran / Ia + rbn * rbn / Ib);
  const wxA = A.u * ca - A.v * sa - nx * jn / ma, wyA = A.u * sa + A.v * ca - ny * jn / ma, wxB = B.u * cb - B.v * sb + nx * jn / mb, wyB = B.u * sb + B.v * cb + ny * jn / mb;
  A.u = wxA * ca + wyA * sa; A.v = -wxA * sa + wyA * ca; A.r = clamp(A.r - jn * ran / Ia, -1.2, 1.2); B.u = wxB * cb + wyB * sb; B.v = -wxB * sb + wyB * cb; B.r = clamp(B.r + jn * rbn / Ib, -1.2, 1.2);
  A.speed = Math.hypot(A.u, A.v); B.speed = Math.hypot(B.u, B.v);
  return { x: cx, y: cy, closing: -vn };
}
