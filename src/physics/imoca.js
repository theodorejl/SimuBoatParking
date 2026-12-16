// Monocoque à foils de la classe IMOCA (Initiatives-Cœur, plan Manuard construit en 2022). Physique pure (aucune dépendance à
// Three.js), testable en Node. Les voiles reprennent le modèle de l'Ultim (sailForces de ultim.js, même structure de gréement).
//
// Ce que disent les sources (JOURNAL.md §8.5) :
//  - initiatives-coeur.fr (page « le bateau ») : coque de 18,28 m, 5,3 m de large, 14 m foils sortis, mât de 28 m, quille de
//    4,5 m de profondeur, vitesse de pointe 38 nœuds ; étrave arrondie « en scow » ; construit en 2022 dans le moule de
//    L'Occitane en Provence. La page ne donne ni le poids ni les surfaces de voiles.
//  - Presse et classe (imoca.org, figaronautisme) : plan Sam Manuard, construit chez Black Pepper Yachts, mis à l'eau en
//    juillet 2022.
//  - Règles de classe (Wikipédia « IMOCA 60 ») : quille pendulaire inclinable jusqu'à 38° de chaque bord ; deux safrans et une
//    quille obligatoires, plus deux appendices (ici les foils) ; l'incidence (rake) des foils ne se règle que sur 5° ; les
//    safrans n'ont pas le droit de porter de plan porteur ; grand-voile lattée d'environ 180 m² sur mât tournant ; bulbe de
//    2,2 à 2,85 t (jauge IMOCA). Conséquence : sans élévateur, l'IMOCA ne vole pas comme un Ultim. Le foil sous le vent porte
//    une part du poids, la coque glisse à moitié déjaugée, l'arrière reste dans l'eau.
//
// HYPOTHÈSES DU JEU (non publiées) : masse de 8 t (ordre de grandeur des IMOCA récents), forme de la coque (cinq bandes de
// 1,05 m, fonds, relevé de l'étrave), position du centre de gravité, géométrie et surface des foils (sortie au bord de la coque,
// 5,3 m à 35° sous l'horizontale, corde 0,45 m), corde de la quille et masse du bulbe (2,6 t), safrans, inerties (rayons de
// giration 5,2 m en roulis et 6 m en tangage : mât et bulbe pèsent loin du centre), surfaces des voiles (grand-voile 160 m²,
// gennaker 290, FR0 150, J2 105, J3 60 : ordres de grandeur IMOCA publiés, pas ceux de ce bateau) et des ris, vitesses des
// vérins, coefficients de planing et de traînée. Calées pour retrouver ≈ 38 nd de pointe.
//
// Repères identiques à l'Ultim (ultim.js) : monde x est, y sud ; cap h (rad) 0 = est, croissant = vers tribord. Bateau : x avant,
// y tribord, z HAUT, depuis le centre de gravité quille au centre (il est sous la flottaison, à cause du bulbe). Gîte φ > 0 :
// tribord enfonce. Assiette θ > 0 : étrave haute. z = hauteur de ce point au-dessus de l'eau calme (négative).
import { sailForces, KN, G, RHO_W, DEG, wrap } from './ultim.js';
export { KN, DEG, wrap };

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const slope = AR => 2 * Math.PI * AR / (AR + 2) * 0.9;

