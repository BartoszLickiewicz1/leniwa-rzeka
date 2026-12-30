// The prologue: a few pictures made of layers, which slide past one another at different speeds as the camera moves.
// All of it is drawn here, no image files. A picture is painted once, when its page begins; then only its layers move.
window.LR = window.LR || {};

(() => {
  const W = 1600, H = 900;   // a layer; larger than the view, so that it has somewhere to slide
  const VW = 1280, VH = 720; // the view
  const TAU = Math.PI * 2;
  const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const blank = (w = W, h = H) => { const n = document.createElement('canvas'); n.width = w; n.height = h; return n; };

  // ---------- brushes ----------

  const down = (c, y0, y1, ...stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const glow = (c, x, y, r, color, a = 1) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(0.4, `rgba(${color},${a * 0.35})`); g.addColorStop(1, `rgba(${color},0)`);
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const line = (c, pts, width, color) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); c.moveTo(...pts[0]);
    if (pts.length === 4) c.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); else pts.slice(1).forEach((p) => c.lineTo(...p));
    c.stroke();
  };
  const dot = (c, x, y, rx, ry, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
  const tiles = (c, x, y, w, h, size, base, joint) => {
    c.fillStyle = base; c.fillRect(x, y, w, h);
    for (let j = 0; j * size < h; j++) for (let i = 0; i * size < w; i++) { c.fillStyle = `rgba(${rnd(i, j) > 0.5 ? '255,255,255' : '0,20,20'},${rnd(j, i) * 0.07})`; c.fillRect(x + i * size, y + j * size, size, size); }
    c.strokeStyle = joint; c.lineWidth = Math.max(1, size / 22);
    c.beginPath();
    for (let i = 0; i <= w / size; i++) { c.moveTo(x + i * size, y); c.lineTo(x + i * size, y + h); }
    for (let j = 0; j <= h / size; j++) { c.moveTo(x, y + j * size); c.lineTo(x + w, y + j * size); }
    c.stroke();
  };
  // Water seen from just above: bright flecks, larger the nearer they are.
  const water = (c, y0, y1, far, near, fleck = '190,240,235', seed = 1) => {
    c.fillStyle = down(c, y0, y1, far, near); c.fillRect(0, y0, W, y1 - y0);
    for (let i = 0; i < 150; i++) {
      const k = rnd(i, seed) ** 1.6, y = y0 + (y1 - y0) * k, w = 14 + 120 * k * rnd(i, seed + 1);
      c.strokeStyle = `rgba(${fleck},${0.05 + 0.2 * rnd(i, seed + 2)})`; c.lineWidth = 1 + 3.5 * k;
      const x = rnd(i, seed + 3) * W;
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - 7 * k, x + w, y); c.stroke();
    }
  };
  const over = (c, fill, mode = 'source-atop') => { c.save(); c.globalCompositeOperation = mode; c.fillStyle = fill; c.fillRect(0, 0, W, H); c.restore(); };
  const leaf = (c, x, y, len, angle, color) => { // one frond of a potted palm
    c.save(); c.translate(x, y); c.rotate(angle);
    line(c, [[0, 0], [len * 0.3, -len * 0.16], [len * 0.7, -len * 0.14], [len, len * 0.12]], len * 0.018, color);
    c.lineWidth = len * 0.03; c.strokeStyle = color;
    for (let i = 2; i < 17; i++) for (const s of [-1, 1]) { const u = i / 17, px = u * len, py = -len * 0.42 * u * (1 - u) * 1.15 + u * u * len * 0.1; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + len * 0.07, py + s * len * 0.05, px + len * 0.13, py + s * len * 0.24 * (1 - u * 0.6) + len * 0.05); c.stroke(); }
    c.restore();
  };
  const pipe = (c, pts, width, color, light) => { line(c, pts, width, color); c.save(); c.translate(0, -width * 0.22); line(c, pts, width * 0.24, light); c.restore(); };

  // ---------- people, always from behind ----------

  const HAIR = ['#2a1c14', '#15110f', '#7a4321', '#1d1a1c', '#b08a4a', '#3a2a20', '#0f0d0d', '#5b3a28'];
  const SKIN = ['#c99a7c', '#8a5a40', '#d9b095', '#6b4431', '#cfa283', '#a87457', '#e0bda3', '#7d523c'];
  const SUIT = ['#26344f', '#6d2a25', '#1f4a3c', '#41305c', '#23484f', '#5a3b20', '#2b2b30', '#6a2c4a'];

  const hoop = (c, x, y, r, color, from, to, flat = 0.4) => {
    const arc = (dy, w, col, dash) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.setLineDash(dash || []); c.beginPath(); c.ellipse(x, y + dy, r, r * flat, 0, from, to); c.stroke(); c.setLineDash([]); };
    arc(r * 0.05, r * 0.46, 'rgba(0,15,18,.5)');
    arc(0, r * 0.42, color);
    arc(0, r * 0.42, 'rgba(240,240,228,.85)', [r * 0.5, r * 0.62]);
    arc(-r * 0.1, r * 0.09, 'rgba(255,255,255,.35)');
  };
  const beads = (c, x, y, r, from, to, n) => { for (let i = 0; i < n; i++) { const a = lerp(from, to, (i + 0.5) / n); dot(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.4, r * 0.05, r * 0.03, 'rgba(255,255,255,.25)'); } };
  // Dominik's float: a duck.
  const duckFront = (c, x, y, r) => {
    line(c, [[x + r * 0.9, y - r * 0.05], [x + r * 1.0, y - r * 0.6]], r * 0.36, '#c99a1e');
    dot(c, x + r * 1.02, y - r * 0.78, r * 0.34, r * 0.31, '#e0b52c');
    c.fillStyle = '#c2571b'; c.beginPath(); c.moveTo(x + r * 1.28, y - r * 0.86); c.quadraticCurveTo(x + r * 1.66, y - r * 0.82, x + r * 1.62, y - r * 0.68); c.quadraticCurveTo(x + r * 1.42, y - r * 0.62, x + r * 1.26, y - r * 0.66); c.fill();
    dot(c, x + r * 1.13, y - r * 0.88, r * 0.055, r * 0.07, '#0c0a08');
    dot(c, x + r * 0.93, y - r * 0.93, r * 0.12, r * 0.06, 'rgba(255,255,255,.35)');
  };
  const sitter = (c, x, y, r, i, color, duck = false) => {
    dot(c, x, y + r * 0.42, r * 1.25, r * 0.3, 'rgba(0,20,24,.35)');
    const paint = duck ? '#d8ab26' : color;
    if (duck) duckFront(c, x, y, r);
    const half = (a, b) => { if (duck) { c.strokeStyle = paint; c.lineWidth = r * 0.42; c.lineCap = 'butt'; c.beginPath(); c.ellipse(x, y, r, r * 0.4, 0, a, b); c.stroke(); beads(c, x, y - r * 0.08, r, a, b, 9); } else hoop(c, x, y, r, paint, a, b); };
    half(Math.PI, TAU);
    const skin = SKIN[i % 8], suit = SUIT[i % 8], hair = HAIR[i % 8];
    for (const s of [-1, 1]) line(c, [[x + s * r * 0.36, y - r * 0.92], [x + s * r * 0.72, y - r * 0.5], [x + s * r * 0.86, y - r * 0.14]], r * 0.17, skin);
    c.fillStyle = suit; c.beginPath(); c.moveTo(x - r * 0.4, y - r * 1.02); c.quadraticCurveTo(x, y - r * 1.18, x + r * 0.4, y - r * 1.02); c.lineTo(x + r * 0.34, y + r * 0.2); c.lineTo(x - r * 0.34, y + r * 0.2); c.fill();
    dot(c, x, y - r * 1.0, r * 0.2, r * 0.13, skin);
    line(c, [[x, y - r * 1.02], [x, y - r * 1.2]], r * 0.2, skin);
    dot(c, x, y - r * 1.46, r * 0.29, r * 0.34, hair);
    if (i % 2) { c.fillStyle = hair; c.beginPath(); c.moveTo(x - r * 0.29, y - r * 1.5); c.lineTo(x + r * 0.29, y - r * 1.5); c.lineTo(x + r * 0.25, y - r * 0.86); c.lineTo(x - r * 0.25, y - r * 0.86); c.fill(); }
    half(0, Math.PI);
  };
  const stander = (c, x, y, h, i, { ring, hug = false } = {}) => {
    const skin = SKIN[i % 8], suit = SUIT[i % 8], hair = HAIR[i % 8];
    dot(c, x, y, h * 0.16, h * 0.022, 'rgba(0,0,0,.45)');
    for (const s of [-1, 1]) { line(c, [[x + s * h * 0.05, y - h * 0.46], [x + s * h * 0.052, y - h * 0.02]], h * 0.066, skin); dot(c, x + s * h * 0.06, y - h * 0.008, h * 0.04, h * 0.018, skin); }
    if (hug) for (const s of [-1, 1]) line(c, [[x + s * h * 0.1, y - h * 0.77], [x + s * h * 0.155, y - h * 0.62], [x + s * h * 0.06, y - h * 0.6]], h * 0.05, skin);
    else for (const s of [-1, 1]) line(c, [[x + s * h * 0.115, y - h * 0.77], [x + s * h * 0.15, y - h * 0.58], [x + s * h * 0.155, y - h * 0.42]], h * 0.048, skin);
    c.fillStyle = i % 2 ? suit : skin; c.beginPath(); c.moveTo(x - h * 0.13, y - h * 0.8); c.quadraticCurveTo(x, y - h * 0.86, x + h * 0.13, y - h * 0.8); c.lineTo(x + h * 0.095, y - h * 0.5); c.lineTo(x - h * 0.095, y - h * 0.5); c.fill();
    c.fillStyle = suit; c.beginPath(); c.moveTo(x - h * 0.1, y - h * 0.54); c.lineTo(x + h * 0.1, y - h * 0.54); c.lineTo(x + h * 0.112, y - h * 0.36); c.lineTo(x + h * 0.012, y - h * 0.36); c.lineTo(x, y - h * 0.42); c.lineTo(x - h * 0.012, y - h * 0.36); c.lineTo(x - h * 0.112, y - h * 0.36); c.fill();
    line(c, [[x, y - h * 0.8], [x, y - h * 0.87]], h * 0.06, skin);
    dot(c, x, y - h * 0.925, h * 0.066, h * 0.076, hair);
    if (i % 2) { c.fillStyle = hair; c.fillRect(x - h * 0.062, y - h * 0.93, h * 0.124, h * 0.17); }
    if (ring) { c.lineCap = 'butt'; c.strokeStyle = 'rgba(0,10,12,.5)'; c.lineWidth = h * 0.085; const rx = x + h * 0.2, ry = y - h * 0.33; c.beginPath(); c.arc(rx + 3, ry + 4, h * 0.13, 0, TAU); c.stroke(); c.strokeStyle = ring; c.lineWidth = h * 0.08; c.beginPath(); c.arc(rx, ry, h * 0.13, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(240,240,228,.85)'; c.setLineDash([h * 0.1, h * 0.104]); c.stroke(); c.setLineDash([]); }
  };

  // ---------- the endless canal: one arch inside another ----------

  const VP = 455, STEP = 0.7;
  let arch = null;
  const archway = () => {
    if (arch) return arch;
    arch = blank();
    const c = arch.getContext('2d');
    tiles(c, 0, 0, W, H, 50, '#93aba4', 'rgba(20,50,52,.55)');
    c.fillStyle = 'rgba(28,70,104,.75)'; c.fillRect(0, 600, W, 50);
    const shape = (g) => { c.beginPath(); c.moveTo(330 - g, H); c.lineTo(330 - g, 420); c.bezierCurveTo(330 - g, 90 - g, 1270 + g, 90 - g, 1270 + g, 420); c.lineTo(1270 + g, H); c.closePath(); };
    shape(34); c.fillStyle = '#6f8a86'; c.fill();
    c.globalCompositeOperation = 'destination-out'; shape(0); c.fillStyle = '#000'; c.fill(); c.globalCompositeOperation = 'source-over';
    return arch;
  };
  // lit(n): how bright the lamp of the n-th arch is; travel: how far we have drifted, in arches
  const canal = (c, travel, lit, end = '1,6,7', fogs = 0.3) => {
    c.fillStyle = `rgb(${end})`; c.fillRect(-W, -H, W * 3, H * 3);
    const part = travel - Math.floor(travel), img = archway(), size = (n) => STEP ** (n - part) * 1.28;
    let day = 0;
    for (let n = 11; n >= -1; n--) {
      const s = size(n);
      if (s > 2.6) continue;
      c.save(); c.translate(W / 2, VP); c.scale(s, s); c.translate(-W / 2, -VP);
      c.drawImage(img, 0, 0);
      const l = lit(n + Math.floor(travel), n - part);
      day += l / (1.6 + Math.max(0, n - part));
      if (l > 0.02) { c.fillStyle = `rgba(235,240,215,${0.95 * l})`; c.beginPath(); c.moveTo(670, 196); c.lineTo(930, 196); c.lineTo(900, 226); c.lineTo(700, 226); c.fill(); c.globalCompositeOperation = 'lighter'; glow(c, 800, 215, 520, '150,180,150', 0.42 * l); c.globalCompositeOperation = 'source-over'; }
      c.restore();
      c.fillStyle = `rgba(${end},${n > 0 ? fogs : fogs * 0.4 * Math.max(0, 1 + n - part)})`; c.fillRect(-W, -H, W * 3, H * 3);
    }
    // One sheet of water through all of them, up to the foot of every arch.
    const near = [22, 104, 106].map((v) => v * (0.3 + 0.7 * Math.min(1, day * 0.9)) | 0), g = c.createLinearGradient(0, VP, 0, H + 60);
    g.addColorStop(0, `rgb(${end})`); g.addColorStop(0.3, `rgb(${near.map((v) => v * 0.5 | 0)})`); g.addColorStop(1, `rgb(${near})`);
    c.save(); c.beginPath();
    for (let n = 11; n >= -1; n--) { const y = VP + 245 * size(n), y2 = VP + 245 * size(n - 1), wide = size(n - 1) > 2.6 ? W * 2 : 470 * size(n - 1); c.rect(W / 2 - wide, y, wide * 2, y2 - y + 1); if (wide > W) break; }
    c.clip(); c.fillStyle = g; c.fillRect(-W, VP, W * 3, H * 2);
    for (let i = 0; i < 90; i++) {
      const s = STEP ** (((rnd(i) * 12 - travel) % 12 + 12) % 12) * 2.6, x = W / 2 + (rnd(i, 1) - 0.5) * 1500 * s, w = (20 + rnd(i, 2) * 90) * s;
      c.strokeStyle = `rgba(170,235,225,${(0.06 + rnd(i, 3) * 0.24) * Math.min(1, 0.25 + day) * Math.min(1, s * 2.4)})`; c.lineWidth = 0.6 + 3 * s;
      c.beginPath(); c.moveTo(x - w, VP + 255 * s); c.quadraticCurveTo(x, VP + 248 * s, x + w, VP + 255 * s); c.stroke();
    }
    c.restore();
  };
  // Large words in the picture, worn like the lettering of a place long closed.
  const lettering = (text, size, y, wide = 1130, tones = ['#e4e6d2', '#a9b5a4', '#4c5f58']) => {
    const n = blank(), c = n.getContext('2d');
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const font = (s) => { c.font = `${s}px Georgia, 'Times New Roman', serif`; };
    font(size); size = Math.min(size, size * wide / c.measureText(text).width); font(size);
    c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = 26;
    c.fillStyle = down(c, y - size * 0.75, y + size * 0.1, ...tones);
    c.fillText(text, W / 2, y); c.fillText(text, W / 2, y);
    c.shadowBlur = 0;
    for (let i = 0; i < 260; i++) { c.globalCompositeOperation = 'destination-out'; dot(c, rnd(i, 21) * W, y - size * 0.8 + rnd(i, 22) * size, 1 + rnd(i, 23) * size * 0.022, 1 + rnd(i, 24) * size * 0.014, `rgba(0,0,0,${0.3 + rnd(i, 25) * 0.6})`); }
    return n;
  };
  const heading = (text) => { const img = lettering(text, 104, 262, 1100, ['#ffffee', '#eef0de', '#b9c4b4']); return { depth: 0.35, live: (c, t) => { c.fillStyle = down(c, 0, 420, 'rgba(0,5,6,.8)', 'rgba(0,5,6,.62)', 'rgba(0,5,6,0)'); c.fillRect(-W, -60, W * 3, 480); c.globalAlpha = ease((t - 0.25) / 0.5) * (Math.sin(t * 31) * Math.sin(t * 7.3) > 0.9 ? 0.5 : 1); c.drawImage(img, 0, 0); c.globalAlpha = 1; } }; };
  const toy = (c, x, y, r, side = 1, shade = 0) => { // a bath duck
    c.save(); c.translate(x, y); c.scale(side, 1);
    dot(c, 0, r * 0.42, r * 1.25, r * 0.16, 'rgba(0,12,14,.45)');
    c.fillStyle = '#d3a423'; c.beginPath(); c.moveTo(-r * 1.15, -r * 0.42); c.quadraticCurveTo(-r * 0.95, r * 0.46, 0, r * 0.44); c.quadraticCurveTo(r * 0.98, r * 0.42, r * 0.8, -r * 0.24); c.quadraticCurveTo(r * 0.1, -r * 0.1, -r * 0.5, -r * 0.2); c.quadraticCurveTo(-r * 0.85, -r * 0.22, -r * 1.15, -r * 0.42); c.fill();
    dot(c, r * 0.42, -r * 0.68, r * 0.5, r * 0.47, '#dfb32c');
    c.fillStyle = '#bd531a'; c.beginPath(); c.moveTo(r * 0.82, -r * 0.8); c.quadraticCurveTo(r * 1.3, -r * 0.78, r * 1.28, -r * 0.6); c.quadraticCurveTo(r * 1.0, -r * 0.48, r * 0.8, -r * 0.54); c.fill();
    dot(c, r * 0.56, -r * 0.8, r * 0.085, r * 0.11, '#0b0908'); dot(c, r * 0.59, -r * 0.84, r * 0.025, r * 0.03, '#fff');
    line(c, [[-r * 0.45, -r * 0.02], [-r * 0.2, r * 0.22], [r * 0.2, r * 0.18]], r * 0.07, 'rgba(120,80,10,.5)');
    dot(c, r * 0.28, -r * 0.93, r * 0.18, r * 0.08, 'rgba(255,255,255,.35)');
    c.restore();
  };
  const crew = (colors, y, r, spread) => ({ depth: 1.0, bob: 5, paint: (c) => {
    const n = colors.length, back = n > 4 ? Math.floor(n / 2) : 0;
    colors.slice(0, back).forEach((col, i) => sitter(c, W / 2 + (i - (back - 1) / 2) * spread * 0.86, y - r * 1.1, r * 0.76, i, col));
    colors.slice(back).forEach((col, i) => sitter(c, W / 2 + (i - (n - back - 1) / 2) * spread, y + (i % 2) * r * 0.16, r, i + back, col));
    over(c, 'rgba(4,26,30,.38)');
  } });

  // ---------- the pictures ----------
  // from, to: where the camera is, in x, y and closeness. parts: painted once ({ depth, paint, blur, bob }) or anew every
  // frame ({ depth, live(c, t, step, since) }), from the farthest to the nearest.

  const pictures = {
    // A sunny afternoon. A boy who will not go in.
    boy: () => ({
      from: [-0.9, 0.95, 0.0], to: [0.8, 0.8, 0.06], time: 9,
      parts: [
        { depth: 0.12, paint: (c) => {
          tiles(c, 0, 0, W, H, 40, '#b9c9bd', 'rgba(70,100,96,.35)');
          for (let i = 0; i < 5; i++) { const x = 90 + i * 300; c.fillStyle = down(c, 60, 470, '#f4eecb', '#e8d9a2', '#cfd8b8'); c.fillRect(x, 60, 235, 400); c.fillStyle = 'rgba(80,110,90,.35)'; for (let k = 0; k < 6; k++) dot(c, x + 20 + k * 42, 440 - rnd(i, k) * 40, 38, 46, 'rgba(98,122,84,.55)'); c.strokeStyle = '#7f948b'; c.lineWidth = 9; c.strokeRect(x, 60, 235, 400); c.beginPath(); c.moveTo(x + 117, 60); c.lineTo(x + 117, 460); c.moveTo(x, 250); c.lineTo(x + 235, 250); c.stroke(); }
        } },
        { depth: 0.28, paint: (c) => {
          for (const x of [250, 690, 1240]) { c.fillStyle = '#7d9389'; c.fillRect(x, 0, 34, 560); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x + 4, 0, 7, 560); }
          pipe(c, [[1640, 60], [1180, 60], [1420, 330], [960, 330]], 74, '#a33f32', '#d98a74');
          pipe(c, [[960, 330], [640, 330], [720, 520], [470, 540]], 74, '#a33f32', '#d98a74');
          pipe(c, [[-40, 150], [300, 130], [180, 380], [420, 500]], 60, '#c08a22', '#ecc873');
        } },
        { depth: 0.45, paint: (c) => {
          water(c, 520, 700, '#5cb3ab', '#2f8f8e', '240,255,245');
          c.fillStyle = '#d6dccb'; c.fillRect(0, 506, W, 20); c.fillStyle = 'rgba(40,100,120,.6)'; c.fillRect(0, 526, W, 10);
        } },
        { depth: 0.52, bob: 4, paint: (c) => { [[300, 585, 40, '#c8453f'], [520, 610, 46, '#5570c4'], [1010, 590, 41, '#5f9e58'], [1230, 618, 48, '#d88a2c'], [1420, 584, 38, '#8f5bb5']].forEach(([x, y, r, col], i) => sitter(c, x, y, r, i + 2, col)); } },
        { depth: 0.8, paint: (c) => {
          c.fillStyle = down(c, 690, H, '#c3cbb8', '#8d9b8d'); c.beginPath(); c.moveTo(0, 700); c.quadraticCurveTo(800, 660, W, 706); c.lineTo(W, H); c.lineTo(0, H); c.fill();
          c.strokeStyle = 'rgba(60,85,80,.35)'; c.lineWidth = 2; for (let i = -14; i < 30; i++) { c.beginPath(); c.moveTo(800 + (i - 8) * 70, 684); c.lineTo(800 + (i - 8) * 190, H); c.stroke(); } for (let j = 0; j < 5; j++) { c.beginPath(); c.moveTo(0, 716 + j * j * 11); c.lineTo(W, 716 + j * j * 11); c.stroke(); }
          c.save(); c.translate(790, 800); c.transform(1, 0, -0.9, 0.35, 0, 0); c.fillStyle = 'rgba(20,40,40,.35)'; c.fillRect(-26, 0, 52, 210); dot(c, 0, 230, 30, 34, 'rgba(20,40,40,.35)'); c.restore();
          stander(c, 800, 806, 262, 0, { hug: true });
          c.strokeStyle = '#d8ab26'; c.lineWidth = 34; c.beginPath(); c.ellipse(930, 792, 62, 22, 0, 0, TAU); c.stroke(); duckFront(c, 930, 786, 62);
        } },
        { depth: 1.45, blur: 7, paint: (c) => {
          for (let i = 0; i < 6; i++) leaf(c, 60, 860, 520, -1.5 + i * 0.27, i % 2 ? '#1c3527' : '#142a20');
          for (let i = 0; i < 6; i++) leaf(c, 1570, 900, 560, -2.9 + i * 0.27, i % 2 ? '#1c3527' : '#142a20');
        } },
      ],
    }),

    // He goes in after all.
    enter: () => ({
      from: [0.6, 0.6, 0.0], to: [-0.25, 0.5, 0.25], time: 9,
      parts: [
        { depth: 0.3, live: (c, t) => canal(c, 0.12, (n) => (n < 1 ? 0.75 : 0.16 / n), '1,7,8', 0.5) },
        { depth: 0.6, live: (c, t) => { // drifting away, smaller and darker, until there is nothing to see
          const u = Math.min(1, t / 7.6), s = 0.55 ** (u * 4.4), y = VP + 325 * s;
          c.save(); c.globalAlpha = 1 - ease((u - 0.72) / 0.26);
          c.translate(800 + Math.sin(t * 0.9) * 16 * s, y + Math.sin(t * 2) * 3 * s); c.scale(s, s);
          sitter(c, 0, 0, 96, 0, '', true); c.restore();
          glow(c, 800, VP + 60 * s, 520, '1,7,8', 0.85 * ease(u * 1.05));
        } },
        { depth: 1.5, blur: 9, bob: 6, paint: (c) => { // the others, looking elsewhere
          [[120, 930, 190, 3, '#c8453f'], [1500, 950, 210, 5, '#5570c4']].forEach(([x, y, r, i, col]) => sitter(c, x, y, r, i, col));
          over(c, 'rgba(6,30,34,.62)');
        } },
      ],
    }),

    // They looked for him.
    search: () => ({
      from: [0.75, 0.95, 0.08], to: [-0.7, 0.9, 0.0], time: 8.5,
      parts: [
        { depth: 0.15, paint: (c) => { tiles(c, 0, 0, W, H, 44, '#1c2f30', 'rgba(0,0,0,.5)'); for (let i = 0; i < 5; i++) { c.fillStyle = down(c, 70, 420, '#0b1a26', '#122a35'); c.fillRect(100 + i * 300, 70, 220, 350); c.strokeStyle = '#0a1516'; c.lineWidth = 10; c.strokeRect(100 + i * 300, 70, 220, 350); } glow(c, 460, 170, 210, '150,185,205', 0.3); } },
        { depth: 0.4, paint: (c) => {
          c.fillStyle = '#0c1718'; c.fillRect(0, 512, W, 60);
          [[310, 540, 190, 2], [560, 545, 210, 4], [980, 542, 200, 6], [1270, 548, 216, 0]].forEach(([x, y, h, i]) => stander(c, x, y, h, i));
          over(c, 'rgba(3,10,12,.9)');
        } },
        { depth: 0.42, live: (c, t) => {
          c.globalCompositeOperation = 'lighter';
          [[340, 400, 0.5], [590, 398, 1.7], [1010, 400, 3.1], [1300, 398, 4.4]].forEach(([x, y, p], i) => {
            const a = Math.PI / 2 + Math.sin(t * (0.5 + i * 0.09) + p) * 0.62, l = 480, w = 0.13;
            const g = c.createRadialGradient(x, y, 4, x, y, l); g.addColorStop(0, 'rgba(235,235,190,.6)'); g.addColorStop(0.5, 'rgba(190,205,170,.16)'); g.addColorStop(1, 'rgba(150,180,160,0)');
            c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a - w) * l, y + Math.sin(a - w) * l); c.lineTo(x + Math.cos(a + w) * l, y + Math.sin(a + w) * l); c.fill();
            glow(c, x, y, 34, '255,250,215', 0.9);
          });
          c.globalCompositeOperation = 'source-over';
        } },
        { depth: 0.75, paint: (c) => { water(c, 590, H, 'rgba(13,48,54,.88)', '#04181c', '120,190,190', 5); } },
        { depth: 0.8, live: (c, t) => { // what they found
          const y = 712 + Math.sin(t * 1.3) * 5;
          c.save(); c.translate(790, y); c.rotate(Math.sin(t * 0.9) * 0.035);
          dot(c, 0, 28, 150, 26, 'rgba(0,8,10,.5)');
          c.strokeStyle = '#b48d22'; c.lineWidth = 42; c.beginPath(); c.ellipse(0, 0, 100, 38, 0, 0, TAU); c.stroke(); beads(c, 0, -9, 100, 0, TAU, 18); duckFront(c, 0, 0, 100); c.restore();
          for (let i = 0; i < 3; i++) { const k = (t * 0.28 + i / 3) % 1; c.strokeStyle = `rgba(150,215,210,${0.35 * (1 - k)})`; c.lineWidth = 3; c.beginPath(); c.ellipse(790, 736, 120 + k * 260, 24 + k * 52, 0, 0, TAU); c.stroke(); }
        } },
        { depth: 1.5, blur: 5, paint: (c) => { // striped tape across the entrance
          c.save(); c.translate(0, 800); c.rotate(-0.045); c.fillStyle = '#7f7a6c'; c.fillRect(-60, 0, W + 160, 46); c.fillStyle = '#6d1f1a'; for (let i = 0; i < 20; i++) { c.beginPath(); c.moveTo(i * 100 - 60, 0); c.lineTo(i * 100 - 10, 0); c.lineTo(i * 100 - 40, 46); c.lineTo(i * 100 - 90, 46); c.fill(); } c.restore();
          c.fillStyle = '#05090a'; c.fillRect(150, 0, 60, H);
        } },
      ],
    }),

    // The place, closed for years.
    legend: () => ({
      from: [-1, 0.3, 0.0], to: [0.9, -0.2, 0.14], time: 12,
      parts: [
        { depth: 0.04, paint: (c) => { c.fillStyle = down(c, 0, 760, '#060b16', '#10222c', '#2b3f3c'); c.fillRect(0, 0, W, H); for (let i = 0; i < 160; i++) dot(c, rnd(i) * W, rnd(i, 1) * 480, 0.7 + rnd(i, 2) * 1.3, 0.7 + rnd(i, 2) * 1.3, `rgba(220,230,235,${0.2 + rnd(i, 3) * 0.6})`); glow(c, 1130, 210, 330, '190,205,190', 0.45); dot(c, 1130, 210, 58, 58, '#d9dcc6'); dot(c, 1112, 196, 13, 10, 'rgba(120,130,118,.5)'); dot(c, 1146, 228, 17, 12, 'rgba(120,130,118,.4)'); } },
        { depth: 0.14, blur: 16, drift: 9, paint: (c) => { for (let i = 0; i < 26; i++) dot(c, rnd(i, 4) * W, 170 + rnd(i, 5) * 190, 90 + rnd(i, 6) * 150, 14 + rnd(i, 7) * 26, 'rgba(56,74,82,.5)'); } },
        { depth: 0.25, paint: (c) => { c.fillStyle = '#0b1716'; c.beginPath(); c.moveTo(0, 640); for (let x = 0; x <= W; x += 16) c.lineTo(x, 590 - 46 * Math.sin(x * 0.0043 + 1) - rnd(x) * 34); c.lineTo(W, H); c.lineTo(0, H); c.fill(); } },
        { depth: 0.5, paint: (c) => {
          pipe(c, [[1000, 380], [1420, 330], [1500, 600], [1180, 620]], 54, '#3c2420', '#5e4038');
          pipe(c, [[1180, 620], [960, 640], [1010, 720], [1330, 730]], 54, '#3c2420', '#5e4038');
          for (const x of [1210, 1390]) { c.fillStyle = '#0a1313'; c.fillRect(x, 420, 14, 340); }
          c.fillStyle = down(c, 280, 760, '#2a4243', '#12201f'); c.beginPath(); c.moveTo(330, 760); c.lineTo(330, 520); c.bezierCurveTo(360, 250, 1010, 250, 1040, 520); c.lineTo(1040, 760); c.fill();
          c.save(); c.clip(); c.strokeStyle = '#0a1514'; c.lineWidth = 7; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(685, 270); c.quadraticCurveTo(360 + i * 60, 330, 330 + i * 65, 560); c.stroke(); } for (const y of [350, 440, 530]) { c.beginPath(); c.moveTo(300, y + 20); c.quadraticCurveTo(685, y - 40, 1070, y + 20); c.stroke(); } c.restore();
          c.fillStyle = '#0a1312'; c.fillRect(300, 560, 770, 200);
          for (let i = 0; i < 9; i++) { c.fillStyle = '#16292a'; c.fillRect(330 + i * 82, 600, 56, 90); }
          c.fillStyle = '#04090a'; c.fillRect(640, 610, 96, 150);
        } },
        { depth: 0.5, live: (c, t) => { // someone has left a light on
          const on = Math.sin(t * 13) * Math.sin(t * 5.1) > 0.72 || (t > 6.4 && t < 6.7) ? 0.15 : 1;
          c.fillStyle = `rgba(150,225,205,${0.75 * on})`; c.fillRect(822, 600, 56, 90); c.globalCompositeOperation = 'lighter'; glow(c, 850, 640, 190, '90,190,170', 0.5 * on); c.globalCompositeOperation = 'source-over';
          const x = 836 + ease((t - 5) / 4) * 30; if (t > 4.6 && t < 9.4 && on === 1) { dot(c, x, 648, 7, 9, '#0b1f1d'); c.fillStyle = '#0b1f1d'; c.fillRect(x - 10, 656, 20, 34); }
        } },
        { depth: 0.9, paint: (c) => {
          c.fillStyle = down(c, 740, H, '#0c1614', '#050a09'); c.fillRect(0, 744, W, H);
          c.strokeStyle = '#132420'; for (let i = 0; i < 420; i++) { const x = rnd(i, 8) * W, y = 748 + rnd(i, 9) * 130; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 20); c.lineTo(x + (rnd(i, 10) - 0.5) * 18, y - 16 - rnd(i, 11) * 18); c.stroke(); }
          dot(c, 700, 830, 210, 20, 'rgba(90,140,135,.28)');
        } },
        { depth: 1.5, blur: 3, paint: (c) => {
          c.strokeStyle = '#030606'; c.lineWidth = 5; c.beginPath(); for (let i = -20; i < 44; i++) { c.moveTo(i * 44, 470); c.lineTo(i * 44 + 440, 910); c.moveTo(i * 44 + 440, 470); c.lineTo(i * 44, 910); } c.stroke();
          for (const x of [70, 560, 1050, 1540]) { c.fillStyle = '#030606'; c.fillRect(x, 420, 26, 500); } c.fillRect(0, 462, W, 14);
          c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(640, 900); c.lineTo(660, 640); c.lineTo(760, 560); c.lineTo(900, 610); c.lineTo(960, 900); c.fill(); // somebody has cut a way in
        } },
      ],
    }),

    // Those who are about to try it: as many as there are players, in their colours.
    friends: (colors) => ({
      from: [0.8, 0.95, 0.0], to: [-0.5, 0.95, 0.1], time: 7.5,
      parts: [
        { depth: 0.2, live: (c, t) => canal(c, 0.3, (n) => (n === 1 ? 0.8 - 0.3 * (Math.sin(t * 17) > 0.9) : n < 1 ? 0 : 0.12), '2,10,12', 0.36) },
        { depth: 0.75, paint: (c) => {
          c.fillStyle = down(c, 730, H, '#3f5350', '#1c2a29'); c.fillRect(0, 736, W, H); c.fillStyle = 'rgba(170,200,185,.4)'; c.fillRect(0, 730, W, 8);
          c.strokeStyle = 'rgba(0,10,10,.45)'; c.lineWidth = 2; for (let i = -8; i < 26; i++) { c.beginPath(); c.moveTo(800 + (i - 8) * 80, 738); c.lineTo(800 + (i - 8) * 180, H); c.stroke(); }
          const n = colors.length, gap = Math.min(210, 1050 / n);
          colors.forEach((col, i) => stander(c, 780 + (i - (n - 1) / 2) * gap, 800 + (i % 2) * 22, 330 - (i * 37) % 46, i, { ring: col }));
          over(c, 'rgba(4,20,24,.34)');
        } },
        { depth: 1.5, blur: 8, paint: (c) => { for (let i = 0; i < 6; i++) leaf(c, 1590, 880, 520, -2.95 + i * 0.27, '#06110e'); c.fillStyle = '#071010'; c.fillRect(110, 0, 90, H); } },
      ],
    }),

    // They say it three times, and each time some of the lamps go out.
    chant: (colors) => ({
      from: [0, 0.9, 0.0], to: [0, 0.95, 0.16], time: 8.5,
      parts: [
        { depth: 0.55, live: (c, t, step, since) => canal(c, 0.2 + t * 0.045, (n) => { const out = n >= 5 ? 1 : n >= 2 ? 2 : 3; return step < out ? 0.8 : step === out ? 0.8 * (1 - ease((since - 0.75) / 0.12)) * (Math.sin(since * 60) > -0.4 ? 1 : 0.3) : 0; }, '1,6,8', 0.24) },
        { depth: 0.9, live: (c, t, step, since) => { for (let i = 0; i < 3; i++) { const k = since * 0.55 - i * 0.16; if (k > 0 && k < 1) { c.strokeStyle = `rgba(170,235,225,${0.5 * (1 - k)})`; c.lineWidth = 5 * (1 - k) + 1; c.beginPath(); c.ellipse(800, 745, 130 + k * 760, 30 + k * 170, 0, 0, TAU); c.stroke(); } } } },
        crew(colors, 745, 92, 236),
        { depth: 1, live: (c, t, step) => { c.fillStyle = `rgba(0,5,7,${0.16 * step})`; c.fillRect(-W, -H, W * 3, H * 3); } },
      ],
    }),

    // Around this bend there ought to be a pool. Step 1: there is not.
    bend: (colors) => ({
      from: [-0.35, 0.95, 0.0], to: [0.25, 0.95, 0.08], time: 12,
      parts: [
        { depth: 0.3, live: (c, t, step, since) => { const open = step ? ease((since - 0.2) / 2.6) : 0; canal(c, step ? 0.4 + since * 0.33 : 0.4, (n, near) => (step ? (0.25 + 0.45 * (rnd(n) > 0.35)) * open * Math.max(0, 1 - near / 13) : 0), step ? '2,9,9' : '6,22,24', 0.2); } },
        { depth: 0.35, live: (c, t, step, since) => { // daylight, or so it seems
          const k = step ? 1 - ease(since / 0.5) : 1;
          if (k > 0) { c.globalCompositeOperation = 'lighter'; glow(c, 1130, 440, 760, '250,225,150', 0.85 * k * (0.93 + 0.07 * Math.sin(t * 2))); c.globalCompositeOperation = 'source-over'; }
        } },
        { depth: 0.6, live: (c, t, step, since) => { // the corner itself: it slides out of the way as we come round
          const x = (step ? ease(since / 3.4) : 0) * -1500 - t * 9, img = LR.Story.corner || (LR.Story.corner = corner());
          c.drawImage(img, x - 100, 0);
        } },
        { depth: 0.7, live: (c, t, step, since) => { const g = c.createLinearGradient(0, 690, 0, H); g.addColorStop(0, 'rgba(20,84,88,0)'); g.addColorStop(0.25, 'rgba(14,66,72,.9)'); g.addColorStop(1, '#062a30'); c.fillStyle = g; c.fillRect(-300, 690, W + 600, 400); } },
        crew(colors, 755, 90, 232),
        { depth: 1, live: (c, t, step, since) => { if (step) { c.fillStyle = `rgba(0,4,5,${0.6 * ease((since - 4.6) / 1.9)})`; c.fillRect(-W, -H, W * 3, H * 3); } } },
      ],
    }),
  };

  Object.assign(pictures, {
    // The words themselves, above their own reflection.
    title: (colors, head) => {
      const words = lettering(head, 210, 440, 1120);
      return {
        from: [0, 0.2, 0.0], to: [0, 0, 0.12], time: 7,
        parts: [
          { depth: 0.3, live: (c, t) => canal(c, 0.4 + t * 0.2, (n, near) => 0.3 * Math.max(0, 1 - near / 9) * (rnd(n) > 0.4) * (1 - ease((t - 3.6) / 2.4)), '0,3,4', 0.3) },
          { depth: 0.4, live: (c, t) => {
            const on = ease((t - 0.5) / 0.25) * (t < 1.7 && Math.sin(t * 47) > 0.3 ? 0.25 : Math.sin(t * 29) * Math.sin(t * 6.1) > 0.88 ? 0.45 : 1);
            c.fillStyle = 'rgba(0,2,3,.45)'; c.fillRect(-W, -H, W * 3, H * 3);
            c.globalAlpha = on; c.drawImage(words, 0, 0);
            for (let y = 0; y < 230; y += 4) { // in the water, upside down and never still
              const from = 446 - y * 1.12; c.globalAlpha = on * 0.5 * (1 - y / 230);
              c.drawImage(words, 0, from - 5, W, 5, Math.sin(y * 0.11 + t * 2.3) * (2 + y * 0.075) + Math.sin(y * 0.31 - t * 3.1) * y * 0.03, 470 + y, W, 5);
            }
            c.globalAlpha = 1;
          } },
          { depth: 1, live: (c, t) => { c.fillStyle = `rgba(0,2,3,${ease((t - 5.2) / 1.2)})`; c.fillRect(-W, -H, W * 3, H * 3); } },
        ],
      };
    },

    // One: what is scratched beneath the tiles can be seen only where the light falls.
    signs: (colors, head) => {
      const marks = blank(), m = marks.getContext('2d');
      for (let j = 0; j < 3; j++) for (let i = 0; i < 17; i++) { const x = 420 + i * 46 + rnd(i, j) * 8, y = 425 + j * 92; for (let k = 0; k < 2 + Math.floor(rnd(i, j + 5) * 3); k++) line(m, [[x + rnd(i * 7 + k, j) * 30, y + rnd(i * 5 + k, j + 1) * 50], [x + rnd(i * 3 + k, j + 2) * 34, y + rnd(i * 11 + k, j + 3) * 56]], 2.5 + rnd(k, i) * 2, 'rgba(30,14,8,.9)'); }
      return {
        from: [0.7, 0.5, 0.0], to: [-0.6, 0.4, 0.12], time: 9,
        parts: [
          { depth: 0.3, paint: (c) => {
            c.fillStyle = '#8b7f68'; c.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) dot(c, rnd(i) * W, rnd(i, 1) * H, 2 + rnd(i, 2) * 16, 2 + rnd(i, 3) * 9, `rgba(${rnd(i, 4) > 0.5 ? '40,30,20' : '200,190,160'},.12)`);
            c.drawImage(marks, 0, 0);
          } },
          { depth: 0.36, paint: (c) => {
            tiles(c, 0, 0, W, H, 66, '#8fa9a2', 'rgba(16,46,48,.7)');
            c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
            for (let j = 5; j < 11; j++) for (let i = 5; i < 19; i++) if (Math.hypot((i - 11.8) / 6.6, (j - 7.9) / 2.7) + rnd(i, j) * 0.35 < 1.08) c.fillRect(i * 66 + 1, j * 66 + 1, 64, 64);
            c.globalCompositeOperation = 'source-over';
          } },
          { depth: 0.4, live: (c, t) => {
            const x = 560 + ease(t / 6.5) * 480 + Math.sin(t * 1.7) * 24, y = 545 + Math.sin(t * 1.1) * 46;
            const g = c.createRadialGradient(x, y, 40, x, y, 1000); g.addColorStop(0, 'rgba(255,240,190,.10)'); g.addColorStop(0.2, 'rgba(20,20,10,.25)'); g.addColorStop(0.36, 'rgba(0,8,10,.88)'); g.addColorStop(1, 'rgba(0,5,6,.96)');
            c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
          } },
          heading(head),
          { depth: 1.2, blur: 4, bob: 4, paint: (c) => { sitter(c, 1270, 850, 150, 1, colors[0]); sitter(c, 300, 880, 160, 0, colors[1]); over(c, 'rgba(1,8,10,.8)'); } },
        ],
      };
    },

    // Two: a wall of water, at the end of the canal, and then nearer.
    wave: (colors, head) => ({
      from: [-0.4, 0.95, 0.0], to: [0.3, 0.9, 0.14], time: 9,
      parts: [
        { depth: 0.3, live: (c, t) => canal(c, 0.3, (n, near) => 0.75 * Math.max(0, 1 - near / 8) * (Math.sin(t * 23 + n * 2) > -0.5 ? 1 : 0.3) * (1 - 0.6 * ease(t / 7)), '1,7,9', 0.24) },
        { depth: 0.6, live: (c, t) => {
          const s = 0.14 + 0.98 * ease(t / 8.4) ** 1.7, foot = VP + 275 * s, top = VP - 95 * s, half = 640 * s;
          const crest = (x) => top + Math.sin(x * 0.012 / s + t * 3) * 14 * s + Math.sin(x * 0.031 / s - t * 4) * 8 * s;
          c.beginPath(); c.moveTo(800 - half, foot); for (let i = 0; i <= 60; i++) { const x = -half + (i / 60) * half * 2; c.lineTo(800 + x, crest(x)); } c.lineTo(800 + half, foot); c.closePath();
          c.fillStyle = down(c, top - 10, foot, '#7fc2ba', '#1f6a6c', '#052629'); c.fill();
          for (let i = 0; i < 34; i++) { const x = (rnd(i) - 0.5) * 2 * half * 0.97, k = (rnd(i, 1) + t * 0.5) % 1; c.strokeStyle = `rgba(190,240,232,${0.3 * (1 - k)})`; c.lineWidth = 3 * s + 0.5; c.beginPath(); c.moveTo(800 + x, lerp(foot, crest(x), k)); c.lineTo(800 + x * 0.985, lerp(foot, crest(x), Math.min(1, k + 0.22))); c.stroke(); }
          for (let i = 0; i < 90; i++) { const x = (rnd(i, 2) - 0.5) * 2 * half, u = (rnd(i, 3) + t * (0.7 + rnd(i, 4))) % 1; dot(c, 800 + x, crest(x) - Math.sin(u * Math.PI) * 60 * s * rnd(i, 5) + 8 * s, (2 + rnd(i, 6) * 8) * s, (2 + rnd(i, 7) * 6) * s, 'rgba(225,245,240,.6)'); }
        } },
        heading(head),
        crew(colors, 765, 88, 226),
      ],
    }),

    // Three: ducks, near and far, and all of them looking the same way. Almost all.
    ducks: (colors, head) => ({
      from: [-1, 0.6, 0.0], to: [0.9, 0.5, 0.08], time: 8.5,
      parts: [
        { depth: 0.12, paint: (c) => { tiles(c, 0, 0, W, H, 46, '#2c4a49', 'rgba(0,14,16,.6)'); c.fillStyle = down(c, 0, 480, 'rgba(0,6,8,.85)', 'rgba(0,10,12,.2)'); c.fillRect(0, 0, W, 480); c.fillStyle = 'rgba(16,42,66,.8)'; c.fillRect(0, 380, W, 40); water(c, 440, H, '#0f4a4c', '#0a3338', '160,225,215', 9); } },
        { depth: 0.3, bob: 3, paint: (c) => { for (let i = 0; i < 17; i++) toy(c, 40 + i * 96 + rnd(i) * 30, 486 + rnd(i, 1) * 34, 20 + rnd(i, 2) * 7); over(c, 'rgba(6,34,38,.55)'); } },
        { depth: 0.55, bob: 5, paint: (c) => { for (let i = 0; i < 9; i++) toy(c, 70 + i * 185 + rnd(i, 3) * 50, 580 + rnd(i, 4) * 40, 42 + rnd(i, 5) * 10, i === 5 ? -1 : 1); over(c, 'rgba(4,26,30,.3)'); } },
        { depth: 0.2, live: (c, t) => { c.globalCompositeOperation = 'lighter'; glow(c, 800, 420, 620, '120,170,120', 0.28 + 0.04 * Math.sin(t * 9)); c.globalCompositeOperation = 'source-over'; } },
        heading(head),
        { depth: 0.95, bob: 8, paint: (c) => { [[250, 760, 82], [690, 742, 92], [1190, 768, 86]].forEach(([x, y, r]) => toy(c, x, y, r)); } },
        { depth: 1.5, blur: 9, bob: 9, paint: (c) => { toy(c, 1480, 850, 190, -1); over(c, 'rgba(2,16,18,.55)'); } },
      ],
    }),

    // Four: and after that there is nothing more to be explained.
    pray: (colors, head) => ({
      from: [0, 0.6, 0.0], to: [0, 0.5, 0.2], time: 8,
      parts: [
        { depth: 0.4, live: (c, t) => canal(c, 0.2 + t * 0.42, (n, near) => 0.8 * Math.max(0, 1 - near / 10) * ease((5.2 - t) * 0.55 - near * 0.12 + 0.6), '0,4,5', 0.22) },
        { depth: 0.7, live: (c, t) => { const n = colors.length, r = 40; c.save(); colors.forEach((col, i) => sitter(c, 800 + (i - (n - 1) / 2) * Math.min(100, 620 / n) + Math.sin(t * 0.7 + i) * 5, 650 + (i % 2) * 26 + Math.sin(t * 1.3 + i * 2) * 3, r, i, col)); c.restore(); } },
        { depth: 0.75, live: (c, t) => { c.fillStyle = `rgba(0,3,4,${0.2 + 0.7 * ease((t - 2.4) / 3)})`; c.fillRect(-W, -H, W * 3, H * 3); } },
        heading(head),
      ],
    }),
  });

  // The near wall of the bend, lit along its edge.
  const corner = () => {
    const n = blank(1500, H), c = n.getContext('2d');
    tiles(c, 0, -10, 1080, H + 20, 60, '#6f8f8a', 'rgba(10,40,42,.6)');
    c.fillStyle = 'rgba(24,60,92,.8)'; c.fillRect(0, 590, 1080, 60);
    for (let i = 0; i < 8; i++) { c.save(); c.transform(1, 0, 0, 1, 0, 0); c.fillStyle = `rgba(250,226,160,${0.05 + i * 0.035})`; c.fillRect(1080 - (8 - i) * 14, 0, (8 - i) * 14 + 1, H); c.restore(); }
    const g = c.createLinearGradient(0, 0, 1080, 0); g.addColorStop(0, 'rgba(0,10,12,.88)'); g.addColorStop(0.75, 'rgba(0,14,16,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 1080, H);
    return n;
  };

  // ---------- the projector ----------

  LR.Story = class {
    constructor(canvas) {
      this.canvas = canvas;
      canvas.width = VW; canvas.height = VH;
      this.c = canvas.getContext('2d');
      this.name = null;
      this.running = false;
    }

    // step: how far the picture itself has got; the same picture may stay for several pages
    show(name, step, colors, head = '') {
      const now = performance.now() / 1000;
      if (name !== this.name) {
        this.name = name;
        const p = pictures[name](colors.length > 1 ? colors : [...colors, '#5570c4', '#d88a2c'], head); // a story needs friends
        for (const part of p.parts) if (part.paint) {
          let img = blank();
          part.paint(img.getContext('2d'));
          if (part.blur) { const soft = blank(), b = soft.getContext('2d'); b.filter = `blur(${part.blur}px)`; b.drawImage(img, 0, 0); img = soft; }
          part.img = img;
        }
        this.picture = p;
        this.began = now;
      }
      this.step = step;
      this.stepped = now;
      if (!this.running) { this.running = true; requestAnimationFrame(() => this.loop()); }
    }

    hide() { this.running = false; this.name = this.picture = null; }

    loop() {
      if (!this.running) return;
      this.draw(performance.now() / 1000);
      requestAnimationFrame(() => this.loop());
    }

    draw(now) {
      const { c, picture: p } = this;
      const t = now - this.began, since = now - this.stepped;
      const u = Math.min(1.15, t / p.time), k = u * 0.75 + ease(u) * 0.25; // never quite still
      const cam = [0, 1, 2].map((i) => lerp(p.from[i], p.to[i], k));
      const jump = t < 0.4 ? 1 - t / 0.4 : 0; // the tape skips as the picture changes
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = '#020505'; c.fillRect(0, 0, VW, VH);
      p.parts.forEach((part, i) => {
        const z = 1 + cam[2] * part.depth, sway = Math.sin(now * 0.7 + i) * 2 * part.depth;
        c.save();
        c.setTransform(z, 0, 0, z, VW / 2 - (W / 2) * z - cam[0] * part.depth * 100 + sway, VH / 2 - (H / 2) * z - cam[1] * part.depth * 60);
        if (part.img) {
          const y = part.bob ? Math.sin(now * 1.25 + i) * part.bob : 0;
          if (part.drift) { const x = (now * part.drift) % W; c.drawImage(part.img, x, y); c.drawImage(part.img, x - W, y); } else c.drawImage(part.img, 0, y);
        } else part.live(c, t, this.step, since);
        c.restore();
      });
      this.tape(now, jump);
    }

    // The same worn cassette as the rest of the game.
    tape(now, jump) {
      const { c } = this;
      if (!this.noise) {
        this.noise = blank(256, 256);
        const n = this.noise.getContext('2d'), d = n.createImageData(256, 256);
        for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255; }
        n.putImageData(d, 0, 0);
        const s = blank(1, 4).getContext('2d'); s.fillStyle = 'rgba(0,0,0,.26)'; s.fillRect(0, 0, 1, 2);
        this.lines = c.createPattern(s.canvas, 'repeat');
        this.edge = c.createRadialGradient(VW / 2, VH * 0.46, VH * 0.35, VW / 2, VH * 0.46, VW * 0.66);
        this.edge.addColorStop(0, 'rgba(0,0,0,0)'); this.edge.addColorStop(1, 'rgba(0,3,4,.86)');
        this.foot = down(c, VH * 0.76, VH, 'rgba(0,3,4,0)', 'rgba(0,3,4,.82)');
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      const slip = jump > 0 ? 9 : rnd(Math.floor(now * 8)) > 0.93 ? 1 : 0;
      for (let i = 0; i < slip; i++) { const y = Math.random() * VH, h = 6 + Math.random() * 60, x = (Math.random() - 0.5) * (30 + 260 * jump); c.drawImage(this.canvas, 0, y, VW, h, x, y, VW, h); }
      c.fillStyle = 'rgba(30,80,70,.10)'; c.fillRect(0, 0, VW, VH);
      c.fillStyle = this.edge; c.fillRect(0, 0, VW, VH);
      c.fillStyle = this.foot; c.fillRect(0, 0, VW, VH);
      c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.2 + 0.5 * jump;
      const ox = -Math.random() * 512, oy = -Math.random() * 512;
      for (let y = oy; y < VH; y += 512) for (let x = ox; x < VW; x += 512) c.drawImage(this.noise, x, y, 512, 512);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.fillStyle = this.lines; c.fillRect(0, 0, VW, VH);
      if (jump > 0) { c.fillStyle = `rgba(0,4,5,${jump * 0.75})`; c.fillRect(0, 0, VW, VH); }
    }
  };
})();
