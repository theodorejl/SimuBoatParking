// Interface de l'académie : liste des exercices, fiche d'un exercice, bandeau pendant l'exercice, commentaire de la démonstration, résultat.
import { LESSONS, LEVELS, lessonById, nextLesson } from './lessons.js';
import { BOATS } from '../physics/boats.js';

const KEY = 'academy.v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const COMPASS = d => ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'][Math.round((((d % 360) + 360) % 360) / 45) % 8];

const CSS = `
#acad{position:fixed;inset:0;z-index:21;display:none;font-family:"Avenir Next","Segoe UI",system-ui,sans-serif;color:#eef3f8;background:linear-gradient(180deg,rgba(6,18,32,.86),rgba(6,18,32,.78));backdrop-filter:blur(6px)}
#acad.show{display:flex;flex-direction:column}
#acad .ah{display:flex;align-items:baseline;gap:18px;padding:18px 28px 10px}
#acad .ah h1{margin:0;font-size:26px;font-weight:600;letter-spacing:.01em}
#acad .ah .prog{font-size:13px;opacity:.75}
#acad .ah a{color:#5fd0c4;text-decoration:none;font-size:13px;cursor:pointer}#acad .ah .prog{margin-right:auto}
#acad .ab{flex:1;min-height:0;display:grid;grid-template-columns:minmax(300px,420px) 1fr;gap:20px;padding:6px 28px 22px}
#acad .list{overflow:auto;padding-right:6px}
#acad .lv{margin:0 0 18px}
#acad .lv h2{margin:0 0 2px;font-size:15px;font-weight:600}#acad .lv .s{font-size:12px;opacity:.65;margin-bottom:6px}
#acad .it{display:grid;grid-template-columns:28px 1fr auto;gap:10px;align-items:center;width:100%;text-align:left;font:inherit;color:inherit;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:12px;padding:9px 12px;margin-bottom:6px;cursor:pointer}
#acad .it:hover{background:rgba(255,255,255,.1)}#acad .it.on{border-color:#5fd0c4;background:rgba(95,208,196,.13)}
#acad .it .n{font-size:13px;opacity:.55;font-variant-numeric:tabular-nums}#acad .it .t{font-size:14.5px;font-weight:600}#acad .it .g{font-size:12px;opacity:.7;line-height:1.35}
#acad .st{font-size:14px;letter-spacing:2px;white-space:nowrap}#acad .st i{font-style:normal;color:rgba(255,255,255,.22)}#acad .st i.on{color:#ffd23f}
#acad .det{overflow:auto;background:rgba(14,28,44,.78);border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:22px 26px}
#acad .det h2{margin:0 0 2px;font-size:24px;font-weight:600}#acad .det .lvl{font-size:12px;opacity:.65;margin-bottom:10px}
#acad .det .goal{font-size:16px;font-weight:600;margin:6px 0 8px;color:#bdeee8}
#acad .det p{margin:0 0 10px;line-height:1.55;font-size:14.5px;max-width:64ch}
#acad .det h3{margin:14px 0 6px;font-size:13px;font-weight:600;color:#ffd23f}
#acad .det ul{margin:0 0 6px;padding-left:20px;max-width:64ch}#acad .det li{margin:0 0 5px;line-height:1.5;font-size:14px}
#acad .chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 10px}#acad .chips span{font-size:12px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.12)}
#acad .opt{display:flex;align-items:center;gap:10px;margin:12px 0;font-size:14px}
#acad .seg{display:inline-flex;border:1px solid rgba(255,255,255,.25);border-radius:999px;overflow:hidden}
#acad .seg button{font:inherit;font-size:13px;color:inherit;background:none;border:0;padding:6px 14px;cursor:pointer}#acad .seg button.on{background:#5fd0c4;color:#052028;font-weight:600}
#acad .acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
#acad .btn{font:inherit;font-size:14px;font-weight:600;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:inherit;padding:10px 18px;cursor:pointer}
#acad .btn.go{background:#5fd0c4;border-color:#5fd0c4;color:#052028}#acad .btn:disabled{opacity:.4;cursor:default}
#acad .note{font-size:12.5px;opacity:.7;margin-top:6px}
#acad .empty{opacity:.7;font-size:15px;line-height:1.6;padding-top:30px}
#acHud{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:3;width:min(560px,calc(100vw - 560px));min-width:340px;pointer-events:none;display:none}
#acHud.show{display:block}
#acHud .box{background:rgba(16,34,52,.78);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:9px 14px 10px;box-shadow:0 8px 28px rgba(0,0,0,.25);pointer-events:auto}
#acHud .tt{display:flex;align-items:baseline;gap:10px}#acHud .tt b{font-size:14px}#acHud .tt span{font-size:11.5px;opacity:.7}
#acHud .gl{font-size:12.5px;opacity:.85;line-height:1.4;margin-top:2px}
#acHud .ph{margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,.14);display:none}
#acHud.demo .ph{display:block}
#acHud .ph b{display:block;font-size:14px;color:#ffd23f}#acHud .ph p{margin:3px 0 0;font-size:13.5px;line-height:1.5}
#acHud .dots{display:flex;gap:5px;margin-top:7px}#acHud .dots i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.18)}#acHud .dots i.d{background:#5fd0c4}#acHud .dots i.o{background:#ffd23f}
#acHud .bt{display:flex;gap:8px;margin-top:8px}
#acHud .bt button{font:inherit;font-size:12px;font-weight:600;color:inherit;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:5px 12px;cursor:pointer}
#acHud .bt button.go{background:#ffd23f;border-color:#ffd23f;color:#1b2a38}
#acRes{position:fixed;inset:0;z-index:22;display:none;place-items:center;background:rgba(6,18,32,.55)}
#acRes.show{display:grid}
#acRes .c{width:min(460px,calc(100vw - 32px));background:rgba(14,28,44,.94);border:1px solid rgba(255,255,255,.2);border-radius:20px;padding:24px 28px;text-align:center;color:#eef3f8;font-family:"Avenir Next","Segoe UI",system-ui,sans-serif}
#acRes h2{margin:0 0 6px;font-size:22px}#acRes .st{font-size:34px;letter-spacing:6px;margin:6px 0}#acRes .st i{font-style:normal;color:rgba(255,255,255,.2)}#acRes .st i.on{color:#ffd23f}
#acRes p{margin:6px 0;font-size:14.5px;line-height:1.5}
#acRes .acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:16px}
#acRes .btn{font:inherit;font-size:14px;font-weight:600;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:inherit;padding:10px 18px;cursor:pointer}#acRes .btn.go{background:#5fd0c4;border-color:#5fd0c4;color:#052028}
@media (max-width:900px){#acad .ab{grid-template-columns:1fr}#acHud{width:calc(100vw - 28px);top:60px}}
`;

