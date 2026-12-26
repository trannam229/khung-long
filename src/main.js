import { createWorld, LATE } from './world/index.js';
import { loadFlora } from './flora/index.js';
import { loadDinos } from './dino/index.js';
import { createPose, STATUS_TEXT } from './pose/index.js';
import { createKeyboard } from './pose/keyboard.js';
import { createUI } from './ui/index.js';
import { createAudio } from './audio/index.js';
import { startGame } from './game/game.js';
import { track } from './telemetry.js';
import { VI, tr } from './lang.js';

const box = document.getElementById('fatal');
if (VI) { // index.html is written in English
  document.documentElement.lang = 'vi'; document.title = 'Cưỡi Khủng Long'; document.getElementById('view').ariaLabel = 'Khung cảnh trò chơi 3D';
  box.ariaLabel = 'Thông báo lỗi'; box.querySelector('button').textContent = 'Tải lại trang';
}
const fatal = (text) => { box.querySelector('p').textContent = text; box.hidden = false; box.querySelector('button').focus(); };
box.querySelector('button').addEventListener('click', () => location.reload());
if (import.meta.env.PROD) track(); // before the game: its listeners must be the first on the bus
startGame({ createWorld, LATE, loadFlora, loadDinos, createPose, STATUS_TEXT, createKeyboard, createUI, createAudio }, { canvas: document.getElementById('view'), uiRoot: document.getElementById('ui'), video: document.getElementById('cam'), fatal })
  .catch((e) => { console.error(e); fatal(tr('The game could not be loaded. Check your connection, then reload the page.', 'Không tải được trò chơi. Hãy kiểm tra mạng rồi tải lại trang.')); });

// Vercel Web Analytics: page views only. The address exists only on Vercel, so skip it in dev.
if (import.meta.env.PROD) {
  document.head.append(Object.assign(document.createElement('script'), { src: '/_vercel/insights/script.js', fetchPriority: 'low' }));
}
