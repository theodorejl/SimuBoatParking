// Bruitage de vomissement synthétisé (aucun fichier audio) : deux haut-le-cœur graves, un jet de bruit filtré qui s'enroue,
// quelques éclaboussures. Chaque fois un peu plus long. À remplacer plus tard par un vrai son si on en fournit un.
let ac = null;
export function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; } }
let noise = null;
const noiseBuf = () => noise || (noise = (() => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })());
export function vomitSound(pan = 0, n = 1) {
  if (!ac) return; const T0 = ac.currentTime + 0.03, R = Math.random, out = ac.createGain(), pn = ac.createStereoPanner ? ac.createStereoPanner() : null, lim = ac.createDynamicsCompressor();
  // très fort : le bruit du bateau est écrasé pendant le vomi (voir multi.js) et un limiteur évite la saturation
  lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2; lim.connect(ac.destination);
  out.gain.value = 3.6; if (pn) { pn.pan.value = pan; out.connect(pn); pn.connect(lim); } else out.connect(lim);
  const nz = (t, d) => { const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.start(t, R() * 1.5, d + 0.05); s.stop(t + d + 0.06); return s; };
  const bq = (type, f, q = 1) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const env = (g, t, pts) => { g.gain.setValueAtTime(0.0001, t); let tt = t; for (const [dt, v] of pts) { tt = t + dt; g.gain.linearRampToValueAtTime(Math.max(v, 0.0001), tt); } };
  // voix humaine grossière : dents de scie (cordes vocales) filtrées par deux formants ; fry = rugosité (modulation d'amplitude rapide), vib = vibrato
  const voice = (t, d, f0, f1, F1, F2, amp, fry = 0.5, vib = 0) => {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), m = ac.createGain(); o.type = 'sawtooth'; o2.type = 'sawtooth'; o2.detune.value = 14;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o2.frequency.setValueAtTime(f0, t); o2.frequency.exponentialRampToValueAtTime(f1, t + d);
    if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5 + R(); lg.gain.value = vib; l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); l.start(t); l.stop(t + d + 0.1); }
    const fr = ac.createOscillator(), fg = ac.createGain(); fr.type = 'square'; fr.frequency.value = 38 + R() * 30; fg.gain.value = fry * 0.5; m.gain.value = 1 - fry * 0.5; fr.connect(fg); fg.connect(m.gain); fr.start(t); fr.stop(t + d + 0.1);
    o.connect(m); o2.connect(m); env(g, t, [[0.03, amp], [d * 0.7, amp * 0.8], [d, 0.0001]]);
    for (const [fa, fb, q, k] of [[F1[0], F1[1], 5, 1], [F2[0], F2[1], 6, 0.6]]) { const f = bq('bandpass', fa, q), fg2 = ac.createGain(); f.frequency.setValueAtTime(fa, t); f.frequency.linearRampToValueAtTime(fb, t + d); fg2.gain.value = k; m.connect(f); f.connect(fg2); fg2.connect(g); }
    g.connect(out); o.start(t); o2.start(t); o.stop(t + d + 0.1); o2.stop(t + d + 0.1);
  };
  const hiss = (t, d, f, q, amp, f2 = f) => { const s = nz(t, d), b = bq('bandpass', f, q), g = ac.createGain(); b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, [[d * 0.25, amp], [d, 0.0001]]); s.connect(b); b.connect(g); g.connect(out); };
  const blip = (t, f, a, d = 0.07, up = 1.7) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * up, t + d); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d * 1.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + d * 1.4); };
  const splat = (t, a) => { const s = nz(t, 0.25), lp = bq('lowpass', 1500, 0.9), g = ac.createGain(); lp.frequency.setValueAtTime(1600, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.22); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24); s.connect(lp); lp.connect(g); g.connect(out); blip(t, 170, a * 0.9, 0.12, 0.45); };
  // 1. haut-le-cœur : « hup… hurk… » de plus en plus profonds, avec un petit râle de gorge
  const retches = 2 + (n > 2 ? 1 : 0); let t = T0;
  for (let i = 0; i < retches; i++) {
    voice(t, 0.2 + 0.03 * i, 150 + 18 * i, 215 + 20 * i, [480, 620], [1250, 1500], 0.55 + 0.1 * i, 0.9);
    hiss(t, 0.2, 900, 1.4, 0.35); hiss(t + 0.02, 0.16, 260, 2, 0.4);
    t += 0.34 + 0.05 * i;
  }
  // 2. inspiration entre les dents, puis le grand « BLEUUARGH » : voix qui chute en s'ouvrant de « eu » à « a », bruit mouillé qui gargouille
  hiss(t, 0.22, 1400, 0.8, 0.22, 2600); t += 0.3;
  const dur = 1.0 + 0.1 * Math.min(n, 5);
  voice(t, dur, 210, 82, [[420, 780]][0], [1150, 1300], 0.7, 0.55, 22);
  voice(t + 0.05, dur * 0.8, 105, 70, [300, 420], [900, 800], 0.25, 0.4, 10);
  const jet = nz(t + 0.08, dur), jb = bq('bandpass', 520, 2.6), jg = ac.createGain(), am = ac.createOscillator(), amg = ac.createGain();
  jb.frequency.setValueAtTime(620, t + 0.08); jb.frequency.exponentialRampToValueAtTime(240, t + 0.08 + dur); env(jg, t + 0.08, [[0.12, 0.85], [dur * 0.65, 0.7], [dur, 0.0001]]);
  am.frequency.value = 13 + 2 * n; amg.gain.value = 0.45; am.connect(amg); amg.connect(jg.gain); am.start(t); am.stop(t + dur + 0.2);
  jet.connect(jb); jb.connect(jg); jg.connect(out);
  hiss(t + 0.1, dur * 0.9, 2600, 0.9, 0.2, 1200);
  const nb = 9 + 2 * Math.min(n, 5); for (let i = 0; i < nb; i++) blip(t + 0.15 + R() * dur * 0.95, 230 + R() * 650, 0.16 + R() * 0.16, 0.04 + R() * 0.06, 1.5 + R());
  // 3. ça éclabousse l'objectif et le pont : « splotch » lourds puis gouttes qui tombent
  const ns = 4 + Math.min(n, 4); for (let i = 0; i < ns; i++) splat(t + dur * 0.45 + i * (0.12 + R() * 0.09), 0.3 + R() * 0.25);
  const te = t + dur + 0.25; for (let i = 0; i < 5; i++) blip(te + i * (0.16 + 0.07 * i) + R() * 0.05, 520 + R() * 360, 0.22 - i * 0.025, 0.09, 0.55);
  // 4. soulagement : long souffle, puis un petit gémissement pitoyable
  hiss(te + 0.1, 0.7, 1800, 0.6, 0.22, 900);
  voice(te + 0.95, 0.55 + 0.05 * Math.min(n, 4), 175, 118, [470, 400], [1050, 900], 0.3, 0.2, 18);
}

