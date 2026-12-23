/** Tiny synthesised sound effects. No audio files, and silent until the first tap. */
export class Sound {
  constructor() { this.on = true; }
  #ctx() { if (!this.on) return null; try { this.ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); return this.ctx; } catch { return null; } }
  #tone(f, t, len, gain, type = 'sine') { const c = this.#ctx(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), s = c.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(gain, s + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, s + len); o.connect(g).connect(c.destination); o.start(s); o.stop(s + len); }
  chime(up = true) { (up ? [523, 659, 784] : [784, 659, 523]).forEach((f, i) => this.#tone(f, i * 0.22, 0.9, 0.06, 'sine')); }
  /** Low rolling noise that follows the speed of the train. */
  train(speed) {
    if (speed < 0) { this.hum?.src.stop(); this.hum = null; return; } const c = this.#ctx(); if (!c) return;
    if (!this.hum) { const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = v * 6 * Math.min(1, i / 4000, (n - i) / 4000); } const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = b; src.loop = true; f.type = 'lowpass'; f.frequency.value = 200; g.gain.value = 0; src.connect(f).connect(g).connect(c.destination); src.start(); this.hum = { src, f, g }; }
    this.hum.g.gain.setTargetAtTime(0.02 + speed * 0.1, c.currentTime, 0.2); this.hum.f.frequency.setTargetAtTime(140 + speed * 420, c.currentTime, 0.2);
  }
  coins() { [988, 1319, 1568, 2093].forEach((f, i) => this.#tone(f, i * 0.07, 0.32, 0.06, 'square')); }
  upgrade() { [392, 523, 659, 784, 1047].forEach((f, i) => this.#tone(f, i * 0.08, 0.5, 0.07, 'triangle')); }
  horn() { for (const f of [392, 494]) this.#tone(f, 0, 0.34, 0.07, 'sawtooth'); }
  /** Motorbike engine: pitch climbs through three gears. A negative speed switches it off. */
  engine(v, throttle = 0) {
    if (v < 0) { this.motor?.o.stop(); this.motor?.o2.stop(); this.motor = null; return; } const c = this.#ctx(); if (!c) return this.engine(-1);
    if (!this.motor) { const o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(c.destination); o.start(); o2.start(); this.motor = { o, o2, f, g }; }
    const gear = v < 7 ? v / 7 : v < 14 ? 0.45 + (v - 7) / 13 : 0.55 + (v - 14) / 22, hz = 38 + Math.min(1.1, gear) * 74, m = this.motor, t = c.currentTime; m.o.frequency.setTargetAtTime(hz, t, 0.07); m.o2.frequency.setTargetAtTime(hz / 2, t, 0.07); m.f.frequency.setTargetAtTime(260 + throttle * 420 + v * 14, t, 0.1); m.g.gain.setTargetAtTime(0.022 + throttle * 0.022, t, 0.1);
  }
  /** Read Mandarin aloud with the device's own voice, when it has one. */
  speak(zh, [pitch, rate] = [1, 1]) { if (!this.on || this.voices === false || !window.speechSynthesis) return; try { const s = window.speechSynthesis, u = new SpeechSynthesisUtterance(zh); const voice = s.getVoices().find((x) => /^zh[-_]CN/i.test(x.lang)) ?? s.getVoices().find((x) => /^zh/i.test(x.lang)); if (!voice && s.getVoices().length) return; if (voice) u.voice = voice; u.lang = 'zh-CN'; u.pitch = pitch; u.rate = rate * 0.92; u.volume = 0.9; s.cancel(); s.speak(u); } catch { /* the words are still on screen */ } }
  bell() { for (const t of [0, 0.13]) for (const [f, g] of [[2093, 0.09], [3320, 0.05], [5270, 0.02]]) this.#tone(f, t, 0.7, g); }
  discover() { [587, 740, 880, 1175].forEach((f, i) => this.#tone(f, i * 0.09, 0.6, 0.06, 'triangle')); }
  crash(hard = 1) { const c = this.#ctx(); if (!c) return; const n = Math.floor(c.sampleRate * 0.35), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6; g.gain.value = 0.18 + 0.22 * hard; s.connect(f).connect(g).connect(c.destination); s.start(); this.#tone(70, 0, 0.25, 0.25, 'triangle'); this.#tone(1240, 0.03, 0.22, 0.04 * hard, 'square'); }
  bump() { this.#tone(90, 0, 0.16, 0.2, 'triangle'); }
  click() { this.#tone(420, 0, 0.07, 0.05, 'square'); }
}
