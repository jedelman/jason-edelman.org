// Speech to words, by the browser's own recognizer. In Chrome that means the sound goes to Google.
const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export class Talk extends EventTarget {
  can = !!Rec; busy = false; allowed = null; tries = 0; heard = 0; wait = null;

  /** Ask for the microphone while there's still a screen to tap. */
  async allow() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop()); this.allowed = true;
  }

  /** Listen until end(). The recognizer stops itself at every pause, so while the button is held, start it again and add on. */
  begin() { if (!this.can || this.busy) return; this.busy = this.held = true; this.tries++; this.listen(''); }
  end() { this.held = false; if (this.busy) this.r.stop(); }

  listen(before) {
    const r = this.r = new Rec(), t0 = performance.now(); let words = before, wrong = '';
    r.lang = navigator.language || 'en-US'; r.interimResults = true; r.continuous = false;
    r.onaudiostart = () => { this.wait ??= Math.round(performance.now() - t0); this.say('open'); };
    r.onresult = e => { words = [before, ...[...e.results].map(x => x[0].transcript)].join(' ').replace(/\s+/g, ' ').trim(); this.say('words', words); };
    r.onerror = e => { wrong = e.error; };
    r.onend = () => { if (this.held && (!wrong || wrong === 'no-speech')) return this.listen(words); this.busy = false; if (words) this.heard++; this.say('done', { words, wrong }); };
    try { r.start(); } catch (e) { this.busy = false; this.say('done', { words: '', wrong: e.name }); }
  }
  say(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
}
