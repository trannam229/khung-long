import { createWorld, LATE } from './world/index.js';
import { loadFlora } from './flora/index.js';
import { loadDinos } from './dino/index.js';
import { createPose, STATUS_TEXT } from './pose/index.js';
import { createKeyboard } from './pose/keyboard.js';
import { createUI } from './ui/index.js';
import { createAudio } from './audio/index.js';
import { startGame } from './game/game.js';
import { track } from './telemetry.js';

const box = document.getElementById('fatal');
const fatal = (text) => { box.querySelector('p').textContent = text; box.hidden = false; box.querySelector('button').focus(); };
box.querySelector('button').addEventListener('click', () => location.reload());
if (import.meta.env.PROD) track(); // before the game: its listeners must be the first on the bus
startGame({ createWorld, LATE, loadFlora, loadDinos, createPose, STATUS_TEXT, createKeyboard, createUI, createAudio }, { canvas: document.getElementById('view'), uiRoot: document.getElementById('ui'), video: document.getElementById('cam'), fatal })
  .catch((e) => { console.error(e); fatal('Không tải được trò chơi. Hãy kiểm tra mạng rồi tải lại trang.'); });

// Vercel Web Analytics: page views only. The address exists only on Vercel, so skip it in dev.
if (import.meta.env.PROD) {
  document.head.append(Object.assign(document.createElement('script'), { src: '/_vercel/insights/script.js', fetchPriority: 'low' }));
}
