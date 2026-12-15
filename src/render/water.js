// Eau : reflets réels (Reflector), clapot identique à la physique, risées (rafales) visibles,
// écume et ondulations le long des pontons/quais (champ de distance pré-calculé), écume autour de la coque.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

const VS = `
uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
uniform float uT; uniform vec4 uWA[5]; uniform vec2 uWB[5]; uniform vec3 uSh;
void main(){
  vUv = textureMatrix * vec4(position,1.0); vec4 w = modelMatrix*vec4(position,1.0);
  // relief réel de la houle (mêmes trains que la physique) ; les trains plus courts que le maillage local sont estompés
  float r = length(w.xz - cameraPosition.xz), sp = 0.05 + 0.21*pow(r, 0.6) + 0.0262*r;
  float h = 0.0; float u = clamp((w.z-uSh.x)/(uSh.y-uSh.x),0.,1.); float sh = uSh.z + (1.-uSh.z)*u*u*(3.-2.*u);
  for (int i=0;i<5;i++){ vec4 A=uWA[i]; vec2 B=uWB[i]; float lam = 6.2832/A.z; float fade = smoothstep(2.0*sp, 5.0*sp, lam);
    h += sh*fade*B.x*sin(dot(w.xz,A.xy)*A.z - A.w*uT + B.y); }
  w.y += h; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;

const FS = `
uniform vec3 color; uniform sampler2D tDiffuse;
uniform float uT; uniform vec4 uWA[5]; uniform vec2 uWB[5]; uniform vec3 uSh;
uniform vec2 uWindT; uniform float uAdv, uGustAmp, uRough;
uniform vec3 uSunDir, uSunCol, uFogCol; uniform float uFogNear, uFogFar;
uniform vec3 uDeep, uShallow; uniform float uLight;
uniform sampler2D uShore; uniform vec4 uShoreRect;
uniform vec4 uBoat; uniform vec3 uBoatDim; uniform float uTwin;
varying vec4 vUv; varying vec3 vW;