export const loadProgress = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const saveProgress = pr => { try { localStorage.setItem(KEY, JSON.stringify(pr)); } catch { /* stockage indisponible : la progression ne sera pas gardée */ } };
const starsHtml = n => [1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('');

// étoiles : 3 = sans choc et bien centré, 2 = un seul choc ou un peu décalé, 1 = amarré malgré tout
export function starsFor(les, r) {
  const lim = { quai: 0.4, 'quai-plaquant': 9, 'quai-deventant': 9, yacht: 9, etroite: 9, 'arriere-c': 9, 'allee-l': 9, 'allee-l-arriere': 9, rafales: 9, catamaran: 9, mouillage: 9, mob: 9, moyenne: 0.2, 'arriere-b': 0.2, helice: 0.2, 'arriere-vent': 0.2 }[les.id] ?? 0.25;
  const off = r.kind === 'quay' ? Math.abs(r.off ?? 0) : Math.abs(r.lat ?? 0);
  if (r.hits === 0 && off <= lim) return 3;
  if (r.hits <= 1) return 2;
  return 1;
}

// host : { start(les, { thruster, demo }), hasThruster(les), demoFor(les, thruster) -> choix | null, goHome(), stop() }
export function initAcademy(host) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const root = document.createElement('div'); root.id = 'acad'; document.body.appendChild(root);
  const hud = document.createElement('div'); hud.id = 'acHud'; document.body.appendChild(hud);
  const res = document.createElement('div'); res.id = 'acRes'; document.body.appendChild(res);
  let progress = loadProgress(), sel = null, thruster = true, current = null;

  const done = () => LESSONS.filter(l => progress[l.id]).length;
  function renderList() {
    const el = root.querySelector('.list');
    el.innerHTML = LEVELS.map(lv => `<div class="lv"><h2>Niveau ${lv.id} · ${esc(lv.title)}</h2><div class="s">${esc(lv.sub)}</div>` + LESSONS.filter(l => l.level === lv.id).map(l => {
      const n = LESSONS.indexOf(l) + 1, s = progress[l.id] || 0;
      return `<button class="it ${sel === l.id ? 'on' : ''}" data-id="${l.id}"><span class="n">${n}</span><span><span class="t">${esc(l.title)}</span><br><span class="g">${esc(l.goal)}</span></span><span class="st">${starsHtml(s)}</span></button>`;
    }).join('') + '</div>').join('');
    el.querySelectorAll('.it').forEach(b => b.onclick = () => { sel = b.dataset.id; thruster = host.hasThruster(lessonById(sel)); renderList(); renderDetail(); });
    root.querySelector('.prog').textContent = `${done()} exercice${done() > 1 ? 's' : ''} réussi${done() > 1 ? 's' : ''} sur ${LESSONS.length}`;
  }
  function renderDetail() {
    const el = root.querySelector('.det');
    if (!sel) { el.innerHTML = `<div class="empty"><b>Une vingtaine d’exercices, du plus simple au plus difficile.</b><br>Choisissez-en un dans la liste : vous y trouverez le but, les conseils, et, quand elle existe, une démonstration où le bateau réussit la manœuvre en expliquant ce qu’il fait.<br><br>Le premier exercice ne demande aucune expérience.</div>`; return; }
    const l = lessonById(sel), boat = BOATS.find(b => b.id === l.boat), canBt = host.hasThruster(l), dm = host.demoFor(l, canBt && thruster);
    const wind = l.wkn ? `vent ${l.wkn} nœuds du ${COMPASS(l.wdir)} (${l.wdir}°)` : 'pas de vent';
    const prop = l.prop === 'folding' ? 'hélice repliable' : 'hélice fixe';
    el.innerHTML = `<h2>${esc(l.title)}</h2><div class="lvl">Niveau ${l.level} · exercice ${LESSONS.indexOf(l) + 1} sur ${LESSONS.length}</div>
      <div class="goal">${esc(l.goal)}</div><p>${esc(l.brief)}</p>
      <div class="chips"><span>${esc(boat.name)}</span><span>${wind}</span>${l.gust ? `<span>rafales ${l.gust} %</span>` : ''}${l.amp ? `<span>clapot ${String(l.amp * 2).replace('.', ',')} m</span>` : ''}${l.kind === 'bow' || l.kind === 'stern' ? `<span>${prop}</span>` : ''}</div>
      <h3>Conseils</h3><ul>${l.tips.map(t => `<li>${t}</li>`).join('')}</ul><p class="note">${esc(l.stars)}</p>
      ${canBt ? `<div class="opt"><span>Propulseur d’étrave :</span><span class="seg"><button data-th="1" class="${thruster ? 'on' : ''}">avec</button><button data-th="0" class="${thruster ? '' : 'on'}">sans</button></span></div>` : (l.noThruster ? '<p class="note">Ce bateau n’a pas de propulseur d’étrave : deux moteurs suffisent.</p>' : '')}
      <div class="acts"><button class="btn go" data-a="play">Commencer l’exercice</button><button class="btn" data-a="demo" ${dm ? '' : 'disabled'}>▶ Voir la démonstration</button></div>
      <p class="note">${dm ? (dm.noteNoThruster ? 'Pas de démonstration avec propulseur pour cet exercice : celle-ci se fait sans. Vous pouvez quand même l’essayer avec le propulseur.' : 'Le bateau réussit la manœuvre sur la vraie physique, avec commentaires.') : 'Pas de démonstration pour cet exercice : lisez les conseils, puis essayez.'}</p>`;
    el.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { thruster = b.dataset.th === '1'; renderDetail(); });
    el.querySelector('[data-a=play]').onclick = () => begin(l, false);
    el.querySelector('[data-a=demo]').onclick = () => begin(l, true);
  }
  function begin(l, demo) { current = { les: l, thruster: host.hasThruster(l) && thruster, demo }; hide(); host.start(l, { thruster: current.thruster, demo }); }

  root.innerHTML = `<div class="ah"><h1>Académie de manœuvres</h1><span class="prog"></span><a id="acBack" style="display:none">↩ Reprendre l’exercice</a><a id="acHome">← Accueil</a></div><div class="ab"><div class="list"></div><div class="det"></div></div>`;
  root.querySelector('#acHome').onclick = () => { hide(); host.goHome(); };
  root.querySelector('#acBack').onclick = () => { hide(); host.resume(); };
  function show() { progress = loadProgress(); root.querySelector('#acBack').style.display = host.live() ? '' : 'none'; root.classList.add('show'); hud.classList.remove('show'); res.classList.remove('show'); renderList(); renderDetail(); }
  function hide() { root.classList.remove('show'); }

  // ---- pendant l'exercice ----
  function renderHud(d) {
    const l = current.les, demo = !!d;
    hud.classList.add('show'); hud.classList.toggle('demo', demo);
    const dots = d ? d.phases.map((p, i) => `<i class="${d.k > i ? 'd' : d.k === i ? 'o' : ''}"></i>`).join('') : '';
    hud.innerHTML = `<div class="box"><div class="tt"><b>${esc(l.title)}</b><span>exercice ${LESSONS.indexOf(l) + 1}${current.thruster ? ' · avec propulseur' : host.hasThruster(l) ? ' · sans propulseur' : ''}</span></div><div class="gl">${esc(l.goal)}</div>
      <div class="ph"><b></b><p></p><div class="dots">${dots}</div></div>
      <div class="bt">${demo ? '<button class="go" data-a="take">À moi de jouer</button><button data-a="redo">Revoir</button>' : '<button data-a="restart">Recommencer (R)</button>'}<button data-a="list">Liste des exercices</button></div></div>`;
    hud.querySelectorAll('button').forEach(b => b.onclick = () => ({ take: () => host.takeOver(), redo: () => host.start(l, { thruster: current.thruster, demo: true }), restart: () => host.restart(), list: () => { host.stop(); show(); } })[b.dataset.a]());
  }
  const api = {
    show, hide,
    begin(les, { thruster: th, demo }) { current = { les, thruster: th, demo }; sel = les.id; renderHud(demo ? host.demoState() : null); },
    update(d) {   // commentaire de la démonstration : phase en cours
      if (!d || !d.phase) return;
      const ph = hud.querySelector('.ph'); if (!ph) return;
      const k = d.P.k, p = d.phases[Math.min(k, d.phases.length - 1)], note = (current.les.demo || {})[p.id];
      if (hud._k !== k) { hud._k = k; ph.querySelector('b').textContent = `${k + 1}/${d.phases.length} · ${p.title}`; ph.querySelector('p').textContent = note || p.text; hud.querySelectorAll('.dots i').forEach((e, i) => { e.className = d.P.k > i ? 'd' : d.P.k === i ? 'o' : ''; }); }
    },
    takeOver() { hud.classList.remove('demo'); renderHud(null); },
    hideHud() { hud.classList.remove('show'); },
    finish(r) {   // r : { hits, lat, off, ang, t, kind }
      const l = current.les, n = starsFor(l, r), first = !progress[l.id], nx = nextLesson(l.id);
      if (!current.demo) { progress[l.id] = Math.max(progress[l.id] || 0, n); saveProgress(progress); }
      const verdict = current.demo ? 'Démonstration terminée' : n === 3 ? 'Parfait' : n === 2 ? 'Bien amarré' : 'Amarré';
      res.innerHTML = `<div class="c"><h2>${verdict}</h2>${current.demo ? '' : `<div class="st">${starsHtml(n)}</div>`}
        <p>${r.hits ? `${r.hits} choc${r.hits > 1 ? 's' : ''}` : 'aucun choc'}${r.kind === 'quay' ? `, à ${(Math.abs(r.off) * 100).toFixed(0)} cm du ponton, écart d’axe ${r.ang.toFixed(0)}°` : r.kind === 'berth' ? `, décalage de ${(Math.abs(r.lat) * 100).toFixed(0)} cm, écart d’axe ${r.ang.toFixed(0)}°` : ''}.</p>
        ${current.demo ? '<p>À vous : l’exercice se joue avec les mêmes commandes que ce que vous venez de voir.</p>' : n < 3 ? '<p>Pour trois étoiles : aucun choc et bien centré.</p>' : ''}
        <div class="acts">${current.demo ? '<button class="btn go" data-a="play">À moi de jouer</button>' : ''}<button class="btn" data-a="again">${current.demo ? 'Revoir' : 'Recommencer'}</button>${!current.demo && nx ? '<button class="btn go" data-a="next">Exercice suivant</button>' : ''}<button class="btn" data-a="list">Liste</button></div></div>`;
      res.classList.add('show');
      res.querySelectorAll('button').forEach(b => b.onclick = () => {
        res.classList.remove('show');
        if (b.dataset.a === 'list') { host.stop(); show(); }
        else if (b.dataset.a === 'again') host.start(l, { thruster: current.thruster, demo: current.demo });
        else if (b.dataset.a === 'play') host.start(l, { thruster: current.thruster, demo: false });
        else if (b.dataset.a === 'next') { sel = nx.id; thruster = host.hasThruster(nx); host.start(nx, { thruster, demo: false }); }
      });
    },
    get current() { return current; },
    closeResult() { res.classList.remove('show'); },
  };
  return api;
}
