// Son du SeaZen, synthétisé (aucun fichier audio), dans le même esprit que le semi-rigide (audio.js) :
//  - moteur électrique : sifflement de l'onduleur et ronronnement qui suivent le régime de l'hélice, brassage d'eau de l'hélice ;
//  - coque dans l'eau : clapot et vague d'étrave en déplacement, rugissement du planing, claques des vagues sous la coque ;
//  - sur foils : la coque quitte l'eau, il ne reste que le vent apparent, l'eau qui file sur les mâts et les ailes, les touchers de crête,
//    le gargouillis quand une aile ventile, le « fouett » du décollage et le choc de l'amerrissage ;
//  - ambiance : vent, léger clapotis contre la coque à l'arrêt.
// Tout est calé à l'oreille : les niveaux et les fréquences sont des choix du jeu, pas des mesures.
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const KN = 0.514444;

let shared = null;
export const sharedSolarSound = () => shared || (shared = createSolarSound());   // un seul contexte audio pour le solo et le multijoueur

export function createSolarSound() {
  const voices = new Map();
  let duckK = 1, duckT = 0;
  let c = null, master, noise, nodes = null, slapAcc = 0, tapAcc = 0, lastFh = 0, lastVent = 1, t = 0, level = 0;
  const api = {
    get ready() { return !!c; },
    unlock() {
      if (c) { if (c.state === 'suspended') c.resume(); return; }
      try { c = new (window.AudioContext || window.webkitAudioContext)(); } catch { c = null; return; }
      build(); if (c.state === 'suspended') c.resume();
    },
    duck(k, secs) { duckK = k; duckT = secs; },   // baisse le bateau pendant un événement fort (vomi)
    suspend() { if (c && c.state === 'running') c.suspend(); },
    resume() { if (c && c.state === 'suspended') c.resume(); },
    // appelé à chaque image ; st : état physique du bateau ; o : { run, warp, foils, H (hauteur des vagues, m), windKn }
    // autres bateaux (multijoueur) : moteur et sillage atténués par la distance, placés à gauche ou à droite selon leur position par rapport à l'auditeur
    // list : [{ id, thr, speed, x, y, silent }], me : état de l'auditeur
    others(list, me, run) {
      if (!c || !nodes) return; const t1 = c.currentTime, seen = new Set();
      for (const b of list) {
        seen.add(b.id); let v = voices.get(b.id);
        if (!v) {
          const o = c.createOscillator(), o2 = c.createOscillator(), lp = filt('lowpass', 500, 0.8), gm = c.createGain(), nb = noiseSrc(1), bp = filt('bandpass', 700, 0.6), gh = c.createGain(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
          o.type = 'sawtooth'; o2.type = 'triangle'; o.connect(lp); o2.connect(lp); lp.connect(gm); gm.connect(g); nb.connect(bp); bp.connect(gh); gh.connect(g); g.gain.value = 0; if (p) { g.connect(p); p.connect(master); } else g.connect(master); o.start(); o2.start();
          v = { o, o2, lp, gm, bp, gh, g, p }; voices.set(b.id, v);
        }
        const dx = b.x - me.x, dy = b.y - me.y, d = Math.hypot(dx, dy), att = run && !b.silent ? 1 / Math.pow(1 + d / 22, 1.4) : 0, thr = Math.abs(b.thr || 0), kn = Math.abs(b.speed || 0) / KN;
        const f0 = 48 + 250 * thr; v.o.frequency.setTargetAtTime(f0, t1, 0.1); v.o2.frequency.setTargetAtTime(f0 * 2.005, t1, 0.1); v.lp.frequency.setTargetAtTime(260 + 1300 * thr, t1, 0.1);
        v.gm.gain.setTargetAtTime(0.02 + 0.16 * Math.sqrt(thr), t1, 0.1); v.bp.frequency.setTargetAtTime(500 + 50 * kn, t1, 0.2); v.gh.gain.setTargetAtTime(0.5 * Math.pow(clamp(kn / 30, 0, 1), 1.2), t1, 0.2);
        v.g.gain.setTargetAtTime(att * 0.8, t1, 0.12);
        if (v.p) v.p.pan.setTargetAtTime(clamp(((dx * -Math.sin(me.h) + dy * Math.cos(me.h)) / (d + 3)) * 1.1, -1, 1), t1, 0.1);
      }
      for (const [id, v] of voices) if (!seen.has(id)) { v.g.gain.setTargetAtTime(0, t1, 0.1); }
    },
    update(dt, st, o) {
      if (!c || !nodes) return; t = c.currentTime;
      const want = o.run ? (o.warp > 1 ? 0.25 : 1) : 0; level += (want - level) * Math.min(1, dt * 6);
      duckT -= dt; master.gain.setTargetAtTime(0.62 * level * (duckT > 0 ? duckK : 1), t, duckT > 0 ? 0.05 : 0.5);
      if (level < 0.01 && !o.run) return;
      const kn = Math.abs(st.speed || 0) / KN, thr = Math.abs(st.thr || 0), rev = (st.thr || 0) < -0.02;
      const fh = st.fhs || 0, fl = o.foils ? sstep(0.05, 0.5, fh) : 0, hw = 1 - fl;   // hw : part de la coque encore dans l'eau
      const wP = st.wP || 0, H = clamp(o.H, 0, 3), n = nodes;
      // --- moteur : fréquence ∝ régime de l'hélice (thr), niveau ∝ charge (thr au cube : loi d'hélice)
      const load = thr * thr * thr, f0 = 48 + 250 * thr * (rev ? 0.8 : 1);
      n.o1.frequency.setTargetAtTime(f0, t, 0.08); n.o2.frequency.setTargetAtTime(f0 * 2.005, t, 0.08); n.o3.frequency.setTargetAtTime(380 + 2900 * thr, t, 0.08);
      n.mLp.frequency.setTargetAtTime(260 + 1500 * thr, t, 0.1);
      n.gHum.gain.setTargetAtTime(0.006 + 0.075 * Math.sqrt(thr) + 0.05 * load, t, 0.1);
      n.gWhine.gain.setTargetAtTime(0.0008 + 0.011 * Math.pow(thr, 0.7) + 0.012 * load, t, 0.1);
      // hélice : brassage d'eau (sous l'eau, donc étouffé) et, quand elle charge fort, un peu de cavitation
      n.pBp.frequency.setTargetAtTime(380 + 900 * thr, t, 0.15); n.gProp.gain.setTargetAtTime(0.01 + 0.2 * Math.pow(thr, 1.6) + 0.08 * load, t, 0.12);
      // --- coque dans l'eau
      const disp = clamp(kn / 7, 0, 1) * (1 - 0.65 * wP), plan = clamp(kn / 36, 0, 1);
      const bowWob = 0.75 + 0.25 * Math.sin(t * (1.1 + 0.4 * H) + 1.7) * Math.sin(t * 0.37);
      n.dLp.frequency.setTargetAtTime(220 + 40 * kn, t, 0.2); n.gDisp.gain.setTargetAtTime(hw * (0.34 * disp * bowWob + 0.08 * clamp(kn / 3, 0, 1)), t, 0.2);
      const roar = hw * Math.pow(plan, 1.15) * (0.25 + 0.75 * Math.max(wP, clamp(kn / 18, 0, 1) * 0.6));
      n.pBand.frequency.setTargetAtTime(500 + 55 * kn, t, 0.2); n.gPlane.gain.setTargetAtTime(0.62 * roar * (0.85 + 0.15 * Math.sin(t * 9.3 + Math.sin(t * 2.1) * 3)), t, 0.1);
      n.gSpray.gain.setTargetAtTime(0.4 * roar * (0.8 + 0.2 * Math.sin(t * 13.7)), t, 0.1);
      // claques des vagues sous la coque : de plus en plus fréquentes avec la vitesse et la mer ; à l'arrêt, simple clapotis
      const slapRate = hw * (0.5 + 7 * H) * (0.15 + 0.85 * clamp(kn / 12, 0, 1)) * (1 - 0.5 * wP);
      slapAcc += slapRate * dt; while (slapAcc >= 1) { slapAcc -= 1; slap(clamp(0.1 + 0.2 * clamp(kn / 25, 0, 1) + 0.9 * H * Math.random(), 0.05, 0.55) * hw, kn); }
      // --- foils : eau sur les mâts et les ailes, touchers de crête, ventilation
      const fk = clamp(kn / 30, 0, 1.4);
      n.fBand.frequency.setTargetAtTime(900 + 40 * kn, t, 0.2); n.gFoil.gain.setTargetAtTime(fl * 0.3 * Math.pow(Math.min(fk, 1), 1.2), t, 0.15);
      n.gFoilHi.gain.setTargetAtTime(fl * 0.28 * sstep(30, 75, kn), t, 0.2);          // cavitation, très haute vitesse
      n.fWhine.frequency.setTargetAtTime(240 + 9 * kn, t, 0.2); n.gFoilTone.gain.setTargetAtTime(fl * 0.012 * Math.min(fk, 1), t, 0.2);
      const vent = clamp(1 - (st.fvent ?? 1), 0, 1) * fl;   // une aile qui ventile gargouille
      n.gVent.gain.setTargetAtTime(0.28 * vent * Math.min(1, kn / 20), t, 0.05);
      const low = fl * (1 - sstep(0.35, 1.0, st.fh || 0));   // vol bas : crêtes proches des ailes et de la coque
      tapAcc += fl * (0.1 + 2.2 * H) * clamp(kn / 30, 0, 1) * (0.35 + 1.6 * low) * dt;
      while (tapAcc >= 1) { tapAcc -= 1; tap(0.08 + 0.22 * Math.random() * (0.4 + low + H * 0.5)); }
      // décollage : la coque sort de l'eau d'un coup, gerbe qui retombe ; amerrissage : voir slam()
      if (o.foils && lastFh < 0.12 && fh >= 0.12 && kn > 8) whoosh(clamp(kn / 30, 0.4, 1));
      if (o.foils && lastFh > 0.2 && fh <= 0.2 && kn > 8) whoosh(0.5);
      lastFh = fh; lastVent = st.fvent ?? 1;
      if (st.slam > 0) { slam(st.slam); st.slam = 0; }
      // --- vent apparent (très présent à 40-70 nd sur foils) et clapotis
      const aw = (o.windKn || 0) * 0.55 + kn * 0.85;
      n.wBp.frequency.setTargetAtTime(180 + 17 * aw, t, 0.25); n.gWind.gain.setTargetAtTime(Math.min(0.5, 0.012 + 0.45 * Math.pow(aw / 70, 1.7)), t, 0.25);
      n.gLap.gain.setTargetAtTime((0.02 + 0.2 * H) * (1 - 0.8 * clamp(kn / 12, 0, 1)) * hw + 0.02 * H, t, 0.4);
    },
  };

  function noiseSrc(rate = 1) { const s = c.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 3); return s; }
  function filt(type, f, q = 0.7) { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
  function gain(v = 0, to = master) { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }
  function lfo(f, depth, target) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = depth; o.connect(g); g.connect(target); o.start(); return o; }

  function build() {
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.008; comp.release.value = 0.25; comp.connect(c.destination);
    master = c.createGain(); master.gain.value = 0; master.connect(comp);
    const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;   // bruit rose : plus proche de l'eau et du vent que le blanc
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.28; }
    noise = buf; const n = nodes = {};
    // moteur
    n.gHum = gain(0); n.mLp = filt('lowpass', 300, 0.8); n.mLp.connect(n.gHum);
    n.o1 = c.createOscillator(); n.o1.type = 'sawtooth'; n.o2 = c.createOscillator(); n.o2.type = 'triangle';
    const g1 = gain(0.55, n.mLp), g2 = gain(0.4, n.mLp); n.o1.connect(g1); n.o2.connect(g2); n.o1.start(); n.o2.start();
    lfo(5.5, 0.06, n.gHum.gain);
    n.gWhine = gain(0); n.o3 = c.createOscillator(); n.o3.type = 'sine'; n.o3.connect(n.gWhine); n.o3.start();
    lfo(0.4, 90, n.o3.frequency);
    n.gProp = gain(0); n.pBp = filt('bandpass', 500, 0.9); const pLp = filt('lowpass', 1800, 0.6); noiseSrc(1).connect(n.pBp); n.pBp.connect(pLp); pLp.connect(n.gProp);
    // coque dans l'eau
    n.gDisp = gain(0); n.dLp = filt('lowpass', 300, 0.7); noiseSrc(0.8).connect(n.dLp); n.dLp.connect(n.gDisp);
    n.gPlane = gain(0); n.pBand = filt('bandpass', 900, 0.55); const hp1 = filt('highpass', 220, 0.7); noiseSrc(1.2).connect(hp1); hp1.connect(n.pBand); n.pBand.connect(n.gPlane);
    n.gSpray = gain(0); const hp2 = filt('highpass', 2600, 0.7); noiseSrc(1.6).connect(hp2); hp2.connect(n.gSpray);
    // foils
    n.gFoil = gain(0); n.fBand = filt('bandpass', 1500, 0.8); noiseSrc(1.4).connect(n.fBand); n.fBand.connect(n.gFoil);
    n.gFoilHi = gain(0); const hp3 = filt('highpass', 4200, 0.7); noiseSrc(1.9).connect(hp3); hp3.connect(n.gFoilHi);
    n.gFoilTone = gain(0); n.fWhine = c.createOscillator(); n.fWhine.type = 'sine'; n.fWhine.frequency.value = 300; n.fWhine.connect(n.gFoilTone); n.fWhine.start();
    n.gVent = gain(0); const vBp = filt('bandpass', 420, 2.2); noiseSrc(0.9).connect(vBp); vBp.connect(n.gVent); const vm = c.createOscillator(), vg = c.createGain(); vm.frequency.value = 23; vg.gain.value = 0.5; vm.connect(vg); vg.connect(n.gVent.gain); vm.start();
    // vent et clapotis
    n.gWind = gain(0); n.wBp = filt('bandpass', 500, 0.45); noiseSrc(1).connect(n.wBp); n.wBp.connect(n.gWind); lfo(0.17, 0.02, n.gWind.gain);
    n.gLap = gain(0); const lLp = filt('lowpass', 520, 0.6); noiseSrc(0.65).connect(lLp); lLp.connect(n.gLap); lfo(0.23, 0.02, n.gLap.gain);
  }

  const pan = () => { if (!c.createStereoPanner) return null; const p = c.createStereoPanner(); p.pan.value = Math.random() * 1.2 - 0.6; p.connect(master); return p; };
  // claque d'une vague sous la coque : coup sourd + bruit filtré qui s'éteint
  function slap(a, kn) {
    if (!c || a < 0.03) return; const t0 = c.currentTime, out = pan() || master, s = c.createBufferSource(), g = c.createGain(), lp = filt('lowpass', 900 + 6 * kn, 0.8);
    s.buffer = noise; lp.frequency.setValueAtTime(700 + 8 * kn, t0); lp.frequency.exponentialRampToValueAtTime(140, t0 + 0.32);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.34);
    s.connect(lp); lp.connect(g); g.connect(out); s.start(t0, Math.random() * 3, 0.4);
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(105, t0); o.frequency.exponentialRampToValueAtTime(46, t0 + 0.26);
    og.gain.setValueAtTime(0.0001, t0); og.gain.exponentialRampToValueAtTime(a * 0.8, t0 + 0.01); og.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.3); o.connect(og); og.connect(out); o.start(t0); o.stop(t0 + 0.34);
  }
  // toucher de crête par une aile ou un mât : bref claquement d'eau, plus aigu
  function tap(a) {
    if (!c) return; const t0 = c.currentTime, out = pan() || master, s = c.createBufferSource(), g = c.createGain(), bp = filt('bandpass', 1300 + 900 * Math.random(), 1.1);
    s.buffer = noise; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.16 + 0.1 * Math.random());
    s.connect(bp); bp.connect(g); g.connect(out); s.start(t0, Math.random() * 3, 0.35);
  }
  // décollage / retombée de la gerbe : bruit qui monte puis s'éteint
  function whoosh(k) {
    if (!c) return; const t0 = c.currentTime, s = c.createBufferSource(), g = c.createGain(), bp = filt('bandpass', 350, 0.8);
    s.buffer = noise; bp.frequency.setValueAtTime(350, t0); bp.frequency.exponentialRampToValueAtTime(2200, t0 + 0.7);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.45 * k, t0 + 0.2); g.gain.exponentialRampToValueAtTime(0.0008, t0 + 1.1);
    s.connect(bp); bp.connect(g); g.connect(master); s.start(t0, Math.random() * 3, 1.2);
  }
  // retour brutal sur les coques : choc grave, claque et gerbe ; k = vitesse verticale d'impact (m/s)
  function slam(k) {
    if (!c) return; const a = clamp(0.25 + 0.2 * k, 0.25, 0.9); slap(a, 30);
    const t0 = c.currentTime, o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t0); o.frequency.exponentialRampToValueAtTime(28, t0 + 0.45);
    og.gain.setValueAtTime(a, t0); og.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.5); o.connect(og); og.connect(master); o.start(t0); o.stop(t0 + 0.55); whoosh(clamp(0.3 + 0.3 * k, 0.3, 1));
  }
  api.levels = () => c && nodes ? { state: c.state, master: +master.gain.value.toFixed(3), ...Object.fromEntries(Object.entries(nodes).filter(([k]) => k[0] === 'g').map(([k, v]) => [k, +v.gain.value.toFixed(3)])) } : null;   // pour les tests
  api.slam = slam; api.slap = slap; api.tap = tap; api.whoosh = whoosh;
  return api;
}
