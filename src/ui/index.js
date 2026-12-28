// HTML overlay: menu, calibration + gesture tutorial, ride HUD, fork, pause, results, map, album. Every text in English and Vietnamese: tr().
import './ui.css';
import { BIOMES, SPECIES, START } from '../biomes.js';
import { MOUNTS, unlocked, owned, mountsFor, mountIn } from '../mounts.js';
import { SKINS } from '../skins.js';
import { emit, on } from '../bus.js';
import { PICTO, ICON, biomePic, speciesPic, mountPic, paint } from './art.js';
import { drawCamera } from './skeleton.js';
import { contours } from './contours.js';
import { tr, LOCALE, switchLang } from '../lang.js';

const NEST = tr('Pterosaur Nest', 'Tổ Dực Long');
const num = new Intl.NumberFormat(LOCALE);
const km = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const count = (n, one, vi) => `${n} ${tr(one + (n === 1 ? '' : 's'), vi)}`;
const MODE = { explore: [tr('Adventure', 'Phiêu lưu'), tr('Three hearts and many dangers. Reach a new region to unlock it.', 'Ba trái tim, nhiều hiểm nguy. Tới vùng mới là mở khóa bản đồ.')], endless: [tr('Endless', 'Bất tận'), tr('Enjoy the view and collect coins, no hearts to lose.', 'Thong thả ngắm cảnh và gom xu cổ, không mất tim.')] };
const GO = { land: tr('On land', 'Trên cạn'), air: tr('In the air', 'Trên trời'), sea: tr('Under water', 'Dưới nước') }, RIDES = Object.keys(MOUNTS).sort((a, b) => MOUNTS[a].price - MOUNTS[b].price);
const LANDS = Object.keys(BIOMES), KINDS = Object.keys(SPECIES);

const KEY = { skill: 'E', jump: 'Space', duck: 'Shift', flap: 'Space', glide: 'G', left: '←', right: '→' };
const PROMPT = { skill: tr('Hands together', 'Chụm hai tay'), jump: tr('Jump', 'Nhảy'), duck: tr('Duck', 'Cúi'), flap: tr('Flap', 'Đập cánh'), glide: tr('Glide', 'Lượn'), left: tr('Lean left', 'Nghiêng trái'), right: tr('Lean right', 'Nghiêng phải') };
const CAL = {
  camera: ['stand', tr('Allow the camera', 'Cho phép dùng camera'), tr('Choose “Allow” when the browser asks. The picture never leaves this device.', 'Bấm “Cho phép” khi trình duyệt hỏi. Hình ảnh chỉ được xử lý ngay trên máy này, không gửi đi đâu.')],
  stand: ['stand', tr('Stand in the middle', 'Đứng vào giữa khung'), tr('Step back about two meters, so you are visible from head to knees. Whoever stands in the middle rides.', 'Lùi lại chừng hai mét, để thấy từ đầu tới gối. Người đứng giữa sẽ cầm lái.'), tr('Sit in the middle', 'Ngồi vào giữa khung'), tr('The camera should see your head, shoulders and both hands.', 'Để camera thấy rõ đầu, vai và hai tay.')],
  hold: ['stand', tr('Hold still a moment', 'Giữ yên một chút'), tr('Learning your pose.', 'Đang ghi nhớ dáng của bạn.')],
  near: ['stand', tr('You are too close', 'Bạn đứng gần quá'), tr('With your arms out, your hands leave the picture. Take one or two steps back.', 'Khi dang tay, bàn tay sẽ ra ngoài khung hình. Hãy lùi lại một, hai bước.'), tr('You are too close', 'Bạn ngồi gần quá'), tr('With your arms out, your hands leave the picture. Move your chair back.', 'Khi dang tay, bàn tay sẽ ra ngoài khung hình. Hãy đẩy ghế ra xa hơn.')],
  done: ['hands', tr('All set!', 'Xong rồi!'), tr('Ready for takeoff.', 'Sẵn sàng cất cánh.')],
};
// Tutorial steps finish when the player really does the move. test(input, memory) -> 0..1
const LESSONS = [
  ['steer', tr('Lean to turn', 'Nghiêng người để rẽ'), tr('Lean to the left, then to the right.', 'Nghiêng sang trái, rồi sang phải.'), (i, m) => { if (i.steer < -0.4) m.l = 1; if (i.steer > 0.4) m.r = 1; return ((m.l ?? 0) + (m.r ?? 0)) / 2; }],
  ['jump', tr('Jump up', 'Nhảy lên'), tr('Clear logs and cracks.', 'Vượt qua khúc gỗ và khe nứt.'), (i, m) => i.jump - (m.j ??= i.jump), tr('Rise up', 'Nhổm người lên'), tr('Rise quickly, or throw both hands up.', 'Nhổm thật nhanh, hoặc giơ vụt hai tay lên trời.'), 'rise'],
  ['duck', tr('Duck down', 'Cúi xuống'), tr('Slip under low branches.', 'Chui qua cành cây thấp.'), (i) => +i.duck],
  ['flap', tr('Flap', 'Đập cánh'), tr('Raise both arms, then sweep them down hard, three times.', 'Giơ hai tay lên rồi quạt mạnh xuống, ba lần.'), (i, m) => (i.flap - (m.f ??= i.flap)) / 3],
  ['glide', tr('Glide', 'Lượn'), tr('Hold both arms straight out. Raise them to climb, lower them to sink.', 'Dang thẳng hai tay và giữ yên. Nâng tay để bay lên, hạ tay để bay xuống.'), (i, m, dt) => { m.g = i.glide ? (m.g ?? 0) + dt : 0; return m.g / 1.2; }],
  ['skill', tr('Hands together', 'Chụm hai tay'), tr('Bring your palms together in front of your chest to use the skill of your mount.', 'Đưa hai bàn tay chạm nhau trước ngực để thú cưỡi tung kỹ năng.'), (i, m) => i.clasp - (m.c ??= i.clasp)],
];
const HOLD = tr('Hold still a moment…', 'Giữ yên một chút…');
const HINT = {
  steer: tr('Keep your feet in place and tilt your shoulders and head to one side.', 'Đứng nguyên chân, ngả cả vai và đầu sang một bên.'), jump: tr('Jump a little higher, both feet off the ground.', 'Bật cao hơn một chút, cả hai chân rời đất.'), rise: tr('Throw both hands up in the air.', 'Giơ vụt hai tay lên trời.'), duck: tr('Bend your knees as low as you can.', 'Khuỵu gối xuống thật thấp.'),
  flap: tr('Raise your arms above your shoulders, then sweep them down hard at your sides.', 'Đưa hai tay lên quá vai, rồi quạt mạnh xuống hai bên.'), glide: tr('Arms out at shoulder height like a plane, and hold still.', 'Dang tay ngang vai như máy bay, đứng yên.'), skill: tr('Hands at chest height, palms touching.', 'Hai tay ngang ngực, để hai bàn tay chạm hẳn vào nhau.'),
};

