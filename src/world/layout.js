// Géométrie de la marina (données pures, partagées par la physique et le rendu).
// Repère : X est, Y sud (le nord est en haut de la carte, Y=0 au nord).
import { BOATS, SAILBOATS } from '../physics/boats.js';
import { anchorageOf } from '../physics/anchor.js';

export const WORLD = { x0: 0, y0: 0, x1: 180, y1: 175 };
const FW = 0.5; // largeur d'un catway

// Trois allées dimensionnées selon le bateau choisi : largeur d'allée en multiples de la longueur,
// places = largeur + marge (A large, B moyenne, C étroite). Pontons-mères communs à deux allées.
const FAIRWAYS = [
  { id: 'A', name: 'Allée A — large',   fwK: 2.0,  margin: 1.4, n: 7 },
  { id: 'B', name: 'Allée B — moyenne', fwK: 1.5,  margin: 1.0, n: 8 },
  { id: 'C', name: 'Allée C — étroite', fwK: 1.25, margin: 0.7, n: 9 },
];
const SPINE_W = 2.4, Y_BERTH0 = 20;

// opts (carte de la baie) : nScale = proportion de places, noD = sans allée en L, bare = sans les côtes lointaines, cap, îlot ni limites (ajoutés par bay.js)
export function buildLayout(seed = 7, player = BOATS[2], opts = {}) {
  const { nScale = 1, noD = false, bare = false } = opts;
  const FW_L = FAIRWAYS.map(f => ({ ...f, n: Math.max(4, Math.round(f.n * nScale)) }));
  const big = player.loa > 20;   // yacht de 30 m : marina dimensionnée sur un 50 pieds, place le long du ponton visiteur
  const me = player; if (big) player = BOATS.find(b => b.id === 'c50');
  let st = seed >>> 0;
  const rng = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const obstacles = [], spines = [], fingers = [], berths = [], fairways = [];
  let x = 8.8;
  const ob = (x0, y0, x1, y1, kind) => obstacles.push({ x0, y0, x1, y1, kind });
  // voisins : des voiliers de longueur proche de celle du bateau du joueur (aussi quand il pilote le semi-rigide)
  const near = SAILBOATS.filter(b => Math.abs(b.loa - player.loa) <= 2.0);
  const yEnd = Y_BERTH0 + Math.max(...FW_L.map(f => f.n * (player.beam + f.margin + FW))) + 4;

  for (let i = 0; i <= FW_L.length; i++) {
    const sp = { x0: x, x1: x + SPINE_W, y0: 14, y1: yEnd };
    spines.push(sp); ob(sp.x0, sp.y0, sp.x1, sp.y1, 'ponton');
    if (i === FW_L.length) break;
    const f0 = FW_L[i];
    const f = { ...f0, fw: f0.fwK * player.loa, fl: player.loa + 0.5, clear: player.beam + f0.margin };
    f.pitch = f.clear + FW;
    const xa = sp.x1, xb = xa + f.fl + f.fw, spineNext = xb + f.fl;
    const ys = []; for (let k = 0; k <= f.n; k++) ys.push(Y_BERTH0 + k * f.pitch);
    for (const yk of ys) {
      fingers.push({ x0: xa, x1: xa + f.fl, y0: yk - FW / 2, y1: yk + FW / 2, side: 'W' });
      fingers.push({ x0: xb, x1: spineNext, y0: yk - FW / 2, y1: yk + FW / 2, side: 'E' });
      ob(xa, yk - FW / 2, xa + f.fl, yk + FW / 2, 'catway');
      ob(xb, yk - FW / 2, spineNext, yk + FW / 2, 'catway');
    }
    fairways.push({ ...f, x0: xa + f.fl, x1: xb, xc: (xa + f.fl + xb) / 2, yTop: Y_BERTH0, yBot: ys[ys.length - 1] });
    for (let k = 0; k < f.n; k++) {
      const yc = Y_BERTH0 + (k + 0.5) * f.pitch;
      for (const side of ['W', 'E']) {
        const dir = side === 'W' ? 1 : -1, xs = side === 'W' ? xa : spineNext;
        berths.push({ id: `${f.id}${side}${k + 1}`, label: `${f.id}${side === 'W' ? 'O' : 'E'}${k + 1}`, fairway: f.id, xs, yc, dir, fl: f.fl, clear: f.clear, tipX: xs + dir * f.fl, axis: dir > 0 ? 0 : Math.PI,
          sx: xs, sy: yc, ux: dir, uy: 0, cx: xs + dir * f.fl / 2, cy: yc, lab: { x: xs + dir * f.fl + dir * 0.4, z: yc }, cam: { x: xs + dir * f.fl - dir * 3.5, z: yc + f.clear / 2 + 0.3 }, rot: 0 });
      }
    }
    x = spineNext;
  }

  // ---------- allée D, en L : on entre par un couloir qui monte vers le nord, puis il faut tourner vers l'est pour aller au bout ----------
  // couloir d'entrée (le long de la dernière estacade) -> coude -> bras est-ouest, places de chaque côté, perpendiculaires aux autres
  if (!noD) {
    const spineLast = spines[spines.length - 1], x0 = spineLast.x1, fD = { id: 'D', name: 'Allée D — en L', fwK: 1.45, margin: 0.9, n: 5 };
    const fw = fD.fwK * player.loa, fl = player.loa + 0.5, clear = player.beam + fD.margin, pitch = clear + FW;
    const yN = 14 + SPINE_W, yA0 = yN + fl, yA1 = yA0 + fw, yS = yA1 + fl;             // face de l'estacade nord, couloir est-ouest, face de l'estacade sud
    const nN = 5, nS = 4, xE = x0 + Math.max(nN * pitch, fw + SPINE_W + nS * pitch), yLegEnd = Math.max(yEnd, yS + SPINE_W);
    const sp = (a, b, c, d) => { const r = { x0: a, x1: b, y0: c, y1: d, arm: true }; spines.push(r); ob(a, c, b, d, 'ponton'); };
    sp(x0, xE + SPINE_W, 14, yN);                    // estacade nord du bras
    sp(x0 + fw, x0 + fw + SPINE_W, yA1, yLegEnd);    // paroi est du couloir d'entrée
    sp(x0 + fw + SPINE_W, xE + SPINE_W, yS, yS + SPINE_W);   // estacade sud du bras (à l'est du couloir)
    sp(xE, xE + SPINE_W, yN, yS);                    // bout du bras
    const finger = (xk, y0, y1, side) => { fingers.push({ x0: xk - FW / 2, x1: xk + FW / 2, y0, y1, side }); ob(xk - FW / 2, y0, xk + FW / 2, y1, 'catway'); };
    const mk = (id, lab, xc, sy, uy, n) => {   // une place : démarre à l'estacade (sx, sy), s'ouvre vers le couloir (0, uy)
      berths.push({ id, label: lab, fairway: 'D', xs: xc, yc: sy, dir: 1, fl, clear, tipX: xc, axis: uy > 0 ? Math.PI / 2 : -Math.PI / 2,
        sx: xc, sy, ux: 0, uy, cx: xc, cy: sy + uy * fl / 2, lab: { x: xc, z: sy + uy * (fl + 0.4) }, cam: { x: xc + clear / 2 + 0.3, z: sy + uy * (fl - 3.5) }, rot: 1 });
    };
    for (let k = 0; k <= nN; k++) finger(x0 + k * pitch, yN, yA0, 'N');
    for (let k = 0; k < nN; k++) mk(`DN${k + 1}`, `DN${k + 1}`, x0 + (k + 0.5) * pitch, yN, 1);
    const xs0 = x0 + fw + SPINE_W;
    for (let k = 0; k <= nS; k++) finger(xs0 + k * pitch, yA1, yS, 'S');
    for (let k = 0; k < nS; k++) mk(`DS${k + 1}`, `DS${k + 1}`, xs0 + (k + 0.5) * pitch, yS, -1);
    fairways.push({ ...fD, fw, fl, clear, pitch, x0, x1: x0 + fw, xc: x0 + fw / 2, yTop: yA0, yBot: yLegEnd, L: true, arm: { y0: yA0, y1: yA1, x1: xE } });
    x = xE;   // la côte est du port suit la fin du bras
  }

  // ponton visiteur (accostage le long du bord) + quais
  const visitor = { x0: 14, x1: 64, y0: 138, y1: 140.4 };
  ob(visitor.x0, visitor.y0, visitor.x1, visitor.y1, 'ponton');
  // quai nord (terre) , quai ouest, quai est
  ob(-30, -30, 260, 8, 'quai'); ob(-30, -30, 1.5, 220, 'quai'); const xEast = x + SPINE_W + 12; ob(xEast, -30, xEast + 40, 220, 'quai');
  // digue sud avec passage (entrée du port) — roches
  const gap = [78, 112];
  ob(-30, 150, gap[0], 168, 'digue'); ob(gap[1], 150, 260, 168, 'digue');   // jusqu'au pied de l'enrochement visible
  // ---------- au large : côte de part et d'autre du port, cap, îlot au phare, roche balisée, limites de la zone ----------
  // (rectangles alignés : ce sont aussi les contours du décor)
  const sea = { x0: -700, x1: xEast + 700, y1: 1150 };
  ob(-80, -30, -30, 230, 'côte'); ob(-30, 150, 1.5, 230, 'côte'); ob(xEast, -30, xEast + 80, 230, 'côte');   // terre autour du port
  if (!bare) { ob(sea.x0, -30, -80, 200, 'côte'); ob(xEast + 80, -30, sea.x1, 200, 'côte'); }                // côte ouest / est
  const mid = xEast / 2;
  const cape = { x0: xEast + 300, y0: 195, x1: xEast + 420, y1: 430 };
  const islet = { x0: mid + 120, y0: 720, x1: mid + 178, y1: 762 };
  const rock = { x0: mid - 262, y0: 556, x1: mid - 250, y1: 566 };
  if (!bare) { ob(cape.x0, cape.y0, cape.x1, cape.y1, 'côte'); ob(islet.x0, islet.y0, islet.x1, islet.y1, 'côte'); ob(rock.x0, rock.y0, rock.x1, rock.y1, 'roche'); }
  // bord de la zone de navigation (mur « doux », sans choc compté)
  if (!bare) { ob(sea.x0 - 60, 150, sea.x0, sea.y1 + 60, 'limite'); ob(sea.x1, 150, sea.x1 + 60, sea.y1 + 60, 'limite'); ob(sea.x0 - 60, sea.y1, sea.x1 + 60, sea.y1 + 60, 'limite'); }

  // bateaux amarrés : de taille voisine du bateau du joueur ; au moins 3 places libres par allée
  const moored = [];
  const assignFree = fws => { for (const fw of fws) {
    const mine = berths.filter(b => b.fairway === fw.id);
    mine.forEach(b => { b.free = rng() < 0.4; });
    const nfree = () => mine.filter(b => b.free).length;
    for (const b of mine) { if (nfree() >= 3) break; b.free = true; }
  } };
  const HULLS = [[0xf6f5f0, 0x1d3557], [0xf3f1ea, 0x8d1e2c], [0xf5f5f2, 0x0f6b5c], [0x1d3557, 0xf1efe6], [0xf4f2ec, 0x2b2d42], [0xf7f6f1, 0xc98a1b], [0xeef2f4, 0x3a86c8], [0xf2efe6, 0xd1495b]];
  const pickCol = () => HULLS[Math.floor(rng() * HULLS.length)];
  const placeMoored = list => { for (const b of list) {
    if (b.free) continue;
    const fit = near.filter(bt => bt.beam + 0.4 <= b.clear && bt.loa <= b.fl + 1.2);
    if (!fit.length) { b.free = true; continue; }
    const bt = fit[Math.floor(rng() * fit.length)], bowIn = rng() < 0.55;
    const along = Math.max(bt.loa / 2 + 0.5, b.fl - bt.loa / 2 + 0.3), jit = (rng() - 0.5) * 0.16;
    const cx = b.sx + b.ux * along + (b.rot ? jit : 0), cy = b.sy + b.uy * along + (b.rot ? 0 : jit), h = b.axis + (bowIn ? 0 : Math.PI);
    // 4 amarres vers les deux catways (avant et arrière, croisées pour tenir aussi en longitudinal)
    const c = Math.cos(h), sn = Math.sin(h), L = bt.loa, B = bt.beam;
    const anchors = [[0.40 * L, 0.30 * B, 1], [0.40 * L, -0.30 * B, 1], [-0.44 * L, 0.42 * B, -1], [-0.44 * L, -0.42 * B, -1]].map(([lx, ly, e]) => {
      const px = cx + lx * c - ly * sn, py = cy + lx * sn + ly * c, vx = -b.uy, vy = b.ux, lat = (px - b.sx) * vx + (py - b.sy) * vy, side = lat >= 0 ? 1 : -1;
      const t = Math.max(0.3, Math.min(b.fl - 0.3, (px - b.sx) * b.ux + (py - b.sy) * b.uy + e * (c * b.ux + sn * b.uy) * 1.8));
      return { lx, ly, ax: b.sx + b.ux * t + vx * side * b.clear / 2, ay: b.sy + b.uy * t + vy * side * b.clear / 2, slack: 0.1 };
    });
    moored.push({ boat: bt, x: cx, y: cy, h, beam: B, loa: L, anchors, colors: pickCol(), berth: b.id });
  } };
  // d'abord les trois allées droites (tirages inchangés), puis l'allée en L
  assignFree(fairways.filter(f => !f.L)); placeMoored(berths.filter(b => !b.rot)); assignFree(fairways.filter(f => f.L)); placeMoored(berths.filter(b => b.rot));
  // ponton visiteur : un bateau à couple (côté sud), amarré bâbord au ponton
  { const bt = BOATS[1], L = bt.loa, B = bt.beam, x0 = 30, y0 = 140.4 + B / 2 + 0.35;
    const anchors = [[0.45 * L, -0.25 * B, 0.45 * L + 2], [-0.45 * L, -0.38 * B, -0.45 * L - 2], [0.05 * L, -0.5 * B, -0.25 * L], [-0.05 * L, -0.5 * B, 0.25 * L]]
      .map(([lx, ly, axo]) => ({ lx, ly, ax: x0 + axo, ay: 140.4, slack: 0.1 }));
    moored.push({ boat: bt, x: x0, y: y0, h: 0, beam: B, loa: L, anchors, colors: [0xf5f5f2, 0x0f6b5c] }); }

  // bouées : têtes de pontons (jaunes) et chenal d'entrée (IALA A : rouge à bâbord en entrant, vert à tribord)
  const buoys = spines.filter(sp => !sp.arm).map(sp => ({ x: (sp.x0 + sp.x1) / 2, y: sp.y1 + 7, type: 'jaune', r: 0.45 }));
  buoys.push({ x: gap[0] + 6, y: 145, type: 'rouge', r: 0.55 }, { x: gap[1] - 6, y: 145, type: 'verte', r: 0.55 });
  // chenal d'approche (rouge à l'ouest = bâbord en entrant) et cardinale sud au sud de la roche
  buoys.push({ x: gap[0] + 4, y: 232, type: 'rouge', r: 0.6, m: 300 }, { x: gap[1] - 4, y: 232, type: 'verte', r: 0.6, m: 300 },
    { x: gap[0] - 2, y: 330, type: 'rouge', r: 0.6, m: 300 }, { x: gap[1] + 2, y: 330, type: 'verte', r: 0.6, m: 300 },
    ...(bare ? [] : [{ x: (rock.x0 + rock.x1) / 2, y: rock.y1 + 40, type: 'cardinaleS', r: 0.8, m: 500 }]));

  // accostage le long du ponton visiteur (face nord y = 138) ; le yacht prend 34 m (x 23–57 sur un ponton de 14 à 64)
  const quayTarget = big ? { id: 'Q', label: 'Ponton visiteur (yacht)', x: 40, y: visitor.y0 - me.beam / 2 - 0.3, axis: 0, len: me.loa + 4, wid: me.beam + 0.6, dxMax: 7, face: visitor.y0, alongside: true }
    : { id: 'Q', label: 'Ponton visiteur (accostage)', x: 46, y: 136.0, axis: 0, len: 13, wid: 4.4, dxMax: 12, face: visitor.y0, alongside: true };
  return { world: { ...WORLD, x1: xEast }, sea, cape, islet, rock, obstacles, spines, fingers, berths, fairways, visitor, moored, buoys, quayTarget, gap, anchorage: anchorageOf({ cape }), spawn: (fid) => {
    const f = fairways.find(q => q.id === fid) || fairways[0];
    return { x: f.xc, y: 128, h: -Math.PI / 2 };
  } };
}

