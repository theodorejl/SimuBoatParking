// Instruments (thème clair) : graphique de vitesse sur 20 s (avec les réglages marqués), rose des vents (vrai/apparent), gîte.
// Les canevas sont en double résolution : on dessine en unités CSS après setTransform(K).
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), D2R = Math.PI / 180, K = 2;
const INK = '#1d2a44', MUTED = '#5b6781', WIND = '#4d9be6', MINT = '#2fa585', AMBER = '#e39a1c', RED = '#e0353b';
export const WIN = 20;   // secondes affichées
const prep = canvas => { const ctx = canvas.getContext('2d'), W = canvas.width / K, H = canvas.height / K; ctx.setTransform(K, 0, 0, K, 0, 0); ctx.clearRect(0, 0, W, H); return { ctx, W, H }; };

export function createGraph(canvas) {
  const s = { pts: [], marks: [], t: 0 };
  return {
    push(t, sog, vmg, heel) { s.t = t; s.pts.push([t, sog, vmg, heel]); while (s.pts.length && s.pts[0][0] < t - WIN - 1) s.pts.shift(); },
    mark(t, label, color) { s.marks.push({ t, label, color }); while (s.marks.length && s.marks[0].t < t - WIN) s.marks.shift(); },
    clear() { s.pts.length = 0; s.marks.length = 0; },
    draw() {
      const { ctx, W, H } = prep(canvas), t1 = s.t, t0 = t1 - WIN, L = 20, R = 4, Tp = 4, B = 13, w = W - L - R, h = H - Tp - B;
      let vmax = 6; for (const p of s.pts) vmax = Math.max(vmax, p[1] + 1); vmax = Math.ceil(vmax / 2) * 2;
      ctx.font = `10px "Avenir Next", system-ui`; ctx.lineWidth = 1;
      for (let v = 0; v <= vmax; v += 2) { const y = Tp + h - v / vmax * h; ctx.strokeStyle = 'rgba(29,42,68,.08)'; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + w, y); ctx.stroke(); ctx.fillStyle = MUTED; ctx.fillText(v, 4, y + 3); }
      for (let t = 0; t <= WIN; t += 10) { const x = L + t / WIN * w; ctx.fillStyle = MUTED; ctx.fillText(t === WIN ? 'maint.' : `−${WIN - t} s`, Math.min(x - 8, W - 32), H - 2); }
      const X = t => L + (t - t0) / WIN * w, Y = v => Tp + h - clamp(v, 0, vmax) / vmax * h;
      for (const m of s.marks) { const x = X(m.t); if (x < L) continue; ctx.strokeStyle = m.color; ctx.globalAlpha = 0.8; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x, Tp); ctx.lineTo(x, Tp + h); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.fillStyle = INK; ctx.fillText(m.label, Math.min(x + 3, W - 60), Tp + 9); }
      const line = (idx, col, wd) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); let first = true; for (const p of s.pts) { if (p[0] < t0) continue; const x = X(p[0]), y = Y(p[idx]); first ? ctx.moveTo(x, y) : ctx.lineTo(x, y); first = false; } ctx.stroke(); };
      line(2, AMBER, 1.4); line(1, INK, 2.2);
      ctx.fillStyle = INK; ctx.fillText('vitesse', L + 4, Tp + h - 4); ctx.fillStyle = AMBER; ctx.fillText('VMG', L + 48, Tp + h - 4);
    },
  };
}

// rose des vents : bateau vu de dessus (étrave en haut), flèches du vent vrai (bleu) et apparent (vert), secteur de la zone interdite
export function drawWindRose(canvas, twa, awa, tws, aws) {
  const { ctx, W, H } = prep(canvas), cx = W / 2, cy = (H - 12) / 2 + 1, r = Math.min(W, H - 12) / 2 - 3;
  ctx.strokeStyle = 'rgba(29,42,68,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  for (let a = 0; a < 360; a += 30) { const x = Math.sin(a * D2R), y = -Math.cos(a * D2R), k = a % 90 ? 3 : 6; ctx.beginPath(); ctx.moveTo(cx + x * (r - k), cy + y * (r - k)); ctx.lineTo(cx + x * r, cy + y * r); ctx.stroke(); }
  ctx.fillStyle = 'rgba(224,53,59,.12)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, (-90 + (twa - 40)) * D2R, (-90 + (twa + 40)) * D2R); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.55); ctx.quadraticCurveTo(cx + r * 0.22, cy - r * 0.05, cx + r * 0.13, cy + r * 0.45); ctx.lineTo(cx - r * 0.13, cy + r * 0.45); ctx.quadraticCurveTo(cx - r * 0.22, cy - r * 0.05, cx, cy - r * 0.55); ctx.fill(); ctx.stroke();
  const arrow = (ang, col, len) => { const x = Math.sin(ang * D2R), y = -Math.cos(ang * D2R); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.2;
    const x0 = cx + x * r, y0 = cy + y * r, x1 = cx + x * r * (1 - len), y1 = cy + y * r * (1 - len);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + x * 7 - y * 4, y1 + y * 7 + x * 4); ctx.lineTo(x1 + x * 7 + y * 4, y1 + y * 7 - x * 4); ctx.fill();
  };
  arrow(twa, WIND, 0.36); arrow(awa, MINT, 0.36 * clamp(aws / Math.max(tws, 1), 0.6, 1.3));
  ctx.font = `600 10px "Avenir Next", system-ui`; ctx.fillStyle = WIND; ctx.fillText('vrai', 2, H - 3); ctx.fillStyle = MINT; ctx.textAlign = 'right'; ctx.fillText('apparent', W - 2, H - 3); ctx.textAlign = 'left';
}

// gîte : barre horizontale centrée, vert jusqu'à 15°, ambre jusqu'à 25°, rouge au-delà (côté du pont qui descend)
export function drawHeel(canvas, phiDeg) {
  const { ctx, W, H } = prep(canvas), cx = W / 2, y = H / 2, M = 40, sx = (W / 2 - 3) / M;
  const seg = (a0, a1, col) => { ctx.fillStyle = col; ctx.fillRect(cx + a0 * sx, y - 3, (a1 - a0) * sx, 6); };
  seg(-M, -25, 'rgba(224,53,59,.35)'); seg(-25, -15, 'rgba(227,154,28,.35)'); seg(-15, 15, 'rgba(95,201,168,.45)'); seg(15, 25, 'rgba(227,154,28,.35)'); seg(25, M, 'rgba(224,53,59,.35)');
  const a = clamp(phiDeg, -M, M), x = cx + a * sx; ctx.fillStyle = Math.abs(a) > 25 ? RED : INK; ctx.fillRect(x - 1.5, y - 9, 3, 18);
  ctx.fillStyle = 'rgba(29,42,68,.35)'; ctx.fillRect(cx - 0.5, y - 5, 1, 10);
}
