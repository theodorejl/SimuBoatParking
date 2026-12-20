// SeaZen en multijoueur : 1 à 4 bateaux dans la même partie, écran partagé, une manette (téléphone) par joueur.
// Le Mac garde toute la physique ; les téléphones n'envoient que leurs boutons (voir src/multi/link.js et tools/lan-plugin.mjs).
// Deux parties : « Course » (une vingtaine de portes, slaloms et lignes droites, ≈ 2 min) et « Vomitomag »
// (deux minutes de boucle dans une grosse houle ; celui dont Magali vomit le moins gagne).
import * as THREE from 'three';
import qrcode from 'qrcode-generator';
import { createWind, updateWind, windAt, windVector } from '../physics/wind.js';
import { waveSet, waveHeight } from '../physics/wave.js';
import { SOLAR_BOAT as P, RIB_BOAT, createSolarState, stepSolar, withPower, resistance, KN, bestTrim } from '../physics/solar.js';
import { TOD } from '../render/sky.js';
import { setWaves } from '../render/water.js';
import { FloatMotion } from '../render/float.js';
import { createSolarCatModel } from '../render/solarCat.js';
import { createRibModel } from '../render/ribModel.js';
import { BOATS } from '../physics/boats.js';
import { connect, SLOTS } from '../multi/link.js';
import { sinuous, loop, crossing } from '../multi/courses.js';
import { createMagali } from './magali.js';
import { vomitSound, hitSound, sinkSound, unlockAudio } from './vomitSound.js';
import { sharedSolarSound } from './solarSound.js';
import { createFx } from './fx.js';
import { contact } from '../multi/contact.js';
import { createVomitFx } from './vomitFx.js';
import './multi.css';

const R = Math.random, rr = (a, b) => a + R() * (b - a);
const D2R = Math.PI / 180, DT = 1 / 120, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const fr = (x, d = 1) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',');
const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const mulberry32 = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const MODES = {
  course: { nom: 'Course', d: 'Une vingtaine de portes à franchir dans l\'ordre : slaloms serrés, lignes droites à fond. Le plus rapide gagne.', wkn: 8, wave: 20, wdir: 200, cap: 240 },
  magali: { nom: 'Vomitomag', d: 'Un petit tour de 800 m (≈ 2 min) dans une grosse houle, avec Magali à l\'étrave. Celui dont Magali vomit le moins gagne ; à égalité, le plus rapide.', wkn: 16, wave: 110, wdir: 200, cap: 240 },
};
const HP = 5;   // coque : cinq touches et le bateau coule
const BOOST = 1.3, LOCAL = { st: 0, a: false, r: false };

