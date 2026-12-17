// Visite guidée « ? » : un clic allume l'un après l'autre les endroits de la page dans un cadre jaune, le reste est assombri,
// avec une carte qui explique chacun. Même principe que la visite du site ZikoSect3D (voile sombre découpé, cadre jaune qui pulse,
// carte crème, points de progression). Moteur sans dépendance, partagé par toutes les pages.

const CSS = `
.tour-help{box-shadow:none;text-transform:none;letter-spacing:0;position:fixed;right:8px;top:8px;z-index:2147482990;width:38px;height:38px;border-radius:50%;border:2.5px solid #FFC94D;background:rgba(14,26,40,.9);color:#FFC94D;font:700 20px/1 "Avenir Next","Segoe UI",system-ui,sans-serif;cursor:pointer;padding:0;display:grid;place-items:center;box-shadow:0 4px 14px rgba(0,0,0,.35)}
.tour-help:hover,.tour-help:focus-visible{background:#FFC94D;color:#3b2a00;outline:none;box-shadow:0 0 0 4px rgba(255,201,77,.45),0 4px 14px rgba(0,0,0,.35)}
.tour-help[hidden]{display:none}
.tour{position:fixed;inset:0;z-index:2147483000;font-family:"Avenir Next","Segoe UI",system-ui,sans-serif;user-select:none}
.tour-veil{position:absolute;inset:0;width:100%;height:100%;display:block}
.tour-dark{fill:rgba(8,26,38,.74)}
.tour-spot{position:absolute;box-sizing:border-box;border-radius:14px;pointer-events:none;border:3px solid #FFC94D;box-shadow:0 0 0 5px rgba(255,201,77,.4),0 0 26px 6px rgba(255,201,77,.65);animation:tour-pulse 1.8s ease-in-out infinite;transition:left .25s,top .25s,width .25s,height .25s}
@keyframes tour-pulse{50%{box-shadow:0 0 0 9px rgba(255,201,77,.25),0 0 34px 10px rgba(255,201,77,.85)}}
@media (prefers-reduced-motion:reduce){.tour-spot{animation:none;transition:none}}
.tour-card{position:absolute;width:min(400px,calc(100vw - 24px));box-sizing:border-box;padding:18px 20px 16px;border:2.5px solid #FFC94D;border-radius:18px;background:#FFFDF5;color:#12303f;box-shadow:0 14px 40px rgba(0,0,0,.4);outline:none;max-height:calc(100vh - 24px);overflow:auto;user-select:text}
.tour .tour-count{margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:.04em;color:#8A6400}
.tour .tour-title{margin:0 0 8px!important;padding:0!important;font-family:inherit!important;font-weight:700!important;font-size:21px!important;line-height:1.2!important;text-transform:none!important;letter-spacing:0!important;color:#12303f!important;opacity:1!important}
.tour-text{margin:0;font-size:15px;line-height:1.55}
.tour-text p{margin:0 0 8px}.tour-text p:last-child{margin:0}
.tour .tour-text kbd{font-family:inherit;font-weight:600;font-size:12px;line-height:1;background:#fff;color:#12303f;border:1px solid #c9b57a;border-bottom-width:2px;border-radius:5px;padding:2px 5px;box-shadow:none}
.tour-dots{display:flex;flex-wrap:wrap;gap:5px;margin:14px 0 12px}
.tour-dots i{width:8px;height:8px;border-radius:50%;background:rgba(18,48,63,.2)}
.tour-dots i.done{background:#2b7a8c}.tour-dots i.on{background:#FFC94D;box-shadow:0 0 0 2px #5C4100}
.tour-btns{display:flex;align-items:center;gap:8px}.tour-grow{flex:1}
.tour .tour-btns button,.tour-launch{font-family:inherit;font-weight:600;font-size:14px;line-height:1;text-transform:none;letter-spacing:0;box-shadow:none;border-radius:999px;border:2px solid #12303f;background:#fff;color:#12303f;padding:9px 14px;margin:0;cursor:pointer;width:auto;height:auto}
.tour .tour-btns button.tour-next{background:#FFC94D;border-color:#5C4100;color:#3b2a00}
.tour .tour-btns button:disabled{opacity:.4;cursor:default}
.tour-btns button:focus-visible,.tour-launch:focus-visible{outline:3px solid #2b7a8c;outline-offset:2px}
.tour-launch{margin-top:14px;pointer-events:auto;background:#FFC94D;border-color:#5C4100;color:#3b2a00}
`;

