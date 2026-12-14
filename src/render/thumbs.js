// Vignettes des bateaux pour le menu : chaque modèle 3D est rendu une fois hors écran, en trois-quarts avant,
// puis copié dans un <canvas> 2D. Fond transparent : le dégradé ciel / mer est en CSS.
// Éclairage propre (indépendant de l'heure choisie) : lumière du jour neutre, ligne de flottaison nette.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const DIR = new THREE.Vector3(0.80, 0.42, 0.68).normalize();   // direction caméra -> bateau : devant (+x), au-dessus, tribord (+z)

// rond d'eau sous la coque : ombre douce et un anneau d'écume, dessinés dans une texture
function waterDisc() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  let r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, 'rgba(8,48,66,0.60)'); r.addColorStop(0.55, 'rgba(8,48,66,0.42)'); r.addColorStop(1, 'rgba(8,48,66,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 78, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 2; g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createThumbs(renderer, { W = 420, H = 300 } = {}) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment(); scene.environment = pm.fromScene(envScene, 0.04).texture; scene.environmentIntensity = 0.7; pm.dispose();
  envScene.traverse(o => { o.geometry && o.geometry.dispose(); });
  scene.add(new THREE.HemisphereLight(0xe3f0fa, 0x4b8ea3, 1.0));
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.4); sun.position.set(0.6, 1.0, -0.5); scene.add(sun);
  const discTex = waterDisc(), discMat = new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), discMat); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.01; scene.add(disc);
  const cam = new THREE.PerspectiveCamera(26, W / H, 0.5, 600);
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const buf = new Uint8Array(W * H * 4), clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];

  // sommets réels du modèle (repère monde), limités en hauteur : le haut d'un mât de voilier sort de l'image
  function points(model, yCap) {
    model.updateMatrixWorld(true); const pts = [], v = new THREE.Vector3();
    model.traverse(o => {
      const pos = o.isMesh && o.geometry && o.geometry.attributes.position; if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 4000));
      for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (v.y >= 0 && v.y <= yCap) pts.push(v.clone()); }
    });
    return pts;
  }
  function frame(model) {
    const box = new THREE.Box3().setFromObject(model), ctr = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    const pts = points(model, 0.55 * sz.x), tgt = new THREE.Vector3(ctr.x, Math.min(box.max.y, 0.55 * sz.x) / 2, ctr.z);
    const ext = d => {   // étendue à l'écran (coordonnées normalisées) pour une distance d
      cam.clearViewOffset(); cam.position.copy(tgt).addScaledVector(DIR, d); cam.lookAt(tgt); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const p = new THREE.Vector3();
      for (const q of pts) { p.copy(q).project(cam); if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
      return { x0, x1, y0, y1 };
    };
    let lo = 1, hi = 800; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2, e = ext(m); if ((e.x1 - e.x0) / 2 < 0.88 && (e.y1 - e.y0) / 2 < 0.86) hi = m; else lo = m; }
    const e = ext(hi);
    cam.setViewOffset(W, H, ((e.x0 + e.x1) / 2) * W / 2, -((e.y0 + e.y1) / 2) * H / 2, W, H);   // recentre le bateau dans l'image
    return { ctr, sz };
  }

  // model : THREE.Group du bateau (x = avant, y = haut, z = tribord), flottaison à y = 0. Renvoie un <canvas> 2D.
  function render(model) {
    scene.add(model);
    const { ctr, sz } = frame(model);
    disc.position.x = ctr.x; disc.position.z = ctr.z; disc.scale.set(Math.max(sz.x, sz.z) * 1.7, Math.max(sz.x, sz.z) * 1.7, 1);
    const prevRT = renderer.getRenderTarget(), prevCol = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevClip = renderer.clippingPlanes;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clippingPlanes = clip;   // la coque s'arrête à la flottaison
    renderer.clear(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    renderer.clippingPlanes = prevClip; renderer.setRenderTarget(prevRT); renderer.setClearColor(prevCol, prevA);
    scene.remove(model);
    // recopie en 2D : retourne verticalement et repasse de « prémultiplié » à « droit » (bords antialiasés propres)
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) { const s = (H - 1 - y) * W * 4, o = y * W * 4;
      for (let x = 0; x < W * 4; x += 4) { const a = buf[s + x + 3]; if (!a) continue; const k = 255 / a; d[o + x] = Math.min(255, buf[s + x] * k); d[o + x + 1] = Math.min(255, buf[s + x + 1] * k); d[o + x + 2] = Math.min(255, buf[s + x + 2] * k); d[o + x + 3] = a; } }
    ctx.putImageData(img, 0, 0); return cv;
  }
  function dispose() { rt.dispose(); discTex.dispose(); discMat.dispose(); disc.geometry.dispose(); scene.environment && scene.environment.dispose(); }
  return { render, dispose };
}
