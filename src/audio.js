// Sons synthétisés : moteur(s) (voir engineSound.js), propulseur d'étrave, vent, ressac, mouettes, chocs et gerbes d'eau.
import { EngineVoice, enginePlan } from './engineSound.js';
export class Sound {
  constructor() { this.ctx = null; this.on = true; this.gullT = 6; this.voices = []; this.boatKey = ''; }
  init() {
    if (this.ctx) return;
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    // sortie : compresseur doux (aucune saturation quand moteur, choc et gerbe s'additionnent)
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.25;
    comp.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = 0.5; this.master.connect(comp);
    this.engBus = c.createGain(); this.engBus.gain.value = 1; this.engBus.connect(this.master);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = 0.5; this.bp = bp;
    this.windGain = c.createGain(); this.windGain.gain.value = 0; n.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.master); n.start();
    // ressac : bruit grave, modulé lentement (clapotis contre les coques et les pontons)
    const n2 = c.createBufferSource(); n2.buffer = buf; n2.loop = true; n2.playbackRate.value = 0.7;
    const wl = c.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 420; this.waveLp = wl;
    this.waveGain = c.createGain(); this.waveGain.gain.value = 0.0;
    const lfo = c.createOscillator(), lfoG = c.createGain(); lfo.frequency.value = 0.23; lfoG.gain.value = 0.035; lfo.connect(lfoG); lfoG.connect(this.waveGain.gain); lfo.start();
    n2.connect(wl); wl.connect(this.waveGain); this.waveGain.connect(this.master); n2.start();
    // propulseur d'étrave : sifflement du moteur électrique + brassage d'eau
    this.btGain = c.createGain(); this.btGain.gain.value = 0; this.btGain.connect(this.master);
    this.btO = c.createOscillator(); this.btO.type = 'sawtooth'; this.btO.frequency.value = 150;
    const btLp = c.createBiquadFilter(); btLp.type = 'lowpass'; btLp.frequency.value = 900; this.btO.connect(btLp); btLp.connect(this.btGain); this.btO.start();
    const n3 = c.createBufferSource(); n3.buffer = buf; n3.loop = true; const btBp = c.createBiquadFilter(); btBp.type = 'bandpass'; btBp.frequency.value = 350; btBp.Q.value = 0.8;
    const btN = c.createGain(); btN.gain.value = 1.6; n3.connect(btBp); btBp.connect(btN); btN.connect(this.btGain); n3.start();
  }
  resume() { this.ctx && this.on && this.ctx.resume(); }
  suspend() { this.ctx && this.ctx.suspend(); }
  toggle() { this.on = !this.on; if (this.ctx) this.on ? this.ctx.resume() : this.ctx.suspend(); }
  // voix de moteur selon le bateau (reconstruites quand on change de bateau)
  engines(p) {
    const key = p.boat.id + (p.twin ? 'T' : '');
    if (key === this.boatKey) return; this.boatKey = key;
    for (const v of this.voices) { v.dispose(); v.pan && v.pan.disconnect(); }
    const c = this.ctx;
    this.voices = enginePlan(p).map(pl => {
      let dest = this.engBus, pan = null;
      if (pl.pan && c.createStereoPanner) { pan = c.createStereoPanner(); pan.pan.value = pl.pan; pan.connect(this.engBus); dest = pan; }
      const v = new EngineVoice(c, dest, pl.type, pl.seed, pl.detune, pl.level); v.eng = pl.eng; v.pan = pan; v.dest = dest; return v;
    });
  }
  update(s, w, dt = 1 / 60, p = {}, sea = null) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    if (p.boat) {
      this.engines(p);
      for (const v of this.voices) {
        // houle : quand la proue plonge, la poupe se soulève et l'hélice se désamorce (régime qui s'envole, charge qui tombe) ;
        // quand la proue remonte, la charge augmente et le moteur peine
        const hk = sea ? Math.min(1, sea.H / 1.0) : 0, vp = sea ? sea.vp : 0;
        const vent = hk * Math.min(1, Math.max(0, -vp) * 1.6), lug = hk * Math.min(1, Math.max(0, vp) * 1.6);
        const e = s.eng ? s.eng[v.eng] : s, rpm = (p.rpmMax || 3000) * e.n * (1 + 0.11 * vent - 0.04 * lug), engaged = e.gear !== 0 && e.shiftT <= 0;
        const ni = p.nIdle ?? 0.3, load0 = engaged ? Math.min(1, Math.max(Math.abs(e.T || 0) / (p.T0 || 4000), (e.n - ni) / (1 - ni))) : 0;   // poussée au démarrage, gaz ensuite
        const load = engaged ? Math.min(1, load0 * (1 - 0.45 * vent + 0.25 * lug)) : 0;
        v.set(t, rpm, e.n, load);
        if (engaged && !v.gear && v.level > 0.6) v.clunk(t, v.dest);   // l'inverseur claque en s'engageant
        v.gear = engaged ? e.gear : 0;
      }
    }
    const bt = Math.abs(s.bt || 0);
    this.btGain.gain.setTargetAtTime(0.09 * bt, t, 0.06); this.btO.frequency.setTargetAtTime(90 + 160 * bt, t, 0.15);
    this.windGain.gain.setTargetAtTime(Math.min(0.25, w.kn * 0.008), t, 0.3); this.bp.frequency.setTargetAtTime(300 + w.kn * 30, t, 0.3);
    const wh = sea ? sea.H : 0;
    this.waveGain.gain.setTargetAtTime(0.05 + Math.min(0.1, w.kn * 0.004) + Math.min(0.22, 0.2 * wh), t, 0.5); this.waveLp.frequency.setTargetAtTime(420 + 500 * Math.min(1, wh), t, 0.5);
    this.gullT -= dt; if (this.gullT < 0) { this.gullT = 9 + Math.random() * 16; this.gull(); }
  }
  gull() { // cri de mouette : quelques glissandos descendants
    const c = this.ctx, t0 = c.currentTime, n = 2 + Math.floor(Math.random() * 3), pan = c.createStereoPanner ? c.createStereoPanner() : null;
    const out = c.createGain(); out.gain.value = 0.05; if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; out.connect(pan); pan.connect(this.master); } else out.connect(this.master);
    for (let i = 0; i < n; i++) {
      const ts = t0 + i * (0.28 + Math.random() * 0.1), o = c.createOscillator(), g = c.createGain(), bp = c.createBiquadFilter();
      o.type = 'sawtooth'; bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 3;
      o.frequency.setValueAtTime(1700 + Math.random() * 300, ts); o.frequency.exponentialRampToValueAtTime(950, ts + 0.22);
      g.gain.setValueAtTime(0.0001, ts); g.gain.exponentialRampToValueAtTime(1, ts + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.24);
      o.connect(bp); bp.connect(g); g.connect(out); o.start(ts); o.stop(ts + 0.26);
    }
  }
  thud(v) {
    if (!this.ctx) return; const c = this.ctx, g = c.createGain(), o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 70;
    g.gain.value = Math.min(0.9, 0.2 + v * 0.6); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5); o.frequency.exponentialRampToValueAtTime(30, c.currentTime + 0.4);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + 0.5);
  }
  // étrave qui retombe dans la vague : coup sourd de la coque (grave, très court), claque plus aiguë et gerbe, puis résonance de la coque
  slam(k, size = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    this.thud(0.35 + 0.9 * k * size); this.splash(0.4 + 1.2 * k);
    const src = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter();
    src.buffer = this.noise; lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(120, t + 0.35);
    g.gain.setValueAtTime(Math.min(0.7, 0.15 + 0.6 * k), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.45);
  }
  splash(v) {
    if (!this.ctx) return; const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), bp = c.createBiquadFilter();
    src.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.7;
    g.gain.setValueAtTime(Math.min(0.5, 0.1 + v * 0.3), c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.6);
    src.connect(bp); bp.connect(g); g.connect(this.master); src.start(); src.stop(c.currentTime + 0.65);
  }
}
