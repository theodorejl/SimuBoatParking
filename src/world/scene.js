// Décor de la marina (style chaleureux, saturé, « jouet » à la Bruno Simon) :
// pontons en bois, village méditerranéen, herbe et palmiers qui bougent au vent, manches à air et drapeaux
// pilotés par le vent LOCAL (rafales), lignes de vent dans l'air, mouettes, bouées et amarres.
import * as THREE from 'three';
import { batchOx, Batch, mat4, matDir } from '../render/batch.js';
import { createBoatModel } from '../render/boatModel.js';
import { windAt } from '../physics/wind.js';

const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

const GUST_GLSL = `uniform vec2 uWindT; uniform float uAdv, uGustAmp;
float gust(vec2 p){ float a = dot(p,uWindT) - uAdv; float b = -p.x*uWindT.y + p.y*uWindT.x;
  return sin(a*0.042 + 1.3*sin(b*0.029+0.7)) * sin(b*0.051 + 0.9*sin(a*0.023+1.9)); }`;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function textures() {
  const planks = canvasTex(256, 256, (c, w) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = `hsl(${28 + R(-4, 4)},${24 + R(-5, 6)}%,${52 + R(-7, 7)}%)`; c.fillRect(0, i * 32, w, 32);
      for (let k = 0; k < 26; k++) { c.fillStyle = `rgba(70,45,25,${R(0.05, 0.16)})`; c.fillRect(R(0, w), i * 32 + R(3, 29), R(20, 90), 1); }
      c.fillStyle = 'rgba(40,28,18,.75)'; c.fillRect(0, i * 32, w, 2);
      c.fillStyle = 'rgba(30,30,30,.5)'; for (let k = 0; k < 4; k++) { c.fillRect((k * 64 + i * 23) % w, i * 32 + 6, 2, 2); c.fillRect((k * 64 + i * 23) % w, i * 32 + 24, 2, 2); }
    }
  });
  const pave = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#8f8778'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 6; k++) {
      const x = k * 96 + (r % 2) * 48, y = r * 64;
      c.fillStyle = `hsl(${36 + R(-6, 6)},${22 + R(-6, 8)}%,${74 + R(-7, 6)}%)`; c.fillRect(x + 2, y + 2, 92, 60);
      for (let q = 0; q < 30; q++) { c.fillStyle = `rgba(110,95,75,${R(0.03, 0.1)})`; c.fillRect(x + R(4, 90), y + R(4, 58), R(2, 8), R(1, 4)); }
    }
  });
  const grass = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#5f8f3a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { c.fillStyle = `hsla(${80 + R(0, 30)},${45 + R(0, 15)}%,${30 + R(0, 22)}%,.45)`; c.fillRect(R(0, w), R(0, h), 2, 3); } });
  const asphalt = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#545659'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { const v = R(60, 110); c.fillStyle = `rgba(${v},${v},${v + 4},.4)`; c.fillRect(R(0, w), R(0, h), 1.5, 1.5); } });
  const leaf = canvasTex(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 18; i++) { const a = R(0, 6.28), r = R(0, 40), x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = R(10, 20);
      c.save(); c.translate(x, y); c.rotate(R(0, 6.28)); const v = Math.floor(R(150, 255)); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(0, 0, s, s * 0.55, 0, 0, 6.28); c.fill(); c.restore(); }
  });
  return { planks, pave, grass, asphalt, leaf };
}

function topPlane(batch, x0, z0, x1, z1, y, us, vs, swap = false) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const P = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); uv.setXY(i, (swap ? z : x) * us, (swap ? x : z) * vs); }
  batch.add(g, 0xffffff);
}
function colorByFace(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i += 3) {
    const cx = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, cy = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3;
    c.set(fn(cx, cy)); for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

// panneau lumineux du nom d'un port (carte de la baie), posé au-dessus de la capitainerie
function nameSprite(txt) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = 'rgba(14,34,52,.82)'; x.beginPath(); x.roundRect(4, 4, 760, 104, 36); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 54px "Avenir Next", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 384, 58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false })); s.scale.set(48, 7, 1); return s;
}

function textSprite(txt, hi) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = hi ? '#e8573a' : 'rgba(255,250,240,.92)'; x.beginPath(); x.roundRect(6, 8, 116, 48, 24); x.fill();
  x.fillStyle = hi ? '#fff' : '#1d3557'; x.font = 'bold 30px "Avenir Next", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(1.6, 0.8, 1); return s;
}