// coque « scow » en cinq bandes longitudinales : stations x, quille de la bande centrale (m au-dessus du centre de gravité),
// longueur représentée par chaque station ; les bandes extérieures ont des fonds plus hauts (bouchains)
const HX = [-8.6, -4.3, 0, 4.3, 8.4], HW = [3.4, 4.3, 4.3, 4.3, 2.6], KC = [0.36, 0.2, 0.14, 0.26, 0.62];
const strip = (y, dz) => ({ id: 'h' + y, y, b: 1.05, st: HX.map((x, i) => ({ x, zk: KC[i] + dz, w: HW[i] })) });
export const IMOCA = {
  name: 'IMOCA', L: 18.28, B: 5.3, m: 8000, z0: -0.55,
  // inerties : en roulis et en tangage, le mât de 28 m (≈ 600 kg, ≈ 157 000 kg·m² à lui seul) et le bulbe à plus de 4 m sous
  // la coque dominent (rayons de giration ≈ 5,2 et 6 m) ; en lacet, la coque (≈ L/4)
  Ix: 8000 * 5.2 ** 2, Iy: 8000 * 6.0 ** 2, Iz: 8000 * 4.9 ** 2, mx: 1.05, my: 1.3,
  coll: [9.6, 4.2],                                                   // demi-dimensions pour les abordages (m)
  hulls: [strip(-2.1, 0.32), strip(-1.05, 0.12), strip(0, 0), strip(1.05, 0.12), strip(2.1, 0.32)],
  deck: 1.95,                                                         // pont au-dessus du centre de gravité (m)
  // quille pendulaire : pied à x, fût de len m (corde c), bulbe de mb kg au bout ; bascule ±38° (jauge)
  keel: { x: 0.2, zRoot: 0.15, len: 4.0, c: 0.5, mb: 2600, CdAb: 0.015, max: 38 },
  // foils : sortie au bord de la coque (x, y, zRoot), len m sortis à gam° sous l'horizontale ; rake réglable sur 5° (jauge)
  foil: { x: 1.2, y: 2.55, zRoot: 0.25, len: 5.3, gam: 35, c: 0.45, a0: 1.5, AR: 6, rake: [-1, 4] },
  rud: { x: -8.7, y: 1.95, zTop: 0.5, len: 2.3, c: 0.38 },             // deux safrans, sans plan porteur (jauge)
  helmMax: [30, 9], CLmax: 0.9, CD0: 0.008, cav: [19, 24],            // cavitation des foils : de ≈ 37 à 47 nd
  vent: { on: 0.14, off: 0.5 },
  hullK: { Cf: 0.0014, plane: 0.034, cw: 0.028, spray: 0.06 },        // frottement, planing, vague (bosse vers Froude 0,5), embruns
  rig: {
    main: { A: 160, foot: 2.4, head: 29, AR: 4.8, camber: 0.10, x: -0.9, w: [0.45, 0.33, 0.22] },
    // voiles d'avant, de la plus grande à la plus petite : gennaker (« MH0 », près de 300 m²), FR0 (code zéro fractionné,
    // ≈ 150 m²), J2 (un peu plus de 100 m²), J3 ; lead = angle d'écoute bordée (°), jusqu'à lead + 50 choquée
    jibs: [
      { n: 'Gennaker', A: 290, foot: 1.2, head: 27, AR: 2.2, camber: 0.16, x: 6.6, w: [0.5, 0.33, 0.17], twist: 12, lead: 24 },
      { n: 'FR0', A: 150, foot: 1.6, head: 24, AR: 2.6, camber: 0.13, x: 5.6, w: [0.55, 0.32, 0.13], twist: 10, lead: 13 },
      { n: 'J2', A: 105, foot: 1.8, head: 24, AR: 3.6, camber: 0.11, x: 4.9, w: [0.56, 0.32, 0.12], twist: 6, lead: 8 },
      { n: 'J3', A: 60, foot: 2.2, head: 19, AR: 3.4, camber: 0.09, x: 4.3, w: [0.56, 0.32, 0.12], twist: 6, lead: 9 },
    ],
    reefs: [1, 0.82, 0.66, 0.5],
    CdA: 5.5, zW: 5, foilCdA: 0.7, alpha: 0.12,
  },
  // vitesses des réglages (par seconde) : rake et quille à l'hydraulique, foils au palan, voiles au winch
  rates: { rake: 1.0, keel: 5, posOut: 1 / 25, posIn: 1 / 15, ms: 0.25, trav: 0.2, js: 0.25, jib: 1 / 12, reef: 1 / 40, helm: 10 },
  knockDeg: 50,                                                       // couché : au-delà, les écoutes filent d'elles-mêmes
};
export const JIB_NAMES = IMOCA.rig.jibs.map(j => j.n);

