// /admin: draws what api/admin.js adds up (server/stats.js says what each number means).
import { BIOMES } from '../biomes.js';
// The tables of mounts and coats; the page also works in a version of the game that has none.
const table = (files, key) => Object.values(files)[0]?.[key] ?? {}, MOUNTS = table(import.meta.glob('../mounts.js', { eager: true }), 'MOUNTS'), SKINS = table(import.meta.glob('../skins.js', { eager: true }), 'SKINS');

const $ = (id) => document.getElementById(id), DAY = 864e5, TZ = 'Asia/Ho_Chi_Minh';
// Children are nodes or text, never HTML: ids come from the outside.
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k === 'style') e.style.cssText = v; else if (v != null) e.setAttribute(k, v); e.append(...kids.flat().filter((k) => k != null)); return e; };
const nf = new Intl.NumberFormat('vi-VN'), nf1 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }), pf = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 0 });
const count = (n) => (n == null ? '–' : nf.format(n)), pct = (n) => (n == null ? '–' : pf.format(n));
const span = (s) => (s == null ? '–' : s < 60 ? `${Math.round(s)} giây` : s < 3600 ? `${nf1.format(s / 60)} phút` : `${nf1.format(s / 3600)} giờ`);
const two = (o) => new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, ...o }), DATE = two({ day: 'numeric', month: 'numeric' }), TIME = two({ hour: '2-digit', minute: '2-digit' }), when = (ms) => `${DATE.format(ms).replace('-', '/')} ${TIME.format(ms)}`, dm = (d) => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const land = (id) => BIOMES[id]?.name ?? id, mount = (id) => MOUNTS[id]?.name ?? (id === 'pteranodon' ? 'Dực Long Không Răng' : id), skin = (id) => { const [m, s] = id.split('/'); return `${SKINS[s]?.name ?? s} cho ${mount(m)}`; };
const NAMES = {
  control: { camera: 'Camera', keyboard: 'Bàn phím', fallback: 'Chọn camera, phải dùng phím' }, modes: { explore: 'Phiêu lưu', endless: 'Bất tận', challenge: 'Thử thách' },
  ends: { nest: 'Về tới tổ', quit: 'Tự dừng', left: 'Đóng trang giữa chừng', over: 'Hết mạng', playing: 'Đang chơi' }, funnel: { open: 'Mở trang', ready: 'Tải xong trò chơi', start: 'Bắt đầu chơi', again: 'Chơi từ hai lượt' }, book: { mounts: 'Thú cưỡi', skins: 'Bộ da', biomes: 'Vùng đất' },
};

// ---- tooltip: the same text for mouse and keyboard ----
const tip = $('tip');
function tipOn(el, title, rows) {
  el.tabIndex = 0; el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${title}: ${rows.map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const show = (x, y) => { tip.replaceChildren(h('p', {}, title), ...rows.map(([k, v]) => h('p', {}, h('b', {}, v), ' ', k))); tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - r.width - 8)) + 'px'; tip.style.top = (y + r.height + 22 > innerHeight ? y - r.height - 12 : y + 14) + 'px'; }, hide = () => { tip.hidden = true; };
  el.addEventListener('pointermove', (e) => show(e.clientX, e.clientY)); el.addEventListener('pointerleave', hide); el.addEventListener('focus', () => { if (el.matches(':focus-visible')) { const r = el.getBoundingClientRect(); show(r.left + r.width / 2, r.top + 10); } }); el.addEventListener('blur', hide);
  return el;
}

