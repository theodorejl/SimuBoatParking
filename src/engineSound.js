// Voix de moteur synthétisée. Fonctionne avec un AudioContext ou un OfflineAudioContext (rendu de contrôle hors ligne).
//
// Principe : un moteur à 4 temps fait une explosion par cylindre tous les 2 tours. On dessine ces explosions
// (attaque rapide, décroissance, petite résonance, un peu de grain), avec leurs irrégularités d'un cylindre à
// l'autre et d'un cycle à l'autre, sur 2 cycles complets. Cette forme d'onde devient une PeriodicWave : le
// navigateur la rejoue à la fréquence voulue sans repliement (aliasing), quel que soit le régime.
// Les résonances de coque et d'échappement, elles, ne bougent pas avec le régime : ce sont des filtres fixes.
// La charge (poussée) ouvre le filtre et sature légèrement le son : il grogne quand on accélère embrayé.

const rng = (a = 1) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Types de moteurs. offs / amps : décalage (fraction d'intervalle d'allumage) et force de chaque cylindre ;
// res : résonateurs fixes [fréquence, Q, niveau] (bloc, échappement) que chaque explosion fait sonner ;
// knock : bruit déclenché par les explosions [fréquence, Q, niveau au ralenti, niveau en charge].
export const ENGINES = {
  // diesel marin 3 cylindres (Yanmar 3YM, Volvo D1/D2) : « tac-tac-tac » sec au ralenti, échappement humide
  diesel3: { cyl: 3, width: 0.06, click: [0.09, 0.9], grit: 0.15, jit: 0.04, offs: [0, 0.02, -0.03], amps: [1, 0.9, 0.95],
    sub: [58, 7], body: [130, 4], lp: [330, 0.07, 520], res: [[300, 3, 1.5], [620, 2.5, 0.5]], knock: [1500, 0.8, 0.05, 0.05], wet: [420, 0.05], rumble: [95, 0.2, 0.35],
    drive: [1.4, 1.2], gain: 0.34 },
  // diesel marin 4 cylindres (Yanmar 4JH, Volvo D2-55/75) : plus rond
  diesel4: { cyl: 4, width: 0.065, click: [0.1, 0.8], grit: 0.12, jit: 0.03, offs: [0, 0.015, -0.02, 0.01], amps: [1, 0.93, 0.97, 0.9],
    sub: [60, 7], body: [140, 4], lp: [340, 0.07, 520], res: [[290, 3, 1.4], [600, 2.5, 0.45]], knock: [1400, 0.8, 0.05, 0.05], wet: [400, 0.045], rumble: [95, 0.2, 0.35],
    drive: [1.4, 1.2], gain: 0.34 },
  // gros diesel V12 de yacht (MTU 12V 2000) : grave, plein, turbo ; échappement humide au ralenti
  mtu12: { cyl: 12, width: 0.11, click: [0.13, 0.55], grit: 0.1, jit: 0.025, offs: [0, 0.03, -0.02, 0.04, -0.03, 0.02, -0.04, 0.03, -0.02, 0.01, -0.03, 0.02], amps: [1, 0.9, 0.95, 0.88, 1, 0.92, 0.97, 0.9, 0.94, 0.89, 1, 0.91],
    sub: [46, 8], body: [105, 4], lp: [300, 0.05, 450], res: [[210, 3, 1.2], [480, 2.5, 0.4]], knock: [1200, 0.8, 0.03, 0.04], wet: [380, 0.05], rumble: [80, 0.25, 0.4],
    drive: [1.3, 1.3], gain: 0.36 },
  // hors-bord V8 (gros hors-bord moderne) : vilebrequin à 90°, allumages inégaux par banc -> « glouglou » au ralenti,
  // échappement dans le moyeu d'hélice (sous l'eau) ; en charge : grondement plein, admission et sifflement de l'embase
  v8: { cyl: 8, width: 0.1, click: [0.12, 0.5], grit: 0.1, jit: 0.03, offs: [0, 0.07, -0.05, 0.09, -0.06, 0.04, -0.08, 0.05], amps: [1, 0.82, 0.95, 0.8, 1, 0.85, 0.92, 0.8],
    sub: [66, 7], body: [180, 4], lp: [330, 0.05, 520], res: [[240, 3, 1.0], [440, 2, 0.4]], knock: [1100, 0.7, 0.03, 0.04], burble: [220, 0.14], rumble: [100, 0.3, 0.6], roar: [210, 0.6, 0.5], tonal: 0.55,
    drive: [1.2, 1.5], gain: 0.3 },
};

