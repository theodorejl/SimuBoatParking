// Gréement 3D déformable : grand-voile, génois, spinnaker (+ tangon) et bôme, pilotés par les réglages et le diagnostic physique.
// Les voiles sont des grilles recalculées à chaque image : creux, position du creux, vrillage, ris, faseyement quand l'écoulement est décroché.
import * as THREE from 'three';
import { RIG, mainShape, mainCamber, jibShape, jibCamber } from '../physics/sails.js';

export const NC = 10, NF = 14; const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function gridMesh(color) {
  const g = new THREE.BufferGeometry(), n = (NC + 1) * (NF + 1);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const idx = []; for (let j = 0; j < NF; j++) for (let i = 0; i < NC; i++) { const a = j * (NC + 1) + i, b = a + 1, c = a + NC + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 }));
  m.castShadow = true; m.frustumCulled = false; m.userData.color = new THREE.Color(color); return m;
}
const profile = (c, dp) => c < dp ? 1 - ((dp - c) / dp) ** 2 : 1 - ((c - dp) / (1 - dp)) ** 2;   // creux asymétrique (max en c = dp)

export function createSailRig(model) {
  const R = model.userData.rig, grp = new THREE.Group(); grp.name = 'rig';
  const main = gridMesh(0xf4f1e8), jib = gridMesh(0xf4f1e8), spi = gridMesh(0xe8573a);
  spi.visible = false; jib.material.color.set(0xffffff);
  const metal = new THREE.MeshStandardMaterial({ color: 0xd5dae0, metalness: 0.85, roughness: 0.28 });
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, R.boomL, 10), metal); boom.geometry.rotateZ(Math.PI / 2); boom.geometry.translate(-R.boomL / 2, 0, 0);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, RIG.spi.pole, 8), metal); pole.geometry.rotateZ(Math.PI / 2); pole.geometry.translate(RIG.spi.pole / 2, 0, 0); pole.visible = false;
  grp.add(main, jib, spi, boom, pole);
  const st = { sgM: 1, sgJ: 1, spiUp: 0 };
  const V = new THREE.Vector3();
  const colAt = (m, shade) => { const c = m.userData.color; return [c.r * shade, c.g * shade, c.b * shade]; };

  function fillMain(tr, sg, F, T) {
    const pos = main.geometry.attributes.position.array, col = main.geometry.attributes.color.array, areaK = RIG.reefs[tr.reef | 0];
    const sh = mainShape(tr), P = RIG.main.P * areaK, E = RIG.main.E, luffX = R.mx - 0.12;
    const diag = F && F.main ? F.main.secs : null, luffing = diag ? diag.reduce((a, s) => a + (s.luff ? 1 : 0), 0) / 3 : 0, stalled = diag ? diag.reduce((a, s) => a + (1 - s.att), 0) / 3 : 0;
    boom.rotation.set(0, 0, 0); boom.rotation.y = sg * (sh.th * D2R); boom.position.set(luffX + 0.1, R.boomY, 0);
    for (let j = 0; j <= NF; j++) {
      const f = j / NF, y = R.boomY + 0.25 + f * P, th = (sh.th + sh.twist * Math.pow(f, 1.5)) * D2R, cam = mainCamber(tr, f) * 1.15;
      const len = E * (1 - 0.88 * Math.pow(f, 1.12)) + 0.42 * Math.sin(Math.PI * Math.min(1, f * 1.05)) * (f < 0.97 ? 1 : 0);
      const dx = -Math.cos(th), dz = -sg * Math.sin(th), nz = -sg * Math.cos(th);   // corde (x, z) ; normale côté sous le vent
      for (let i = 0; i <= NC; i++) {
        const c = i / NC, off = cam * len * profile(c, sh.dp) * 1.0;
        let flap = 0; if (luffing > 0.3 || stalled > 0.7) flap = Math.sin(T * 14 + j * 0.7 + i * 1.3) * 0.07 * len * (0.2 + c) * Math.max(luffing, stalled * 0.4) * (0.3 + f);
        const k = (j * (NC + 1) + i) * 3;
        pos[k] = luffX + dx * c * len; pos[k + 1] = y; pos[k + 2] = dz * c * len + nz * (off + flap);
        const w = (j % 4 === 0 ? 0.93 : 1);
        const cc = colAt(main, w * (0.92 + 0.08 * Math.sin(f * 3))); col[k] = cc[0]; col[k + 1] = cc[1]; col[k + 2] = cc[2];
      }
    }
    main.geometry.attributes.position.needsUpdate = true; main.geometry.attributes.color.needsUpdate = true; main.geometry.computeVertexNormals();
  }
  function fillJib(tr, sg, F, T) {
    const side = sg > 0 ? 'P' : 'S', sh = jibShape(tr, side), fr = clamp(tr.furl, 0.4, 1), R2 = RIG.jib;
    const tack = new THREE.Vector3(R.stem.x - 0.2, R.stem.y + 0.1, 0), head = new THREE.Vector3(R.mx + 0.35, R.stem.y + 0.1 + R2.luff * Math.sqrt(fr) * 0.97, 0);
    const diag = F && F.jib ? F.jib.secs : null, luffing = diag ? diag.reduce((a, s) => a + (s.luff ? 1 : 0), 0) / 3 : 0, stalled = diag ? diag.reduce((a, s) => a + (1 - s.att), 0) / 3 : 0;
    const pos = jib.geometry.attributes.position.array, col = jib.geometry.attributes.color.array;
    for (let j = 0; j <= NF; j++) {
      const f = j / NF, p = V.lerpVectors(tack, head, f), th = (sh.th + sh.twist * Math.pow(f, 1.5)) * D2R, cam = jibCamber(tr, sh, f) * 1.15;
      const len = (R2.xTack - R2.xClew) * fr * (1 - 0.93 * Math.pow(f, 1.05)) + 0.02;
      const dx = -Math.cos(th), dz = -sg * Math.sin(th), nz = -sg * Math.cos(th);
      for (let i = 0; i <= NC; i++) {
        const c = i / NC, off = cam * len * profile(c, 0.4);
        let flap = 0; if (luffing > 0.3 || stalled > 0.7) flap = Math.sin(T * 16 + j * 0.9 + i * 1.7) * 0.08 * len * (0.2 + c) * Math.max(luffing, stalled * 0.4);
        const k = (j * (NC + 1) + i) * 3;
        pos[k] = p.x + dx * c * len; pos[k + 1] = p.y + (0 - c * 0.02) * len; pos[k + 2] = dz * c * len + nz * (off + flap);
        const cc = colAt(jib, j % 5 === 0 ? 0.94 : 1); col[k] = cc[0]; col[k + 1] = cc[1]; col[k + 2] = cc[2];
      }
    }
    jib.geometry.attributes.position.needsUpdate = true; jib.geometry.attributes.color.needsUpdate = true; jib.geometry.computeVertexNormals();
  }
  function fillSpi(tr, sg, F, T) {   // triangle gonflé : tangon au vent, écoute sous le vent, tête en haut du mât
    const R3 = RIG.spi, sp = F && F.spi, b = sp ? Math.abs(sp.awa) * D2R : 2.4, state = sp ? sp.state : 'ok', E = sp ? sp.E : 0;
    const gam = (5 + 95 * clamp(tr.spiGuy, 0, 1)) * D2R;                   // angle du tangon / axe : 0 = le long de l'axe, 90° = perpendiculaire
    const pivot = V.set(R.mx + 0.3, R.boomY + 0.4, 0).clone(), dir = new THREE.Vector3(Math.cos(gam), 0, sg * Math.sin(gam));
    pole.position.copy(pivot); pole.rotation.set(0, -sg * gam, 0);
    const tackPt = pivot.clone().addScaledVector(dir, R3.pole), headPt = new THREE.Vector3(R.mx + 0.2, R.mBase + R.mH * 0.97, 0);
    const clewPt = new THREE.Vector3(R.mx - 5.0 + 3.0 * clamp(tr.spiSheet, 0, 1), R.fbAt(-R.L / 2) + 1.5, -sg * (1.0 + 3.2 * clamp(tr.spiSheet, 0, 1)));
    const air = new THREE.Vector3(-Math.cos(b), 0, -sg * Math.sin(b)), full = clamp(E * 1.3 + 0.08, 0.08, 1), flap = state === 'colle' || E < 0.3;
    const pos = spi.geometry.attributes.position.array, col = spi.geometry.attributes.color.array, left = new THREE.Vector3(), right = new THREE.Vector3(), p = new THREE.Vector3();
    for (let j = 0; j <= NF; j++) for (let i = 0; i <= NC; i++) {
      const v = j / NF, u = i / NC;                                     // v : de la bordure vers la tête ; u : de l'écoute vers l'amure
      left.lerpVectors(clewPt, headPt, v); right.lerpVectors(tackPt, headPt, v); p.lerpVectors(left, right, u);
      const belly = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 1.04)) * 2.2 * full;
      p.addScaledVector(air, belly);
      if (flap) { const w = Math.sin(T * 9 + i * 1.3 + j * 0.8) * 0.5 * (0.2 + v) * (1.3 - full); p.x += w * 0.4; p.z += w; }
      const k = (j * (NC + 1) + i) * 3; pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
      const stripe = Math.floor(u * 6) % 2 === 0; col[k] = stripe ? 0.91 : 0.97; col[k + 1] = stripe ? 0.34 : 0.96; col[k + 2] = stripe ? 0.23 : 0.93;
    }
    spi.geometry.attributes.position.needsUpdate = true; spi.geometry.attributes.color.needsUpdate = true; spi.geometry.computeVertexNormals();
  }
  return {
    group: grp, main, jib, spi, boom, pole,
    // sideM : bord de la grand-voile (±1), sideJ : côté du vent pour le génois ; F : résultat de sailForces ; T : temps
    update(tr, sideM, sideJ, F, T, dt) {
      const k = 1 - Math.exp(-dt * 3.5);   // la voile traverse en une fraction de seconde au virement
      st.sgM += (sideM - st.sgM) * k; st.sgJ += (sideJ - st.sgJ) * k;
      const up = clamp(tr.spiUp, 0, 1); st.spiUp += (up - st.spiUp) * Math.min(1, dt * 0.35);
      fillMain(tr, st.sgM, F, T);
      const spiOn = tr.spiUp > 0.02; jib.visible = !spiOn;
      if (!spiOn) fillJib(tr, st.sgJ, F, T);
      spi.visible = spiOn; pole.visible = spiOn; if (spiOn) fillSpi(tr, st.sgJ, F, T);
    },
  };
}