float gust(vec2 p){ float a = dot(p,uWindT) - uAdv; float b = -p.x*uWindT.y + p.y*uWindT.x;
  return sin(a*0.042 + 1.3*sin(b*0.029+0.7)) * sin(b*0.051 + 0.9*sin(a*0.023+1.9)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }

void main(){
  vec2 p = vW.xz; float dist = length(cameraPosition - vW);
  vec2 grad = vec2(0.); float us = clamp((p.y-uSh.x)/(uSh.y-uSh.x),0.,1.); float shF = uSh.z + (1.-uSh.z)*us*us*(3.-2.*us);
  for (int i=0;i<5;i++){ vec4 A=uWA[i]; vec2 B=uWB[i]; float ph = dot(p,A.xy)*A.z - A.w*uT + B.y; grad += A.xy*(shF*B.x*A.z*cos(ph)); }
  float g = gust(p); float gpat = smoothstep(0.15,0.85,g); float lull = smoothstep(0.25,0.85,-g);
  float rough = uRough * (0.55 + 1.6*gpat*uGustAmp - 0.4*lull*uGustAmp) / (1.0 + dist*0.012);
  vec2 d1 = normalize(uWindT + vec2(0.3,-0.2)), d2 = normalize(uWindT + vec2(-0.45,0.5)), d3 = normalize(uWindT*0.6 + vec2(uWindT.y,-uWindT.x));
  grad += rough*( d1*cos(dot(p,d1)*4.7 - uT*6.8)*0.06 + d2*cos(dot(p,d2)*7.9 - uT*8.8)*0.045 + d3*cos(dot(p,d3)*13.1 - uT*11.3)*0.03
               + vec2(vnoise(p*2.3+uT*0.7)-0.5, vnoise(p*2.1-uT*0.6+7.)-0.5)*0.09 );
  vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
  vec3 V = normalize(cameraPosition - vW);
  float cosT = max(dot(N,V),0.0);
  float F = clamp(0.08 + 0.92*pow(1.0-cosT, 4.0), 0.0, 1.0);
  // côtes : distance aux pontons / quais (m)
  vec2 suv = (p - uShoreRect.xy)/uShoreRect.zw;
  float sd = (suv.x<0.||suv.y<0.||suv.x>1.||suv.y>1.) ? 12.0 : texture2D(uShore, suv).r*12.0;
  float shal = exp(-sd*0.3);
  vec3 body = mix(uDeep, uShallow, shal*0.75 + 0.18*pow(1.0-cosT,2.0));
  body *= 1.0 - 0.28*gpat*uGustAmp;
  F *= 1.0 - 0.35*gpat*uGustAmp;
  vec2 distort = N.xz*(0.001 + 1.0/dist)*3.2;
  vec3 refl = texture2D(tDiffuse, vUv.xy/vUv.w + distort).rgb;
  vec3 col = mix(body*uLight, refl, F);
  vec3 R = reflect(-V, N); float sp = max(dot(R, uSunDir), 0.0);
  col += uSunCol*(pow(sp, 350.)*5.0 + pow(sp, 40.)*0.12);
  // écume du bord + rides qui arrivent vers le bord (style « shoreline ripples »)
  float nz = vnoise(p*0.9 + vec2(uT*0.25, -uT*0.2));
  float edge = 1.0 - smoothstep(0.05, 0.45 + 0.4*nz, sd);
  float band = fract(sd*0.5 + uT*0.22);
  float rip = smoothstep(0.0,0.06,band)*(1.0-smoothstep(0.06,0.2,band)) * (1.0-smoothstep(1.5,7.0,sd)) * step(0.15,sd) * smoothstep(0.35,0.7,nz);
  float foam = max(edge*0.9, rip*0.45);
  // écume autour de la coque du joueur (plus forte à l'étrave et avec la vitesse)
  vec2 db = p - uBoat.xy; vec2 lc = vec2(dot(db, uBoat.zw), dot(db, vec2(-uBoat.w, uBoat.z)));
  lc.y = abs(abs(lc.y) - uTwin);   // catamaran : distance à l'axe de la coque la plus proche (uTwin = 0 : monocoque)
  float hl = uBoatDim.x, hb = uBoatDim.y, spd = uBoatDim.z;
  float hw = hb*(lc.x > 0.0 ? max(0.02, 1.0 - pow(clamp(lc.x/hl,0.,1.), 2.2)) : 0.92);
  float ex = max(abs(lc.x) - hl, 0.0); float hd = (ex > 0.0) ? length(vec2(ex, max(abs(lc.y)-hw*0.6,0.))) : abs(lc.y) - hw;
  float ring = (1.0 - smoothstep(0.0, 0.18 + min(spd, 4.0)*0.35, hd)) * step(-0.05, hd);   // largeur plafonnée (semi-rigide à 60 nd)
  float bowK = 0.25 + 0.75*smoothstep(-0.2*hl, hl, lc.x);
  foam = max(foam, ring * clamp(0.18 + spd*0.55*bowK, 0.0, 1.0) * (0.6 + 0.6*vnoise(p*3.0 + uT)));
  col = mix(col, vec3(0.93,0.97,1.0)*uLight*1.15, clamp(foam,0.,1.)*0.85);
  col = mix(col, uFogCol, smoothstep(uFogNear, uFogFar, dist));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Maillage polaire centré sur la caméra : très fin près des bateaux, large au loin (rayon ∝ (i/N)^2,5).
function polarGrid(R, N, M) {
  const pos = [], idx = [];
  pos.push(0, 0, 0);
  for (let i = 1; i <= N; i++) { const r = R * Math.pow(i / N, 2.5); for (let j = 0; j < M; j++) { const a = j / M * Math.PI * 2; pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); } }
  for (let j = 0; j < M; j++) idx.push(0, 1 + j, 1 + (j + 1) % M);
  for (let i = 1; i < N; i++) for (let j = 0; j < M; j++) {
    const a = 1 + (i - 1) * M + j, b = 1 + (i - 1) * M + (j + 1) % M, c = 1 + i * M + j, d = 1 + i * M + (j + 1) % M;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.5); g.boundingBox = new THREE.Box3(new THREE.Vector3(-R, -R, -4), new THREE.Vector3(R, R, 4));
  return g;
}

export function createWater(quality, size) {
  const shader = {
    name: 'EauPort',
    uniforms: {
      color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
      uT: { value: 0 }, uWA: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uWB: { value: Array.from({ length: 5 }, () => new THREE.Vector2()) }, uSh: { value: new THREE.Vector3(0, 1, 1) },
      uWindT: { value: new THREE.Vector2(1, 0) }, uAdv: { value: 0 }, uGustAmp: { value: 0.3 }, uRough: { value: 1 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uFogCol: { value: new THREE.Color() }, uFogNear: { value: 300 }, uFogFar: { value: 1800 },
      uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uLight: { value: 1 },
      uShore: { value: null }, uShoreRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uBoat: { value: new THREE.Vector4(0, 0, 1, 0) }, uBoatDim: { value: new THREE.Vector3(5, 2, 0) }, uTwin: { value: 0 },
    },
    vertexShader: VS, fragmentShader: FS,
  };
  const k = quality === 'eco' ? 0.35 : 0.5;
  const water = new Reflector(polarGrid(1500, 220, 240), { shader, textureWidth: size.x * k, textureHeight: size.y * k, clipBias: 0.002, color: 0xffffff, multisample: 0 });
  water.rotation.x = -Math.PI / 2; water.position.set(100, 0, 100); water.receiveShadow = false;
  water.userData.scale = k;
  return water;
}

export function setWaves(water, ws) {
  const U = water.material.uniforms;
  const q = ws.shelter; U.uSh.value.set(q ? q.y0 : 0, q ? q.y1 : 1, q ? q.k : 1);
  ws.forEach((w, i) => { U.uWA.value[i].set(w.dx, w.dy, w.k, w.w); U.uWB.value[i].set(w.amp, w.ph); });
}

// Champ de distance (m, 0..12) aux obstacles fixes et aux coques amarrées, pour l'écume et la couleur près des bords.
export function bakeShore(layout, res = 0.5) {
  const x0 = (layout.span ? layout.span.x0 : 0) - 200, y0 = -20, x1 = (layout.span ? layout.span.x1 : layout.world.x1) + 200, y1 = 300, MAX = 12;   // port + côtes proches + entrée du chenal
  const nx = Math.ceil((x1 - x0) / res), ny = Math.ceil((y1 - y0) / res);
  const D = new Float32Array(nx * ny).fill(MAX);
  const rect = (rx0, ry0, rx1, ry1) => {
    const i0 = Math.max(0, Math.floor((rx0 - MAX - x0) / res)), i1 = Math.min(nx - 1, Math.ceil((rx1 + MAX - x0) / res));
    const j0 = Math.max(0, Math.floor((ry0 - MAX - y0) / res)), j1 = Math.min(ny - 1, Math.ceil((ry1 + MAX - y0) / res));
    for (let j = j0; j <= j1; j++) {
      const py = y0 + j * res, dy = Math.max(ry0 - py, 0, py - ry1);
      for (let i = i0; i <= i1; i++) {
        const px = x0 + i * res, dx = Math.max(rx0 - px, 0, px - rx1), d = Math.hypot(dx, dy), k = j * nx + i;
        if (d < D[k]) D[k] = d;
      }
    }
  };
  for (const o of layout.obstacles) if (o.kind !== 'limite') rect(o.x0, o.y0, o.x1, o.y1);
  for (const m of layout.moored) { // capsule le long de l'axe du bateau
    const c = Math.cos(m.h), s = Math.sin(m.h), hl = m.loa / 2 - m.beam / 2, r = m.beam / 2 * 0.9;
    const ax = m.x - c * hl, ay = m.y - s * hl, bx = m.x + c * hl, by = m.y + s * hl;
    const i0 = Math.max(0, Math.floor((m.x - m.loa - x0) / res)), i1 = Math.min(nx - 1, Math.ceil((m.x + m.loa - x0) / res));
    const j0 = Math.max(0, Math.floor((m.y - m.loa - y0) / res)), j1 = Math.min(ny - 1, Math.ceil((m.y + m.loa - y0) / res));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * res, py = y0 + j * res, vx = bx - ax, vy = by - ay;
      const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
      const d = Math.max(0, Math.hypot(px - ax - vx * t, py - ay - vy * t) - r), k = j * nx + i;
      if (d < D[k]) D[k] = d;
    }
  }
  const data = new Uint8Array(nx * ny);
  for (let k = 0; k < D.length; k++) data[k] = Math.round(Math.min(1, D[k] / MAX) * 255);
  const tex = new THREE.DataTexture(data, nx, ny, THREE.RedFormat, THREE.UnsignedByteType);
  tex.unpackAlignment = 1; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, rect: new THREE.Vector4(x0, y0, nx * res, ny * res) };
}