export function createUI(root) {
  root.classList.add('ui');
  root.innerHTML = `
  <section class="scr load" data-s="loading" hidden><div class="load-in"><p class="load-t" id="load-l"></p><progress max="1" value="0" aria-labelledby="load-l"></progress></div></section>

  <section class="scr menu camp" data-s="menu" hidden>
    <div class="menu-in"><div class="mural">${paint('brachiosaurus')}${paint('brachiosaurus')}${paint('parasaurolophus')}</div><h1>${tr('Dino <br>Rider', 'Cưỡi <br>Khủng Long')}</h1>
      <nav aria-label="${tr('Main menu', 'Menu chính')}"><ul class="list" role="list">
        <li class="main"><button type="button" class="slab ochre" data-mode="explore" data-first>${paint('tyrannosaurus')}<b>${MODE.explore[0]}</b><span>${MODE.explore[1]}</span></button></li>
        <li class="main"><button type="button" class="slab" data-mode="endless">${paint('pteranodon')}<b>${MODE.endless[0]}</b><span>${MODE.endless[1]}</span></button></li>
        <li><button type="button" class="slab" data-go="garden">${paint('triceratops')}<b>${tr('Mount garden', 'Vườn thú cưỡi')}</b><span data-f="rides"></span></button></li>
        <li><button type="button" class="slab" data-go="map">${ICON.trail}<b>${tr('Map', 'Bản đồ')}</b><span data-f="lands"></span></button></li>
        <li><button type="button" class="slab" data-go="album">${paint('parapuzosia')}<b>${tr('Collection', 'Bộ sưu tập')}</b><span data-f="kinds"></span></button></li>
      </ul></nav></div>
    <button type="button" class="star slab"><span class="vh">${tr('See in the garden:', 'Xem trong vườn:')}</span><b></b><i lang="la"></i></button>
  </section>

  <section class="scr menu setup" data-s="setup" hidden>
    <form class="menu-in" id="menu-f"><input type="hidden" name="mode" value="explore">
      <header><button type="button" class="txt back" data-back>${ICON.arrow}${tr('Back to camp', 'Về trại')}</button><h2 data-f="modet"></h2><p data-f="moded"></p></header>
      <fieldset class="lands"><legend>${tr('Start from', 'Xuất phát từ')}</legend><div class="lands-in" data-f="picks"></div></fieldset>
      <fieldset class="rides"><legend>${tr('Mount', 'Thú cưỡi')}</legend><div class="rides-in" data-f="ridepicks"></div><p class="does" data-f="does" aria-live="polite"></p></fieldset>
      <div class="opts">
        <fieldset class="seg"><legend>${tr('Controls', 'Điều khiển')}</legend>
          <label><input type="radio" name="control" value="camera" checked><span>${ICON.camera}Camera</span></label><label><input type="radio" name="control" value="keyboard"><span>${ICON.keys}${tr('Keyboard', 'Bàn phím')}</span></label></fieldset>
        <fieldset class="seg cam-only"><legend>${tr('Position', 'Tư thế')}</legend>
          <label><input type="radio" name="pos" value="stand" checked><span>${tr('Standing', 'Đứng')}</span></label><label><input type="radio" name="pos" value="seated"><span>${tr('Sitting', 'Ngồi')}</span></label></fieldset>
        <label class="chk cam-only"><input type="checkbox" name="learn" checked><span>${tr('Practice the moves', 'Tập động tác')}</span></label>
      </div>
      <div class="start"><button class="go" type="submit">${tr('Start', 'Xuất phát')}</button>
        <p class="note cam-only">${tr('The picture is processed on this device only. It is never saved or sent anywhere.', 'Hình ảnh chỉ được xử lý ngay trên máy này, không lưu và không gửi đi đâu.')}</p>
        <p class="note key-only"><span><kbd>←</kbd><kbd>→</kbd> ${tr('turn', 'rẽ')}</span> <span><kbd>↑</kbd><kbd>↓</kbd> ${tr('up, down', 'lên, xuống')}</span> <span><kbd>Space</kbd> ${tr('jump, flap', 'nhảy, đập cánh')}</span> <span><kbd>Shift</kbd> ${tr('duck', 'cúi')}</span> <span><kbd>G</kbd> ${tr('glide', 'lượn')}</span> <span><kbd>E</kbd> ${tr('skill', 'kỹ năng')}</span> <span><kbd>Esc</kbd> ${tr('pause', 'tạm dừng')}</span></p></div>
    </form>
  </section>

  <section class="scr menu shop" data-s="garden" hidden>
    <div class="menu-in">
      <header><button type="button" class="txt back" data-back>${ICON.arrow}${tr('Back to camp', 'Về trại')}</button><button type="button" class="txt" data-all aria-pressed="false">${tr('View the whole garden', 'Toàn cảnh vườn')}</button></header>
      <div aria-live="polite"><p class="la" lang="la" data-f="gla"></p><h2 data-f="gname"></h2><ul class="tags" role="list" data-f="gtags"></ul><p class="does" data-f="gdoes"></p></div>
      <fieldset class="coats"><legend>${tr('Coat', 'Bộ da')}</legend><div data-f="coats"></div></fieldset>
      <p class="acts"><button type="button" class="go" data-buy></button><button type="button" class="txt" data-ride>${tr('Ride this one', 'Cưỡi con này')}</button></p>
    </div>
    <fieldset class="strip"><legend class="vh">${tr('Choose a mount to view', 'Chọn thú cưỡi để xem')}</legend><div data-f="strip"></div></fieldset>
  </section>

  <div class="top" hidden><p class="purse">${ICON.coin}<b data-f="purse">0</b><span>${tr('coins', 'xu cổ')}</span></p><button type="button" class="txt" data-lang lang="${tr('vi', 'en')}">${tr('Tiếng Việt', 'English')}</button><label class="vol">${ICON.sound}<span class="vh">${tr('Volume', 'Âm lượng')}</span><input type="range" min="0" max="1" step="0.05" data-vol></label></div>

  <section class="scr cal" data-s="calibrate" tabindex="-1" hidden>
    <div class="cal-in" aria-live="polite"><div class="sign" data-f="calp"></div><div><h2 data-f="calt"></h2><p data-f="cald"></p><button type="button" class="go near" data-act="near" hidden>${tr('Play here anyway', 'Cứ chơi ở đây')}</button></div></div>
    <ol class="lessons" hidden>${LESSONS.map((l) => `<li>${PICTO[l[0]]}<span class="vh">${l[1]}</span><i>${ICON.check}</i></li>`).join('')}</ol>
    <div class="cal-b"><button type="button" class="txt" data-act="quit">${tr('Back to camp', 'Về trại')}</button><button type="button" class="txt" data-act="skip" hidden>${tr('Skip practice', 'Bỏ qua phần tập')}</button></div>
  </section>

  <section class="scr hud" data-s="ride" hidden>
    <div class="way"><span data-f="biome"></span><div class="line"><i class="done"></i><i class="fork"></i><b class="me">${ICON.ptero}</b></div></div>
    <p class="amber">${ICON.coin}<b data-f="amber">0</b><span class="vh">${tr('coins', 'xu cổ')}</span></p>
    <p class="lives" hidden><span class="vh" data-f="livest"></span>${ICON.heart.repeat(3)}</p>
    <p class="score" hidden><b data-f="score">0</b><span data-f="combo"></span></p>
    <p class="alt"><i></i><b data-f="alt">0</b><span>${tr('meters', 'mét')}</span></p>
    <button type="button" class="pause" data-act="pause" aria-label="${tr('Pause', 'Tạm dừng')}">${ICON.pause}</button>
    <button type="button" class="skill" data-act="skill" hidden><progress max="100" value="0" aria-label="${tr('Power', 'Sức mạnh')}"></progress><i>${PICTO.skill}</i><b data-f="skill"></b></button>
  </section>

  <div class="species" hidden><p class="n"></p><p class="l" lang="la"></p></div>
  <div class="prompt" hidden></div>
  <div class="away" role="status" hidden><div class="sign">${PICTO.stand}</div><b>${tr('Step into the picture', 'Bước vào khung hình')}</b></div>
  <div class="forks" hidden>${[0, 1].map((i) => `<div class="fk ${i ? 'r' : 'l'}"><div class="pic"></div><div class="fk-t">${ICON.arrow}<div><b></b><span></span></div></div><i class="fill"></i></div>`).join('')}<p>${tr('Lean to choose a path', 'Nghiêng người để chọn đường')}</p></div>
  <canvas class="cam" width="320" height="240" hidden aria-hidden="true"></canvas>
  <p class="toast" role="status"></p>
  <p class="vh" aria-live="polite" data-f="say"></p>

  <section class="scr page res" data-s="results" hidden></section>
  <section class="scr page map" data-s="map" hidden></section>
  <section class="scr page alb" data-s="album" hidden></section>

  <div class="count" role="status" hidden><b></b><span></span></div>

  <dialog class="pau" aria-labelledby="pau-h"><h1 id="pau-h">${tr('Paused', 'Tạm dừng')}</h1>
    <button type="button" class="go" data-act="resume" autofocus>${tr('Continue', 'Đi tiếp')}</button>
    <button type="button" class="txt" data-act="recalibrate">${tr('Set position again', 'Căn lại tư thế')}</button>
    <p class="pau-n" role="status" hidden></p>
    <button type="button" class="txt" data-act="quit">${tr('Back to camp', 'Về trại')}</button>
    <label class="vol">${ICON.sound}<span class="vh">${tr('Volume', 'Âm lượng')}</span><input type="range" min="0" max="1" step="0.05" data-vol></label>
  </dialog>`;

  const $ = (s) => root.querySelector(s), F = Object.fromEntries([...root.querySelectorAll('[data-f]')].map((e) => [e.dataset.f, e]));
  const screens = Object.fromEntries([...root.querySelectorAll('.scr')].map((e) => [e.dataset.s, e])), form = $('#menu-f'), dlg = $('dialog'), cam = $('.cam'), g = cam.getContext('2d');
  const el = { line: $('.line'), me: $('.me'), done: $('.done'), lives: $('.lives'), eggs: [...root.querySelectorAll('.lives .ic')], score: $('.score'), alt: $('.alt'), altBar: $('.alt i'), amber: $('.amber'), species: $('.species'), away: $('.away'), prompt: $('.prompt'), forks: $('.forks'), fk: [...root.querySelectorAll('.fk')], toast: $('.toast'), count: $('.count'), pauNote: $('.pau-n'), near: $('.near'), top: $('.top'), star: $('.star'), all: $('[data-all]'), lang: $('[data-lang]'), buy: $('[data-buy]'), rideIt: $('[data-ride]'), load: $('.load progress'), loadText: $('.load-t'), lessons: $('.lessons'), skip: $('[data-act=skip]'), skill: $('.skill'), ring: $('.skill progress') };
  const text = (e, v) => { if (e.textContent !== v) e.textContent = v; };
  const sound = (name) => emit('ui:sound', { name });
  let store = null; try { store = localStorage; store.getItem('x'); } catch { store = null; }
  let screen = '', back = 'menu', save = { biomes: {}, species: {}, routes: {} }, seated = false, control = 'camera', openedAt = 0, lesson = null, selected = null, resuming = false;
  const setControl = (c) => { control = c; root.classList.toggle('far', c === 'camera'); }; // .far: the player reads from two or three metres away

  // ---------- screens ----------
  function show(name, data) {
    const fresh = !!data; data ??= {};
    if (data.save) save = data.save;
    if (name === 'loading') { text(el.loadText, data.label ?? tr('Loading', 'Đang tải')); el.load.value = data.progress ?? 0; if (screen === name) return; contours(screens.loading, 3); }
    if (name === 'menu') { setControl(form.elements.control.value); held = ''; fillMenu(); }
    if (name === 'setup') fillPicks(); if (name === 'garden') fillShop(wanted.mount && owned(save, wanted.mount) ? wanted.mount : riding());
    el.top.hidden = !['menu', 'setup', 'garden'].includes(name); el.lang.hidden = name !== 'menu'; text(F.purse, num.format(save.coins ?? 0));
    if (name === 'calibrate') calibrate(data.step);
    if (name !== screen) { stopCount(); el.away.hidden = true; if (name === 'calibrate') el.toast.classList.remove('on'); }
    if (name === 'setup' && control === 'camera') warm();
    if (name === 'results' && fresh) fillResults(data); // back from the map or album: the page is still there
    if (name === 'map') fillMap();
    if (name === 'album') fillAlbum();
    if (name === screen) return;
    if (name !== 'pause' && dlg.open) { screen = name; dlg.close(); }
    const under = name === 'pause' ? 'ride' : name;
    for (const [k, e] of Object.entries(screens)) e.hidden = k !== under;
    if (name !== 'ride' && name !== 'pause') { el.prompt.hidden = true; el.forks.hidden = true; el.species.hidden = true; }
    cam.hidden = name !== 'calibrate'; cam.classList.toggle('big', name === 'calibrate');
    screen = name; emit('ui:screen', { name }); if (!el.top.hidden) look();
    if (name === 'pause') { openedAt = performance.now(); dlg.querySelector('[data-act=quit]').textContent = form.elements.mode.value === 'endless' ? tr('End the ride', 'Kết thúc chuyến đi') : tr('Back to camp', 'Về trại'); dlg.querySelector('[data-act=recalibrate]').hidden = control !== 'camera'; el.pauNote.hidden = !held; if (held) takeOver(); dlg.showModal(); }
    else if (name === 'calibrate') screens.calibrate.focus({ preventScroll: true }); // a held Enter key must not press a button here
    else if (name !== 'loading' && name !== 'ride') { const f = screens[name].querySelector('[data-first], .go, button'); f?.focus({ preventScroll: true, focusVisible: false }); }
    if (name === 'ride') document.activeElement?.blur?.();
  }
  dlg.addEventListener('close', () => {   // Esc or the back gesture. The press that opened the dialog must not close it again.
    if (screen !== 'pause' || resuming) return;
    if (performance.now() - openedAt < 250) dlg.showModal(); else emit('ui:resume');
  });
  const open = (name) => { back = name === 'setup' || name === 'garden' ? 'menu' : screen; show(name); };

  function fillMenu() {
    const lands = LANDS.filter((b) => save.biomes[b]).length, kinds = KINDS.filter((k) => save.species[k]).length;
    text(F.lands, `${tr('Unlocked', 'Đã mở')} ${LANDS.filter((b) => unlocked(save, b)).length}/${LANDS.length} ${tr('regions', 'vùng đất')}`); text(F.kinds, `${tr('Met', 'Đã gặp')} ${kinds}/${KINDS.length} ${tr('species', 'loài')}`); text(F.rides, `${tr('Own', 'Đã có')} ${RIDES.filter((m) => owned(save, m)).length}/${RIDES.length} ${tr('mounts', 'con')}`);
  }
  const price = (n) => `${ICON.coin}${num.format(n)}<span class="vh"> ${tr('coins', 'xu cổ')}</span>`;
  let wanted = {}; // remembered from the last visit
  const startOf = () => (LANDS.includes(wanted.start) && unlocked(save, wanted.start) ? wanted.start : START), riding = () => mountIn(startOf(), wanted.mount, save);
  // Regions the player has not reached yet are a question mark without a name; they cannot be chosen. Animals that are for sale lead to the garden.
  function fillPicks() {
    const mode = form.elements.mode.value, start = startOf(), ride = riding(), r = MOUNTS[ride]; text(F.modet, MODE[mode][0]); text(F.moded, MODE[mode][1]);
    F.picks.innerHTML = LANDS.map((id) => (unlocked(save, id) ? `<label><input type="radio" name="start" value="${id}"${id === start ? ' checked' : ''}>${biomePic(id)}<span>${BIOMES[id].name}</span></label>` : '<label class="shut"><input type="radio" name="start" disabled aria-label="' + tr('Locked', 'Chưa mở khóa') + '"><i aria-hidden="true">?</i></label>')).join('');
    F.ridepicks.innerHTML = RIDES.filter((m) => mountsFor(start).includes(m)).map((m) => (owned(save, m) ? `<label><input type="radio" name="mount" value="${m}"${m === ride ? ' checked' : ''}>${mountPic(m)}<span class="vh">${MOUNTS[m].name}</span></label>` : `<button type="button" data-see="${m}">${mountPic(m)}<span><span class="vh">${tr(`See ${MOUNTS[m].name} in the garden, price`, `Xem ${MOUNTS[m].name} trong vườn, giá`)} </span>${price(MOUNTS[m].price)}</span></button>`)).join('');
    F.does.innerHTML = `<b>${r.name}</b><span>${r.skill}: ${r.does}</span>`; centre(screens.setup);
  }
  // Rows that scroll: the chosen one comes into sight.
  const centre = (host) => requestAnimationFrame(() => { for (const e of host.querySelectorAll('label :checked')) { const l = e.parentElement, box = l.parentElement; if (box.scrollWidth > box.clientWidth) box.scrollLeft = l.offsetLeft - box.offsetLeft - (box.clientWidth - l.offsetWidth) / 2; } });

  // ---------- garden: look at the animals, buy them and their coats ----------
  let seen = null, coat = 'natural', whole = false;
  const wears = (m) => save.wear?.[m] ?? 'natural', has = (m, s) => s === 'natural' || !!save.skins?.[`${m}/${s}`], fits = (m) => LANDS.filter((b) => unlocked(save, b) && mountsFor(b).includes(m));
  // Behind the menu the animals take turns, in a new order on every visit. Not the pterosaurs: on the ground, with folded wings, they are no beauties.
  let star = null, queue = [], turn = 0;
  function nextStar() { if (!queue.length) { queue = RIDES.filter((m) => !MOUNTS[m].go.includes('air')).map((m) => [Math.random(), m]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); if (queue[0] === star) queue.push(queue.shift()); } return queue.shift(); }
  const rotate = () => { clearTimeout(turn); if (!calm.matches) turn = setTimeout(() => { if (screen !== 'menu') return; if (document.hidden) { rotate(); return; } star = nextStar(); look(); }, 9000); };
  on('game:look', ({ mount }) => { // it has loaded and the camera is on its way
    if (screen !== 'menu') return; if (mount === star) { const [name, latin] = el.star.querySelectorAll('b, i'); text(name, MOUNTS[star].name); text(latin, MOUNTS[star].latin); el.star.dataset.see = star; el.star.classList.add('on'); } rotate();
  });
  // The camera in the 3D garden follows what is chosen on the page.
  function look() { const tour = screen === 'menu', m = tour ? (star ??= nextStar()) : screen === 'garden' ? seen : riding(); el.star.classList.remove('on'); emit('ui:look', { mount: m, tour, skin: screen === 'garden' ? coat : wears(m), where: screen !== 'garden' ? 'menu' : whole ? 'all' : 'garden' }); }
  const dot = (s) => (s === 'natural' ? '' : ` style="--a:${SKINS[s].a};--b:${SKINS[s].b};--c:${SKINS[s].c}"`);
  function fillShop(m, s = wears(m)) {
    const r = MOUNTS[m], mine = owned(save, m), short = (n) => n - (save.coins ?? 0), fresh = m !== seen; seen = m; coat = s;
    text(F.gname, r.name); text(F.gla, r.latin); F.gdoes.innerHTML = `<b>${r.skill}</b><span>${r.does}</span>`; F.gtags.innerHTML = r.go.map((g) => `<li>${ICON[g]}${GO[g]}</li>`).join('');
    F.coats.innerHTML = Object.keys(SKINS).map((k) => `<label class="${has(m, k) ? 'mine' : ''}"><input type="radio" name="coat" value="${k}"${k === s ? ' checked' : ''}><i class="dot ${k}"${dot(k)}></i><b>${SKINS[k].name}</b><span>${mine && k === wears(m) ? tr('Wearing', 'Đang mặc') : has(m, k) ? tr('Owned', 'Đã có') : price(SKINS[k].price)}</span></label>`).join('');
    F.strip.innerHTML = RIDES.map((k) => `<label class="${owned(save, k) ? 'mine' : ''}"><input type="radio" name="see" value="${k}"${k === m ? ' checked' : ''}>${mountPic(k)}<span><span class="vh">${MOUNTS[k].name}, </span>${owned(save, k) ? `${ICON.check}<span class="vh">${tr('owned', 'đã có')}</span>` : price(MOUNTS[k].price)}</span></label>`).join('');
    const cost = !mine ? r.price : has(m, s) ? 0 : SKINS[s].price, miss = short(cost); el.buy.hidden = !cost; el.buy.setAttribute('aria-disabled', String(miss > 0));
    if (cost) el.buy.innerHTML = miss > 0 ? `${tr('You need', 'Còn thiếu')} ${price(miss)}${tr(' more', '')}` : `${mine ? tr('Buy coat', 'Mua bộ da') : tr('Buy', 'Mua')} ${price(cost)}`;
    el.rideIt.hidden = !mine; el.rideIt.classList.toggle('go', !cost); el.rideIt.classList.toggle('txt', !!cost); el.rideIt.setAttribute('aria-disabled', String(!fits(m).length)); text(el.rideIt, fits(m).length ? tr('Ride this one', 'Cưỡi con này') : tr('No region open for this one yet', 'Chưa mở vùng nào cho con này'));
    el.all.setAttribute('aria-pressed', String(whole)); screens.garden.classList.toggle('whole', whole); text(F.purse, num.format(save.coins ?? 0)); if (fresh) centre(screens.garden);
  }
  screens.garden.addEventListener('change', (e) => {
    const { name, value } = e.target; if (name !== 'see' && name !== 'coat') return; sound('ui_move'); whole = false;
    if (name === 'see') fillShop(value); else { if (owned(save, seen) && has(seen, value)) emit('ui:wear', { mount: seen, skin: value }); fillShop(seen, value); }
    look(); screens.garden.querySelector(`[name=${name}][value=${value}]`).focus({ preventScroll: true });
  });
  el.buy.addEventListener('click', () => {
    if (el.buy.getAttribute('aria-disabled') === 'true') { toast(tr('Collect more coins on a ride, then come back.', 'Nhặt thêm xu cổ trong chuyến đi rồi quay lại nhé.')); return; }
    const mine = owned(save, seen); emit('ui:buy', mine ? { mount: seen, skin: coat } : { mount: seen }); toast(mine ? tr(`${MOUNTS[seen].name} now wears ${SKINS[coat].name}`, `Đã mặc ${SKINS[coat].name} cho ${MOUNTS[seen].name}`) : `${MOUNTS[seen].name} ${tr('has joined your garden!', 'đã về vườn của bạn!')}`); fillShop(seen, coat); look(); pulse(el.top.firstElementChild); (el.buy.hidden ? el.rideIt : el.buy).focus();
  });
  el.rideIt.addEventListener('click', () => { const can = fits(seen); if (!can.length) { toast(tr('First reach a region that suits this one in Adventure mode.', 'Hãy tới một vùng hợp với con này trong chế độ Phiêu lưu trước.')); return; } sound('ui_ok'); wanted.mount = seen; if (!can.includes(startOf())) wanted.start = can[0]; back = 'menu'; show('setup'); });
  el.all.addEventListener('click', () => { sound('ui_move'); whole = !whole; fillShop(seen, coat); look(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const d = new FormData(form); setControl(d.get('control')); seated = d.get('pos') === 'seated';
    store?.setItem('ckl:ui', JSON.stringify({ mode: d.get('mode'), control, pos: d.get('pos'), start: d.get('start'), mount: d.get('mount'), learn: !!d.get('learn') }));
    sound('ui_ok'); emit('ui:start', { mode: d.get('mode'), control, seated, start: d.get('start'), mount: d.get('mount') });
  });
  try { const p = JSON.parse(store?.getItem('ckl:ui') ?? '{}'); wanted = { start: p.start, mount: p.mount }; if (MODE[p.mode]) form.elements.mode.value = p.mode; for (const [k, v] of Object.entries(p)) if (form.elements[k]?.length) form.elements[k].value = v; form.elements.learn.checked = p.learn !== false; } catch { /* damaged preference: defaults stay */ }
  { const id = new URLSearchParams(location.search).get('biome'); if (BIOMES[id]) wanted.start = id; } // a link to one region
  screens.setup.addEventListener('change', (e) => { const { name, value } = e.target; if (name !== 'start' && name !== 'mount') return; wanted[name] = value; fillPicks(); look(); screens.setup.querySelector(`[name=${name}][value=${value}]`).focus(); });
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
  on('pose:calibrated', ({ ok }) => { if (ok && screen === 'pause') text(el.pauNote, tr('Position set. Raise both hands to fly on.', 'Đã căn lại. Giơ hai tay lên để bay tiếp.')); });

  // ---------- volume ----------
  el.lang.addEventListener('click', switchLang);
  const vols = [...root.querySelectorAll('[data-vol]')];
  const setVol = (v) => { for (const r of vols) { r.value = v; r.style.setProperty('--v', v); } emit('ui:volume', { v: +v }); };
  for (const r of vols) r.addEventListener('input', () => { setVol(r.value); store?.setItem('ckl:vol', r.value); });
  queueMicrotask(() => setVol(store?.getItem('ckl:vol') ?? 0.8));

  // ---------- buttons ----------
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) { sound('ui_ok'); form.elements.mode.value = b.dataset.mode; open('setup'); } else if (b.dataset.see) { sound('ui_ok'); open('garden'); fillShop(b.dataset.see); look(); }
    else if (b.dataset.go) { sound('ui_ok'); open(b.dataset.go); } else if (b.dataset.back !== undefined) { sound('ui_move'); const to = back; show(to); }
    else if (b.dataset.sp) { selected = b.dataset.sp; sound('ui_move'); fillAlbum(); root.querySelector(`[data-sp="${selected}"]`)?.focus(); }
    else if (b.dataset.act === 'skip') endLesson(false);
    else if (b.dataset.act) {
      const act = b.dataset.act, atScreen = control === 'camera' && e.detail > 0; // clicked by hand: the player is not on the playing spot
      if (act !== 'skill') sound('ui_ok'); if (act === 'quit') endLesson(false);
      if (act === 'recalibrate') countdown(pauCount, 5, tr('Go to your spot and stand still…', 'Về chỗ chơi và đứng yên…'), () => { text(el.pauNote, HOLD); emit('ui:recalibrate'); });
      else if (atScreen && act === 'resume') { countdown(bigCount, 4, tr('Go to your spot', 'Về chỗ của bạn'), () => emit('ui:resume')); resuming = true; dlg.close(); }
      else if (atScreen && act === 'again') countdown(bigCount, 4, tr('Go to your spot', 'Về chỗ của bạn'), () => emit('ui:again'));
      else { emit('ui:' + act); if (act === 'near') { nearOk = true; calibrate('hold'); } }
    }
  });
  root.addEventListener('keydown', (e) => {   // arrow keys walk through buttons on every page
    if (e.key === 'Escape' && ['map', 'album', 'setup', 'garden'].includes(screen)) { show(back); return; }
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
    if (lesson.time > 22 || lesson.up > 1.2) { lesson.ok = now; text(F.calt, tr('We will practice this later!', 'Mình tập tiếp nhé!')); sound('ui_ok'); return; }
    const k = Math.max(0, Math.min(1, LESSONS[lesson.i][3](input, lesson.mem, dt)));
    el.lessons.children[lesson.i].style.setProperty('--k', k.toFixed(2));
    if (k >= 1) { lesson.ok = now; F.calp.classList.add('ok'); text(F.calt, tr('Well done!', 'Giỏi lắm!')); el.lessons.children[lesson.i].className = 'ok'; sound('ring'); }
  }
  let drawn = 0;
  let nearSaid = -1e9;
  function camera(video, input, landmarks) {
    if (lesson) teach(input);
    else if (screen === 'calibrate' && !nearOk && (calStep === 'hold' || calStep === 'near') && input.close !== (calStep === 'near')) calibrate(input.close ? 'near' : 'hold');
    if (screen === 'pause' && input.close && !nearOk && !counting && el.pauNote.textContent === HOLD) text(el.pauNote, tr('A little further away: take one step back.', 'Giữ khoảng cách xa hơn: hãy lùi lại một bước.'));
    if (screen === 'ride' && !nearOk && input.close && performance.now() - nearSaid > 30000) { nearSaid = performance.now(); toast(tr('You are too close, your hands leave the picture. Take a step back.', 'Bạn đang ở gần quá, bàn tay ra ngoài khung hình. Lùi lại một bước nhé.')); }
    gestureNav(input);
    const now = performance.now(); if (now - drawn < 31 || screen === 'pause') return; drawn = now;
    const big = screen === 'calibrate'; if (cam.hidden && (big || screen === 'ride')) cam.hidden = false;
    if (cam.hidden) return;
    const w = big ? Math.min(1280, cam.clientWidth) : 320, h = big ? Math.round(w * cam.clientHeight / cam.clientWidth) : 240;
    if (cam.width !== w || cam.height !== h) { cam.width = w; cam.height = h; }
    drawCamera(g, w, h, video, input, landmarks, big);
  }

  // ---------- ride ----------
  let told = 0; // times this visit that a charged skill was announced in words
  const old = { x: -1 };
  function hud(s) {
    const k = Math.round(1000 * Math.min(1, Math.max(0, s.s / s.length)));
    if (k !== old.k) { old.k = k; el.line.style.setProperty('--k', k / 1000); }
    if (s.biomeName !== old.biome) text(F.biome, old.biome = s.biomeName);
    if (s.coins !== old.coins) { if (s.coins > old.coins) pulse(el.amber); F.amber.textContent = old.coins = s.coins; }
    if (s.lives !== old.lives) { old.lives = s.lives; const on = Number.isFinite(s.lives); el.lives.hidden = el.score.hidden = !on; if (on) { el.eggs.forEach((e, i) => { e.classList.toggle('lost', i >= s.lives); e.classList.toggle('half', s.lives - i === 0.5); }); pulse(el.lives); F.livest.textContent = tr(`${num.format(s.lives)} ${s.lives === 1 ? 'heart' : 'hearts'} left`, `Còn ${num.format(s.lives)} trái tim`); } }
    if (s.score !== old.score) { old.score = s.score; if (!el.score.hidden) F.score.textContent = num.format(s.score); }
    if (s.combo !== old.combo) { old.combo = s.combo; F.combo.textContent = s.combo > 1 ? '×' + s.combo : ''; if (s.combo > 1) pulse(F.combo); }
    if (s.skill !== old.skill) { old.skill = s.skill; el.skill.hidden = !s.skill; if (s.skill) { text(F.skill, s.skill.skill); el.skill.setAttribute('aria-label', tr('Skill: ', 'Kỹ năng ') + s.skill.skill); } }
    const q = s.busy ? 0 : Math.floor(s.charge * 100); if (q !== old.q) { el.ring.value = q; el.ring.style.setProperty('--value', q); if (q === 100 && old.q !== undefined) { pulse(el.skill); if (told < 3) { told++; toast(control === 'camera' ? tr('Hands together: ', 'Chụm hai tay: ') + s.skill?.skill : tr('Press E: ', 'Nhấn E: ') + s.skill?.skill); } } old.q = q; el.skill.classList.toggle('full', q === 100); }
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
    el.prompt.className = 'prompt ' + kind; el.prompt.innerHTML = `<div class="sign">${PICTO[rise ? 'rise' : kind]}${secs > 0.2 ? `<i class="ring" style="animation-duration:${secs.toFixed(2)}s"></i>` : ''}</div><b>${note ?? (rise ? tr('Rise up', 'Nhổm lên') : PROMPT[kind])}</b>${key}`; el.prompt.hidden = false;
  }
  // The player left the picture: the sign stays until somebody is there again, then three seconds are counted before `then`.
  function away(on, then) { stopCount(); el.away.hidden = !on; if (on) el.prompt.hidden = true; else countdown(bigCount, 3, tr('Here we go', 'Đi tiếp'), then); }
  let forkKey = '';
  function fork(left, right, lean = 0) {
    screens.ride.classList.toggle('forking', !!left);
    if (!left) { if (forkKey) { forkKey = ''; el.forks.hidden = true; } return; }
    const key = left + right;
    if (key !== forkKey) {
      forkKey = key;
      [left, right].forEach((id, i) => { const b = BIOMES[id], c = el.fk[i]; c.hidden = !b; if (!b) return; c.querySelector('.pic').innerHTML = biomePic(id); c.querySelector('b').textContent = b.name; c.querySelector('span').textContent = unlocked(save, id) ? tr('Visited before', 'Đã từng ghé') : tr('New region', 'Vùng đất mới'); });
      el.forks.lastElementChild.textContent = control === 'keyboard' ? tr('Press ← or → to choose a path', 'Nhấn ← hoặc → để chọn đường') : tr('Lean to choose a path', 'Nghiêng người để chọn đường'); el.forks.hidden = false; el.prompt.hidden = el.species.hidden = true; F.say.textContent = `${tr('Fork. Left', 'Ngã rẽ. Bên trái')}: ${BIOMES[left].name}. ${tr('Right', 'Bên phải')}: ${BIOMES[right]?.name ?? ''}`;
    }
    const k = Math.round(lean * 50) / 50; if (k === old.lean) return; old.lean = k;
    el.fk[0].style.setProperty('--k', Math.max(0, -k)); el.fk[1].style.setProperty('--k', Math.max(0, k));
    el.fk[0].classList.toggle('on', k < -0.15); el.fk[1].classList.toggle('on', k > 0.15);
  }
  function unlock(id) { if (BIOMES[id]) toast(`${tr('Region unlocked', 'Mở khóa bản đồ')}: ${BIOMES[id].name}`); }
  let toastTimer = 0;
  let held = '';
  const takeOver = () => { text(el.pauNote, held + tr(' You can fly on with the keyboard: arrows to steer, Space to jump, Shift to duck.', ' Bạn có thể bay tiếp bằng bàn phím: mũi tên để bay, phím cách để nhảy, Shift để cúi.')); el.pauNote.hidden = false; held = ''; dlg.querySelector('[data-act=recalibrate]').hidden = true; };
  on('pose:off', ({ text: why }) => { setControl('keyboard'); held = why ?? held; cam.hidden = true; el.away.hidden = true; stopCount(); endLesson(false); if (screen === 'pause') takeOver(); }); // the camera cannot be used: say why together with the next message
  function toast(t) { if (held) { t = held + ' ' + t; held = ''; } el.toast.textContent = t; el.toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('on'), 1400 + t.length * 45); }

  // ---------- results ----------
  function fillResults(d) {
    const route = d.route ?? [], time = Math.round(d.time ?? 0), kinds = d.species ?? [], last = route.at(-1);
    const endless = d.mode === 'endless', stops = route.slice(-5).map((id) => `<li><div class="pic">${biomePic(id)}</div><b>${BIOMES[id].name}</b></li>`).join('') + (d.finished ? `<li class="end"><div class="pic">${biomePic('nest')}</div><b>${NEST}</b></li>` : '');
    screens.results.innerHTML = `<div class="page-in">
      <header><div><h2>${d.finished ? tr('You reached the ', 'Đã về tới ') + NEST : endless ? tr('End the ride', 'Kết thúc chuyến đi') : tr('The ride ends here', 'Chuyến đi dừng ở đây')}</h2><p>${d.finished ? tr(`${count(route.length, 'region')} crossed, ${kinds.length} species met.`, `Lộ trình ${route.length} vùng đất, ${kinds.length} loài đã gặp.`) : endless ? `${tr('You rode through', 'Đã đi qua')} ${count(route.length, 'region', 'vùng đất')}${route.length > 5 ? tr(', here are the last five', ', đây là năm vùng gần nhất') : ''}.` : last ? tr('You made it through: ', 'Bạn đã đi qua ') + BIOMES[last].name + '.' : tr('Set off again, there is a long way to go.', 'Khởi hành lại nhé, đường còn dài.')}</p></div>
      ${d.mode === 'explore' ? `<ul class="stars" role="list" aria-label="${tr('Stars earned', 'Sao đạt được')}">${(d.goals ?? []).map(([t, ok]) => `<li class="${ok ? 'on' : ''}">${ICON.star}<span>${t}</span><span class="vh">${ok ? tr(', reached', ', đạt') : tr(', not reached', ', chưa đạt')}</span></li>`).join('')}</ul>` : ''}</header>
      ${stops ? `<ol class="stops">${stops}</ol>` : ''}
      <dl class="nums"><div><dt>${tr('Coins collected', 'Xu cổ nhặt được')}</dt><dd>${ICON.coin}${num.format(d.coins ?? 0)}</dd></div><div><dt>${tr('Total coins', 'Tổng số xu')}</dt><dd>${ICON.coin}${num.format(save.coins ?? 0)}</dd></div><div><dt>${tr('Distance', 'Quãng đường')}</dt><dd>${km.format((d.distance ?? 0) / 1000)} km</dd></div><div><dt>${tr('Time', 'Thời gian')}</dt><dd>${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}</dd></div>
      ${d.mode === 'explore' ? `<div><dt>${d.record ? tr('New record', 'Kỷ lục mới') : tr('Score', 'Điểm')}</dt><dd class="${d.record ? 'rec' : ''}">${num.format(d.score ?? 0)}</dd></div>` : ''}</dl>
      ${kinds.length ? `<div class="met"><h3>${tr('Animals met', 'Đã gặp')}</h3><ul>${kinds.map((k) => `<li>${speciesPic(k) ? `<img src="${speciesPic(k)}" alt="" decoding="async">` : ''}<div><b>${SPECIES[k].name}</b><br><i lang="la">${SPECIES[k].sub}</i>${save.species[k] === 1 ? `<em>${tr('New', 'Mới')}</em>` : ''}</div></li>`).join('')}</ul></div>` : ''}
      <footer><button type="button" class="go" data-act="again">${tr('Ride again', 'Đi chuyến nữa')}</button><button type="button" class="txt" data-go="map">${tr('Map', 'Bản đồ')}</button><button type="button" class="txt" data-go="album">${tr('Collection', 'Bộ sưu tập')}</button><button type="button" class="txt" data-act="quit">${tr('Back to camp', 'Về trại')}</button></footer></div>`;
    contours(screens.results, 5);
  }

  // ---------- map ----------
  const POS = { jungle_river: [8, 50], banyan: [25, 28], karst_lagoon: [25, 72], red_canyon: [42, 15], savanna: [42, 50], deep_sea: [42, 85], cloud_valley: [59, 15], cliff_caves: [59, 50], polar_night: [59, 85], volcano: [76, 28], meteor_day: [76, 72], nest: [93, 50] };
  const POS_TALL = { jungle_river: [50, 7], banyan: [27, 23], karst_lagoon: [73, 23], red_canyon: [18, 40], savanna: [50, 40], deep_sea: [82, 40], cloud_valley: [18, 58], cliff_caves: [50, 58], polar_night: [82, 58], volcano: [27, 75], meteor_day: [73, 75], nest: [50, 92] };
  function fillMap() {
    const done = Object.keys(save.routes ?? {}), flown = new Set(done.flatMap((r) => { const p = [...r.split('>'), 'nest']; return p.slice(1).map((b, i) => p[i] + '>' + b); }));
    const tall = innerHeight > innerWidth, P = tall ? POS_TALL : POS;
    const path = ([a, b]) => { const [x, y] = P[a], [u, v] = P[b]; return tall ? `M${x} ${y}C${x} ${(y + v) / 2} ${u} ${(y + v) / 2} ${u} ${v}` : `M${x} ${y}C${(x + u) / 2} ${y} ${(x + u) / 2} ${v} ${u} ${v}`; };
    const node = (id) => { const seen = id === 'nest' ? done.length : save.biomes[id], open = id === 'nest' ? seen > 0 : unlocked(save, id), name = id === 'nest' ? (open ? NEST : '') : open ? BIOMES[id].name : ''; return `<li class="${seen ? 'seen' : ''}" style="left:${P[id][0]}%;top:${P[id][1]}%"><div class="pic">${seen || (open && id !== 'nest') ? biomePic(id) : '<span aria-hidden="true">?</span>'}</div>${name && `<b>${name}</b>`}<span>${seen ? count(seen, 'visit', 'lần ghé') : open ? tr('Not explored yet', 'Chưa khám phá') : tr('Locked', 'Chưa mở khóa')}</span></li>`; };
    screens.map.innerHTML = `<div class="page-in"><header><div><h2>${tr('Journey map', 'Bản đồ hành trình')}</h2><p>${done.length ? tr(`You reached the nest by ${count(done.length, 'route')}.`, `Đã về tổ theo ${done.length} lộ trình khác nhau.`) : tr('No route has reached the nest yet.', 'Chưa có lộ trình nào về tới tổ.')} ${tr('Each fork opens the way to two random regions.', 'Mỗi ngã rẽ mở ra hai vùng đất bất kỳ.')}</p></div><button type="button" class="txt" data-back data-first>${tr('Back', 'Quay lại')}</button></header>
      <div class="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[...flown].map((e) => `<path d="${path(e.split('>'))}"/>`).join('')}</svg><ul role="list">${[...LANDS, 'nest'].map(node).join('')}</ul></div></div>`;
    contours(screens.map, 11);
  }
  addEventListener('resize', () => { if (screen === 'map') fillMap(); else if (screen === 'album' || screen === 'results' || screen === 'loading') contours(screens[screen], 5); });

  // ---------- album ----------
  function fillAlbum() {
    const seen = KINDS.filter((k) => save.species[k]); selected ??= seen[0] ?? KINDS[0];
    const s = SPECIES[selected], known = !!save.species[selected], img = (k) => (speciesPic(k) ? `<img src="${speciesPic(k)}" alt="" decoding="async">` : ICON.foot);
    screens.album.innerHTML = `<div class="page-in"><header><div><h2>${tr('Collection', 'Bộ sưu tập')}</h2><p>${tr(`You have met ${seen.length} of ${KINDS.length} species.`, `Đã gặp ${seen.length} trong ${KINDS.length} loài.`)}</p></div><button type="button" class="txt" data-back data-first>${tr('Back', 'Quay lại')}</button></header>
      <div class="book"><article class="${known ? '' : 'hid'}" aria-live="polite"><div class="big-pic">${img(selected)}</div>${known ? `<h3>${s.name}</h3><p class="la" lang="la">${s.sub}</p><p class="fact">${s.fact}</p><dl><div><dt>${tr('Size', 'Kích thước')}</dt><dd>${s.size}</dd></div><div><dt>${tr('Period', 'Thời kỳ')}</dt><dd>${s.period}</dd></div></dl>` : `<h3>${tr('Not met yet', 'Chưa gặp')}</h3><p class="fact">${tr('Look for this animal on new routes.', 'Hãy tìm loài này trên những lộ trình mới.')}</p>`}</article>
      <ul class="plates" role="list">${KINDS.map((k) => `<li><button type="button" data-sp="${k}" class="${save.species[k] ? '' : 'hid'}" aria-pressed="${k === selected}">${img(k)}<span>${save.species[k] ? SPECIES[k].sub : tr('Not met yet', 'Chưa gặp')}</span></button></li>`).join('')}</ul></div></div>`;
    contours(screens.album, 23);
  }

  return { show, hud, species, prompt, away, fork, camera, toast, tutorial, unlock, get screen() { return screen; } };
}