// Évalue si le bateau est « bien amarré » dans une place (ou le long du ponton visiteur)
export function parkingStatus(s, p, tgt) {
  if (!tgt) return null;
  const c = Math.cos(s.h), sn = Math.sin(s.h);
  if (tgt.alongside) {
    const dx = s.x - tgt.x, dy = s.y - tgt.y;
    const ang = Math.abs(wrapPi(s.h - tgt.axis)); const angD = Math.min(ang, Math.PI - ang);
    const gapToPontoon = (tgt.face ?? 138) - (s.y + p.boat.beam / 2);
    return { dist: Math.hypot(dx, dy), angDeg: angD * 57.3, off: gapToPontoon, inside: Math.abs(dx) < (tgt.dxMax ?? 12) && gapToPontoon < 0.9 && gapToPontoon > -0.2 && angD < 0.12 };
  }
  const ax = Math.cos(tgt.axis), ay = Math.sin(tgt.axis);
  const rx = s.x - tgt.cx, ry = s.y - tgt.cy;
  const along = rx * ax + ry * ay, lat = -rx * ay + ry * ax;
  const ang = Math.abs(wrapPi(s.h - tgt.axis)); const angD = Math.min(ang, Math.PI - ang);
  const bowEnd = Math.abs(along) + p.L / 2;       // débord par rapport au centre de la place
  const fits = bowEnd <= tgt.fl / 2 + 2.4;
  return { dist: Math.hypot(rx, ry), angDeg: angD * 57.3, lat, along, inside: Math.abs(lat) < Math.max(0.5, (tgt.clear - p.boat.beam) / 2 + 0.25) && angD < 0.1 && fits && Math.abs(along) < tgt.fl * 0.5 + 1 };
}
// Distance (m) entre le bateau (rectangle longueur × largeur) et la place cible ; 0 dès qu'un point du bateau est dans la place.
export function berthGap(s, p, tgt) {
  if (!tgt) return Infinity;
  const q = tgt.alongside, w = q ? tgt.wid : tgt.clear, hl = (q ? tgt.len : tgt.fl) / 2, hw = w / 2;
  const ox = q ? tgt.x : tgt.cx, oy = q ? (tgt.face ?? 138) - hw : tgt.cy, ax = q ? 1 : Math.cos(tgt.axis), ay = q ? 0 : Math.sin(tgt.axis);
  const c = Math.cos(s.h), sn = Math.sin(s.h), L = p.boat.loa / 2, B = p.boat.beam / 2;
  let best = Infinity;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
    const lx = L * (i / 4 - 1), ly = B * (j / 2 - 1), rx = s.x + lx * c - ly * sn - ox, ry = s.y + lx * sn + ly * c - oy;
    best = Math.min(best, Math.hypot(Math.max(0, Math.abs(rx * ax + ry * ay) - hl), Math.max(0, Math.abs(-rx * ay + ry * ax) - hw)));
  }
  return best;
}
export function wrapPi(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
