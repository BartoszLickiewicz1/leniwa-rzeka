// Everyone and everything in the canal: the people in their floats, and the encounters.
//
// An encounter is a place we come to rest beside. It arrives as part of the scenery, waits
// during the vote, plays the outcome of the winning option, and is then left behind.
window.LR = window.LR || {};

(() => {
  const M = LR.M;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const jerk = (x, steps) => Math.floor(x * steps) / steps; // stop-motion
  const pulse = (x, centre, width) => clamp(1 - Math.abs(x - centre) / width);
  const rgb = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.5);
  const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  const SKIN = ['#d9b094', '#96664b', '#e6c4aa', '#6f4a35', '#c79a7c', '#ecd0b8', '#b07d5e', '#7e543f'].map(rgb);
  const HAIR = ['#3a2a20', '#1c1714', '#80593a', '#241c18', '#a59b90', '#5a3a2a', '#c6d0ca', '#75503a'].map(rgb);
  const SUIT = ['#2f4a63', '#8a3f33', '#2d3566', '#3f6b52', '#7a3350', '#2f6468', '#a07a35', '#574070'].map(rgb); // bathing suits
  const DEAD = [0.62, 0.68, 0.58];
  const DARK = [0.07, 0.08, 0.07];
  const STEEL = [0.32, 0.37, 0.35];

  // ---------- encounters ----------
  // k: { t: seconds since it began, r: since the outcome (-1 before), o: winning option (-1 before),
  //      pr(delay, length): outcome progress 0..1, side: -1 | 1, gone: 0..1 while being left behind,
  //      wall(): frame on the alcove's far wall, alcove(): frame standing in it, canal(lane, ahead) }
  // w is the world: its drawing helpers are below.

  const scenes = {
    figure: {
      in: 'canal', yaw: -0.05,
      draw(w, k) {
        const turn = k.o === 2 ? jerk(k.pr(0.5, 1.5), 7) : 0;
        const rush = k.o === 2 ? k.pr(2.7, 0.35) * 1.7 : 0;
        const sink = (k.o === 1 ? k.pr(0.3, 3.2) * 0.75 : 0) + k.gone * 1.2;
        const f = M.ry(k.canal(-1.05 + rush * 0.55, 0.1 - rush), Math.PI * (1 - turn));
        const body = M.move(f, 0, (w.spots.length > 4 ? -0.05 : -0.3) - sink + rush * 0.12 + Math.sin(k.t * 0.9) * 0.012, 0);
        w.put('torso', M.size(body, 1.3), { a: [0.13, 0.15, 0.13], b: DEAD });
        w.put(k.o === 2 && k.pr(2.2, 0.1) ? 'ghoulOpen' : 'ghoul', M.rz(M.size(M.move(body, 0, 0.88, 0), 1.5), k.o === 2 ? Math.sin(k.r * 34) * 0.05 * pulse(k.r, 1.4, 1) : 0.06));
        for (const s of [-1, 1]) w.reach(body, [s * 0.23, 0.62, 0], [s * 0.4, 0.42, -0.12 - rush * 0.12], [s * (0.36 - rush * 0.06), 0.3 + rush * 0.3, -0.35 - rush * 0.25], { curl: 0, size: 1.6 });
        w.ripple(f, 1.1 + turn);
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + k.t * 0.16;
          if (k.o === 0 && k.pr(0.2 + i * 0.13, 0.05)) continue;
          w.duck(M.ry(k.canal(-1.05 + Math.cos(a) * 0.8, 0.1 + Math.sin(a) * 0.75), a * 1.3));
        }
        if (k.o === 0) w.hands(k, 0.9);
        w.light(M.point(k.canal(-1.05 + rush * 0.55, 0.1 - rush), 0.6, 1.5, -0.9), [0.75, 0.9, 0.8], 0.8 + turn * 0.7);
        w.focus(M.point(f, 0, 0.7, 0));
      },
    },

    blink: {
      in: 'canal',
      beats: [2.1, 3.6, 4.9, 6.5, 7.8, 9.0, 10.4, 11.7],
      draw(w, k) {
        const n = this.beats.filter((b) => k.t > b).length;
        const blackout = k.o < 0 ? Math.max(...this.beats.map((b) => smooth(pulse(k.t, b, 0.4) * 1.8))) : 0;
        const poses = [[0.5, 0], [-0.55, 0.2], [0.3, 0.5], [-0.35, 0.9], [0.2, 0.3], [-0.15, 0.7], [0.3, 0.4], [0, 0.8], [0, 0.6]];
        const [lane, lift] = poses[Math.min(n, 8)];
        let ahead = 6 - n * 0.85;
        if (k.o === 0) {
          const near = k.pr(0.8, 0.01);
          ahead = near ? -1.2 : ahead;
          w.power(1 - Math.max(smooth(pulse(k.r, 0.8, 0.4) * 1.8), smooth(pulse(k.r, 3.4, 0.4) * 1.8)));
          if (k.r < 3.4) w.tall(k.canal(near ? 0.05 : lane, ahead), { lift: near ? 0.35 : lift, head: near ? 'ghoulOpen' : 'ghoul', tilt: near ? 0.35 : 0.1, reach: near ? 0.8 : 0 });
          if (near && k.r < 3.4) { w.light(M.point(k.canal(0, ahead), 0.5, 1.5, -1.6), [0.8, 0.95, 0.85], 0.8); w.view(0, 0.07, 1.55); }
        } else if (k.o === 1) { // eyes shut
          const shut = k.pr(0.2, 0.4) * (1 - k.pr(5, 0.5));
          w.power(1 - shut);
          for (let i = 0; i < 9; i++) if (k.pr(1.1 + i * 0.3, 0.1) && k.r < 5) w.watcher(k.canal(-1.9 + ((i * 1.37) % 3.8), -2.6 + ((i * 1.9) % 6)), -0.75 + ((i * 0.31) % 0.6));
          w.light(M.point(k.canal(0, -1), 0, 1.4, 0), [0.45, 0.6, 0.52], 6 * k.pr(1.4, 2) * shut);
        } else {
          w.power(1 - blackout);
          w.tall(k.canal(lane, ahead), { lift, tilt: n % 2 ? 0.25 : -0.12, reach: n > 4 ? 0.5 : 0 });
        }
        w.focus(M.point(k.canal(0, Math.max(0, ahead)), 0, 1.4, 0));
      },
    },

    lifeguard: {
      in: 'alcove',
      draw(w, k) {
        const f = k.calm ? M.ry(k.alcove(), Math.sin(k.t * 0.2) * 0.04 + (k.o === 1 ? k.pr(0.6, 4) * k.side * 1.15 : 0)) : k.alcove();
        const wood = [0.62, 0.62, 0.56];
        for (const s of [-1, 1]) {
          w.rod(f, [s * 0.42, -0.6, -0.3], [s * 0.3, 1.5, -0.14], 0.035, wood);
          w.rod(f, [s * 0.42, -0.6, 0.42], [s * 0.3, 2.25, 0.24], 0.035, wood);
          w.rod(f, [s * 0.32, 1.72, -0.2], [s * 0.32, 1.72, 0.26], 0.028, wood);
        }
        for (let i = 0; i < 5; i++) w.rod(f, [-0.4 + i * 0.02, 0.15 + i * 0.29, -0.25 + i * 0.022], [0.4 - i * 0.02, 0.15 + i * 0.29, -0.25 + i * 0.022], 0.024, wood);
        w.box(f, 0, 1.47, 0.04, 0.68, 0.05, 0.46, wood);
        for (const y of [1.78, 1.96, 2.14]) w.box(f, 0, y, 0.25, 0.62, 0.1, 0.03, wood);
        w.ripple(f, 1);

        if (k.calm) { // nobody in it; only the whistle, still swinging
          const swing = Math.sin(k.t * 2.1) * (0.22 + (k.o === 0 ? pulse(k.r, 1.6, 1.6) * 0.5 : 0));
          const top = [-0.34, 1.98, -0.02], end = [top[0] + Math.sin(swing) * 0.1, top[1] - Math.cos(swing) * 0.62, top[2] - Math.sin(swing) * 0.6];
          w.rod(f, top, end, 0.009, [0.5, 0.06, 0.04]);
          w.lump(f, end, [0.035, 0.035, 0.05], [0.85, 0.82, 0.7]);
          if (k.o === 0) w.power(1 - 0.55 * smooth(pulse(k.r, 3, 1.4) * 2));
          w.light(M.point(k.alcove(), 0, 2.3, -1.1), [0.85, 0.85, 0.7], 0.75);
          return w.focus(M.point(f, 0, 1.6, 0));
        }
        const down = k.o === 2 ? k.pr(0.7, 1.7) : 0;
        const toward = -k.side;
        const g = M.move(f, down * toward * 0.75, -down * 0.42, -down * 0.8);
        const hip = [0, 1.62 - down * 0.62, 0.02];
        const skin = [0.62, 0.6, 0.5];
        for (const s of [-1, 1]) {
          const knee = [s * 0.13, hip[1] - 0.02 - down * 0.5, -0.36 * (1 - down) - 0.04];
          w.rod(g, [s * 0.09, hip[1], hip[2]], knee, 0.068, [0.35, 0.07, 0.05]);
          w.rod(g, knee, [s * 0.12, knee[1] - 0.5, knee[2] - 0.05 * (1 - down)], 0.047, skin);
          w.lump(g, [s * 0.12, knee[1] - 0.52, knee[2] - 0.1], [0.05, 0.035, 0.1], skin);
        }
        const chest = M.rx(M.move(g, 0, hip[1] - 0.02, 0.02), -0.05 + down * -0.12);
        w.put('torso', M.size(chest, 1.05), { a: [0.5, 0.075, 0.05], b: skin });
        const nod = k.o === 1 ? Math.sin(k.pr(0.7, 2.2) * Math.PI) * 0.5 : 0;
        w.put('blank', M.rx(M.ry(M.move(chest, 0, 0.72, 0), Math.sin(k.t * 0.35) * 0.35 * (k.o < 0 ? 1 : 0)), -nod));
        w.lump(chest, [0.02, 0.33, -0.14], [0.022, 0.022, 0.03], [0.75, 0.75, 0.7]); // whistle
        w.reachArm(chest, 1, [0.24, 0.14, -0.08], [0.2, 0.0, -0.36], skin);
        const up = k.o < 0 ? smooth((k.t - 2.8) / 1.4) : k.o === 1 ? 1 - k.pr(1.4, 1.3) : 1;
        const a = up * 2.35 - (k.o === 0 ? k.pr(0.4, 0.8) * 1.0 : 0); // hanging .. raised; then it points
        const out = k.o === 0 ? k.pr(0.4, 0.8) : 0;
        const elbow = [-0.22 - Math.sin(a) * 0.18, 0.47 - Math.cos(a) * 0.26, -0.05 - out * 0.16];
        w.reachArm(chest, -1, elbow, [elbow[0] - Math.sin(a) * 0.16, elbow[1] - Math.cos(a) * 0.28 * (1 - out * 0.7), elbow[2] - 0.04 - out * 0.26], skin, 0);
        if (k.o === 2) { w.power(1 - 0.75 * k.pr(2.2, 0.4) * (1 - k.pr(5, 0.6))); w.ripple(g, 1.2 * down + 0.01); }
        w.light(M.point(f, 0, 2.3, -1.1), [0.85, 0.85, 0.7], 0.75);
        w.focus(M.point(g, 0, 2.1 - down * 0.6, 0));
      },
    },

    intake: {
      in: 'alcove',
      draw(w, k) {
        const f = M.move(k.wall(), 0, 0.45, 0);
        w.put('disc', M.size(M.rx(M.move(f, 0, 0, 0.02), -Math.PI / 2), 1.12), { a: [0.002, 0.003, 0.003] });
        w.put('hoop', M.size(M.rx(f, Math.PI / 2), 1.2, 1.6, 1.2), { a: STEEL });
        for (let i = -4; i <= 4; i++) { const x = i * 0.25, h = Math.sqrt(1.15 * 1.15 - x * x); w.rod(f, [x, -h, -0.1], [x, h, -0.1], 0.03, [0.3, 0.27, 0.22]); }
        w.rod(f, [-1.1, 0.1, -0.13], [1.1, 0.1, -0.13], 0.03, [0.3, 0.27, 0.22]);
        w.ripple(M.move(f, 0, -0.45, -0.7), 1.6);
        w.ripple(M.move(f, -k.side * 0.8, -0.45, -1.6), 1.3);
        const pull = k.o === 2 ? k.pr(0.4, 1.6) : 0;
        for (let i = 0; i < 7; i++) { const p = clamp(pull * 1.6 - i * 0.09); if (p < 1) w.duck(M.rz(M.ry(M.move(f, (-0.75 + i * 0.25) * (1 - p), -0.45 + Math.sin(k.t * 3 + i) * 0.02, -0.26 - (i % 2) * 0.13 + p * 0.3), i * 1.7), Math.sin(k.t * 4 + i) * 0.25)); }
        if (k.o === 0) {
          const p = k.pr(0.6, 1.4) * (1 - k.pr(4.8, 0.7));
          w.reach(f, [0.13, -0.2, 0.25], [0.12, 0.05, -0.1 - 0.15 * p], [0.13 - k.side * 0.18 * p, -0.02 + Math.sin(k.r * 4) * 0.02, -0.15 - 0.72 * p], { curl: k.pr(1.8, 0.4) ? 1 : 0, size: 1.6, hide: p < 0.03 });
          w.reach(f, [-0.38, -0.3, 0.25], [-0.37, -0.1, -0.1], [-0.37, 0.12, -0.2], { curl: 1, size: 1.5, hide: !k.pr(2.3, 0.05) || p < 0.1 });
          const seen = k.pr(2.6, 0.5) * (1 - k.pr(4.8, 0.5));
          if (seen) w.put('ghoul', M.size(M.move(f, 0.38, 0.12, 0.2 - 0.12 * seen), 1.5), { c: [seen, seen, seen] });
        }
        if (k.o === 1) w.hands(k, 1.3, { just: 0, sides: [1] }); // one hand too many
        if (k.o === 2) w.hands(k, 1.3);
        w.light(M.point(f, -k.side * 0.7, 1.1, -1.3), [0.5, 0.65, 0.55], 0.8);
        w.focus(M.point(f, 0, 0, 0));
      },
    },

    telephone: {
      in: 'alcove',
      draw(w, k) {
        const ringing = k.o === 0 ? false : k.o === 1 ? k.r < 2.6 && k.t % 3 < 1.5 : k.t % 3 < 1.5;
        const sink = k.o === 2 ? k.pr(0.4, 3) * 1.6 : 0;
        const f = M.move(k.alcove(), 0, -sink, 0);
        w.box(f, 0, 0.3, 0, 0.5, 1.3, 0.5, [0.7, 0.78, 0.74], { kind: 4 });
        w.box(f, 0, 0.98, 0, 0.58, 0.06, 0.58, [0.8, 0.86, 0.82]);
        const RED = [0.55, 0.05, 0.035];
        const p = M.size(M.rz(M.move(f, 0, 1.01, 0), ringing ? Math.sin(k.t * 90) * 0.03 : 0), 1.5);
        w.put('phone', p, { a: RED });
        w.ripple(k.alcove(), 1 + (sink > 0 ? 0.6 : 0));

        let hold = null; // where the receiver is taken
        if (k.o === 0 && k.calm) { const u = k.pr(0.3, 0.9); hold = M.rz(M.move(p, -0.27 * u, 0.225 + Math.sin(u * Math.PI) * 0.15 - u * 0.5, 0.03 - u * 0.2), u * (1.45 + Math.sin(k.r * 1.9) * 0.16 * Math.max(0, 1 - k.r / 7))); }
        else if (k.o === 0) { const u = k.pr(0.3, 1.3); hold = M.rz(M.ry(M.move(p, -0.03 * u, 0.225 + u * 0.3 + Math.sin(k.r * 1.7) * 0.012 * u, 0.03 - u * 0.12), k.r * 0.5 * u), u * 1.35); }
        if (k.o === 1 && !k.calm) { // someone behind it picks up
          const show = k.pr(0.9, 1.4), u = k.pr(2.6, 0.8);
          const g = M.move(k.alcove(), k.side * 0.42, 0, 0.55);
          const lift = -1.9 + show * 1.95;
          w.tall(g, { lift, tilt: -0.3 * u * k.side, noArm: -k.side });
          const from = M.point(M.move(M.id(), k.side * 0.42 - k.side * 0.19, 1.7 + lift, 0.55), 0, 0, 0);
          const to = [-k.side * 0.05 * (1 - u) + k.side * 0.25 * u, 1.36 + u * 0.42, 0.02 + u * 0.22];
          if (show > 0.3) w.reach(k.alcove(), from, [k.side * 0.02 - 0.2 * k.side, 1.32, 0.3], to, { curl: 1, size: 1.5, c: [0.3, 0.32, 0.3] });
          hold = M.size(M.rz(M.move(k.alcove(), to[0], to[1] - 0.02, to[2] - 0.06), u * 1.3 * k.side), 1.5);
          if (!u) hold = null;
        }
        const h = hold || M.move(p, 0, 0.225 + (ringing ? Math.abs(Math.sin(k.t * 45)) * 0.012 : 0), 0.03);
        w.put('handset', h, { a: RED });
        const a = M.point(p, -0.13, 0.03, 0), b = M.point(h, -0.15, -0.02, 0); // the cord
        let last = a;
        for (let i = 1; i <= 9; i++) { const s = i / 9, sag = Math.sin(s * Math.PI) * -0.22; const q = [a[0] + (b[0] - a[0]) * s - Math.sin(s * Math.PI) * 0.12, a[1] + (b[1] - a[1]) * s + sag + (i % 2) * 0.02, a[2] + (b[2] - a[2]) * s - 0.03]; w.rod(M.id(), last, q, 0.011, [0.05, 0.02, 0.02]); last = q; }
        if (k.o === 0) w.power(1 - 0.7 * smooth(pulse(k.r, 3.4, 1.6) * 2));
        w.light(M.point(f, -k.side * 0.35, 1.75, -0.8), ringing ? [1, 0.55, 0.42] : [0.75, 0.72, 0.6], ringing ? 0.95 : 0.7);
        w.focus(M.point(f, 0, 1.2, 0));
      },
    },

    broadcast: {
      in: 'canal', pitch: 0.13,
      draw(w, k) {
        const flick = Math.sin(k.t * 31) > 0.92 ? 0.5 : 1;
        const f = k.canal(0, -0.7);
        const top = M.move(f, 0, 3.29, 0);
        w.put('hoop', M.size(top, 0.98, 1.5, 0.98), { a: STEEL });
        const eyeAt = k.o === 0 ? k.pr(0.4, 1.4) : k.o === 1 ? 1 : 0;
        const mirrorOnly = k.o === 1 ? 'mirror' : undefined; // it is there only in the water
        w.put('disc', M.size(M.move(top, 0, -0.02, 0), 0.92, -1, 0.92), { a: [0.9, 1, 0.94], emit: 1.3 * flick * (k.o === 0 ? 1 - eyeAt : 1), only: k.o === 1 ? 'world' : undefined });
        for (const a of [0, Math.PI / 2]) if (k.o !== 0) w.rod(M.ry(top, a), [-0.92, -0.04, 0], [0.92, -0.04, 0], 0.025, STEEL);
        if (eyeAt) {
          const find = k.o === 0 ? k.pr(2, 0.25) : 1;
          const hunt = k.o === 0 && k.r > 2.4 ? Math.sin(jerk(k.r * 0.9, 2) * 9) * 0.3 : 0;
          const ball = M.move(top, 0, 0.62 - eyeAt * 0.62, 0);
          w.put('eyeball', M.size(M.ry(M.rx(ball, -1.45 + find * 0.62), hunt), 0.86), { only: mirrorOnly });
          const shut = k.o === 0 ? 1 - k.pr(1.4, 0.35) : Math.max(1 - k.pr(0.4, 0.8), smooth(pulse(k.r, 2.3, 0.3) * 1.6), smooth(pulse(k.r, 4, 0.3) * 1.6));
          for (const s of [-1, 1]) w.put('dome', M.size(M.rx(ball, -2.4 + s * (Math.PI / 2 - 0.02 + (1 - shut) * 0.95)), 0.9), { a: [0.36, 0.3, 0.27], only: mirrorOnly });
        }
        w.light(M.point(f, 0, k.o === 0 ? 2.1 : 2.6, -0.2), [0.85, 1, 0.94], 2.1 * flick);
        if (k.o === 0) w.power(1 - 0.45 * eyeAt);
        w.focus(M.point(f, 0, k.o === 1 ? -0.5 : 3, 0));
        if (k.o === 1) w.view(0, -0.05, 1.5);
      },
    },

    voice: {
      in: 'alcove',
      draw(w, k) {
        const f = M.move(k.wall(), 0, 1.05, -0.2);
        w.put('pipe', f);
        w.put('disc', M.size(M.rx(M.move(f, 0, 0, 0.3), -Math.PI / 2), 0.7), { a: [0, 0, 0] });
        const near = k.o === 0 ? k.pr(0.6, 2.4) : 0;
        const away = k.o === 1 ? k.pr(0.3, 1.2) : 0;
        const talk = k.o !== 1 && Math.sin(k.t * 7) * Math.sin(k.t * 1.9) > 0.15;
        const z = 0.2 - near * 0.62 + away * 0.3;
        const dim = 0.35 + near * 0.65;
        const sway = k.o === 2 ? Math.sin(jerk(k.r * 2.2, 4) * 8) * 0.5 : Math.sin(k.t * 0.5) * 0.12;
        if (away < 1 && !k.calm) w.put(talk || near > 0.8 ? 'ghoulOpen' : 'ghoul', M.rz(M.ry(M.size(M.move(f, 0, -0.3 + near * 0.08, z), 1.9), k.side * 0.5 + sway), sway * 0.6), { c: [dim * (1 - away), dim * (1 - away), dim * (1 - away)] });
        if (k.o === 0 && k.calm) w.power(1 - 0.6 * k.pr(0.8, 2.2) * (1 - k.pr(4.4, 1)));
        if (k.o === 0 && !k.calm) for (const s of [-1, 1]) {
          const g = k.pr(1.3 + s * 0.25, 0.6);
          w.reach(f, [s * 0.4, -0.35, 0.2], [s * 0.52, -0.32, -0.15], [s * 0.5, -0.5 + g * 0.04, -0.3 - g * 0.08], { curl: 1, size: 1.6, hide: !g });
        }
        if (k.o === 1) { // weeping
          const p = k.pr(1, 1);
          for (const [x, r] of [[-0.12, 0.05], [0.16, 0.035]]) w.rod(f, [x, -0.62, -0.36], [x, -0.62 - 0.5 * p, -0.42], r * p, [0.3, 0.5, 0.48], { emit: 0.05 });
        }
        w.ripple(M.move(f, 0, -1.05, -0.4), 0.9 + away);
        w.light(M.point(f, -k.side * 0.5, 0.3, -1.1), [0.6, 0.72, 0.62], 0.75 + near * 0.45);
        w.focus(M.point(f, 0, 0, 0));
      },
    },

    exit: {
      in: 'alcove',
      draw(w, k) {
        const off = k.o === 0 ? k.pr(1.5, 0.1) : 0;
        const fake = k.o === 1 ? k.pr(0.5, 0.9) : 0; // the light turns out to be paint
        const lit = (1 - off) * (1 - fake);
        const f = M.move(k.wall(), 0, 0, -0.42);
        const frame = [0.36, 0.42, 0.4];
        for (const s of [-1, 1]) w.box(f, s * 0.62, 1.0, -0.12, 0.14, 2.4, 0.4, frame);
        w.box(f, 0, 2.2, -0.12, 1.38, 0.14, 0.4, frame);
        w.box(f, 0, 1.1, 0.03, 1.12, 2.2, 0.03, off ? [0.01, 0.012, 0.012] : [0.9, 0.92, 0.78], { emit: lit * 1.25 });
        for (let i = 0; i < 4; i++) w.box(f, 0, 0.03 + i * 0.13, -0.24 + i * 0.075, 1.1 - fake * 0.05, 0.13, 0.12 * (1 - fake * 0.9) + 0.01, [0.62, 0.66, 0.6]);
        w.box(f, 0, 2.44, -0.38, 0.86, 0.32, 0.12, [0.02, 0.16, 0.08], { emit: 0.3 * (1 - off) });
        const G = [0.35, 1, 0.55]; // E X I T
        for (const [a, b, c, d] of [[-0.33, -0.09, -0.33, 0.09], [-0.33, 0.09, -0.21, 0.09], [-0.33, 0, -0.23, 0], [-0.33, -0.09, -0.21, -0.09], [-0.13, -0.09, 0.01, 0.09], [-0.13, 0.09, 0.01, -0.09], [0.09, -0.09, 0.09, 0.09], [0.17, 0.09, 0.33, 0.09], [0.25, 0.09, 0.25, -0.09]]) w.rod(f, [a, 2.44 + b, -0.45], [c, 2.44 + d, -0.45], 0.014, G, { emit: off ? 0.08 : 1.1 });
        w.ripple(M.move(f, 0, 0, -0.6), 1);
        const waiting = smooth((k.t - 7) / 3);
        if (k.calm) { /* no one there */ }
        else if (k.o === 1) w.tall(M.move(f, -k.side * 0.35 * k.pr(1.6, 2.4), 0, 0.0 - k.pr(1.6, 2.4) * 0.8), { lift: 0.02, tilt: 0.2, size: 0.95 }); // but not the shadow
        else if (k.o < 0 && waiting) w.tall(M.ry(M.move(f, 0.05, 0, -0.04), k.side * 0.35), { lift: -1.9 + waiting * 2.1, size: 0.9 });
        if (k.o === 0) {
          const p = k.calm ? 0 : k.pr(2, 0.8);
          if (p) w.put('ghoulOpen', M.size(M.ry(M.move(f, 0, 1.35, 0.0 - p * 0.28), k.side * 0.5), 1.6), { c: [p, p, p] });
          for (const s of [-1, 1]) if (p) w.reach(f, [s * 0.5, 0.75, -0.02], [s * 0.6, 1.1, -0.34], [s * 0.6, 1.35, -0.36], { curl: 1, size: 1.6 });
          w.power(1 - 0.85 * k.pr(1.5, 0.1) * (1 - k.pr(5, 0.6)));
        }
        w.light(M.point(f, -k.side * 0.2, 1.5, -1.0), off ? [0.5, 0.65, 0.56] : [1, 1, 0.82], off ? 1.7 * k.pr(2, 0.6) : 0.3 + 1.7 * lit);
        w.focus(M.point(f, 0, 1.3, 0));
      },
    },

    photograph: {
      in: 'alcove',
      draw(w, k) {
        const sink = k.o === 1 ? k.pr(0.3, 2.2) * 1.9 : 0;
        const f = M.rz(M.rx(M.move(k.alcove(), 0, 0.72 - sink + Math.sin(k.t * 0.9) * 0.03, -0.1), 0.12 + Math.sin(k.t * 0.7) * 0.03), Math.sin(k.t * 0.55) * 0.05 + 0.05);
        w.box(f, 0, 0, 0, 1.5, 1.7, 0.04, [0.8, 0.79, 0.7]);
        w.picture((c) => {
          c.fillStyle = '#131b1a'; c.fillRect(0, 0, 256, 192);
          const g = c.createRadialGradient(128, 70, 10, 128, 90, 150); g.addColorStop(0, '#71827a'); g.addColorStop(1, '#0a100f'); c.fillStyle = g; c.fillRect(0, 0, 256, 192);
          const extra = k.o === 2 && k.pr(0.6, 0.1) && Math.sin(k.r * 21) > 0.6 - k.pr(0.6, 2.4) * 1.7;
          const beds = extra ? 4 : 3;
          for (let i = 0; i < beds; i++) {
            const x = 128 + (i - (beds - 1) / 2) * (extra ? 60 : 74), odd = i === 3;
            c.fillStyle = '#2b3532'; c.fillRect(x - 27, 62, 54, 10);
            c.fillStyle = odd ? '#39423e' : '#8f9c94'; c.beginPath(); c.moveTo(x - 24, 96); c.lineTo(x + 24, 96); c.lineTo(x + 32, 186); c.lineTo(x - 32, 186); c.fill();
            c.fillStyle = '#c2cbbf'; c.beginPath(); c.ellipse(x, 88, 22, 11, 0, 0, 7); c.fill();
            c.fillStyle = odd ? '#0a0d0c' : '#a08e7a'; c.beginPath(); c.ellipse(x, 86, 9, 11, 0, 0, 7); c.fill();
            if (odd || (k.o === 0 && i === 1 && k.pr(1.3, 0.05))) for (const s of [-4, 4]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x + s, 85, 2.6, 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(x + s, 85, 1.1, 0, 7); c.fill(); }
          }
          if (k.o !== 2) { c.fillStyle = 'rgba(2,4,4,.93)'; const lean = k.o === 0 ? k.pr(1.3, 1.6) * 40 : 0; c.beginPath(); c.moveTo(186, 192); c.lineTo(188 - lean, 66); c.quadraticCurveTo(200 - lean, 56, 212 - lean, 66); c.lineTo(216, 192); c.fill(); c.beginPath(); c.ellipse(200 - lean * 1.3, 42, 10, 16, 0, 0, 7); c.fill(); }
        });
        w.put('screen', M.size(M.move(f, 0, 0.12, -0.026), 1.32, 1.22, 1), { kind: 3 });
        const shot = k.o < 0 ? pulse(k.t, 3, 0.16) : k.o === 1 ? pulse(k.r, 3.1, 0.22) : 0;
        w.flash(shot * (k.o === 1 ? 0.55 : 0.75));
        w.ripple(k.alcove(), 1.2);
        w.light(k.o === 1 ? M.point(k.alcove(), 0, 0.1, -0.3) : M.point(f, -k.side * 0.3, 0.7, -1.2), [0.95, 1, 0.92], 0.8 + shot * 3.5);
        w.focus(M.point(f, 0, 0, 0));
      },
    },

    headcount: {
      in: 'canal',
      draw(w, k) { // it has a float of its own
        const sink = (k.o === 1 ? k.pr(0.8, 3.6) * 1.25 : 0) + k.gone;
        const seen = k.o === 0 ? k.pr(0.7, 0.15) : 0;
        const turn = k.o === 2 ? jerk(k.pr(0.5, 1.8), 9) : seen;
        const f = M.rz(k.canal(0.1, -0.9, Math.sin(k.t * 1.1) * 0.02), Math.sin(k.t * 0.8) * 0.03);
        w.put('ring', M.move(f, 0, 0.05 - k.gone, 0), { a: [0.17, 0.19, 0.17] });
        w.shadow(f, 0.75); w.ripple(f, 0.9);
        const b = M.move(f, 0, -sink, 0);
        w.put('torso', M.size(M.ry(M.move(b, 0, 0.06, 0), Math.PI), 0.98, 1.14, 0.98), { a: [0.2, 0.22, 0.2], b: DEAD });
        w.put(turn > 0.9 ? 'ghoulOpen' : 'ghoul', M.rz(M.ry(M.move(b, 0, 0.86, 0), Math.PI * (1 - turn)), turn > 0 && turn < 1 ? Math.sin(k.r * 40) * 0.2 : Math.sin(k.t * 0.4) * 0.1));
        for (const s of [-1, 1]) w.reach(b, [s * 0.17, 0.56, 0], [s * 0.36, 0.34, -0.06], [s * 0.41, 0.19, -0.08], { curl: 1, size: 1.1 });
        if (k.o === 0) w.hands(k, 1, { richest: true });
        w.light(M.point(f, 0.4, 1.4, -0.9), [0.7, 0.85, 0.75], 0.6 + turn);
        if (k.o === 2) w.power(1 - 0.6 * k.pr(2.2, 0.1) * (1 - k.pr(5, 0.5)));
        w.focus(M.point(f, 0, 0.9, 0));
      },
    },

    dark: {
      in: 'canal',
      draw(w, k) {
        const back = k.o === 0 ? k.pr(4.2, 0.1) : k.o === 1 ? k.pr(4.8, 0.2) : 0;
        w.power(1 - smooth((k.t - 0.8) / 0.15) * (1 - back));
        if (back || k.t < 1.4 || !w.spots.length) return;
        const visit = k.o === 0 ? k.r * 0.95 : k.t * 0.38; // it goes from one to the next
        const a = w.spots[Math.floor(visit) % w.spots.length], b = w.spots[(Math.floor(visit) + 1) % w.spots.length];
        const s = smooth((visit % 1) * 2.4 - 1.4);
        const at = [0, 1, 2].map((i) => a.at[i] + (b.at[i] - a.at[i]) * s);
        const g = M.move(M.id(), at[0] + 0.45, 0.02 + Math.sin(k.t * 2) * 0.03, at[2] + 0.35);
        w.put('ghoul', M.rz(M.ry(M.size(M.move(g, 0, 0.75, 0), 1.35), -0.5), 0.3));
        w.put('torso', M.size(M.move(g, 0, -0.06, 0.02), 1.1), { a: DARK, b: DEAD });
        w.light([at[0] + 0.1, 1.35, at[2] - 0.45], [0.42, 0.55, 0.48], k.o === 1 ? 1.9 : 1.35 + 0.2 * Math.sin(k.t * 5));
        if (k.o === 1) w.hands(k, 0.4);
        w.focus([at[0], 0.8, at[2]]);
      },
    },

    tape: {
      in: 'alcove',
      draw(w, k) {
        const off = k.o === 1 ? k.pr(0.4, 0.35) : 0;
        const f = k.alcove();
        w.box(f, 0, 0.12, 0.08, 0.72, 1.0, 0.56, [0.7, 0.78, 0.74], { kind: 4 });
        w.box(f, 0, 0.65, 0.08, 0.8, 0.06, 0.64, [0.8, 0.86, 0.82]);
        const tv = M.move(f, 0, 1.1, 0.02);
        w.put('monitor', tv);
        w.rod(tv, [0.05, 0.38, 0.1], [-0.3, 0.85, 0.12], 0.01, STEEL); w.rod(tv, [0.05, 0.38, 0.1], [0.36, 0.8, 0.12], 0.01, STEEL);
        w.picture((c) => (k.show ? k.show(c, k, off) : this.show(c, k, off)));
        w.put('screen', M.size(M.move(tv, -0.075, 0.02, -0.2), 0.76, 0.64, 1), { kind: 3, emit: 1.15 });
        w.ripple(f, 1);
        if (k.o === 2) { // a hand accepts it
          const p = k.pr(0.4, 1.1) * (1 - k.pr(2.7, 0.8));
          const tip = [-0.1 - k.side * 0.35 * p, -0.08 - 0.12 * p, -0.25 - 0.8 * p];
          if (p > 0.02) { w.reach(tv, [-0.08, -0.05, -0.16], [-0.08, 0.1 * p, -0.22 - 0.35 * p], tip, { curl: k.r > 1.8 ? 1 : 0, size: 1.6 }); if (k.r > 1.7) w.duck(M.move(tv, tip[0] - k.side * 0.05, tip[1] - 0.12, tip[2] - 0.22)); }
        }
        w.light(M.point(tv, -0.1, 0.1, -0.7), [0.5, 0.78, 0.76], (1.25 + 0.15 * Math.sin(k.t * 37)) * (1 - off * 0.8));
        if (k.o === 1) w.power(1 - 0.5 * k.pr(0.6, 0.2) * (1 - k.pr(5, 0.5)));
        w.focus(M.point(tv, 0, 0, 0));
      },
      show(c, k, off) {
        c.fillStyle = '#04100f'; c.fillRect(0, 0, 256, 192);
        if (off >= 1) { // the glass shows who is watching
          const a = k.pr(1.6, 1.2); c.fillStyle = `rgba(28,44,42,${a})`;
          for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(60 + i * 45, 168, 17, 28, 0, 0, 7); c.ellipse(60 + i * 45, 130, 8, 11, 0, 0, 7); c.fill(); }
          c.fillStyle = `rgba(60,84,78,${k.pr(3, 0.8)})`; c.beginPath(); c.ellipse(150, 78, 13, 19, 0, 0, 7); c.fill(); c.fillRect(141, 96, 18, 96);
          return;
        }
        c.save(); c.translate(128, 96); c.scale(1 - off * 0.96, Math.max(0.02, 1 - off * 1.7)); c.translate(-128, -96);
        const g = c.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, '#1c3835'); g.addColorStop(0.45, '#5f8a83'); g.addColorStop(0.47, '#1a4644'); g.addColorStop(1, '#0d2624'); c.fillStyle = off > 0.2 ? '#f2fff8' : g; c.fillRect(0, 0, 256, 192);
        c.strokeStyle = 'rgba(8,24,22,.7)'; c.lineWidth = 2; for (const [x, y] of [[0, 0], [256, 0], [0, 150], [256, 150]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(128, 78); c.stroke(); }
        const circle = k.o === 0 ? k.pr(2, 2.2) : 0;
        if (k.o === 0) { const r = k.pr(0.8, 1.6); c.fillStyle = '#010403'; c.beginPath(); c.ellipse(128, 150 - r * 46, 12 * r, 17 * r, 0, 0, 7); c.fill(); c.fillRect(128 - 15 * r, 150 - r * 32, 30 * r, r * 34); }
        for (let i = 0; i < 5; i++) { const a = i * 1.257 + k.r * 0.2; const x = 38 + i * 45, y = 132 + (i % 2) * 20; c.strokeStyle = '#d5e2d8'; c.lineWidth = 7; c.beginPath(); c.ellipse(x + (128 + Math.cos(a) * 62 - x) * circle, y + (142 + Math.sin(a) * 26 - y) * circle + Math.sin(k.t * 2 + i) * 2, 17, 6.5, 0, 0, 7); c.stroke(); }
        if (k.o === 2 && k.pr(3.3, 0.1)) { c.fillStyle = '#010403'; c.fillRect(120, 82, 16, 52); c.beginPath(); c.ellipse(128, 70, 8, 13, 0, 0, 7); c.fill(); }
        c.restore();
        c.fillStyle = 'rgba(225,245,235,.16)'; c.fillRect(0, ((k.t * 55) % 230) - 20, 256, 14);
        for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(235,250,242,${0.1 + 0.25 * Math.random()})`; c.fillRect(Math.random() * 256, Math.random() * 192, 6 + Math.random() * 22, 1.4); }
        c.fillStyle = '#e8f5ec'; c.font = '13px monospace'; if (off < 0.2) c.fillText('PLAY  25:61', 14, 24);
      },
    },

    toll: {
      in: 'canal', yaw: 0.06,
      draw(w, k) {
        const up = (k.o >= 0 ? k.pr(k.o === 0 ? 1.4 : 0.5, 2.6) * 3.6 : 0) + (k.o < 0 ? k.gone * 3.6 : 0);
        const f = k.canal(0, 0.1);
        const iron = [0.2, 0.2, 0.17];
        if (up < 3.5) {
          for (let i = -8; i <= 8; i++) { w.rod(f, [i * 0.275, -0.5 + up, 0], [i * 0.275, 3.6 + up, 0], 0.028, iron); w.lump(f, [i * 0.275, -0.5 + up, 0], [0.035, 0.12, 0.035], iron); }
          for (const y of [0.35, 1.5, 2.6]) w.box(f, 0, y + up, 0, 4.7, 0.09, 0.07, iron);
        }
        for (let i = -2; i <= 2; i++) w.ripple(M.move(f, i * 0.9, 0, 0), 0.6);
        const b = M.size(M.ry(k.canal(1.7, -1.1), 0.3), 1.25);
        w.box(b, 0, 0.3, 0, 0.5, 1.7, 0.44, [0.7, 0.78, 0.74], { kind: 4 });
        w.box(b, 0, 1.18, 0, 0.58, 0.07, 0.52, [0.8, 0.86, 0.82]);
        w.box(b, 0, 0.88, -0.215, 0.36, 0.34, 0.03, [0.42, 0.33, 0.12]); // brass, worn
        w.lump(b, [0.0, 0.83, -0.226], [0.1, 0.06, 0.012], [0, 0, 0]); w.lump(b, [-0.055, 0.915, -0.226], [0.05, 0.05, 0.012], [0, 0, 0]);
        w.ripple(b, 0.7);
        if (k.o === 0) {
          const p = k.pr(0.2, 0.9);
          if (p < 1) w.duck(M.ry(M.move(b, -0.6 * (1 - p), 0.3 + p * 0.48 + Math.sin(p * 3.1) * 0.25, -0.75 + p * 0.5), 1.57));
          for (let i = 0; i < 8; i++) { const q = k.pr(3 + i * 0.17, 1.6); if (q) w.duck(M.ry(k.canal(-1.3 + i * 0.4, 0.5 - q * (1.6 + (i % 3) * 0.5)), i)); }
        }
        if (k.o === 1) w.hands(k, 1.8);
        w.light(M.point(b, -0.5, 1.35, -0.7), [1, 0.8, 0.45], 0.85);
        w.focus(M.point(b, 0, 0.9, 0));
      },
    },

    // For encounters added by hand without a scene of their own.
    watcher: {
      in: 'alcove',
      draw(w, k) {
        const f = k.alcove();
        const rise = smooth((k.t - 1.5) / 3);
        const lift = k.o >= 0 ? 0.05 - k.pr(0.6, 2.6) * 2.4 : -1.4 + rise * 1.45;
        w.tall(f, { lift, tilt: Math.sin(k.t * 0.4) * 0.25, reach: k.o >= 0 ? k.pr(0.1, 0.5) : 0 });
        w.ripple(f, 1);
        w.light(M.point(f, -k.side * 0.7, 1.9, -1.0), [0.7, 0.85, 0.75], 0.75);
        w.focus(M.point(f, 0, 1.7 + lift, 0));
      },
    },
  };

  const lane0 = (s, at) => at[0] - s.bend(at[2]);

  LR.scenes = scenes; // js/subtle.js adds the quiet ones

  LR.World = class {
    constructor(stage, labels) {
      this.stage = stage;
      this.labels = labels;
      this.players = [];
      this.only = null; // player id, when one of them goes on alone
      this.places = new Map(); // where each float is, easing towards where it should be
      this.pipe = null; // the inside of the slide
      this.scene = null;
      this.spots = [];
      this.heads = new Map(); // smoothed head turns
      this.reactions = new Map(); // player id -> the picture over their head
      this.moves = []; // ducks changing hands: { from, to, at }
      this.gifts = []; // ducks the river gives: { to, at, side }
      this.finale = null; // { variant, at }: which form of the ending, and since when we have been in it
      this.crowd = []; // everyone who set out, whether still in the water or not
      this.close = false; // lean in on the encounter
      stage.onFrame = (dt) => this.update(dt);
    }

    // ---------- encounters ----------

    // prize: in a race, how many ducks there are to take
    show(name, prize = 0) {
      const s = this.stage;
      this.scene = scenes[name] || scenes.watcher;
      this.start = s.time;
      this.winner = -1;
      this.left = null;
      this.heroes = [];
      this.prize = prize;

      this.side = Math.random() < 0.5 ? -1 : 1;
      if (this.scene.in === 'alcove') { // alcoves open every six metres
        this.home = Math.ceil((s.z + 5.4) / 6) * 6 + 3;
        s.anchor = this.home - 3.4;
        if (name === 'slide') this.side = s.bend(this.home + 1.56) > s.bend(s.anchor) ? -1 : 1; // on the side where we can look down into it
      } else {
        s.anchor = s.z + 7.5;
        this.home = s.anchor + 6.6;
      }
    }

    // heroes: ids of the players it happened to
    outcome(index, heroes = []) { this.winner = index; this.heroes = heroes; this.decided = this.stage.time; }

    // Shows stolen ducks crossing the water. moves: [{ from, to }] player ids
    passDucks(moves) { this.moves = moves.map((m, i) => ({ ...m, at: this.stage.time + 0.5 + i * 0.35 })); }

    // A test was passed: beside each of these floats a duck comes up from below, and jumps aboard. ids: of the players
    bringDucks(ids) { this.gifts = ids.map((to, i) => ({ to, at: this.stage.time + 0.3 + i * 0.22, side: i % 2 ? 1 : -1 })); }

    drawGifts() {
      const JUMP = 1.75, LAND = 2.45;
      this.gifts = this.gifts.filter((g) => this.stage.time - g.at < LAND + 0.7);
      for (const g of this.gifts) {
        const spot = this.spots.find((x) => x.p.id === g.to), u = this.stage.time - g.at;
        if (!spot) continue;
        if (u >= LAND) { // aboard
          if (!g.landed) { g.landed = true; if (this.onLand) this.onLand(); }
          spot.shake = Math.max(spot.shake, 0.5 * (1 - (u - LAND) / 0.7));
          continue;
        }
        spot.waiting = (spot.waiting || 0) + 1;
        if (u < 0) continue;
        const from = [spot.at[0] + g.side * 0.16, 0, spot.at[2] - 0.92]; // between the float and us, where it can be seen
        const pool = M.move(M.id(), ...from);
        const up = smooth((u - 0.45) / 0.55), leap = Math.min(1, Math.max(0, (u - JUMP) / (LAND - JUMP)));
        this.ripple(pool, 0.3 + 0.35 * smooth(u / 0.6) + 0.35 * leap);
        const crouch = smooth((u - JUMP + 0.22) / 0.2) * (1 - smooth(leap * 6));
        const i = spot.p.ducks - spot.waiting, a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4; // its place on the rim, as in person()
        const to = M.point(spot.m, Math.sin(a) * 0.42, 0.145, -Math.cos(a) * 0.42);
        const bob = up < 1 ? Math.sin(up * Math.PI) * 0.09 : Math.sin((u - 1) * 7) * 0.012;
        const y = -0.34 * (1 - up) + bob - crouch * 0.05;
        const at = [0, 1, 2].map((n) => (n === 1 ? y + (to[1] - y) * leap + Math.sin(leap * Math.PI) * 0.62 : from[n] + (to[n] - from[n]) * smooth(leap)));
        const m = M.rx(M.ry(M.move(M.id(), ...at), Math.PI + g.side * 0.5 * (1 - leap) + leap * Math.PI * 2 * g.side), (1 - up) * -0.9 + Math.sin(leap * Math.PI * 2) * 0.35);
        this.duck(M.size(m, 1.7 - 0.7 * smooth(leap)), { emit: 0.08 });
        for (let n = 0; n < 9; n++) { // bubbles before it, then drops as it breaks the surface and as it leaps
          const r = (q) => { const v = Math.sin(n * 127.1 + q * 311.7 + spot.seed) * 43758.5453; return v - Math.floor(v); };
          const x = (r(1) - 0.5) * 0.34, z = (r(2) - 0.5) * 0.3;
          if (u < 0.75) { const b = (u * (1.6 + r(3)) + r(4)) % 1, big = 0.024 * Math.sin(b * Math.PI) * (0.5 + r(5)); this.lump(pool, [x, 0.008, z], [big, big, big], [0.8, 0.95, 0.95], { emit: 0.15 }); }
          for (const start of [0.6, JUMP]) {
            const d = (u - start) / 0.6;
            if (d > 0 && d < 1) this.lump(pool, [x * (1 + d * 2.4), Math.sin(d * Math.PI) * (0.14 + r(6) * 0.2), z * (1 + d * 2)], [0.016, 0.02, 0.016], [0.8, 0.95, 0.95], { emit: 0.2, only: 'world' });
          }
        }
      }
    }

    // Drift on; it stays where it is until it is behind us.
    leave() {
      if (!this.scene || this.left !== null) return;
      this.left = this.stage.time;
      this.stage.anchor = null;
    }

    // The dark inside the slide, all the way down.
    enterPipe() { this.pipe = { at: this.stage.time }; }
    leavePipe() { this.pipe = null; }

    drawPipe() {
      const s = this.stage, t = s.time - this.pipe.at;
      const lit = 1 - smooth((t - 1) / 3); // the daylight from the mouth of it stays behind
      this.power(0);
      const first = Math.floor((s.z - 1.6) / 1.6);
      for (let i = 0; i < 20; i++) {
        const c = lit * ((first + i) % 4 === 0 ? 0.45 : 1);
        this.put('sleeve', s.canalFrame(0, 0.98, (first + i) * 1.6), { a: [0.68 * c, 0.47 * c, 0.06 * c], only: 'world' });
      }
      this.put('disc', M.size(M.rx(s.canalFrame(0, 0.98, (first + 19) * 1.6), -Math.PI / 2), 1.5), { a: [0, 0, 0], only: 'world' });
      const me = this.spots[0];
      if (me) {
        me.shake = Math.max(me.shake, 0.55);
        this.light(M.point(me.m, 0, 1.25, -1.1), [1, 0.85, 0.5], 1.5 * lit + 0.05);
      }
      s.targetLook = { yaw: Math.sin(t * 1.5) * 0.12, pitch: -0.05, lens: 1.12 };
    }

    // ---------- the forms an ending may take ----------

    // From the corner on; at stays null until we are round it.
    setFinale(variant) { this.torn = null; this.finale = variant ? { variant, at: null } : null; }
    reachFinale() { if (this.finale) this.finale.at = this.stage.time; }
    get since() { return this.finale && this.finale.at !== null ? this.stage.time - this.finale.at : -1; }

    // The false way out is torn away: the same water, the same float in the same place, only everything around it changes.
    // No more than three flashes: it must not hurt anyone.
    tear() { this.finale = null; this.torn = { at: this.stage.time }; this.stage.ending = 'river'; }
    flicker() {
      const s = this.stage, t = s.time - this.torn.at;
      s.ending = !s.calm && ((t > 0.1 && t < 0.19) || (t > 0.32 && t < 0.38)) ? 'pool' : 'river';
      if (t > 1) this.torn = null;
    }

    drawFinale() {
      const s = this.stage, { variant } = this.finale, u = this.since;
      if (variant === 'loop' && u >= 0) this.drawLoop(u);
      if (variant === 'dark' && u >= 0) this.drawLurker(u);
      if (variant === 'duck' && u >= 0) this.drawChange(u);
      if (variant === 'charge' && u > LR.config.chargeCut) this.flash(-4); // the tape ends here
    }

    // Far ahead, coming out of the dark, everybody is drifting on, you among them. And ahead of them, everybody.
    // They do not look back.
    drawLoop(u) {
      const s = this.stage;
      const all = this.crowd, n = all.length, front = n <= 4 ? n : Math.ceil(n / 2), even = n > 4 && n % 2 === 0;
      const first = 15.5 - 4 * smooth(u / 6);
      for (const [turn, ahead] of [[1, first], [2, first + 6.5]]) {
        all.forEach((p, i) => {
          const near = i < front, count = near ? front : n - front, j = near ? i : i - front, seed = p.slot * 1.7;
          const lane = (j - (count - 1) / 2) * 1.08 + (even ? (near ? -0.24 : 0.24) : 0) + Math.sin(s.time * 0.5 + seed) * 0.05;
          const f = s.canalFrame(lane, Math.sin(s.time * 1.1 + seed) * 0.015, s.along(s.z, ahead + (near ? 0 : 1.7) + Math.sin(s.time * 0.37 + seed * 2) * 0.1));
          this.person(M.rz(f, Math.sin(s.time * 0.8 + seed) * 0.04), { ...p, id: `${p.id}/${turn}`, ducks: Math.max(p.ducks, 1) }, seed, s.dt, 0, { ghost: true, facing: Math.sin(s.time * 0.23 + seed) * 0.3 });
        });
      }
      const at = s.canalFrame(0, 2.9, s.along(s.z, first - 0.6));
      this.light([at[12], at[13], at[14]], [0.9, 0.95, 0.78], 6.5 * smooth((u - 0.9) / 2.6));
      this.focus(M.point(s.canalFrame(0, 0.6, s.along(s.z, first)), 0, 0, 0));
      s.targetLook = { yaw: 0, pitch: 0.005, lens: 1.25 + 0.95 * smooth((u - 1.6) / 4.5) };
    }

    // The lamps go out, and somebody tall leans out from behind the next bend. Only just.
    drawLurker(u) {
      const s = this.stage, side = Math.sign(s.kink) || 1;
      const dim = smooth(u / 2.6), stutter = u < 2.8 && Math.sin(u * 23) + Math.sin(u * 37) > 0.9 ? 0.35 : 0;
      this.power(Math.max(0.02, 1 - dim * 0.98 - stutter));
      // where our line of sight brushes past the inner wall
      const [x0, , z0] = s.cam.ro;
      let slope = Infinity, near = z0 + 12;
      for (let z = z0 + 4; z < s.gate + 30; z += 0.2) {
        const l = Math.hypot(1, s.slant(z)), q = side * ((s.bend(z) + side * 2.3 * l - x0) / (z - z0));
        if (q < slope) { slope = q; near = z; }
      }
      const out = smooth((u - 2.4) / 3) * (1 - smooth((u - 7.2) / 0.35)); // and all at once it is not there
      const z = near + 0.9;
      const f = M.move(M.id(), x0 + side * slope * (z - z0) + side * (0.75 - 0.62 * out), 0, z);
      const facing = Math.atan2(f[12] - x0, z - z0);
      const m = M.rz(M.ry(f, facing), side * (0.05 + 0.2 * out));
      // no light behind it: only a shade less black than the dark it stands in
      if (u > 2.2 && u < 7.6) this.tall(m, { lift: -0.12, tilt: side * 0.35 * out, size: 1.18, noArm: side, emit: 0.55 });
      s.targetLook = { yaw: side * 0.03, pitch: 0.02, lens: 1.3 + 0.65 * smooth((u - 2.6) / 4) };
    }

    // Yellow first, then the head, then the rest. The float goes on empty.
    drawChange(u) {
      const s = this.stage;
      const LEAP = 6.1, AWAY = 6.9;
      for (let i = 0; i < 6; i++) { // the others have waited
        const f = s.canalFrame((i % 3 - 1) * 1.05 + Math.sin(i * 5.1) * 0.3, Math.sin(s.time * 2 + i) * 0.012, s.along(s.gate + 1, 13 + (i >> 1) * 1.1 + Math.sin(i * 3.7) * 0.4 + Math.max(0, u - AWAY) * 0.5));
        const come = smooth((u - 7.2 - i * 0.12) / 0.8);
        this.duck(M.size(M.ry(f, Math.sin(i * 2.3) * 0.5 + Math.PI * come), 1.6));
        this.ripple(f, 0.4);
      }
      for (const spot of this.spots) {
        const { p, seed } = spot, lag = this.spots.indexOf(spot) * 0.12, t = u - lag;
        spot.hidden = true;
        const yellow = smooth((t - 0.9) / 2), beak = t > 2.9, shrink = smooth((t - 4.7) / 1), leap = clamp((t - LEAP) / (AWAY - LEAP));
        if (t > 2.8 && t < 3.05) s.glitch = Math.max(s.glitch, 0.5);
        const shiver = (smooth((t - 1.6) / 1) - smooth((t - 5.7) / 0.4)) * 0.05;
        const f = M.move(M.rz(spot.m, Math.sin(s.time * 0.8 + seed) * 0.04 + Math.sin(s.time * 31) * shiver), 0, 0, 0);
        this.shadow(f, 0.85);
        this.person(f, { ...p, ducks: 0 }, seed, s.dt, 0, { yellow, beak, shrink, facing: t > 3.3 && t < 5.4 ? 2.6 : undefined });
        if (t < 4.75) continue;
        const from = spot.at, gone = Math.max(0, t - AWAY);
        const to = s.canalFrame(lane0(s, from) * (1 - 0.5 * smooth(gone / 3)), 0, s.along(from[2], 1.35 * smooth(leap) + gone * 0.95 + gone * gone * 0.1));
        const y = leap < 1 ? 0.16 * (1 - leap) + Math.sin(leap * Math.PI) * 0.5 : Math.sin(s.time * 2.6 + seed) * 0.012;
        const m = M.rx(M.ry(M.move(M.id(), to[12], y, to[14]), 2.6 + 0.54 * smooth(leap) + Math.sin(gone * 0.9) * 0.3), -Math.sin(leap * Math.PI) * 0.3);
        this.duck(M.size(m, (0.4 + 2.2 * smooth((t - 4.8) / 0.9)) * (1 - 0.32 * smooth(gone / 2))), { emit: 0.1 });
        if (leap === 1) this.ripple(to, 0.55 + 0.7 * Math.max(0, 0.6 - gone));
      }
      this.light(M.point(this.spots[0].m, 0.3, 1.5, -1.5), [1, 0.86, 0.5], 1.5 * smooth(u / 1.2));
      s.targetLook = u < 5.6 ? { yaw: 0, pitch: -0.045, lens: 1.25 + 0.5 * smooth(u / 3) } : { yaw: 0, pitch: 0, lens: 1.4 };
    }

    clear() { this.scene = null; this.wave = null; this.finale = null; this.gifts = []; this.stage.heave = 0; this.stage.anchor = null; }

    // The river has been angered: a wave comes down the canal and over everyone.
    surge(delay) { this.wave = { at: this.stage.time + delay, before: new Map(this.players.map((p) => [p.id, p.ducks])) }; }

    drawSurge() {
      const s = this.stage, t = s.time - this.wave.at;
      if (t > 5 || t < -30) { this.wave = null; s.heave = 0; return; }
      this.power(1 - 0.62 * smooth(t + 1.2) * (1 - smooth((t - 3.2) / 1.4))); // the lamps know first
      if (t < 0) return;
      const TALL = 1.95;
      const front = s.z + 25 - t * 8.6;
      // floats begin to climb just before the face of the wave reaches them, or they would vanish inside it
      const rise = (z) => { const d = z - front + 1.1; return d <= 0 ? 0 : d < 1.2 ? smooth(d / 1.2) : (1 + Math.cos(Math.PI * Math.min(1, (d - 1.2) / 3.9))) / 2; };
      s.heave = rise(s.z) * 0.75;
      if (front < s.z + 1.6 && front > s.z - 2.5) s.glitch = Math.max(s.glitch, 0.28);
      if (front > s.z - 5) {
        this.put('wave', M.size(s.canalFrame(0, 0, front), 5.3, TALL, 1), { only: 'world' });
        for (let i = 0; i < 90; i++) { // spray along the crest
          const r = (n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
          const u = (t * (1.4 + r(1)) + r(2)) % 1;
          const f = s.canalFrame((r(3) - 0.5) * 4.5, TALL * (0.94 + 0.08 * Math.sin(i)) + Math.sin(u * Math.PI) * 0.3 * r(4), front + 0.1 - u * 0.7);
          const near = smooth((f[14] - s.z - 0.6) / 1.5);
          const z = (0.02 + r(5) * 0.07) * (1 - u * 0.6) * near;
          if (z > 0.004) this.lump(f, [0, 0, 0], [z, z * 0.8, z], [0.82, 0.92, 0.88], { emit: 0.12, only: 'world' });
        }
        this.light(M.point(s.canalFrame(0, 0, front - 1.8), 0, 2.3, 0), [0.7, 0.95, 0.9], 3.4);
        this.focus(M.point(s.canalFrame(0, 0, Math.max(front, s.z + 7)), 0, 1, 0));
      }
      for (const spot of this.spots) {
        const h = rise(spot.at[2]), tip = rise(spot.at[2] + 0.35) - rise(spot.at[2] - 0.35);
        spot.m = M.rx(M.move(spot.m, 0, h * TALL * 0.98, 0), -tip * 0.45);
        spot.shake = Math.max(spot.shake, h);
        const since = (front - spot.at[2]) / -8.6; // seconds since it reached this float
        const had = this.wave.before.get(spot.p.id) || 0;
        spot.washed = since > 0.05 && had > 0 && spot.p.ducks === had; // one is already gone, before the count says so
        if (had > 0 && since > 0.05 && since < 1.3) this.duck(M.size(M.rx(M.ry(M.move(M.id(), spot.at[0] + Math.sin(spot.seed) * since * 0.9, 0.55 + Math.sin(Math.min(1, since) * Math.PI) * 1.1 - since * 0.3, spot.at[2] - since * 3), since * 7), since * 5), 1.3));
      }
    }

    // Finale: the river takes the ducks, one by one; they go on ahead round the corner, and the lamps sink.
    offer(count) { this.offering = { at: this.stage.time, count, given: 0, over: null }; }
    release() { if (this.offering) this.offering.over = this.stage.time; } // the light returns, whatever light there is
    endOffer() { this.offering = null; }

    drawOffer() {
      const o = this.offering, s = this.stage;
      const t = s.time - o.at;
      const leaves = (i) => 1.2 + i * LR.config.offerPerDuck;
      const back = o.over === null ? 0 : smooth((s.time - o.over) / 1.2);
      const dusk = smooth((t - 0.6) / (1.8 + o.count * LR.config.offerPerDuck));
      this.power(1 - (0.72 * dusk + 0.12 * dusk * Math.max(0, Math.sin(t * 2.4))) * (1 - back));
      const spot = this.spots[0];
      if (!spot || back === 1) return;
      const given = Array.from({ length: o.count }, (_, i) => i).filter((i) => t > leaves(i)).length;
      if (given > o.given && this.onGive) this.onGive(given - 1);
      o.given = Math.max(o.given, given);
      let last = null;
      // Usually one person; everybody at once when they share one fate.
      for (const who of this.spots) for (let i = 0; i < Math.min(given, who.p.ducks); i++) {
        const u = t - leaves(i);
        const hop = smooth(u / 0.7);
        const ahead = 0.55 + u * 0.7 + u * u * 0.14;
        if (ahead > 30) continue;
        const side = (i % 2 ? 1 : -1) * (0.3 + (i % 3) * 0.22);
        const home = this.spots.length > 1 ? (who.at[0] - s.bend(who.at[2])) * (1 - 0.4 * smooth(u / 4)) : 0;
        const f = s.canalFrame(home + side * hop * (0.6 + Math.min(1, u * 0.3)) * (this.spots.length > 1 ? 0.5 : 1), 0.16 * (1 - hop) + Math.sin(Math.min(1, u / 0.7) * Math.PI) * 0.3 + Math.sin(u * 3 + i) * 0.012, who.at[2] - 0.4 + ahead);
        this.duck(M.size(M.ry(f, Math.sin(u * 0.9 + i) * 0.5), 1.5), { emit: 0.12 });
        if (hop === 1) this.ripple(f, 0.45);
        last = f;
      }
      if (last) this.focus(M.point(last, 0, 0, 0));
      // what light there is goes with them
      this.light(last ? M.point(last, 0, 0.9, -0.3) : M.point(spot.m, 0, 1.3, 0.8), [1, 0.82, 0.5], 1.5 * dusk * (1 - back));
    }

    // Hell: clowns with the heads of toys stand in the water and turn to look as you are carried past them. Above, the
    // others hang by their feet. At the end, before the fire, drifts a duck the size of a house.
    drawHell() {
      const s = this.stage, t = s.time;
      this.light(M.point(s.canalFrame(0, 0, s.gate + 30, false), 0, 2.4, 0), [1, 0.36, 0.1], 9 * smooth((s.z - s.gate + 8) / 4)); // not through the walls
      const me = this.spots[0] ? this.spots[0].at : [s.bend(s.z), 0, s.z];
      const rnd = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
      let far = s.canalFrame(Math.sin(t * 0.21) * 0.5, -0.7 + Math.sin(t * 0.7) * 0.12, s.gate + 22.7 + Math.sin(t * 0.17) * 0.4, false);
      // She does not stay there: she turns to face us, and comes.
      const since = this.finale && this.finale.variant === 'charge' ? this.since : -1, eye = s.cam.ro;
      const aware = smooth((since - 0.9) / 1.3), run = clamp((since - 2.1) / (LR.config.chargeCut - 2.1)), go = run * run * (0.45 + 0.55 * run);
      const big = 1 - 0.4 * smooth(go), swing = Math.sin(t * 11) * 0.07 * Math.sin(Math.PI * Math.min(1, run * 1.15));
      if (since >= 0) {
        const { cf } = s.cam, l = Math.hypot(cf[0], cf[2]), reach = 2.35;
        const goal = [eye[0] + (cf[0] / l) * reach, -0.62, eye[2] + (cf[2] / l) * reach];
        far = M.move(M.id(), ...[0, 1, 2].map((n) => far[12 + n] + (goal[n] - far[12 + n]) * go));
      }
      const from = since >= 0 ? eye : [me[0], 0, me[2]];
      const facing = Math.atan2(far[12] - from[0], far[14] - from[2]);
      const body = M.size(M.rz(M.ry(far, facing + (0.95 + Math.sin(t * 0.3) * 0.12) * (1 - aware)), Math.sin(t * 0.55) * 0.04 * (1 - run) + swing), 26 * big); // drifting sideways on, its head turned to you
      const seen = run > 0.915; // like any other duck, until she is right before us
      const neck = M.point(body, 0, 0.115, seen ? -0.078 : -0.05); // stretched forward, or the neck would show in her mouth
      if (seen && !this.finale.seen) { this.finale.seen = true; s.glitch = Math.max(s.glitch, 0.12); }
      this.put('duckBody', body, { emit: 0.12 });
      this.put(seen ? 'duckScream' : 'duckHead', M.size(M.rz(M.rx(M.ry(M.move(M.id(), ...neck), facing), -0.1 * (1 - go)), Math.sin(t * 0.4) * 0.1 * (1 - run) - swing * 2.2), (seen ? 8.3 : 9) * big), { emit: 0.3 });
      this.ripple(far, 6 * big);
      if (run > 0) {
        const d = Math.hypot(far[12] - eye[0], far[14] - eye[2]);
        for (const spot of this.spots) { if (d < 6.5) spot.shake = 1; if (d < 5.2) spot.hidden = true; } // under her
        for (let i = 0; i < 34; i++) { // the wash she throws up
          const r = (n) => rnd(i, n + 40), w = (t * (1.3 + r(1)) + r(2)) % 1, sd = i % 2 ? 1 : -1;
          const f = M.move(M.ry(far, facing), sd * (1.7 + w * 1.6) * big, 0.7 + Math.sin(w * Math.PI) * (0.5 + r(3)) * run, -1.2 + r(4) * 2.4);
          const z = (0.03 + 0.05 * r(5)) * (1 - w) * Math.min(1, run * 3) * smooth((Math.hypot(f[12] - eye[0], f[14] - eye[2]) - 1) / 1.5);
          if (z > 0.004) this.lump(f, [0, 0, 0], [z, z, z], [1, 0.5, 0.2], { emit: 0.5, only: 'world' });
        }
        this.light(M.point(M.ry(M.move(M.id(), ...neck), facing), 0, 0.2, -2.6 * big), [1, 0.5, 0.22], 1.4 + 1.6 * run);
      }
      for (let i = 0; i < 12; i++) {
        if (run > 0 && i % 5 === 3) continue; // no one stands in her way
        const row = i >> 1, side = i % 2 ? 1 : -1;
        const f = s.canalFrame(side * (2.75 + (row % 2) * 3.9 + Math.sin(i * 7.3) * 0.35), 0, s.gate + 4.6 + row * 3 + Math.sin(i * 3.1) * 0.5, false);
        const m = M.ry(f, Math.atan2(f[12] - me[0], f[14] - me[2]));
        const beat = t * 0.45 + rnd(i) * 5, n = Math.floor(beat), snap = smooth((beat - n) / 0.05); // the head never glides: it is simply elsewhere
        const tilt = (q) => (rnd(i, q) - 0.5) * 1.1;
        const head = 'dddddbddbddb'[i] === 'b' ? 'beach' : 'duckHead';
        this.jester(m, { head, lift: i % 5 === 3 ? -1.25 : -0.4 + rnd(i, 3) * 0.2, tilt: tilt(n) + (tilt(n + 1) - tilt(n)) * snap, wave: i % 4 === 1 ? Math.sin(t * 1.6 + i) : null, size: 1.12 + rnd(i, 4) * 0.22 });
      }
      for (let i = 0; i < 9; i++) {
        const lane = (i % 3 - 1) * 2.7 + (rnd(i, 5) - 0.5) * 1.5;
        const high = 3.15 + rnd(i, 6) * 1.1 + (Math.abs(lane) < 1.2 ? 0.8 : 0);
        let f = s.canalFrame(lane, 11, s.gate + 5.2 + i * 1.65, false);
        f = M.rx(M.rz(f, Math.sin(t * 0.55 + i * 2.1) * 0.035), Math.sin(t * 0.43 + i) * 0.03);
        f = M.move(f, 0, high - 11, 0);
        const seen = smooth((8 - Math.hypot(f[12] - me[0], f[14] - me[2])) / 3); // they notice us
        this.hanged(M.ry(f, Math.atan2(f[12] - me[0], f[14] - me[2]) + (1 - seen) * (1.5 + Math.sin(t * 0.3 + i * 3) * 1.4)), i, 11 - high, seen);
      }
      for (let i = 0; i < 60; i++) { // embers, drawn towards the opening
        const r = (n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
        const u = (t * (0.08 + r(1) * 0.1) + r(2)) % 1;
        const f = s.canalFrame((r(3) - 0.5) * 13 * (1 - u * 0.6) + Math.sin(t + i) * 0.2, 0.1 + r(4) * 5 * u + Math.sin(t * 0.8 + i) * 0.15, s.gate + 1 + r(5) * 9 + u * 17, false);
        const near = Math.hypot(f[12] - s.cam.ro[0], f[13] - s.cam.ro[1], f[14] - s.cam.ro[2]);
        const z = (0.012 + r(6) * 0.018) * smooth((near - 1.5) / 5);
        this.lump(f, [0, 0, 0], [z, z, z], [1, 0.42, 0.1], { emit: 2.2 * Math.sin(u * Math.PI), only: 'world' });
      }
    }

    kit() {
      const s = this.stage;
      const r = this.winner < 0 ? -1 : s.time - this.decided;
      const { side, home } = this;
      return {
        heroes: this.heroes.map((id) => this.spots.find((x) => x.p.id === id)), prize: this.prize,
        t: s.time - this.start, r, o: this.winner, side,
        gone: this.left === null ? 0 : smooth((s.time - this.left) / 1.6),
        pr: (delay, length) => (r < 0 ? 0 : smooth((r - delay) / length)),
        wall: () => s.canalFrame(side * 3.75, 0, home + 1.56, false),
        alcove: () => M.ry(s.canalFrame(side * 3.45, 0, home + 0.75, false), side * 0.42),
        canal: (lane, ahead, y = 0) => s.canalFrame(lane, y, home + ahead),
      };
    }

    update(dt) {
      const s = this.stage;
      s.dt = dt;
      this.ducksTurned = 0; // 1: every duck on every float looks the other way
      s.filming = false;
      this.target = null;
      this.custom = null;
      this.layout(dt);
      if (this.scene) {
        const k = this.kit();
        if (this.left !== null && (s.z > this.home + 4 || s.time - this.left > 7)) this.scene = null;
        else this.scene.draw(this, k);
        const settled = this.left === null;
        const alcove = this.scene && this.scene.in === 'alcove';
        const lean = this.close ? 1 : 0.8;
        s.targetLook = !this.scene || !settled ? { yaw: 0, pitch: 0, lens: 1.25 }
          : this.custom || { yaw: alcove ? this.side * 0.42 * lean : this.scene.yaw || 0, pitch: (this.scene.pitch || 0) + (this.close ? 0.015 : 0), lens: this.close ? 1.55 : 1.28 };
      } else s.targetLook = { yaw: 0, pitch: 0, lens: 1.25 };
      if (this.wave) {
        this.drawSurge();
        if (this.wave && s.time > this.wave.at - 0.8) s.targetLook = { yaw: 0, pitch: 0.03, lens: 1.2 };
      }
      if (this.pipe) this.drawPipe();
      if (this.offering) this.drawOffer();
      if (s.ending === 'hell' && s.z > s.gate - 12) { this.drawHell(); if (s.z > s.gate) s.targetLook = { yaw: 0, pitch: 0.06, lens: 1.2 }; }
      if (this.torn) this.flicker();
      if (this.finale) this.drawFinale();
      if (this.gifts.length) this.drawGifts();
      this.drawPeople(dt);
    }

    // ---------- drawing helpers for the encounters ----------

    put(name, matrix, look) { this.stage.add(name, matrix, look); }
    duck(m, look) { this.stage.add('duck', m, look); }
    box(m, x, y, z, a, b, c, color, look) { this.stage.add('cube', M.size(M.move(m, x, y, z), a, b, c), { a: color, ...look }); }
    lump(m, p, [a, b, c], color, look) { this.stage.add('ball', M.size(M.move(m, ...p), a, b, c), { a: color, ...look }); }
    rod(m, p, q, r, color, look) {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const l = Math.hypot(...d);
      if (l > 0.001 && r > 0) this.stage.add('tube', M.aim(m, p, d, undefined, r, l), { a: color, ...look });
    }
    ripple(m, r) { this.stage.decal(2, M.size(M.move(M.id(), m[12], 0.012, m[14]), r, 1, r)); }
    shadow(m, r) { this.stage.decal(1, M.size(M.move(M.id(), m[12], 0.006, m[14]), r, 1, r)); }
    light(pos, col, strength) { this.stage.glow = { pos, col: col.map((c) => c * strength) }; }
    power(p) { this.stage.power = Math.min(this.stage.power, p); }
    flash(f) { this.stage.flash = f; }
    focus(p) { this.target = p; }
    view(yaw, pitch, lens) { this.custom = { yaw, pitch, lens }; }
    picture(paint) { paint(this.stage.picture.getContext('2d')); this.stage.hasPicture = true; }

    // A long dead arm: shoulder, elbow, wrist, and a hand that follows on.
    reach(m, from, elbow, wrist, { curl = 0, size = 1.4, hide = false, c = [1, 1, 1] } = {}) {
      if (hide) return;
      const col = DEAD.map((v, i) => v * c[i] * 0.95);
      this.rod(m, from, elbow, 0.026 * size, col, {});
      this.lump(m, elbow, [0.031 * size, 0.031 * size, 0.031 * size], col);
      this.rod(m, elbow, wrist, 0.021 * size, col, {});
      const d = [wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]];
      const l = Math.hypot(...d) || 1;
      const start = wrist.map((v, i) => v + (d[i] / l) * 0.07 * size);
      this.put('hand' + Math.round(curl * 2), M.aim(m, start, d, d[2] < -0.5 * l ? [0, -1, 0] : [0, -0.4, -1], size, size), { c });
    }

    // An arm on a torso model. side: -1 | 1
    reachArm(m, side, elbow, hand, color, curl = 0) {
      this.rod(m, [side * 0.185, 0.485, 0], elbow, 0.044, color);
      this.lump(m, [side * 0.185, 0.485, 0], [0.056, 0.056, 0.056], color);
      this.lump(m, elbow, [0.042, 0.042, 0.042], color);
      this.rod(m, elbow, hand, 0.036, color);
      const d = [hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]];
      this.put('hand' + curl, M.aim(m, hand, d, [0, -0.3, -1], 1.15, 1.15), { c: color.map((v, i) => v / DEAD[i]) });
    }

    tall(m, { lift = 0, tilt = 0, reach = 0, head = 'ghoul', size = 1, noArm = 0, emit = 0 } = {}) {
      const b = M.move(M.size(m, size), 0, lift, 0);
      this.put('tall', b, { emit });
      this.put(head, M.rz(M.rx(M.size(M.move(b, 0, 2.06, -0.03), 1.3), -0.12), tilt), { emit: emit * 0.12 });
      for (const s of [-1, 1]) {
        if (s === noArm) continue;
        const e = [s * (0.27 + reach * 0.1), 1.22 + reach * 0.28, 0.03 - reach * 0.25];
        const h = [s * (0.25 - reach * 0.05), 0.72 + reach * 0.85, -0.06 - reach * 0.62];
        this.reach(b, [s * 0.19, 1.7, 0.01], e, h, { curl: 0.5 * (1 - reach), size: 1.5, c: [0.32, 0.34, 0.33] });
      }
      this.ripple(m, 0.8);
      this.shadow(m, 0.6);
    }

    // A clown, taller than anyone should be. wave: -1..1, or null for hanging arms.
    jester(m, { lift = 0, tilt = 0, wave = null, size = 1, head = 'duckHead' } = {}) {
      const b = M.move(M.size(m, size), 0, lift, 0);
      this.put('jester', b);
      if (head === 'beach') this.put('beach', M.size(M.rx(M.rz(M.ry(M.move(b, 0, 2.27, -0.02), tilt * 2.5), 0.5 + tilt), 0.4), 0.33)); // no face, and it still looks
      else this.put(head, M.rz(M.rx(M.size(M.move(b, 0, 2.08, -0.03), 1.55), -0.1), tilt * 0.6));
      for (const s of [-1, 1]) {
        const up = wave !== null && s > 0;
        const shoulder = [s * 0.21, 1.68, 0.01];
        const e = up ? [0.47, 1.62, -0.12] : [s * 0.33, 1.22, 0.02];
        const h = up ? [0.5 + wave * 0.13, 2.05, -0.2] : [s * 0.3, 0.78, -0.1];
        this.reach(b, shoulder, e, h, { size: 1.7, c: [1.4, 1.2, 1.25] });
        this.rod(b, shoulder, e, 0.075, s > 0 ? [0.42, 0.03, 0.03] : [0.66, 0.6, 0.5]);
        this.lump(b, e, [0.078, 0.078, 0.078], [0.42, 0.03, 0.03]);
        this.rod(b, e, h.map((v, i) => e[i] + (v - e[i]) * 0.82), 0.066, s > 0 ? [0.66, 0.6, 0.5] : [0.42, 0.03, 0.03]);
        const cuff = h.map((v, i) => e[i] + (v - e[i]) * 0.84);
        this.lump(b, cuff, [0.1, 0.05, 0.1], [0.72, 0.67, 0.56]);
      }
      this.ripple(m, 0.95);
      this.shadow(m, 0.7);
    }

    // Someone in a bathing suit, tied by the feet to a rope of the given length. seen 0..1: reaches for us.
    hanged(m, i, rope, seen) {
      const t = this.stage.time, SIZE = 1.35;
      const b = M.size(M.rz(m, Math.PI), SIZE); // from here on, up is down
      const skin = [0.56, 0.5, 0.42].map((v) => v * (0.75 + (i % 4) * 0.12)), suit = SUIT[i % 8];
      this.put(i % 2 ? 'swimmer' : 'swimmerStriped', b, { a: suit, b: skin });
      const head = M.rx(M.ry(M.move(b, 0, 0.655, 0), Math.sin(t * 0.4 + i) * 0.25 * (1 - seen)), -0.45 * seen);
      this.put('head', head, { b: skin });
      this.put('hair' + [0, 3, 7, 2][i % 4], head, { a: HAIR[i % 8] });
      for (const s of [-1, 1]) {
        const sway = Math.sin(t * 0.7 + i + s) * 0.03;
        this.lump(b, [s * 0.18, 0.485, 0], [0.058, 0.058, 0.058], skin);
        this.reachArm(b, s, [s * (0.22 + seen * 0.03) + sway, 0.79, -0.04 - seen * 0.16], [s * 0.17 + sway * 2, 1.08 - seen * 0.03, -0.05 - seen * 0.36], skin);
        this.rod(b, [s * 0.09, -0.08, 0], [s * 0.075, -0.34, -0.01], 0.078, suit);
        this.rod(b, [s * 0.09, -0.08, 0], [s * 0.07, -0.58, -0.02], 0.062, skin);
        this.lump(b, [s * 0.07, -0.58, -0.02], [0.06, 0.06, 0.06], skin);
        this.rod(b, [s * 0.07, -0.58, -0.02], [s * 0.035, -1.04, 0.02], 0.044, skin);
        this.lump(b, [s * 0.04, -1.1, -0.03], [0.036, 0.075, 0.045], skin);
      }
      for (let q = 0; q < 3; q++) this.lump(b, [0, -0.97 - q * 0.03, 0.015], [0.092, 0.018, 0.062], [0.3, 0.22, 0.13]);
      this.rod(b, [0, -1.02, 0.02], [0, -rope / SIZE, 0.02], 0.016, [0.3, 0.22, 0.13]);
    }

    // One of the ducks in a race, waiting at m; the i-th to be quick enough gets the i-th of them.
    catchable(k, i, at, m, size) {
      const who = k.o === 0 && k.heroes[i];
      const take = who ? k.pr(0.2 + i * 0.35, 1.4) : 0;
      if (take === 1) return;
      if (!take) return this.duck(M.size(m, size));
      const q = [0, 1, 2].map((n) => at[12 + n] + (who.at[n] - (n === 2 ? 0.3 : 0) - at[12 + n]) * take);
      this.duck(M.size(M.ry(M.move(M.id(), q[0], q[1] + Math.sin(take * Math.PI) * 0.9, q[2]), take * 7 + i), size + (1.2 - size) * take));
    }

    // Head and shoulders above the surface.
    watcher(m, y) {
      const b = M.size(M.move(m, 0, y + 0.45, 0), 1.35);
      this.put('torso', b, { a: DARK, b: DEAD });
      this.put('ghoul', M.move(b, 0, 0.74, 0));
      this.ripple(m, 0.8);
    }

    // Hands come up around the floats and take hold.
    hands(k, delay, { just = -1, richest = false, sides = [-1, 1] } = {}) {
      const rich = richest ? this.spots.reduce((a, b) => (b.p.ducks > a.p.ducks ? b : a), this.spots[0]) : null;
      this.spots.forEach((s, i) => {
        if ((just >= 0 && i !== just) || (rich && s !== rich)) return;
        for (const side of rich ? [-1, 1, -2, 2] : sides) {
          const p = k.pr(delay + (i % 4) * 0.2 + (side > 0 ? 0.25 : 0) + (Math.abs(side) > 1 ? 0.5 : 0), 0.7) * (1 - k.pr(4.7, 0.9));
          if (!p) continue;
          const sg = Math.sign(side), x = Math.abs(side) > 1 ? 0.24 : 0.56, z = Math.abs(side) > 1 ? -0.52 : -0.2;
          const grip = k.r > delay + 1.1;
          this.reach(s.m, [sg * (x + 0.22), -0.95, z - 0.2], [sg * (x + 0.13), -0.5 + p * 0.38, z - 0.14], [sg * (x + 0.05 - (grip ? 0.04 : 0)), -0.42 + p * (grip ? 0.52 : 0.72), z - 0.03], { curl: grip ? 1 : 0, size: 1.65 });
          s.shake = Math.max(s.shake, grip ? p : 0);
        }
      });
    }

    // ---------- people ----------

    // Up to four abreast; more than that and half of them drift further ahead.
    layout(dt) {
      if (this.placed !== this.only) { this.places.clear(); this.placed = this.only; }
      const s = this.stage;
      const all = this.only ? this.players.filter((p) => p.id === this.only) : this.players;
      const n = all.length;
      const nearCount = n <= 4 ? n : Math.ceil(n / 2);
      const even = n > 4 && n % 2 === 0;
      this.spots = all.map((p, i) => {
        const near = i < nearCount;
        const count = near ? nearCount : n - nearCount;
        const j = near ? i : i - nearCount;
        const seed = p.slot * 1.7;
        // when someone is gone, the others drift together to close the gap
        const goal = [(j - (count - 1) / 2) * 1.08 + (even ? (near ? -0.24 : 0.24) : 0), near ? 3.3 : 5];
        const place = (this.places.get(p.id) || goal).map((v, q) => v + (goal[q] - v) * Math.min(1, dt * 1.4));
        this.places.set(p.id, place);
        const lane = place[0] + Math.sin(s.time * 0.5 + seed) * 0.05;
        const m = s.canalFrame(lane, Math.sin(s.time * 1.1 + seed) * 0.015, s.along(s.z, place[1] + Math.sin(s.time * 0.37 + seed * 2) * 0.1));
        return { p, m, base: m, near, seed, shake: 0, lift: !near && j % 2 ? 0.045 : 0, at: [m[12], m[13], m[14]] };
      });
    }

    drawPeople(dt) {
      const s = this.stage;
      const shown = new Set();
      const box = s.canvas;
      for (const spot of this.spots) {
        const { p, seed, near } = spot;
        if (spot.hidden) continue;
        const t = s.time;
        const drag = spot.shake * 0.12;
        let f = M.rx(M.rz(spot.m, Math.sin(t * 0.8 + seed) * 0.04 + Math.sin(t * 17 + seed) * drag * 0.6), Math.sin(t * 0.9 + seed * 2) * 0.03 + Math.sin(t * 13 + seed) * drag * 0.5);
        f = M.move(f, 0, -drag * 0.5, 0);
        this.shadow(f, 0.85);
        this.person(f, p, seed, dt, (spot.washed ? 1 : 0) + (spot.waiting || 0));

        const picture = this.reactions.get(p.id);
        if (picture) { // above the head, and above the name where that is; never off the screen
          const W = box.clientWidth, H = box.clientHeight, size = H * (near ? 0.18 : 0.14), q = s.project(M.point(spot.base, 0, 1.05, 0));
          const x = Math.max(size * 0.6, Math.min(W - size * 0.6, W / 2 + q.x * H)), y = Math.max(size * 1.15, Math.min(H * 0.97, (q.y - (near ? 0 : spot.lift + 0.035)) * H));
          picture.style.width = `${size}px`;
          picture.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
        }

        const label = this.labels.get(p.id);
        if (!label) continue;
        const q = s.project(near ? M.point(spot.base, 0, -0.08, -0.62) : M.point(spot.base, 0, 1.05, 0));
        label.classList.toggle('far', !near);
        label.style.transform = `translate(${box.clientWidth / 2 + q.x * box.clientHeight}px, ${(q.y - (near ? 0 : spot.lift)) * box.clientHeight}px) translate(-50%, ${near ? '0' : '-100%'})`;
        shown.add(p.id);
      }
      this.moves = this.moves.filter((m) => s.time - m.at < 1.6);
      for (const m of this.moves) {
        const p = smooth((s.time - m.at) / 1.6);
        const a = this.spots.find((x) => x.p.id === m.from), b = this.spots.find((x) => x.p.id === m.to);
        if (!a || !b || s.time < m.at) continue;
        const q = [0, 1, 2].map((i) => a.at[i] + (b.at[i] - a.at[i]) * p);
        this.duck(M.size(M.ry(M.move(M.id(), q[0], q[1] + 0.12 + Math.sin(p * Math.PI) * 0.75, q[2] - 0.3), p * 9), 1.25));
      }
      for (const [id, label] of this.labels) label.style.visibility = shown.has(id) ? 'visible' : 'hidden';
      for (const [id, picture] of this.reactions) picture.style.visibility = shown.has(id) ? 'visible' : 'hidden';
    }

    // missing: how many of their ducks are not aboard, whatever the count says: washed away, or still on their way
    // odd: { yellow, shrink: 0..1, beak: the head of a duck, facing: where the head is turned, ghost: not really here }
    person(f, p, seed, dt, missing = 0, odd = {}) {
      const t = this.stage.time;
      const grey = (c) => (p.connected ? c : mix3(c, [0.2, 0.22, 0.21], 0.8));
      const turned = (c) => mix3(c, [0.95, 0.68, 0.1], odd.yellow || 0);
      const skin = turned(grey(SKIN[p.slot]));
      const suit = turned(grey(SUIT[p.slot]));
      this.put('ring', M.move(f, 0, 0.05, 0), { a: grey(rgb(p.color).map((c) => c * 1.15)) });
      if (odd.shrink >= 1) return;
      if (odd.shrink) f = M.size(M.move(f, 0, 0.12 * odd.shrink, 0), 1 - 0.85 * odd.shrink);

      const breathe = Math.sin(t * 1.3 + seed) * 0.006;
      const b = M.rx(M.move(f, Math.sin(t * 0.31 + seed) * 0.012, 0.07 + breathe, -0.03), -0.09);
      this.put(p.slot % 2 ? 'swimmer' : 'swimmerStriped', M.ry(b, Math.PI), { a: suit, b: skin });

      // heads follow whatever is out there
      let want = Math.sin(t * 0.23 + seed) * 0.35, nod = 0;
      if (this.target) {
        const dx = this.target[0] - f[12], dz = this.target[2] - f[14], dy = this.target[1] - 0.8;
        want = Math.max(-1.25, Math.min(1.25, Math.atan2(dx, dz) - Math.atan2(f[8], f[10])));
        nod = Math.max(-0.5, Math.min(0.6, Math.atan2(dy, Math.hypot(dx, dz))));
      }
      if (odd.facing !== undefined) { want = odd.facing; nod = 0; }
      const h = this.heads.get(p.id) || { yaw: 0, nod: 0 };
      const ease = Math.min(1, dt * (2.2 + (p.slot % 3) * 0.8));
      h.yaw += (want - h.yaw) * ease;
      h.nod += (nod - h.nod) * ease;
      this.heads.set(p.id, h);
      const head = M.rx(M.ry(M.move(b, 0, 0.655, 0.0), Math.PI + h.yaw), h.nod);
      if (odd.beak) this.put('duckHead', M.size(M.move(head, 0, -0.02, 0), 1.05));
      else {
        this.put('head', head, { b: skin });
        this.put('hair' + p.slot, head, { a: turned(grey(HAIR[p.slot])) });
      }

      for (const s of [-1, 1]) {
        const elbow = [s * 0.335, 0.235, -0.07], wrist = [s * 0.415, 0.115, 0.05];
        this.lump(b, [s * 0.18, 0.485, 0], [0.058, 0.058, 0.058], skin);
        this.rod(b, [s * 0.18, 0.485, 0], [s * 0.27, 0.34, -0.04], 0.046, skin);
        this.rod(b, [s * 0.255, 0.365, -0.035], elbow, 0.037, skin);
        this.lump(b, elbow, [0.038, 0.038, 0.038], skin);
        this.rod(b, elbow, wrist, 0.031, skin);
        this.lump(b, [wrist[0] + s * 0.01, wrist[1] - 0.005, wrist[2] + 0.04], [0.034, 0.024, 0.055], skin);
        const knee = [s * 0.13, 0.17, 0.5 + s * 0.015];
        this.rod(f, [s * 0.09, 0.0, 0.08], knee, 0.06, skin);
        this.rod(f, [s * 0.09, 0.0, 0.08], [s * 0.11, 0.085, 0.29], 0.068, suit); // the suit has legs
        this.lump(f, knee, [0.06, 0.06, 0.06], skin);
        this.rod(f, knee, [s * 0.14, -0.28, 0.66 + Math.sin(t * 1.4 + seed + s) * 0.05], 0.043, skin);
      }

      // ducks along the rim, filling in from the back, where we can see them
      const kept = odd.ghost ? p.ducks : this.offering ? Math.max(0, p.ducks - this.offering.given) : p.ducks - missing;
      for (let i = 0; i < kept; i++) {
        const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4;
        this.duck(M.ry(M.move(f, Math.sin(a) * 0.42, 0.145, -Math.cos(a) * 0.42), -a + Math.sin(i * 7 + seed) * 0.7 + this.ducksTurned * Math.PI));
      }
    }
  };
})();
