// Instruments : graphique de vitesse sur 20 s (avec les réglages marqués), rose des vents (vrai/apparent), jauge de gîte.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const WIN = 20;   // secondes affichées

export function createGraph(canvas) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, s = { pts: [], marks: [], t: 0, acc: 0 };
  return {
    push(t, sog, vmg, heel) { s.t = t; s.pts.push([t, sog, vmg, heel]); while (s.pts.length && s.pts[0][0] < t - WIN - 1) s.pts.shift(); },
    mark(t, label, color) { s.marks.push({ t, label, color }); while (s.marks.length && s.marks[0].t < t - WIN) s.marks.shift(); },
    clear() { s.pts.length = 0; s.marks.length = 0; },
    draw() {
      const t1 = s.t, t0 = t1 - WIN; ctx.clearRect(0, 0, W, H);
      const L = 30, R = 8, Tp = 8, B = 16, w = W - L - R, h = H - Tp - B;
      let vmax = 6; for (const p of s.pts) vmax = Math.max(vmax, p[1] + 1); vmax = Math.ceil(vmax / 2) * 2;
      ctx.font = '10px system-ui'; ctx.lineWidth = 1;
      for (let v = 0; v <= vmax; v += 2) { const y = Tp + h - v / vmax * h; ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L + w, y); ctx.stroke(); ctx.fillStyle = '#8fa3b8'; ctx.fillText(v, 8, y + 3); }
      for (let t = 0; t <= WIN; t += 5) { const x = L + t / WIN * w; ctx.fillStyle = '#8fa3b8'; ctx.fillText(`-${WIN - t}s`, x - 10, H - 3); }
      const X = t => L + (t - t0) / WIN * w, Y = v => Tp + h - clamp(v, 0, vmax) / vmax * h;
      for (const m of s.marks) { const x = X(m.t); if (x < L) continue; ctx.strokeStyle = m.color; ctx.globalAlpha = 0.55; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x, Tp); ctx.lineTo(x, Tp + h); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.fillStyle = m.color; ctx.save(); ctx.translate(x + 3, Tp + 8); ctx.fillText(m.label, 0, 0); ctx.restore(); }
      const line = (idx, col, f = 1, wd = 2) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); let first = true; for (const p of s.pts) { if (p[0] < t0) continue; const x = X(p[0]), y = Y(p[idx] * f); first ? ctx.moveTo(x, y) : ctx.lineTo(x, y); first = false; } ctx.stroke(); };
      line(2, '#ffd166', 1, 1.4); line(1, '#5ee3d0', 1, 2.4);
      ctx.fillStyle = '#5ee3d0'; ctx.fillText('vitesse fond (nd)', L + 4, H - 18); ctx.fillStyle = '#ffd166'; ctx.fillText('VMG', L + 100, H - 18);
    },
  };
}

// rose des vents : bateau vu de dessus, flèches du vent vrai (bleu) et apparent (vert)
export function drawWindRose(canvas, twa, awa, tws, aws, heading) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2, r = Math.min(W, H) / 2 - 6, D2R = Math.PI / 180;
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  for (let a = 0; a < 360; a += 30) { const x = Math.sin(a * D2R), y = -Math.cos(a * D2R); ctx.beginPath(); ctx.moveTo(cx + x * (r - (a % 90 ? 4 : 8)), cy + y * (r - (a % 90 ? 4 : 8))); ctx.lineTo(cx + x * r, cy + y * r); ctx.stroke(); }
  // zone interdite (< 40° du vent vrai) : secteur grisé
  ctx.fillStyle = 'rgba(255,90,90,.13)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, (-90 + (twa - 40)) * D2R, (-90 + (twa + 40)) * D2R); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(240,243,248,.92)'; ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.55); ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.05, cx + r * 0.12, cy + r * 0.45); ctx.lineTo(cx - r * 0.12, cy + r * 0.45); ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.05, cx, cy - r * 0.55); ctx.fill();
  const arrow = (ang, col, len, lab) => { const x = Math.sin(ang * D2R), y = -Math.cos(ang * D2R); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.4;
    const x0 = cx + x * r * 0.98, y0 = cy + y * r * 0.98, x1 = cx + x * r * (0.98 - len), y1 = cy + y * r * (0.98 - len);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - x * 8 - y * 5, y1 - y * 8 + x * 5); ctx.lineTo(x1 - x * 8 + y * 5, y1 - y * 8 - x * 5); ctx.fill();
    ctx.font = '10px system-ui'; ctx.fillText(lab, x0 + (x > 0 ? -2 : -14) , y0 + (y > 0 ? 11 : -3)); };
  arrow(twa, '#4cc9f0', 0.34, 'vrai'); arrow(awa, '#35e08a', 0.34 * Math.min(1.3, aws / Math.max(tws, 1)), 'app.');
}

export function drawHeel(canvas, phiDeg) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, cx = W / 2, cy = H - 6, r = H - 14, D2R = Math.PI / 180;
  ctx.clearRect(0, 0, W, H);
  const zone = (a0, a1, col) => { ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(cx, cy, r, (-90 + a0) * D2R, (-90 + a1) * D2R); ctx.stroke(); };
  zone(-45, -25, '#ff5d5d'); zone(-25, -15, '#ffd166'); zone(-15, 15, '#35e08a'); zone(15, 25, '#ffd166'); zone(25, 45, '#ff5d5d');
  const a = clamp(phiDeg, -45, 45); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(a * D2R) * (r - 4), cy - Math.cos(a * D2R) * (r - 4)); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fill();
}
