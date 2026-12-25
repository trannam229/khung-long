// Module worker: { init } -> { ready }, then one { frame } -> { poses } at a time.
import { createDetector } from './detector.js';
let detector;
self.onmessage = async ({ data }) => {
  try {
    if (data.init) {
      detector = await createDetector(data.init);
      self.postMessage({ ready: true, delegate: detector.delegate });
    } else if (data.frame) {
      const t = performance.now();
      const poses = await detector.detect(data.frame, data.ts);
      self.postMessage({ poses, id: data.id, ms: performance.now() - t, delegate: detector.delegate }, [poses.buffer]);
    }
  } catch (e) {
    self.postMessage({ error: String(e?.message ?? e) });
  } finally { data.frame?.close(); }
};
