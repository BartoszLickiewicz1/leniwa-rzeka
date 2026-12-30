// Original generative score: a tired felt piano, a pad behind a wall, a worn tape machine, and
// a lot of nothing. It never loops exactly, and it sours as the river gets darker.
window.LR = window.LR || {};

LR.Music = class {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.dread = 0;
    this.mode = 'calm'; // calm | tense | finale | silent
    this.bar = 0;
    this.nextBar = ctx.currentTime + 0.3;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };

    this.level = gain(0.0001, out); // faded by mode, and under the narrator
    this.tone = ctx.createBiquadFilter(); // everything sounds like it comes from another room
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 1500;
    this.tone.Q.value = 0.4;
    this.tone.connect(this.level);

    // worn tape: a short delay line whose length drifts, so the pitch does too
    const tape = ctx.createDelay(0.1);
    tape.delayTime.value = 0.03;
    tape.connect(this.tone);
    for (const [f, depth] of [[0.21, 0.0042], [0.77, 0.0009], [5.3, 0.00007]]) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = f;
      lfo.connect(gain(depth, tape.delayTime));
      lfo.start();
    }

    // a long tiled room
    const length = ctx.sampleRate * 6;
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = impulse.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < length; i++) { last += ((Math.random() * 2 - 1) - last) * 0.35; d[i] = last * (1 - i / length) ** 3.2; }
    }
    const room = ctx.createConvolver();
    room.buffer = impulse;
    room.connect(gain(1.1, tape));
    this.dry = gain(0.55, tape);
    this.wet = gain(0.75, room);

    // hiss and the odd crackle
    const hiss = ctx.createBuffer(1, ctx.sampleRate * 7, ctx.sampleRate);
    const h = hiss.getChannelData(0);
    for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * 0.012 + (Math.random() < 0.00006 ? (Math.random() - 0.5) * 0.9 : 0);
    const noise = ctx.createBufferSource();
    noise.buffer = hiss;
    noise.loop = true;
    noise.connect(gain(0.8, this.tone));
    noise.start();
  }

  // D minor and its neighbours; every chord lasts one slow bar.
  static chords = [
    { bass: 38, pad: [57, 62, 64], notes: [69, 74, 76, 77] },
    { bass: 34, pad: [57, 62, 65], notes: [69, 70, 74, 77] },
    { bass: 31, pad: [55, 58, 64], notes: [67, 70, 74, 76] },
    { bass: 33, pad: [55, 61, 64], notes: [69, 73, 76, 79] },
    { bass: 38, pad: [53, 57, 64], notes: [65, 69, 72, 76] },
    { bass: 36, pad: [55, 60, 63], notes: [67, 72, 74, 75] },
    { bass: 34, pad: [53, 58, 62], notes: [65, 70, 74, 81] },
    { bass: 33, pad: [56, 62, 64], notes: [68, 74, 76, 80] },
  ];

  static hz(note) { return 440 * 2 ** ((note - 69) / 12); }

  voice(freq, at, { type, attack, hold, release, volume, detune = 0, send = 1 }) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume, at + attack);
    g.gain.setValueAtTime(volume, at + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
    o.connect(g);
    g.connect(this.dry);
    if (send) g.connect(this.wet);
    o.start(at);
    o.stop(at + attack + hold + release + 0.05);
  }

  piano(note, at, volume) {
    const sour = -this.dread * (8 + Math.random() * 38); // the piano slips flat
    const f = LR.Music.hz(note);
    const base = { attack: 0.012, hold: 0, detune: sour };
    this.voice(f, at, { ...base, type: 'triangle', release: 3.4, volume });
    this.voice(f * 2.003, at, { ...base, type: 'sine', release: 1.5, volume: volume * 0.28 });
    this.voice(f * 0.5, at, { ...base, type: 'sine', release: 2.6, volume: volume * 0.3 });
    this.voice(f * 5.4, at, { ...base, type: 'sine', release: 0.09, volume: volume * 0.1 }); // hammer
  }

  playBar(at) {
    const BAR = 7.6;
    const chord = LR.Music.chords[this.bar % LR.Music.chords.length];
    const { mode, dread } = this;
    const hz = LR.Music.hz;

    this.voice(hz(chord.bass), at, { type: 'sine', attack: 1.2, hold: BAR - 3.2, release: 3, volume: 0.17, send: 0 });
    chord.pad.forEach((n, i) => {
      for (const d of [-9, 8]) this.voice(hz(n), at + i * 0.35, { type: 'sawtooth', attack: 2.8, hold: BAR - 4.6, release: 4.5, volume: 0.014, detune: d - dread * i * 9 });
    });

    if (mode === 'calm' && this.bar % 8 !== 7) { // one bar in eight, nobody plays
      let step = Math.random() < 0.5 ? 0 : 1;
      let i = Math.floor(Math.random() * 4);
      while (step < 8) {
        this.piano(chord.notes[i], at + (step * BAR) / 8 + Math.random() * 0.07, 0.075 + Math.random() * 0.05);
        i = Math.max(0, Math.min(3, i + (Math.random() < 0.55 ? -1 : 1)));
        step += [1, 2, 2, 3, 4][Math.floor(Math.random() * 5)];
      }
    }
    if (mode === 'tense') { // two notes that should not meet
      this.piano(chord.notes[3] + 12, at + 1.1, 0.045);
      this.piano(chord.notes[3] + 13, at + 1.5 + Math.random(), 0.035);
      this.voice(hz(chord.bass + 25), at + 2, { type: 'triangle', attack: 3, hold: 0.5, release: 3, volume: 0.02 + dread * 0.02 });
    }
    if (mode === 'finale') { // a slow heart
      for (let b = 0; b < 5; b++) for (const [d, v] of [[0, 0.34], [0.32, 0.2]]) this.voice(46, at + b * 1.52 + d, { type: 'sine', attack: 0.015, hold: 0.02, release: 0.32, volume: v, send: 0 });
      if (this.bar % 2) this.piano(chord.notes[0] - 12, at + 3, 0.09);
    }
    this.bar++;
    return BAR;
  }

  // Schedules a little ahead; call it every second or so.
  tick(ahead = 2.5) {
    if (this.nextBar < this.ctx.currentTime) this.nextBar = this.ctx.currentTime + 0.1; // the tab was asleep
    while (this.nextBar < this.ctx.currentTime + ahead) this.nextBar += this.playBar(this.nextBar);
  }

  set(mode, dread, speaking = false) {
    this.mode = mode;
    this.dread = dread;
    const now = this.ctx.currentTime;
    const level = { calm: 0.9, tense: 0.7, finale: 0.8, silent: 0.0001 }[mode] * (speaking ? 0.55 : 1);
    this.level.gain.setTargetAtTime(level, now, mode === 'silent' ? 0.4 : 1.6);
    this.tone.frequency.setTargetAtTime(1650 - dread * 900, now, 4);
  }
};
