// Relais local des manettes : les téléphones (page manette.html) et la page de jeu (seazen.html) se parlent par le canal
// WebSocket de Vite, sur le Wi-Fi de la maison, sans serveur distant. Le Mac garde l'autorité sur la simulation ; ce relais
// ne fait que distribuer les numéros de joueur et transmettre les commandes (aucun calcul de jeu ici).
// Actif seulement avec le serveur de développement (`npm run dev:lan`) ; absent du site compilé.
import os from 'node:os';

export const MAX_PLAYERS = 8, SLOT_KEEP_MS = 90000, PAD_ONLINE_MS = 2500;

export function lanAddresses() {
  // le Wi-Fi (en0) d'abord, comme dans « Lancer multijoueur.command » ; ponts de partage de connexion et VPN ensuite
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push({ name, address: a.address });
  const rank = n => (n === 'en0' ? 0 : /^en\d+$/.test(n) ? 1 : 2);
  return out.sort((x, y) => rank(x.name) - rank(y.name)).map(o => o.address);
}

// logique pure du salon (testée sans serveur) : attribution et conservation des numéros, état en ligne / hors ligne
export function createLobby(now = () => Date.now()) {
  const pads = new Map();   // id -> { slot, name, last }
  const slotOf = id => pads.get(id)?.slot;
  function join(id, name = '') {
    let p = pads.get(id);
    if (!p) {
      const taken = new Set([...pads.values()].filter(q => now() - q.last < SLOT_KEEP_MS).map(q => q.slot));
      for (const [k, q] of pads) if (now() - q.last >= SLOT_KEEP_MS) pads.delete(k);   // place libérée
      let slot = 0; while (taken.has(slot) && slot < MAX_PLAYERS) slot++;
      if (slot >= MAX_PLAYERS) return null;
      p = { slot, name, last: now() }; pads.set(id, p);
    }
    p.last = now(); if (name) p.name = name; return p;
  }
  const touch = id => { const p = pads.get(id); if (p) p.last = now(); return p; };
  const roster = () => [...pads.entries()].map(([id, p]) => ({ id, slot: p.slot, name: p.name, online: now() - p.last < PAD_ONLINE_MS })).sort((a, b) => a.slot - b.slot);
  // nouvelle séance : on oublie les manettes qui ne répondent plus (les téléphones encore en ligne gardent leur place)
  const prune = () => { for (const [k, q] of pads) if (now() - q.last >= PAD_ONLINE_MS) pads.delete(k); };
  return { join, touch, roster, slotOf, prune };
}

export function lanControl() {
  return {
    name: 'lan-control', apply: 'serve',
    configureServer(server) {
      const lobby = createLobby(), games = new Set(), padClient = new Map();
      let lastSig = '';
      const sendGames = msg => { for (const c of games) { try { c.send('lan', msg); } catch { games.delete(c); } } };
      const pushRoster = (force = false) => { const r = lobby.roster(), sig = JSON.stringify(r); if (force || sig !== lastSig) { lastSig = sig; sendGames({ t: 'roster', pads: r }); } };
      server.hot.on('lan', (m, client) => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'hello' && m.role === 'game') { games.add(client); lobby.prune(); client.send('lan', { t: 'roster', pads: lobby.roster() }); return; }
        if (m.t === 'hello' && m.role === 'pad' && typeof m.id === 'string' && m.id.length < 64) {
          const p = lobby.join(m.id, String(m.name || '').slice(0, 20));
          if (!p) { client.send('lan', { t: 'full' }); return; }
          padClient.set(m.id, client); client.send('lan', { t: 'assigned', slot: p.slot }); pushRoster(true); return;
        }
        if (m.t === 'prune' && games.has(client)) { lobby.prune(); pushRoster(true); return; }
        if (m.t === 'ping') { client.send('lan', { t: 'pong', n: m.n, ts: m.ts }); return; }
        if (m.t === 'in' && typeof m.id === 'string') { const p = lobby.touch(m.id); if (!p) return; padClient.set(m.id, client); sendGames({ ...m, id: undefined, slot: p.slot }); return; }
        if (m.t === 'hb' && typeof m.id === 'string') { if (lobby.touch(m.id)) padClient.set(m.id, client); return; }
        if (m.t === 'toPad') { for (const r of lobby.roster()) if (r.slot === m.slot) padClient.get(r.id)?.send('lan', { ...m, t: 'game' }); }
      });
      const timer = setInterval(() => pushRoster(), 500); server.httpServer?.on('close', () => clearInterval(timer));
      server.middlewares.use('/__lan', (req, res) => {
        const port = server.httpServer?.address()?.port;
        res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
        res.end(JSON.stringify({ ips: lanAddresses(), port, host: server.config.server.host }));
      });
    },
  };
}
