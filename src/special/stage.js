// Socle de rendu commun aux pages de bateaux spéciaux (hors catamaran solaire, qui a son propre code) :
// renderer, scène, caméra, ciel, eau, post-traitement, mousse.
import * as THREE from 'three';
import { createSky } from '../render/sky.js';
import { createWater } from '../render/water.js';
import { createPost } from '../render/post.js';
import { createFoam } from '../render/effects.js';

export function createStage(canvas, { far = 7000, fogNear = 500, fogFar = 4500 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, far); scene.add(camera); camera.layers.enable(1);
  const foam = createFoam(scene); foam.mesh.layers.set(1);
  const dummyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dummyTex.needsUpdate = true;
  const st = { renderer, scene, camera, foam, env: null };
  st.ensureEnv = (tod, q = 'haut') => {
    if (st.env && st.env.tod === tod) return st.env;
    const e = st.env; if (e) { e.sky.dispose(); scene.remove(e.water); e.water.dispose(); e.post.dispose(); }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
    const sky = createSky(renderer, scene, tod, q), t = sky.t; renderer.toneMappingExposure = t.expo;
    const water = createWater(q, renderer.getDrawingBufferSize(new THREE.Vector2())); water.renderOrder = 20; scene.add(water);
    const U = water.material.uniforms;
    U.uSunDir.value.copy(sky.dir); U.uSunCol.value.set(t.sun).multiplyScalar(t.sunI * 0.4); U.uFogCol.value.set(t.hor); U.uFogNear.value = fogNear; U.uFogFar.value = fogFar;
    U.uDeep.value.set(t.deep); U.uShallow.value.set(t.shal); U.uShore.value = dummyTex; U.uShoreRect.value.set(1e7, 1e7, 1, 1);
    const post = createPost(renderer, scene, camera, q); post.setSize(innerWidth, innerHeight); scene.fog.near = fogNear; scene.fog.far = fogFar;
    st.env = { tod, sky, water, post, light: 0.55 + 0.15 * t.sunI }; return st.env;
  };
  st.resize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); const e = st.env; if (!e) return; e.post.setSize(innerWidth, innerHeight); const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); e.water.getRenderTarget().setSize(Math.round(sz.x * e.water.userData.scale), Math.round(sz.y * e.water.userData.scale)); };
  addEventListener('resize', st.resize);
  return st;
}
