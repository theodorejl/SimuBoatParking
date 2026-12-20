// Bruitage de vomissement synthétisé (aucun fichier audio) : deux haut-le-cœur graves, un jet de bruit filtré qui s'enroue,
// quelques éclaboussures. Chaque fois un peu plus long. À remplacer plus tard par un vrai son si on en fournit un.
let ac = null;
export function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; } }
let noise = null;
const noiseBuf = () => noise || (noise = (() => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })());
export function vomitSound(pan = 0, n = 1) {
  if (!ac) return; const t0 = ac.currentTime + 0.02, dur = Math.min(1.8, 0.7 + 0.12 * n), out = ac.createGain(), pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
  out.gain.value = 0.7; if (pn) { pn.pan.value = pan; out.connect(pn); pn.connect(ac.destination); } else out.connect(ac.destination);
  const src = (buf, t, d) => { const s = ac.createBufferSource(); s.buffer = buf; s.start(t, Math.random(), d); return s; };
  const env = (g, t, pts) => { g.gain.setValueAtTime(0.0001, t); for (const [dt, v] of pts) g.gain.linearRampToValueAtTime(v, t + dt); };
  for (const dt of [0, 0.22]) {   // haut-le-cœur : « hup »
    const s = src(noiseBuf(), t0 + dt, 0.2), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = 220; f.Q.value = 2; env(g, t0 + dt, [[0.04, 0.9], [0.18, 0.0001]]); s.connect(f); f.connect(g); g.connect(out);
    const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(130, t0 + dt); o.frequency.exponentialRampToValueAtTime(80, t0 + dt + 0.18); env(og, t0 + dt, [[0.03, 0.25], [0.17, 0.0001]]); o.connect(og); og.connect(out); o.start(t0 + dt); o.stop(t0 + dt + 0.2);
  }
  const t1 = t0 + 0.5, s = src(noiseBuf(), t1, dur), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();   // le jet
  f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(420, t1); f.frequency.exponentialRampToValueAtTime(190, t1 + dur);
  env(g, t1, [[0.12, 0.8], [dur * 0.7, 0.6], [dur, 0.0001]]); lfo.frequency.value = 9 + n; lg.gain.value = 0.35; lfo.connect(lg); lg.connect(g.gain); lfo.start(t1); lfo.stop(t1 + dur);
  s.connect(f); f.connect(g); g.connect(out);
  const o = ac.createOscillator(), og = ac.createGain(), lp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(115, t1); o.frequency.exponentialRampToValueAtTime(62, t1 + dur); lp.type = 'lowpass'; lp.frequency.value = 520;
  env(og, t1, [[0.15, 0.3], [dur * 0.8, 0.22], [dur, 0.0001]]); o.connect(lp); lp.connect(og); og.connect(out); o.start(t1); o.stop(t1 + dur + 0.05);
  for (let i = 0; i < 3 + Math.min(n, 4); i++) { const ts = t1 + dur * 0.55 + i * 0.11 + Math.random() * 0.05, sp = src(noiseBuf(), ts, 0.07), hp = ac.createBiquadFilter(), sg = ac.createGain(); hp.type = 'highpass'; hp.frequency.value = 1100; env(sg, ts, [[0.005, 0.5], [0.06, 0.0001]]); sp.connect(hp); hp.connect(sg); sg.connect(out); }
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