const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
// at : sélecteur, élément, liste, ou fonction qui renvoie l'un d'eux. Seuls les éléments visibles comptent.
export function resolve(at) {
  const v = typeof at === 'function' ? at() : at;
  return [].concat(v || []).flat(Infinity).flatMap(x => (typeof x === 'string' ? [...document.querySelectorAll(x)] : [x])).filter(shown);
}
const union = els => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const e of els) { const r = e.getBoundingClientRect(); x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); } return { x0, y0, x1, y1 }; };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

let layer = null, state = null;
export const tourOpen = () => !!layer;

function injectCss() { if (document.getElementById('tour-css')) return; const s = document.createElement('style'); s.id = 'tour-css'; s.textContent = CSS; document.head.appendChild(s); }

// steps : [{ at?, title, text (html), pad? }] ; onEnd : appelé à la fermeture
export function startTour(steps, onEnd) {
  if (layer || !steps.length) return;
  injectCss();
  layer = document.createElement('div'); layer.className = 'tour'; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', 'Visite guidée');
  layer.innerHTML = `<svg class="tour-veil"><path class="tour-dark" fill-rule="evenodd"></path></svg><div class="tour-spot" hidden></div>
    <div class="tour-card" tabindex="-1"><p class="tour-count"></p><h2 class="tour-title"></h2><div class="tour-text"></div><div class="tour-dots"></div>
    <div class="tour-btns"><button type="button" data-a="prev">Précédent</button><span class="tour-grow"></span><button type="button" data-a="close">Fermer</button><button type="button" class="tour-next" data-a="next">Suivant</button></div></div>`;
  document.body.appendChild(layer);
  steps = steps.filter(s => !s.at || resolve(s.at).length);   // le décompte ne compte que les étapes visibles
  state = { steps, i: -1, onEnd };
  layer.addEventListener('click', e => { const a = e.target.closest('button') && e.target.closest('button').dataset.a; if (a === 'next') go(1); else if (a === 'prev') go(-1); else if (a === 'close') endTour(); });
  window.addEventListener('keydown', onKey, true); window.addEventListener('resize', place); 
  go(1);
}
export function endTour() {
  if (!layer) return; const cb = state.onEnd;
  window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', place);
  layer.remove(); layer = null; state = null; cb && cb();
}
function onKey(e) {
  if (e.key === 'Tab') return;
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); endTour(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
}
// étapes dont la cible n'est pas à l'écran : sautées
function go(d) {
  let j = state.i + d;
  while (j >= 0 && j < state.steps.length) { const s = state.steps[j]; if (!s.at || resolve(s.at).length) break; j += d; }
  if (j < 0) return;
  if (j >= state.steps.length) { endTour(); return; }
  state.i = j; place(true);
}
function roundedRect(x, y, w, h, r) { return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`; }
function place(fresh) {
  if (!layer) return;
  const st = state.steps[state.i], W = innerWidth, H = innerHeight, card = layer.querySelector('.tour-card'), spot = layer.querySelector('.tour-spot'), path = layer.querySelector('.tour-dark');
  const els = st.at ? resolve(st.at) : [];
  if (fresh === true && els[0]) els[0].scrollIntoView({ block: 'center', inline: 'nearest' });
  const total = state.steps.length;
  layer.querySelector('.tour-count').textContent = `Étape ${state.i + 1} sur ${total}`;
  layer.querySelector('.tour-title').textContent = st.title;
  layer.querySelector('.tour-text').innerHTML = st.text;
  layer.querySelector('.tour-dots').innerHTML = state.steps.map((_, k) => `<i class="${k < state.i ? 'done' : k === state.i ? 'on' : ''}"></i>`).join('');
  layer.querySelector('[data-a=prev]').disabled = state.i === 0;
  const nx = layer.querySelector('[data-a=next]'); nx.textContent = state.i === total - 1 ? 'Terminer' : 'Suivant';
  let box = null;
  if (els.length) { const u = union(els), pad = st.pad ?? 8; box = { x: Math.max(4, u.x0 - pad), y: Math.max(4, u.y0 - pad) }; box.w = Math.min(W - 4, u.x1 + pad) - box.x; box.h = Math.min(H - 4, u.y1 + pad) - box.y; }
  if (box) { path.setAttribute('d', `M0 0H${W}V${H}H0Z` + roundedRect(box.x, box.y, box.w, box.h, 14)); Object.assign(spot.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' }); spot.hidden = false; }
  else { path.setAttribute('d', `M0 0H${W}V${H}H0Z`); spot.hidden = true; }
  // carte : à droite, à gauche, dessous ou dessus de la cible selon la place ; au centre sans cible
  const cw = card.offsetWidth, ch = card.offsetHeight, m = 12, g = m + 6; let x, y;
  if (!box) { x = (W - cw) / 2; y = (H - ch) / 2; }
  else {
    // quatre positions autour de la cible ; on garde celle qui la recouvre le moins (idéalement aucune)
    const clampX = v => Math.max(m, Math.min(W - cw - m, v)), clampY = v => Math.max(m, Math.min(H - ch - m, v));
    const cand = [
      [box.x + box.w + g, box.y + box.h / 2 - ch / 2], [box.x - cw - g, box.y + box.h / 2 - ch / 2],
      [box.x + box.w / 2 - cw / 2, box.y + box.h + g], [box.x + box.w / 2 - cw / 2, box.y - ch - g],
      [W - cw - m, H - ch - m], [m, H - ch - m], [W - cw - m, m], [m, m],
    ].map(([cx, cy]) => [clampX(cx), clampY(cy)]);
    const over = ([cx, cy]) => Math.max(0, Math.min(cx + cw, box.x + box.w) - Math.max(cx, box.x)) * Math.max(0, Math.min(cy + ch, box.y + box.h) - Math.max(cy, box.y));
    [x, y] = cand.reduce((a, c) => (over(c) < over(a) ? c : a));
  }
  card.style.left = x + 'px'; card.style.top = y + 'px';
  if (fresh === true) card.focus({ preventScroll: true });
}

// ---- bouton « ? » (menus) et bouton de lancement dans l'aide (partie) ----
// cfg : { menus: [{ root, steps }], game: steps, helpBox: sélecteurs des panneaux d'aide, helpOv: sélecteur du voile d'aide }
export function initTour(cfg) {
  injectCss();
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tour-help'; btn.textContent = '?'; btn.title = 'Visite guidée de cet écran'; btn.setAttribute('aria-label', 'Visite guidée de cet écran'); btn.hidden = true;
  document.body.appendChild(btn);
  const current = () => cfg.menus.find(m => shown(document.querySelector(m.root)));
  btn.onmousedown = e => e.preventDefault();
  btn.onclick = () => { const m = current(); if (m) startTour(m.steps, () => { btn.hidden = !current(); }); btn.hidden = true; };
  const sync = () => { if (!tourOpen()) btn.hidden = !current(); };
  setInterval(sync, 300); sync();
  if (cfg.game) {
    const ov = () => document.querySelector(cfg.helpOv);
    for (const sel of cfg.helpBox) {
      const box = document.querySelector(sel); if (!box) continue;
      const add = () => { if (box.querySelector('.tour-launch') || !box.children.length) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'tour-launch'; b.textContent = 'Visite guidée du tableau de bord'; box.appendChild(b);
        b.onclick = () => { const o = ov(); if (o) o.style.visibility = 'hidden'; startTour(cfg.game, () => { if (o) o.style.visibility = ''; }); }; };
      new MutationObserver(add).observe(box, { childList: true }); add();
    }
  }
}
