// Visualisation de l'écoulement : vue de dessus dans le repère du bateau (étrave en haut), vent apparent, profils des voiles, lignes de courant
// qui contournent les voiles (tourbillons liés à la portance), accélération sous le vent, décrochage, penons.
// Le champ de vitesse est celui de tourbillons ponctuels placés le long de chaque voile (circulation Γ = ½·CL·V·corde) :
// il reproduit qualitativement ce qu'expliquent les cours de réglage (aspiration sous le vent, effet de fente génois/grand-voile).
import { RIG, mainShape, mainCamber, jibShape, jibCamber } from '../physics/sails.js';
const D2R = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createFlow(canvas) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, S = canvas.height / 19;     // px par mètre
  const P = Array.from({ length: 320 }, () => ({ x: 0, y: 0, a: 0, age: 9 }));
  const cx = W / 2, cy = H * 0.55;                                    // le bateau est centré ; x : tribord, y : avant
  const toS = (x, y) => [cx + x * S, cy - y * S];
  let sails = [], rng = 1; const rand = () => (rng = (rng * 16807) % 2147483647) / 2147483647;

  // profil d'une voile à mi-hauteur : liste de points (x avant, y tribord, repère bateau) du guindant à la chute
  function profile(kind, tr, sg, F, n = 12) {
    const out = [], f = 0.5;
    if (kind === 'main') {
      const sh = mainShape(tr), th = (sh.th + sh.twist * Math.pow(f, 1.5)) * D2R, cam = mainCamber(tr, f), len = RIG.main.E * (1 - 0.88 * Math.pow(f, 1.12)) + 0.4;
      for (let i = 0; i <= n; i++) { const c = i / n, off = cam * len * (c < sh.dp ? 1 - ((sh.dp - c) / sh.dp) ** 2 : 1 - ((c - sh.dp) / (1 - sh.dp)) ** 2) * 1.15;
        out.push([RIG.main.xMast - 0.12 - Math.cos(th) * c * len + 0 * off, -sg * Math.sin(th) * c * len - sg * Math.cos(th) * off]); }
    } else {
      const sh = jibShape(tr, sg > 0 ? 'P' : 'S'), th = (sh.th + sh.twist * Math.pow(f, 1.5)) * D2R, cam = jibCamber(tr, sh, f), fr = clamp(tr.furl, 0.4, 1), len = (RIG.jib.xTack - RIG.jib.xClew) * fr * 0.55;
      for (let i = 0; i <= n; i++) { const c = i / n, off = cam * len * (c < 0.4 ? 1 - ((0.4 - c) / 0.4) ** 2 : 1 - ((c - 0.4) / 0.6) ** 2) * 1.15;
        out.push([RIG.jib.xTack - 0.5 - Math.cos(th) * c * len, -sg * Math.sin(th) * c * len - sg * Math.cos(th) * off]); }
    }
    return out;
  }
  // tourbillons : ceux d'une voile sont répartis le long de sa corde
  function vortices(pts, CL, V, sg) {
    const vs = [], chord = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]), G = 0.5 * CL * V * chord / 5;
        for (let i = 0; i < pts.length; i += 2) vs.push({ x: pts[i][0], y: pts[i][1], g: G * Math.sign(sg || 1) * -1 });
    return vs;
  }
  function segHit(ax, ay, bx, by, pts) {   // le déplacement a→b traverse-t-il la polyligne ? renvoie le segment traversé
    for (let i = 0; i < pts.length - 1; i++) {
      const [px, py] = pts[i], [qx, qy] = pts[i + 1], d1x = bx - ax, d1y = by - ay, d2x = qx - px, d2y = qy - py, den = d1x * d2y - d1y * d2x;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((px - ax) * d2y - (py - ay) * d2x) / den, u = ((px - ax) * d1y - (py - ay) * d1x) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [d2x, d2y];
    }
    return null;
  }

  return {
    // d : { tr, F, sgM, sgJ, aws, awa (°, signé), heel } ; dt en secondes
    draw(d, dt, T) {
      const { tr, F } = d, sgM = d.sgM || 1, sgJ = d.sgJ || 1, spiOn = tr.spiUp > 0.05, V = Math.max(1.5, d.aws), awa = d.awa * D2R;
      // direction de l'air : il vient de (cos awa, sin awa) dans le repère (avant, tribord), donc il va vers l'opposé
      const ux = -Math.cos(awa), uy = -Math.sin(awa);
      sails = [];
      const mainP = profile('main', tr, sgM, F), jibP = spiOn ? null : profile('jib', tr, sgJ, F);
      const clM = F && F.main ? F.main.secs[1].CL : 0, clJ = F && F.jib ? F.jib.secs[1].CL : 0;
      const attM = F && F.main ? F.main.secs.reduce((a, s) => a + s.att, 0) / 3 : 1, attJ = F && F.jib ? F.jib.secs.reduce((a, s) => a + s.att, 0) / 3 : 1;
      const luffM = F && F.main && F.main.secs[1].luff, luffJ = F && F.jib && F.jib.secs[1].luff;
      sails.push({ pts: mainP, vs: luffM ? [] : vortices(mainP, clM, V, sgM), att: attM, luff: luffM, sg: sgM });
      if (jibP) sails.push({ pts: jibP, vs: luffJ ? [] : vortices(jibP, clJ, V, sgJ), att: attJ, luff: luffJ, sg: sgJ });
      const vort = sails.flatMap(s => s.vs);
      // fond (voile de traînée)
      ctx.fillStyle = 'rgba(8,16,28,0.22)'; ctx.fillRect(0, 0, W, H);
      // coque (vue de dessus)
      ctx.save(); ctx.beginPath();
      const L = 15.2, B = 4.6, hull = [];
      for (let i = 0; i <= 20; i++) { const t = i / 20, y = (0.5 - t) * L, w = B / 2 * (t < 0.45 ? 0.9 + 0.1 * Math.sin(t / 0.45 * Math.PI / 2) : Math.max(0.05, 1 - Math.pow((t - 0.45) / 0.55, 2.1))); hull.push([w, y]); }
      hull.forEach(([w, y], i) => { const [sx, sy] = toS(w, y); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); [...hull].reverse().forEach(([w, y]) => { const [sx, sy] = toS(-w, y); ctx.lineTo(sx, sy); });
      ctx.closePath(); ctx.fillStyle = 'rgba(240,243,248,0.9)'; ctx.fill(); ctx.restore();
      // particules
      for (const p of P) {
        p.age += dt;
        if (p.age > 7 || Math.abs(p.x) > 12 || Math.abs(p.y) > 14) {   // réémission en amont, sur une ligne perpendiculaire au vent
          const s = (rand() - 0.5) * 24, back = 15 - rand() * 2;
          p.y = -back * ux - s * uy; p.x = -back * uy + s * ux; p.age = 0; p.a = 0.5 + 0.5 * rand(); p.stall = 0;
        }
        // vitesse = air (m/s, repère avant/tribord) + induits
        let vf = ux * V, vr = uy * V;
        for (const v of vort) { const rf = p.y - v.x, rr = p.x - v.y, r2 = rf * rf + rr * rr + 0.12; vf += v.g / (2 * Math.PI) * (-rr) / r2; vr += v.g / (2 * Math.PI) * rf / r2; }
        // décrochage : agitation sur la face sous le vent de l'arrière des voiles décrochées
        let turb = 0;
        for (const s of sails) { if (s.att > 0.85 || s.luff) continue; for (let i = Math.floor(s.pts.length * 0.4); i < s.pts.length; i++) { const dx = p.y - s.pts[i][0], dy = p.x - s.pts[i][1]; if (dx * dx + dy * dy < 2.2) turb = Math.max(turb, (1 - s.att)); } }
        if (turb) { vf += (rand() - 0.5) * V * 2.2 * turb; vr += (rand() - 0.5) * V * 2.2 * turb; p.stall = turb; } else p.stall *= 0.9;
        const ox = p.x, oy = p.y, step = 0.35 * dt * 6;
        let nf = p.y + vf * step, nr = p.x + vr * step;
        for (const s of sails) { if (s.luff) continue; const h = segHit(p.y, p.x, nf, nr, s.pts); if (h) { const tl = Math.hypot(h[0], h[1]) || 1, tx = h[0] / tl, ty = h[1] / tl, along = (nf - p.y) * tx + (nr - p.x) * ty; nf = p.y + tx * along * 0.9 + tx * 0.02; nr = p.x + ty * along * 0.9 + ty * 0.02; } }
        p.y = nf; p.x = nr;
        const sp = Math.hypot(vf, vr) / V; p.sp = sp;
        const [x0, y0] = toS(ox, oy), [x1, y1] = toS(p.x, p.y);
        const k = clamp((sp - 0.7) / 0.9, 0, 1);
        ctx.strokeStyle = p.stall > 0.1 ? `rgba(255,150,60,${0.5 * p.a})` : `rgba(${Math.round(120 + 135 * k)},${Math.round(190 - 70 * k)},${Math.round(255 - 170 * k)},${0.65 * p.a})`;
        ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      // voiles : profils et penons
      ctx.lineCap = 'round';
      sails.forEach((s, si) => {
        ctx.lineWidth = 3; ctx.strokeStyle = s.luff ? '#ffd166' : '#ffffff'; ctx.beginPath();
        s.pts.forEach(([f, r], i) => { const jit = s.luff ? Math.sin(T * 18 + i) * 0.08 : 0; const [sx, sy] = toS(r + jit, f); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.stroke();
        // penons près du guindant : au vent (lift = voile trop bordée/à contre) et sous le vent (flottent à plat = écoulement attaché)
        const sec = si === 0 ? F && F.main && F.main.secs : F && F.jib && F.jib.secs; if (!sec) return;
        const [bx, by] = toS(s.pts[1][1], s.pts[1][0]);   // près du guindant : trois étages de penons, sous le vent (haut) puis au vent (bas)
        [0, 1, 2].forEach(k => { const st = sec[k], x = bx + (k - 1) * 10 - s.sg * 14;
          ctx.fillStyle = st.att > 0.55 ? '#35e08a' : '#ff5d5d'; ctx.beginPath(); ctx.arc(x, by - 6, 2.8, 0, 7); ctx.fill();
          ctx.fillStyle = st.luff ? '#ffd166' : '#35e08a'; ctx.beginPath(); ctx.arc(x, by + 3, 2.8, 0, 7); ctx.fill(); });
      });
      // flèche du vent apparent
      ctx.strokeStyle = '#4cc9f0'; ctx.fillStyle = '#4cc9f0'; ctx.lineWidth = 2;
      const wxp = cx + Math.sin(awa) * (H * 0.46), wyp = cy - Math.cos(awa) * (H * 0.46);
      ctx.beginPath(); ctx.moveTo(wxp, wyp); ctx.lineTo(wxp - Math.sin(awa) * 26, wyp + Math.cos(awa) * 26); ctx.stroke();
      ctx.beginPath(); const ex = wxp - Math.sin(awa) * 26, ey = wyp + Math.cos(awa) * 26; ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(awa) * 5 + Math.sin(awa) * 8, ey + Math.sin(awa) * 5 - Math.cos(awa) * 8); ctx.lineTo(ex - Math.cos(awa) * 5 + Math.sin(awa) * 8, ey - Math.sin(awa) * 5 - Math.cos(awa) * 8); ctx.fill();
      ctx.fillStyle = '#cfe8ff'; ctx.font = '11px system-ui'; ctx.fillText(`vent apparent ${Math.abs(d.awa).toFixed(0)}° · ${(d.aws / 0.514444).toFixed(0)} nd`, 8, 14);
      ctx.fillStyle = '#9fb3c8'; ctx.fillText('● penon sous le vent  ● penon au vent', 8, H - 8);
    },
  };
}
