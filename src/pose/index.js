// Camera + pose detection + gestures. Frames go only to a local worker and are closed right after use.
import { createRecognizer, createPicker, neutralise } from './gestures.js';
import { emit, on } from '../bus.js';
import { tr } from '../lang.js';

// onStatus(code, detail) codes. Text for the UI; everything after 'error' in this list is a camera problem.
export const STATUS_TEXT = {
  loading: tr('Loading the pose tracker…', 'Đang tải bộ nhận diện tư thế…'),
  camera: tr('Please allow the camera in your browser.', 'Hãy cho phép dùng camera trong trình duyệt.'),
  ready: tr('The camera is ready.', 'Camera đã sẵn sàng.'),
  found: tr('There you are!', 'Đã thấy bạn!'),
  lost: tr('We cannot see you. Stand in the middle of the picture.', 'Không thấy bạn. Hãy đứng vào giữa khung hình.'),
  fallback: tr('Pose tracking runs in backup mode and may be slower.', 'Máy đang nhận diện ở chế độ dự phòng, có thể chậm hơn.'),
  error: tr('Pose tracking did not start. You can still play with the keyboard.', 'Không khởi động được bộ nhận diện tư thế. Bạn vẫn chơi được bằng bàn phím.'),
  denied: tr('The camera is blocked. Allow it with the icon next to the address bar, then try again.', 'Camera đang bị chặn. Hãy cho phép camera ở biểu tượng cạnh thanh địa chỉ rồi thử lại.'),
  'no-device': tr('No camera found. Plug one in or play with the keyboard.', 'Không tìm thấy camera. Hãy cắm camera hoặc chơi bằng bàn phím.'),
  busy: tr('Another app is using the camera. Close it, then try again.', 'Camera đang được ứng dụng khác dùng. Hãy đóng ứng dụng đó rồi thử lại.'),
  insecure: tr('Browsers only open the camera on https pages or localhost.', 'Trình duyệt chỉ mở camera trên trang https hoặc localhost.'),
  unsupported: tr('This browser does not support the camera. Use a recent Chrome, Edge, Safari or Firefox.', 'Trình duyệt này không hỗ trợ camera. Hãy dùng Chrome, Edge, Safari hoặc Firefox bản mới.'),
  ended: tr('The camera was disconnected. Plug it back in, then try again.', 'Camera đã ngắt kết nối. Hãy cắm lại rồi thử lại.'),
};

const CODES_BAD = new Set(['error', 'denied', 'no-device', 'busy', 'insecure', 'unsupported']);
const CAMERA_ERRORS = {
  NotAllowedError: 'denied', SecurityError: 'denied', NotFoundError: 'no-device',
  NotReadableError: 'busy', AbortError: 'busy', TypeError: 'unsupported',
};

function workerEngine(init) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    let pending = null, dead = false;
    const fail = (e) => {
      if (dead) return;
      dead = true; clearTimeout(timer); w.terminate(); reject(e); pending?.reject(e); pending = null;
    };
    const timer = setTimeout(() => fail(new Error('worker init timeout')), 60000);
    w.onerror = (e) => { e.preventDefault(); fail(new Error(e.message || 'worker failed to load')); };
    w.onmessage = ({ data }) => {
      if (data.error) return fail(new Error(data.error));
      if (!data.ready) { pending?.resolve(data); pending = null; return; }
      clearTimeout(timer);
      resolve({
        kind: 'worker', delegate: data.delegate,
        detect(frame, ts) {
          if (dead) { frame.close(); return Promise.reject(new Error('worker is gone')); }
          return new Promise((res, rej) => {
            const hang = setTimeout(() => fail(new Error('worker stopped answering')), 6000);
            pending = { resolve: (d) => { clearTimeout(hang); res(d); }, reject: (e) => { clearTimeout(hang); rej(e); } };
            w.postMessage({ frame, ts }, [frame]);
          });
        },
        close: () => fail(new Error('closed')),
      });
    };
    w.postMessage({ init });
  });
}

