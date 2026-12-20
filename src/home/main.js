// Accueil SBS : fond 3D vivant (catamaran SeaZen au coucher du soleil) + interface. Sans WebGL ou en cas d'erreur, le dégradé de coucher de soleil reste.
import './home.css';
import { startHome } from './scene.js';
const canvas = document.getElementById('bg');
document.body.classList.add('loading');
// séquence de fond, en boucle : 5 s de plan cinématique (3D), 5 s de course multijoueur, 5 s de Vomitomag (extraits vidéo enregistrés dans le jeu)
const reels = [document.getElementById('reelA'), document.getElementById('reelB')], tag = document.getElementById('reelTag'), NAMES = ['Course multijoueur · écran partagé', 'Vomitomag · Magali est à l\'étrave'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, only3d = /[?&]cine\b/.test(location.search);   // ?cine : seulement les plans 3D (réglage)
let home = null, step = 0, cur = 0;
function run() {
  if (!home) return setTimeout(run, 300);
  const k = cur = step++ % 3;
  if (k === 0 || still || only3d || !reels.every(v => v.readyState >= 3)) {      // plan cinématique : un nouveau plan à chaque tour
    cur = 0; document.body.classList.remove('clip'); reels.forEach(v => { v.classList.remove('on'); setTimeout(() => { if (cur === 0) v.pause(); }, 900); }); tag.classList.remove('on'); home.setActive(true); home.next();
  } else {                                                              // extrait vidéo ; le rendu 3D se met en pause derrière pour ne pas chauffer pour rien
    const v = reels[k - 1]; reels.forEach((o, i) => { o.classList.toggle('on', i === k - 1); if (i !== k - 1) setTimeout(() => { if (cur !== i + 1) o.pause(); }, 900); });
    document.body.classList.add('clip'); v.currentTime = 0; v.play().catch(() => {}); tag.textContent = NAMES[k - 1]; tag.classList.add('on'); setTimeout(() => { if (cur === k) home.setActive(false); }, 900);
  }
  setTimeout(run, 5000);
}
startHome(canvas, { onReady: () => { document.body.classList.replace('loading', 'ready'); } }).then(h => { home = h; window.__home = h; if (!still) run(); else home.next(); }).catch(e => { console.warn('fond 3D indisponible', e); document.body.classList.replace('loading', 'ready'); document.body.classList.add('flat'); });
// apparition des cartes au défilement (une seule fois)
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 }) : null;
document.querySelectorAll('.mode, .mini, .facts li, .phone').forEach(el => { if (io) io.observe(el); else el.classList.add('in'); });
