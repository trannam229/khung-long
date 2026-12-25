// MediaPipe PoseLandmarker wrapper shared by the worker and the main-thread fallback.
import { PoseLandmarker } from '@mediapipe/tasks-vision';

// The library posts usage metrics to Google once a minute. The game promises that everything stays
// on the device, so that one request is refused (MediaPipe then stops trying by itself).
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) => String(url?.url ?? url).startsWith('https://odml.pa.googleapis.com/')
  ? Promise.reject(new TypeError('metrics disabled')) : realFetch.call(globalThis, url, init);

const FLOATS = 33 * 4;

// The WASM runtime sends everything on stderr to console.error, also what TFLite only reports ("INFO: Created TensorFlow Lite XNNPACK delegate").
const printErr = (...a) => (/^(INFO|I\d{4}|VERBOSE)\b/.test(a[0]) ? console.info : console.error)(...a);

// base: absolute URL of the /pose/ folder.
export async function createDetector({ base, delegate = 'CPU', numPoses = 2 }) {
  let factory, task, current, lastTs = 0;
  const load = async (d) => {
    factory ??= (await import(/* @vite-ignore */ base + 'wasm/vision_wasm_module_internal.js')).default;
    globalThis.ModuleFactory = Object.assign((m) => factory(Object.assign(m ?? {}, { printErr })), factory); // MediaPipe consumes and clears this on every creation
    task = await PoseLandmarker.createFromOptions(
      { wasmLoaderPath: '', wasmBinaryPath: base + 'wasm/vision_wasm_module_internal.wasm' },
      {
        baseOptions: { modelAssetPath: base + 'pose_landmarker_lite.task', delegate: d },
        runningMode: 'VIDEO', numPoses,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
    current = d;
    // Warm-up: compiles the GPU programs now instead of on the first camera frame. The landmark model only
    // runs when somebody is found, so a rendered figure stands in for the player.
    const c = new OffscreenCanvas(640, 480), g = c.getContext('2d');
    const figure = await fetch(base + 'warm.jpg').then((r) => r.blob()).then((b) => createImageBitmap(b)).catch(() => null);
    if (figure) { g.drawImage(figure, 0, 0, 640, 480); task.detectForVideo(c, ++lastTs); task.detectForVideo(c, ++lastTs); }
    g.fillRect(0, 0, 640, 480);
    task.detectForVideo(c, ++lastTs); // forget the figure
  };
  const toCPU = async (e) => {
    console.info('pose: GPU delegate failed, using CPU:', e?.message ?? e);
    try { task?.close(); } catch { /* already broken */ }
    await load('CPU');
  };
  if (delegate === 'GPU') await load('GPU').catch(toCPU); else await load('CPU');

  return {
    get delegate() { return current; },
    // Returns Float32Array n * 33 * [x, y, z, visibility] (image-normalised), n = number of people.
    async detect(image, ts) {
      lastTs = Math.max(lastTs + 1, ts); // must grow strictly
      let r;
      try { r = task.detectForVideo(image, lastTs); } catch (e) {
        if (current === 'CPU') throw e;
        await toCPU(e);
        r = task.detectForVideo(image, ++lastTs);
      }
      const out = new Float32Array(r.landmarks.length * FLOATS);
      let i = 0;
      for (const person of r.landmarks) for (const p of person) {
        out[i++] = p.x; out[i++] = p.y; out[i++] = p.z; out[i++] = p.visibility ?? 1;
      }
      return out;
    },
    close() { task?.close(); },
  };
}
