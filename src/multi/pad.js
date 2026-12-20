// Manette (téléphone) : envoie les boutons au Mac par le relais WebSocket (tools/lan-plugin.mjs), affiche la couleur du joueur,
// la vitesse et l'état de la liaison. Les gaz se règlent en maintenant « Avancer » ou « Reculer » ; « Couper les gaz » ramène à zéro.
// Codes secrets (le Mac applique, seule une petite fusée apparaît en bas à droite) : cinq touches rapides sur « Avancer » = +30 % de puissance,
// ; « Avancer », une flèche de barre et « Couper les gaz » maintenus ensemble pendant 3 secondes remplacent le catamaran par le semi-rigide (hors-bord).
import { connect, SLOTS } from './link.js';
const $ = id => document.getElementById(id), pad = $('pad');
const id = localStorage.getItem('manette.id') || (() => { const v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); localStorage.setItem('manette.id', v); return v; })();
window.addEventListener('error', e => { const m = document.getElementById('msg'); if (m) { m.hidden = false; m.textContent = 'Erreur : ' + e.message; } });
const link = connect('pad', { id });
let mode = '', phase = 'lobby', slot = -1, rx = 0;
const S = { l: false, s: false, a: false, r: false, cut: 0, v: 0, boost: 0, rib: 0 };
const msg = (t, sub) => { const m = $('msg'); m.hidden = !t; if (t) m.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); };
if (!link) { msg('Manette indisponible', 'Lancez le jeu sur le Mac avec « Lancer.command ».'); }
else {
  const viewsFor = () => mode === 'magali' ? ['1', '2', '3', '4', 'M', 'F'] : ['1', '2', '3', '4'];
  const drawViews = () => { $('views').innerHTML = viewsFor().map((t, i) => `<button data-v="${i}" class="${S.v === i ? 'on' : ''}" aria-label="Vue ${t}">${t}</button>`).join(''); };
  drawViews();
  const push = () => link.send({ t: 'in', id, st: (S.s ? 1 : 0) - (S.l ? 1 : 0), a: S.a, r: S.r, cut: S.cut, v: S.v, boost: S.boost, rib: S.rib, ts: performance.now() });
  const held = () => S.l || S.s || S.a || S.r;
  setInterval(() => { if (held()) push(); }, 100); setInterval(() => { push(); link.send({ t: 'hb', id }); }, 1000);
  // boutons : Pointer Events, un doigt par bouton (plusieurs en même temps)
  const taps = [], down = { a: false, l: false, s: false, cut: false }; let hold = null;
  const arm = () => {   // trois doigts : Avancer + une flèche + Couper les gaz, 3 s sans en lâcher un
    const all = down.a && down.cut && (down.l || down.s);
    if (all && hold == null) hold = setTimeout(() => { hold = null; if (down.a && down.cut && (down.l || down.s)) { S.rib++; $('rocket').style.display = 'block'; if (navigator.vibrate) navigator.vibrate([40, 40, 40]); push(); } }, 3000);
    else if (!all && hold != null) { clearTimeout(hold); hold = null; }
  };
  const set = (k, on, el) => {
    if (k in down) { down[k] = on; arm(); }
    if (k === 'cut') { if (on) S.cut++; } else S[k] = on;
    el.classList.toggle('p', on);
    if (k === 'a' && on) { const t = performance.now(); taps.push(t); while (taps.length && t - taps[0] > 2500) taps.shift(); if (taps.length >= 5) { taps.length = 0; S.boost++; $('rocket').style.display = 'block'; } }
    if (on && navigator.vibrate) navigator.vibrate(8);
    push();
  };
  for (const el of document.querySelectorAll('.gaz button, .barre button')) {
    const k = el.dataset.k; let pid = null;
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (pid != null) return; pid = e.pointerId; try { el.setPointerCapture(pid); } catch {} set(k, true, el); });
    const up = e => { if (e.pointerId !== pid) return; pid = null; set(k, false, el); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  $('views').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; S.v = +b.dataset.v; drawViews(); push(); });
  for (const ev of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(ev, e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  // retour du jeu
  let n = 0; const rtts = [];
  link.on(m => {
    rx = performance.now();
    if (m.t === 'assigned') { slot = m.slot; const s = SLOTS[m.slot]; pad.style.setProperty('--pc', s.c); $('who').textContent = `Joueur ${s.n} · ${s.nom}`; pad.classList.add('on'); pad.classList.remove('off'); if (phase === 'lobby') msg('En attente de la partie', 'Lancez-la depuis le Mac.'); }
    else if (m.t === 'full') { $('who').textContent = 'Partie complète'; msg('Déjà 8 joueurs', 'Aucune place libre.'); }
    else if (m.t === 'pong') { rtts.push(performance.now() - m.ts); if (rtts.length > 20) rtts.shift(); const a = [...rtts].sort((x, y) => x - y); $('rtt').textContent = a[Math.floor(a.length / 2)].toFixed(0) + ' ms'; }
    else if (m.t === 'game') {
      if (m.mode && m.mode !== mode) { mode = m.mode; if (S.v > 3 && mode !== 'magali') S.v = 0; drawViews(); }   // le mode arrive aussi dans les messages réguliers : une manette reconnectée en cours de partie reçoit ses 6 vues
      if (m.phase) phase = m.phase;
      if (m.phase === 'count') { $('rocket').style.display = 'none'; msg('Prêt ?', ''); setTimeout(() => { if (phase !== 'end') msg(''); }, 2800); }
      else if (m.phase === 'run') msg('');
      else if (m.phase === 'end') msg(`Terminé${m.pos ? ' · ' + (m.pos === 1 ? '1er' : m.pos + 'e') : ''}`, 'Résultats sur l\'écran du Mac.');
      else if (m.phase === 'fin') msg(`Arrivée · ${m.pos === 1 ? '1er' : m.pos + 'e'}`, 'Bravo !');
      if (m.kn != null) $('kn').textContent = m.kn;
      if ('nav' in m) { const nv = $('nav'); if (!m.nav) nv.hidden = true; else { const [rel, d, n] = m.nav, a = Math.abs(rel), mk = $('navm'); nv.hidden = false; mk.style.left = (50 + Math.max(-1, Math.min(1, rel / 90)) * 46) + '%'; mk.className = a < 12 ? 'ok' : a < 40 ? 'mid' : 'bad'; nv.classList.toggle('back', a > 90); $('navd').textContent = `${rel < -90 ? '◀◀ ' : ''}${n} · ${d} m${rel > 90 ? ' ▶▶' : ''}`; } }
      if (m.thr != null) { const t = m.thr, top = 62.5, g = $('thr'); if (t >= 0) { g.style.top = (top - t * top) + '%'; g.style.height = t * top + '%'; } else { g.style.top = top + '%'; g.style.height = -t / 0.6 * 37.5 + '%'; } }
      if (m.ev === 'hit') { pad.classList.add('vom'); setTimeout(() => pad.classList.remove('vom'), 400); if (navigator.vibrate) navigator.vibrate(m.hp > 0 ? [90] : [300, 80, 300]); }
      if (m.ev === 'sink' && navigator.vibrate) navigator.vibrate([500, 100, 200]);
      if (m.ev === 'vomit') { pad.classList.add('vom'); setTimeout(() => pad.classList.remove('vom'), 900); if (navigator.vibrate) navigator.vibrate([120, 60, 220]); }
    }
  });
  setInterval(() => link.send({ t: 'ping', n: ++n, ts: performance.now() }), 500);
  setInterval(() => { const ok = performance.now() - rx < 2500; pad.classList.toggle('on', ok && slot >= 0); if (!ok && slot >= 0) msg('Liaison perdue', 'Reconnexion en cours…'); else if (ok && $('msg').textContent.startsWith('Liaison')) msg(''); }, 700);
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); });
}
