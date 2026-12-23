// Écoulement de l'air en 3D sur les voiles : lignes de courant en couleur (dégradé selon la vitesse de l'air, du bleu lent au rouge rapide)
// tracées sur la vraie géométrie des voiles, à trois hauteurs (bas, milieu, haut) de chaque voile en service, avec des particules qui
// suivent ces trajectoires et une étiquette de régime : laminaire, turbulent, décroché, faseye.
//
// Modèle (qualitatif, par tranche horizontale, comme le panneau « vue de dessus » de flow.js mais sur les vraies tranches du gréement) :
//  - vent apparent local de la tranche (vitesse et angle venant de la physique : F.main.secs[k].V / .awa) ;
//  - la circulation de chaque voile (Γ = ½·CL·V·corde, CL de la physique) est répartie sur huit tourbillons le long de la corde, ceux du
//    génois et de la grand-voile s'ajoutent : effet de fente (l'air accélère entre les deux) ;
//  - la voile est une paroi : une trajectoire qui la traverse est ramenée le long de la toile ;
//  - régime selon l'attachement att (physique) : ≥ 0,88 laminaire (lignes lisses, plus rapides sous le vent) ; 0,55-0,88 turbulent (la couche
//    limite se désorganise à partir de la mi-corde, trajectoires qui ondulent) ; < 0,55 décroché (l'écoulement se détache près du guindant,
//    zone d'air mort lente avec tourbillons de recirculation) ; voile qui faseye : l'air passe des deux côtés sans être dévié, battement.
// Les valeurs de turbulence, de décollement et de zone morte sont des choix qualitatifs du jeu, pas des mesures ni de la CFD.
import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { NC, NF } from '../render/sailRig.js';

const D2R = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const SECF = [0.17, 0.5, 0.83];            // hauteurs relatives des trois tranches (mêmes que la physique)
const LINES = 15, STEPS = 78, DS = 0.22, PARTS = 3, NV = 8;
const MAXSEG = 3 * LINES * STEPS + 64;     // une tranche = LINES lignes ; trois tranches
const PAL = [[0.3, 20, 40, 230], [0.7, 0, 170, 255], [1.0, 30, 225, 110], [1.2, 255, 230, 30], [1.5, 255, 40, 20]];
function speedColor(q, out, o = 0) {
  if (q <= PAL[0][0]) { out[o] = PAL[0][1] / 255; out[o + 1] = PAL[0][2] / 255; out[o + 2] = PAL[0][3] / 255; return; }
  for (let i = 1; i < PAL.length; i++) if (q <= PAL[i][0] || i === PAL.length - 1) {
    const a = PAL[i - 1], b = PAL[i], t = clamp((q - a[0]) / (b[0] - a[0]), 0, 1);
    out[o] = (a[1] + (b[1] - a[1]) * t) / 255; out[o + 1] = (a[2] + (b[2] - a[2]) * t) / 255; out[o + 2] = (a[3] + (b[3] - a[3]) * t) / 255; return;
  }
}
const REG = { lam: { t: 'laminaire', c: '#46d678' }, tur: { t: 'turbulent', c: '#ffb13b' }, dec: { t: 'décroché', c: '#ff5b4a' }, fas: { t: 'faseye', c: '#ffe066' } };
const regimeOf = (att, luff) => luff ? 'fas' : att >= 0.88 ? 'lam' : att >= 0.55 ? 'tur' : 'dec';
export const REGIME_LABEL = k => REG[k].t;

