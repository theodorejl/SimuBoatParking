// Liaison entre la page de jeu (Mac) et les manettes (téléphones) par le canal WebSocket du serveur de développement.
// Le même module sert aux deux côtés : connect('game') côté Mac, connect('pad', { id, name }) côté téléphone.
// Hors serveur de développement (site compilé), import.meta.hot n'existe pas : connect renvoie null.
export const SLOTS = [
  { n: 1, nom: 'Rouge', c: '#e5484d' }, { n: 2, nom: 'Bleu', c: '#3b82f6' }, { n: 3, nom: 'Jaune', c: '#f2b01e' }, { n: 4, nom: 'Vert', c: '#2fb67c' },
  { n: 5, nom: 'Orange', c: '#f06a2b' }, { n: 6, nom: 'Violet', c: '#8b5cf6' }, { n: 7, nom: 'Rose', c: '#ec5fa0' }, { n: 8, nom: 'Turquoise', c: '#14b8c4' },
];

export function connect(role, opts = {}) {
  const hot = import.meta.hot; if (!hot) return null;
  const subs = new Set(); let last = 0;
  const send = m => { hot.send('lan', m); };
  hot.on('lan', m => { last = performance.now(); for (const f of subs) f(m); });
  const hello = () => send(role === 'pad' ? { t: 'hello', role, id: opts.id, name: opts.name || '' } : { t: 'hello', role });
  hello();
  // la connexion de Vite se rétablit seule après une coupure : on se ré-annonce
  hot.on('vite:ws:connect', hello);
  return { send, on: f => { subs.add(f); return () => subs.delete(f); }, hello, lastRx: () => last };
}
