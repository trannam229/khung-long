import { createWorld, LATE } from './world/index.js';
import { loadFlora } from './flora/index.js';
import { loadDinos } from './dino/index.js';
import { createPose, STATUS_TEXT } from './pose/index.js';
import { createKeyboard } from './pose/keyboard.js';
import { createUI } from './ui/index.js';
import { createAudio } from './audio/index.js';
import { startGame } from './game/game.js';

const box = document.getElementById('fatal');
const fatal = (text) => { box.querySelector('p').textContent = text; box.hidden = false; box.querySelector('button').focus(); };
box.querySelector('button').addEventListener('click', () => location.reload());
startGame({ createWorld, LATE, loadFlora, loadDinos, createPose, STATUS_TEXT, createKeyboard, createUI, createAudio }, { canvas: document.getElementById('view'), uiRoot: document.getElementById('ui'), video: document.getElementById('cam'), fatal })
  .catch((e) => { console.error(e); fatal('Không tải được trò chơi. Hãy kiểm tra mạng rồi tải lại trang.'); });