// ---- pieces ----
const grid = (heads, rows, label) => h('div', { class: 'scroll', tabindex: 0, role: 'region', 'aria-label': label }, h('table', {}, h('thead', {}, h('tr', {}, heads.map(([t, n]) => h('th', { scope: 'col', class: n ? 'n' : null }, t)))), h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', { class: heads[i][1] ? 'n' : null, scope: i ? null : 'row' }, c)))))));
const card = (title, note, size, ...body) => h('section', { class: 'card ' + size }, h('div', {}, h('h2', {}, title), note ? h('p', {}, note) : null), body);
const none = (text = 'Chưa có lượt chơi nào trong khoảng này.') => h('p', { class: 'empty' }, text);
const asTable = (title, heads, rows) => h('details', {}, h('summary', {}, 'Xem bảng số'), grid(heads, rows, title));
// rows: [name, value, label at the bar, tooltip rows]
function bars(title, note, size, rows, heads, cells, empty) {
  if (!rows.some((r) => r[1] > 0)) return card(title, note, size, none(empty));
  const top = Math.max(...rows.map((r) => r[1]));
  return card(title, note, size, h('div', { class: 'bars' }, rows.map(([name, v, label, more]) => tipOn(h('div', {}, h('span', {}, name), h('span', { class: 't' }, v ? h('i', { style: `inline-size: calc((100% - 5.2rem) * ${v / top})` }) : null, h('span', {}, label))), name, more))), cells && asTable(title, heads, cells));
}
const nice = (max) => { const p = 10 ** Math.floor(Math.log10(max)), s = [1, 2, 2.5, 5, 10].find((k) => k * p >= max) * p; return s; };
// Columns over time. list: [short name, full name, value]; unit: writes a value in the tooltip and on the axis.
function columns(title, note, size, list, unit, head, axis = unit, one = 1) { // one: what the axis counts in, so that its steps are round
  const max = Math.max(...list.map((c) => c[2])); if (!max) return card(title, note, size, none());
  const top = nice(max / one) * one, every = Math.ceil(list.length / 8), at = [0, top / 2, top];
  return card(title, note, size, h('div', { class: 'cols' }, h('div', { class: 'y', 'aria-hidden': 'true' }, at.map((v) => h('span', { style: `inset-block-end: ${(v / top) * 100}%` }, axis(v)))),
    h('div', { class: 'plot' }, at.slice(1).map((v) => h('hr', { style: `inset-block-end: ${(v / top) * 100}%` })), list.map(([, full, v]) => tipOn(h('div', { class: 'c' }, v ? h('i', { style: `block-size: max(2px, ${(v / top) * 100}%)` }) : null), full, [[head, unit(v)]]))),
    h('div', { class: 'x', 'aria-hidden': 'true' }, list.map(([short], i) => h('span', {}, i % every ? '' : short)))), asTable(title, [['Lúc'], [head, 1]], list.map(([, full, v]) => [full, unit(v)])));
}
// A share changes by points, everything else in per cent of what it was.
function kpi(name, value, now, before, note, points) {
  const d = now == null || before == null || (!points && !before) ? null : points ? now - before : (now - before) / before, r = d == null ? 0 : Math.round(d * 100), by = points ? ' điểm' : '%';
  return h('div', {}, h('dt', {}, name), h('dd', { class: 'v' }, value), h('dd', { class: 'd' }, d == null ? note : [h('b', { class: r > 0 ? 'up' : r < 0 ? 'down' : null }, r > 0 ? `▲ ${r}${by}` : r < 0 ? `▼ ${-r}${by}` : 'Không đổi'), note ? ` · ${note}` : '']));
}

function draw(d) {
  const { head: a, prev: b, period: p } = d, B = b ?? {}, total = a.secs || 1, hours = (s) => nf1.format(s / 3600), long = Math.max(...d.series.list.map((x) => x.secs)) >= 5400;
  $('live').textContent = d.live ? `${count(d.live)} người đang chơi` : ''; const names = (k) => { const s = d.series.step; return s === 'hour' ? [`${k}h`, `${k} giờ đến ${k + 1} giờ`] : s === 'month' ? [`${+k.slice(5)}/${k.slice(2, 4)}`, `Tháng ${+k.slice(5)}/${k.slice(0, 4)}`] : s === 'week' ? [dm(k), `Tuần từ ${dm(k)}`] : [dm(k), new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(k))]; };
  const step = { hour: 'giờ', day: 'ngày', week: 'tuần', month: 'tháng' }[d.series.step], tt = (x) => [['thời gian chơi', span(x.secs)], ['lượt có ghé', count(x.rides)]], secs = long ? [(s) => span(s), (s) => (s ? hours(s) + ' giờ' : '0')] : [(s) => span(s), (s) => (s ? nf1.format(s / 60) + ' phút' : '0')];
  const kinds = (title, note, key, size) => bars(title, note, size, d[key].map((x) => [NAMES[key][x.id], x.rides, pct(x.rides / a.rides), [['lượt chơi', count(x.rides)], ['mỗi lượt', span(x.perRide)], ['về tới tổ', pct(x.nest)]]]), [['Kiểu'], ['Lượt', 1], ['Tổng thời gian', 1], ['Mỗi lượt', 1], ['Về tới tổ', 1]], d[key].map((x) => [NAMES[key][x.id], count(x.rides), span(x.secs), span(x.perRide), pct(x.nest)]));
  const title = (e) => e.closest('.card').querySelector('h2').textContent, open = [...$('board').querySelectorAll('details[open]')].map(title); // the minute's refresh leaves opened tables open
  $('board').replaceChildren(
    h('dl', { class: 'kpis', 'aria-label': 'Tổng quan' },
      kpi('Lượt chơi', count(a.rides), a.rides, B.rides), kpi('Người chơi', count(a.players), a.players, B.players, `${count(a.fresh)} người mới`), kpi('Tổng thời gian chơi', span(a.secs), a.secs, B.secs),
      kpi('Trung bình mỗi lượt', span(a.perRide), a.perRide, B.perRide), kpi('Trung bình mỗi người', span(a.perPlayer), a.perPlayer, B.perPlayer, a.ridesPer == null ? null : `${nf1.format(a.ridesPer)} lượt`), kpi('Về tới tổ', pct(a.nest), a.nest, B.nest, 'không tính Bất tận', true)),
    columns(`Lượt chơi theo ${step}`, null, '', d.series.list.map((x) => [...names(x.k), x.rides]), count, 'lượt chơi', (v) => (Number.isInteger(v) ? count(v) : '')),
    columns(`Thời gian chơi theo ${step}`, null, '', d.series.list.map((x) => [...names(x.k), x.secs]), secs[0], 'thời gian chơi', secs[1], long ? 3600 : 60),
    bars('Vùng đất: tỉ lệ thời gian chơi', 'Phần của mỗi vùng trong tổng thời gian chơi', '', d.biomes.map((x) => [land(x.id), x.secs, pct(x.secs / total), tt(x)]), [['Vùng đất'], ['Tỉ lệ', 1], ['Thời gian', 1], ['Lượt ghé', 1], ['Người chơi', 1]], d.biomes.map((x) => [land(x.id), pct(x.secs / total), span(x.secs), count(x.rides), count(x.players)])),
    bars('Thú cưỡi: tỉ lệ thời gian được cưỡi', 'Con được chọn nhiều nhất ở trên cùng', '', d.mounts.map((x) => [mount(x.id), x.secs, pct(x.secs / total), [['thời gian cưỡi', span(x.secs)], ['lượt chơi', count(x.rides)], ['người cưỡi', count(x.players)], ['lần mở khóa', count(x.unlocks)]]]), [['Thú cưỡi'], ['Tỉ lệ', 1], ['Thời gian', 1], ['Lượt', 1], ['Người cưỡi', 1], ['Mở khóa', 1], ['Mở sau (lượt)', 1]], d.mounts.map((x) => [mount(x.id), pct(x.secs / total), span(x.secs), count(x.rides), count(x.players), count(x.unlocks), x.after == null ? '–' : nf1.format(x.after)])),
    kinds('Camera hay bàn phím', 'Phần của mỗi cách điều khiển trong số lượt chơi', 'control', 'third'), kinds('Kiểu chơi', 'Phần của mỗi kiểu trong số lượt chơi', 'modes', 'third'),
    bars('Lượt chơi kết thúc thế nào', 'Phần của mỗi cách trong số lượt chơi', 'third', d.ends.map((x) => [NAMES.ends[x.id], x.rides, pct(x.rides / a.rides), [['lượt chơi', count(x.rides)]]]), [['Kết thúc'], ['Lượt', 1]], d.ends.map((x) => [NAMES.ends[x.id], count(x.rides)])),
    bars('Từ mở trang tới chơi lại', 'Số người qua được từng bước', 'third', d.funnel.map((x) => [NAMES.funnel[x.id], x.players, count(x.players), [['người', count(x.players)], ['so với lúc mở trang', pct(x.players / (d.funnel[0].players || 1))]]]), [['Bước'], ['Người', 1], ['Tỉ lệ', 1]], d.funnel.map((x) => [NAMES.funnel[x.id], count(x.players), pct(x.players / (d.funnel[0].players || 1))]), 'Chưa có ai mở trang trong khoảng này.'),
    bars('Vùng hay bị bỏ dở', 'Số lượt dừng, đóng trang hoặc hết mạng ở mỗi vùng', 'third', d.biomes.filter((x) => x.quits).sort((x, y) => y.quits - x.quits).map((x) => [land(x.id), x.quits, count(x.quits), [['lượt bỏ dở', count(x.quits)], ['trong số lượt ghé', pct(x.quits / x.rides)]]]), [['Vùng đất'], ['Bỏ dở', 1], ['Trên lượt ghé', 1]], d.biomes.map((x) => [land(x.id), count(x.quits), pct(x.quits / x.rides)]), 'Chưa có lượt nào bị bỏ dở.'),
    columns('Giờ chơi trong ngày', 'Giờ bắt đầu, theo giờ Việt Nam', 'third', d.hours.map((x) => [`${x.k}h`, `${x.k} giờ đến ${x.k + 1} giờ`, x.rides]), count, 'lượt chơi', (v) => (Number.isInteger(v) ? count(v) : '')),
    h('dl', { class: 'kpis', 'aria-label': 'Máy của người chơi' }, kpi('Thời gian tải trò chơi', span(d.tech.load == null ? null : d.tech.load / 1000), null, null, 'một nửa số người chờ ít hơn'), kpi('Độ mượt', d.tech.fps == null ? '–' : `${count(d.tech.fps)} hình/giây`, null, null, 'mức giữa của các lượt'), kpi('Lượt bị giật', pct(d.tech.slow), null, null, 'dưới 30 hình/giây'), kpi('Dùng máy cảm ứng', pct(d.tech.touch), null, null, 'điện thoại, máy tính bảng')),
    card('Lịch sử mở khóa', 'Mới nhất ở trên, tối đa 100 lần', 'all', d.unlocks.length ? grid([['Lúc'], ['Loại'], ['Mở khóa'], ['Người chơi'], ['Sau số lượt', 1]], d.unlocks.map((u) => [when(u.at), NAMES.book[u.book], { mounts: mount, skins: skin, biomes: land }[u.book](u.id), u.p.slice(0, 6), count(u.runs)]), 'Lịch sử mở khóa') : none('Chưa có ai mở khóa gì trong khoảng này.')),
    card('Lượt chơi gần đây', 'Tối đa 50 lượt. Người chơi chỉ hiện bằng mã ngẫu nhiên.', 'all', d.recent.length ? grid([['Bắt đầu'], ['Người chơi'], ['Kiểu'], ['Điều khiển'], ['Thú cưỡi'], ['Thời gian', 1], ['Vùng', 1], ['Điểm', 1], ['Kết thúc'], ['Vùng cuối']], d.recent.map((r) => [when(r.at), r.p.slice(0, 6), NAMES.modes[r.mode], r.control === 'camera' ? 'Camera' : 'Bàn phím', r.mounts.map(mount).join(', '), span(r.secs), count(r.lands), count(r.score), NAMES.ends[r.end], land(r.last)]), 'Lượt chơi gần đây') : none()),
  );
  for (const e of $('board').querySelectorAll('details')) e.open = open.includes(title(e));
}

// ---- which period ----
const form = $('when'), dayStr = (ms) => new Date(ms).toISOString().slice(0, 10), today = () => dayStr(Date.now() + 7 * 36e5); let date = today(), latest = 0, timer = 0;
const kind = () => form.elements.kind.value;
function label(p) {
  const t = today(), y = p.to.slice(0, 4);
  $('label').textContent = p.kind === 'day' ? (p.from === t ? `Hôm nay, ${dm(t)}` : p.from === dayStr(Date.parse(t) - DAY) ? `Hôm qua, ${dm(p.from)}` : `${dm(p.from)}/${y}`) : p.kind === 'month' ? `Tháng ${+p.from.slice(5, 7)}/${y}` : p.kind === 'week' ? `${dm(p.from)} đến ${dm(p.to)}` : `Từ ${dm(p.from)}/${p.from.slice(0, 4)}`;
}
function move(n) {
  const d = new Date(date); if (kind() === 'month') { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); } else d.setUTCDate(d.getUTCDate() + n * (kind() === 'week' ? 7 : 1));
  date = dayStr(d) > today() ? today() : dayStr(d); load();
}
async function load() {
  const mine = ++latest; clearTimeout(timer); $('board').classList.add('busy'); $('state').textContent = 'Đang tải…';
  try {
    const r = await fetch(`/api/admin?kind=${kind()}&date=${date}`, { cache: 'no-store' }), d = await r.json(); if (mine !== latest) return;
    if (r.status === 401) return gate(); if (r.status === 503) return gate(d);
    if (!r.ok) throw new Error(d.error);
    $('login').hidden = true; $('app').hidden = false; label(d.period); draw(d); $('state').textContent = d.period.prev ? { day: 'So với hôm trước', week: 'So với tuần trước', month: 'So với tháng trước' }[d.period.kind] + (d.period.live ? ', tính tới cùng thời điểm' : '') : '';
    $('prev').disabled = d.period.kind === 'all' || !d.first || d.period.from <= d.first; $('next').disabled = d.period.kind === 'all' || d.period.live; $('board').classList.remove('busy');
    if (d.period.live) timer = setTimeout(() => (document.hidden ? document.addEventListener('visibilitychange', load, { once: true }) : load()), 60e3);
  } catch (e) { if (mine !== latest) return; console.error(e); $('app').hidden = false; $('state').textContent = 'Không tải được số liệu. Kiểm tra mạng rồi chọn lại khoảng thời gian.'; }
}

