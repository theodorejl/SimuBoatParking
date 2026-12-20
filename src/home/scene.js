// Fond animé de la page d'accueil SBS : le catamaran SeaZen file au coucher du soleil dans la baie (même décor, même eau, même ciel
// que le jeu), filmé par une suite de plans de caméra variés. Aucune interaction : la page est un « écran de titre » vivant.
import * as THREE from 'three';
import { createStage } from '../special/stage.js';
import { loadBay } from '../special/bay/bayLoad.js';
import { buildBayWorld } from '../special/bay/bayWorld.js';
import { createSolarCatModel } from '../render/solarCat.js';
import { FloatMotion } from '../render/float.js';
import { createWind, updateWind } from '../physics/wind.js';
import { waveSet } from '../physics/wave.js';
import { setWaves } from '../render/water.js';

const KN = 0.514444, D2R = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * t * (t * (6 * t - 15) + 10);                       // lissage d'ordre 5 : départs et arrivées de mouvement très doux

export async function startHome(canvas, { onReady } = {}) {
  const stage = createStage(canvas, { far: 9000, fogNear: 700, fogFar: 6500 }), { scene, camera, foam } = stage;
  const ENV = stage.ensureEnv('coucher', 'haut'); stage.resize();
  const bay = await loadBay(), world = buildBayWorld(scene, bay);
  { const U = ENV.water.material.uniforms; U.uShore.value = world.shore.tex; U.uShoreRect.value.copy(world.shore.rect); }
  const wind = createWind({ fromDeg: 200, kn: 6, gustPct: 12, shiftDeg: 4 }, () => 0.5); updateWind(wind, 0.01);
  const ws = waveSet(200, 6, 11); setWaves(ENV.water, ws);                       // mer presque plate : de beaux reflets, un peu de relief
  // le catamaran SeaZen (sans foils)
  const model = createSolarCatModel({ foils: false }), boat = new THREE.Group(), tilt = model.userData.tilt;
  boat.add(model); scene.add(boat);
  const float = new FloatMotion(7, 2.5, { Th: 1.6, Tr: 2.0, Tp: 1.7, zeta: 0.5 });

  // route : une boucle en S au large, choisie là où l'eau est profonde partout
  const deep = (x, y) => bay.hAt(x, y) < -8;
  const loopAt = (cx, cy, A, B, a3, b3) => (ph) => ({ x: cx + A * Math.cos(ph) + a3 * Math.cos(3 * ph), y: cy + B * Math.sin(ph) + b3 * Math.sin(3 * ph) });
  let route = null;
  search: for (const sc of [1, 0.8, 0.62, 0.48]) for (let dy = 0; dy <= 900; dy += 100) for (let dx = -1000; dx <= 1000; dx += 100) for (const sy of [-1, 1]) {
    const cx = 700 + dx, cy = -300 + sy * dy, f = loopAt(cx, cy, 340 * sc, 180 * sc, 55 * sc, 30 * sc); let ok = true;
    for (let k = 0; k < 48 && ok; k++) { const p = f(k / 48 * 2 * Math.PI); for (const [ox, oy] of [[0, 0], [120, 0], [-120, 0], [0, 120], [0, -120]]) if (!deep(p.x + ox, p.y + oy)) { ok = false; break; } }
    if (ok) { route = { f, cx, cy, sc }; break search; }
  }
  if (!route) route = { f: loopAt(700, -300, 200, 110, 30, 18), cx: 700, cy: -300, sc: 0.6 };
  const P = route.f; let phase = 0; const SPEED = 12.5;                               // ≈ 24 nœuds
  const S = { x: 0, y: 0, h: 0, rud: 0, vx: 0, vy: 0, kn: 0 };
  const advance = (dt) => {
    const e = 1e-3, a = P(phase), b = P(phase + e), c = P(phase - e), ds = Math.hypot(b.x - c.x, b.y - c.y) / (2 * e);
    phase += SPEED / ds * dt;
    const a2 = P(phase), n1 = P(phase + 0.01), n0 = P(phase - 0.01), tx = n1.x - n0.x, ty = n1.y - n0.y;
    const h = Math.atan2(ty, tx), dh = Math.atan2(Math.sin(h - S.h), Math.cos(h - S.h));
    if (dt > 1e-4) S.rud += (clamp(-dh / dt * 0.12, -0.5, 0.5) - S.rud) * Math.min(1, dt * 3);   // dt = 0 à la première image : 0/0 donnait une barre NaN, donc un moteur invisible
    S.r = dt > 0 ? dh / dt : 0; S.x = a2.x; S.y = a2.y; S.h = h; S.vx = Math.cos(h) * SPEED; S.vy = Math.sin(h) * SPEED; S.kn = SPEED / KN;
  };
  advance(0.001); advance(0.001);

  const sunH = new THREE.Vector3(ENV.sky.dir.x, 0, ENV.sky.dir.z).normalize();   // direction horizontale du soleil (vers le soleil)
  const wake = (T, dt) => {
    const c = Math.cos(S.h), sn = Math.sin(S.h), W2 = (xb, zb) => [S.x + c * xb - sn * zb, S.y + sn * xb + c * zb], kn = S.kn;
    for (const sg of [-1, 1]) {
      const [bx, by] = W2(2.4, sg * 0.95), vo = 2.2; foam.emit(T, bx, by, -sn * sg * vo, c * sg * vo, 0.6 + kn * 0.035, 1.3, 1.6 + kn * 0.08, 0.42);
      const [tx, ty] = W2(-3.7, sg * 0.9); foam.emit(T, tx, ty, c * 0.6, sn * 0.6, 1.1, 1.6, 4.2, 0.45);
    }
    const [mx, my] = W2(-4.0, 0); foam.emit(T, mx, my, c * 1.2, sn * 1.2, 0.9, 1.5, 3.6, 0.45);
  };

  // plans de caméra : chaque plan reçoit t ∈ [0,1], l'état du bateau et renvoie position, cible et champ de vision
  const bp = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), tgt = new THREE.Vector3();
  const SHOTS = [
    { name: 'drone arrière', d: 5, f(t) { const e = ease(t); pos.copy(bp).addScaledVector(F, lerp(-46, -22, e)).addScaledVector(R, lerp(-18, 12, e)); pos.y = lerp(4, 26, e); tgt.copy(bp).addScaledVector(F, 5); tgt.y = 1.2; return lerp(38, 52, e); } },
    { name: 'contre-jour', d: 5, f(t) { const e = ease(t), d = lerp(42, 19, e); pos.copy(bp).addScaledVector(sunH, -d).addScaledVector(R, lerp(-5, 6, e)); pos.y = lerp(1.6, 2.6, e); tgt.copy(bp); tgt.y = 1.6; return lerp(30, 38, e); } },
    { name: 'rasant', d: 5, f(t) { const e = ease(t); pos.copy(bp).addScaledVector(R, 15).addScaledVector(F, lerp(-14, 13, e)); pos.y = 0.9; tgt.copy(bp).addScaledVector(F, lerp(0, 3, e)); tgt.y = 1.1; return 34; } },
    { name: 'orbite', d: 5, f(t) { const e = ease(t), a = lerp(Math.PI, -Math.PI * 0.18, e), d = lerp(26, 17, ease(Math.sin(t * Math.PI))); pos.copy(bp).addScaledVector(F, Math.cos(a) * d).addScaledVector(R, Math.sin(a) * d); pos.y = lerp(7, 2.2, e); tgt.copy(bp); tgt.y = 1.4; return 44; } },
    { name: 'proue basse', d: 5, f(t) { const e = ease(t); pos.copy(bp).addScaledVector(F, lerp(30, 11, e)).addScaledVector(R, lerp(4, -2.5, e)); pos.y = lerp(1.2, 2.4, e); tgt.copy(bp); tgt.y = 1.5; return lerp(28, 46, e); } },
    { name: 'grand plan', d: 5, f(t) { const e = ease(t); pos.set(shotA.x, 0, shotA.z).addScaledVector(shotA.r, 70); pos.y = 55 - 10 * e; tgt.copy(bp); tgt.y = 0; return lerp(24, 20, e); } },
    { name: 'sillage', d: 5, f(t) { const e = ease(t); pos.copy(bp).addScaledVector(F, lerp(-17, -10, e)).addScaledVector(R, lerp(2.5, -1.5, e)); pos.y = lerp(1.7, 4.2, e); tgt.copy(bp).addScaledVector(F, 3); tgt.y = 1.3; return lerp(60, 48, e); } },
  ];
  const ORDER = [0, 1, 2, 3, 6, 4, 5], shotA = { x: 0, z: 0, r: new THREE.Vector3() };
  let si = ORDER.length - 1, st0 = 0, dip = 0, T = 0, cam0 = new THREE.Vector3(), tg0 = new THREE.Vector3(), fovS = 45, first = true;
  const dipEl = document.getElementById('dip');
  const nextShot = () => { si = (si + 1) % ORDER.length; st0 = T; shotA.x = bp.x; shotA.z = bp.z; shotA.r.copy(R); dip = 0; first = true; };

  let active = true; const clock = new THREE.Clock(); let acc = 0, emitT = 0, hs = 0, rec = 0;
  const frame = () => {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.08); if (!active) return; T += dt; advance(dt); updateWind(wind, dt);
    bp.set(S.x, 0, S.y); F.set(Math.cos(S.h), 0, Math.sin(S.h)); R.set(-Math.sin(S.h), 0, Math.cos(S.h));
    // bateau : flottaison sur la houle, assiette de planing, gîte vers l'intérieur du virage
    const fl = float.update(dt, ws, T, S.x, S.y, S.h, 0, 0);
    hs += (clamp(S.r * 0.9, -0.35, 0.35) - hs) * Math.min(1, dt * 2.5);
    boat.position.set(S.x, fl.z * 0.7 + 0.12, S.y); boat.rotation.y = -S.h;
    tilt.rotation.set(fl.r * 0.7 + hs * 0.8, 0, fl.p * 0.7 + 0.05);
    model.userData.animate(S.rud, 0, 1, dt, SPEED);
    emitT -= dt; if (emitT <= 0) { emitT = 0.05; wake(T, dt); }
    // caméra
    const sh = SHOTS[ORDER[si]], t = clamp((T - st0) / sh.d, 0, 1);
    if (first) { shotA.x = shotA.x || bp.x; shotA.z = shotA.z || bp.z; if (!shotA.r.lengthSq()) shotA.r.copy(R); first = false; }
    const fov = sh.f(t);
    const sway = 0.06 * (1 + 0.02 * S.kn);                                         // léger souffle : caméra portée, jamais figée
    pos.x += sway * Math.sin(T * 0.9) + 0.03 * Math.sin(T * 2.3); pos.y += sway * 0.6 * Math.sin(T * 1.3 + 1); pos.z += sway * Math.cos(T * 0.7);
    const wy = 0.35 + Math.max(0, ws ? 0 : 0); if (pos.y < wy) pos.y = wy;
    camera.position.copy(pos); camera.lookAt(tgt); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    // fondu entre les plans : une brève plongée dans la lumière chaude
    if (dip > 0) { dip = Math.max(0, dip - dt / 1.1); if (dipEl) dipEl.style.opacity = String(Math.pow(Math.sin(Math.min(1, dip) * Math.PI), 1.5) * 0.9); } else if (dipEl && dipEl.style.opacity !== '0') dipEl.style.opacity = '0';
    // eau, ciel, décor
    foam.update(T, ENV.light);
    const U = ENV.water.material.uniforms, th = wind.cfg.fromDeg * D2R;
    U.uT.value = T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = wind.t * wind.cfg.kn * KN * 0.7; U.uGustAmp.value = 0.12; U.uRough.value = 0.55; U.uLight.value = 1;
    U.uBoat.value.set(S.x, S.y, Math.cos(S.h), Math.sin(S.h)); U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
    ENV.water.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
    ENV.sky.update(camera.position, bp, U.uWindT.value, wind.kn * KN, T);
    world.update(T, camera.position, 3200);
    ENV.post.render(dt);
  };
  // premier plan : drone arrière, déjà en place
  shotA.x = S.x; shotA.z = S.y; shotA.r.set(-Math.sin(S.h), 0, Math.cos(S.h)); st0 = 0;
  frame(); if (onReady) onReady();
  return { stage, shot: () => SHOTS[ORDER[si]].name, next: nextShot, setActive: on => { active = on; clock.getDelta(); } };
}
