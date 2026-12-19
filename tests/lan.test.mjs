// Salon des manettes : attribution des numéros de joueur, conservation à la reconnexion, libération au bout de 90 s, limite de 8.
import { createLobby, MAX_PLAYERS, SLOT_KEEP_MS, PAD_ONLINE_MS } from '../tools/lan-plugin.mjs';
let fail = 0; const ok = (n, c, i = '') => { console.log((c ? 'OK   ' : 'FAIL ') + n + ' ' + i); if (!c) fail++; };
let t = 0; const L = createLobby(() => t);
ok('premier téléphone : joueur 1 (numéro 0)', L.join('a').slot === 0);
ok('deuxième et troisième : numéros suivants', L.join('b').slot === 1 && L.join('c').slot === 2);
ok('même téléphone qui se ré-annonce : même numéro', L.join('b').slot === 1);
ok('huit joueurs au plus', ['d', 'e', 'g', 'h', 'i'].every((id, k) => L.join(id).slot === k + 3) && L.join('j') === null);
t += PAD_ONLINE_MS + 100;
ok('sans signe de vie depuis 2,5 s : hors ligne, numéro gardé', L.roster().every(r => !r.online) && L.slotOf('b') === 1);
L.touch('b'); ok('un message le remet en ligne', L.roster().find(r => r.id === 'b').online && !L.roster().find(r => r.id === 'a').online);
t += SLOT_KEEP_MS; L.touch('b');
ok('après 90 s sans nouvelles, la place est libérée pour un nouvel arrivant', L.join('f').slot === 0);
{ const t0 = t; const L3 = createLobby(() => t); L3.join('x'); L3.join('y'); t += 20000; L3.touch('y'); L3.prune(); ok('nouvelle séance : la manette muette est oubliée, la manette en ligne garde sa place', L3.slotOf('x') === undefined && L3.slotOf('y') === 1 && L3.join('z').slot === 0); }
ok('constantes', MAX_PLAYERS === 8 && SLOT_KEEP_MS === 90000);
console.log(fail ? `\n${fail} ÉCHEC(S)` : '\nTout est bon'); process.exit(fail ? 1 : 0);