export function defaultSet() {
  return { rakeP: 1.5, rakeS: 1.5, posP: 1, posS: 1, keel: 0, ms: 0.35, trav: 0.45, js: 0.35, jib: 2, reef: 0 };
}
export function createImoca(x, y, h, opt = {}) {
  const P = opt.P || IMOCA, set = { ...defaultSet(), ...(opt.set || {}) };
  return {
    P, x, y, h, u: opt.u || 0, v: 0, r: 0, z: P.z0, w: 0, th: 0, q: 0, ph: 0, p: 0,
    cmd: { ...set }, act: { ...set, jibA: 1, reefA: set.reef }, helm: 0, helmCmd: 0,
    vent: { P: 0, S: 0 }, t: 0, dist: 0, dump: 0,
    last: null, events: [], capsized: false, lee: 1, maxKn: 0, knockT: -99, airT: 0,
  };
}

// profondeur d'un point du bateau (m sous la surface ; < 0 : hors de l'eau) et son écart latéral « monde » au centre de gravité
function depthAt(s, xb, yb, zb, env) {
  const zw = s.z + zb * Math.cos(s.ph) * Math.cos(s.th) + xb * Math.sin(s.th) - yb * Math.sin(s.ph);
  let eta = 0;
  if (env && env.wave) { const c = Math.cos(s.h), sn = Math.sin(s.h); eta = env.wave(s.x + c * xb - sn * yb, s.y + sn * xb + c * yb); }
  return eta - zw;
}
const latArm = (s, y, z) => y * Math.cos(s.ph) + z * Math.sin(s.ph);     // bras de levier horizontal d'un point (gîte comprise)
const surf = (d, c) => d <= 0 ? 0 : (1 - 0.5 * Math.exp(-2 * d / c)) * sstep(0, 0.35 * c, d);

