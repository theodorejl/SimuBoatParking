// Effets : plaques d'écume posées sur l'eau (sillage, remous d'hélice) et gerbes d'eau lors des chocs.
import * as THREE from 'three';

function foamTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 44, px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r, s = 3 + Math.random() * 11;
    const g = x.createRadialGradient(px, py, 0, px, py, s); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, s, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createFoam(scene, max = 1600) {
  const base = new THREE.PlaneGeometry(1, 1); base.rotateX(-Math.PI / 2);
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
  const A = new Float32Array(max * 4), B = new Float32Array(max * 4), C = new Float32Array(max * 4);   // A: x,z,rot,birth  B: vx,vz,life,a0  C: s0,growth,-,-
  B.fill(0); for (let i = 0; i < max; i++) { A[i * 4 + 3] = -1e9; B[i * 4 + 2] = 1; }
  const ia = new THREE.InstancedBufferAttribute(A, 4), ib = new THREE.InstancedBufferAttribute(B, 4), ic = new THREE.InstancedBufferAttribute(C, 4);
  [ia, ib, ic].forEach(a => a.setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('iA', ia); g.setAttribute('iB', ib); g.setAttribute('iC', ic); g.instanceCount = max;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { uT: { value: 0 }, uMap: { value: foamTexture() }, uLight: { value: 1 } },
    vertexShader: `attribute vec4 iA, iB, iC; uniform float uT; varying vec2 vUv; varying float vA;
      void main(){ float age = uT - iA.w; float k = clamp(age/iB.z, 0., 1.);
        float s = iC.x*(1.0 + iC.y*k); float cr = cos(iA.z + age*0.15), sr = sin(iA.z + age*0.15);
        vec2 lp = vec2(position.x*cr - position.z*sr, position.x*sr + position.z*cr)*s;
        vec2 pos = iA.xy + iB.xy*(age - 0.5*age*age/iB.z*0.7);
        vA = iB.w*(1.0-k)*(1.0-k)*smoothstep(0.0,0.08,k)*step(age,iB.z)*step(0.,age); vUv = uv;
        gl_Position = projectionMatrix*viewMatrix*vec4(pos.x+lp.x, 0.035, pos.y+lp.y, 1.0); }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uLight; varying vec2 vUv; varying float vA;
      void main(){ vec4 t = texture2D(uMap, vUv); float a = t.a*vA; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.94,0.97,1.0)*uLight, a); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 2; scene.add(mesh);
  let head = 0;
  return {
    mesh,
    emit(t, x, z, vx, vz, size, growth, life, alpha) {
      const i = head; head = (head + 1) % max;
      A[i * 4] = x; A[i * 4 + 1] = z; A[i * 4 + 2] = Math.random() * 6.28; A[i * 4 + 3] = t;
      B[i * 4] = vx; B[i * 4 + 1] = vz; B[i * 4 + 2] = life; B[i * 4 + 3] = alpha;
      C[i * 4] = size; C[i * 4 + 1] = growth;
      ia.needsUpdate = ib.needsUpdate = ic.needsUpdate = true;
    },
    update(t, light) { mat.uniforms.uT.value = t; mat.uniforms.uLight.value = light; },
  };
}

export function createSplash(scene, max = 600) {
  const P = new Float32Array(max * 3), V = new Float32Array(max * 3), Bt = new Float32Array(max).fill(-1e9);
  const g = new THREE.BufferGeometry();
  const ap = new THREE.BufferAttribute(P, 3), av = new THREE.BufferAttribute(V, 3), ab = new THREE.BufferAttribute(Bt, 1);
  [ap, av, ab].forEach(a => a.setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('position', ap); g.setAttribute('aV', av); g.setAttribute('aB', ab);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uScale: { value: 500 }, uLight: { value: 1 } },
    vertexShader: `attribute vec3 aV; attribute float aB; uniform float uT, uScale; varying float vA;
      void main(){ float age = uT - aB; vec3 p = position + aV*age + vec3(0.,-4.9*age*age,0.);
        vA = (1.0 - smoothstep(0.6, 1.3, age)) * step(0.,age) * step(0., p.y + 0.05);
        vec4 mv = viewMatrix*vec4(p,1.); gl_PointSize = clamp(0.16*uScale/-mv.z, 1., 40.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uLight; varying float vA; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = (1.-smoothstep(.5,1.,r))*vA*0.9; if (a<.01) discard; gl_FragColor = vec4(vec3(.95,.98,1.)*uLight, a); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  let head = 0;
  return {
    pts,
    burst(t, x, y, z, n, power) {
      for (let k = 0; k < n; k++) {
        const i = head; head = (head + 1) % max; const a = Math.random() * 6.28, h = Math.random();
        P[i * 3] = x + (Math.random() - .5) * 0.5; P[i * 3 + 1] = y; P[i * 3 + 2] = z + (Math.random() - .5) * 0.5;
        V[i * 3] = Math.cos(a) * power * (0.3 + h); V[i * 3 + 1] = power * (1.2 + Math.random() * 1.8); V[i * 3 + 2] = Math.sin(a) * power * (0.3 + h);
        Bt[i] = t;
      }
      ap.needsUpdate = av.needsUpdate = ab.needsUpdate = true;
    },
    update(t, scale, light) { mat.uniforms.uT.value = t; mat.uniforms.uScale.value = scale; mat.uniforms.uLight.value = light; },
  };
}
