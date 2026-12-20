// Vomi sur l'objectif (vue d'un joueur) : un jet part du centre, des gouttes et des morceaux de repas (carottes en dés, petits pois, grains de riz,
// maïs, miettes de pain, peau de tomate) viennent s'écraser sur la vitre, puis glissent lentement en laissant une traînée humide.
// Tout s'estompe en 5 s. Dessin 2D sur un canevas par vue, animé seulement tant qu'il reste quelque chose à montrer.
const R = Math.random, rr = (a, b) => a + R() * (b - a), pick = a => a[(R() * a.length) | 0];
const LIQ = [[206, 188, 98], [190, 186, 92], [214, 170, 96], [170, 176, 84], [222, 200, 140]];
const BITS = ['carrot', 'carrot', 'pea', 'pea', 'rice', 'rice', 'rice', 'corn', 'crumb', 'crumb', 'skin'];
const LIFE = 5;

export function createVomitFx(box) {
  const cv = document.createElement('canvas'); cv.className = 'vcv'; box.appendChild(cv); const c = cv.getContext('2d');
  let items = [], raf = 0, last = 0, W = 0, H = 0, sc = 1;
  const fit = () => { W = box.clientWidth || 600; H = box.clientHeight || 400; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } sc = Math.min(W, H) / 520; };

  function blob(x, y, r, col, a, o) {   // éclaboussure sur une vitre : forme irrégulière à doigts, corps semi-transparent, bord plus sombre, petit reflet
    const sh = (o && o.sh) || [1, 1, 1, 1, 1, 1, 1, 1], n = sh.length;
    const g = c.createRadialGradient(x - r * 0.15, y - r * 0.2, r * 0.05, x, y, r * 1.1);
    g.addColorStop(0, `rgba(${col[0] + 30},${col[1] + 28},${col[2] + 30},${a * 0.5})`); g.addColorStop(0.7, `rgba(${col[0]},${col[1]},${col[2]},${a * 0.66})`); g.addColorStop(1, `rgba(${col[0] - 60},${col[1] - 60},${col[2] - 45},${a * 0.8})`);
    c.fillStyle = g; c.beginPath();
    const pt = i => { const t = i / n * 6.2832; return [x + Math.cos(t) * r * sh[i % n], y + Math.sin(t) * r * sh[i % n]]; };
    let [px, py] = pt(0), [qx, qy] = pt(1); c.moveTo((px + qx) / 2, (py + qy) / 2);
    for (let i = 1; i <= n; i++) { const [ax, ay] = pt(i), [bx, by] = pt(i + 1); c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); }
    c.closePath(); c.fill();
    if (o && o.fg) for (const f of o.fg) {   // doigts : le jet qui s'étire en s'écrasant
      const ca = Math.cos(f.a), sa = Math.sin(f.a), L = r * f.l, w = r * f.w; c.beginPath(); c.moveTo(x + ca * r * 0.6 - sa * w, y + sa * r * 0.6 + ca * w); c.quadraticCurveTo(x + ca * L * 0.8 - sa * w * 0.5, y + sa * L * 0.8 + ca * w * 0.5, x + ca * L, y + sa * L); c.quadraticCurveTo(x + ca * L * 0.8 + sa * w * 0.5, y + sa * L * 0.8 - ca * w * 0.5, x + ca * r * 0.6 + sa * w, y + sa * r * 0.6 - ca * w); c.closePath(); c.fill();
      c.beginPath(); c.arc(x + ca * L, y + sa * L, w * 0.55, 0, 7); c.fill();
    }
    c.fillStyle = `rgba(255,255,235,${a * 0.38})`; c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.36, r * 0.2, r * 0.09, -0.6, 0, 7); c.fill();
  }
  function bit(b, a) {
    c.save(); c.translate(b.x, b.y); c.rotate(b.rot); c.globalAlpha = a; const s = b.r;
    c.shadowColor = 'rgba(40,30,10,.45)'; c.shadowBlur = s * 0.5; c.shadowOffsetY = s * 0.2;
    if (b.k === 'carrot') { c.fillStyle = '#dc7424'; c.fillRect(-s, -s * 0.85, s * 2, s * 1.7); c.shadowColor = 'transparent'; c.fillStyle = '#f0a050'; c.fillRect(-s, -s * 0.85, s * 2, s * 0.5); c.strokeStyle = '#9a4a12'; c.lineWidth = 1.2; c.strokeRect(-s, -s * 0.85, s * 2, s * 1.7); }
    else if (b.k === 'pea') { const g = c.createRadialGradient(-s * 0.3, -s * 0.3, s * 0.1, 0, 0, s); g.addColorStop(0, '#b4d86a'); g.addColorStop(1, '#5d8a28'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s * 0.85, 0, 7); c.fill(); }
    else if (b.k === 'rice') { c.fillStyle = '#f4eed6'; c.beginPath(); c.ellipse(0, 0, s * 1.2, s * 0.45, 0, 0, 7); c.fill(); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(160,140,90,.6)'; c.lineWidth = 1; c.stroke(); }
    else if (b.k === 'corn') { c.fillStyle = '#e8c43a'; c.beginPath(); c.roundRect(-s * 0.7, -s * 0.8, s * 1.4, s * 1.6, s * 0.45); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = 'rgba(255,240,150,.7)'; c.fillRect(-s * 0.35, -s * 0.55, s * 0.3, s * 0.5); }
    else if (b.k === 'crumb') { c.fillStyle = '#d6b07a'; c.beginPath(); c.moveTo(-s, -s * 0.3); c.lineTo(-s * 0.2, -s * 0.9); c.lineTo(s * 0.9, -s * 0.4); c.lineTo(s * 0.7, s * 0.6); c.lineTo(-s * 0.5, s * 0.8); c.closePath(); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = 'rgba(140,100,50,.4)'; c.fillRect(-s * 0.3, -s * 0.1, s * 0.6, s * 0.25); }
    else { c.strokeStyle = '#c4362b'; c.lineWidth = s * 0.55; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s * 1.2, 0); c.quadraticCurveTo(0, -s * 0.9, s * 1.2, s * 0.2); c.stroke(); }
    c.restore();
  }

  function burst(n = 1) {
    fit(); const t0 = performance.now() / 1000, ox = W * 0.5 + rr(-20, 20), oy = H * 0.62, k = Math.min(1.6, 1 + 0.12 * n), B = { t: 0, list: [] };
    // voile de liquide : une grosse nappe qui couvre la moitié de la vue et s'efface vite
    for (let i = 0; i < 4; i++) B.list.push({ k: 'film', x: ox + rr(-W * 0.2, W * 0.2), y: oy - rr(0, H * 0.45), r: rr(0.28, 0.45) * Math.min(W, H), col: pick(LIQ), fly: 0, dur: 0.12, grow: 1 });
    for (let i = 0; i < 16 * k; i++) {   // gros paquets de liquide
      const a = rr(0, 6.283), d = Math.pow(R(), 0.6) * Math.min(W, H) * 0.6; B.list.push({ k: 'blob', x: ox + Math.cos(a) * d * 1.3, y: oy - 40 + Math.sin(a) * d * 0.9, r: rr(9, 30) * sc, col: pick(LIQ), fly: rr(0, 0.12), dur: rr(0.16, 0.34), slide: rr(0, 22), vy: 0, y0: 0 });
    }
    for (let i = 0; i < 90 * k; i++) { const a = rr(0, 6.283), d = Math.pow(R(), 0.8) * Math.min(W, H) * 0.8; B.list.push({ k: 'drop', x: ox + Math.cos(a) * d * 1.4, y: oy - 30 + Math.sin(a) * d, r: rr(1.5, 6) * sc, col: pick(LIQ), fly: rr(0, 0.2), dur: rr(0.12, 0.3), slide: rr(0, 8), vy: 0, y0: 0 }); }
    for (let i = 0; i < 46 * k; i++) { const a = rr(0, 6.283), d = Math.pow(R(), 0.7) * Math.min(W, H) * 0.62; B.list.push({ k: 'bit', t: pick(BITS), x: ox + Math.cos(a) * d * 1.35, y: oy - 40 + Math.sin(a) * d * 0.95, r: rr(4, 11) * sc, rot: rr(0, 6.283), col: null, fly: rr(0.02, 0.25), dur: rr(0.14, 0.32), slide: R() < 0.6 ? rr(2, 14) : 0, vy: 0, y0: 0, wob: rr(0, 6) }); }
    for (const o of B.list) { o.sh = Array.from({ length: o.k === 'drop' ? 7 : 11 }, () => rr(0.74, 1.22)); if (o.k === 'blob') o.fg = Array.from({ length: (R() * 3.5) | 0 }, () => ({ a: rr(0.6, 2.5), l: rr(1.3, 2.1), w: rr(0.2, 0.34) })); o.sx = ox; o.sy = oy; o.tx = o.x; o.ty = o.y; o.y0 = o.ty; }
    B.t0 = t0; items.push(B); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    while (items.length > 4) items.shift();
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const tn = now / 1000; c.clearRect(0, 0, W, H);
    for (const B of items) { const ag = tn - B.t0, va = ag < 0.15 ? ag / 0.15 : Math.max(0, 1 - (ag - 0.15) / 2.2); if (va > 0) { const gr = c.createRadialGradient(W * 0.5, H * 0.55, 10, W * 0.5, H * 0.55, Math.max(W, H) * 0.7); gr.addColorStop(0, `rgba(205,185,95,${0.34 * va})`); gr.addColorStop(1, `rgba(170,165,80,${0.12 * va})`); c.fillStyle = gr; c.fillRect(0, 0, W, H); } }
    items = items.filter(B => tn - B.t0 < LIFE + 0.1);
    for (const B of items) {
      const age = tn - B.t0, ga = age < 1.4 ? 1 : Math.max(0, 1 - (age - 1.4) / (LIFE - 1.4)), ga2 = ga * ga * (3 - 2 * ga);   // 5 s en tout, fondu doux
      for (const o of B.list) {
        const pa = age - o.fly; if (pa < 0) continue; const p = Math.min(1, pa / o.dur), landed = p >= 1;
        if (o.k === 'film') { const e = p * p * (3 - 2 * p), fa = (age < 0.7 ? 1 : Math.max(0, 1 - (age - 0.7) / 1.6)) * 0.34; if (fa > 0) { c.globalAlpha = fa; blob(o.sx + (o.tx - o.sx) * e, o.sy + (o.ty - o.sy) * e, o.r * (0.4 + 0.6 * e), o.col, 1, o); c.globalAlpha = 1; } continue; }
        let x, y, r;
        if (!landed) { const e = p * p; x = o.sx + (o.tx - o.sx) * e; y = o.sy + (o.ty - o.sy) * e; r = o.r * (0.25 + 0.75 * e) * (o.k === 'drop' ? 1 : 1); }
        else {
          if (o.slide > 0 && ga > 0.05) {   // glisse par à-coups : la vitre colle, puis ça coule
            const g = o.k === 'bit' ? 6 : o.k === 'blob' ? 9 : 14; o.vy += (R() < dt * 3 ? rr(6, 26) : 0) * (o.slide / 10) + dt * g * 0.08; o.vy *= Math.exp(-dt * 1.6); o.ty += o.vy * dt * (o.k === 'drop' ? 1.6 : 1);
          }
          x = o.tx + (o.k === 'bit' ? Math.sin(age * 2 + o.wob) * 0.4 : 0); y = o.ty; r = o.r;
          if (o.ty - o.y0 > 3 && o.k !== 'bit') { c.globalAlpha = 0.5 * ga2; c.strokeStyle = `rgba(${o.col[0]},${o.col[1]},${o.col[2]},0.55)`; c.lineWidth = Math.max(1.2, r * 0.5); c.lineCap = 'round'; c.beginPath(); c.moveTo(o.tx, o.y0); c.lineTo(o.tx, o.ty); c.stroke(); c.globalAlpha = 1; }
          else if (o.ty - o.y0 > 3 && o.k === 'bit') { c.globalAlpha = 0.28 * ga2; c.strokeStyle = 'rgba(190,170,90,0.6)'; c.lineWidth = Math.max(2, r * 0.7); c.lineCap = 'round'; c.beginPath(); c.moveTo(o.tx, o.y0); c.lineTo(o.tx, o.ty); c.stroke(); c.globalAlpha = 1; }
        }
        const a = (landed ? ga2 : 1); if (a <= 0.01) continue;
        if (o.k === 'bit') bit({ x, y, r, rot: o.rot + (landed ? 0 : p * 5), k: o.t }, a); else { c.globalAlpha = a; blob(x, y, r, o.col, 1, o); c.globalAlpha = 1; }
      }
    }
    if (items.length) raf = requestAnimationFrame(tick); else { raf = 0; c.clearRect(0, 0, W, H); }
  }
  return { burst, clear() { items = []; } };
}