function hydro(s, env, F) {
  const P = s.P, u = Math.max(0.3, s.u), q = 0.5 * RHO_W * u * u, cav = sstep(P.cav[0], P.cav[1], s.u), a = s.act;
  const info = { foil: {}, hulls: {}, foilAir: 0 };
  // lame verticale (safran) entre zTop et zTop − len, braquée de steer (rad)
  const strut = (x, y, zTop, len, c, steer) => {
    const dTop = depthAt(s, x, y, zTop, env), dBot = depthAt(s, x, y, zTop - len, env);
    const li = clamp(dBot - Math.max(dTop, 0), 0, len); if (li <= 0.01) return { li: 0, Y: 0, D: 0 };
    const zc = zTop - len + li / 2, A = li * c, ARe = Math.max(0.6, 1.6 * li / c);
    const ur = s.u - s.r * y, ul = Math.max(0.3, Math.abs(ur)), vl = s.v + s.r * x + s.p * zc, beta = Math.atan2(vl, ul) + steer * (ur < 0 ? -1 : 1);
    const ql = 0.5 * RHO_W * ul * ul, sgu = ur < 0 ? -1 : 1, CLm = 0.9 * (1 - 0.5 * cav), CL = clamp(slope(ARe) * beta, -CLm, CLm), Y = -ql * A * CL;
    const D = ql * A * (P.CD0 + CL * CL / (Math.PI * ARe * 0.8) + 0.02 * cav) * sgu;
    F.Y += Y; F.X -= D; F.N += Y * x + D * y; F.K += Y * zc; F.M += D * zc;
    return { li, Y, D };
  };
  // ----- foils (P = bâbord y < 0, S = tribord) : panneau incliné, partagé en une part horizontale (portance verticale, selon
  // l'incidence) et une part verticale (effort latéral contre la dérive) ; seule la partie immergée porte -----
  const fo = P.foil, gm = fo.gam * DEG, cg = Math.cos(gm), sgm = Math.sin(gm);
  for (const k of ['P', 'S']) {
    const sg = k === 'P' ? -1 : 1, pos = a['pos' + k], len = fo.len * pos;
    if (len < 0.1) { info.foil[k] = { L: 0, Y: 0, D: 0, li: 0, tipD: -1, vent: false }; continue; }
    const yR = sg * fo.y, yT = sg * (fo.y + len * cg), zT = fo.zRoot - len * sgm;
    const dR = depthAt(s, fo.x, yR, fo.zRoot, env), dT = depthAt(s, fo.x, yT, zT, env);
    let f0 = 0;                                                          // part émergée, depuis la sortie de coque
    if (dT <= 0) f0 = 1; else if (dR < 0) f0 = -dR / (dT - dR);
    const li = len * (1 - f0);
    if (li < 0.05) { info.foil[k] = { L: 0, Y: 0, D: 0, li: 0, tipD: dT, vent: false }; info.foilAir += pos; s.vent[k] = 0; continue; }
    const fc = f0 + (1 - f0) / 2, xc = fo.x, yc = sg * (fo.y + len * fc * cg), zc = fo.zRoot - len * fc * sgm, dc = Math.max(0, dT) / 2;
    // ventilation : une grande part émergée et une vitesse élevée (l'air descend le long du foil)
    const vk = s.vent[k] || 0;
    if (!vk && li < 0.9 && s.u > 8) s.vent[k] = 1; else if (vk && li > 1.6) s.vent[k] = 0;
    const Sv = fo.c * li * cg, Ss = fo.c * li * sgm;
    const wl = s.w + s.q * xc - s.p * yc, al = (a['rake' + k] + fo.a0) * DEG + s.th - wl / u;
    const CLm = P.CLmax * (1 - 0.5 * cav), CLv = clamp(slope(fo.AR) * al, -CLm, CLm) * surf(dc + 0.2, fo.c) * (s.vent[k] ? 0.3 : 1);
    const vl = s.v + s.r * xc + s.p * zc, be = Math.atan2(vl, u), CLs = clamp(slope(3) * be, -0.8, 0.8);
    const L = q * Sv * CLv, Y = -q * Ss * CLs;
    const D = q * (Sv * (P.CD0 + CLv * CLv / (Math.PI * fo.AR * 0.85) + 0.02 * cav + (s.vent[k] ? 0.03 : 0)) + Ss * (P.CD0 + CLs * CLs / (Math.PI * 3 * 0.8)));
    F.Z += L; F.Y += Y; F.X -= D;
    F.K += -L * latArm(s, yc, zc) + Y * zc; F.M += L * xc + D * zc; F.N += Y * xc + D * yc;
    info.foil[k] = { L, Y, D, li, tipD: dT, vent: !!s.vent[k], al: al / DEG };
  }
  // ----- quille pendulaire : fût incliné de κ (bulbe vers tribord si κ > 0), effort normal au fût contre la dérive ; le
  // déplacement du bulbe déplace le centre de gravité (moment de redressement) -----
  const kl = P.keel, ka = a.keel * DEG, ck = Math.cos(ka), sk = Math.sin(ka);
  {
    const yc = kl.len / 2 * sk, zc = kl.zRoot - kl.len / 2 * ck, A = kl.len * kl.c, AR = 5;
    const vc = s.v + s.r * kl.x + s.p * zc, wc = s.w + s.q * kl.x - s.p * yc, vn = vc * ck + wc * sk;
    const be = Math.atan2(vn, u), CL = clamp(slope(AR) * be, -0.9, 0.9), Fn = -q * A * CL;
    const D = q * (A * (P.CD0 + CL * CL / (Math.PI * AR * 0.8)) + kl.CdAb);
    const Fy = Fn * ck, Fz = Fn * sk;
    F.Y += Fy; F.Z += Fz; F.X -= D; F.K += -Fz * latArm(s, yc, zc) + Fy * zc; F.M += Fz * kl.x + D * zc; F.N += Fy * kl.x;
    // poids : le centre de gravité se déplace de mb/m × (déplacement du bulbe)
    const dy = kl.mb / P.m * kl.len * sk, dz = kl.mb / P.m * kl.len * (1 - ck);
    F.K += P.m * G * (dy * Math.cos(s.ph) + dz * Math.sin(s.ph));
    info.keel = { Y: Fy, D };
  }
  // ----- safrans (sans plan porteur) -----
  const rd = P.rud, hd = s.helm * DEG;
  const rS = strut(rd.x, rd.y, rd.zTop, rd.len, rd.c, hd), rP = strut(rd.x, -rd.y, rd.zTop, rd.len, rd.c, hd);
  info.rud = { S: rS.li, P: rP.li, D: rS.D + rP.D };
  // ----- coque : poussée par tranches (bras de levier avec la gîte), portance de planing, frottement, vague, embruns -----
  const HK = P.hullK; let imm = 0, wetX0 = 99, wetX1 = -99, Lp = 0, Dfr = 0, Dsp = 0;
  for (const H of P.hulls) {
    for (const t of H.st) {
      const d = depthAt(s, t.x, H.y, t.zk, env); if (d <= 0) continue;
      const di = Math.min(d, 1.6), A = H.b * di * 0.85, B = RHO_W * G * A * t.w;
      const ul = s.u - s.r * H.y, wl = s.w + s.q * t.x - s.p * H.y, vl = s.v + s.r * t.x;
      const qd = 0.5 * RHO_W * ul * Math.abs(ul), Ldyn = Math.max(0, qd) * H.b * t.w * HK.plane * Math.min(di, 0.25) / 0.25 * sstep(2.5, 7.5, Math.abs(ul));
      const damp = -RHO_W * H.b * t.w * (0.6 * Math.abs(wl) + 0.8) * wl;
      const Fz = B + Ldyn + damp;
      const Dx = (Ldyn * HK.spray + Math.abs(qd) * (H.b + 2 * di) * t.w * HK.Cf) * Math.sign(ul);
      const Yl = -0.5 * RHO_W * 0.9 * di * t.w * Math.abs(vl) * vl - 0.5 * RHO_W * Math.abs(ul) * di * t.w * 0.5 * vl;
      const zc = t.zk + di / 2;
      F.Z += Fz; F.X -= Dx; F.Y += Yl; F.M += Fz * t.x + Dx * zc; F.K += -Fz * latArm(s, H.y, zc) + Yl * zc; F.N += Yl * t.x + Dx * H.y;
      imm += A * t.w; Lp += Ldyn; Dfr += Math.abs(qd) * (H.b + 2 * di) * t.w * HK.Cf; Dsp += Ldyn * HK.spray; wetX0 = Math.min(wetX0, t.x - t.w / 2); wetX1 = Math.max(wetX1, t.x + t.w / 2);
    }
  }
  // résistance de vague : bosse vers Froude 0,5, qui s'efface au planing ; proportionnelle au volume encore immergé
  const Fn = Math.abs(s.u) / Math.sqrt(G * P.L), cw = HK.cw * Math.exp(-(((Fn - 0.5) / 0.17) ** 2)) + 0.006 * sstep(0.15, 0.4, Fn) * (1 - 0.6 * sstep(0.7, 1.1, Fn));
  const Rw = RHO_W * G * imm * cw * Math.sign(s.u); F.X -= Rw;
  info.wet = imm; info.wetLen = imm > 0.01 ? wetX1 - wetX0 : 0; info.plane = Lp; info.Rw = Rw; info.Dfr = Dfr; info.Dsp = Dsp;
  info.bowD = depthAt(s, 8.6, 0, P.deck * 0.7, env);                     // pont avant : > 0, l'étrave est sous l'eau
  return info;
}