// Forme d'onde de 2 cycles moteur -> PeriodicWave (fondamentale = 1 / (2 cycles) = régime / 240 tr).
// 1024 harmoniques : au ralenti (≈ 3,5 Hz de fondamentale) le contenu monte à ~3,5 kHz, assez pour le claquement.
export function pulseWave(ctx, spec, seed = 1) {
  const R = rng(seed), CYC = 2, N = spec.cyl * CYC, M = 4096, x = new Float32Array(M);
  for (let k = 0; k < N; k++) {
    const ci = k % spec.cyl, t0 = (k + spec.offs[ci] + (R() - 0.5) * 2 * spec.jit) / N, a = spec.amps[ci] * (0.9 + 0.1 * R());
    const w = spec.width / N;   // largeur du pic, en fraction de la période totale
    for (let i = 0; i < M; i++) {
      let t = i / M - t0; if (t < 0) t += 1; if (t > 8 * w) continue;
      const u = t / w, env = u * u * Math.exp(2 - 2 * u);   // poussée de la combustion : pic à u = 1, retombe en ~4 w
      const v = t / (w * spec.click[0]), clk = v < 12 ? v * Math.exp(1 - v) : 0;   // claquement bref au début (fait sonner les résonateurs)
      x[i] += a * (env * (1 + spec.grit * (R() * 2 - 1)) + spec.click[1] * clk * (1 + 0.3 * (R() * 2 - 1)));
    }
  }
  let mean = 0; for (const v of x) mean += v; mean /= M; for (let i = 0; i < M; i++) x[i] -= mean;
  const H = 1024, re = new Float32Array(H + 1), im = new Float32Array(H + 1), cs = new Float32Array(M), sn = new Float32Array(M);
  for (let i = 0; i < M; i++) { cs[i] = Math.cos(2 * Math.PI * i / M); sn[i] = Math.sin(2 * Math.PI * i / M); }
  for (let h = 1; h <= H; h++) {
    let c = 0, s = 0;
    for (let i = 0, j = 0; i < M; i++, j = (j + h) & (M - 1)) { c += x[i] * cs[j]; s += x[i] * sn[j]; }
    re[h] = 2 * c / M; im[h] = 2 * s / M;
  }
  return ctx.createPeriodicWave(re, im);
}

let NOISE = null;
function noiseBuf(ctx) {
  if (NOISE && NOISE.sampleRate === ctx.sampleRate) return NOISE;
  const R = rng(7), len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = R() * 2 - 1;
  return (NOISE = b);
}
const tanhCurve = () => { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(1.6 * x) / Math.tanh(1.6); } return c; };

