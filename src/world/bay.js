// Carte « baie de Beaulieu-sur-Mer / Saint-Jean-Cap-Ferrat » : deux marinas côte à côte, une presqu'île à l'ouest et un cap à l'est.
// Géométrie simplifiée et resserrée (les deux ports sont à ~1,8 km l'un de l'autre dans la réalité, ici ~0,5 km) :
// on réutilise la marina de layout.js (mêmes règles, mêmes allées dimensionnées sur le bateau) pour chacun des deux ports.
//
// Repère du jeu : X est, Y sud, la terre est au NORD. La photo aérienne a le nord en haut et la mer à l'est ; on l'a tournée d'un quart de tour
// (ouest de la photo -> nord du jeu) pour que les ports regardent vers le sud comme dans la marina d'origine. Le « nord » du jeu n'est donc pas
// le vrai nord : dans le jeu, la presqu'île de Saint-Jean-Cap-Ferrat est à l'ouest, le cap d'Èze (hôtel Cap Estel) à l'est.
import { buildLayout, WORLD } from './layout.js';
import { anchorageOf } from '../physics/anchor.js';

export const BAY_PORTS = {
  beaulieu: { name: 'Beaulieu-sur-Mer', desc: 'Le grand port, à l\'est : allées A, B, C et l\'allée D en L.' },
  stjean: { name: 'Saint-Jean-Cap-Ferrat', desc: 'Le port le plus petit, à l\'ouest, au pied de la presqu\'île : allées A, B, C (pas d\'allée D).' },
};
export const NECK = 160;   // presqu'île entre les deux ports : 80 m de terre de chaque côté

// décale de dx tout ce qui dépend de X dans une marina (en place)
export function shiftLayout(L, dx) {
  const sx = (o, ...ks) => { for (const k of ks) if (typeof o[k] === 'number') o[k] += dx; };
  L.obstacles.forEach(o => sx(o, 'x0', 'x1')); L.spines.forEach(o => sx(o, 'x0', 'x1')); L.fingers.forEach(o => sx(o, 'x0', 'x1'));
  L.berths.forEach(b => { sx(b, 'xs', 'tipX', 'sx', 'cx'); b.lab.x += dx; b.cam.x += dx; });
  L.fairways.forEach(f => { sx(f, 'x0', 'x1', 'xc'); if (f.arm) sx(f.arm, 'x1'); });
  sx(L.visitor, 'x0', 'x1'); L.moored.forEach(m => { m.x += dx; m.anchors.forEach(a => { a.ax += dx; }); });
  L.buoys.forEach(b => { b.x += dx; }); sx(L.quayTarget, 'x'); L.gap[0] += dx; L.gap[1] += dx;
  L.world.x0 = (L.world.x0 || 0) + dx; L.world.x1 += dx;
  return L;
}

export function buildBay(seed = 7, player, port = 'beaulieu') {
  const B = buildLayout(seed, player, { bare: true });                                   // Beaulieu : le grand port, à l'est (origine)
  const S = buildLayout(seed + 101, player, { bare: true, noD: true, nScale: 0.75 });   // Saint-Jean : plus petit, à l'ouest
  const xB = B.world.x1, xS = S.world.x1, ox = -(xS + NECK);
  const ports = [{ ox: 0, X1: xB, gap: [...B.gap], name: BAY_PORTS.beaulieu.name }, { ox, X1: xS, gap: [...S.gap], name: BAY_PORTS.stjean.name }];
  shiftLayout(S, ox);
  const P = port === 'stjean' ? S : B;

  const sea = { x0: ox - 700, x1: xB + 700, y1: 1150 };
  const peninsula = { x0: sea.x0, y0: 200, x1: ox - 30, y1: 640 };                       // Cap Ferrat, à l'ouest de Saint-Jean
  const cape = { x0: xB + 300, y0: 195, x1: xB + 420, y1: 430 };                          // cap d'Èze (Cap Estel), à l'est de Beaulieu
  const islet = { x0: ox - 112, y0: 676, x1: ox - 54, y1: 718 };                         // phare, au large de la pointe du cap
  const rock = { x0: -64, y0: 540, x1: -52, y1: 550 };                                    // roche balisée, au milieu de la baie
  const obstacles = [...B.obstacles, ...S.obstacles];
  const ob = (x0, y0, x1, y1, kind) => obstacles.push({ x0, y0, x1, y1, kind });
  ob(sea.x0, -30, peninsula.x1, peninsula.y1, 'côte');                                    // terre à l'ouest : presqu'île
  ob(xB + 80, -30, sea.x1, 200, 'côte'); ob(cape.x0, cape.y0, cape.x1, cape.y1, 'côte');   // côte est et cap
  ob(islet.x0, islet.y0, islet.x1, islet.y1, 'côte'); ob(rock.x0, rock.y0, rock.x1, rock.y1, 'roche');
  ob(sea.x0 - 60, 150, sea.x0, sea.y1 + 60, 'limite'); ob(sea.x1, 150, sea.x1 + 60, sea.y1 + 60, 'limite'); ob(sea.x0 - 60, sea.y1, sea.x1 + 60, sea.y1 + 60, 'limite');
  const buoys = [...B.buoys, ...S.buoys, { x: (rock.x0 + rock.x1) / 2, y: rock.y1 + 40, type: 'cardinaleS', r: 0.8, m: 500 }];

  return {
    world: { ...WORLD, ...P.world }, sea, cape, islet, rock, peninsula, obstacles,
    spines: [...B.spines, ...S.spines], fingers: [...B.fingers, ...S.fingers], moored: [...B.moored, ...S.moored], buoys,
    visitor: P.visitor, visitors: [B.visitor, S.visitor], berths: P.berths, fairways: P.fairways, quayTarget: P.quayTarget, gap: P.gap, spawn: P.spawn,
    qSpawn: { x: 78 + (P === S ? ox : 0), y: 122, h: Math.PI }, anchorage: anchorageOf({ cape }),
    passX0: peninsula.x1 + 60, passX1: sea.x1 - 100,   // couloirs des bateaux qui passent au large (trafic)
    ports, span: { x0: ox, x1: xB }, bay: { port, ...BAY_PORTS[port], ox },
  };
}