// ---- password ----
const login = $('login').querySelector('form'), note = $('login-note');
function gate(missing) {
  $('app').hidden = true; $('login').hidden = false; for (const e of login.elements) e.disabled = !!missing;
  note.textContent = missing ? `Trang chưa dùng được. Trên Vercel còn thiếu: ${[!missing.password && 'biến ADMIN_KEY (từ 12 ký tự)', !missing.database && 'database Upstash Redis'].filter(Boolean).join(' và ')}. Thêm xong thì deploy lại.` : ''; if (!missing) login.elements.password.focus();
}
login.addEventListener('submit', async (e) => {
  e.preventDefault(); const b = login.querySelector('button'); b.disabled = true; note.textContent = '';
  try { const r = await fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: login.elements.password.value }) }); if (r.ok) { login.elements.password.value = ''; await load(); } else { note.textContent = 'Mật khẩu không đúng.'; login.elements.password.select(); } } catch { note.textContent = 'Không kết nối được. Kiểm tra mạng rồi thử lại.'; } finally { b.disabled = false; }
});
$('reveal').addEventListener('change', (e) => { login.elements.password.type = e.target.checked ? 'text' : 'password'; });
$('out').addEventListener('click', async () => { await fetch('/api/admin', { method: 'DELETE' }).catch(() => {}); clearTimeout(timer); gate(); });
form.addEventListener('submit', (e) => e.preventDefault()); form.addEventListener('change', () => { date = today(); load(); }); $('prev').addEventListener('click', () => move(-1)); $('next').addEventListener('click', () => move(1));
load();
