// Branche la visite guidée sur la page courante (une ligne dans chaque page HTML).
import { initTour } from './tour.js';
import { PAGES } from './content.js';
const name = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
const page = PAGES[name] || PAGES.index;
if (PAGES[name] || name === 'index') initTour({ menus: page.menus, game: page.game, helpBox: ['#help', '#shelp'], helpOv: '#helpov' });