// CPU, because the game keeps the GPU full: measured during a ride 30-70 ms per picture against 400-860 ms
// with the GPU delegate, whose results wait behind the queued frames of the game (M4, other work running).
const DELEGATE = 'CPU';

// The menu asks for the model early (about 20 MB and GPU programs), long before the camera is switched on.
let warm = null;
const engineInit = (delegate, numPoses) => ({ base: new URL(import.meta.env.BASE_URL + 'pose/', location.href).href, delegate, numPoses });
on('ui:warm', () => { if (!warm) { warm = workerEngine(engineInit(DELEGATE, 2)); warm.catch(() => {}); } });

async function mainEngine(init) {
  const { createDetector } = await import('./detector.js');
  const d = await createDetector(init);
  return {
    kind: 'main', get delegate() { return d.delegate; },
    async detect(frame, ts) {
      const t = performance.now();
      try { const poses = await d.detect(frame, ts); return { poses, ms: performance.now() - t, delegate: d.delegate }; } finally { frame.close(); }
    },
    close: () => d.close(),
  };
}

// numPoses: 1 saves about 8 ms per frame on weak machines, but then the largest person is not guaranteed to play.
// force: 'main' and delegate: 'CPU' are for the dev page.
export async function createPose({ video, onStatus = () => {}, mirrored = false, numPoses = 2, force, delegate = new URLSearchParams(location.search).get('pose') ?? DELEGATE }) {
  const status = onStatus; let lastProblem = '';
  onStatus = (code, detail) => { if (CODES_BAD.has(code)) lastProblem = code; status(code, detail); };
  const rec = createRecognizer({ mirrored });
  const pick = createPicker();
  const input = rec.input;
  const init = engineInit(delegate, numPoses);
  const stats = { engine: '', delegate: '', ms: 0, latency: 0, fps: 0, dropped: 0, frames: 0 };
  let stream = null, session = 0, busy = false, lastResult = 0, lastSent = 0, people = 0, seen = false, choosing = false;

  onStatus('loading');
  const toMain = (e) => {
    console.info('pose: worker unavailable, running on the main thread:', e.message);
    onStatus('fallback', e.message);
    return mainEngine(init);
  };
  const track = (p) => p.then((e) => { stats.engine = e.kind; stats.delegate = e.delegate; return e; });
  const early = delegate === DELEGATE && numPoses === 2 && force !== 'main' ? warm : null; warm = null;
  const boot = (first) => { const e = track(force === 'main' ? mainEngine(init) : (first ?? workerEngine(init)).catch(toMain)); e.catch(() => {}); return e; }; // start() reports a failure
  let broken = false, engine = boot(early);
  on('ui:near', () => rec.acceptNear());

  function apply(poses, t) {
    const aspect = (video.videoWidth || 4) / (video.videoHeight || 3);
    const i = poses ? pick(poses, t, aspect, choosing) : -1;
    people = poses ? poses.length / 132 : 0;
    rec.update(i < 0 ? null : poses, t, aspect, Math.max(i, 0) * 132);
    if (input.present !== seen) { seen = input.present; onStatus(seen ? 'found' : 'lost'); }
  }

  async function grab(eng, id, shownAt) {
    const now = performance.now();
    if (busy || (eng.kind === 'main' && now - lastSent < 60)) { stats.dropped++; return; } // always the newest frame, never a queue
    busy = true; lastSent = now;
    try {
      const frame = typeof VideoFrame === 'function' ? new VideoFrame(video, { timestamp: Math.round(now * 1000) }) : await createImageBitmap(video);
      const r = await eng.detect(frame, now);
      if (id !== session) return;
      const end = performance.now();
      stats.ms += (r.ms - stats.ms) * (stats.frames ? 0.1 : 1);
      stats.latency += (end - shownAt - stats.latency) * (stats.frames ? 0.1 : 1);
      if (stats.frames) stats.fps += (1000 / Math.max(1, end - lastResult) - stats.fps) * 0.1;
      stats.frames++; stats.delegate = r.delegate;
      lastResult = end;
      apply(r.poses, shownAt);
    } catch (e) {
      if (id !== session) return;
      if (eng.kind === 'worker') engine = track(toMain(e)); else throw e;
    } finally { busy = false; }
  }

  function loop(id) {
    let eng = null;
    const wait = (p) => p.then((e) => { eng = e; }, (e) => { broken = true; if (id === session) { onStatus('error', e.message); pose.stop(); } });
    let current = engine;
    wait(current);
    const next = (now, meta) => {
      if (id !== session) return;
      schedule();
      if (engine !== current) { current = engine; eng = null; wait(current); }
      if (eng && video.readyState >= 2) grab(eng, id, meta?.captureTime ?? now).catch((e) => { if (id === session) { onStatus('error', e.message); pose.stop(); } });
    };
    const schedule = () => video.requestVideoFrameCallback ? video.requestVideoFrameCallback(next) : requestAnimationFrame(next);
    schedule();
    // Frames can stop without an event (tab hidden, camera stalled): ease back to neutral.
    const watch = setInterval(() => {
      if (id !== session) return clearInterval(watch);
      if (performance.now() - lastResult > (busy ? 2000 : 900)) apply(null, performance.now());
    }, 50);
  }

  async function open() {
    if (stream) return true;
    lastProblem = '';
    const id = ++session;
    if (!window.isSecureContext) { onStatus('insecure'); return false; }
    if (!navigator.mediaDevices?.getUserMedia) { onStatus('unsupported'); return false; }
    onStatus('camera');
    let s;
    const want = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' };
    try {
      s = await navigator.mediaDevices.getUserMedia({ video: want, audio: false })
        .catch((e) => { if (e.name === 'OverconstrainedError') return navigator.mediaDevices.getUserMedia({ video: true }); throw e; });
      if (id !== session) { s.getTracks().forEach((t) => t.stop()); return false; }
      stream = s;
      s.getVideoTracks()[0].addEventListener('ended', () => { if (stream === s) { pose.stop(); onStatus('ended'); } });
      video.muted = video.playsInline = true;
      video.srcObject = s;
      await video.play();
    } catch (e) {
      if (id !== session) return false; // stopped meanwhile
      pose.stop();
      onStatus(CAMERA_ERRORS[e.name] ?? 'error', e.message);
      return false;
    }
    lastResult = performance.now();
    if (broken) { broken = false; engine = boot(); } // the download failed last time: try again
    try { await engine; } catch (e) {
      broken = true;
      if (id === session) { pose.stop(); onStatus('error', e.message); }
      return false;
    }
    if (id !== session) return false;
    loop(id);
    onStatus('ready', { engine: stats.engine, delegate: stats.delegate });
    return true;
  }

  const pose = {
    input, stats,
    get live() { return !!stream?.active; }, // the camera is delivering pictures
    get landmarks() { return input.present ? rec.landmarks : null; },
    get people() { return people; },
    get calibration() { return rec.progress; }, // 0..1 while calibrate() runs
    get calibrated() { return rec.ready; },
    get debug() { return rec.debug; },
    setSeated: rec.setSeated,
    setMirrored: rec.setMirrored,
    // Resolves true once the player stood still for a second, false if stop() or a newer call replaced it.
    calibrate() { choosing = true; return rec.calibrate().then((ok) => { if (ok) choosing = false; emit('pose:calibrated', { ok }); return ok; }); },
    // Never throws. Resolves true when frames are being analysed; otherwise onStatus has said why.
    async start() {
      const ok = await open();
      if (ok === false && lastProblem) emit('pose:off', { text: STATUS_TEXT[lastProblem] });
      return ok;
    },
    stop() {
      session++;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      video.srcObject = null;
      rec.cancel(); choosing = false;
      neutralise(input);
      seen = false;
    },
  };
  if (import.meta.env.DEV) window.__pose = pose; // for dev pages and automated checks
  return pose;
}