export function forces(s, env) {
  const F = { X: 0, Y: 0, Z: -s.P.m * G, K: 0, M: 0, N: 0 };
  const sa = sailForces(s, env.wv);
  F.X += sa.X; F.Y += sa.Y; F.Z += sa.Z; F.K += sa.K; F.M += sa.M; F.N += sa.N;
  const hy = hydro(s, env, F);
  return { F, sa, hy };
}

function actuate(s, dt) {
  const P = s.P, r = P.rates, a = s.act, c = s.cmd, mv = (k, rate) => { a[k] += clamp(c[k] - a[k], -rate * dt, rate * dt); };
  const dump = s.dump > 0 ? 4 : 1; if (s.dump > 0) s.dump -= dt;
  c.rakeP = clamp(c.rakeP, P.foil.rake[0], P.foil.rake[1]); c.rakeS = clamp(c.rakeS, P.foil.rake[0], P.foil.rake[1]);
  c.keel = clamp(c.keel, -P.keel.max, P.keel.max);
  mv('rakeP', r.rake); mv('rakeS', r.rake); mv('keel', r.keel); mv('ms', r.ms * dump); mv('trav', r.trav * dump); mv('js', r.js * dump);
  for (const k of ['P', 'S']) { const key = 'pos' + k, d = clamp(c[key], 0, 1) - a[key]; a[key] += d > 0 ? Math.min(d, r.posOut * dt) : Math.max(d, -r.posIn * dt); }
  if (c.jib !== a.jib) { a.jibA = Math.max(0, a.jibA - r.jib * dt); if (a.jibA <= 0) a.jib = c.jib; }
  else a.jibA = Math.min(1, a.jibA + r.jib * dt);
  a.reefA += clamp(c.reef - a.reefA, -r.reef * dt, r.reef * dt); a.reef = Math.round(a.reefA);
  const hm = helmMax(s);
  s.helm += clamp(clamp(s.helmCmd, -1, 1) * hm - s.helm, -r.helm * dt, r.helm * dt);
}
export const helmMax = s => s.P.helmMax[0] + (s.P.helmMax[1] - s.P.helmMax[0]) * sstep(2, 15, Math.abs(s.u));

