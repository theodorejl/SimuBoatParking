// Flottaison visuelle : pilonnement, roulis et tangage d'une coque posée sur le clapot (mêmes vagues que l'eau),
// avec ses périodes propres (oscillateur amorti) + gîte due au vent / à la giration, cabrage à l'accélération, secousses de chocs.
import { waveHeight } from '../physics/wave.js';

export class FloatMotion {
  constructor(L, B, { Th = 2.3, Tr = 3.6, Tp = 2.1, zeta = 0.22 } = {}) {
    this.L = L; this.B = B; this.zeta = zeta;
    this.wh = 2 * Math.PI / Th; this.wr = 2 * Math.PI / Tr; this.wp = 2 * Math.PI / Tp;
    this.z = 0; this.vz = 0; this.r = 0; this.vr = 0; this.p = 0; this.vp = 0;
  }
  kick(roll, pitch, heave = 0) { this.vr += roll; this.vp += pitch; this.vz += heave; }
  update(dt, ws, t, x, y, h, rollExt = 0, pitchExt = 0) {
    const c = Math.cos(h), s = Math.sin(h), L = this.L * 0.4, B = this.B * 0.45;
    const hb = waveHeight(ws, x + c * L, y + s * L, t), hs = waveHeight(ws, x - c * L, y - s * L, t);
    const hp = waveHeight(ws, x + s * B, y - c * B, t), hsb = waveHeight(ws, x - s * B, y + c * B, t);
    const tz = (hb + hs + hp + hsb) / 4, tp = Math.atan2(hb - hs, 2 * L) + pitchExt, tr = Math.atan2(hp - hsb, 2 * B) + rollExt;
    const n = Math.max(1, Math.ceil(dt / 0.01)), d = dt / n, z = this.zeta;
    for (let i = 0; i < n; i++) {
      this.vz += (this.wh * this.wh * (tz - this.z) - 2 * z * this.wh * this.vz) * d; this.z += this.vz * d;
      this.vr += (this.wr * this.wr * (tr - this.r) - 2 * z * this.wr * this.vr) * d; this.r += this.vr * d;
      this.vp += (this.wp * this.wp * (tp - this.p) - 2 * z * this.wp * this.vp) * d; this.p += this.vp * d;
    }
    return this;
  }
}