export class EngineVoice {
  // type : 'diesel3' | 'diesel4' | 'v8' ; detune : écart de régime (moteurs jumeaux jamais parfaitement synchrones)
  constructor(ctx, dest, type, seed = 1, detune = 1, level = 1) {
    const c = this.c = ctx, sp = this.sp = ENGINES[type]; this.type = type; this.detune = detune; this.level = level; this.nodes = [];
    const keep = n => { this.nodes.push(n); return n; };
    const bq = (type, f, q = 0.7, g = 0) => { const b = keep(c.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
    this.out = keep(c.createGain()); this.out.gain.value = 0; this.out.connect(dest);
    // corps : explosions -> saturation douce (charge) -> résonances fixes -> filtre qui s'ouvre avec le régime et la charge
    this.osc = keep(c.createOscillator()); this.osc.setPeriodicWave(pulseWave(c, sp, seed)); this.osc.frequency.value = 800 / 240;
    this.drive = keep(c.createGain()); this.drive.gain.value = sp.drive[0];
    const sh = keep(c.createWaveShaper()); sh.curve = tanhCurve(); sh.oversample = '2x';
    const hp = bq('highpass', 28, 0.7), sub = bq('peaking', sp.sub[0], 0.9, sp.sub[1]), body = bq('peaking', sp.body[0], 1.2, sp.body[1]);
    this.lp = bq('lowpass', sp.lp[0], 0.6); this.lp2 = bq('lowpass', sp.lp[0] * 1.2, 0.5);   // deux passe-bas en série : son sourd, sans aigus électroniques
    // deuxième jeu d'explosions, un peu désaccordé et d'une autre graine : les cylindres ne sont jamais synchrones, pas de motif répété
    this.osc2 = keep(c.createOscillator()); this.osc2.setPeriodicWave(pulseWave(c, sp, seed + 101)); this.osc2.frequency.value = 800 / 240; this.g2 = keep(c.createGain()); this.g2.gain.value = 0.7; this.osc2.connect(this.g2); this.g2.connect(this.drive);
    // vacillement lent du régime (le moteur n'est jamais exactement stable)
    { const wn = keep(c.createBufferSource()); wn.buffer = noiseBuf(c); wn.loop = true; wn.playbackRate.value = 0.4 + 0.3 * rng(seed + 9)(); const wl = bq('lowpass', 2.2, 0.5), wg = keep(c.createGain()); wg.gain.value = 55; wn.connect(wl); wl.connect(wg); wg.connect(this.osc.detune); wg.connect(this.osc2.detune); wn.start(); this.wob = wg; }
    this.osc.connect(this.drive); this.drive.connect(sh); sh.connect(hp); hp.connect(sub); sub.connect(body); body.connect(this.lp); this.lp.connect(this.lp2); this.tg = keep(c.createGain()); this.lp2.connect(this.tg); this.tg.connect(this.out);
    // résonateurs fixes (bloc moteur, échappement) : chaque explosion les fait sonner, quel que soit le régime
    this.res = sp.res.map(([f, q, g]) => { const b = bq('bandpass', f, q), gg = keep(c.createGain()); gg.gain.value = g; hp.connect(b); b.connect(gg); gg.connect(this.out); return gg; });
    // grain : bruit modulé au rythme des explosions (cliquetis du diesel, glouglou de l'échappement du hors-bord)
    this.am = keep(c.createOscillator()); this.am.type = 'sine'; this.am.frequency.value = 20;
    const noise = () => { const n = keep(c.createBufferSource()); n.buffer = noiseBuf(c); n.loop = true; n.playbackRate.value = 0.9 + 0.2 * rng(seed + 3)(); return n; };
    const amNoise = (filt, mod) => { const n = noise(), g = keep(c.createGain()), d = keep(c.createGain()); g.gain.value = 0; d.gain.value = 0; mod.connect(d); d.connect(g.gain); n.connect(filt); filt.connect(g); g.connect(this.out); n.start(); return { g, d }; };
    if (sp.knock) this.knock = amNoise(bq('bandpass', sp.knock[0], sp.knock[1]), this.osc);   // cliquetis : bruit déclenché par chaque explosion
    if (sp.wet) this.wet = amNoise(bq('bandpass', sp.wet[0], 0.7), this.am);
    if (sp.burble) { this.am2 = keep(c.createOscillator()); this.am2.frequency.value = 4; this.burble = amNoise(bq('lowpass', sp.burble[0], 1.0), this.am2); this.am2.start(); }
    if (sp.whine) { this.wh = keep(c.createOscillator()); this.wh.type = 'sine'; this.whG = keep(c.createGain()); this.whG.gain.value = 0; this.wh.connect(this.whG); this.whG.connect(this.out); this.wh.start(); }
    if (sp.hiss) { const n = noise(), f = bq('highpass', 2600, 0.7); this.hissG = keep(c.createGain()); this.hissG.gain.value = 0; n.connect(f); f.connect(this.hissG); this.hissG.connect(this.out); n.start(); }
    if (sp.rumble) { const n = noise(), f1 = bq('lowpass', sp.rumble[0], 0.7), f2 = bq('lowpass', sp.rumble[0] * 1.3, 0.5); this.rumG = keep(c.createGain()); this.rumG.gain.value = 0; n.connect(f1); f1.connect(f2); f2.connect(this.rumG); this.rumG.connect(this.out); n.start(); }   // grondement de l'échappement et de la coque
    if (sp.roar) { const n = noise(), f = bq('bandpass', sp.roar[0], sp.roar[1]), g = keep(c.createGain()), d = keep(c.createGain()); g.gain.value = 0; d.gain.value = 0; this.am3 = keep(c.createOscillator()); this.am3.frequency.value = 40; this.am3.connect(d); d.connect(g.gain); n.connect(f); f.connect(g); g.connect(this.out); n.start(); this.am3.start(); this.roar = { g, d }; }   // rugissement large bande, haché au rythme des explosions
    this.osc.start(); this.osc2.start(); this.am.start();
    this.gear = 0;
  }
  // rpm : tr/min ; frac : rpm / rpm max ; load : 0..1 (poussée / poussée max) ; t : instant de la consigne ; k : constante de lissage
  set(t, rpm, frac, load, k = 0.06) {
    const sp = this.sp, r = rpm * this.detune, fire = r / 60 * sp.cyl / 2, L = Math.max(0, Math.min(1, load)), F = Math.max(0, Math.min(1, frac));
    const st = (p, v, kk = k) => p.setTargetAtTime(v, t, kk);
    st(this.osc.frequency, r / 240); st(this.osc2.frequency, r / 240 * 1.0035); st(this.am.frequency, fire);
    if (this.tg) st(this.tg.gain, 1 - (sp.tonal ?? 0) * F * (0.5 + 0.5 * L));
    if (this.roar) { const a = sp.roar[2] * (0.15 + 0.85 * F) * (0.3 + 0.7 * L); st(this.roar.g.gain, a * 0.5); st(this.roar.d.gain, a * 0.5); st(this.am3.frequency, fire); }
    if (this.rumG) st(this.rumG.gain, sp.rumble[1] * (0.5 + 0.5 * F) * (0.6 + sp.rumble[2] * L));
    st(this.drive.gain, sp.drive[0] + sp.drive[1] * L);
    st(this.lp.frequency, sp.lp[0] + sp.lp[1] * r + sp.lp[2] * L); st(this.lp2.frequency, (sp.lp[0] + sp.lp[1] * r + sp.lp[2] * L) * 1.2);
    st(this.out.gain, sp.gain * this.level * (0.5 + 0.35 * F + 0.3 * L), 0.08);
    if (this.knock) { const a = sp.knock[2] + sp.knock[3] * L; st(this.knock.g.gain, a * 0.25); st(this.knock.d.gain, a); }
    if (this.wet) { const a = sp.wet[1] * (1 - 0.5 * F); st(this.wet.g.gain, a); st(this.wet.d.gain, a); }
    if (this.burble) { const a = sp.burble[1] * (1 - F) ** 2; st(this.am2.frequency, r / 120); st(this.burble.g.gain, a); st(this.burble.d.gain, a); }
    if (this.wh) { st(this.wh.frequency, r / 60 * sp.whine[0]); st(this.whG.gain, sp.whine[1] * L + sp.whine[2] * F * F); }
    if (this.hissG) st(this.hissG.gain, sp.hiss * F * F);
  }
  // claquement de l'inverseur quand une vitesse s'engage
  clunk(t, dest) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), n = c.createBufferSource(), f = c.createBiquadFilter(), gn = c.createGain();
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 * this.level, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    n.buffer = noiseBuf(c); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.5;
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.06 * this.level, t + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g); g.connect(dest); n.connect(f); f.connect(gn); gn.connect(dest);
    o.start(t); o.stop(t + 0.2); n.start(t); n.stop(t + 0.1);
  }
  dispose() { for (const n of this.nodes) { try { n.stop && n.stop(); } catch (e) { /* déjà arrêté */ } n.disconnect(); } this.nodes = []; }
}

// Choix des voix selon le bateau : catamaran = 2 diesels (un par moteur) ; semi-rigide 1500 ch = gros hors-bord,
// deux voix V8 très légèrement désaccordées (moteurs jumelés) ; voilier = 1 diesel, 3 ou 4 cylindres selon la puissance.
export function enginePlan(p) {
  const hp = p.boat.hp;
  if (p.outboard) return [{ type: 'v8', seed: 11, detune: 1, level: 0.8, eng: 0 }, { type: 'v8', seed: 29, detune: 1.006, level: 0.55, eng: 0 }];
  if (p.boat.type === 'yacht') return [{ type: 'mtu12', seed: 41, detune: 1, level: 0.85, eng: 0, pan: -0.3 }, { type: 'mtu12', seed: 53, detune: 1.003, level: 0.85, eng: 1, pan: 0.3 }];
  const type = hp >= 40 ? 'diesel4' : 'diesel3';
  if (p.twin) return [{ type, seed: 5, detune: 1, level: 0.8, eng: 0, pan: -0.35 }, { type, seed: 17, detune: 1.004, level: 0.8, eng: 1, pan: 0.35 }];
  return [{ type, seed: 5, detune: 1, level: 1, eng: 0 }];
}