export function stepImoca(s, env, dt) {
  const P = s.P;
  actuate(s, dt);
  const r = forces(s, env), F = r.F;
  s.last = { ...r, foilAir: r.hy.foilAir };
  s.u += (F.X / (P.m * P.mx) + s.v * s.r) * dt;
  s.v += (F.Y / (P.m * P.my) - s.u * s.r) * dt;
  s.r += F.N / P.Iz * dt;
  s.w += F.Z / P.m * dt; s.q += F.M / P.Iy * dt; s.p += F.K / P.Ix * dt;
  s.z += s.w * dt; s.th += s.q * dt; s.ph += s.p * dt;
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  s.x += (s.u * c - s.v * sn) * dt; s.y += (s.u * sn + s.v * c) * dt; s.h = wrap(s.h + s.r * dt);
  s.t += dt; s.dist += Math.hypot(s.u, s.v) * dt; s.maxKn = Math.max(s.maxKn, s.u / KN);
  // couché : les écoutes filent (largage), le bateau se relève sur sa quille ; une fois par épisode
  if (Math.abs(s.ph) > P.knockDeg * DEG && s.t - s.knockT > 8) { s.knockT = s.t; s.dump = 3; Object.assign(s.cmd, { ms: 1, trav: 1, js: 1 }); s.events.push({ t: s.t, k: 'knock' }); }
  // enfournement : le pont avant passe sous l'eau à plus de 16 nd (l'étrave plonge dans la vague de devant) ; un par épisode
  if (r.hy.bowD > 0 && s.u > 8 && !s.nose) { s.nose = true; s.events.push({ t: s.t, k: 'nose' }); }
  if (s.nose && r.hy.bowD < -0.4) s.nose = false;
  // coque entièrement hors de l'eau (vol complet) : chronométré pour les tests ; sans élévateur, il ne tient pas
  s.airT = r.hy.wet < 0.005 ? s.airT + dt : 0;
  return r;
}

// mesures pour l'interface et l'équipage
export function imocaInfo(s) {
  const lee = s.lee > 0 ? 'S' : 'P', wind = lee === 'S' ? 'P' : 'S', hy = s.last && s.last.hy, W = s.P.m * G;
  const fo = hy ? hy.foil[lee] : null;
  return {
    lee, wind, heel: s.ph / DEG, pitch: s.th / DEG,
    keelRel: -s.lee * s.act.keel,                                       // bascule vers le vent (°) : > 0 = bulbe au vent
    heelLee: s.ph / DEG * s.lee,                                        // gîte sous le vent (°) ; < 0 : le bateau gîte au vent
    foilShare: fo ? fo.L / W : 0, planeShare: hy ? hy.plane / W : 0, wet: hy ? hy.wet : 0, wetLen: hy ? hy.wetLen : 0,
    vent: fo ? fo.vent : false, foilLi: fo ? fo.li : 0, airborne: hy ? hy.wet < 0.005 : false,
  };
}
