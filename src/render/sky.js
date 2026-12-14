// Ciel stylisé (dégradé + soleil), brouillard assorti à l'horizon, lumières chaudes/froides selon l'heure, nuages.
import * as THREE from 'three';

export const TOD = {
  matin:   { n: 'Matin',            elev: 20, azim: 105, sun: 0xffd9b0, sunI: 2.7, sky: 0xbcd4f0, ground: 0x8c7d66, hemiI: 0.75, zen: 0x5a8fd8, hor: 0xf4e1c8, fog: 0xe9e0d0, deep: 0x0b4757, shal: 0x2e9c93, expo: 0.95, lamps: 0.2 },
  midi:    { n: 'Midi',             elev: 60, azim: 185, sun: 0xfff3e0, sunI: 3.2, sky: 0xcfe2ff, ground: 0x7f8a6a, hemiI: 0.85, zen: 0x3b7fdc, hor: 0xcde3f3, fog: 0xd3e4f0, deep: 0x094b5d, shal: 0x27a59b, expo: 0.88, lamps: 0.0 },
  soir:    { n: 'Fin d’après-midi', elev: 24, azim: 240, sun: 0xffcf98, sunI: 3.0, sky: 0xbccbe8, ground: 0x907a5e, hemiI: 0.72, zen: 0x4a78cc, hor: 0xf6d6ad, fog: 0xf0dcc0, deep: 0x0c4656, shal: 0x2f948b, expo: 0.95, lamps: 0.3 },
  coucher: { n: 'Coucher de soleil', elev: 6, azim: 282, sun: 0xff9c5c, sunI: 2.4, sky: 0x9d97c4, ground: 0x6c5249, hemiI: 0.6, zen: 0x3a4f98, hor: 0xffa271, fog: 0xe9ab8a, deep: 0x12384c, shal: 0x2d6f80, expo: 1.05, lamps: 3.0 },
  // nuit : la « lumière du soleil » est celle de la lune (froide, faible) ; étoiles ; feux, phares et lampadaires allumés
  nuit:    { n: 'Nuit', night: true, elev: 32, azim: 150, sun: 0xa9bfe6, sunI: 0.6, sky: 0x33476e, ground: 0x12151c, hemiI: 0.55, zen: 0x030712, hor: 0x182640, fog: 0x121c30, deep: 0x03121c, shal: 0x0b2f3c, expo: 1.3, lamps: 4.0 },
};

export function sunDirection(t) {
  const el = t.elev * Math.PI / 180, az = t.azim * Math.PI / 180;
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

function domeMaterial(t, dir) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uZen: { value: new THREE.Color(t.zen) }, uHor: { value: new THREE.Color(t.hor) }, uGround: { value: new THREE.Color(t.hor).multiplyScalar(0.85) }, uSun: { value: dir }, uSunCol: { value: new THREE.Color(t.sun) }, uStars: { value: t.night ? 1 : 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uZen,uHor,uGround,uSun,uSunCol; uniform float uStars; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); float h=d.y;
        vec3 c = mix(uHor, uZen, pow(smoothstep(-0.02, 0.9, h), 0.55));
        c = mix(c, uGround, smoothstep(0.0, -0.25, h));
        float s = max(dot(d,uSun),0.);
        c += uSunCol*(pow(s,1500.)*25. + pow(s,40.)*0.35 + pow(s,4.)*0.12*(1.-smoothstep(0.,0.6,h)));
        if (uStars > 0.) {   // étoiles : une cellule sur ~300 allumée, plus denses en hauteur, éteintes près de la lune
          vec3 q = floor(d*420.); float r = fract(sin(dot(q, vec3(12.9898,78.233,37.719)))*43758.5453);
          float st = step(0.9968, r)*smoothstep(0.03, 0.35, h)*(1.-smoothstep(0.96, 0.995, s));
          c += vec3(0.82,0.88,1.0)*st*(0.35 + 0.9*fract(r*97.13))*uStars*(cameraPosition.y < 0. ? 0.12 : 1.); }   // caméra du reflet (sous l'eau) : étoiles à peine visibles, sinon le clapot les étire en traits
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function createSky(renderer, scene, todKey, quality) {
  const t = TOD[todKey] || TOD.soir, dir = sunDirection(t);
  const group = new THREE.Group(); scene.add(group);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), domeMaterial(t, dir)); dome.renderOrder = -10; dome.frustumCulled = false;
  group.add(dome);
  // carte d'environnement (reflets sur les coques)
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), domeMaterial(t, dir)));
  const pm = new THREE.PMREMGenerator(renderer); const env = pm.fromScene(envScene, 0.04, 0.1, 500).texture; pm.dispose();
  scene.environment = env; scene.environmentIntensity = 0.75;
  scene.fog = new THREE.Fog(t.hor, 220, 1700);
  const hemi = new THREE.HemisphereLight(t.sky, t.ground, t.hemiI); group.add(hemi);
  const sun = new THREE.DirectionalLight(t.sun, t.sunI); sun.castShadow = true;
  const ms = quality === 'eco' ? 2048 : 4096; sun.shadow.mapSize.set(ms, ms);
  const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 600;
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
  group.add(sun, sun.target);
  // nuages : boules aplaties, instanciées, qui dérivent avec le vent
  const puffs = 90, cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: new THREE.Color(t.hor), emissiveIntensity: 0.35, flatShading: false }), puffs);
  cloud.frustumCulled = false; cloud.layers.set(1); group.add(cloud);   // calque 1 : vus par la caméra, pas reflétés (taches sur l'eau)
  const seeds = []; let k = 0;
  for (let c = 0; c < 15; c++) {
    const cx = (Math.random() - 0.5) * 1800, cz = (Math.random() - 0.5) * 1800, cy = 170 + Math.random() * 120, sz = 18 + Math.random() * 22;
    for (let i = 0; i < 6 && k < puffs; i++, k++) seeds.push({ x: cx + (Math.random() - 0.5) * sz * 2.4, z: cz + (Math.random() - 0.5) * sz * 1.2, y: cy + Math.random() * sz * 0.3, s: sz * (0.6 + Math.random() * 0.6) });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc3 = new THREE.Vector3();
  return {
    t, dir, sun, hemi, dome, group, env,
    update(camPos, focus, windTo, windMs, time) {
      dome.position.copy(camPos);
      sun.position.copy(focus).addScaledVector(dir, 250); sun.target.position.copy(focus);
      for (let i = 0; i < seeds.length; i++) {
        const sd = seeds[i], off = time * windMs * 0.6;
        let x = sd.x + windTo.x * off, z = sd.z + windTo.y * off;
        x = ((x + 900) % 1800 + 1800) % 1800 - 900; z = ((z + 900) % 1800 + 1800) % 1800 - 900;
        m4.compose(v.set(focus.x + x, sd.y, focus.z + z), q, sc3.set(sd.s, sd.s * 0.55, sd.s)); cloud.setMatrixAt(i, m4);
      }
      cloud.instanceMatrix.needsUpdate = true;
    },
    dispose() { scene.remove(group); env.dispose(); dome.geometry.dispose(); },
  };
}