// Choc de coque : un coup sourd (sinus grave qui chute) et un craquement de bruit filtré. p : force de 0,4 à 1,6.
export function hitSound(pan = 0, p = 1) {
  if (!ac) return; const t0 = ac.currentTime + 0.01, out = ac.createGain(), pn = ac.createStereoPanner ? ac.createStereoPanner() : null; out.gain.value = Math.min(1, 0.45 * p);
  if (pn) { pn.pan.value = pan; out.connect(pn); pn.connect(ac.destination); } else out.connect(ac.destination);
  const o = ac.createOscillator(), og = ac.createGain(); o.frequency.setValueAtTime(130, t0); o.frequency.exponentialRampToValueAtTime(38, t0 + 0.28); og.gain.setValueAtTime(1, t0); og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32); o.connect(og); og.connect(out); o.start(t0); o.stop(t0 + 0.35);
  const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8; g.gain.setValueAtTime(0.9, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16); s.connect(f); f.connect(g); g.connect(out); s.start(t0, Math.random(), 0.2);
}
// Naufrage : un long glouglou de bruit qui descend dans les graves.
export function sinkSound(pan = 0) {
  if (!ac) return; const t0 = ac.currentTime + 0.01, out = ac.createGain(), pn = ac.createStereoPanner ? ac.createStereoPanner() : null; out.gain.value = 0.55;
  if (pn) { pn.pan.value = pan; out.connect(pn); pn.connect(ac.destination); } else out.connect(ac.destination);
  const s = ac.createBufferSource(); s.buffer = noiseBuf(); const f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(1400, t0); f.frequency.exponentialRampToValueAtTime(120, t0 + 2.4);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.9, t0 + 0.2); g.gain.exponentialRampToValueAtTime(0.001, t0 + 2.6); lfo.frequency.value = 7; lg.gain.value = 0.4; lfo.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(out); lfo.start(t0); lfo.stop(t0 + 2.7); s.start(t0, Math.random(), 2.6);
}
