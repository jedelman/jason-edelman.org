// The camera, the pose model and the microphone. The picture is read here, on this computer, and never leaves it.
import { PoseLandmarker } from '../vendor/vision_bundle.mjs'; import { JOINTS, WORLD } from './moves.js';
// Pinned versions, checked against these fingerprints before they run.
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm/', G = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/';
const FILES = {
  loader: [CDN + 'vision_wasm_internal.js', 336957, 'tGO7wl+G5HLFmlP1D/EAUgbTBASetQbzEgBxonjyvbAI8drQYYGeZ8C/d1Wara9I', 'text/javascript'],
  wasm: [CDN + 'vision_wasm_internal.wasm', 14936533, 'IYHBdLpxbxKcwQ0Jg10ms9iitJoKQHEVcaNm7toTstGQ3zpK7p9tEAoYXqBgbDU8', 'application/wasm'],
  full: [G + 'pose_landmarker_full/float16/1/pose_landmarker_full.task', 9398198, 'rCbh7FQOlfPSNaUIFE+77OZnvdP73KwV1c87AAxFvDCc/IwQVjeYcH/5AwdbX7Vw'],
  lite: [G + 'pose_landmarker_lite/float16/1/pose_landmarker_lite.task', 5777746, '3Wk9dvRYo36b3Nc9xVjKamb4wCKt9FwiPjcHKfrvyJL/jXoGs+uRLnii6yjWLKul'],
};
async function get([url, size, hash], tell) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} answered ${r.status}`); const out = new Uint8Array(size); let n = 0; for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; if (n + value.length > size) throw new Error('A download was longer than expected.'); out.set(value, n); n += value.length; tell(value.length); }
  const d = new Uint8Array(await crypto.subtle.digest('SHA-384', out.subarray(0, n))); if (btoa(String.fromCharCode(...d)) !== hash) throw new Error('A download did not match its fingerprint, so it was not run.'); return out;
}
export async function load(size, tell) { // tell(0..1)
  const want = ['loader', 'wasm', size].map((k) => FILES[k]), all = want.reduce((a, f) => a + f[1], 0); let n = 0; const got = await Promise.all(want.map((f) => get(f, (k) => tell((n += k) / all)))); const at = (i) => URL.createObjectURL(new Blob([got[i]], { type: want[i][3] })); const set = { wasmLoaderPath: at(0), wasmBinaryPath: at(1) };
  const make = (delegate) => PoseLandmarker.createFromOptions(set, { baseOptions: { modelAssetBuffer: got[2].slice(), delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minTrackingConfidence: .5 }); const cpu = async () => ({ pose: await make('CPU'), by: 'CPU' }); if (new URLSearchParams(location.search).has('cpu')) return cpu(); try { return { pose: await make('GPU'), by: 'GPU', cpu }; } catch { return cpu(); }
}
export async function open(video) { // camera and microphone in one question; the microphone is optional
  const v = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, facingMode: 'user' }, a = { echoCancellation: true, noiseSuppression: false, autoGainControl: false }; if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NoCamera' }); let st; try { st = await navigator.mediaDevices.getUserMedia({ video: v, audio: a }); } catch (e) { st = await navigator.mediaDevices.getUserMedia({ video: v }); }
  video.srcObject = new MediaStream(st.getVideoTracks()); await video.play(); return st;
}
export function watch(video, pose, see, broke) { // see({ p, w, t, ms }) once for every new picture; broke(error) if the reader dies
  let on = true, last = -1; const read = () => { try { look(); } catch (e) { on = false; broke(e); } }, look = () => { const t = performance.now(); if (t <= last) return; const r = pose.detectForVideo(video, last = t), a = r.landmarks[0], w = r.worldLandmarks[0]; see({ t: t / 1000, ms: performance.now() - t, p: a ? JOINTS.map((i) => [a[i].x, a[i].y, a[i].visibility]) : null, w: w ? WORLD.map((i) => [w[i].x, w[i].y, w[i].z]) : null }); };
  if (video.requestVideoFrameCallback) { const next = () => { if (!on) return; read(); if (on) video.requestVideoFrameCallback(next); }; video.requestVideoFrameCallback(next); } else { let vt = -1; const next = () => { if (!on) return; if (video.currentTime !== vt) { vt = video.currentTime; read(); } requestAnimationFrame(next); }; next(); } return () => { on = false; };
}
export function ear(ac, stream) { // is that a shout, or only the riff coming back through the room?
  const tr = stream.getAudioTracks(); if (!tr.length) return null; const src = ac.createMediaStreamSource(new MediaStream(tr)), hp = new BiquadFilterNode(ac, { type: 'highpass', frequency: 300 }), lp = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 3200 }), an = new AnalyserNode(ac, { fftSize: 1024 }); src.connect(hp).connect(lp).connect(an); const b = new Float32Array(1024), past = []; let since = 0, last = -9;
  return { level: 0, floor: .01, poll(t) { an.getFloatTimeDomainData(b); let s = 0; for (const x of b) s += x * x; this.level = Math.sqrt(s / b.length); past.push(this.level); if (past.length > 240) past.shift(); const q = [...past].sort((x, y) => x - y); this.floor = Math.max(.004, q[Math.floor(q.length * .6)]); const loud = this.level > .035 && this.level > this.floor * 3.2; if (!loud) { since = 0; return false; } if (!since) since = t; if (t - since > .09 && t - last > .9) { last = t; return true; } return false; } };
}
