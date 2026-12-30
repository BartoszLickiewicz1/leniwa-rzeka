// Placeholder sound: synthesised water, lamp hum and drone, and the browser's own voice as narrator.
window.LR = window.LR || {};

LR.Sound = class {
  constructor() { this.muted = false; }

  // Browsers only allow sound after a click, so this is called from the START button.
  start() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.outlet = ctx.createGain(); // shut for a moment when the tape is cut, whatever the mute says
    this.master.connect(this.outlet).connect(ctx.destination);

    const gain = (value, to = this.master) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
    const osc = (type, freq, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(to); o.start(); return o; };

    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buffer;

    const water = gain(0.09);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 420;
    low.connect(water);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.connect(low);
    noise.start();
    osc('sine', 0.13, gain(0.04, water.gain)); // slow swell

    osc('triangle', 60, gain(0.03)); // lamps

    this.droneGain = gain(0.0001); // rises with dread
    const dark = ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 170;
    dark.connect(this.droneGain);
    [41.2, 41.9, 58.6].forEach((f) => osc('sawtooth', f, dark));
  }

  startMusic() {
    if (!this.ctx || this.music) return;
    this.music = new LR.Music(this.ctx, this.master);
    this.music.set('calm', 0);
    this.music.tick();
    setInterval(() => {
      this.music.set(this.mood || 'calm', this.dread || 0, 'speechSynthesis' in window && speechSynthesis.speaking);
      this.music.tick();
    }, 700);
  }

  ring() { for (let i = 0; i < 16; i++) this.tone(i % 2 ? 1320 : 1060, 0.09, { type: 'triangle', volume: 0.07, delay: i * 0.09 }); }

  setDread(d) {
    this.dread = d; if (this.ctx) this.droneGain.gain.setTargetAtTime(0.01 + d * 0.07, this.ctx.currentTime, 3); }

  cut() { if (this.ctx) this.outlet.gain.setValueAtTime(0, this.ctx.currentTime); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
  restore() { if (this.ctx) this.outlet.gain.setValueAtTime(1, this.ctx.currentTime); }

  tone(freq, length, { type = 'sine', volume = 0.1, delay = 0, slideTo, to = this.master } = {}) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + length);
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(to);
    o.start(at);
    o.stop(at + length);
  }

  boom() { this.tone(74, 2.6, { volume: 0.55, slideTo: 28 }); this.tone(111, 1.4, { type: 'triangle', volume: 0.12, slideTo: 40 }); }
  hush() { this.tone(74, 2.2, { volume: 0.22, slideTo: 40 }); } // something is there
  chime() { this.tone(587, 1.8, { volume: 0.045 }); this.tone(440, 2.4, { volume: 0.045, delay: 0.35 }); } // you may choose now
  squeak() { this.tone(820, 0.13, { type: 'triangle', volume: 0.16, slideTo: 1500 }); this.tone(1350, 0.16, { type: 'triangle', volume: 0.12, slideTo: 760, delay: 0.17 }); }
  bubble(seconds) { for (let t = 0; t < seconds; t += 0.05 + Math.random() * 0.12) { const f = 160 + Math.random() * 420; this.tone(f, 0.09, { volume: 0.05, slideTo: f * 2.1, delay: t }); } }
  // A wall of water: far away, then everywhere, then gone.
  wave(delay = 0) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource(), low = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    low.type = 'lowpass';
    low.frequency.setValueAtTime(90, at);
    low.frequency.exponentialRampToValueAtTime(2600, at + 3.1);
    low.frequency.exponentialRampToValueAtTime(200, at + 5.6);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.6, at + 3.1);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 5.8);
    src.connect(low).connect(g).connect(this.master);
    src.start(at);
    src.stop(at + 6);
    this.tone(38, 3.6, { volume: 0.3, delay, slideTo: 62 });
  }
  // Showers running on open water.
  shower(seconds) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(), high = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    high.type = 'highpass';
    high.frequency.value = 1900;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.055, at + 1.5);
    g.gain.setValueAtTime(0.055, at + seconds - 2);
    g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    src.connect(high).connect(g).connect(this.master);
    src.start(at);
    src.stop(at + seconds);
  }
  // Fingernails on plaster, somewhere behind the wall: a few strokes, never quite regular.
  scrape() {
    if (!this.ctx) return;
    for (const [delay, length] of [[0.6, 0.5], [1.3, 0.42], [1.9, 0.75], [3.6, 0.9]]) {
      const at = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource(), band = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      src.buffer = this.noise;
      src.loop = true;
      band.type = 'bandpass';
      band.Q.value = 5;
      band.frequency.setValueAtTime(2300, at);
      band.frequency.linearRampToValueAtTime(1300, at + length);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.12, at + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, at + length);
      src.connect(band).connect(g).connect(this.master);
      src.start(at);
      src.stop(at + length);
    }
  }
  // Inside the slide: rushing water that thins out until there is nothing left to hear.
  pipe(seconds) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(), band = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = this.noise;
    src.loop = true;
    band.type = 'bandpass';
    band.Q.value = 1.6;
    band.frequency.setValueAtTime(900, at);
    band.frequency.exponentialRampToValueAtTime(130, at + seconds * 0.8);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.35, at + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, at + seconds * 0.85);
    src.connect(band).connect(g).connect(this.master);
    src.start(at);
    src.stop(at + seconds);
    this.tone(70, seconds * 0.8, { volume: 0.16, slideTo: 24 });
  }
  voted() { this.tone(190, 0.25, { volume: 0.16, slideTo: 120 }); }
  toll(i) { const f = 196 * 2 ** (-i / 12); this.tone(f, 3.2, { volume: 0.13 }); this.tone(f * 2.76, 1.6, { volume: 0.03 }); } // a duck is taken; each one a little lower

  // form: see config; the false way out sounds exactly like the true one, until it is torn off
  fate(kind, form = 'plain') {
    if (!this.ctx) return;
    if (this.last) this.last.disconnect();
    const to = (this.last = this.ctx.createGain());
    to.connect(this.master);
    if (kind === 'pool') [262, 392, 523, 659].forEach((f, i) => this.tone(f, 4.5, { volume: 0.09, delay: i * 0.25, to }));
    if (form === 'fake' && kind === 'river') { this.boom(); this.tone(2100, 0.22, { type: 'sawtooth', volume: 0.05, slideTo: 90 }); }
    if (form === 'loop') for (let r = 0; r < 4; r++) [330, 294, 247, 262].forEach((f, i) => this.tone(f, 1.6, { type: 'triangle', volume: 0.09 * 0.62 ** r, delay: 0.4 + r * 1.9 + i * 0.42, to })); // the same four notes, each time from further off
    if (form === 'dark') for (let i = 0; i < 8; i++) for (const [d, v] of [[0, 0.34], [0.24, 0.22]]) this.tone(58, 0.3, { volume: v * Math.min(1, 0.3 + i * 0.12), slideTo: 34, delay: 1.2 + i * 0.86 + d, to }); // a heart
    if (form === 'duck') { [[2.9, 0], [4.9, 1], [6.1, 1]].forEach(([d, up]) => { this.tone(up ? 820 : 520, 0.16, { type: 'triangle', volume: 0.15, slideTo: up ? 1500 : 210, delay: d, to }); this.tone(up ? 1350 : 330, 0.2, { type: 'triangle', volume: 0.1, slideTo: up ? 760 : 140, delay: d + 0.18, to }); }); }
    if (form === 'charge') for (const [f, end, v] of [[46, 190, 0.2], [49, 214, 0.16], [311, 1240, 0.05], [330, 1420, 0.05]]) { // rising, until the cut
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), at = this.ctx.currentTime, stop = LR.config.chargeCut;
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, at + 1.6);
      o.frequency.exponentialRampToValueAtTime(end, at + stop);
      g.gain.setValueAtTime(0.0001, at + 1.6);
      g.gain.exponentialRampToValueAtTime(v, at + stop);
      o.connect(g).connect(to);
      o.start(at + 1.6);
      o.stop(at + stop);
    }
    if (kind === 'river') [98, 92.5].forEach((f) => this.tone(f, 5, { type: 'triangle', volume: 0.2 }));
    if (kind === 'cosmic') [55, 220, 277.2, 415.3, 622.3, 932.3].forEach((f, i) => this.tone(f, 6.5, { volume: i ? 0.05 : 0.22, delay: i * 0.45 }));
    if (kind === 'hell') { this.boom(); [55, 58.3, 77.8].forEach((f) => this.tone(f, 5.5, { type: 'sawtooth', volume: 0.11, slideTo: f * 0.7 })); }
  }

  say(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    if (this.muted || !text) return;
    const u = new SpeechSynthesisUtterance(text.replace(/\p{Lu}{3,}/gu, (w) => w.toLowerCase())); // or it may spell them out
    const all = speechSynthesis.getVoices();
    const voices = all.filter((v) => v.lang.startsWith(LR.lang))
      .sort((a, b) => /natural/i.test(b.name) - /natural/i.test(a.name)); // the lifelike ones first
    if (all.length && !voices.length) return; // better silent than read in the wrong language
    const male = /george|ryan|thomas|daniel|david|marek|adam|mark|guy|male/i;
    u.voice = voices.find((v) => v.lang === 'en-GB' && male.test(v.name) && !/female/i.test(v.name))
      || voices.find((v) => male.test(v.name) && !/female/i.test(v.name)) || voices[0] || null;
    u.lang = u.voice ? u.voice.lang : LR.lang === 'pl' ? 'pl-PL' : 'en-GB';
    u.pitch = 0.3;
    u.rate = 0.88;
    speechSynthesis.speak(u);
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    if (this.muted && 'speechSynthesis' in window) speechSynthesis.cancel();
    return this.muted;
  }
};