// matériau standard + balancement au vent (attribut aSway = 0 au pied, 1 en bout)
function swayMaterial(params, U) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = U.uT; sh.uniforms.uWindVec = U.uWindVec;
    sh.vertexShader = 'attribute float aSway;\nuniform float uT; uniform vec3 uWindVec;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = uT*1.8 + position.x*0.13 + position.z*0.11;
      vec2 sw = uWindVec.xy*uWindVec.z*(0.65 + 0.35*sin(ph)) + vec2(sin(ph*1.7), cos(ph*1.3))*0.04*(0.3 + uWindVec.z);
      transformed.xz += sw*aSway; transformed.y -= length(sw)*aSway*0.25;`);
  };
  return m;
}

export function buildWorld(scene, L, opts) {
  const { tod, sunDir, quality, target } = opts;
  const root = new THREE.Group(); scene.add(root);
  const T = textures();
  const U = { uT: { value: 0 }, uWindVec: { value: new THREE.Vector3(1, 0, 0) }, uWindT: { value: new THREE.Vector2(1, 0) }, uAdv: { value: 0 }, uGustAmp: { value: 0.3 }, uKn: { value: 10 },
    uAmb: { value: new THREE.Color() }, uSunK: { value: new THREE.Color() }, uSunDir: { value: sunDir.clone() }, uFog: { value: new THREE.Color(tod.hor) }, uFogNear: { value: 220 }, uFogFar: { value: 1700 } };
  U.uAmb.value.set(tod.sky).multiplyScalar(tod.hemiI * 0.55); U.uSunK.value.set(tod.sun).multiplyScalar(tod.sunI * 0.42);
  const X1 = L.span ? L.span.x1 : L.world.x1;   // bord est du décor (baie : le port le plus à l'est)
  const PORTS = L.ports || [{ ox: 0, X1, gap: L.gap }];   // un port, ou deux (carte de la baie)
  const SP0 = (L.span ? L.span.x0 : 0) - 80, SP1 = (L.span ? L.span.x1 : X1) + 80;   // limites du décor de port
  const anyPort = () => PORTS[Math.floor(Math.random() * PORTS.length)];

  const matV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const shinyV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.35 });
  const glassV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.4 });
  const flatV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffcf7a, emissiveIntensity: 0.4 + tod.lamps * 1.6 });
  const texM = (map, rough = 0.9) => new THREE.MeshStandardMaterial({ map, roughness: rough, vertexColors: true });
  const S = new Batch(), SH = new Batch(), GL = new Batch(), FL = new Batch(), LP = new Batch();
  const WOOD = new Batch({ uv: true }), PAVE = new Batch({ uv: true }), GRASS = new Batch({ uv: true }), ASPH = new Batch({ uv: true });
  const FROND = new Batch({ extra: ['aSway'] });
  const box = (b, x0, y0, z0, x1, y1, z1, c) => b.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, mat4((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const night = !!tod.night;
  // la nuit, les vitrages deviennent des fenêtres éclairées (au hasard : ~60 % allumées, teintes chaudes)
  if (night) { const add0 = GL.add.bind(GL); GL.add = (geo, color, m) => add0(geo, Math.random() < 0.6 ? pick([0xffcf86, 0xffbf6a, 0xffe3b0, 0xf5d79e]) : 0x0b1118, m); }
  // feux à éclats : { mat, on, off, per (s), pat: [[début, durée], …], ph }
  const flashers = [];
  const flash = (mat, on, per, pat, ph = 0, off = 0.12) => { flashers.push({ mat, on, off, per, pat, ph }); return mat; };

  // ---------- pontons ----------
  const pontoon = (r, top) => {
    box(S, r.x0, -0.3, r.y0, r.x1, top - 0.03, r.y1, 0xbdb6a8);
    box(S, r.x0 - 0.05, 0.1, r.y0 - 0.05, r.x1 + 0.05, 0.24, r.y1 + 0.05, 0x2d2f33);
    const along = (r.y1 - r.y0) > (r.x1 - r.x0);
    topPlane(WOOD, r.x0, r.y0, r.x1, r.y1, top, along ? 0.42 : 0.6, along ? 0.6 : 0.42, !along);
  };
  L.spines.forEach(s => pontoon(s, 0.45)); L.fingers.forEach(f => pontoon(f, 0.42)); (L.visitors || [L.visitor]).forEach(v => pontoon(v, 0.45));
  L.fingers.forEach(f => { const tipx = f.side === 'W' ? f.x1 - 0.3 : f.x0 + 0.3, zc = (f.y0 + f.y1) / 2; box(SH, tipx - 0.12, 0.42, zc - 0.03, tipx + 0.12, 0.5, zc + 0.03, 0xdadde0); });
  L.spines.forEach(s => { // bornes eau/électricité
    for (let y = s.y0 + 6; y < s.y1 - 2; y += 10) { const x = (s.x0 + s.x1) / 2; box(SH, x - 0.18, 0.45, y - 0.18, x + 0.18, 1.35, y + 0.18, 0xf3f3f0); box(SH, x - 0.2, 1.35, y - 0.2, x + 0.2, 1.42, y + 0.2, 0x1d6fa5); LP.add(new THREE.BoxGeometry(0.3, 0.08, 0.3), 0xffffff, mat4(x, 1.47, y)); }
  });

  // décor d'un port : tout ce qui est relatif à une marina (quais, village, digue, tours d'entrée) ; ox = décalage de ce port dans la baie
  const hillG = new THREE.IcosahedronGeometry(1, 3), rockG = new THREE.DodecahedronGeometry(1, 0);
  const land = (x0, z0, x1, z1) => box(S, x0, -2.5, z0, x1, 0.98, z1, 0xc8b693);
  const portDecor = (X1, gap, ox) => {
    // ---------- quais, promenade, village ----------
    land(-80, -160, X1 + 80, 8); land(-80, 8, 1.5, 230); land(X1, 8, X1 + 80, 230);
    box(S, -80, 0.85, 7.4, X1 + 80, 1.08, 8.15, 0xe9e0cf); box(S, 0.85, 0.85, 8, 1.6, 1.08, 150, 0xe9e0cf); box(S, X1 - 0.1, 0.85, 8, X1 + 0.6, 1.08, 150, 0xe9e0cf);
    for (let x = 4; x < X1; x += 9) { SH.add(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10), 0x26282b, mat4(x, 1.3, 6.9)); SH.add(new THREE.SphereGeometry(0.2, 10, 6), 0x26282b, mat4(x, 1.55, 6.9)); }
    const cx = X1 / 2;
    topPlane(PAVE, -80, -8, X1 + 80, 7.4, 1.0, 1 / 8, 1 / 8);
    topPlane(PAVE, -80, 8, 0.85, 230, 1.0, 1 / 8, 1 / 8); topPlane(PAVE, X1 + 0.6, 8, X1 + 80, 230, 1.0, 1 / 8, 1 / 8);
    topPlane(GRASS, -80, -16, X1 + 80, -8, 1.0, 1 / 6, 1 / 6);
    topPlane(ASPH, -80, -24, X1 + 80, -16, 1.0, 1 / 6, 1 / 6);
    topPlane(PAVE, -80, -27, X1 + 80, -24, 1.02, 1 / 8, 1 / 8);
    topPlane(PAVE, -80, -160, X1 + 80, -27, 1.0, 1 / 8, 1 / 8);
    for (let x = -80; x < X1 + 80; x += 6) box(S, x, 1.0, -20.1, x + 3, 1.02, -19.9, 0xf2efe6);
    // capitainerie (bâtiment + tour vigie)
    box(S, cx - 12, 1, -16, cx + 12, 8.5, -8, 0xf4ead8); box(S, cx - 12.6, 8.5, -16.6, cx + 12.6, 9.2, -7.4, 0xe8573a);
    box(S, cx + 4, 8.5, -15, cx + 10, 15, -9, 0xf4ead8); box(S, cx + 3.4, 15, -15.6, cx + 10.6, 15.6, -8.4, 0xe8573a);
    for (let i = 0; i < 7; i++) box(GL, cx - 10.5 + i * 3.1, 3, -7.98, cx - 8.4 + i * 3.1, 6.8, -7.92, 0x24384a);
    box(GL, cx + 4.4, 11, -8.99, cx + 9.6, 14, -8.9, 0x24384a);
    // terrasses de café
    const umb = [0xe8573a, 0xf2c14e, 0x2a9d8f, 0xf4f1ea, 0x3a86c8];
    for (let i = 0; i < 9; i++) {
      const x = cx - 30 + i * 6.5 + (i > 3 ? 26 : 0), z = -3.5, c = pick(umb);
      S.add(new THREE.ConeGeometry(1.5, 0.6, 8), c, mat4(x, 3.4, z)); SH.add(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), 0xdddddd, mat4(x, 2.2, z));
      S.add(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 12), 0xf6f3ea, mat4(x, 1.75, z)); SH.add(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6), 0x333333, mat4(x, 1.38, z));
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; box(S, x + Math.cos(a) * 0.8 - 0.2, 1.0, z + Math.sin(a) * 0.8 - 0.2, x + Math.cos(a) * 0.8 + 0.2, 1.48, z + Math.sin(a) * 0.8 + 0.2, pick([0x2f5d8a, 0xd1495b, 0x3d6b5a])); }
    }
    // lampadaires + palmiers
    const palms = [];
    for (let x = -40; x < X1 + 40; x += 8) {
      if (Math.round(x / 8) % 2 === 0) {
        SH.add(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 8), 0x2f3e36, mat4(x, 3.1, 4.5)); SH.add(new THREE.CylinderGeometry(0.22, 0.12, 0.3, 8), 0x2f3e36, mat4(x, 5.3, 4.5));
        LP.add(new THREE.SphereGeometry(0.2, 10, 8), 0xffffff, mat4(x, 5.05, 4.5));
      } else if (Math.abs(x - cx) > 14) palms.push([x + R(-1, 1), 1.5 + R(-0.5, 0.5)]);
    }
    for (let x = -40; x < X1 + 40; x += R(9, 15)) if (Math.abs(x - cx) > 14) palms.push([x, -12 + R(-1.5, 1.5)]);
    palms.forEach(([px, pz]) => {
      const hgt = R(6, 9), lean = R(-0.25, 0.25), lz = R(-0.25, 0.25); let prev = new THREE.Vector3(px, 1, pz);
      for (let k = 1; k <= 8; k++) { const t = k / 8, p = new THREE.Vector3(px + lean * hgt * t * t, 1 + hgt * t, pz + lz * hgt * t * t); S.add(new THREE.CylinderGeometry(1, 1, 1, 7), k % 2 ? 0x8a6a4a : 0x77593c, matDir(prev, p, 0.2 - 0.06 * t)); prev = p; }
      const top = prev;
      for (let f = 0; f < 11; f++) {
        const phi = f / 11 * 6.28 + R(-0.2, 0.2), seg = 10, len = R(2.8, 3.6), pos = [], idx = [], sw = [];
        let p = top.clone(), e = R(0.45, 0.8);
        for (let i = 0; i <= seg; i++) {
          const s = i / seg, w = 0.6 * Math.pow(Math.sin(Math.PI * Math.min(0.98, s * 0.9 + 0.05)), 0.7), sx = -Math.sin(phi), sz = Math.cos(phi);
          pos.push(p.x + sx * w, p.y - w * 0.15, p.z + sz * w, p.x - sx * w, p.y - w * 0.15, p.z - sz * w); sw.push(s, s);
          p = p.clone().add(new THREE.Vector3(Math.cos(e) * Math.cos(phi), Math.sin(e), Math.cos(e) * Math.sin(phi)).multiplyScalar(len / seg)); e -= 0.17;
          if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1)); g.setIndex(idx); g.computeVertexNormals();
        FROND.add(g, pick([0x4f8a3a, 0x5e9a44, 0x6aa64c, 0x447c33]));
      }
      for (let k = 0; k < 3; k++) S.add(new THREE.SphereGeometry(0.16, 8, 6), 0x6b4a2a, mat4(top.x + R(-0.25, 0.25), top.y - 0.25, top.z + R(-0.25, 0.25)));
    });
    // maisons (façades colorées, volets, auvents, toits en tuiles)
    const FAC = [0xf2d8b4, 0xe8b07a, 0xd98d6a, 0xf0c9c0, 0xc9dbe0, 0xf4e6c8, 0xe0a458, 0xf6efe2, 0xb9d4c2], SHUT = [0x3d6b5a, 0x2f5d8a, 0x8a5a3a, 0x5f8f9a, 0x3e7e6e], AWN = [0xd1495b, 0x2a9d8f, 0xe9c46a, 0x3a86c8, 0xe8573a];
    const house = (x0, w, zf, d, floors, front) => {
      const h = floors * 3.1, c = pick(FAC), x1 = x0 + w, zb = zf - d;
      box(S, x0, 1, zb, x1, 1 + h, zf, c);
      if (Math.random() < 0.7) { const rg = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); rg.rotateY(Math.PI / 4); S.add(rg, 0xc4643f, mat4((x0 + x1) / 2, 1 + h + 1.1, (zf + zb) / 2, 0, 0, 0, w * 1.08, 2.2, d * 1.08)); }
      else { box(S, x0 - 0.1, 1 + h, zb - 0.1, x1 + 0.1, 1 + h + 0.6, zf + 0.1, c); if (front) S.add(new THREE.ConeGeometry(1.3, 0.5, 8), pick(AWN), mat4(x0 + w / 2, 1 + h + 2.4, zf - d / 2)); }
      if (!front) return;
      const nw = Math.max(1, Math.floor(w / 2.6)), sp = w / nw;
      for (let f = 0; f < floors; f++) for (let k = 0; k < nw; k++) {
        const wx = x0 + sp * (k + 0.5), wy = 1 + f * 3.1 + 1.7, sc = pick(SHUT);
        if (f === 0) { box(GL, wx - sp * 0.38, 1.1, zf - 0.02, wx + sp * 0.38, 3.1, zf + 0.03, 0x2a3c4c); continue; }
        box(GL, wx - 0.45, wy - 0.7, zf - 0.02, wx + 0.45, wy + 0.7, zf + 0.03, 0x22313f);
        box(S, wx - 0.98, wy - 0.72, zf, wx - 0.5, wy + 0.72, zf + 0.06, sc); box(S, wx + 0.5, wy - 0.72, zf, wx + 0.98, wy + 0.72, zf + 0.06, sc);
        if (f === 1 && Math.random() < 0.35) { box(S, wx - 1.1, wy - 0.85, zf, wx + 1.1, wy - 0.75, zf + 0.8, 0xe8e2d4); box(SH, wx - 1.1, wy - 0.75, zf + 0.75, wx + 1.1, wy - 0.05, zf + 0.8, 0x2c2c2c); }
      }
      const ac = pick(AWN); for (let k = 0; k < 5; k++) box(S, x0 + 0.2 + k * (w - 0.4) / 5, 3.5, zf, x0 + 0.2 + (k + 1) * (w - 0.4) / 5, 3.62, zf + 1.4, k % 2 ? 0xf7f3ea : ac);
    };
    for (let x = -70; x < X1 + 70;) { const w = R(7, 12); house(x, w, -27, R(9, 12), Math.floor(R(2, 5)), true); x += w + R(0, 0.6); }
    for (let x = -70; x < X1 + 70;) { const w = R(8, 14); house(x, w, -41, R(10, 14), Math.floor(R(3, 6)), false); x += w + R(0, 2); }
    // collines, montagnes, villas, cyprès
    for (let i = 0; i < 12; i++) {
      const hx = -150 + i * (X1 + 300) / 11 + R(-20, 20), hz = -110 - R(0, 90), r = R(70, 130);
      FL.add(hillG, (x, y) => new THREE.Color().setHSL(0.2 + R(-0.03, 0.04), 0.35 + R(0, 0.15), 0.32 + Math.max(0, y) * 0.002 + R(0, 0.08)), mat4(hx, -r * 0.55, hz, 0, R(0, 6), 0, r, r * 0.7, r));
    }
    for (let i = 0; i < 8; i++) {
      const mx = -420 + i * 200 + R(-40, 40), mz = -640 - R(0, 160), r = R(170, 260), ph = R(0, 9);
      const mg = new THREE.IcosahedronGeometry(1, 3), P = mg.attributes.position;
      for (let k = 0; k < P.count; k++) { let x = P.getX(k), y = P.getY(k), z = P.getZ(k); const n = 1 + 0.16 * Math.sin(x * 5.1 + ph) * Math.cos(z * 4.3 - ph) + 0.08 * Math.sin((x + z) * 11 + ph * 2); y = y > 0 ? Math.pow(y, 1.6) * 1.15 : y; P.setXYZ(k, x * n, y * n, z * n); }
      FL.add(mg, (x, y) => new THREE.Color().setHSL(0.56 - Math.min(1, y / (r * 0.9)) * 0.03, 0.16, 0.5 + Math.min(1, Math.max(0, y) / (r * 0.9)) * 0.22), mat4(mx, -r * 0.05, mz, 0, R(0, 6), 0, r * 1.5, r * 0.95, r));
    }
    for (let i = 0; i < 26; i++) { const x = R(-60, X1 + 60), z = R(-75, -60); box(S, x - 4, 1, z - 4, x + 4, 7, z + 3, 0xf8f4ea); const rg = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4); rg.rotateY(Math.PI / 4); S.add(rg, 0xc4643f, mat4(x, 8.1, z - 0.5, 0, 0, 0, 8.6, 2.2, 7.6)); }
    for (let i = 0; i < 70; i++) { const x = R(-70, X1 + 70), z = R(-58, -48) - (i % 3) * R(10, 25), s = R(0.8, 1.3); S.add(new THREE.ConeGeometry(1.1 * s, 8 * s, 8), pick([0x2f4f2a, 0x36572e, 0x2a4626]), mat4(x, 1 + 4 * s, z)); }
    // digue : enrochements, promenade, feux d'entrée (IALA A : rouge à bâbord en entrant)
    const rocks = (xa, xb) => { for (let x = xa; x < xb; x += 2.6) for (let k = 0; k < 4; k++) S.add(rockG, new THREE.Color().setHSL(0.09, 0.08 + R(0, 0.06), 0.5 + R(-0.06, 0.1)), mat4(x + R(-1, 1), R(-0.6, 1.4) + (k === 1 || k === 2 ? 1 : 0), 151.5 + k * 4.5 + R(-1, 1), R(0, 3), R(0, 3), R(0, 3), R(1.8, 3.2))); };
    rocks(-40, gap[0]); rocks(gap[1], X1 + 70);
    box(S, -40, 2.4, 157, gap[0] - 1, 2.9, 161, 0xd9cfbd); box(S, gap[1] + 1, 2.4, 157, X1 + 70, 2.9, 161, 0xd9cfbd);
    const tower = (x, band, lamp) => {
      S.add(new THREE.CylinderGeometry(1.2, 1.7, 11, 16), 0xf6f2e9, mat4(x, 8.4, 159)); S.add(new THREE.CylinderGeometry(1.32, 1.42, 3, 16), band, mat4(x, 11.5, 159));
      SH.add(new THREE.CylinderGeometry(1.5, 1.5, 0.15, 16), 0x2a2a2a, mat4(x, 14.1, 159));
      const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 12), flash(new THREE.MeshStandardMaterial({ color: lamp, emissive: lamp, emissiveIntensity: 1 }), 1.2 + tod.lamps * 1.5, 4, [[0, 0.9]], x > gap[1] ? 2 : 0)); lm.position.set(x + ox, 14.9, 159); root.add(lm);   // Fl R / Fl G 4 s
      S.add(new THREE.ConeGeometry(0.9, 0.8, 12), band, mat4(x, 15.9, 159));
    };
    tower(gap[0] - 4, 0xd1343a, 0xff4040); tower(gap[1] + 4, 0x2a9d4f, 0x40ff80);
  };
  for (const P of PORTS) { batchOx.v = P.ox; portDecor(P.X1, P.gap, P.ox); }
  batchOx.v = 0;
  for (const P of PORTS) if (P.name) { const s = nameSprite(P.name); s.position.set(P.ox + P.X1 / 2, 34, -12); s.layers.set(1); root.add(s); }

  // ---------- au large : côtes rocheuses, collines, pins, villas, cap, îlot au phare, roche ----------
  // (les contours suivent les rectangles d'obstacles de layout.js : ce qu'on voit est ce qu'on touche)
  if (L.sea) {
    const SEA = L.sea, cp = L.cape, il = L.islet, rk = L.rock, FAR = 1600;   // au-delà de FAR : brouillard complet
    const rockCol = () => new THREE.Color().setHSL(0.08 + R(0, 0.03), 0.07 + R(0, 0.07), 0.42 + R(-0.06, 0.12));
    // enrochement naturel le long d'un bord ; (ix, iz) = un point côté terre : les blocs débordent d'au plus ~1,5 m dans l'eau
    const rockLine = (x0, z0, x1, z1, ix, iz, step = 3.2) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / step));
      let nx = -(z1 - z0) / len, nz = (x1 - x0) / len; if (nx * (ix - x0) + nz * (iz - z0) < 0) { nx = -nx; nz = -nz; }
      for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        for (const [off, sc] of [[0.4, 1], [2.6, 1.2]]) S.add(rockG, rockCol(), mat4(x + nx * off + R(-0.8, 0.8), R(-0.8, 0.9), z + nz * off + R(-0.8, 0.8), R(0, 3), R(0, 3), R(0, 3), R(1.3, 2.2) * sc, R(0.9, 2.0) * sc, R(1.3, 2.2) * sc)); }
    };
    // terre : côtes ouest et est (prolongent la terre du port jusque dans le brouillard), arrière-pays, cap
    land(-FAR, -1000, SP0, 200); land(SP1, -1000, X1 + FAR, 200); land(SP0, -1000, SP1, -160); land(cp.x0, cp.y0, cp.x1, cp.y1);
    topPlane(GRASS, -FAR, -160, SP0, 197, 1.0, 1 / 6, 1 / 6); topPlane(GRASS, SP1, -160, X1 + FAR, 197, 1.0, 1 / 6, 1 / 6);
    topPlane(GRASS, cp.x0 + 3, cp.y0, cp.x1 - 3, cp.y1 - 3, 1.0, 1 / 6, 1 / 6);
    // falaise du mouillage : paroi de roche stratifiée sur toute la face ouest du cap (hauteurs et retraits variables)
    if (L.anchorage) { const cl = L.anchorage.cliff;
      for (let y = cl.y0; y < cl.y1; y += 9) { const h = cl.h * (0.55 + 0.45 * Math.abs(Math.sin(y * 0.071) * Math.cos(y * 0.023 + 1))) + R(0, 4), dx = R(-1.2, 1.2);
        box(S, cl.x - 0.6 + dx, -3, y, cl.x + 16 + dx, h * 0.55, y + 9.2, 0x8c7f6d); box(S, cl.x + 1.5 + dx, h * 0.5, y, cl.x + 18, h, y + 9.2, 0x9c8e79); box(S, cl.x + 4, h * 0.95, y, cl.x + 22, h + 2.5, y + 9.2, 0x6f7a52); } }
    if (L.peninsula) { const pn = L.peninsula;   // cap à l'ouest du port (Cap Ferrat) : terre jusqu'à la pointe, pins, bord enroché
      land(-FAR, pn.y0, pn.x1, pn.y1); topPlane(GRASS, -FAR, pn.y0, pn.x1 - 3, pn.y1 - 3, 1.0, 1 / 6, 1 / 6);
      const pc = [pn.x0 + 150, (pn.y0 + pn.y1) / 2]; rockLine(pn.x1, pn.y0, pn.x1, pn.y1, ...pc); rockLine(pn.x1, pn.y1, pn.x0 + 60, pn.y1, ...pc);
      for (let i = 0; i < 90; i++) { const s = R(0.8, 1.4); S.add(new THREE.CylinderGeometry(0.15 * s, 0.25 * s, 2 * s, 6), 0x5a4030, mat4(R(pn.x0 + 80, pn.x1 - 12), 1 + s, R(pn.y0 + 12, pn.y1 - 14))); }
      for (let i = 0; i < 16; i++) { const x = R(pn.x0 + 120, pn.x1 - 40), z = R(pn.y0 + 30, pn.y1 - 60); box(S, x - 5, 1, z - 4, x + 5, 7, z + 4, pick([0xf8f4ea, 0xf3e3c7, 0xf6eee0]));
        const rg = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4); rg.rotateY(Math.PI / 4); S.add(rg, 0xc4643f, mat4(x, 8, z, 0, 0, 0, 10.6, 2, 8.6)); }
      rockLine(SP0, 168, SP0, 230, ...pc); }
    else { rockLine(SEA.x0 - 300, 200, SP0, 200, 0, 0); rockLine(SP0, 200, SP0, 230, -200, 0); }
    rockLine(SP0, 230, SP0 + 81.5, 230, 0, 0); rockLine(SP0 + 81.5, 168, SP0 + 81.5, 230, -50, 200);
    if (PORTS.length > 1) { const lo = PORTS.reduce((a, b) => (a.ox < b.ox ? a : b)), hi = PORTS.reduce((a, b) => (a.ox > b.ox ? a : b));   // presqu'île entre les deux ports
      rockLine(lo.ox + lo.X1, 168, lo.ox + lo.X1, 230, lo.ox + lo.X1 + 60, 200); rockLine(hi.ox + 1.5, 168, hi.ox + 1.5, 230, hi.ox - 60, 200); }
    rockLine(X1, 168, X1, 230, X1 + 50, 200); rockLine(X1, 230, SP1, 230, X1, 0); rockLine(SP1, 230, SP1, 200, X1 + 200, 0);
    rockLine(SP1, 200, cp.x0, 200, X1, 0); rockLine(cp.x1, 200, SEA.x1 + 300, 200, X1, 0);
    const cc = [(cp.x0 + cp.x1) / 2, (cp.y0 + cp.y1) / 2];
    rockLine(cp.x0, 200, cp.x0, cp.y1, ...cc); rockLine(cp.x0, cp.y1, cp.x1, cp.y1, ...cc); rockLine(cp.x1, cp.y1, cp.x1, 200, ...cc);
    // collines (en arrière de la côte), pins, villas
    const side = (r = 0) => (Math.random() < 0.5 ? R(SEA.x0 - 200 + r, SP0 - 10 - r) : R(SP1 + 10 + r, SEA.x1 + 200 - r));
    for (let i = 0; i < 18; i++) { const r = R(50, 95), hx = side(r), hz = R(-140, 60 - 0.76 * r);
      FL.add(hillG, (x, y) => new THREE.Color().setHSL(0.2 + R(-0.03, 0.04), 0.35 + R(0, 0.15), 0.32 + Math.max(0, y) * 0.002 + R(0, 0.08)), mat4(hx, -r * 0.55, hz, 0, R(0, 6), 0, r, r * 0.85, r)); }
    const pine = (x, z, s) => { S.add(new THREE.CylinderGeometry(0.15 * s, 0.25 * s, 2 * s, 6), 0x5a4030, mat4(x, 1 + s, z)); S.add(new THREE.ConeGeometry(1.6 * s, 4.5 * s, 8), pick([0x2f4f2a, 0x36572e, 0x2a4626, 0x3b5e33]), mat4(x, 1 + 4 * s, z)); };
    for (let i = 0; i < 190; i++) pine(side(), R(70, 188), R(0.8, 1.4));
    for (let i = 0; i < 30; i++) pine(R(cp.x0 + 10, cp.x1 - 10), R(cp.y0 + 10, cp.y1 - 15), R(0.8, 1.3));
    for (let i = 0; i < 22; i++) { const x = side(10), z = R(95, 165); box(S, x - 4, 1, z - 3.5, x + 4, 6.5, z + 3.5, pick([0xf8f4ea, 0xf3e3c7, 0xf6eee0]));
      const rg = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4); rg.rotateY(Math.PI / 4); S.add(rg, 0xc4643f, mat4(x, 7.4, z, 0, 0, 0, 8.6, 1.8, 7.6));
      for (let k = 0; k < 3; k++) box(GL, x - 3 + k * 2.4, 2.5, z + 3.48, x - 1.8 + k * 2.4, 5, z + 3.54, 0x24384a); }
    // îlot rocheux et son phare (tour blanche, haut rouge, feu allumé)
    const ic = [(il.x0 + il.x1) / 2, (il.y0 + il.y1) / 2];
    box(S, il.x0 + 2, -2.5, il.y0 + 2, il.x1 - 2, 2.0, il.y1 - 2, 0xa89a82);
    rockLine(il.x0, il.y0, il.x1, il.y0, ...ic, 2.6); rockLine(il.x1, il.y0, il.x1, il.y1, ...ic, 2.6); rockLine(il.x1, il.y1, il.x0, il.y1, ...ic, 2.6); rockLine(il.x0, il.y1, il.x0, il.y0, ...ic, 2.6);
    for (let i = 0; i < 40; i++) S.add(rockG, rockCol(), mat4(R(il.x0 + 5, il.x1 - 5), R(1, 3), R(il.y0 + 5, il.y1 - 5), R(0, 3), R(0, 3), R(0, 3), R(1.5, 3.5)));
    const [lx, lz] = ic;
    box(S, lx - 4, 2, lz - 4, lx + 4, 3, lz + 4, 0xe9e0cf);
    S.add(new THREE.CylinderGeometry(1.5, 2.1, 17, 18), 0xf6f2e9, mat4(lx, 11.5, lz)); S.add(new THREE.CylinderGeometry(1.55, 1.6, 2.4, 18), 0xd1343a, mat4(lx, 18.6, lz));
    SH.add(new THREE.CylinderGeometry(2.2, 2.2, 0.2, 18), 0x2a2a2a, mat4(lx, 20, lz));
    { const lm = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 14), flash(new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0xffe08a, emissiveIntensity: 1 }), 1.5 + tod.lamps * 2.2, 10, [[0, 0.6], [1.6, 0.6]], 0, 0.25)); lm.position.set(lx, 21, lz); root.add(lm); }   // Fl(2) W 10 s
    if (night) {   // faisceaux du phare : deux pinceaux tournants, additifs, sans reflet
      const beamG = new THREE.ConeGeometry(9, 260, 20, 1, true); beamG.translate(0, -130, 0); beamG.rotateZ(Math.PI / 2);
      const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(0xfff0c0) } },
        vertexShader: `varying float vV; varying vec3 vN, vP; void main(){ vV = uv.y; vec4 wp = modelMatrix*vec4(position,1.); vP = wp.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*wp; }`,
        // lumineux près du phare, s'éteint vers le bout ; bords adoucis (vu de face plus que par la tranche)
        fragmentShader: `uniform vec3 uCol; varying float vV; varying vec3 vN, vP; void main(){ float e = pow(abs(dot(normalize(vN), normalize(cameraPosition - vP))), 2.0); gl_FragColor = vec4(uCol*0.16*pow(max(vV, 0.0), 3.0)*e, 1.0); }` });
      const beams = new THREE.Group(); beams.position.set(lx, 21, lz);
      for (const a of [0, 0.62]) { const b = new THREE.Mesh(beamG, beamM); b.rotation.y = a; b.layers.set(1); beams.add(b); }
      root.add(beams); flashers.beams = beams;
    }
    S.add(new THREE.ConeGeometry(1.3, 1.2, 14), 0xd1343a, mat4(lx, 22.4, lz));
    // roche à fleur d'eau (balisée par la cardinale sud)
    for (let i = 0; i < 6; i++) S.add(rockG, new THREE.Color().setHSL(0.08, 0.06, 0.3 + R(0, 0.08)), mat4(R(rk.x0 + 2, rk.x1 - 2), R(-0.6, 0.3), R(rk.y0 + 2, rk.y1 - 2), R(0, 3), R(0, 3), R(0, 3), R(1.6, 2.6), R(0.8, 1.4), R(1.6, 2.6)));
  }

  // ---------- maillages statiques fusionnés ----------
  const add = m => { if (m) root.add(m); return m; };
  add(S.build(matV)); add(SH.build(shinyV)); add(GL.build(night ? new THREE.MeshBasicMaterial({ vertexColors: true }) : glassV)); add(FL.build(flatV, { cast: false })); add(LP.build(lampM, { cast: false }));
  add(WOOD.build(texM(T.planks), { cast: false })); add(PAVE.build(texM(T.pave), { cast: false })); add(GRASS.build(texM(T.grass, 1), { cast: false })); add(ASPH.build(texM(T.asphalt), { cast: false }));
  add(FROND.build(swayMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }, U)));

  // ---------- herbe : brins instanciés (un triangle chacun) ----------
  { const blades = quality === 'eco' ? 22000 : 70000;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', tri.attributes.position);
    const iP = new Float32Array(blades * 4), iC = new Float32Array(blades);
    for (let i = 0; i < blades; i++) { let x, z; const pt = anyPort(); do { x = R(-70, pt.X1 + 70); z = R(-15.8, -8.2); } while (Math.abs(x - pt.X1 / 2) < 12.5); x += pt.ox; iP.set([x, z, R(0, 6.28), R(0.25, 0.55)], i * 4); iC[i] = R(0.75, 1.15); }
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(iP, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(iC, 1)); g.instanceCount = blades;
    const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
      vertexShader: `${GUST_GLSL} uniform float uT; uniform vec3 uWindVec, uAmb, uSunK, uSunDir; uniform float uFogNear, uFogFar;
        attribute vec4 iP; attribute float iC; varying vec3 vCol; varying float vFog;
        void main(){ float h = iP.w; float c = cos(iP.z), s = sin(iP.z);
          vec3 lp = vec3(position.x*0.08*c, position.y*h, position.x*0.08*s); vec3 wp = vec3(iP.x, 1.0, iP.y) + lp;
          float gp = smoothstep(0.15,0.85,gust(wp.xz));
          float sw = uWindVec.z*(0.6 + 0.4*sin(uT*2.4 + wp.x*0.35 + wp.z*0.27)) + uWindVec.z*gp*uGustAmp*1.2 + 0.05*sin(uT*1.3+wp.x);
          float k = position.y*position.y; wp.xz += uWindVec.xy*sw*k*h*1.6; wp.y -= sw*sw*k*h*0.5;
          vCol = mix(vec3(0.10,0.22,0.05), vec3(0.45,0.62,0.18), position.y)*iC*(uAmb*1.6 + uSunK*(0.55 + 0.45*uSunDir.y));
          vec4 mv = viewMatrix*vec4(wp,1.); vFog = smoothstep(uFogNear, uFogFar, -mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uFog; varying vec3 vCol; varying float vFog; void main(){ gl_FragColor = vec4(mix(vCol, uFog, vFog),1.); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; root.add(mesh); }

  // ---------- arbres ronds : feuillage en billboards ----------
  { const trees = [];
    for (let i = 0; i < 90; i++) { const pt = anyPort(); trees.push([R(-70, pt.X1 + 70) + pt.ox, i < 45 ? R(-47, -43) : R(-110, -78), R(3.5, 6)]); }
    for (let i = 0; i < 18; i++) { const pt = anyPort(); trees.push([R(-60, -4) + pt.ox, R(20, 140), R(3, 5)]); trees.push([R(pt.X1 + 8, pt.X1 + 60) + pt.ox, R(20, 140), R(3, 5)]); }
    const Q = 22, n = trees.length * Q, iC = new Float32Array(n * 3), iT = new Float32Array(n * 3), iS = new Float32Array(n), iK = new Float32Array(n * 3);
    const TB = new Batch(), PX = new Batch(); let k = 0;
    trees.forEach(([x, z, h]) => {
      TB.add(new THREE.CylinderGeometry(0.18, 0.3, h * 0.6, 7), 0x6b4b33, mat4(x, 1 + h * 0.3, z));
      PX.add(new THREE.IcosahedronGeometry(h * 0.42, 1), 0, mat4(x, 1 + h * 0.75, z));
      const col = new THREE.Color().setHSL(R(0.2, 0.3), R(0.4, 0.6), R(0.28, 0.4));
      for (let q = 0; q < Q; q++, k++) {
        const v = new THREE.Vector3(R(-1, 1), R(-0.7, 1), R(-1, 1)).normalize().multiplyScalar(h * R(0.2, 0.42));
        iC.set([x + v.x, 1 + h * 0.75 + v.y, z + v.z], k * 3); iT.set([x, 1 + h * 0.75, z], k * 3); iS[k] = h * R(0.32, 0.45);
        const cc = col.clone().offsetHSL(R(-0.02, 0.02), 0, R(-0.05, 0.06)); iK.set([cc.r, cc.g, cc.b], k * 3);
      }
    });
    add(TB.build(matV));
    const proxy = PX.build(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); proxy.receiveShadow = false; add(proxy);
    const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
    g.setAttribute('iCenter', new THREE.InstancedBufferAttribute(iC, 3)); g.setAttribute('iTree', new THREE.InstancedBufferAttribute(iT, 3)); g.setAttribute('iSize', new THREE.InstancedBufferAttribute(iS, 1)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(iK, 3)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, uLeaf: { value: T.leaf } },
      vertexShader: `uniform float uT; uniform vec3 uWindVec, uAmb, uSunK, uSunDir; uniform float uFogNear, uFogFar;
        attribute vec3 iCenter, iTree, iCol; attribute float iSize; varying vec2 vUv; varying vec3 vCol; varying float vFog;
        void main(){ vUv = uv; vec3 c = iCenter; float ph = uT*1.9 + iTree.x*0.2 + iTree.z*0.17 + iCenter.y*0.6;
          c.xz += uWindVec.xy*uWindVec.z*0.5*(0.6+0.4*sin(ph))*max(0.0, iCenter.y - iTree.y + 1.5)/3.0;
          vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*iSize; gl_Position = projectionMatrix*mv;
          vec3 n = normalize(iCenter - iTree + vec3(0.,0.35,0.)); float dif = max(dot(n, uSunDir), 0.);
          vCol = iCol*(uAmb*1.5 + uSunK*(0.25 + 0.95*dif)); vFog = smoothstep(uFogNear, uFogFar, -mv.z); }`,
      fragmentShader: `uniform sampler2D uLeaf; uniform vec3 uFog; varying vec2 vUv; varying vec3 vCol; varying float vFog;
        void main(){ vec4 t = texture2D(uLeaf, vUv); if (t.a < 0.5) discard; gl_FragColor = vec4(mix(vCol*(0.7+0.35*t.r), uFog, vFog), 1.); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; root.add(mesh); }

  // ---------- manches à air, drapeaux ----------
  const socks = [], flags = [];
  const sockGeo = colorByFace(new THREE.CylinderGeometry(0.11, 0.24, 1.4, 14, 5, true), (x, y) => (Math.floor((y + 0.7) / 0.28) % 2 ? 0xf6f3ea : 0xe8573a));
  sockGeo.rotateZ(-Math.PI / 2); sockGeo.translate(0.7, 0, 0); sockGeo.computeVertexNormals();
  const sockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.4, metalness: 0.3 });
  const addSock = (x, z, base) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 4.2, 6), poleMat); pole.position.set(x, base + 2.1, z); root.add(pole);
    const g = new THREE.Group(); g.position.set(x, base + 4.15, z); const s = new THREE.Mesh(sockGeo, sockMat); s.castShadow = true; g.add(s); root.add(g); socks.push({ g, s, x, z });
  };
  L.spines.forEach(s => addSock((s.x0 + s.x1) / 2, s.y1 - 0.6, 0.45));
  for (const P of PORTS) { addSock(P.ox + P.X1 / 2 + 7, -12, 15.6); addSock(P.ox + P.gap[0] - 4, 156.5, 2.9); addSock(P.ox + P.gap[1] + 4, 156.5, 2.9); }
  const flagGeo = fn => { const g = colorByFace(new THREE.PlaneGeometry(1.5, 1.0, 15, 6), x => fn(x + 0.75)); g.translate(0.75, 0, 0); g.computeVertexNormals(); return g; };
  const flagMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  flagMat.onBeforeCompile = sh => { sh.uniforms.uT = U.uT; sh.uniforms.uKn = U.uKn;
    sh.vertexShader = 'uniform float uT, uKn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float k = position.x/1.5; float a = 0.25 + min(uKn,25.)/25.;
      transformed.z += sin(position.x*3.2 - uT*(3.5+uKn*0.35) + position.y*0.9)*0.2*k*a;
      transformed.y -= (1.0 - smoothstep(2.0, 12.0, uKn))*k*k*0.9; transformed.x *= 0.85 + 0.15*smoothstep(2.0,12.0,uKn);`); };
  const addFlag = (x, z, h, fn) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 8), poleMat); pole.position.set(x, 1 + h / 2, z); root.add(pole);
    const g = new THREE.Group(); g.position.set(x, 1 + h - 0.55, z); const f = new THREE.Mesh(flagGeo(fn), flagMat); f.castShadow = true; g.add(f); root.add(g); flags.push({ g, x, z });
  };
  for (const P of PORTS) { const c0 = P.ox + P.X1 / 2; addFlag(c0 - 15, -5, 10, x => (x < 0.5 ? 0x1f3f8f : x < 1.0 ? 0xf6f6f6 : 0xd1343a)); addFlag(c0 + 15, -5, 10, x => (x < 0.75 ? 0x1d3557 : 0xf2c14e)); }
  for (const P of PORTS) { addFlag(P.ox + 4, 5, 7, x => (x < 0.5 ? 0xe8573a : x < 1 ? 0xf6f3ea : 0x2a9d8f)); addFlag(P.ox + P.X1 - 4, 5, 7, x => (x < 0.75 ? 0x2a9d8f : 0xf6f3ea)); }

  // ---------- lignes de vent dans l'air ----------
  const WL = 140, wlG = new THREE.InstancedBufferGeometry(), wlBase = new THREE.PlaneGeometry(1, 1, 14, 1);
  wlG.index = wlBase.index; wlG.setAttribute('position', wlBase.attributes.position);
  const iSd = new Float32Array(WL * 4); for (let i = 0; i < WL; i++) iSd.set([Math.random(), Math.random(), Math.random(), i / WL], i * 4);
  wlG.setAttribute('iS', new THREE.InstancedBufferAttribute(iSd, 4)); wlG.instanceCount = WL;
  const wlU = { uT: U.uT, uFocus: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector2(1, 0) }, uSpeed: { value: 5 }, uFrac: { value: 0.5 }, uLight: { value: 1 } };
  const wlMesh = new THREE.Mesh(wlG, new THREE.ShaderMaterial({ uniforms: wlU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform float uT, uSpeed, uFrac; uniform vec3 uFocus; uniform vec2 uDir; attribute vec4 iS; varying float vA;
      void main(){ float B = 70.0; vec3 base = vec3((iS.x*2.-1.)*B, 1.2 + iS.z*9.0, (iS.y*2.-1.)*B);
        vec2 p = base.xz + uDir*uT*uSpeed*(0.85 + 0.3*iS.z); vec2 rel = mod(p - uFocus.xz + B, 2.*B) - B; p = uFocus.xz + rel;
        float len = 4.0 + 7.0*iS.x; float al = position.x*len;
        vec3 wp = vec3(p.x + uDir.x*al, base.y + sin(al*0.45 + uT*2.2 + iS.w*40.)*0.3, p.y + uDir.y*al);
        vec3 toCam = normalize(cameraPosition - wp); vec3 side = normalize(cross(vec3(uDir.x,0.,uDir.y), toCam)); wp += side*position.y*0.045;
        float life = fract(uT*0.11 + iS.w*7.31 + iS.x); vA = sin(life*3.14159)*(1.0 - pow(abs(position.x*2.0),2.0))*step(iS.w, uFrac)*(1.0 - smoothstep(0.75,1.0,length(rel)/B))*0.5*smoothstep(6.0, 18.0, length(cameraPosition - wp));
        gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.); }`,
    fragmentShader: `uniform float uLight; varying float vA; void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(vec3(1.)*uLight, vA); }` }));
  wlMesh.frustumCulled = false; wlMesh.renderOrder = 3; wlMesh.layers.set(1); root.add(wlMesh);

  // ---------- mouettes ----------
  const birds = [];
  { const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.25, 0, 0, 0.05, 0, 0.9, -0.15, 0, 0.9], 3)); wing.setIndex([0, 1, 2, 0, 2, 3]);
    wing.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0.15, 0.15, 0.17, 0.5, 0.52, 0.55], 3)); wing.computeVertexNormals();
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), bm = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.7 });
    for (let i = 0; i < 7; i++) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), bm); b.scale.set(2.4, 0.9, 0.9); g.add(b);
      const wl = new THREE.Mesh(wing, wm), wr = new THREE.Mesh(wing, wm); wr.scale.z = -1; g.add(wl, wr); g.scale.setScalar(1.8); g.traverse(o => o.layers.set(1)); root.add(g);
      birds.push({ g, wl, wr, cx: (L.span ? R(L.span.x0, L.span.x1) : R(0, X1)), cz: R(20, 140), r: R(18, 45), h: R(34, 48), w: R(0.15, 0.3) * (Math.random() < 0.5 ? -1 : 1), ph: R(0, 6) }); } }

  // ---------- bateaux amarrés, amarres, bouées ----------
  const moored = L.moored.map(m => {
    const outer = new THREE.Group(), tilt = new THREE.Group(); outer.add(tilt);
    const [hc, ac] = m.colors || [0xf6f5f0, 0x1d3557];
    tilt.add(createBoatModel(m.boat, { hull: hc, accent: ac, fenders: true, twin: m.boat.loa >= 13.5 })); root.add(outer);
    return { outer, tilt, fb: 0.55 + 0.055 * m.boat.loa };
  });
  const nLines = L.moored.reduce((a, m) => a + (m.anchors ? m.anchors.length : 0), 0), SEG = 6;
  const lineMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshStandardMaterial({ color: 0xe2ad4a, roughness: 0.75 }), Math.max(1, nLines * SEG));
  lineMesh.frustumCulled = false; lineMesh.castShadow = true; root.add(lineMesh);
  const buoyMeshes = (L.buoys || []).map(q => {
    const b = new Batch();
    if (q.type === 'jaune') { b.add(new THREE.SphereGeometry(q.r, 16, 12), 0xf2c14e); b.add(new THREE.TorusGeometry(q.r * 0.35, 0.05, 6, 12), 0x333333, mat4(0, q.r * 0.95, 0, Math.PI / 2)); }
    else if (q.type === 'rouge') { b.add(new THREE.CylinderGeometry(q.r, q.r * 1.1, 1.6, 14), 0xd1343a, mat4(0, 0.5, 0)); b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.4, 10), 0xd1343a, mat4(0, 1.6, 0)); }
    else if (q.type === 'cardinaleS') { // cardinale sud : jaune sur noir, deux cônes pointe en bas
      b.add(new THREE.CylinderGeometry(q.r, q.r * 1.1, 1.0, 14), 0x1d1d1f, mat4(0, 0.2, 0)); b.add(new THREE.CylinderGeometry(q.r * 0.5, q.r * 0.8, 1.7, 14), 0xf2c14e, mat4(0, 1.55, 0));
      b.add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), 0x1d1d1f, mat4(0, 2.9, 0));
      for (const y of [2.75, 3.35]) b.add(new THREE.ConeGeometry(0.32, 0.45, 12), 0x1d1d1f, mat4(0, y, 0, Math.PI)); }
    else { b.add(new THREE.CylinderGeometry(q.r, q.r * 1.1, 1.0, 14), 0x2a9d4f, mat4(0, 0.2, 0)); b.add(new THREE.ConeGeometry(q.r, 1.1, 14), 0x2a9d4f, mat4(0, 1.25, 0)); }
    const m = b.build(matV); root.add(m);
    // feu de la bouée : Fl R / Fl G 2,5 s (chenal), cardinale sud Q(6)+LFl 15 s, jaunes Fl Y 4 s
    const lc = { rouge: [0xff3b30, 2.5, [[0, 0.5]], 1.9], verte: [0x3bff6a, 2.5, [[0, 0.5]], 1.9], jaune: [0xffd23b, 4, [[0, 0.6]], q.r + 0.18],
      cardinaleS: [0xfff6dc, 15, [[0, 0.25], [1, 0.25], [2, 0.25], [3, 0.25], [4, 0.25], [5, 0.25], [6, 2]], 3.75] }[q.type];
    if (lc) { const lt = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), flash(new THREE.MeshStandardMaterial({ color: lc[0], emissive: lc[0], emissiveIntensity: 1 }), 1.5 + tod.lamps * 1.4, lc[1], lc[2], Math.random() * lc[1])); lt.position.y = lc[3]; m.add(lt); }
    return m;
  });
  // étiquettes des places libres + cible, marqueur (contour lumineux sur l'eau + losange flottant) : reconstruits par setTarget
  let marker = null, tgtGroup = null;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x5ff0a8, transparent: true, opacity: 0.85, depthWrite: false });
  const diaMat = new THREE.MeshStandardMaterial({ color: 0x5ff0a8, emissive: 0x2fd07a, emissiveIntensity: 1.2 });
  const outline = (x, z, len, wid) => { const g = new THREE.Group(); for (const [w, d, ox, oz] of [[len, 0.12, 0, -wid / 2], [len, 0.12, 0, wid / 2], [0.12, wid, -len / 2, 0], [0.12, wid, len / 2, 0]]) { const mm = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), ringMat); mm.position.set(ox, 0, oz); mm.userData.th = w > d ? 'z' : 'x'; g.add(mm); } g.position.set(x, 0.06, z); return g; };
  // faisceau vertical, visible de loin : sans brouillard, plus large avec la distance, s'efface de près pour ne pas gêner la manœuvre
  const beamGeo = new THREE.CylinderGeometry(1, 1, 80, 20, 1, true); beamGeo.translate(0, 40, 0);
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { uFade: { value: 1 }, uCol: { value: new THREE.Color(0x5ff0a8) } },
    vertexShader: 'varying float vH; varying float vE; void main(){ vH = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); vec3 n = normalize(normalMatrix*vec3(position.x,0.,position.z)); vE = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform float uFade; uniform vec3 uCol; varying float vH; varying float vE; void main(){ float a = pow(max(1.-vH, 0.), 1.3)*(0.25+0.75*vE)*uFade; gl_FragColor = vec4(uCol, a); }' });
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.frustumCulled = false; beam.renderOrder = 3;
  const fillMat = new THREE.MeshBasicMaterial({ color: 0x5ff0a8, transparent: true, opacity: 0.16, depthWrite: false });
  function setTarget(tg) {
    if (tgtGroup) { root.remove(tgtGroup); tgtGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } }); }
    tgtGroup = new THREE.Group(); root.add(tgtGroup); marker = null;
    L.berths.forEach(b => { if (!b.free && b !== tg) return; const s = textSprite(b.label, b === tg); s.position.set(b.lab.x, 2.4, b.lab.z); tgtGroup.add(s); });
    if (!tg) return;
    marker = new THREE.Group(); const dia = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), diaMat);
    if (tg.alongside) { const w = tg.wid + 0.2; marker.add(outline(tg.x, (tg.face ?? 138) - w / 2 - 0.1, tg.len + 1, w)); dia.position.set(tg.x, 4, 139.2); }
    else { const ol = outline(tg.cx, tg.cy, tg.fl, tg.clear); ol.rotation.y = tg.rot ? -Math.PI / 2 : 0; marker.add(ol); dia.position.set(tg.sx + tg.ux * (tg.fl + 0.5), 4, tg.sy + tg.uy * (tg.fl + 0.5)); }
    const ring = marker.children[0], cx = ring.position.x, cz = ring.position.z;
    const rb = ring.children.map(m => m.geometry.parameters), fl = rb[0].width, fw = rb[2].depth;   // longueur et largeur du contour
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(fl, fw), fillMat); fill.rotation.x = -Math.PI / 2; if (tg.rot) fill.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -Math.PI / 2); fill.position.set(cx, 0.055, cz); marker.add(fill);
    beam.position.set(cx, 0.1, cz); marker.add(beam);
    marker.userData.lines = ring.children; marker.userData.ctr = new THREE.Vector3(cx, 3, cz);
    marker.add(dia); marker.userData.dia = dia; tgtGroup.add(marker);
    tgtGroup.traverse(o => o.layers.set(1));
  }
  setTarget(target);

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3(), vm = new THREE.Vector3(), vsc = new THREE.Vector3(), pp = new THREE.Vector3(), prev = new THREE.Vector3();
  return {
    root, U, setTarget, targetPoint: () => marker && marker.userData.ctr,
    update(c) { // c: { t, wind, dyn, moorFloats, buoyBob, focus, light }
      const w = c.wind, th = w.cfg.fromDeg * Math.PI / 180, tx = -Math.sin(th), ty = Math.cos(th);
      U.uT.value = c.t; U.uWindT.value.set(tx, ty); U.uAdv.value = w.t * w.cfg.kn * 0.514444 * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100;
      U.uWindVec.value.set(tx, ty, Math.min(1.4, w.kn / 22)); U.uKn.value = w.kn;
      for (const s of socks) { const a = windAt(w, s.x, s.z), t2 = a.fromDeg * Math.PI / 180, dx = -Math.sin(t2), dz = Math.cos(t2);
        s.g.rotation.y = Math.atan2(-dz, dx) + Math.sin(c.t * 7 + s.x) * 0.04 * Math.min(1, a.kn / 8); s.s.rotation.z = -(1 - Math.min(1, a.kn / 15)) * 1.25 + Math.sin(c.t * 9 + s.z) * 0.04; }
      for (const f of flags) { const a = windAt(w, f.x, f.z), t2 = a.fromDeg * Math.PI / 180; f.g.rotation.y = Math.atan2(-Math.cos(t2), -Math.sin(t2)); }
      wlU.uFocus.value.copy(c.focus); wlU.uDir.value.set(tx, ty); wlU.uSpeed.value = w.kn * 0.514444; wlU.uFrac.value = Math.min(1, 0.08 + w.kn / 28); wlU.uLight.value = c.light * (night ? 0.45 : 1);
      for (const b of birds) { const a = c.t * b.w + b.ph; b.g.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(c.t * 0.7 + b.ph) * 1.5, b.cz + Math.sin(a) * b.r);
        b.g.rotation.set(0, -a + (b.w > 0 ? -Math.PI / 2 : Math.PI / 2), Math.sign(b.w) * 0.2);
        const fl = Math.sin(c.t * 7 + b.ph) * (Math.sin(c.t * 0.4 + b.ph) > 0.3 ? 0.55 : 0.08); b.wl.rotation.x = -fl; b.wr.rotation.x = fl; }
      let li = 0;
      c.dyn.boats.forEach((b, i) => {
        const mm = moored[i], f = c.moorFloats[i];
        mm.outer.position.set(b.x, f.z, b.y); mm.outer.rotation.y = -b.h; mm.tilt.rotation.set(f.r, 0, f.p);
        const cb = Math.cos(b.h), sb = Math.sin(b.h);
        for (const ln of b.lines) {
          va.set(b.x + ln.lx * cb - ln.ly * sb, f.z + mm.fb * 0.92, b.y + ln.lx * sb + ln.ly * cb); vb.set(ln.ax, 0.5, ln.ay);
          const d = va.distanceTo(vb), sag = Math.sqrt(Math.max(0, ln.L0 + 0.4 - d) * d * 0.375);
          prev.copy(va);
          for (let k = 1; k <= SEG; k++) { const t = k / SEG; pp.copy(va).lerp(vb, t); pp.y -= sag * 4 * t * (1 - t);
            vd.subVectors(pp, prev); const len = vd.length(); q4.setFromUnitVectors(up, vd.normalize()); m4.compose(vm.addVectors(pp, prev).multiplyScalar(0.5), q4, vsc.set(1, len, 1)); lineMesh.setMatrixAt(li++, m4); prev.copy(pp); }
        }
      });
      lineMesh.count = li; lineMesh.instanceMatrix.needsUpdate = true;
      c.dyn.buoys.forEach((q, i) => { const m = buoyMeshes[i]; m.position.set(q.x, c.buoyBob(q.x, q.y) - 0.15, q.y);
        m.rotation.set(Math.sin(c.t * 1.3 + i) * 0.06 + q.vy * 0.25 + (q.hitT > 0 ? Math.sin(q.hitT * 14) * 0.15 * q.hitT : 0), 0, Math.cos(c.t * 1.1 + i) * 0.06 - q.vx * 0.25); });
      if (c.cam && tgtGroup) for (const o of tgtGroup.children) if (o.isSprite) o.visible = o.position.distanceTo(c.cam) > 9;
      if (marker) { const dia = marker.userData.dia; dia.rotation.y = c.t * 1.5; dia.position.y = 4 + Math.sin(c.t * 2) * 0.25;
        if (c.cam) { const d = c.cam.distanceTo(marker.userData.ctr), k = THREE.MathUtils.clamp(d / 28, 1, 7), kb = THREE.MathUtils.clamp(d / 55, 0.5, 8);
          for (const ln of marker.userData.lines) ln.scale[ln.userData.th] = k;   // contour : épaisseur ~ constante à l'écran
          beam.scale.set(kb, 1, kb); beamMat.uniforms.uFade.value = THREE.MathUtils.smoothstep(d, 16, 60);
          dia.scale.setScalar(THREE.MathUtils.clamp(d / 25, 1, 6)); } }
      for (const f of flashers) { const tt = ((c.t + f.ph) % f.per + f.per) % f.per; f.mat.emissiveIntensity = f.pat.some(([a, d]) => tt >= a && tt < a + d) ? f.on : f.off; }
      if (flashers.beams) flashers.beams.rotation.y = -c.t * Math.PI * 2 / 10;
    },
    dispose() {
      scene.remove(root);
      root.traverse(o => { if ((o.isMesh || o.isPoints || o.isSprite) && !o.userData.cachedBoat) { if (o.geometry && !o.geometry.userData.cached) o.geometry.dispose(); } });
    },
  };
}
