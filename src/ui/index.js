// HTML overlay: menu, calibration + gesture tutorial, ride HUD, fork, pause, results, map, album. All text Vietnamese.
import './ui.css';
import { BIOMES, SPECIES, START } from '../biomes.js';
import { emit, on } from '../bus.js';
import { PICTO, ICON, biomePic, speciesPic } from './art.js';
import { drawCamera } from './skeleton.js';
import { contours } from './contours.js';

const NEST = 'Tổ Dực Long';
const num = new Intl.NumberFormat('vi-VN');
const km = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const LANDS = Object.keys(BIOMES), KINDS = Object.keys(SPECIES);

const KEY = { jump: 'Space', duck: 'Shift', flap: 'Space', glide: 'G', left: '←', right: '→' };
const PROMPT = { jump: 'Nhảy', duck: 'Cúi', flap: 'Đập cánh', glide: 'Lượn', left: 'Nghiêng trái', right: 'Nghiêng phải' };
const CAL = {
  camera: ['stand', 'Cho phép dùng camera', 'Bấm “Cho phép” khi trình duyệt hỏi. Hình ảnh chỉ được xử lý ngay trên máy này, không gửi đi đâu.'],
  stand: ['stand', 'Đứng vào giữa khung', 'Lùi lại chừng hai mét, để thấy từ đầu tới gối. Người đứng giữa sẽ cầm lái.', 'Ngồi vào giữa khung', 'Để camera thấy rõ đầu, vai và hai tay.'],
  hold: ['stand', 'Giữ yên một chút', 'Đang ghi nhớ dáng của bạn.'],
  near: ['stand', 'Bạn đứng gần quá', 'Khi dang tay, bàn tay sẽ ra ngoài khung hình. Hãy lùi lại một, hai bước.', 'Bạn ngồi gần quá', 'Khi dang tay, bàn tay sẽ ra ngoài khung hình. Hãy đẩy ghế ra xa hơn.'],
  done: ['hands', 'Xong rồi!', 'Sẵn sàng cất cánh.'],
};
// Tutorial steps finish when the player really does the move. test(input, memory) -> 0..1
const LESSONS = [
  ['steer', 'Nghiêng người để rẽ', 'Nghiêng sang trái, rồi sang phải.', (i, m) => { if (i.steer < -0.4) m.l = 1; if (i.steer > 0.4) m.r = 1; return ((m.l ?? 0) + (m.r ?? 0)) / 2; }],
  ['jump', 'Nhảy lên', 'Vượt qua khúc gỗ và khe nứt.', (i, m) => i.jump - (m.j ??= i.jump), 'Nhổm người lên', 'Nhổm thật nhanh, hoặc giơ vụt hai tay lên trời.', 'rise'],
  ['duck', 'Cúi xuống', 'Chui qua cành cây thấp.', (i) => +i.duck],
  ['flap', 'Đập cánh', 'Giơ hai tay lên rồi quạt mạnh xuống, ba lần.', (i, m) => (i.flap - (m.f ??= i.flap)) / 3],
  ['glide', 'Lượn', 'Dang thẳng hai tay và giữ yên. Nâng tay để bay lên, hạ tay để bay xuống.', (i, m, dt) => { m.g = i.glide ? (m.g ?? 0) + dt : 0; return m.g / 1.2; }],
];
const HINT = {
  steer: 'Đứng nguyên chân, ngả cả vai và đầu sang một bên.', jump: 'Bật cao hơn một chút, cả hai chân rời đất.', rise: 'Giơ vụt hai tay lên trời.', duck: 'Khuỵu gối xuống thật thấp.',
  flap: 'Đưa hai tay lên quá vai, rồi quạt mạnh xuống hai bên.', glide: 'Dang tay ngang vai như máy bay, đứng yên.',
};