export function createMulti(ctx) {
  const { stage } = ctx, { renderer, scene, foam } = stage, $ = id => document.getElementById(id);
  const link = connect('game');
  let M = null, roster = [], active = false, lobbyOpen = false, nbr = 2, mode = 'course', url = '', alts = [], motor = 1100, foils = false;
  const pads = new Map();            // place → dernier état reçu de la manette
  const kb = { st: 0, a: false, r: false, cut: 0, view: 0 };
  const root = document.createElement('div'); root.id = 'mroot'; root.hidden = true; document.body.appendChild(root);
  const lobby = document.createElement('div'); lobby.id = 'mlobby'; lobby.hidden = true; document.body.appendChild(lobby);

  // ---------- messages des manettes ----------
  if (link) link.on(m => {
    if (m.t === 'roster') { roster = m.pads || []; if (lobbyOpen) drawLobby(); }
    else if (m.t === 'in' && m.slot != null) {   // les places du serveur partent de 0
      const p = pads.get(m.slot) || { cut: m.cut | 0, v: m.v | 0, boost: m.boost | 0, rib: m.rib | 0 };
      p.st = m.st | 0; p.a = !!m.a; p.r = !!m.r; p.at = performance.now(); pads.set(m.slot, p);
      if (M) { const pl = M.players[m.slot]; if (pl) padEvents(pl, p, m); }
      p.cut = m.cut | 0; p.v = m.v | 0; p.boost = m.boost | 0; p.rib = m.rib | 0;
    }
  });
  const ribP = () => ({ ...RIB_BOAT, pMax: P.pMax, hull: RIB_BOAT, foil: false });
  function swapRib(pl) {   // code secret (manette) : le catamaran est remplacé par le semi-rigide de 10 m, avec sa propre carène
    if (pl.rib || !M) return; pl.rib = true;
    for (const c of [...pl.tilt.children]) if (!c.userData.keep) c.visible = false;   // Magali (et son vomi) restent à bord
    const rm = createRibModel(BOATS.find(b => b.id === 'rib10'), { dynamic: true }), ud = rm.userData;
    const flag = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(pl.slot.c) })); flag.position.copy(ud.anchors.mast).add(new THREE.Vector3(0, -0.5, 0)); rm.add(flag);   // couleur du joueur
    pl.tilt.add(rm); pl.ribModel = rm; pl.ud = { L: 10, zc: 1.25, anchors: ud.anchors, animate() {} };
    pl.pp = pl.boosted ? withPower(ribP(), BOOST) : ribP();
  }
  function padEvents(pl, p, m) {
    if ((m.cut | 0) !== p.cut) pl.cut = true;
    if ((m.v | 0) !== p.v) pl.view = clamp(m.v | 0, 0, M.mode === 'magali' ? 5 : 3);
    if ((m.boost | 0) !== p.boost && !pl.boosted) { pl.boosted = true; pl.pp = withPower(pl.rib ? ribP() : P, BOOST); }
    if ((m.rib | 0) !== p.rib) swapRib(pl);   // code secret : +30 % de puissance jusqu'à la fin, sans message
  }
  // une manette qui tient un bouton parle 10 fois par seconde, une manette au repos une fois par seconde :
  // boutons relâchés après 0,7 s de silence, gaz coupés (une seule fois) après 2,5 s ; elle les retrouve en revenant
  const input = pl => {
    const p = pads.get(pl.i), age = p ? performance.now() - p.at : 1e9;
    if (age < 2500) { pl.stale = false; return age < 700 ? p : LOCAL; }
    if (p && !pl.stale) { pl.stale = true; pl.cut = true; }
    return pl.i === 0 ? { st: kb.st, a: kb.a, r: kb.r } : LOCAL;
  };
  const toPad = (slot, o) => link && link.send({ t: 'toPad', slot, ...o });

  // ---------- clavier : joueur 1 (flèches, 1 à 4, Espace) ----------
  const kd = e => {
    if (!active || !M) return; const k = e.key.toLowerCase(), c = e.code;
    if (k === 'arrowleft') kb.st = -1; else if (k === 'arrowright') kb.st = 1; else if (k === 'arrowup') kb.a = true; else if (k === 'arrowdown') kb.r = true;
    else if (k === ' ') { kb.cut = 1; M.players[0].cut = true; } else if (/^Digit[1-4]$|^Numpad[1-4]$/.test(c)) M.players[0].view = +c.slice(-1) - 1;
    else if (k === 'v') M.players[0].viewNext = true; else if (k === 'p') M.paused = !M.paused; else if (k === 'escape' || k === 'm') exit();
    if (/^arrow| /.test(k)) e.preventDefault();
  };
  const ku = e => { const k = e.key.toLowerCase(); if (k === 'arrowleft' && kb.st < 0) kb.st = 0; else if (k === 'arrowright' && kb.st > 0) kb.st = 0; else if (k === 'arrowup') kb.a = false; else if (k === 'arrowdown') kb.r = false; };
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  // ---------- salon : choix du nombre de joueurs et de la partie, QR code, manettes connectées ----------
  async function openLobby() {
    if (!link) return; lobbyOpen = true; lobby.hidden = false; link.send({ t: 'prune' }); drawLobby();
    try { const r = await (await fetch('/__lan')).json(); const ip = (r.ips && r.ips[0]) || location.hostname; alts = (r.ips || []).slice(1); url = `http://${ip}:${r.port || location.port}/manette.html`; } catch { url = `${location.origin}/manette.html`; }
    drawLobby();
  }
  function closeLobby() { lobbyOpen = false; lobby.hidden = true; }
  function drawLobby() {
    let qr = ''; if (url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }
    const on = n => roster.some(p => p.slot === n - 1 && p.online);
    lobby.innerHTML = `<div class="card glass"><a class="back" href="#" id="mBack">← Retour au menu</a><h1>Multijoueur</h1>
      <div class="mcols"><div>
        <h2>Joueurs</h2><div class="opts eight" id="mN">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<button class="opt${nbr === n ? ' on' : ''}" data-n="${n}"><b>${n}</b><span>${n === 1 ? 'seul' : 'écran partagé'}</span></button>`).join('')}</div>
        <h2>Moteur</h2><div class="opts" id="mK">${[[1100, '1 100 kW', 'le plus puissant du SeaZen (1 500 ch), jusqu\'à ≈ 90 nd'], [50, '50 kW', 'la base du jeu, 20 nd']].map(([v, t, d]) => `<button class="opt${motor === v ? ' on' : ''}" data-k="${v}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>
        <h2>Foils</h2><div class="opts" id="mF">${[[false, 'Sans foils', 'sur les coques'], [true, 'Avec foils', 'vol à ≈ 1 m au-dessus de 17 nd']].map(([v, t, d]) => `<button class="opt${foils === v ? ' on' : ''}" data-f="${v}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>
        <h2>Partie</h2><div class="opts" id="mM">${Object.entries(MODES).map(([k, o]) => `<button class="opt${mode === k ? ' on' : ''}" data-m="${k}"><b>${o.nom}</b><span>${o.d}</span></button>`).join('')}</div>
        <h2>Manettes</h2><ul class="mslots">${SLOTS.slice(0, nbr).map(s => `<li><i style="background:${s.c}"></i><b>Joueur ${s.n} · ${s.nom}</b><span class="${on(s.n) ? 'ok' : ''}">${on(s.n) ? 'manette connectée' : s.n === 1 ? 'clavier (flèches, 1 à 4, Espace) ou manette' : 'en attente de la manette'}</span></li>`).join('')}</ul>
      </div><div class="mqr"><h2>Sur chaque téléphone</h2><div class="qr">${qr}</div><p class="mini">Téléphone et Mac sur le même Wi-Fi. Scannez le code, ou ouvrez<br><b>${url ? url.replace('http://', '') : '…'}</b>${alts.length ? `<br>Si la page ne s'ouvre pas, essayez ${alts.map(a => a + ':' + (url.split(':')[2] || '').split('/')[0]).join(' ou ')}.` : ''}</p></div></div>
      <div class="actions"><button class="btn go" id="mGo">Appareiller à ${nbr} joueur${nbr > 1 ? 's' : ''}</button></div>
      <p class="mini">Aucune application à installer. Les téléphones se branchent par le Wi-Fi local, rien ne sort de la maison. Chaque joueur garde la couleur de sa manette.</p></div>`;
    lobby.querySelectorAll('#mN .opt').forEach(b => b.onclick = () => { nbr = +b.dataset.n; drawLobby(); });
    lobby.querySelectorAll('#mK .opt').forEach(b => b.onclick = () => { motor = +b.dataset.k; drawLobby(); });
    lobby.querySelectorAll('#mF .opt').forEach(b => b.onclick = () => { foils = b.dataset.f === 'true'; drawLobby(); });
    lobby.querySelectorAll('#mM .opt').forEach(b => b.onclick = () => { mode = b.dataset.m; drawLobby(); });
    $('mBack').onclick = e => { e.preventDefault(); closeLobby(); ctx.onExit(); };
    $('mGo').onclick = () => { unlockAudio(); sharedSolarSound().unlock(); start(); };
  }

  // ---------- partie ----------
  const SHARE = { h: 0.6 };
  async function start() {
    { const go = $('mGo'); if (go) { go.disabled = true; go.textContent = 'Préparation…'; } }   // le salon reste affiché jusqu'à la première image du jeu : plus de flash de menu ou de HUD sans décor
    const world = await ctx.ensureWorld(); ctx.beginMulti(); stop(true);
    const cfg = MODES[mode], ENV = stage.ensureEnv('midi'); stage.resize();
    const U = ENV.water.material.uniforms; U.uShore.value = world.shore.tex; U.uShoreRect.value.copy(world.shore.rect);
    P.pMax = motor; P.foil = foils; ENV.sky.sun.castShadow = nbr < 3;   // à 3 et 4 vues, pas d'ombres portées : sinon moins de 30 images/s
    const K = motor >= 500 && mode === 'course' ? 3 : 1, course = mode === 'course' ? sinuous(300, -300, K) : loop(900, -300, 130), ws = waveSet(cfg.wdir, cfg.wkn, cfg.wave); setWaves(ENV.water, ws);
    const wind = createWind({ fromDeg: cfg.wdir, kn: cfg.wkn, gustPct: 20, shiftDeg: 6 }, mulberry32(20261216)); updateWind(wind, 0.01);
    const gm = buildGates(course), starts = course.starts(nbr), players = [];
    for (let i = 0; i < nbr; i++) {
      const sl = SLOTS[i], model = createSolarCatModel({ foils, bulwark: new THREE.Color(sl.c).getHex() }), boat = new THREE.Group(); boat.add(model); scene.add(boat);
      const st = starts[i], pl = { i, slot: sl, model, boat, tilt: model.userData.tilt, float: new FloatMotion(P.L, P.B, { Th: 1.6, Tr: 1.8, Tp: 1.7, zeta: 0.45 }), s: createSolarState(st.x, st.y, st.h, P.battery), pp: P,
        next: 0, cnt: 0, times: [], fin: null, view: 0, chaseYaw: st.h, cam: new THREE.PerspectiveCamera(50, 1, 0.1, 7000), thrSet: null, cut: false, viewNext: false, boosted: false, emitT: 0,
        vom: 0, nau: 0, q: 0, vz0: 0, azF: 0, rotF: 0, latF: 0, nauSum: 0, cool: 0, gap: 0,
        start: st, hp: HP, hits: 0, sinks: 0, sink: 0, prot: 0, hitCd: 0, shake: 0, hitT: 0, smokeAcc: 0, emberAcc: 0 };
      pl.cam.layers.enable(1); scene.add(pl.cam);
      if (mode === 'magali') pl.magali = createMagali(model.userData);
      players.push(pl);
    }
    {   // préchauffage du semi-rigide (code secret) : géométries et shaders compilés ici, derrière le salon, pour que le changement de bateau ne fige pas le jeu
      const rm = createRibModel(BOATS.find(b => b.id === 'rib10'), { dynamic: true }); rm.position.set(0, -50, 0); scene.add(rm);
      try { renderer.compile(scene, players[0].cam); } catch {} scene.remove(rm); rm.traverse(o => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) { /* géométries mises en cache par le modèle : conservées */ } });
      resistance(9, 0, ribP());
    }
    M = { mode, cfg, world, ENV, course, gm, ws, wind, players, fx: createFx(scene), t: 0, T: 0, acc: 0, phase: 'count', count: 3.6, done: false, paused: false, cap: cfg.cap * (K > 1 ? 1.3 : 1), hudT: 0 };
    active = true; root.hidden = true; M.first = true; layout(); buildHud(); players.forEach(pl => toPad(pl.i, { phase: 'count', mode, nbr, nom: MODES[mode].nom }));
    if (ctx.onStart) ctx.onStart();
  }
  function buildGates(course) {
    const grp = new THREE.Group(), list = [], mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
    const bgeo = new THREE.CylinderGeometry(0.6, 0.95, 2.2, 10), tgeo = new THREE.ConeGeometry(0.6, 2.2, 10), egeo = new THREE.CylinderGeometry(0.8, 1.3, 140, 14, 1, true), cgeo = new THREE.CylinderGeometry(0.1, 0.14, 140, 8, 1, true);
    course.gates.forEach((g, i) => {
      const sides = [[g.p, 0xd9442b], [g.q, 0x2f9d7e]].map(([pt, col]) => {
        const b = new THREE.Group(), body = new THREE.Mesh(bgeo, mat(col)); body.position.y = 0.8; b.add(body);
        const top = new THREE.Mesh(tgeo, mat(0xf2f2ee)); top.position.y = 3; b.add(top);
        const lm = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending });
        const beam = new THREE.Mesh(egeo, lm(col === 0xd9442b ? 0xff5a3c : 0x3cff9a, 0.3)); beam.position.y = 70; b.add(beam);   // faisceau lumineux : halo large + cœur fin, rouge à bâbord, vert à tribord
        const core = new THREE.Mesh(cgeo, lm(0xffffff, 0.9)); core.position.y = 70; b.add(core);
        b.position.set(pt.x, 0, pt.y); grp.add(b); return { b, body, beam, core, col };
      });
      list.push({ g, sides, i });
    });
    scene.add(grp); return { grp, list, bgeo, tgeo, egeo, cgeo };
  }
  function stop(keepLobby) {
    if (!M) { active = false; return; }
    for (const pl of M.players) { scene.remove(pl.boat); scene.remove(pl.cam); pl.model.traverse(o => { o.geometry && o.geometry.dispose(); }); }
    M.fx.dispose(); scene.remove(M.gm.grp); M.gm.grp.traverse(o => { o.material && o.material.dispose && o.material.dispose(); }); M.gm.bgeo.dispose(); M.gm.tgeo.dispose(); M.gm.egeo.dispose(); M.gm.cgeo.dispose();
    M = null; active = false; stage.resize(); root.hidden = true; root.innerHTML = ''; for (const k of Object.keys(kb)) kb[k] = typeof kb[k] === 'boolean' ? false : 0;
  }
  function exit() { const had = !!M; stop(); if (had) ctx.onExit(); }

  // ---------- disposition de l'écran ----------
  function rects(n) {   // cases : 1 ; 2 côte à côte ; 2×2 ; 3×2 ; 4×2. Case libre après le dernier joueur : classement
    const W = innerWidth, H = innerHeight, g = 4, cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4, rows = n <= 2 ? 1 : 2, w = (W - g * (cols - 1)) / cols, h = (H - g * (rows - 1)) / rows, out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ x: c * (w + g), y: r * (h + g), w, h });
    return out;
  }
  function layout() { if (!M) return; M.rects = rects(M.players.length); { const r0 = M.rects[0], e = M.ENV, sc = e.water.userData.scale || 0.5, pr = renderer.getPixelRatio(); e.water.getRenderTarget().setSize(Math.max(64, Math.round(r0.w * pr * sc)), Math.max(64, Math.round(r0.h * pr * sc))); }   // le reflet de l'eau se calcule à la taille d'une vue, pas de l'écran entier
  M.players.forEach((pl, i) => { const r = M.rects[i], el = pl.hud; if (el) { Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); el.classList.toggle('sm', r.w < 460); } }); if (M.rank) { const r = M.rects[M.players.length]; if (r) Object.assign(M.rank.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); } }
  addEventListener('resize', layout);
  function buildHud() {
    root.innerHTML = ''; const n = M.players.length;
    for (const pl of M.players) { const el = document.createElement('div'); el.className = 'mv'; el.style.setProperty('--pc', pl.slot.c); el.innerHTML = '<i class="tag"></i><div class="mtop"></div><div class="mmid"></div><div class="mbot"></div><div class="splats"></div><div class="gmark"><i></i><b></b></div><canvas class="mmap"></canvas>'; root.appendChild(el); pl.hud = el; pl.eTop = el.children[1]; pl.eMid = el.children[2]; pl.eBot = el.children[3]; pl.eMark = el.querySelector('.gmark'); pl.cMap = el.querySelector('.mmap'); pl.vfx = createVomitFx(el.querySelector('.splats')); }
    M.rank = null; if (n >= 3 && n % 2 === 1) { const el = document.createElement('div'); el.className = 'mrank glass'; root.appendChild(el); M.rank = el; }
    M.banner = document.createElement('div'); M.banner.className = 'mbanner'; root.appendChild(M.banner);
    layout();
  }
  const place = pl => M.players.slice().sort((a, b) => order(a, b)).indexOf(pl) + 1;
  function order(a, b) {   // classement : arrivée d'abord ; course = temps ; Magali = moins de vomis puis temps ; les autres, par portes franchies
    const fa = a.fin != null, fb = b.fin != null;
    if (M.mode === 'course') { if (fa || fb) return !fa ? 1 : !fb ? -1 : a.fin - b.fin; if (b.cnt !== a.cnt) return b.cnt - a.cnt; return dNext(a) - dNext(b); }
    if (fa !== fb) return fa ? -1 : 1;
    if (fa) return a.vom - b.vom || a.fin - b.fin;
    return b.cnt - a.cnt || a.vom - b.vom || dNext(a) - dNext(b);
  }
  const dNext = pl => { const g = M.course.gates[pl.next % M.course.gates.length]; return Math.hypot(g.c.x - pl.s.x, g.c.y - pl.s.y); };
  const ord = n => n === 1 ? '1er' : n + 'e';

  function splat(pl) { if (pl.vfx) pl.vfx.burst(pl.vom); }   // vomi sur l'objectif : voir vomitFx.js
  function navOf(pl) {   // [angle relatif de la prochaine porte en °, positif = à droite ; distance en m ; numéro] ; null une fois l'arrivée franchie
    if (!M || pl.fin != null) return null;
    const g = M.course.gates[pl.next % M.course.gates.length], dx = g.c.x - pl.s.x, dy = g.c.y - pl.s.y;
    return [Math.round(wrap(Math.atan2(dy, dx) - pl.s.h) / D2R), Math.round(Math.hypot(dx, dy)), pl.next % M.course.gates.length + 1];
  }
  function drawMap(pl) {   // petite carte « cap en haut » : les portes proches, la prochaine en jaune, la route directe, les autres bateaux
    const cv = pl.cMap; if (!cv) return; const sz = pl.hud.classList.contains('sm') ? 84 : 120, px = Math.round(sz * 2);
    if (cv.width !== px) { cv.width = cv.height = px; cv.style.width = cv.style.height = sz + 'px'; }
    const c = cv.getContext('2d'), m = M, s = pl.s, u = s.speed, Rm = clamp(14 * u + 70, 90, 700), k = px / 2 / Rm * 0.78, cx = px / 2, cy = px * 0.66, fx = Math.cos(s.h), fy = Math.sin(s.h), rx = -fy, ry = fx;
    const P = (x, y) => { const dx = x - s.x, dy = y - s.y; return [cx + (dx * rx + dy * ry) * k, cy - (dx * fx + dy * fy) * k]; };
    c.clearRect(0, 0, px, px); c.save(); c.beginPath(); c.arc(px / 2, px / 2, px / 2 - 2, 0, 7); c.clip();
    c.fillStyle = 'rgba(214, 232, 245, .86)'; c.fillRect(0, 0, px, px);
    c.strokeStyle = 'rgba(29, 42, 68, .15)'; c.lineWidth = 2; for (const f of [0.33, 0.66]) { c.beginPath(); c.arc(cx, cy, Rm * k * f * 1.28, 0, 7); c.stroke(); }
    const gs = m.course.gates, n = gs.length, nx = pl.next % n, lap = m.course.kind === 'loop';
    c.lineWidth = 3; c.strokeStyle = 'rgba(29, 42, 68, .28)'; c.beginPath(); gs.forEach((g, i) => { const [x, y] = P(g.c.x, g.c.y); i ? c.lineTo(x, y) : c.moveTo(x, y); }); if (lap) c.closePath(); c.stroke();
    gs.forEach((g, i) => {
      const done = !lap && i < pl.next, cur = i === nx && pl.fin == null, [x1, y1] = P(g.p.x, g.p.y), [x2, y2] = P(g.q.x, g.q.y);
      c.strokeStyle = cur ? '#ffcf3f' : done ? 'rgba(53, 194, 122, .5)' : 'rgba(29, 42, 68, .5)'; c.lineWidth = cur ? 7 : 3; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.fillStyle = '#e0452b'; c.beginPath(); c.arc(x1, y1, cur ? 6 : 3.5, 0, 7); c.fill(); c.fillStyle = '#2f9d7e'; c.beginPath(); c.arc(x2, y2, cur ? 6 : 3.5, 0, 7); c.fill();
    });
    if (pl.fin == null) { const g = gs[nx]; let [x, y] = P(g.c.x, g.c.y); const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy), lim = px / 2 - 14;
      c.setLineDash([8, 7]); c.strokeStyle = '#ffcf3f'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(l > lim ? cx + dx / l * lim : x, l > lim ? cy + dy / l * lim : y); c.stroke(); c.setLineDash([]);
      if (l > lim) { const ax = cx + dx / l * lim, ay = cy + dy / l * lim, an = Math.atan2(dy, dx); c.fillStyle = '#ffcf3f'; c.beginPath(); c.moveTo(ax + Math.cos(an) * 9, ay + Math.sin(an) * 9); c.lineTo(ax + Math.cos(an + 2.5) * 9, ay + Math.sin(an + 2.5) * 9); c.lineTo(ax + Math.cos(an - 2.5) * 9, ay + Math.sin(an - 2.5) * 9); c.fill(); } }
    for (const o of m.players) if (o !== pl) { const [x, y] = P(o.s.x, o.s.y); c.fillStyle = o.slot.c; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.stroke(); }
    c.fillStyle = pl.slot.c; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy - 12); c.lineTo(cx + 8, cy + 9); c.lineTo(cx - 8, cy + 9); c.closePath(); c.stroke(); c.fill();
    c.restore(); c.strokeStyle = pl.slot.c; c.lineWidth = 4; c.beginPath(); c.arc(px / 2, px / 2, px / 2 - 2, 0, 7); c.stroke();
  }
  function placeMark(pl, r) {   // repère sur la prochaine porte : flèche + distance au-dessus d'elle, ou sur le bord de la vue si elle est hors champ
    const el = pl.eMark; if (!el) return; const nv = pl.fin == null ? navOf(pl) : null;
    if (!nv || M.phase === 'count') { el.style.display = 'none'; return; }
    const g = M.course.gates[pl.next % M.course.gates.length], cam = pl.cam; V1.set(g.c.x, 9, g.c.y).applyMatrix4(cam.matrixWorldInverse); const front = V1.z < 0; V1.applyMatrix4(cam.projectionMatrix);
    let nx = V1.x, ny = V1.y, edge = false; if (!front) { nx = nx > 0 ? -2 : 2; ny = 0; edge = true; } if (Math.abs(nx) > 0.9 || Math.abs(ny) > 0.88) { edge = true; nx = clamp(nx, -0.9, 0.9); ny = Math.abs(nx) >= 0.9 ? clamp(ny, -0.6, 0.5) : clamp(ny, -0.88, 0.88); }
    const sd = nx < -0.5 ? -1 : nx > 0.5 ? 1 : 0;
    el.style.display = 'flex'; el.className = 'gmark' + (edge ? ' edge' : '') + (sd < 0 ? ' L' : sd > 0 ? ' R' : '');
    el.style.left = (edge && sd ? (sd < 0 ? 8 : r.w - 8) : (nx * 0.5 + 0.5) * r.w) + 'px'; el.style.top = (0.5 - ny * 0.5) * r.h + 'px';
    el.firstChild.textContent = edge ? (sd < 0 ? '◀' : sd > 0 ? '▶' : '▲') : '▼'; el.lastChild.textContent = `${pl.next % M.course.gates.length + 1} · ${nv[1]} m`;
  }
  function drawHud() {
    const m = M, cm = m.mode === 'course';
    for (const pl of m.players) {
      const s = pl.s, kn = s.speed / KN, pos = place(pl), k = m.course.gates.length;
      pl.eTop.innerHTML = `<span class="chip">${pl.fin != null ? 'Arrivée' : `${cm ? 'Porte' : 'Bouée'} <b>${Math.min(pl.cnt + 1, k)}</b> / ${k}`}</span><span class="chip hull h${pl.hp}" title="Coque : ${pl.hp} touche${pl.hp > 1 ? 's' : ''} avant le naufrage"><em>Coque</em>${[1, 2, 3, 4, 5].map(i => `<i class="${i <= pl.hp ? 'on' : ''}"></i>`).join('')}</span><span class="chip big">${pl.fin != null ? fmtT(pl.fin) : fmtT(Math.max(0, m.t))}</span>`;
      pl.eMid.innerHTML = pl.sink > 0 ? `<div class="miss"><b>Coulé !</b><small>Retour à la ligne de départ</small></div>` : m.phase === 'count' ? `<div class="cd">${m.count > 0.6 ? Math.ceil(m.count - 0.6) : 'Partez !'}</div>` : pl.fin != null ? `<div class="fin">Arrivée · ${ord(pos)}<small>${fmtT(pl.fin)}</small></div>` : pl.miss ? `<div class="miss"><b>${cm ? 'Porte' : 'Bouée'} ${pl.miss.i + 1} ${pl.miss.back ? 'à contresens' : 'manquée'}</b><small>${pl.miss.back ? 'Fais demi-tour et passe-la dans le bon sens' : 'Reviens la passer entre les deux bouées'}</small></div>` : '';
      pl.eBot.innerHTML = `<span class="spd"><b>${Math.round(kn)}</b> nd</span>` + (cm ? `<span class="chip">${ord(pos)} / ${m.players.length}</span>` : `<span class="mood ${pl.vom ? 'bad' : ''}"><em>Magali</em><u><i style="width:${Math.min(100, pl.nau * 100)}%"></i></u><span><b>${pl.vom}</b> vomi${pl.vom > 1 ? 's' : ''}</span></span>`);
      pl.hud.classList.toggle('flash', pl.flashT > 0); pl.hud.classList.toggle('hit', pl.hitT > 0); drawMap(pl);
    }
    if (m.rank) m.rank.innerHTML = '<h3>Classement</h3>' + m.players.slice().sort(order).map((pl, i) => `<div class="rk"><i style="background:${pl.slot.c}"></i><span>${i + 1}. ${pl.slot.nom}</span><b>${cm ? (pl.fin != null ? fmtT(pl.fin) : pl.cnt + ' / ' + m.course.gates.length) : (pl.fin == null ? pl.cnt + ' / ' + m.course.gates.length + ' · ' : '') + pl.vom + ' vomi' + (pl.vom > 1 ? 's' : '')}</b></div>`).join('');
  }

  // ---------- boucle de jeu ----------
  function grounded(s, px0, py0) {
    const bay = M.world.bay, c = Math.cos(s.h), sn = Math.sin(s.h), half = P.L / 2;
    if (Math.hypot(s.x - 500, s.y + 500) > 4200) return Math.hypot(s.x - 500, s.y + 500) > Math.hypot(px0 - 500, py0 + 500);
    for (const k of [-1, -0.5, 0, 0.5, 1]) { const x = s.x + c * half * k, y = s.y + sn * half * k; if (bay.clearance(x, y) < 1.5 && bay.clearance(x, y) < bay.clearance(px0 + c * half * k, py0 + sn * half * k) + 1e-9) return true; }
    return false;
  }
  function stepPlayer(pl, run) {
    const s = pl.s, m = M, inp = input(pl), tot = m.course.gates.length, fin = pl.fin != null, sk = pl.sink > 0, idle = fin || sk;
    if (pl.cut) { pl.thrSet = 0; pl.cut = false; }
    const steer = idle ? 0 : clamp(inp.st, -1, 1), dThr = idle ? 0 : ((inp.a ? 1 : 0) - (inp.r ? 1 : 0)) * 0.5, wv = windVector(windAt(m.wind, s.x, s.y)), kn = s.speed / KN;
    const px0 = s.x, py0 = s.y;
    stepSolar(s, { elev: TOD.midi.elev, cloudK: 1, wind: wv, waveA: m.cfg.wave / 200 }, { steer, dThr, thrSet: idle ? 0 : pl.thrSet, dTrim: 0, trimSet: kn > 3 ? bestTrim(s.u).best : null }, DT, pl.pp); pl.thrSet = null;
    s.soc = P.battery;   // pas de panne de batterie en multijoueur : la partie se joue sur la conduite
    if (grounded(s, px0, py0)) { s.x = px0; s.y = py0; s.u = s.v = s.r = 0; s.speed = 0; }
    if (!run || idle) return;
    const g = m.course.gates[pl.next % tot], d = crossing(px0, py0, s.x, s.y, g);
    if (d <= 0) { const gc = g.c, dp = (px0 - gc.x) * g.dir.x + (py0 - gc.y) * g.dir.y, dn = (s.x - gc.x) * g.dir.x + (s.y - gc.y) * g.dir.y, lat = Math.abs(-(s.x - gc.x) * g.dir.y + (s.y - gc.y) * g.dir.x);
      if (d < 0) pl.miss = { i: pl.next % tot, back: true }; else if (dp < 0 && dn >= 0 && lat < g.w * 4) pl.miss = { i: pl.next % tot, back: false }; }   // passé à côté de la porte (ou à contresens) : message jusqu'à ce qu'elle soit franchie
    if (d > 0) { pl.miss = null; pl.next++; pl.cnt++; pl.times.push(m.t); if (pl.cnt >= tot) { pl.fin = m.t; toPad(pl.i, { phase: 'fin', pos: place(pl) }); } }
  }
  // ---------- collisions entre bateaux : contact réel (deux capsules), rebond avec rotation, dégâts ----------
  const hullOf = pl => pl.rib ? { L: 10, rad: 1.7, m: RIB_BOAT.m } : { L: P.L, rad: P.B / 2, m: P.m };
  function collide(m) {
    const L = m.players;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.sink > 0 || b.sink > 0) continue;
      const c = contact(a.s, b.s, hullOf(a), hullOf(b)); if (c && c.closing > 1.0 && m.phase === 'run' && !m.done) hit(m, a, b, c.x, c.y, c.closing);
    }
  }
  function hit(m, a, b, cx, cy, closing) {
    const power = clamp(closing / 5, 0.45, 1.6); let any = false;
    for (const pl of [a, b]) {
      if (pl.hitCd > 0 || pl.prot > 0 || pl.fin != null) continue; any = true; pl.hitCd = 0.8; pl.hp--; pl.hits++; pl.hitT = 0.45; pl.shake = 0.45 * Math.min(1.3, power);
      toPad(pl.i, { ev: 'hit', hp: pl.hp }); const pan = clamp((m.rects[pl.i].x + m.rects[pl.i].w / 2) / innerWidth * 2 - 1, -1, 1);
      if (pl.hp <= 0) { pl.sink = SINK_T; pl.sinks++; pl.miss = null; sinkSound(pan); toPad(pl.i, { ev: 'sink' }); }
    }
    if (!any) return;
    const wy = waveHeight(m.ws, cx, cy, m.T); m.fx.impact(cx, wy + 0.7, cy, power); hitSound(0, power);
    for (let k = 0; k < 6; k++) { const an = k / 6 * 6.283; foam.emit(m.T, cx + Math.cos(an) * 0.8, cy + Math.sin(an) * 0.8, Math.cos(an) * 2.2, Math.sin(an) * 2.2, 1.2, 1.5, 2.2, 0.6); }
  }
  const SINK_T = 2.8;
  function respawn(pl) {   // le bateau a coulé : il repart de la ligne de départ, parcours à zéro, coque neuve, protégé 3 s
    const st = pl.start; pl.s = createSolarState(st.x, st.y, st.h, P.battery); pl.chaseYaw = st.h; pl.hp = HP; pl.hitCd = 0; pl.prot = 3; pl.sink = 0;
    pl.next = 0; pl.cnt = 0; pl.times = []; pl.miss = null; pl.thrSet = 0; pl.shake = 0;
  }
  function frame(dt) {
    if (!M) return; const m = M;
    if (!m.paused) {
      m.T += dt;
      if (m.phase === 'count') { m.count -= dt; if (m.count <= 0) { m.phase = 'run'; m.t = 0; m.players.forEach(pl => toPad(pl.i, { phase: 'run' })); } }
      else if (!m.done) m.t += dt;
      m.acc += dt;
      while (m.acc >= DT) { updateWind(m.wind, DT); for (const pl of m.players) stepPlayer(pl, m.phase === 'run' && !m.done); collide(m); m.acc -= DT; }
      if (m.phase === 'run' && !m.done) {
        if (m.players.every(p => p.fin != null) || m.t >= m.cap) end();
      }
    }
    const run = !m.paused && m.phase === 'run' && !m.done;
    { const snd = sharedSolarSound(), ego = m.players[0];   // l'oreille est sur le bateau du joueur 1 ; les autres s'entendent de loin
      if (ego) {
        const es = ego.sink > 0 ? { ...ego.s, thr: 0, speed: 0, slam: 0 } : ego.s;
        snd.update(dt, es, { run, warp: 1, foils, H: m.cfg.wave / 100, windKn: m.cfg.wkn });
        if (ego.sink <= 0 && ego.s.slam) ego.s.slam = 0;
        snd.others(m.players.slice(1).map(pl => ({ id: pl.i, thr: pl.s.thr, speed: pl.s.speed, x: pl.s.x, y: pl.s.y, silent: pl.sink > 0 })), ego.s, run);
      }
    }
    for (const pl of m.players) {
      const s = pl.s, wP = s.wP || 0, f = pl.float.update(dt, m.ws, m.T, s.x, s.y, s.h, s.rollExt, 0);
      pl.boat.position.set(s.x, f.z * (1 - 0.5 * wP) * (1 - 0.85 * s.fhs) + s.rise + s.fhs, s.y); pl.boat.rotation.y = -s.h;
      pl.tilt.rotation.set(f.r * (1 - 0.5 * wP) * (1 - 0.7 * s.fhs), 0, f.p * (1 - 0.5 * wP) * (1 - 0.7 * s.fhs) + s.tau * D2R + s.fps + clamp(s.ax * 0.004, -0.02, 0.03));
      if (pl.sink > 0) {   // naufrage : le bateau s'enfonce en gîtant, dans un bouillonnement
        const k = clamp(1 - pl.sink / SINK_T, 0, 1), e = k * k * (3 - 2 * k); pl.boat.position.y -= e * 3.6; pl.tilt.rotation.x += e * 0.5 * (pl.i % 2 ? 1 : -1); pl.tilt.rotation.z += e * 0.3;
        if (!m.paused) { for (let q = 0; q < 2; q++) m.fx.bubble(s.x, pl.boat.position.y + 1.8, s.y); if (R() < 0.5) foam.emit(m.T, s.x + rr(-2, 2), s.y + rr(-1.2, 1.2), 0, 0, 1.2, 1.4, 2.5, 0.5); }
      }
      pl.model.userData.animate(s.rud, s.trim, s.thr, m.paused ? 0 : dt, s.speed);
      if (pl.ribModel) { const u = pl.ribModel.userData; if (u.outboard) { u.outboard.rotation.y = s.rud; u.prop.rotation.x += (s.thr || 0) * 55 * (m.paused ? 0 : dt); } }
      if (pl.viewNext) { pl.viewNext = false; pl.view = (pl.view + 1) % (m.mode === 'magali' ? 6 : 4); }
      if (pl.magali) { nausea(pl, f, dt, run); pl.magali.update(dt, pl.vom, pl.nau); }
      if (pl.flashT > 0) pl.flashT -= dt;
      if (!m.paused) {
        pl.hitCd -= dt; pl.prot -= dt; pl.shake = Math.max(0, pl.shake - dt); pl.hitT -= dt;
        if (pl.sink > 0) { pl.sink -= dt; if (pl.sink <= 0) { respawn(pl); toPad(pl.i, { ev: 'respawn' }); } }
        // fumée : de plus en plus épaisse et noire à mesure que la coque est abîmée ; des braises quand il ne reste qu'une touche
        const dmg = HP - Math.max(pl.hp, 0), rate = pl.sink > 0 ? 30 : [0, 3, 8, 16, 26][Math.min(4, dmg)], kk = pl.sink > 0 ? 0.8 : [0, 0.2, 0.45, 0.72, 0.97][Math.min(4, dmg)];
        if (rate) { pl.smokeAcc += rate * dt; const cA = Math.cos(s.h), sA = Math.sin(s.h), wv = windVector(windAt(m.wind, s.x, s.y)); while (pl.smokeAcc >= 1) { pl.smokeAcc--; const o = pl.rib ? -4.6 : -P.L / 2 + 0.5; m.fx.smoke(s.x + cA * o - sA * 0.3, pl.boat.position.y + 1.3, s.y + sA * o + cA * 0.3, kk, wv.x, wv.y); } }
        if (dmg >= 4 && pl.sink <= 0) { pl.emberAcc += 22 * dt; while (pl.emberAcc >= 1) { pl.emberAcc--; m.fx.ember(s.x - Math.cos(s.h) * 2.8, pl.boat.position.y + 1.2, s.y - Math.sin(s.h) * 2.8); } }
      }
      emitFoam(pl, run, dt);
    }
    for (const g of m.gm.list) for (const sd of g.sides) sd.b.position.y = waveHeight(m.ws, sd.b.position.x, sd.b.position.z, m.T) * 0.6;
    m.fx.update(m.paused ? 0 : dt); foam.update(m.T, m.ENV.light);
    m.hudT -= dt; if (m.hudT <= 0) { m.hudT = 0.1; drawHud(); }
    m.padT = (m.padT || 0) - dt; if (m.padT <= 0) { m.padT = 0.2; for (const pl of m.players) toPad(pl.i, { thr: +pl.s.thrCmd.toFixed(2), kn: Math.round(pl.s.speed / KN), nav: navOf(pl), mode: m.mode }); }
    render(dt);
    if (m.first) { m.first = false; m.count = 3.6; root.hidden = false; closeLobby(); }   // première image rendue (shaders compilés) : on peut montrer l'écran de jeu
  }

  // ---------- Magali : l'inconfort vient des mouvements du bateau (pilonnement, roulis, tangage, virages) ----------
  const NAU = { q0: 0.28, gain: 0.2, recov: 0.02 };
  function nausea(pl, f, dt, run) {
    const az = (f.vz - pl.vz0) / Math.max(dt, 1e-3); pl.vz0 = f.vz; const a = Math.min(1, dt * 2.5), s = pl.s;
    pl.azF += (Math.min(25, Math.abs(az)) - pl.azF) * a; pl.rotF += (Math.abs(f.vr) + Math.abs(f.vp) - pl.rotF) * a; pl.latF += (Math.abs(s.r * s.u) - pl.latF) * Math.min(1, dt * 2);
    pl.q = (0.16 * pl.azF + 0.9 * pl.rotF + 0.07 * pl.latF) * (0.7 + 0.03 * s.speed / KN);   // plus on tape vite sur la houle, plus c'est dur
    if (!run || pl.fin != null) { pl.nau = Math.max(0, pl.nau - 0.05 * dt); return; }
    pl.nau = clamp(pl.nau + (Math.max(0, Math.min(pl.q, 0.65) - NAU.q0) * NAU.gain - NAU.recov) * dt, 0, 1.2); pl.nauSum += pl.q * dt; pl.cool -= dt;
    const thr = Math.max(0.6, 1 - 0.06 * pl.vom);   // de plus en plus fragile
    if (pl.nau >= thr && pl.cool <= 0) { pl.vom++; pl.nau = 0.35; pl.cool = Math.max(4, 7 - 0.3 * pl.vom);   // au moins quelques secondes entre deux vomissements
      pl.magali.vomit(pl.vom); pl.flashT = 0.9; splat(pl); sharedSolarSound().duck(0.22, 2.6 + 0.1 * Math.min(pl.vom, 5)); vomitSound(clamp((M.rects[pl.i].x + M.rects[pl.i].w / 2) / innerWidth * 2 - 1, -1, 1), pl.vom); toPad(pl.i, { ev: 'vomit', n: pl.vom }); }
  }

  // ---------- caméras ----------
  const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  function placeCam(pl, dt) {
    const cam = pl.cam, s = pl.s, ud = pl.ud || pl.model.userData; let fov = 50; pl.tilt.updateWorldMatrix(true, false);
    const orbit = (ang, el, d, ahead = 0) => { const ch = Math.cos(el); V1.set(s.x + Math.cos(s.h) * ahead, 1.5, s.y + Math.sin(s.h) * ahead); cam.position.set(V1.x + Math.cos(ang) * ch * d, V1.y + Math.sin(el) * d, V1.z + Math.sin(ang) * ch * d); cam.lookAt(V1); };
    pl.chaseYaw += wrap(s.h - pl.chaseYaw) * Math.min(1, dt * 1.6);
    if (pl.view === 1) { cam.position.copy(ud.anchors.helm).applyMatrix4(pl.tilt.matrixWorld); pl.tilt.getWorldQuaternion(Q1); cam.quaternion.copy(Q1).multiply(new THREE.Quaternion().setFromEuler(E1.set(-0.1, -Math.PI / 2, 0, 'YXZ'))); fov = 72; }
    else if (pl.view === 2) orbit(s.h + Math.PI / 2, 0.07, 25);
    else if (pl.view === 3) { cam.position.set(s.x, 75, s.y + 0.01); M4.lookAt(cam.position, V2.set(s.x, 0, s.y), UP); cam.quaternion.setFromRotationMatrix(M4); fov = 55; }
    else if (pl.view === 5) { cam.position.set(11.5, 2.7, 0.7).applyMatrix4(pl.tilt.matrixWorld); V2.set(2.2, 1.35, 0).applyMatrix4(pl.tilt.matrixWorld); cam.lookAt(V2); fov = 48; }   // de face : caméra devant l'étrave, Magali assise au premier plan
    else if (pl.view === 4) { cam.position.set(4.9, 2.9, 3.4).applyMatrix4(pl.tilt.matrixWorld); V2.set(2.4, 1.6, 0).applyMatrix4(pl.tilt.matrixWorld); cam.lookAt(V2); fov = 55; }
    else orbit(pl.chaseYaw + Math.PI, 0.2, 23 + Math.min(14, s.speed / KN * 0.15), 3.5);   // juste derrière, bateau au milieu de la vue
    if (cam.fov !== fov) cam.fov = fov;
    if (pl.shake > 0) { const a = pl.shake * 0.7; cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a; cam.position.z += (Math.random() - 0.5) * a; }   // secousse du choc
    const wy = waveHeight(M.ws, cam.position.x, cam.position.z, M.T) + 0.3; if (cam.position.y < wy) cam.position.y = wy;
  }

  // ---------- rendu : une vue par joueur, dans la même scène ----------
  function render(dt) {
    const m = M, E = m.ENV, U = E.water.material.uniforms, w = m.wind, th = w.cfg.fromDeg * D2R, H = innerHeight;
    U.uT.value = m.T; U.uWindT.value.set(-Math.sin(th), Math.cos(th)); U.uAdv.value = w.t * w.cfg.kn * KN * 0.7; U.uGustAmp.value = w.cfg.gustPct / 100; U.uRough.value = 0.3 + Math.min(1.7, w.kn / 13); U.uLight.value = 1; U.uBoatDim.value.set(0.01, 0.01, 0); U.uTwin.value = 0;
    renderer.setScissorTest(true); renderer.autoClear = true;
    m.players.forEach((pl, i) => {
      const r = m.rects[i], cam = pl.cam, s = pl.s; placeCam(pl, dt); cam.aspect = r.w / r.h; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); placeMark(pl, r);
      renderer.setViewport(r.x, H - r.y - r.h, r.w, r.h); renderer.setScissor(r.x, H - r.y - r.h, r.w, r.h);
      U.uBoat.value.set(s.x, s.y, Math.cos(s.h), Math.sin(s.h));
      E.water.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z));
      E.sky.update(cam.position, V2.set(s.x, 0, s.y), U.uWindT.value, w.kn * KN, m.T);
      m.world.update(m.T, cam.position, m.players.length > 4 ? 900 : 2600);   // à 5 vues et plus, bâtiments et arbres seulement à moins de 900 m
      for (const g of m.gm.list) { const cur = g.i === pl.next % m.gm.list.length, done = m.mode === 'course' && g.i < pl.next; for (const sd of g.sides) { { const dd = (g.i - pl.next + m.gm.list.length * 4) % m.gm.list.length, k = pl.fin != null || done ? 0 : dd === 0 ? 1 : dd === 1 ? 0.7 : dd === 2 ? 0.5 : 0, pu = 0.85 + 0.15 * Math.sin(m.T * 5); sd.beam.visible = sd.core.visible = k > 0; sd.beam.material.opacity = 0.4 * k * pu; sd.core.material.opacity = 0.85 * k * pu; } sd.body.material.color.setHex(done ? 0x35c27a : sd.col); } }
      m.fx.scale(r.h * renderer.getPixelRatio(), cam.fov); renderer.render(scene, cam);
    });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, H);
  }

  // écume : mêmes vagues d'étrave et sillage que le mode solo
  function emitFoam(pl, run, dt) {
    const s = pl.s; pl.emitT -= dt; if (!run || pl.emitT > 0 || s.speed < 0.4) return;
    pl.emitT = 0.06; const T = M.T, c = Math.cos(s.h), sn = Math.sin(s.h), kn = s.speed / KN, Rr = s.R, wP = s.wP || 0, ud = pl.ud || pl.model.userData, zc = ud.zc;
    const W2 = (xb, zb) => [s.x + c * xb - sn * zb, s.y + sn * xb + c * zb];
    const hump = Rr ? clamp(Rr.wave / (P.m * 9.81) * 9, 0, 1) : 0, xs = -P.L / 2 + Math.min(P.Lwl, (Rr ? Rr.lam : 8) * P.b * 0.8);
    for (const sg of [-1, 1]) {
      const xb = lerp(P.L * 0.42, xs, wP), [bx, by] = W2(xb, sg * (zc + 0.3)), vo = Math.min(kn, 20) * (0.1 + 0.08 * wP);
      foam.emit(T, bx, by, -sn * sg * vo, c * sg * vo, 0.5 + kn * 0.04, 1.3, 1.4 + kn * 0.1, Math.min(0.5, 0.06 + kn * 0.025));
      const [tx, ty] = W2(-ud.L / 2 - 0.3, sg * zc); foam.emit(T, tx, ty, c * s.u * 0.05, sn * s.u * 0.05, 0.8 + 0.8 * hump, 1.6, 3.5 + kn * 0.25, Math.min(0.6, 0.12 + kn * 0.018 + 0.25 * hump));
    }
    const [mx, my] = W2(-ud.L / 2 - 0.7, 0), th = Math.abs(s.thr || 0); foam.emit(T, mx, my, c * s.u * 0.1, sn * s.u * 0.1, 0.35 + 0.5 * th, 1.4, 2.2 + kn * 0.12, Math.min(0.5, 0.06 + 0.3 * th + kn * 0.01));
  }

  // ---------- fin de partie ----------
  function end() {
    const m = M; m.done = true; const rk = m.players.slice().sort(order), cm = m.mode === 'course';
    const rows = rk.map((pl, i) => `<tr><td>${i + 1}</td><td><i style="background:${pl.slot.c}"></i>Joueur ${pl.slot.n} · ${pl.slot.nom}</td><td>${cm ? (pl.fin != null ? fmtT(pl.fin) : `${pl.cnt} / ${m.course.gates.length} portes`) : `${pl.vom} vomi${pl.vom > 1 ? 's' : ''}`}</td><td>${!cm ? (pl.fin != null ? fmtT(pl.fin) : `${pl.cnt} / ${m.course.gates.length} portes`) : ''}</td></tr>`).join('');
    const tie = !cm && rk.length > 1 && rk[0].fin != null && rk[1].fin != null && rk[0].vom === rk[1].vom;
    m.banner.innerHTML = `<div class="card glass"><h2>${cm ? 'Arrivée' : 'Magali est descendue'}</h2><p class="lead">${cm ? `Victoire : <b>Joueur ${rk[0].slot.n} · ${rk[0].slot.nom}</b>` : `Magali a le moins souffert avec <b>Joueur ${rk[0].slot.n} · ${rk[0].slot.nom}</b>${rk[0].fin == null ? ' (personne n\'a fini le tour)' : ''}${tie ? ' (à égalité de vomis, départagé par le temps)' : ''}`}.</p>
      <table class="lb"><thead><tr><th>#</th><th>Joueur</th><th>${cm ? 'Temps' : 'Vomis'}</th><th>${cm ? '' : 'Temps'}</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="actions"><button class="btn go" id="mAgain">Rejouer</button><button class="btn" id="mMenu">Salon</button></div></div>`;
    m.banner.classList.add('on'); $('mAgain').onclick = () => start(); $('mMenu').onclick = () => { stop(); openLobby(); };
    m.players.forEach(pl => toPad(pl.i, { phase: 'end', pos: rk.indexOf(pl) + 1 }));
  }

  return {
    get available() { return !!link; }, get active() { return active; }, open: openLobby, frame, exit,
    state: () => M, send: m => link && link.send(m), on: f => link && link.on(f), _pads: pads,
  };
}
