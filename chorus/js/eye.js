// The camera and the pose model. The picture is read here, on this computer, and never leaves it.
// Pinned versions, checked against these fingerprints before they run.
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm/', G = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/';
const FILES = {
  loader: [CDN + 'vision_wasm_internal.js', 336957, 'tGO7wl+G5HLFmlP1D/EAUgbTBASetQbzEgBxonjyvbAI8drQYYGeZ8C/d1Wara9I'],
  wasm: [CDN + 'vision_wasm_internal.wasm', 14936533, 'IYHBdLpxbxKcwQ0Jg10ms9iitJoKQHEVcaNm7toTstGQ3zpK7p9tEAoYXqBgbDU8'],
  full: [G + 'pose_landmarker_full/float16/1/pose_landmarker_full.task', 9398198, 'rCbh7FQOlfPSNaUIFE+77OZnvdP73KwV1c87AAxFvDCc/IwQVjeYcH/5AwdbX7Vw'],
  lite: [G + 'pose_landmarker_lite/float16/1/pose_landmarker_lite.task', 5777746, '3Wk9dvRYo36b3Nc9xVjKamb4wCKt9FwiPjcHKfrvyJL/jXoGs+uRLnii6yjWLKul'],
};
async function get([url, size, hash], tell) {
  const keep = await globalThis.caches?.open('chorus-eye').catch(() => null); let r = await keep?.match(url), fresh = !r; r ||= await fetch(url); if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`); const out = new Uint8Array(size); let n = 0; for (const rd = r.body.getReader(); ;) { const { done, value } = await rd.read(); if (done) break; if (n + value.length > size) throw new Error('A download was longer than expected.'); out.set(value, n); n += value.length; tell(value.length); }
  const d = new Uint8Array(await crypto.subtle.digest('SHA-384', out.subarray(0, n))); if (btoa(String.fromCharCode(...d)) !== hash) { await keep?.delete(url); throw new Error('A download did not match its fingerprint, so it was not run.'); } if (fresh && keep) keep.put(url, new Response(out)).catch(() => {}); return out; // kept, so a club with no signal is fine
}
export class Eye {
  constructor(video) { this.video = video; this.crop = null; this.on = false; this.p = null; this.ms = 0; this.fps = 0; this.busy = false; this.stream = null; }
  async open(id) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('This browser gives no camera here. It needs an https address.'), { name: 'NoCamera' });
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 }, ...(id ? { deviceId: { exact: id } } : { facingMode: 'user' }) } }); this.close(); this.stream = s; this.id = s.getVideoTracks()[0].getSettings().deviceId; this.video.srcObject = s; await this.video.play(); s.getVideoTracks()[0].onended = () => { if (this.stream === s) { this.close(); this.lost?.(); } };
  }
  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.video.srcObject = null; this.p = null; }
  async load(size, tell, cpu = false) { // size: 'full' or 'lite'
    if (this.worker) return; const want = [FILES.loader, FILES.wasm, FILES[size]], all = want.reduce((a, f) => a + f[1], 0); let n = 0; const [loader, wasm, model] = await Promise.all(want.map((f) => get(f, (k) => tell((n += k) / all)))); const w = new Worker(new URL('./eye-worker.js', import.meta.url), { type: 'module' });
    await new Promise((yes, no) => { w.onmessage = ({ data: d }) => { if (d.ready) { this.by = d.ready; yes(); } else no(new Error(d.broke)); }; w.onerror = (e) => no(new Error(e.message || 'The body reader did not start.')); w.postMessage({ loader, wasm, model, cpu }, [loader.buffer, wasm.buffer, model.buffer]); }); this.worker = w; w.onerror = null; w.onmessage = ({ data: d }) => { this.busy = false; if (d.ready) { this.by = d.ready; return; } if (d.broke) { this.broke?.(d.broke); return; } this.ms = d.ms; const now = performance.now(); this.fps += (1000 / Math.max(1, now - (this.was || now - 33)) - this.fps) * .1; this.was = now; this.p = d.p; this.see?.(d.p, d.w, d.t / 1000, this.shape); };
  }
  start(see) { this.see = see; if (this.on) return; this.on = true; const v = this.video, next = () => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(go) : setTimeout(go, 16)), go = async () => { if (!this.on) return; next(); if (this.busy || !this.worker || !this.stream || !v.videoWidth) return; this.busy = true; const c = this.crop || { x: 0, y: 0, w: 1, h: 1 }, W = v.videoWidth, H = v.videoHeight, w = Math.max(16, Math.round(c.w * W)), h = Math.max(16, Math.round(c.h * H)), k = Math.min(1, 480 / Math.max(w, h)); this.shape = w / h; this.seen = c;
    try { const image = await createImageBitmap(v, Math.round(c.x * W), Math.round(c.y * H), w, h, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'low' }); const t = Math.max(performance.now(), (this.t || 0) + 1); this.t = t; this.worker.postMessage({ image, t }, [image]); } catch { this.busy = false; } }; next(); }
}