function noise(x, z, t, s) {   // bruit lisse, deux composantes dans [-1, 1]
  return [(Math.sin(1.7 * x + 2.3 * z + 4.1 * t + s) + 0.6 * Math.sin(3.1 * x - 2.7 * z + 6.3 * t + 2 * s) + 0.3 * Math.sin(6.3 * x + 5.1 * z + 9.7 * t)) / 1.9,
    (Math.cos(2.1 * x - 1.9 * z + 5.1 * t + 3 * s) + 0.6 * Math.cos(3.7 * x + 3.3 * z - 7.1 * t + s) + 0.3 * Math.cos(5.9 * x - 6.1 * z + 8.3 * t)) / 1.9];
}
function label(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = 'rgba(10,20,32,0.72)'; x.beginPath(); x.roundRect(4, 8, 248, 48, 14); x.fill(); x.fillStyle = color; x.font = '600 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createFlow3d(rig, width = innerWidth, height = innerHeight) {
  const group = new THREE.Group(); group.name = 'flow3d'; group.visible = false;
  const geo = new LineSegmentsGeometry(); geo.setPositions(new Float32Array(MAXSEG * 6)); geo.setColors(new Float32Array(MAXSEG * 6));
  const mat = new LineMaterial({ vertexColors: true, linewidth: 3.2, transparent: true, opacity: 1, depthWrite: false, worldUnits: false });
  mat.resolution.set(width, height);
  const lines = new LineSegments2(geo, mat); lines.frustumCulled = false; lines.renderOrder = 5; group.add(lines);
  const posA = geo.attributes.instanceStart.data.array, colA = geo.attributes.instanceColorStart.data.array, posBuf = geo.attributes.instanceStart.data, colBuf = geo.attributes.instanceColorStart.data;
  // particules : petits points lumineux qui parcourent les lignes
  const dc = document.createElement('canvas'); dc.width = dc.height = 32; const dx = dc.getContext('2d'), gr = dx.createRadialGradient(16, 16, 2, 16, 16, 15); gr.addColorStop(0, '#fff'); gr.addColorStop(0.7, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 32, 32); const dot = new THREE.CanvasTexture(dc);
  const NP = 3 * LINES * PARTS, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  const pm = new THREE.PointsMaterial({ size: 9, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, alphaTest: 0.3, map: dot });
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 6; group.add(pts);
  // étiquettes de régime : une par tranche et par voile
  const tex = {}; for (const k of Object.keys(REG)) tex[k] = label(REG[k].t, REG[k].c);
  const sprites = []; for (let i = 0; i < 9; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.lam, depthTest: false, transparent: true })); sp.scale.set(2.2, 0.55, 1); sp.renderOrder = 10; sp.visible = false; group.add(sp); sprites.push(sp); }
  const trail = new Float32Array(3 * LINES * (STEPS + 1) * 4), tcum = new Float32Array(3 * LINES * (STEPS + 1)), nPts = new Int32Array(3 * LINES);   // x, z, q, y par point ; temps cumulé
  const col = [0, 0, 0];
  let on = false, mats = [rig.main.material, rig.jib.material, rig.spi.material], lastKey = '';

  // extrait la tranche k d'une voile : points de la corde (luff -> chute) dans le repère du gréement
  function section(mesh, k) {
    const j = Math.round(SECF[k] * NF), a = mesh.geometry.attributes.position.array, P = [];
    let y = 0; for (let i = 0; i <= NC; i++) { const o = (j * (NC + 1) + i) * 3; P.push([a[o], a[o + 2]]); y += a[o + 1]; }
    return { P, y: y / (NC + 1) };
  }
  // une voile à une hauteur : corde, tourbillons (circulation), diagnostic
  function build(sail, k, u) {
    const { P, y } = section(sail.mesh, k), d = sail.diag(k), n = P.length, a = P[0], b = P[n - 1];
    const cx = b[0] - a[0], cz = b[1] - a[1], chord = Math.hypot(cx, cz) || 1e-3, tx = cx / chord, tz = cz / chord;
    // côté sous le vent : normale qui regarde vers où va l'air
    let nx = -tz, nz = tx; if (nx * u[0] + nz * u[1] < 0) { nx = -nx; nz = -nz; }
    const sg = Math.sign(nx * u[1] - nz * u[0]) || 1;                       // sens de rotation qui accélère l'air côté sous le vent
    const CL = clamp(d.CL, -0.2, 1.7) * (d.luff ? 0.15 : 1), G = 0.5 * CL * d.V * chord * 1.6 * sg / NV;
    const vs = []; for (let i = 0; i < NV; i++) { const p = P[Math.round(i * (n - 1) / (NV - 1))]; vs.push([p[0], p[1], G]); }
    return { P, y, d, chord, tx, tz, nx, nz, vs, sg, G, reg: regimeOf(d.att, d.luff), a };
  }
  // vitesse de l'air au point (x, z) : vent apparent + induits des tourbillons + turbulence / zone morte de chaque voile ; renvoie [vx, vz, intensité de la turbulence]
  function field(x, z, u, V, S, T, out) {
    let vx = u[0] * V, vz = u[1] * V;
    for (const s of S) for (const v of s.vs) { const dx = x - v[0], dz = z - v[1], r2 = dx * dx + dz * dz + 0.06; vx += -v[2] * dz / (2 * Math.PI * r2); vz += v[2] * dx / (2 * Math.PI * r2); }
    let slow = 1, tur = 0;
    for (const s of S) {
      const att = s.d.att, dx = x - s.a[0], dz = z - s.a[1], sc = (dx * s.tx + dz * s.tz) / s.chord, dl = dx * s.nx + dz * s.nz;   // abscisse sur la corde, distance côté sous le vent
      let xs, I, depth, dead = 0;
      if (s.d.luff) { xs = 0.0; I = 0.9; depth = 1.5; }
      else if (att < 0.55) { xs = 0.1 + 0.55 * att; I = 1.0; depth = 0.8 + 1.4 * (sc - xs > 0 ? Math.min(1, (sc - xs) * 1.1) : 0); dead = 1; }
      else if (att < 0.88) { xs = 0.5; I = (0.88 - att) / 0.33; depth = 0.5 + 0.9 * Math.max(0, sc - xs); }
      else continue;
      if (sc < xs - 0.05 || sc > 1.9) continue;
      const wake = sstep(xs - 0.05, xs + 0.15, sc) * (1 - sstep(1.0, 1.9, sc)) * (dl > -0.3 && dl < depth + 0.25 ? 1 - sstep(depth - 0.2, depth + 0.25, dl) : 0) * (dl < 0 ? 1 - sstep(-0.3, 0, -dl) * 0 : 1);
      if (wake <= 0) continue;
      const nz2 = noise(x, z, T, s.sg * 7 + (s.d.att * 13)), amp = V * (dead ? 1.3 : 0.8) * I * wake;
      vx += nz2[0] * amp; vz += nz2[1] * amp; tur = Math.max(tur, I * wake);
      if (dead) slow = Math.min(slow, 1 - 0.75 * wake);
      // recirculation : un tourbillon fluctuant d'air mort, de sens inverse à la circulation de la voile
      if (dead) { const e = 0.35 + 0.15 * Math.sin(T * 2.1 + s.sg), ex = s.a[0] + s.tx * s.chord * (0.55 + 0.25 * Math.sin(T * 1.3)) + s.nx * e, ez = s.a[1] + s.tz * s.chord * (0.55 + 0.25 * Math.sin(T * 1.3)) + s.nz * e, rx = x - ex, rz = z - ez, r2 = rx * rx + rz * rz + 0.12, ge = -s.G * NV * 0.9;
        vx += -ge * rz / (2 * Math.PI * r2); vz += ge * rx / (2 * Math.PI * r2); }
    }
    out[0] = vx * slow; out[1] = vz * slow; out[2] = tur; return out;
  }
  function crossing(ax, az, bx, bz, S) {   // le pas a→b traverse-t-il la toile d'une voile ? renvoie la tangente de la toile
    for (const s of S) for (let i = 0; i < s.P.length - 1; i++) {
      const p = s.P[i], q = s.P[i + 1], d1x = bx - ax, d1z = bz - az, d2x = q[0] - p[0], d2z = q[1] - p[1], den = d1x * d2z - d1z * d2x;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((p[0] - ax) * d2z - (p[1] - az) * d2x) / den, w = ((p[0] - ax) * d1z - (p[1] - az) * d1x) / den;
      if (t >= 0 && t <= 1 && w >= 0 && w <= 1 && !s.d.luff) return [d2x, d2z];
    }
    return null;
  }
  const vel = [0, 0, 0];
  function trace(x0, z0, u, V, S, T, slot) {   // renvoie le nombre de points écrits à partir de slot
    let x = x0, z = z0, tc = 0, o = slot * (STEPS + 1) * 4, i = 0;
    for (; i <= STEPS; i++) {
      field(x, z, u, V, S, T, vel); const sp = Math.hypot(vel[0], vel[1]) || 1e-3, q = sp / V;
      trail[o + i * 4] = x; trail[o + i * 4 + 1] = z; trail[o + i * 4 + 2] = q; trail[o + i * 4 + 3] = vel[2]; tcum[slot * (STEPS + 1) + i] = tc;
      if (i === STEPS) break;
      let dx = vel[0] / sp * DS, dz = vel[1] / sp * DS, nx = x + dx, nz = z + dz;
      const h = crossing(x, z, nx, nz, S); if (h) { const tl = Math.hypot(h[0], h[1]) || 1, tx = h[0] / tl, tz = h[1] / tl, al = dx * tx + dz * tz; nx = x + tx * al * 0.9 + tx * 0.02; nz = z + tz * al * 0.9 + tz * 0.02; }
      x = nx; z = nz; tc += DS / Math.max(sp, 1); 
    }
    return i + 1;
  }

  function setMats(show) {
    if (show === on) return; on = show;
    for (const m of mats) { m.transparent = show; m.opacity = show ? 0.42 : 1; m.depthWrite = !show; m.needsUpdate = true; }
    group.visible = show;
  }
  return {
    group, get on() { return on; },
    resize(w, h) { mat.resolution.set(w, h); },
    // show : afficher ou non ; F : résultat de sailForces ; spiOn : spinnaker en service ; T : temps (s)
    update(show, F, spiOn, T) {
      setMats(show && !!F); if (!on || !F) return;
      const sails = [];
      if (F.main) sails.push({ kind: 'main', mesh: rig.main, diag: k => F.main.secs[k] });
      if (!spiOn && F.jib) sails.push({ kind: 'jib', mesh: rig.jib, diag: k => F.jib.secs[k] });
      if (spiOn && F.spi) { const sp = F.spi, att = sp.state === 'ok' ? (sp.E > 0.7 ? 0.95 : 0.8) : sp.state === 'colle' ? 0.9 : 0.35;
        sails.push({ kind: 'spi', mesh: rig.spi, diag: () => ({ CL: sp.CL, att, luff: sp.state === 'colle', V: sp.V, awa: sp.awa }) }); }
      let nSeg = 0, nPart = 0, si = 0; const keys = [];
      for (let k = 0; k < 3; k++) {
        const ref = sails[0].diag(k), beta = ref.awa * D2R, u = [-Math.cos(beta), -Math.sin(beta)], V = Math.max(1.5, ref.V);
        const S = sails.map(s => build(s, k, u));
        // lignes de départ : alignées sur un segment perpendiculaire au vent, en amont de l'ensemble des voiles
        let cx = 0, cz = 0, cnt = 0, lo = 1e9, hi = -1e9; const px = -u[1], pz = u[0];
        for (const s of S) for (const p of s.P) { cx += p[0]; cz += p[1]; cnt++; const lat = p[0] * px + p[1] * pz; lo = Math.min(lo, lat); hi = Math.max(hi, lat); }
        cx /= cnt; cz /= cnt; const lat0 = cx * px + cz * pz; lo = Math.min(lo, lat0) - 0.9; hi = Math.max(hi, lat0) + 0.9;
        const y = S.reduce((a, s) => a + s.y, 0) / S.length, up = 6.5;
        for (let l = 0; l < LINES; l++) {
          const slot = k * LINES + l, off = lo + (hi - lo) * (l + 0.5) / LINES, sx = cx - u[0] * up + px * (off - lat0), sz = cz - u[1] * up + pz * (off - lat0);
          nPts[slot] = trace(sx, sz, u, V, S, T, slot);
          const o = slot * (STEPS + 1) * 4;
          for (let i = 0; i < nPts[slot] - 1 && nSeg < MAXSEG; i++) {
            const a = o + i * 4, b = a + 4, w = nSeg * 6;
            posA[w] = trail[a]; posA[w + 1] = y; posA[w + 2] = trail[a + 1]; posA[w + 3] = trail[b]; posA[w + 4] = y; posA[w + 5] = trail[b + 1];
            speedColor(trail[a + 2], colA, w); speedColor(trail[b + 2], colA, w + 3); nSeg++;
          }
          // particules : trois par ligne, avec le temps réel ralenti pour qu'on suive le mouvement
          const tot = tcum[slot * (STEPS + 1) + nPts[slot] - 1] || 1;
          for (let p = 0; p < PARTS; p++) {
            const tt = ((T * 0.55 + l * 0.173 + p / PARTS) % 1) * tot; let i = 0; while (i < nPts[slot] - 2 && tcum[slot * (STEPS + 1) + i + 1] < tt) i++;
            const t0 = tcum[slot * (STEPS + 1) + i], t1 = tcum[slot * (STEPS + 1) + i + 1], f = t1 > t0 ? clamp((tt - t0) / (t1 - t0), 0, 1) : 0, a = o + i * 4, b = a + 4;
            const w = nPart * 3; pg.attributes.position.array[w] = trail[a] + (trail[b] - trail[a]) * f; pg.attributes.position.array[w + 1] = y + 0.02; pg.attributes.position.array[w + 2] = trail[a + 1] + (trail[b + 1] - trail[a + 1]) * f;
            speedColor(trail[a + 2] + (trail[b + 2] - trail[a + 2]) * f, col, 0); pg.attributes.color.array[w] = Math.min(1, col[0] * 1.25 + 0.15); pg.attributes.color.array[w + 1] = Math.min(1, col[1] * 1.25 + 0.15); pg.attributes.color.array[w + 2] = Math.min(1, col[2] * 1.25 + 0.15); nPart++;
          }
        }
        // étiquettes de régime au bord de fuite
        S.forEach((s, j) => {
          const sp = sprites[si++], e = s.P[s.P.length - 1]; sp.visible = true; sp.material.map = tex[s.reg]; sp.position.set(e[0] - 0.9, s.y + 0.28, e[1] + s.nz * 0.5); keys.push(sails[j].kind + k + s.reg);
        });
      }
      for (; si < sprites.length; si++) sprites[si].visible = false;
      geo.instanceCount = nSeg; posBuf.needsUpdate = true; colBuf.needsUpdate = true; pg.setDrawRange(0, nPart); pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
      // description des régimes, pour le panneau
      const out = {}; sails.forEach(s => { out[s.kind] = [2, 1, 0].map(k => regimeOf(s.diag(k).att, s.diag(k).luff)); });   // haut, milieu, bas
      return out;
    },
    dispose() { geo.dispose(); mat.dispose(); pg.dispose(); pm.dispose(); for (const t of Object.values(tex)) t.dispose(); for (const sp of sprites) sp.material.dispose(); },
  };
}
