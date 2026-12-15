// Regroupe beaucoup de petites géométries colorées en UNE seule (couleurs par sommet) : peu d'appels de dessin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
export function mat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}
export function matDir(a, b, r) { // cylindre unitaire (hauteur 1, centré) étiré de a vers b
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r));
}

// décalage en X appliqué à tout ce qui est ajouté (décor d'un second port dans la baie) ; 0 en temps normal
export const batchOx = { v: 0 };
export class Batch {
  constructor({ uv = false, extra = [] } = {}) { this.list = []; this.uv = uv; this.extra = extra; }
  // color : couleur unie, ou fonction (x, y, z) => THREE.Color pour colorer par sommet
  add(geo, color, m, extras = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    if (batchOx.v) g.translate(batchOx.v, 0, 0);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(this.uv && k === 'uv') && !this.extra.includes(k)) g.deleteAttribute(k);
    g.clearGroups(); g.morphAttributes = {};
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (this.uv && !g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    for (const k of this.extra) if (!g.attributes[k]) {
      const f = extras[k], a = new Float32Array(n), P = g.attributes.position;
      for (let i = 0; i < n; i++) a[i] = typeof f === 'function' ? f(P.getX(i), P.getY(i), P.getZ(i)) : (f ?? 0);
      g.setAttribute(k, new THREE.BufferAttribute(a, 1));
    }
    if (!g.attributes.color) {
      const col = new Float32Array(n * 3), P = g.attributes.position, tmp = new THREE.Color();
      const fixed = typeof color === 'function' ? null : (color instanceof THREE.Color ? color : tmp.set(color)).clone();
      for (let i = 0; i < n; i++) {
        const c = fixed || color(P.getX(i), P.getY(i), P.getZ(i));
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    this.list.push(g); return g;
  }
  geometry() { return this.list.length ? mergeGeometries(this.list, false) : null; }
  build(material, { cast = true, receive = true } = {}) {
    const g = this.geometry(); if (!g) return null;
    const m = new THREE.Mesh(g, material); m.castShadow = cast; m.receiveShadow = receive; return m;
  }
}
