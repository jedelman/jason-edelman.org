// Reads the body off the main thread, so a slow frame here never makes the dancers stutter.
import { PoseLandmarker } from '../vendor/vision_bundle.mjs';
let pose = null, set = null, model = null, by = null;
const make = (delegate) => PoseLandmarker.createFromOptions(set, { baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5, ...(delegate === 'GPU' ? { canvas: new OffscreenCanvas(1, 1) } : {}) });
onmessage = async ({ data: d }) => {
  if (d.loader) {
    try { const code = new TextDecoder().decode(d.loader); self.import = async () => { (0, eval)(code); }; set = { wasmLoaderPath: 'loader', wasmBinaryPath: URL.createObjectURL(new Blob([d.wasm], { type: 'application/wasm' })) }; model = new Uint8Array(d.model); by = d.cpu ? 'CPU' : 'GPU'; try { pose = await make(by); } catch (e) { if (by === 'CPU') throw e; by = 'CPU'; pose = await make(by); } postMessage({ ready: by }); } catch (e) { postMessage({ broke: String(e?.message || e) }); } return;
  }
  const t0 = performance.now(); let p = null, w = null;
  try { const r = pose.detectForVideo(d.image, d.t); if (r.landmarks[0]) { p = r.landmarks[0].map((q) => ({ x: q.x, y: q.y, visibility: q.visibility })); w = r.worldLandmarks[0].map((q) => ({ x: q.x, y: q.y, z: q.z })); } } catch (e) { d.image.close(); if (by === 'GPU') { by = 'CPU'; try { pose = await make('CPU'); postMessage({ ready: by }); return; } catch (f) { e = f; } } postMessage({ broke: String(e?.message || e) }); return; }
  d.image.close(); postMessage({ p, w, t: d.t, ms: performance.now() - t0 });
};
