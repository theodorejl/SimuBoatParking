// Outil de la pochette : rend une image fixe du catamaran SeaZen au coucher du soleil (même décor, même eau, même ciel que le jeu).
// Paramètres d'URL : cam=x,y,z (relatif au bateau, repère bateau : +x avant, +z tribord), tgt=x,y,z, fov, foil=0|1, kn, heel, t (secondes de sillage simulées), hd (cap, ° par rapport au soleil)
import * as THREE from 'three';
import { createStage } from '/src/special/stage.js';
import { loadBay } from '/src/special/bay/bayLoad.js';
import { buildBayWorld } from '/src/special/bay/bayWorld.js';
import { createSolarCatModel } from '/src/render/solarCat.js';
import { createWind, updateWind } from '/src/physics/wind.js';
import { waveSet } from '/src/physics/wave.js';
import { setWaves } from '/src/render/water.js';
const q = new URLSearchParams(location.search), num = (k, d) => q.has(k) ? +q.get(k) : d, vec = (k, d) => (q.get(k) || d).split(',').map(Number);
const KN = 0.514444, D2R = Math.PI / 180;
const stage = createStage(document.getElementById('c'), { far: 9000, fogNear: 700, fogFar: 6500 }), { scene, camera, foam } = stage;
const ENV = stage.ensureEnv('coucher', 'haut'); stage.resize();
const bay = await loadBay(), world = buildBayWorld(scene, bay);
{ const U = ENV.water.material.uniforms; U.uShore.value = world.shore.tex; U.uShoreRect.value.copy(world.shore.rect); }
const wind = createWind({ fromDeg: 200, kn: 6, gustPct: 12, shiftDeg: 4 }, () => 0.5); updateWind(wind, 0.01);
const ws = waveSet(200, 6, num('wave', 11)); setWaves(ENV.water, ws);
const foil = num('foil', 1) === 1, model = createSolarCatModel({ foils: foil }), boat = new THREE.Group(); boat.add(model); scene.add(boat);
const tilt = model.userData.tilt;
const kn = num('kn', 30), v = kn * KN, sun = ENV.sky.dir, sunAz = Math.atan2(sun.z, sun.x);
const h = sunAz + num('hd', 0) * D2R;                              // cap = direction du soleil + décalage
const X0 = num('x', 900), Y0 = num('y', -300), T0 = 30, simT = num('t', 9);
let T = T0, sx = X0 - Math.cos(h) * v * simT, sy = Y0 - Math.sin(h) * v * simT;
const U = ENV.water.material.uniforms, th = wind.cfg.fromDeg * D2R;
const place = () => {
  boat.position.set(sx, num('lift', foil ? 1.0 : 0.15), sy); boat.rotation.y = -h; tilt.rotation.set(num('heel', 0) * D2R, 0, num('pitch', foil ? 1.5 : 3) * D2R);
};
const FK = num('foamK', 1);
const wake = () => {
  const c = Math.cos(h), s = Math.sin(h), W2 = (xb, zb) => [sx + c * xb - s * zb, sy + s * xb + c * zb];
  for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) {                                // brins d'écume le long de la trace de chaque flotteur : trace continue et blanche
    const [bx, by] = W2((foil ? -3.4 : 2.6) - k * 0.9, sg * (1.0 + 0.25 * k)); foam.emit(T, bx, by, -s * sg * 2, c * sg * 2, (0.6 + kn * 0.03) * FK, 1.3, 1.6 + kn * 0.07, 0.5);
  }
  const [mx, my] = W2(-4.2, 0); foam.emit(T, mx, my, c * 1.2, s * 1.2, 0.9 * FK, 1.5, 3.6, 0.55);
};
const render = (dt) => {
  place(); const [cx, cy, cz] = vec('cam', '-14,3,8'), [tx, ty, tz] = vec('tgt', '2,1,0');
  const c = Math.cos(h), s = Math.sin(h), B = (x, z) => [sx + c * x - s * z, sy + s * x + c * z];
  const [px, pz] = B(cx, cz), [qx, qz] = B(tx, tz);
  camera.position.set(px, cy, pz); camera.lookAt(qx, ty, qz); camera.fov = num('fov', 40); camera.updateProjectionMatrix();
  foam.update(T, ENV.light);
  U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = wind.t * wind.cfg.kn * KN * 0.7; U.uGustAmp.value = 0.1; U.uRough.value = num('rough', 0.5); U.uLight.value = 1;
  U.uBoat.value.set(sx, sy, c, s); U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
  ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
  ENV.sky.update(camera.position, boat.position, U.uWindT.value, wind.kn * KN, T);
  world.update(T, camera.position, 3200); ENV.post.render(dt);
};
const dt = 1 / 20;
for (let i = 0; i < simT / dt; i++) { T += dt; sx += Math.cos(h) * v * dt; sy += Math.sin(h) * v * dt; if (i % 1 === 0) wake(); updateWind(wind, dt); render(dt); }
for (let i = 0; i < 6; i++) render(0.016);
window.__done = true;
