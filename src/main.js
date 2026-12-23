import '@fontsource-variable/overpass/wght.css';
import './styles/main.css';
import { Game } from './Game.js';

document.body.classList.add('walking');
const game = new Game(document.getElementById('view'));
window.__game = game; // handy in the console, and used by the browser tests
game.init().then(() => { if (!location.hash.includes('test')) game.start(); window.__ready = true; }).catch((e) => {
  console.error(e);
  document.getElementById('start').textContent = 'This browser could not start 3D graphics';
});
