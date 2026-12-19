// Accueil SBS : fond 3D vivant (semi-rigide au coucher du soleil) + interface. Sans WebGL ou en cas d'erreur, le dégradé de coucher de soleil reste.
import './home.css';
import { startHome } from './scene.js';
const canvas = document.getElementById('bg');
document.body.classList.add('loading');
startHome(canvas, { onReady: () => document.body.classList.replace('loading', 'ready') }).catch(e => { console.warn('fond 3D indisponible', e); document.body.classList.replace('loading', 'ready'); document.body.classList.add('flat'); });
// apparition des cartes au défilement (une seule fois)
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 }) : null;
document.querySelectorAll('.mode, .mini, .facts li, .phone').forEach(el => { if (io) io.observe(el); else el.classList.add('in'); });
