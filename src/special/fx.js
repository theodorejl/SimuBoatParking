// Effets de particules du multijoueur : fumée (de plus en plus noire avec les dégâts), braises, étincelles, éclats et gouttes au choc.
// Deux nuages de points (mélange normal pour la fumée et les éclats, additif pour la lumière), mis à jour sur le CPU : quelques centaines
// de particules au plus, une seule passe de dessin chacun.
import * as THREE from 'three';

const VS = `attribute float aSize; attribute vec4 aCol; uniform float uScale; varying vec4 vCol;
  void main() { vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(0.0, aSize * uScale / max(0.1, -mv.z)); gl_Position = projectionMatrix * mv; }`;
const FS = `varying vec4 vCol; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, d) * vCol.a; if (a < 0.004) discard; gl_FragColor = vec4(vCol.rgb, a); }`;

function pool(max, additive) {
  const pos = new Float32Array(max * 3), size = new Float32Array(max), col = new Float32Array(max * 4);
  const vel = new Float32Array(max * 3), life = new Float32Array(max).fill(0), age = new Float32Array(max), s0 = new Float32Array(max), s1 = new Float32Array(max), a0 = new Float32Array(max), g = new Float32Array(max), drag = new Float32Array(max), rgb = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry(); const ap = new THREE.BufferAttribute(pos, 3), asz = new THREE.BufferAttribute(size, 1), ac = new THREE.BufferAttribute(col, 4);
  [ap, asz, ac].forEach(a => a.setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('position', ap); geo.setAttribute('aSize', asz); geo.setAttribute('aCol', ac);
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uScale: { value: 500 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; let head = 0;
  return {
    pts, geo, mat,
    add(x, y, z, vx, vy, vz, size0, size1, life_, r, gg, b, alpha, grav = 0, dr = 0) {
      const i = head; head = (head + 1) % max; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      s0[i] = size0; s1[i] = size1; life[i] = life_; age[i] = 0; rgb[i * 3] = r; rgb[i * 3 + 1] = gg; rgb[i * 3 + 2] = b; a0[i] = alpha; g[i] = grav; drag[i] = dr;
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        if (life[i] <= 0) { size[i] = 0; col[i * 4 + 3] = 0; continue; }
        age[i] += dt; const k = age[i] / life[i]; if (k >= 1) { life[i] = 0; size[i] = 0; col[i * 4 + 3] = 0; continue; }
        const dm = Math.exp(-drag[i] * dt); vel[i * 3] *= dm; vel[i * 3 + 2] *= dm; vel[i * 3 + 1] = vel[i * 3 + 1] * dm - g[i] * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] = s0[i] + (s1[i] - s0[i]) * Math.sqrt(k); col[i * 4] = rgb[i * 3]; col[i * 4 + 1] = rgb[i * 3 + 1]; col[i * 4 + 2] = rgb[i * 3 + 2];
        col[i * 4 + 3] = a0[i] * Math.min(1, k * 8) * (1 - k) * (1 - k * 0.3);
      }
      ap.needsUpdate = asz.needsUpdate = ac.needsUpdate = true;
    },
  };
}

export function createFx(scene) {
  const soft = pool(1600, false), glow = pool(900, true), group = new THREE.Group(), R = Math.random, rr = (a, b) => a + R() * (b - a);
  group.add(soft.pts, glow.pts); scene.add(group);
  return {
    group,
    // pixels par unité à 1 m de distance, pour la vue en cours (hauteur de la vue en pixels réels, champ vertical en degrés)
    scale(hPx, fovDeg) { const s = hPx / (2 * Math.tan(fovDeg * Math.PI / 360)); soft.mat.uniforms.uScale.value = s; glow.mat.uniforms.uScale.value = s; },
    // fumée du moteur : k = 0 (volutes claires) à 1 (épaisse et noire)
    smoke(x, y, z, k, wx = 0, wz = 0) {
      const gr = 0.62 - 0.55 * k + rr(-0.05, 0.05);
      soft.add(x + rr(-0.15, 0.15), y, z + rr(-0.15, 0.15), wx * 0.4 + rr(-0.4, 0.4), rr(1.3, 2.6) + k, wz * 0.4 + rr(-0.4, 0.4), 0.35 + 0.25 * k, 1.3 + 1.5 * k, rr(2, 3.2) + k, gr, gr * 0.97, gr * 0.95, 0.3 + 0.28 * k, -0.15, 0.4);
    },
    ember(x, y, z) { glow.add(x + rr(-0.2, 0.2), y, z + rr(-0.2, 0.2), rr(-1.2, 1.2), rr(1.5, 3.8), rr(-1.2, 1.2), 0.22, 0.04, rr(0.5, 1.1), 1, rr(0.35, 0.6), 0.1, 0.9, 3, 0.3); },
    bubble(x, y, z) { soft.add(x + rr(-1.2, 1.2), y, z + rr(-1.2, 1.2), rr(-0.3, 0.3), rr(0.4, 1.2), rr(-0.3, 0.3), 0.25, 0.8, rr(0.8, 1.6), 0.9, 0.96, 1, 0.45, 0, 0.5); },
    // choc : éclair, étincelles, éclats de coque, gerbe d'eau
    impact(x, y, z, p = 1) {
      glow.add(x, y, z, 0, 0, 0, 4 * p, 11 * p, 0.4, 1, 0.82, 0.5, 0.95, 0, 0);
      glow.add(x, y + 0.3, z, 0, 0, 0, 1.5 * p, 4 * p, 0.18, 1, 1, 0.9, 1, 0, 0);
      for (let i = 0; i < 26 * p; i++) { const a = R() * 6.283, v = rr(3, 9) * p; glow.add(x, y + 0.4, z, Math.cos(a) * v, rr(2, 7) * p, Math.sin(a) * v, rr(0.28, 0.5), 0.05, rr(0.5, 1.1), 1, rr(0.7, 0.95), rr(0.3, 0.6), 1, 11, 0.5); }
      for (let i = 0; i < 16 * p; i++) { const a = R() * 6.283, v = rr(2, 6) * p; soft.add(x, y + 0.5, z, Math.cos(a) * v, rr(2, 6) * p, Math.sin(a) * v, rr(0.25, 0.5), 0.15, rr(0.9, 1.5), 0.95, 0.95, 0.9, 1, 10, 0.4); }   // éclats de coque blancs
      for (let i = 0; i < 30 * p; i++) { const a = R() * 6.283, v = rr(1.5, 5) * p; soft.add(x, y + 0.1, z, Math.cos(a) * v, rr(3, 8) * p, Math.sin(a) * v, rr(0.3, 0.7), 0.3, rr(1, 1.8), 0.8, 0.9, 1, 0.8, 9.8, 0.2); }   // gouttes
      for (let i = 0; i < 6; i++) soft.add(x, y + 0.5, z, rr(-1, 1), rr(0.3, 1), rr(-1, 1), 0.8, 3.2 * p, rr(1, 1.8), 0.85, 0.85, 0.85, 0.5, 0, 0.8);   // poussière blanche
    },
    update(dt) { soft.update(dt); glow.update(dt); },
    dispose() { scene.remove(group); soft.geo.dispose(); glow.geo.dispose(); soft.mat.dispose(); glow.mat.dispose(); },
  };
}