export function createUI(root) {
  root.classList.add('ui');
  root.innerHTML = `
  <section class="scr load" data-s="loading" hidden><div class="load-in"><p class="load-t" id="load-l"></p><progress max="1" value="0" aria-labelledby="load-l"></progress></div></section>

  <section class="scr menu" data-s="menu" hidden>
    <form class="menu-in" id="menu-f">
      <h1>Cưỡi <br>Khủng Long</h1>
      <fieldset class="modes"><legend class="vh">Kiểu chơi</legend>
        <label><input type="radio" name="mode" value="explore" checked><b>Phiêu lưu</b><span>Bốn vùng đất, không sợ va chạm</span></label>
        <label><input type="radio" name="mode" value="endless"><b>Bất tận</b><span>Bay mãi, không bao giờ chết</span></label>
        <label><input type="radio" name="mode" value="challenge"><b>Thử thách</b><span>Có ba mạng, tính điểm và sao</span></label>
      </fieldset>
      <div class="opts">
        <fieldset class="seg"><legend>Điều khiển</legend>
          <label><input type="radio" name="control" value="camera" checked><span>${ICON.camera}Camera</span></label><label><input type="radio" name="control" value="keyboard"><span>${ICON.keys}Bàn phím</span></label></fieldset>
        <fieldset class="seg cam-only"><legend>Tư thế</legend>
          <label><input type="radio" name="pos" value="stand" checked><span>Đứng</span></label><label><input type="radio" name="pos" value="seated"><span>Ngồi</span></label></fieldset>
        <label class="chk cam-only"><input type="checkbox" name="learn" checked><span>Tập động tác trước khi bay</span></label>
      </div>
      <button class="go" type="submit">Xuất phát</button>
      <p class="note cam-only">Hình ảnh chỉ được xử lý ngay trên máy này, không lưu và không gửi đi đâu.</p>
      <p class="note key-only"><span><kbd>←</kbd><kbd>→</kbd> rẽ</span> <span><kbd>↑</kbd><kbd>↓</kbd> lên, xuống</span> <span><kbd>Space</kbd> nhảy, đập cánh</span> <span><kbd>Shift</kbd> cúi</span> <span><kbd>G</kbd> lượn</span> <span><kbd>Esc</kbd> tạm dừng</span></p>
    </form>
    <fieldset class="lands" form="menu-f"><legend>Xuất phát từ</legend><div class="lands-in">
      ${LANDS.map((id) => `<label><input type="radio" name="start" value="${id}" form="menu-f"${id === START ? ' checked' : ''}>${biomePic(id)}<span>${BIOMES[id].name}</span></label>`).join('')}
    </div></fieldset>
    <nav class="menu-nav" aria-label="Sổ hành trình">
      <button type="button" data-go="map"><b>Bản đồ</b><span data-f="lands"></span></button>
      <button type="button" data-go="album"><b>Bộ sưu tập</b><span data-f="kinds"></span></button>
      <label class="vol">${ICON.sound}<span class="vh">Âm lượng</span><input type="range" min="0" max="1" step="0.05" data-vol></label>
    </nav>
  </section>

  <section class="scr cal" data-s="calibrate" tabindex="-1" hidden>
    <div class="cal-in" aria-live="polite"><div class="sign" data-f="calp"></div><div><h2 data-f="calt"></h2><p data-f="cald"></p><button type="button" class="go near" data-act="near" hidden>Cứ chơi ở đây</button></div></div>
    <ol class="lessons" hidden>${LESSONS.map((l) => `<li>${PICTO[l[0]]}<span class="vh">${l[1]}</span><i>${ICON.check}</i></li>`).join('')}</ol>
    <div class="cal-b"><button type="button" class="txt" data-act="quit">Về trại</button><button type="button" class="txt" data-act="skip" hidden>Bỏ qua phần tập</button></div>
  </section>

  <section class="scr hud" data-s="ride" hidden>
    <div class="way"><span data-f="biome"></span><div class="line"><i class="done"></i><i class="fork"></i><b class="me">${ICON.ptero}</b></div></div>
    <p class="amber">${ICON.amber}<b data-f="amber">0</b><span class="vh">hổ phách</span></p>
    <p class="lives" hidden><span class="vh" data-f="livest"></span>${ICON.egg.repeat(3)}</p>
    <p class="score" hidden><b data-f="score">0</b><span data-f="combo"></span></p>
    <p class="alt"><i></i><b data-f="alt">0</b><span>mét</span></p>
    <button type="button" class="pause" data-act="pause" aria-label="Tạm dừng">${ICON.pause}</button>
  </section>

  <div class="species" hidden><p class="n"></p><p class="l" lang="la"></p></div>
  <div class="prompt" hidden></div>
  <div class="away" role="status" hidden><div class="sign">${PICTO.stand}</div><b>Bước vào khung hình</b></div>
  <div class="forks" hidden>${[0, 1].map((i) => `<div class="fk ${i ? 'r' : 'l'}"><div class="pic"></div><div class="fk-t">${ICON.arrow}<div><b></b><span></span></div></div><i class="fill"></i></div>`).join('')}<p>Nghiêng người để chọn đường</p></div>
  <canvas class="cam" width="320" height="240" hidden aria-hidden="true"></canvas>
  <p class="toast" role="status"></p>
  <p class="vh" aria-live="polite" data-f="say"></p>

  <section class="scr page res" data-s="results" hidden></section>
  <section class="scr page map" data-s="map" hidden></section>
  <section class="scr page alb" data-s="album" hidden></section>

  <div class="count" role="status" hidden><b></b><span></span></div>

  <dialog class="pau" aria-labelledby="pau-h"><h1 id="pau-h">Tạm dừng</h1>
    <button type="button" class="go" data-act="resume" autofocus>Bay tiếp</button>
    <button type="button" class="txt" data-act="recalibrate">Căn lại tư thế</button>
    <p class="pau-n" role="status" hidden></p>
    <button type="button" class="txt" data-act="quit">Về trại</button>
    <label class="vol">${ICON.sound}<span class="vh">Âm lượng</span><input type="range" min="0" max="1" step="0.05" data-vol></label>
  </dialog>`;

  const $ = (s) => root.querySelector(s), F = Object.fromEntries([...root.querySelectorAll('[data-f]')].map((e) => [e.dataset.f, e]));
  const screens = Object.fromEntries([...root.querySelectorAll('.scr')].map((e) => [e.dataset.s, e])), form = $('form'), dlg = $('dialog'), cam = $('.cam'), g = cam.getContext('2d');
  const el = { line: $('.line'), me: $('.me'), done: $('.done'), lives: $('.lives'), eggs: [...root.querySelectorAll('.lives .ic')], score: $('.score'), alt: $('.alt'), altBar: $('.alt i'), amber: $('.amber'), species: $('.species'), away: $('.away'), prompt: $('.prompt'), forks: $('.forks'), fk: [...root.querySelectorAll('.fk')], toast: $('.toast'), count: $('.count'), pauNote: $('.pau-n'), near: $('.near'), load: $('.load progress'), loadText: $('.load-t'), lessons: $('.lessons'), skip: $('[data-act=skip]') };
  const text = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  const sound = (name) => emit('ui:sound', { name });
  let store = null; try { store = localStorage; store.getItem('x'); } catch { store = null; }
  let screen = '', back = 'menu', save = { biomes: {}, species: {}, routes: {} }, seated = false, control = 'camera', openedAt = 0, lesson = null, selected = null, resuming = false;
  const setControl = (c) => { control = c; root.classList.toggle('far', c === 'camera'); }; // .far: the player reads from two or three metres away

  // ---------- screens ----------
  function show(name, data) {
    const fresh = !!data; data ??= {};
    if (data.save) save = data.save;
    if (name === 'loading') { text(el.loadText, data.label ?? 'Đang tải'); el.load.value = data.progress ?? 0; if (screen === name) return; contours(screens.loading, 3); }
    if (name === 'menu') { setControl(form.elements.control.value); held = ''; fillMenu(); }
    if (name === 'calibrate') calibrate(data.step);
    if (name !== screen) { stopCount(); el.away.hidden = true; if (name === 'calibrate') el.toast.classList.remove('on'); }
    if (name === 'menu' && control === 'camera') warm();
    if (name === 'results' && fresh) fillResults(data); // back from the map or album: the page is still there
    if (name === 'map') fillMap();
    if (name === 'album') fillAlbum();
    if (name === screen) return;
    if (name !== 'pause' && dlg.open) { screen = name; dlg.close(); }
    const under = name === 'pause' ? 'ride' : name;
    for (const [k, e] of Object.entries(screens)) e.hidden = k !== under;
    if (name !== 'ride' && name !== 'pause') { el.prompt.hidden = true; el.forks.hidden = true; el.species.hidden = true; }
    cam.hidden = name !== 'calibrate'; cam.classList.toggle('big', name === 'calibrate');
    screen = name; emit('ui:screen', { name });
    if (name === 'pause') { openedAt = performance.now(); dlg.querySelector('[data-act=quit]').textContent = form.elements.mode.value === 'endless' ? 'Kết thúc chuyến bay' : 'Về trại'; dlg.querySelector('[data-act=recalibrate]').hidden = control !== 'camera'; el.pauNote.hidden = !held; if (held) takeOver(); dlg.showModal(); }
    else if (name === 'calibrate') screens.calibrate.focus({ preventScroll: true }); // a held Enter key must not press a button here
    else if (name !== 'loading' && name !== 'ride') { const f = screens[name].querySelector('[data-first], .go, button'); f?.focus({ preventScroll: true, focusVisible: false }); }
    if (name === 'ride') document.activeElement?.blur?.();
  }
  dlg.addEventListener('close', () => {   // Esc or the back gesture. The press that opened the dialog must not close it again.
    if (screen !== 'pause' || resuming) return;
    if (performance.now() - openedAt < 250) dlg.showModal(); else emit('ui:resume');
  });
  const open = (name) => { back = screen; show(name); };

  function fillMenu() {
    const lands = LANDS.filter((b) => save.biomes[b]).length, kinds = KINDS.filter((k) => save.species[k]).length;
    text(F.lands, `${lands}/${LANDS.length} vùng đất`); text(F.kinds, `${kinds}/${KINDS.length} loài`);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const d = new FormData(form); setControl(d.get('control')); seated = d.get('pos') === 'seated';
    store?.setItem('ckl:ui', JSON.stringify({ mode: d.get('mode'), control, pos: d.get('pos'), start: d.get('start'), learn: !!d.get('learn') }));
    sound('ui_ok'); emit('ui:start', { mode: d.get('mode'), control, seated, start: d.get('start') });
  });
  try { const p = JSON.parse(store?.getItem('ckl:ui') ?? '{}'); for (const [k, v] of Object.entries(p)) if (form.elements[k]?.length) form.elements[k].value = v; form.elements.learn.checked = p.learn !== false; } catch { /* damaged preference: defaults stay */ }
  { const id = new URLSearchParams(location.search).get('biome'); if (BIOMES[id]) form.elements.start.value = id; } // a link to one region
  form.addEventListener('change', () => { sound('ui_move'); setControl(form.elements.control.value); if (control === 'camera') warm(); });
  setControl(form.elements.control.value);
  // The recogniser needs seconds to load. Fetch it while the player reads the menu, after the first frames have settled.
  let warmed = false;
  function warm() { if (!warmed) { warmed = true; setTimeout(() => emit('ui:warm'), 1200); } }

  // ---------- time to walk back from the screen to the playing spot ----------
  let counting = 0;
  function stopCount() { clearInterval(counting); counting = 0; resuming = false; el.count.hidden = true; }
  function countdown(host, n, note, then) {
    stopCount(); const tick = () => { if (!n) { stopCount(); then(); return; } host(n--, note); sound('ui_move'); };
    counting = setInterval(tick, 1000); tick();
  }
  const bigCount = (n, note) => { el.count.children[0].textContent = n; text(el.count.children[1], note); el.count.hidden = false; };
  const pauCount = (n, note) => { el.pauNote.textContent = `${note} ${n}`; el.pauNote.hidden = false; };
  on('pose:calibrated', ({ ok }) => { if (ok && screen === 'pause') text(el.pauNote, 'Đã căn lại. Giơ hai tay lên để bay tiếp.'); });

  // ---------- volume ----------
  const vols = [...root.querySelectorAll('[data-vol]')];
  const setVol = (v) => { for (const r of vols) { r.value = v; r.style.setProperty('--v', v); } emit('ui:volume', { v: +v }); };
  for (const r of vols) r.addEventListener('input', () => { setVol(r.value); store?.setItem('ckl:vol', r.value); });
  queueMicrotask(() => setVol(store?.getItem('ckl:vol') ?? 0.8));

  // ---------- buttons ----------
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) { sound('ui_ok'); open(b.dataset.go); } else if (b.dataset.back !== undefined) { sound('ui_move'); const to = back; show(to); }
    else if (b.dataset.sp) { selected = b.dataset.sp; sound('ui_move'); fillAlbum(); root.querySelector(`[data-sp="${selected}"]`)?.focus(); }
    else if (b.dataset.act === 'skip') endLesson(false);
    else if (b.dataset.act) {
      const act = b.dataset.act, atScreen = control === 'camera' && e.detail > 0; // clicked by hand: the player is not on the playing spot
      sound('ui_ok'); if (act === 'quit') endLesson(false);
      if (act === 'recalibrate') countdown(pauCount, 5, 'Về chỗ chơi và đứng yên…', () => { text(el.pauNote, 'Giữ yên một chút…'); emit('ui:recalibrate'); });
      else if (atScreen && act === 'resume') { countdown(bigCount, 4, 'Về chỗ của bạn', () => emit('ui:resume')); resuming = true; dlg.close(); }
      else if (atScreen && act === 'again') countdown(bigCount, 4, 'Về chỗ của bạn', () => emit('ui:again'));
      else { emit('ui:' + act); if (act === 'near') { nearOk = true; calibrate('hold'); } }
    }
  });
  root.addEventListener('keydown', (e) => {   // arrow keys walk through buttons on every page
    if (e.key === 'Escape' && (screen === 'map' || screen === 'album')) { show(back); return; }
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || e.target.matches('input')) return;
    move(d); e.preventDefault();
  });
  function move(d) {
    const host = dlg.open ? dlg : screens[screen]; if (!host) return;
    const list = [...host.querySelectorAll('button:not([hidden])')], i = list.indexOf(document.activeElement);
    list[(i + d + list.length) % list.length]?.focus(); sound('ui_move');
  }
  // Hands-free menus: point to a side to move, both hands up to confirm.
  let pointed = 0, raised = true;
  function gestureNav(input) {
    if (!['results', 'pause', 'map', 'album'].includes(screen) || counting) { raised = true; return; }
    if (input.point && input.point !== pointed) move(input.point); pointed = input.point;
    if (input.handsUp && !raised) (root.contains(document.activeElement) && document.activeElement.matches('button') ? document.activeElement : (dlg.open ? dlg : screens[screen]).querySelector('.go')).click();
    raised = input.handsUp;
  }

  // ---------- calibration and tutorial ----------
  let calStep = '', nearOk = false;
  function calibrate(step) {
    calStep = step; if (step === 'camera') nearOk = false;
    if (lesson && (step === 'stand' || step === 'hold')) {   // the player left the picture in the middle of a lesson, or is back
      lesson.away = step === 'stand'; if (lesson.away) signFor('stand'); else signLesson(); return;
    }
    el.near.hidden = step !== 'near'; el.lessons.hidden = el.skip.hidden = true;
    signFor(step in CAL ? step : 'stand');
  }
  const signFor = (step) => { const c = CAL[step]; sign(c[0] === 'stand' && seated ? 'seated' : c[0], (seated && c[3]) || c[1], (seated && c[4]) || c[2], step === 'done'); };
  const signLesson = () => { const l = LESSONS[lesson.i]; sign((seated && l[6]) || l[0], (seated && l[4]) || l[1], (seated && l[5]) || l[2]); };
  function sign(pic, title, note, ok = false) { F.calp.innerHTML = PICTO[pic]; F.calp.classList.toggle('ok', ok); text(F.calt, title); text(F.cald, note); }
  // await ui.tutorial() between pose.calibrate() and the ride. Needs ui.camera() every frame. Resolves true when done, false when skipped.
  function tutorial() {
    if (!form.elements.learn.checked) return Promise.resolve(false);
    show('calibrate', { step: 'done' }); el.lessons.hidden = el.skip.hidden = false;
    return new Promise((resolve) => { lesson = { i: -1, mem: {}, ok: 0, last: performance.now(), resolve }; nextLesson(); });
  }
  function nextLesson() {
    const n = ++lesson.i; [...el.lessons.children].forEach((li, i) => { li.className = i < n ? 'ok' : i === n ? 'now' : ''; li.style.setProperty('--k', i < n ? 1 : 0); });
    if (n === LESSONS.length) { endLesson(true); return; }
    lesson.mem = {}; lesson.ok = lesson.time = lesson.up = 0; lesson.hinted = false; signLesson();
  }
  function endLesson(done) { if (!lesson) return; const r = lesson.resolve; lesson = null; r(done); }
  function teach(input) {
    const now = performance.now(), dt = Math.min(0.1, (now - lesson.last) / 1000); lesson.last = now;
    if (lesson.away) return;
    if (lesson.ok) { if (now - lesson.ok > 900) nextLesson(); return; }
    // Nobody has to walk back to the computer: a stronger hint, then the next lesson; both hands held up skip one at once.
    lesson.time += dt; lesson.up = input.handsUp ? lesson.up + dt : 0;
    if (lesson.time > 12 && !lesson.hinted) { lesson.hinted = true; text(F.cald, HINT[(seated && LESSONS[lesson.i][6]) || LESSONS[lesson.i][0]]); sound('ui_move'); }
    if (lesson.time > 22 || lesson.up > 1.2) { lesson.ok = now; text(F.calt, 'Mình tập tiếp nhé!'); sound('ui_ok'); return; }
    const k = Math.max(0, Math.min(1, LESSONS[lesson.i][3](input, lesson.mem, dt)));
    el.lessons.children[lesson.i].style.setProperty('--k', k.toFixed(2));
    if (k >= 1) { lesson.ok = now; F.calp.classList.add('ok'); text(F.calt, 'Giỏi lắm!'); el.lessons.children[lesson.i].className = 'ok'; sound('ring'); }
  }
  let drawn = 0;
  let nearSaid = -1e9;
  function camera(video, input, landmarks) {
    if (lesson) teach(input);
    else if (screen === 'calibrate' && !nearOk && (calStep === 'hold' || calStep === 'near') && input.close !== (calStep === 'near')) calibrate(input.close ? 'near' : 'hold');
    if (screen === 'pause' && input.close && !nearOk && !counting && el.pauNote.textContent.startsWith('Giữ')) text(el.pauNote, 'Giữ khoảng cách xa hơn: hãy lùi lại một bước.');
    if (screen === 'ride' && !nearOk && input.close && performance.now() - nearSaid > 30000) { nearSaid = performance.now(); toast('Bạn đang ở gần quá, bàn tay ra ngoài khung hình. Lùi lại một bước nhé.'); }
    gestureNav(input);
    const now = performance.now(); if (now - drawn < 31 || screen === 'pause') return; drawn = now;
    const big = screen === 'calibrate'; if (cam.hidden && (big || screen === 'ride')) cam.hidden = false;
    if (cam.hidden) return;
    const w = big ? Math.min(1280, cam.clientWidth) : 320, h = big ? Math.round(w * cam.clientHeight / cam.clientWidth) : 240;
    if (cam.width !== w || cam.height !== h) { cam.width = w; cam.height = h; }
    drawCamera(g, w, h, video, input, landmarks, big);
  }

  // ---------- ride ----------
  const old = { x: -1 };
  function hud(s) {
    const k = Math.round(1000 * Math.min(1, Math.max(0, s.s / s.length)));
    if (k !== old.k) { old.k = k; el.line.style.setProperty('--k', k / 1000); }
    if (s.biomeName !== old.biome) text(F.biome, old.biome = s.biomeName);
    if (s.amber !== old.amber) { if (s.amber > old.amber) pulse(el.amber); F.amber.textContent = old.amber = s.amber; }
    if (s.lives !== old.lives) { old.lives = s.lives; const on = Number.isFinite(s.lives); el.lives.hidden = el.score.hidden = !on; if (on) { el.eggs.forEach((e, i) => e.classList.toggle('lost', i >= s.lives)); pulse(el.lives); F.livest.textContent = `Còn ${s.lives} quả trứng`; } }
    if (s.score !== old.score) { old.score = s.score; if (!el.score.hidden) F.score.textContent = num.format(s.score); }
    if (s.combo !== old.combo) { old.combo = s.combo; F.combo.textContent = s.combo > 1 ? '×' + s.combo : ''; if (s.combo > 1) pulse(F.combo); }
    const alt = s.altitude > 2 ? Math.round(s.altitude) : 0;
    if (alt !== old.alt) { if (!alt !== !old.alt) el.alt.classList.toggle('on', alt > 0); old.alt = alt; F.alt.textContent = alt; el.altBar.style.setProperty('--h', Math.min(1, alt / 60).toFixed(2)); }
  }
  const POP = [{ scale: 1 }, { scale: 1.22, offset: 0.3 }, { scale: 1 }], calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pulse = (e) => { if (!calm.matches) e.animate(POP, { duration: 320, easing: 'ease-out' }); };

  let speciesTimer = 0;
  function species(id) {
    const s = SPECIES[id]; if (!s) return;
    const e = el.species; e.hidden = true; e.children[0].textContent = s.name; e.children[1].textContent = s.sub; void e.offsetWidth; e.hidden = false;
    F.say.textContent = `${s.name}, ${s.sub}`;
    clearTimeout(speciesTimer); speciesTimer = setTimeout(() => { e.hidden = true; }, 4600);
  }
  // note: words instead of the command. secs: a ring closes around the sign and touches it when it is time to move.
  function prompt(kind, { note, secs = 0 } = {}) {
    if (!kind) { el.prompt.hidden = true; return; }
    const rise = seated && control === 'camera' && kind === 'jump', key = control === 'keyboard' && !note ? `<kbd>${KEY[kind]}</kbd>` : '';
    el.prompt.className = 'prompt ' + kind; el.prompt.innerHTML = `<div class="sign">${PICTO[rise ? 'rise' : kind]}${secs > 0.2 ? `<i class="ring" style="animation-duration:${secs.toFixed(2)}s"></i>` : ''}</div><b>${note ?? (rise ? 'Nhổm lên' : PROMPT[kind])}</b>${key}`; el.prompt.hidden = false;
  }
  // The player left the picture: the sign stays until somebody is there again, then three seconds are counted before `then`.
  function away(on, then) { stopCount(); el.away.hidden = !on; if (on) el.prompt.hidden = true; else countdown(bigCount, 3, 'Bay tiếp', then); }
  let forkKey = '';
  function fork(left, right, lean = 0) {
    screens.ride.classList.toggle('forking', !!left);
    if (!left) { if (forkKey) { forkKey = ''; el.forks.hidden = true; } return; }
    const key = left + right;
    if (key !== forkKey) {
      forkKey = key;
      [left, right].forEach((id, i) => { const b = BIOMES[id], c = el.fk[i]; c.hidden = !b; if (!b) return; c.querySelector('.pic').innerHTML = biomePic(id); c.querySelector('b').textContent = b.name; c.querySelector('span').textContent = save.biomes[id] ? 'Đã từng ghé' : 'Chưa khám phá'; });
      el.forks.lastElementChild.textContent = control === 'keyboard' ? 'Nhấn ← hoặc → để chọn đường' : 'Nghiêng người để chọn đường'; el.forks.hidden = false; el.prompt.hidden = el.species.hidden = true; F.say.textContent = `Ngã rẽ. Bên trái: ${BIOMES[left].name}. Bên phải: ${BIOMES[right]?.name ?? ''}`;
    }
    const k = Math.round(lean * 50) / 50; if (k === old.lean) return; old.lean = k;
    el.fk[0].style.setProperty('--k', Math.max(0, -k)); el.fk[1].style.setProperty('--k', Math.max(0, k));
    el.fk[0].classList.toggle('on', k < -0.15); el.fk[1].classList.toggle('on', k > 0.15);
  }
  let toastTimer = 0;
  let held = '';
  const takeOver = () => { text(el.pauNote, held + ' Bạn có thể bay tiếp bằng bàn phím: mũi tên để bay, phím cách để nhảy, Shift để cúi.'); el.pauNote.hidden = false; held = ''; dlg.querySelector('[data-act=recalibrate]').hidden = true; };
  on('pose:off', ({ text: why }) => { setControl('keyboard'); held = why ?? held; cam.hidden = true; el.away.hidden = true; stopCount(); endLesson(false); if (screen === 'pause') takeOver(); }); // the camera cannot be used: say why together with the next message
  function toast(t) { if (held) { t = held + ' ' + t; held = ''; } el.toast.textContent = t; el.toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('on'), 1400 + t.length * 45); }

  // ---------- results ----------
  function fillResults(d) {
    const route = d.route ?? [], time = Math.round(d.time ?? 0), kinds = d.species ?? [], last = route.at(-1);
    const endless = d.mode === 'endless', stops = route.slice(-5).map((id) => `<li><div class="pic">${biomePic(id)}</div><b>${BIOMES[id].name}</b></li>`).join('') + (d.finished ? `<li class="end"><div class="pic">${biomePic('nest')}</div><b>${NEST}</b></li>` : '');
    screens.results.innerHTML = `<div class="page-in">
      <header><div><h2>${d.finished ? 'Đã về tới ' + NEST : endless ? 'Kết thúc chuyến bay' : 'Chuyến đi dừng ở đây'}</h2><p>${d.finished ? `Lộ trình ${route.length} vùng đất, ${kinds.length} loài đã gặp.` : endless ? `Đã bay qua ${route.length} vùng đất${route.length > 5 ? ', đây là năm vùng gần nhất' : ''}.` : last ? 'Bạn đã đi qua ' + BIOMES[last].name + '.' : 'Khởi hành lại nhé, đường còn dài.'}</p></div>
      ${d.mode === 'challenge' || d.finished ? `<ul class="stars" role="list" aria-label="Sao đạt được">${(d.goals ?? []).map(([t, ok]) => `<li class="${ok ? 'on' : ''}">${ICON.star}<span>${t}</span><span class="vh">${ok ? ', đạt' : ', chưa đạt'}</span></li>`).join('')}</ul>` : ''}</header>
      ${stops ? `<ol class="stops">${stops}</ol>` : ''}
      <dl class="nums"><div><dt>Hổ phách</dt><dd>${ICON.amber}${num.format(d.amber ?? 0)}</dd></div><div><dt>Quãng đường</dt><dd>${km.format((d.distance ?? 0) / 1000)} km</dd></div><div><dt>Thời gian</dt><dd>${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}</dd></div>
      ${d.mode === 'challenge' ? `<div><dt>${d.record ? 'Kỷ lục mới' : 'Điểm'}</dt><dd class="${d.record ? 'rec' : ''}">${num.format(d.score ?? 0)}</dd></div>` : ''}</dl>
      ${kinds.length ? `<div class="met"><h3>Đã gặp</h3><ul>${kinds.map((k) => `<li>${speciesPic(k) ? `<img src="${speciesPic(k)}" alt="" decoding="async">` : ''}<div><b>${SPECIES[k].name}</b><br><i lang="la">${SPECIES[k].sub}</i>${save.species[k] === 1 ? '<em>Mới</em>' : ''}</div></li>`).join('')}</ul></div>` : ''}
      <footer><button type="button" class="go" data-act="again">Bay chuyến nữa</button><button type="button" class="txt" data-go="map">Bản đồ</button><button type="button" class="txt" data-go="album">Bộ sưu tập</button><button type="button" class="txt" data-act="quit">Về trại</button></footer></div>`;
    contours(screens.results, 5);
  }

  // ---------- map ----------
  const POS = { jungle_river: [9, 50], banyan: [29, 26], karst_lagoon: [29, 74], red_canyon: [51, 13], savanna: [51, 49], cliff_caves: [51, 85], cloud_valley: [73, 30], volcano: [73, 70], nest: [92, 50] };
  const POS_TALL = { jungle_river: [50, 9], banyan: [27, 27], karst_lagoon: [73, 27], red_canyon: [18, 48], savanna: [50, 48], cliff_caves: [82, 48], cloud_valley: [29, 70], volcano: [71, 70], nest: [50, 90] };
  function fillMap() {
    const done = Object.keys(save.routes ?? {}), flown = new Set(done.flatMap((r) => { const p = [...r.split('>'), 'nest']; return p.slice(1).map((b, i) => p[i] + '>' + b); }));
    const tall = innerHeight > innerWidth, P = tall ? POS_TALL : POS;
    const path = ([a, b]) => { const [x, y] = P[a], [u, v] = P[b]; return tall ? `M${x} ${y}C${x} ${(y + v) / 2} ${u} ${(y + v) / 2} ${u} ${v}` : `M${x} ${y}C${(x + u) / 2} ${y} ${(x + u) / 2} ${v} ${u} ${v}`; };
    const node = (id) => { const seen = id === 'nest' ? done.length : save.biomes[id], name = id === 'nest' ? NEST : BIOMES[id].name; return `<li class="${seen ? 'seen' : ''}" style="left:${P[id][0]}%;top:${P[id][1]}%"><div class="pic">${seen ? biomePic(id) : '<span aria-hidden="true">?</span>'}</div><b>${name}</b><span>${seen ? seen + ' lần ghé' : 'Chưa khám phá'}</span></li>`; };
    screens.map.innerHTML = `<div class="page-in"><header><div><h2>Bản đồ hành trình</h2><p>${done.length ? `Đã về tổ theo ${done.length} lộ trình khác nhau.` : 'Chưa có lộ trình nào về tới tổ.'} Mỗi ngã rẽ mở ra hai vùng đất bất kỳ.</p></div><button type="button" class="txt" data-back data-first>Quay lại</button></header>
      <div class="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[...flown].map((e) => `<path d="${path(e.split('>'))}"/>`).join('')}</svg><ul role="list">${[...LANDS, 'nest'].map(node).join('')}</ul></div></div>`;
    contours(screens.map, 11);
  }
  addEventListener('resize', () => { if (screen === 'map') fillMap(); else if (screen === 'album' || screen === 'results' || screen === 'loading') contours(screens[screen], 5); });

  // ---------- album ----------
  function fillAlbum() {
    const seen = KINDS.filter((k) => save.species[k]); selected ??= seen[0] ?? KINDS[0];
    const s = SPECIES[selected], known = !!save.species[selected], img = (k) => (speciesPic(k) ? `<img src="${speciesPic(k)}" alt="" decoding="async">` : ICON.foot);
    screens.album.innerHTML = `<div class="page-in"><header><div><h2>Bộ sưu tập</h2><p>Đã gặp ${seen.length} trong ${KINDS.length} loài.</p></div><button type="button" class="txt" data-back data-first>Quay lại</button></header>
      <div class="book"><article class="${known ? '' : 'hid'}" aria-live="polite"><div class="big-pic">${img(selected)}</div>${known ? `<h3>${s.name}</h3><p class="la" lang="la">${s.sub}</p><p class="fact">${s.fact}</p><dl><div><dt>Kích thước</dt><dd>${s.size}</dd></div><div><dt>Thời kỳ</dt><dd>${s.period}</dd></div></dl>` : '<h3>Chưa gặp</h3><p class="fact">Hãy tìm loài này trên những lộ trình mới.</p>'}</article>
      <ul class="plates" role="list">${KINDS.map((k) => `<li><button type="button" data-sp="${k}" class="${save.species[k] ? '' : 'hid'}" aria-pressed="${k === selected}">${img(k)}<span>${save.species[k] ? SPECIES[k].sub : 'Chưa gặp'}</span></button></li>`).join('')}</ul></div></div>`;
    contours(screens.album, 23);
  }

  return { show, hud, species, prompt, away, fork, camera, toast, tutorial, get screen() { return screen; } };
}
