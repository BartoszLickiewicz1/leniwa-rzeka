// The quiet encounters: nothing jumps out. Something is merely not quite right.
// Same interface as the scenes in world.js; several reuse those places with { calm: true }.
window.LR = window.LR || {};

(() => {
  const M = LR.M;
  const S = LR.scenes;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const quiet = (name, more = {}) => ({ in: S[name].in, draw: (w, k) => S[name].draw(w, { ...k, calm: true, ...more }) });

  // Small round bubbles on the surface around the floats. level 0..1: how many.
  const foam = (w, k, count, level, spread = 2) => {
    for (let i = 0; i < count * level; i++) {
      const life = 0.7 + rnd(i) * 1.1;
      const c = k.t / life + rnd(i, 7);
      const n = Math.floor(c), p = c - n;
      const size = (0.02 + rnd(i, n) ** 3 * 0.055) * smooth(p * 3);
      const at = k.canal((rnd(i, n + 0.3) - 0.5) * 2 * spread, -5.1 + rnd(i, n + 0.7) * 4.6);
      w.lump(M.move(at, 0, size * 0.25, 0), [0, 0, 0], [size, size * 0.8, size], [0.86, 1, 0.98], { emit: 0.28, only: 'world' });
      if (i % 9 === 0 && p > 0.6) w.ripple(at, 0.12 + (p - 0.6) * 0.8);
    }
  };

  Object.assign(S, {
    // Lights go out, one breath at a time. Nothing else happens. Probably.
    lights: {
      in: 'canal',
      draw(w, k) {
        const fail = smooth((k.t - 1.4) / 2.6);
        const buzz = k.t > 1 && k.t < 4.2 && Math.sin(k.t * 41) * Math.sin(k.t * 13) > 0.35 ? 0.35 : 1;
        const back = k.o >= 0 ? k.pr(3.4, 1.4) : 0;
        w.power((1 - 0.97 * fail * (1 - back)) * (back ? 1 : buzz));
        w.light(M.point(k.canal(0.2, -3.6), 0, 1.7, 0), [0.32, 0.46, 0.5], 0.75 * fail * (1 - back));
        if (k.o === 0) w.ducksTurned = k.pr(1, 0.1); // seen only once the light returns
        if (k.o === 1) for (let i = 0; i < 5; i++) if (k.r > 0.5 + i * 0.5) w.ripple(k.canal(-1.2 + rnd(i) * 2.4, -4 + rnd(i, 2) * 1.8), 0.35 + (k.r - 0.5 - i * 0.5) * 0.22);
      },
    },

    // Something long and dark passes beneath the floats. It is only ever a shadow.
    shape: {
      in: 'canal',
      draw(w, k) {
        const away = k.o === 1 ? k.pr(0.2, 4.2) : 0;
        const fade = k.o === 0 ? k.pr(1.8, 1.4) : k.gone;
        const near = smooth(k.t / 4);
        const swim = (k.o === 0 ? k.t - k.r + smooth(k.r / 2) : k.t) * 0.55;
        [0.3, 0.46, 0.54, 0.5, 0.42, 0.32, 0.23, 0.15, 0.09].forEach((r, i) => {
          const s = swim - i * 0.14;
          const lane = Math.sin(s) * 1.7 * (1 - away) + Math.sin(k.t * 1.6 - i * 0.6) * 0.07 * (1 + i * 0.25);
          const ahead = -3.0 + Math.cos(s) * 1.75 * (1 - away) + (1 - near) * 7 + away * 13 - i * 0.3 * away;
          const at = k.canal(lane, ahead);
          const q = r * 1.5 * (1 - fade);
          if (q < 0.02) return;
          w.shadow(at, q); w.shadow(at, q * 0.8); w.shadow(at, q * 0.6);
        });
        if (k.o === 0) {
          const up = k.pr(3.3, 0.7);
          const f = k.canal(0.15, -4.15);
          for (let i = 0; i < 12; i++) { const p = (k.r * 0.9 + rnd(i)) % 1; if (k.r > 0.8 && k.r < 4) w.lump(M.move(f, (rnd(i, 1) - 0.5) * 0.5, 0.01, (rnd(i, 2) - 0.5) * 0.5), [0, 0, 0], [0.035 * p, 0.028 * p, 0.035 * p], [0.62, 0.8, 0.78]); }
          if (up) { w.duck(M.size(M.rz(M.ry(M.move(f, 0, -0.3 + up * 0.3 + Math.sin(k.r * 3) * 0.012, 0), 0.5 + k.r * 0.2), Math.sin(k.r * 4) * 0.12), 1.35)); }
          if (k.r > 0.6) w.ripple(f, 0.9);
        }
        w.focus(M.point(k.canal(Math.sin(swim) * 1.2, -2.2 + Math.cos(swim) * 1.7), 0, 0, 0));
      },
    },

    // A few ducks, and never enough of them. Outcome 1: no one took any.
    duckling: {
      in: 'alcove',
      draw(w, k) {
        const count = k.prize || 1, size = 2.7 - Math.min(count - 1, 3) * 0.22;
        const places = [[0, 0], [-0.62, 0.42], [0.6, 0.5], [-0.05, 0.95], [0.75, -0.2]];
        let mid = null;
        for (let i = 0; i < count; i++) {
          const out = smooth((k.t - 0.6 - i * 0.45) / 4) * (k.o === 1 ? 1 - k.pr(0.4 + i * 0.2, 4) : 1);
          const [x, z] = places[i % 5];
          const f = M.move(k.alcove(), -k.side * 0.55 * out + x * (0.6 + 0.4 * out), Math.sin(k.t * 1.7 + i * 2) * 0.015, 1.0 - 1.75 * out + z);
          mid = mid || [f[12], f[13], f[14]];
          w.catchable(k, i, f, M.ry(f, k.side * 0.5 + Math.sin(k.t * 0.6 + i * 1.9) * 0.5), size);
          w.ripple(f, 0.75);
        }
        w.light([mid[0] - k.side * 0.3, 1.5, mid[2] - 0.7], [1, 0.88, 0.6], 0.35 + 0.75 * smooth((k.t - 0.6) / 4));
        const first = k.o === 0 && k.r > 0.4 && k.heroes[0];
        w.focus(first ? first.at : [mid[0], 0.3, mid[2]]);
      },
    },

    // Warm bubbles all around. Then, all at once, none.
    bubbles: {
      in: 'canal',
      draw(w, k) {
        const on = k.o >= 0 && k.r > 3.4 ? 0 : smooth((k.t - 0.5) / 3.5);
        foam(w, k, 420, on * (1 - k.gone));
        for (const s of w.spots) s.shake = Math.max(s.shake, 0.3 * on);
        w.light(M.point(k.canal(0, -3), 0, 0.25, 0), [0.4, 0.95, 0.9], 0.55 * on);
        if (k.o >= 0 && !on) w.ripple(k.canal(0, -3), 1.6);
      },
    },

    // Somebody has clawed a few tiles off the wall. Outcome 0: one more comes loose.
    tiles: {
      in: 'alcove',
      draw(w, k) {
        const T = 0.34, wall = k.side * 3.75; // the canal's own tile grid
        const first = Math.floor(wall / T);
        const cell = (c, r) => M.move(k.wall(), (first + c + 0.5) * T - wall, (r + 0.5) * T, 0);
        const plaster = [0.25, 0.21, 0.16], glaze = [0.6, 0.63, 0.52], band = [0.13, 0.26, 0.34];
        const holes = [[-2, 2], [-1, 1], [-1, 2], [-1, 3], [0, 2], [0, 3], [1, 1], [1, 2], [2, 3]];
        holes.forEach(([c, r], i) => {
          const f = cell(c, r);
          w.box(f, 0, 0, 0.02, T, T, 0.02, plaster.map((v) => v * (0.85 + rnd(i) * 0.3)));
          w.box(f, 0, T / 2 - 0.012, 0.006, T, 0.024, 0.012, [0.05, 0.045, 0.04]); // the shadow of the edge above
          for (let j = 0; j < 5; j++) w.lump(f, [(rnd(i, j) - 0.5) * 0.28, (rnd(i, j + 9) - 0.5) * 0.28, 0.012], [0.02 + rnd(i, j + 3) * 0.03, 0.015 + rnd(i, j + 5) * 0.02, 0.006], plaster.map((v) => v * (j % 2 ? 1.35 : 0.6)));
          if (i % 2) { // what the glue would not give up
            const s = i % 4 === 1 ? 1 : -1;
            w.box(M.rz(M.move(f, s * 0.11, -0.12, 0), s * (0.35 + rnd(i, 2) * 0.4)), 0, 0, 0.004, 0.11, 0.07, 0.014, r === 1 ? band : glaze);
          }
        });
        // four fingers at a time, always downwards, over plaster and glaze alike
        const claw = (c, r, lean, length, seed) => {
          for (let i = 0; i < 4; i++) {
            const l = length * (0.5 + rnd(seed, i) * 0.6);
            const f = M.rz(M.move(cell(c, r), (i - 1.5) * 0.075, -l / 2 - rnd(seed, i + 9) * 0.14, 0), lean + (rnd(seed, i + 5) - 0.5) * 0.12);
            w.box(f, 0, 0, -0.004, 0.024, l, 0.008, [0.05, 0.032, 0.026]);
          }
        };
        claw(-1.5, 3.2, 0.3, 0.8, 1); claw(-0.4, 3.45, -0.22, 1.0, 2); claw(0.6, 3.3, 0.34, 0.75, 3); claw(1.7, 3.4, -0.3, 0.85, 4);

        const t = k.o === 0 ? Math.max(0, k.r - 0.9) : 0; // the loose one lets go
        const y = -4.2 * t * t;
        const lip = cell(1, 2);
        if (y > -1.2) w.box(M.rx(M.rz(M.move(lip, 0.02, -0.02 + y, -0.03 - t * 0.35), 0.16 + (k.o === 0 ? k.pr(0.3, 0.5) * 0.25 : 0)), -t * 5), 0, 0, 0, 0.32, 0.32, 0.03, glaze);
        else if (k.r < 3.6) w.ripple(M.move(k.wall(), lip[12] - k.wall()[12], 0, -0.3), 0.3 + (k.r - 1.3) * 0.5);
        w.ripple(M.move(k.wall(), 0, 0, -0.5), 0.9);
        if (k.o === 0) w.power(1 - 0.35 * k.pr(1.4, 1.4));
        w.light(M.point(k.wall(), -k.side * 0.7, 1.45, -1.3), [0.95, 0.92, 0.75], 0.85);
        w.focus(M.point(k.wall(), 0, 0.85, 0));
      },
    },

    // A ventilation grille with ribbons tied to it. Outcome 0: the draught stops, then turns inwards.
    vent: {
      in: 'alcove',
      draw(w, k) {
        const f = M.size(M.move(k.wall(), 0, 1.15, 0), 0.6);
        const metal = [0.4, 0.42, 0.38], dull = [0.27, 0.28, 0.25];
        w.box(f, 0, 0, -0.03, 1.66, 0.86, 0.02, [0.004, 0.005, 0.005]);
        for (const s of [-1, 1]) {
          w.box(f, s * 0.87, 0, -0.1, 0.12, 1.06, 0.16, metal);
          w.box(f, 0, s * 0.48, -0.1, 1.86, 0.12, 0.16, metal);
          for (const u of [-1, 1]) w.lump(f, [s * 0.87, u * 0.48, -0.185], [0.02, 0.02, 0.01], [0.12, 0.1, 0.07]); // screws
          w.rod(f, [s * 0.8, -0.54, -0.182], [s * 0.8 + 0.01, -0.54 - 0.24 - 0.1 * s, -0.03], 0.012, [0.2, 0.11, 0.05]); // rust, running down
        }
        for (let i = 0; i < 7; i++) { // louvres; one of them has been bent from inside
          const bent = i === 4;
          const g = M.rx(M.move(f, 0, -0.36 + i * 0.12, -0.1), 0.6);
          if (!bent) w.box(g, 0, 0, 0, 1.64, 0.018, 0.1, dull);
          else for (const s of [-1, 1]) w.box(M.rz(M.move(g, s * 0.41, -0.035, -0.03), s * 0.1), 0, 0, 0, 0.83, 0.018, 0.1, dull);
        }
        const limp = k.o === 0 ? k.pr(0.4, 0.7) : 0, inward = k.o === 0 ? k.pr(2.3, 1.1) : 0;
        const blow = (1 - limp) * 0.95 - inward * 0.42;
        for (let n = 0; n < 5; n++) {
          let last = [-0.62 + n * 0.31, 0.24 - (n % 2) * 0.12, -0.18];
          for (let j = 1; j <= 8; j++) {
            const flap = Math.sin(k.t * (7 + n) - j * 0.9 + n * 2) * 0.05 * (1 - limp) * (j / 8);
            const next = [last[0] + flap * 0.5, last[1] - 0.062 * (1 - 0.75 * Math.abs(blow)) + flap * 0.35, Math.min(-0.13, last[2] - 0.062 * blow)];
            w.rod(f, last, next, 0.011, n % 2 ? [0.55, 0.16, 0.12] : [0.66, 0.62, 0.5]);
            last = next;
          }
        }
        w.ripple(M.move(k.wall(), 0, 0, -0.5), 0.75 + 0.25 * (1 - limp));
        if (k.o === 0) w.power(1 - 0.6 * k.pr(0.8, 2.2) * (1 - k.pr(4.4, 1)));
        w.light(M.point(k.wall(), -k.side * 0.5, 1.6, -1.1), [0.75, 0.82, 0.7], 0.9);
        w.focus(M.point(f, 0, 0, 0));
      },
    },
    chair: quiet('lifeguard'),

    // Four showers, running for nobody. Outcome 0: one stream parts around someone who cannot be seen.
    // Outcome 1: they are turned off, except for the one that has no tap.
    showers: {
      in: 'alcove',
      draw(w, k) {
        const f = M.move(k.wall(), 0, 0, 0);
        const chrome = [0.46, 0.5, 0.5], water = [0.62, 0.82, 0.84];
        const someone = k.o === 0 ? k.pr(1.2, 1) : 0;
        w.rod(f, [-1.4, 0.72, -0.07], [1.4, 0.72, -0.07], 0.034, chrome);
        for (let i = 0; i < 4; i++) {
          const x = -1.05 + i * 0.7, z = -0.62;
          const off = k.o === 1 && i < 3 ? k.pr(0.5 + i * 0.75, 0.3) : 0;
          w.rod(f, [x, 0.72, -0.07], [x, 1.9, -0.2], 0.026, chrome);
          w.lump(f, [x, 1.9, -0.2], [0.034, 0.034, 0.034], chrome);
          w.rod(f, [x, 1.9, -0.2], [x, 1.98, z + 0.03], 0.026, chrome);
          w.rod(f, [x, 1.99, z], [x, 1.93, z], 0.05, chrome);
          w.rod(f, [x, 1.94, z], [x, 1.9, z], 0.125, chrome);
          w.lump(f, [x, 1.895, z], [0.112, 0.012, 0.112], [0.08, 0.09, 0.09]);
          if (i < 3) { // the taps
            const g = M.rz(M.move(f, x, 0.98, -0.16), off * 2.4 + i);
            w.lump(g, [0, 0, 0.03], [0.045, 0.045, 0.05], chrome);
            for (const a of [0, Math.PI / 2]) w.rod(M.rz(g, a), [-0.085, 0, -0.02], [0.085, 0, -0.02], 0.017, [0.5, 0.12, 0.09]);
          }
          const body = i === 2 ? someone : 0;
          if (off < 1) for (let j = 0; j < 14; j++) {
            const a = j * 2.4, r = 0.03 + 0.075 * Math.sqrt(rnd(j, i));
            const p = [x + Math.cos(a) * r, 1.89, z + Math.sin(a) * r];
            const low = [x + Math.cos(a) * r * 2.1, 0, z + Math.sin(a) * r * 2.1];
            const mix = (q, h) => q.map((v, n) => v + (h[n] - v) * body);
            const line = (y) => { const u = 1 - y / 1.89; return [p[0] + (low[0] - p[0]) * u, y, p[2] + (low[2] - p[2]) * u]; };
            const path = !body ? [p, low] : [p, // over the crown of a head, off the shoulders, and straight down
              mix(line(1.56), [x + Math.cos(a) * 0.05, 1.6, z + Math.sin(a) * 0.05]),
              mix(line(1.42), [x + Math.cos(a) * 0.13, 1.46, z + Math.sin(a) * 0.13]),
              mix(line(1.24), [x + Math.cos(a) * 0.15, 1.29, z + Math.sin(a) * 0.12]),
              mix(line(1.12), [x + Math.cos(a) * 0.29, 1.17, z + Math.sin(a) * 0.17]),
              mix(low, [x + Math.cos(a) * 0.31, 0, z + Math.sin(a) * 0.18])];
            const thin = 0.0075 * (1 - off) * (0.8 + 0.4 * Math.sin(k.t * 23 + j * 3));
            for (let n = 1; n < path.length; n++) w.rod(f, path[n - 1], path[n], thin, water, { emit: 0.16, only: j % 2 ? 'world' : undefined });
            const u = (k.t * 2.1 + rnd(j, i + 9)) % 1, s = path[path.length - 2], e = path[path.length - 1]; // beads, falling
            w.lump(f, [0, 1, 2].map((n) => s[n] + (e[n] - s[n]) * u * u), [0.012, 0.045, 0.012], [0.85, 0.97, 1], { emit: 0.35 * (1 - off), only: 'world' });
            if (j % 2) { const h = (k.t * 3.1 + rnd(j, i)) % 1; w.lump(f, [low[0] + (rnd(j, 4) - 0.5) * 0.4 * h, Math.sin(h * Math.PI) * 0.1 * (1 - off), low[2] - h * 0.12], [0.014, 0.014, 0.014], [0.85, 0.97, 1], { emit: 0.25, only: 'world' }); }
          } else if ((k.t + i * 0.4) % 1.3 < 0.45) { const h = ((k.t + i * 0.4) % 1.3) / 0.45; w.lump(f, [x, 1.88 * (1 - h * h), z], [0.014, 0.022, 0.014], water, { emit: 0.2 }); }
          w.ripple(M.move(f, x, 0, z), 0.62 * (1 - off * 0.6) + body * 0.15);
        }
        if (k.o >= 0) w.power(1 - 0.35 * k.pr(1, 1.5));
        w.light(M.point(f, -k.side * 0.5, 1.5, -1.5), [0.8, 0.95, 0.95], 0.95);
        w.focus(M.point(f, someone ? 0.35 : 0, 1.3, -0.6));
      },
    },

    // No running. Outcome 0: the figure on the sign has stopped, and stands facing us.
    sign: {
      in: 'alcove',
      draw(w, k) {
        const halt = k.o === 0 ? k.pr(0.9, 0.35) : 0; // it does not stop gradually
        const f = M.rz(M.move(k.wall(), 0, 1.12, -0.1), 0.035 * k.side + (k.o === 0 ? Math.sin(k.r * 9) * 0.03 * Math.exp(-k.r * 1.5) : 0));
        w.box(f, 0, 0, 0, 1.42, 1.42, 0.035, [0.74, 0.73, 0.64]);
        for (const s of [-1, 1]) for (const u of [-1, 1]) {
          w.lump(f, [s * 0.63, u * 0.63, -0.02], [0.03, 0.03, 0.014], [0.25, 0.2, 0.15]);
          w.rod(f, [s * 0.63, u * 0.63 - 0.03, -0.019], [s * 0.635, u * 0.63 - 0.12 - 0.08 * rnd(s + 2, u + 2), -0.019], 0.007, [0.4, 0.22, 0.11]); // rust
        }
        const run = { head: [0.13, 0.31], neck: [0.09, 0.2], hip: [-0.05, -0.05], arms: [[0.24, 0.07, 0.35, 0.17], [-0.07, 0.11, -0.2, 0.0]], legs: [[0.13, -0.1, 0.09, -0.32], [-0.15, -0.2, -0.36, -0.19]] };
        const stand = { head: [0, 0.31], neck: [0, 0.2], hip: [0, -0.07], arms: [[0.1, 0.05, 0.11, -0.12], [-0.1, 0.05, -0.11, -0.12]], legs: [[0.055, -0.21, 0.055, -0.38], [-0.055, -0.21, -0.055, -0.38]] };
        const at = (a, b) => a.map((v, i) => v + (b[i] - v) * halt);
        const INK = [0.025, 0.028, 0.03], Z = -0.045;
        const bar = (a, b, r) => w.rod(f, [a[0], a[1], Z], [b[0], b[1], Z], r, INK);
        const dot = (a, r) => w.lump(f, [a[0], a[1], Z], [r, r, 0.03], INK);
        const neck = at(run.neck, stand.neck), hip = at(run.hip, stand.hip);
        dot(at(run.head, stand.head), 0.078);
        bar(neck, hip, 0.058); dot(neck, 0.058); dot(hip, 0.058);
        for (const [set, base, r] of [['arms', neck, 0.03], ['legs', hip, 0.04]]) for (const i of [0, 1]) {
          const q = at(run[set][i], stand[set][i]);
          bar(base, q, r); dot(q, r); bar(q, q.slice(2), r); dot(q.slice(2), r);
        }
        const red = [0.62, 0.045, 0.035];
        w.put('hoop', M.size(M.rx(M.move(f, 0, 0, -0.03), Math.PI / 2), 0.56, 0.35, 0.56), { a: red });
        const drop = k.o === 0 ? Math.max(0, k.r - 1.5) : 0; // the bar that forbade it comes off
        const y = -4.4 * drop * drop;
        if (y > -1.6) { const g = M.rz(M.move(f, 0, y, -0.06 - drop * 0.4), Math.PI / 4 + drop * 1.6); w.box(g, 0, 0, 0, 0.075, 1.1, 0.03, red); }
        else if (k.r < 4.4) w.ripple(M.move(k.wall(), 0, 0, -0.45), 0.35 + (k.r - 2.1) * 0.45);
        w.ripple(M.move(k.wall(), 0, 0, -0.5), 0.9);
        if (k.o === 0) w.power(1 - 0.45 * k.pr(0.9, 0.2) * (1 - k.pr(1.3, 0.5)));
        w.light(M.point(f, -k.side * 0.6, 0.5, -1.3), [1, 0.96, 0.82], 0.85);
        w.focus(M.point(f, 0, 0, 0));
      },
    },

    // A float with nobody in it.
    float: {
      in: 'alcove',
      draw(w, k) {
        const come = k.o === 1 ? k.pr(0.8, 4.6) : 0;
        const base = M.move(k.alcove(), -k.side * (0.45 + come * 0.55), 0, -0.55 - come * 1.1);
        let f = M.move(base, 0, Math.sin(k.t * 1.1) * 0.015, 0);
        f = M.rx(M.rz(f, Math.sin(k.t * 0.8) * 0.04), Math.sin(k.t * 0.7) * 0.03);
        f = M.size(M.ry(f, k.t * 0.12), 1.25);
        w.put('ring', M.move(f, 0, 0.05, 0), { a: [0.42, 0.5, 0.48] });
        w.shadow(base, 0.95);
        w.ripple(base, 0.95);
        w.light(M.point(k.alcove(), -k.side * 0.6, 1.8, -0.9), [0.85, 0.95, 0.85], 0.75);
        w.focus(M.point(base, 0, 0.4, 0));
      },
    },
  });

  Object.assign(S, {
    // A children's slide: a yellow pipe in the wall. Outcome 0: someone goes in, float and all.
    slide: {
      in: 'alcove',
      draw(w, k) {
        // A round opening in the tiles at the end of the alcove, just above the water; only its rim stands proud of the wall.
        const R = 0.74;
        const f = M.move(k.wall(), 0, 0.8, 0);
        // The pipe itself is cut into the wall by the canal's shader; the same curve is in pipeAt there.
        const lean = k.side * 0.45;
        w.stage.mouth = { at: M.point(f, 0, 0, 0), r: R, lean };
        const inside = (s) => [f[12] + (lean * s * s) / (s + 0.8), f[13] - 0.42 * Math.max(0, s - 0.7) ** 2, f[14] + s];
        w.put('hoop', M.size(M.rx(M.move(f, 0, 0, -0.02), Math.PI / 2), R * 1.08, 1.0, R * 1.08), { a: [0.74, 0.53, 0.08] }); // the rim
        for (let i = 0; i < 10; i++) { const a = (i + 0.5) * Math.PI / 5; w.lump(f, [Math.cos(a) * R * 1.08, Math.sin(a) * R * 1.08, -0.1], [0.018, 0.018, 0.012], [0.3, 0.3, 0.27]); }

        w.ripple(M.move(f, 0, -0.8, -0.45), 0.8);
        const h = k.o === 0 ? k.heroes[0] : null;
        const into = h ? k.pr(0.5, 1.8) : 0, down = h ? clamp((k.r - 2.2) / 1.9) ** 1.5 : 0;
        if (into) {
          { // and that is the last we see of them until the end
            const mouth = M.point(f, 0, -0.55, -0.6);
            const s = down * 3.3, a = inside(s);
            a[1] -= 0.52;
            const start = Math.min(1, down * 8);
            const at = [0, 1, 2].map((i) => { const m = h.at[i] + (mouth[i] - h.at[i]) * into; return m + (a[i] - m) * start; });
            const turn = Math.atan2(h.m[8], h.m[10]);
            h.m = M.rx(M.ry(M.move(M.id(), at[0], at[1] + Math.sin(into * Math.PI) * 0.4, at[2]), turn + into * (k.side * 0.35 * down - turn)), -0.25 * Math.sin(into * Math.PI) + Math.atan(0.84 * Math.max(0, s - 0.7)) * 0.8);
            h.shake = Math.max(h.shake, 0.6 * into * (1 - down));
            h.hidden = down > 0.99;
          }
          w.power(1 - 0.4 * smooth(clamp((k.r - 3) / 0.6) * (1 - clamp((k.r - 4.8) / 0.8))));
        }
        w.light(M.point(f, -k.side * 0.35, 1.0, -1.15), [1, 0.9, 0.66], 0.95); // inside the alcove, so that its walls are seen
        w.focus(M.point(f, 0, 0, 0));
      },
    },
  });

  // Something adrift in the alcove, coming a little closer once it has been read.
  const adrift = (k, come) => M.move(k.alcove(), -k.side * (0.05 + come * 0.6), 0, -0.45 - come * 0.9);


  Object.assign(S, {
    // A foam noodle, moving a little more than the water does. Outcome 0: it straightens, pointing at us.
    noodle: {
      in: 'alcove',
      draw(w, k) {
        const still = k.o === 0 ? k.pr(0.6, 3) : 0;
        const f = M.ry(adrift(k, 0), k.side * 0.35 * (1 - still) - k.side * 0.42 * still);
        const pts = Array.from({ length: 25 }, (_, i) => {
          const u = i / 24 - 0.5, a = u * 6 + k.t * 0.7;
          const curl = 0.34 * (1 - still);
          return [u * 2.3 * (1 - still) + 0.05 * still, 0.045 + Math.sin(a * 1.3) * 0.015, Math.sin(a) * curl - u * 2.3 * still];
        });
        for (let i = 1; i < pts.length; i++) { w.rod(f, pts[i - 1], pts[i], 0.075, [0.78, 0.2, 0.36]); w.lump(f, pts[i], [0.075, 0.075, 0.075], [0.78, 0.2, 0.36]); }

        for (const i of [2, 12, 22]) w.ripple(M.move(f, ...pts[i]), 0.6);
        w.light(M.point(k.alcove(), -k.side * 0.6, 1.8, -0.9), [0.9, 0.95, 0.85], 0.85);
        w.focus(M.point(f, 0, 0.2, 0));
      },
    },

    // An air mattress. Outcome 0: it sags, as if someone had lain down.
    lilo: {
      in: 'alcove',
      draw(w, k) {
        const lie = k.o === 0 ? k.pr(0.7, 2.2) : 0;
        const f = M.rz(M.ry(M.move(adrift(k, 0), 0, Math.sin(k.t * 1.1) * 0.015, 0), k.side * 0.9 + k.t * 0.03), Math.sin(k.t * 0.8) * 0.03);
        for (let i = 0; i < 6; i++) {
          const x = (i - 2.5) * 0.17, c = i % 2 ? [0.78, 0.76, 0.68] : [0.1, 0.34, 0.5];
          const dip = lie * 0.1 * Math.cos((i - 2.5) * 0.55);
          for (let j = 0; j < 8; j++) { // each chamber in segments, so that a weight can press it down
            const z = -0.95 + j * 0.25, low = dip * Math.exp(-((j - 3.6) ** 2) / 7);
            const z2 = z + 0.25, low2 = dip * Math.exp(-((j - 2.6) ** 2) / 7);
            w.rod(f, [x, 0.08 - low, z], [x, 0.08 - low2, z2], 0.095, c);
            w.lump(f, [x, 0.08 - low, z], [0.095, 0.095, 0.095], c);
          }
        }
        w.box(f, 0, 0.17, 1.0, 1.0, 0.13, 0.3, [0.1, 0.34, 0.5]); // pillow

        w.shadow(f, 1.25);
        w.ripple(f, 1.3 + lie * 0.3);
        if (lie) w.power(1 - 0.35 * lie);
        w.light(M.point(k.alcove(), -k.side * 0.5, 1.9, -0.9), [0.9, 0.95, 0.85], 0.85);
        w.focus(M.point(f, 0, 0.2, 0));
      },
    },

    // A beach ball, turning by itself. Outcome 0: it comes to us against the current, and stops.
    ball: {
      in: 'alcove',
      draw(w, k) {
        const come = k.o === 0 ? k.pr(0.5, 3.6) : 0;
        const f = M.move(adrift(k, come), 0, 0.33 + Math.sin(k.t * 1.3) * 0.02, 0);
        const roll = k.o === 0 ? k.t - k.r + 3 * smooth(k.r / 4) : k.t;
        const b = M.rx(M.rz(M.ry(f, roll * 0.5), 0.5), roll * 0.22);
        w.put('beach', M.size(b, 0.5));
        w.lump(b, [0, 0.495, 0], [0.05, 0.02, 0.05], [0.7, 0.68, 0.6]);

        w.shadow(M.move(f, 0, -0.33, 0), 0.75);
        w.ripple(f, 0.95);
        w.light(M.point(k.alcove(), -k.side * 0.6, 1.8, -1), [0.95, 0.95, 0.85], 0.85);
        w.focus(M.point(f, 0, 0, 0));
      },
    },

    // An inflatable duck, far too large. Outcome 0: it bows over us. Outcome 1: the air goes out of it.
    bigduck: {
      in: 'alcove',
      draw(w, k) {
        const bow = k.o === 0 ? k.pr(0.6, 2.6) : 0;
        const limp = k.o === 1 ? k.pr(0.7, 4) : 0;
        const breath = 1 + Math.sin(k.t * 1.1) * 0.018 * (1 - limp);
        const quake = limp && limp < 1 ? Math.sin(k.t * 46) * 0.012 : 0;
        let f = M.move(k.alcove(), -k.side * 0.15 * bow, -0.14 + Math.sin(k.t * 0.8) * 0.02, 0.25 - 0.5 * bow);
        f = M.rz(M.rx(M.ry(f, -k.side * 0.1 + Math.sin(k.t * 0.3) * 0.05), -0.3 * bow), quake + 0.12 * limp);
        w.put('duck', M.size(f, 9.6 * breath * (1 + limp * 0.22), 10.4 * breath * (1 - limp * 0.84), 9.6 * (1 + limp * 0.14)));
        w.lump(f, [k.side * -0.62, 0.62 * (1 - limp * 0.8), 0.35], [0.06, 0.06, 0.05], [0.8, 0.78, 0.7]); // the plug
        if (k.o === 1) w.lump(f, [k.side * (-0.62 - 0.5 * k.pr(0.4, 0.6)), 0.62 * (1 - k.pr(0.4, 0.6)), 0.1], [0.05, 0.05, 0.05], [0.8, 0.78, 0.7]);
        if (limp && limp < 1) for (let i = 0; i < 14; i++) { const u = (k.r * 1.5 + rnd(i)) % 1; w.lump(f, [k.side * (-0.7 - u * 0.9), 0.5 + (rnd(i, 1) - 0.5) * u, 0.2 - u * 0.6], [0.03 * (1 - u), 0.03 * (1 - u), 0.03 * (1 - u)], [0.8, 0.9, 0.88], { only: 'world' }); }
        w.ripple(k.alcove(), 1.7);
        w.shadow(k.alcove(), 1.5);
        w.power(1 - 0.35 * bow);
        w.light(M.point(k.alcove(), -k.side * 0.9, 2.3 - bow * 0.6, -1.5), [1, 0.92, 0.7], 1.2);
        w.focus(M.point(f, 0, 1.5 * (1 - limp * 0.8), -0.5));
      },
    },

    // An inflatable clown, weighted at the bottom: it rocks, and it always comes upright again.
    // Outcome 0: they laughed, and it goes on for longer than they do. 1: it stops dead, and blinks.
    clown: {
      in: 'alcove',
      draw(w, k) {
        const laugh = k.o === 0 ? k.pr(0.4, 0.5) * (1 - k.pr(5, 1)) : 0;
        const still = k.o === 1 ? k.pr(0.3, 0.12) : 0; // not gradually
        const sway = 1 - still;
        let f = M.move(k.alcove(), -k.side * 0.35, Math.sin(k.t * 1.2) * 0.02 * sway - 0.04, -0.15);
        w.ripple(f, 1.35 + laugh * 0.4);
        w.shadow(f, 1.1);
        f = M.ry(f, Math.sin(k.t * 0.37) * 0.22 * sway * (1 - laugh) + k.side * 0.9 * k.gone); // and watches us go
        f = M.rz(M.rx(f, (Math.sin(k.t * 0.9) * 0.07 * (1 - laugh) - laugh * (0.16 + 0.12 * Math.sin(k.t * 11))) * sway), (Math.sin(k.t * 1.25) * 0.11 * (1 - laugh) + laugh * Math.sin(k.t * 5.5) * 0.1) * sway);
        const puff = 1 + laugh * 0.025 * Math.sin(k.t * 22);
        const g = M.size(f, 0.92 * puff, 0.92 / puff, 0.92 * puff);
        w.put('clown', g);
        const me = w.spots.length ? w.spots[Math.floor(k.t / 2.6) % w.spots.length].at : [f[12], 0, f[14] - 4]; // it looks at each of us in turn
        const lid = still ? smooth(1 - Math.abs(k.r - 2.6) / 0.16) : 0;
        for (const s of [-1, 1]) {
          const e = M.move(g, s * 0.175, 1.86, -0.4);
          const yaw = Math.max(-0.6, Math.min(0.6, Math.atan2(e[12] - me[0], e[14] - me[2]) - Math.atan2(g[8], g[10])));
          w.put('eyeball', M.size(M.rx(M.ry(e, yaw), -0.22), 0.105, 0.13 * Math.max(0.08, 1 - lid), 0.105), { emit: 0.1 });
        }
        w.power(1 - 0.3 * laugh - 0.3 * still);
        w.light(M.point(k.alcove(), -k.side * 0.9, 1.9, -1.55), [1, 0.9, 0.72], 1.25);
        w.focus(M.point(f, 0, 1.6, -0.3));
      },
    },


  });

  LR.sceneNames = Object.keys(S);
})();
