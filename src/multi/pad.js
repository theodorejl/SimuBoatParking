// Côté téléphone : se présente au jeu, reçoit son numéro et sa couleur, mesure le temps d'aller-retour.
import { connect, SLOTS } from './link.js';
const $ = id => document.getElementById(id);
const id = localStorage.getItem('manette.id') || (() => { const v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); localStorage.setItem('manette.id', v); return v; })();
const link = connect('pad', { id });
if (!link) { $('etat').textContent = 'Manette disponible seulement avec le jeu lancé sur le Mac (npm run dev:lan).'; }
else {
  let n = 0; const rtts = [];
  link.on(m => {
    if (m.t === 'assigned') { const s = SLOTS[m.slot]; $('slot').textContent = s.n; $('slot').style.background = s.c; $('etat').textContent = `Joueur ${s.n} · ${s.nom} · connecté`; }
    else if (m.t === 'full') $('etat').textContent = 'Partie complète (4 joueurs).';
    else if (m.t === 'pong') { rtts.push(performance.now() - m.ts); if (rtts.length > 20) rtts.shift(); const a = [...rtts].sort((x, y) => x - y); $('rtt').textContent = `aller-retour ${a[Math.floor(a.length / 2)].toFixed(0)} ms`; window.__rtts = rtts; }
  });
  setInterval(() => link.send({ t: 'ping', n: ++n, ts: performance.now() }), 500);
  setInterval(() => link.send({ t: 'hb', id }), 1000);
}
