// Speech to words, by the browser's own recognizer. In Chrome that means the sound goes to Google.
const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export class Talk extends EventTarget {
  can = !!Rec; busy = false; allowed = null; tries = 0; heard = 0; wait = null;

  /** Ask for the microphone while there's still a screen to tap. */
  async allow() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop()); this.allowed = true;
  }

  begin() {
    if (!this.can || this.busy) return;
    const r = this.r = new Rec(), t0 = performance.now(); let words = '', wrong = '';
    r.lang = navigator.language || 'en-US'; r.interimResults = true; r.continuous = false;
    this.busy = true; this.tries++;
    r.onaudiostart = () => { this.wait ??= Math.round(performance.now() - t0); this.say('open'); };
    r.onresult = e => { words = [...e.results].map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); this.say('words', words); };
    r.onerror = e => { wrong = e.error; };
    r.onend = () => { this.busy = false; if (words) this.heard++; this.say('done', { words, wrong }); };
    try { r.start(); } catch (e) { this.busy = false; this.say('done', { words: '', wrong: e.name }); }
  }
  end() { if (this.busy) this.r.stop(); }
  say(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
}
