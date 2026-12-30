// Matrices, and solid models grown from distance functions (so limbs and faces melt together
// instead of looking like stacked blocks). No model files: everything is computed at start-up.
//
// Space: x right, y up (0 = waterline), z away from the camera. Models face -z, towards us.
window.LR = window.LR || {};

(() => {
  // ---------- matrices: column-major arrays, always returned as new ones ----------
  const mul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const M = {
    mul,
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    move: (m, x, y, z) => mul(m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
    ry: (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
    rx: (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, // + tips the top away
    rz: (m, a) => { const c = Math.cos(a), s = Math.sin(a); return mul(m, [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }, // + tips the top left
    size: (m, x, y = x, z = x) => mul(m, [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]),
    point: (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]],
    // Stands at p with its y axis along dir and its front (-z) turned as far as possible towards face.
    aim: (m, p, dir, face = [0, 0, -1], w = 1, h = 1) => {
      const n = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
      const y = n(dir);
      let f = [-face[0], -face[1], -face[2]];
      let d = f[0] * y[0] + f[1] * y[1] + f[2] * y[2];
      if (Math.abs(d) > 0.98 * Math.hypot(...f)) { f = [0.3, 0.2, 1]; d = f[0] * y[0] + f[1] * y[1] + f[2] * y[2]; }
      const z = n([f[0] - y[0] * d, f[1] - y[1] * d, f[2] - y[2] * d]);
      const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
      return mul(m, [x[0] * w, x[1] * w, x[2] * w, 0, y[0] * h, y[1] * h, y[2] * h, 0, z[0] * w, z[1] * w, z[2] * w, 0, p[0], p[1], p[2], 1]);
    },
  };

  // ---------- distance functions ----------
  const hyp = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const smax = (a, b, k) => -smin(-a, -b, k);
  const ball = (x, y, z, cx, cy, cz, r) => hyp(x - cx, y - cy, z - cz) - r;
  const egg = (x, y, z, cx, cy, cz, a, b, c) => {
    x -= cx; y -= cy; z -= cz;
    const k0 = hyp(x / a, y / b, z / c);
    const k1 = hyp(x / (a * a), y / (b * b), z / (c * c));
    return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  };
  const rod = (x, y, z, ax, ay, az, bx, by, bz, r, r2 = r) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const h = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
    return hyp(x - ax - dx * h, y - ay - dy * h, z - az - dz * h) - r - (r2 - r) * h;
  };
  const brick = (x, y, z, cx, cy, cz, a, b, c, r) => {
    const qx = Math.abs(x - cx) - a + r, qy = Math.abs(y - cy) - b + r, qz = Math.abs(z - cz) - c + r;
    return hyp(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };

  // ---------- meshes: 12 floats a vertex: position, normal, colour, (emission, gloss, tint slot) ----------

  // Surface nets over a grid. paint(x,y,z) -> [r, g, b, emission, gloss, slot]
  const grow = (dist, paint, [x0, y0, z0, x1, y1, z1], res) => {
    const h = Math.max(x1 - x0, y1 - y0, z1 - z0) / res;
    const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1;
    const f = new Float32Array(nx * ny * nz);
    for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) f[n] = dist(x0 + i * h, y0 + j * h, z0 + k * h);
    const ids = new Int32Array(nx * ny * nz).fill(-1);
    const v = [], idx = [];
    const step = [1, nx, nx * ny];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const at = i + nx * (j + ny * k);
      let mask = 0, cx = 0, cy = 0, cz = 0, count = 0;
      for (let c = 0; c < 8; c++) if (f[at + (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * nx * ny] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      for (let a = 0; a < 8; a++) for (let axis = 0; axis < 3; axis++) {
        if (a & (1 << axis)) continue;
        const b = a | (1 << axis);
        if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
        const fa = f[at + (a & 1) + ((a >> 1) & 1) * nx + (a >> 2) * nx * ny];
        const fb = f[at + (b & 1) + ((b >> 1) & 1) * nx + (b >> 2) * nx * ny];
        const t = fa / (fa - fb);
        cx += (a & 1) + (axis === 0 ? t : 0); cy += ((a >> 1) & 1) + (axis === 1 ? t : 0); cz += (a >> 2) + (axis === 2 ? t : 0);
        count++;
      }
      const x = x0 + (i + cx / count) * h, y = y0 + (j + cy / count) * h, z = z0 + (k + cz / count) * h;
      const e = h * 0.5;
      const gx = dist(x + e, y, z) - dist(x - e, y, z), gy = dist(x, y + e, z) - dist(x, y - e, z), gz = dist(x, y, z + e) - dist(x, y, z - e);
      const l = hyp(gx, gy, gz) || 1;
      ids[at] = v.length / 12;
      v.push(x, y, z, gx / l, gy / l, gz / l, ...paint(x, y, z));
      // stitch the quads around the three grid edges that start here
      for (let axis = 0; axis < 3; axis++) {
        if ((mask & 1) === ((mask >> (1 << axis)) & 1)) continue;
        const u = step[(axis + 1) % 3], w = step[(axis + 2) % 3];
        const q = [ids[at], ids[at - u], ids[at - u - w], ids[at - w]];
        if (q.some((n) => n === undefined || n < 0)) continue;
        idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
    }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  };

  // A surface from a grid of (u, v) in 0..1.
  const sheet = (nu, nv, fn, paint = () => [1, 1, 1, 0, 0.2, 1]) => {
    const v = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, n] = fn(i / nu, j / nv); v.push(...p, ...n, ...paint(...p)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  };
  const join = (...parts) => {
    const v = [], idx = [];
    for (const p of parts) { const base = v.length / 12; v.push(...p.v); idx.push(...Array.from(p.i, (n) => n + base)); }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  };
  const TAU = Math.PI * 2;
  const round = (paint, top = 0, nu = 28, nv = 18) => sheet(nu, nv, (a, b) => {
    const t = top + b * (Math.PI - top), s = Math.sin(t);
    const p = [Math.cos(a * TAU) * s, -Math.cos(t), Math.sin(a * TAU) * s];
    return [p, p];
  }, paint);

  // ---------- paint ----------
  const TINT_A = 1, TINT_B = 2;
  const noise = (x, y, z) => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return s - Math.floor(s); };
  const DEAD = [0.62, 0.68, 0.58];

  // ---------- the models ----------

  const hairShell = (x, y, z, grow_ = 0) => {
    const d = egg(x, y, z, 0, 0.108, 0.014, 0.104 + grow_, 0.13 + grow_, 0.121 + grow_) + 0.0025 * Math.sin(x * 190 + z * 60) * Math.sin(y * 40);
    return smax(d, -(z + 0.035 + (y - 0.165) * 0.85), 0.02); // open at the face
  };
  const hair = {
    0: (x, y, z) => smax(hairShell(x, y, z), 0.045 - y - z * 0.25, 0.02),
    1: (x, y, z) => smin(hairShell(x, y, z), smax(egg(x, y, z, 0, -0.06, 0.055, 0.115, 0.23, 0.06), -(z + 0.0), 0.03), 0.04),
    2: (x, y, z) => smin(smax(hairShell(x, y, z), 0.04 - y, 0.02), ball(x, y, z, 0, 0.225, 0.075, 0.052), 0.015),
    3: (x, y, z) => smax(hairShell(x, y, z, 0.022) + 0.014 * Math.sin(x * 75) * Math.sin(y * 75) * Math.sin(z * 75), 0.05 - y, 0.03),
    4: (x, y, z) => smax(hairShell(x, y, z, -0.006), 0.06 - y - z * 0.2, 0.015),
    5: (x, y, z) => smin(smax(hairShell(x, y, z), 0.04 - y, 0.02), rod(x, y, z, 0, 0.14, 0.14, 0.01, -0.13, 0.17, 0.036, 0.016), 0.02),
    6: (x, y, z) => smax(egg(x, y, z, 0, 0.112, 0.01, 0.106, 0.133, 0.122), 0.085 - y + z * -0.25, 0.006),
    7: (x, y, z) => smax(hairShell(x, y, z, 0.004), 0.02 - y, 0.03),
  };

  const ghoul = (mouth) => {
    const sockets = (x, y, z) => ball(Math.abs(x), y, z, 0.043, 0.127, -0.112, 0.036);
    const maw = (x, y, z) => egg(x, y, z, 0, 0.004 - mouth * 0.03, -0.1, 0.04 - mouth * 0.01, 0.007 + mouth * 0.05, 0.05);
    const eye = (x, y, z) => ball(Math.abs(x), y, z, 0.042, 0.125, -0.086, 0.0085);
    const body = (x, y, z) => {
      let d = egg(x, y, z, 0, 0.13, 0.012, 0.095, 0.145, 0.117);
      d = smin(d, egg(x, y, z, 0, 0.0 - mouth * 0.045, -0.03, 0.055, 0.082 + mouth * 0.03, 0.066), 0.05);
      d = smin(d, rod(Math.abs(x), y, z, 0.01, 0.166, -0.103, 0.06, 0.163, -0.082, 0.013), 0.03); // brow
      d = smin(d, egg(Math.abs(x), y, z, 0.056, 0.068, -0.07, 0.02, 0.014, 0.02), 0.03); // cheekbones
      d = smin(d, rod(x, y, z, 0, 0.115, -0.108, 0, 0.07, -0.122, 0.007, 0.012), 0.02);
      d = smin(d, egg(Math.abs(x), y, z, 0.096, 0.09, 0.015, 0.012, 0.032, 0.02), 0.01);
      d = smin(d, rod(x, y, z, 0, 0.0, 0.03, 0, -0.24, 0.035, 0.043, 0.05), 0.05);
      d = smax(d, -sockets(x, y, z), 0.016);
      d = smax(d, -maw(x, y, z), 0.01);
      return d;
    };
    const locks = (x, y, z) => smax(egg(x, y, z, 0, 0.09, 0.03, 0.108, 0.17, 0.118) + 0.006 * Math.sin(x * 120 + y * 14), -(z + 0.01 + (y - 0.2) * 0.75), 0.03);
    return {
      dist: (x, y, z) => Math.min(body(x, y, z), eye(x, y, z), locks(x, y, z)),
      paint: (x, y, z) => {
        if (eye(x, y, z) < 0.003) return [0.95, 0.97, 0.85, 0.9, 0.9, 0];
        if (locks(x, y, z) < 0.004) return [0.035, 0.04, 0.035, 0, 0.8, 0];
        const hole = Math.min(sockets(x, y, z), maw(x, y, z));
        const k = Math.max(0, Math.min(1, (hole + 0.004) / 0.022)); // skin darkens into the hollows
        const g = 0.86 + 0.2 * noise(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90));
        return [DEAD[0] * g * (0.05 + 0.95 * k), DEAD[1] * g * (0.04 + 0.96 * k), DEAD[2] * g * (0.04 + 0.96 * k), 0, 0.5 * k, 0];
      },
    };
  };

  // Long, over-jointed fingers. curl 0 = reaching, 1 = gripping.
  const claw = (curl) => {
    const bones = [];
    for (let i = 0; i < 4; i++) {
      let x = -0.033 + i * 0.022, y = 0.1 + (i === 1 || i === 2 ? 0.008 : 0), z = 0, a = 0.1 + curl * 0.55;
      [0.062, 0.05, 0.042].forEach((l, s) => {
        const nx = x + (i - 1.5) * 0.007 * (1 - curl * 0.7), ny = y + Math.cos(a) * l, nz = z - Math.sin(a) * l;
        bones.push([x, y, z, nx, ny, nz, 0.0098 - s * 0.0012, 0.0088 - s * 0.0018]);
        x = nx; y = ny; z = nz; a += 0.16 + curl * 0.75;
      });
    }
    bones.push([0.034, 0.02, -0.004, 0.066, 0.062, -0.02 - curl * 0.02, 0.012, 0.01], [0.066, 0.062, -0.02 - curl * 0.02, 0.074 - curl * 0.03, 0.105, -0.035 - curl * 0.045, 0.0095, 0.006]);
    const tips = bones.filter((_, i) => i % 3 === 2 && i < 12).map((b) => b.slice(3, 6)).concat([bones[13].slice(3, 6)]);
    return {
      dist: (x, y, z) => {
        let d = brick(x, y, z, 0, 0.055, 0, 0.041, 0.052, 0.014, 0.012);
        d = smin(d, rod(x, y, z, 0, -0.09, 0, 0, 0.02, 0, 0.023, 0.028), 0.03);
        for (const b of bones) d = smin(d, rod(x, y, z, ...b), 0.009);
        return d;
      },
      paint: (x, y, z) => {
        const nail = Math.min(...tips.map((t) => ball(x, y, z, ...t, 0.012)));
        const g = nail < 0 ? 0.25 : 0.85 + 0.2 * noise(Math.round(x * 150), Math.round(y * 150), 0);
        return [DEAD[0] * g, DEAD[1] * g, DEAD[2] * g, 0, 0.6, 0];
      },
    };
  };

  const B = [-0.17, -0.27, -0.2, 0.17, 0.3, 0.2]; // head-sized box
  const chest = (x, y, z) => {
    let d = egg(x, y, z, 0, 0.1, 0, 0.15, 0.3, 0.11);
    d = smin(d, egg(x, y, z, 0, 0.4, 0, 0.18, 0.16, 0.11), 0.09);
    d = smin(d, rod(x, y, z, -0.165, 0.485, 0, 0.165, 0.485, 0, 0.06), 0.07);
    return smin(d, rod(x, y, z, 0, 0.5, 0, 0, 0.66, -0.005, 0.047), 0.045) + 0.003 * Math.sin(y * 55 + x * 20);
  };
  const suited = (x, y) => { const ax = Math.abs(x); return y < 0.41 - 0.05 * Math.cos(ax * 22) || (ax > 0.075 && ax < 0.135 && y < 0.565); };
  const recipes = {
    // --- simple solids, tinted when drawn ---
    cube: () => {
      const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((n) => sheet(1, 1, (a, b) => {
        const s = a - 0.5, t = b - 0.5;
        return [n[0] ? [n[0] / 2, s, t] : n[1] ? [s, n[1] / 2, t] : [s, t, n[2] / 2], n];
      }));
      return join(...faces);
    },
    ball: () => round(),
    dome: () => round(undefined, Math.PI / 2, 28, 10),
    tube: () => join(
      sheet(18, 1, (a, b) => { const n = [Math.cos(a * TAU), 0, Math.sin(a * TAU)]; return [[n[0], b, n[2]], n]; }),
      ...[0, 1].map((y) => sheet(18, 1, (a, b) => [[Math.cos(a * TAU) * b, y, Math.sin(a * TAU) * b], [0, y * 2 - 1, 0]]))),
    // The river, standing up. x -1..1 across, crest at y = 1 leaning towards -z, a long back behind it.
    wave: () => {
      const line = (b) => {
        if (b < 0.3) { const s = b / 0.3; return [-0.2 + 1.2 * Math.sin((s * Math.PI) / 2), 0.35 * (1 - s) + 0.28 * Math.sin(s * Math.PI)]; }
        const s = (b - 0.3) / 0.7;
        return [-0.2 + 0.6 * (1 + Math.cos(s * Math.PI)), 4 * s];
      };
      return sheet(30, 40, (a, b) => {
        const x = a * 2 - 1, [y, z] = line(b), [y0, z0] = line(Math.max(0, b - 0.01)), [y1, z1] = line(Math.min(1, b + 0.01));
        const l = Math.hypot(y1 - y0, z1 - z0) || 1, lump = 1 + 0.05 * Math.sin(x * 9) + 0.04 * Math.sin(x * 17 + 1);
        return [[x, y * lump, z + 0.12 * Math.sin(x * 5)], [0.18 * Math.sin(x * 13 + b * 9), (z1 - z0) / l, -(y1 - y0) / l]];
      }, (x, y, z) => {
        const streak = 0.5 + 0.5 * Math.sin(x * 31 + Math.sin(y * 9 + z * 2) * 2);
        const foam = Math.max(0, Math.min(1, (y - 0.62) / 0.36)) * (0.55 + 0.45 * streak) + (z < 0.7 ? 0.16 * streak : 0);
        return [0.08 + foam * 0.75, 0.27 + foam * 0.65, 0.26 + foam * 0.6, 0.12 + foam * 0.2, 1, 0];
      });
    },
    // One ring of the slide, seen from inside. Along +z, 1.6 long.
    sleeve: () => sheet(40, 8, (a, b) => {
      const r = 1.34 - 0.07 * Math.sin(b * Math.PI) ** 8, x = Math.cos(a * TAU), y = Math.sin(a * TAU);
      return [[x * r, y * r, b * 1.62], [-x, -y, 0]];
    }, (x, y, z) => { const seam = z < 0.08 || z > 1.54 ? 0.35 : 1, drip = 0.8 + 0.2 * Math.sin(Math.atan2(y, x) * 23) * Math.sin(Math.atan2(y, x) * 7 + z); return [seam * drip, seam * drip, seam * drip, 0, 0.9, TINT_A]; }),
    beach: () => round((x, y, z) => {
      if (Math.abs(y) > 0.95) return [0.85, 0.84, 0.78, 0, 0.8, 0];
      const a = Math.floor((Math.atan2(z, x) / TAU + 0.5) * 6) % 6;
      return [...[[0.7, 0.12, 0.09], [0.82, 0.81, 0.74], [0.1, 0.28, 0.5], [0.82, 0.81, 0.74], [0.75, 0.55, 0.08], [0.82, 0.81, 0.74]][a], 0, 0.8, 0];
    }, 0, 72, 30),
    // An inflatable clown on a weighted base, a good two metres of it. The eyes are drawn separately.
    clown: () => {
      const nose = (x, y, z) => ball(x, y, z, 0, 1.7, -0.52, 0.12);
      const hair = (x, y, z) => { const ax = Math.abs(x); return smin(ball(ax, y, z, 0.5, 1.86, 0.06, 0.19), ball(ax, y, z, 0.5, 1.6, 0.08, 0.16), 0.03); };
      const hat = (x, y, z) => smin(rod(x, y, z, 0.02, 2.14, 0.02, 0.13, 2.56, 0.05, 0.2, 0.05), Math.hypot(Math.hypot(x, z) - 0.2, y - 2.13) - 0.05, 0.03);
      const pom = (x, y, z) => ball(x, y, z, 0.14, 2.62, 0.05, 0.085);
      const ruff = (x, y, z) => { const r = Math.hypot(x, z); return Math.hypot(r - 0.42, y - 1.24) - 0.12 - 0.025 * Math.cos(Math.atan2(z, x) * 12); };
      const hands = (x, y, z) => ball(Math.abs(x), y, z, 0.96, 1.16, -0.12, 0.155);
      const arms = (x, y, z) => rod(Math.abs(x), y, z, 0.5, 0.92, 0, 0.9, 1.1, -0.09, 0.17, 0.12);
      const head = (x, y, z) => smin(ball(x, y, z, 0, 1.74, 0, 0.47), egg(Math.abs(x), y, z, 0.24, 1.58, -0.3, 0.17, 0.14, 0.13), 0.08);
      const belly = (x, y, z) => smin(egg(x, y, z, 0, 0.45, 0, 0.7, 0.86, 0.66), arms(x, y, z), 0.07) + 0.012 * Math.max(0, 1 - Math.abs(Math.sin(Math.atan2(z, x) * 4)) * 9); // welded seams
      const smile = (x, y) => Math.hypot(Math.max(Math.abs(x) - 0.27, 0), y - 1.43 - 1.35 * x * x) - 0.075 * (1 - 5 * x * x);
      return grow((x, y, z) => Math.min(belly(x, y, z), head(x, y, z), ruff(x, y, z), nose(x, y, z), hair(x, y, z), hat(x, y, z), pom(x, y, z), hands(x, y, z)), (x, y, z) => {
        const ax = Math.abs(x), near = 0.012;
        const worn = 0.86 + 0.12 * noise(Math.round(x * 14), Math.round(y * 14), Math.round(z * 14)) - (y < 0.35 ? (0.35 - y) * 0.7 : 0); // grime from the waterline up
        const c = (r, g, b, gloss = 1) => [r * worn, g * worn, b * worn, 0.03, gloss, 0];
        if (nose(x, y, z) < near) return c(0.8, 0.05, 0.04);
        if (pom(x, y, z) < near || hands(x, y, z) < near) return c(0.86, 0.84, 0.76);
        if (hat(x, y, z) < near) return Math.floor((y + x * 0.4) / 0.11) % 2 ? c(0.12, 0.25, 0.55) : c(0.85, 0.66, 0.12);
        if (hair(x, y, z) < near) return c(0.78, 0.26, 0.04, 0.6);
        if (ruff(x, y, z) < near) return c(0.86, 0.84, 0.76);
        if (head(x, y, z) < near && y > 1.3) {
          if (z < -0.1) {
            const m = smile(x, y);
            if (m < 0) return Math.abs(((x + 1.0425) % 0.085) - 0.0425) > 0.031 || Math.abs(y - 1.43 - 1.35 * x * x) < 0.011 ? c(0.04, 0.01, 0.01) : c(0.88, 0.82, 0.6);
            if (m < 0.045) return c(0.7, 0.04, 0.04);
            if (Math.hypot((ax - 0.175) * 1.25, y - 1.86) < 0.16) return c(0.05, 0.05, 0.07);
            if (Math.abs(ax - 0.175) * 3.2 + Math.abs(y - 1.88) < 0.36) return c(0.1, 0.25, 0.58);
            if (Math.hypot(ax - 0.33, y - 1.6) < 0.075) return c(0.8, 0.3, 0.26);
          }
          return c(0.9, 0.88, 0.8);
        }
        if (arms(x, y, z) < 0.03 && ax > 0.62) return Math.floor(ax / 0.09) % 2 ? c(0.72, 0.07, 0.05) : c(0.88, 0.7, 0.14);
        if (z < 0 && ax < 0.075 && [0.35, 0.65, 0.95].some((b) => Math.hypot(x, y - b) < 0.075)) return c(0.12, 0.25, 0.55); // buttons
        return Math.floor((Math.atan2(z, x) / TAU + 1.0625) * 8) % 2 ? c(0.72, 0.07, 0.05) : c(0.88, 0.7, 0.14);
      }, [-1.15, -0.3, -0.72, 1.15, 2.74, 0.72], 150);
    },
    disc: () => sheet(28, 1, (a, b) => [[Math.cos(a * TAU) * b, 0, Math.sin(a * TAU) * b], [0, 1, 0]]),
    screen: () => sheet(1, 1, (a, b) => [[a - 0.5, b - 0.5, 0], [0, 0, -1]]),
    hoop: () => sheet(48, 12, (a, b) => { const c = Math.cos(b * TAU), s = Math.sin(b * TAU), x = Math.cos(a * TAU), z = Math.sin(a * TAU); return [[x * (1 + c * 0.09), s * 0.09, z * (1 + c * 0.09)], [x * c, s, z * c]]; }),
    ring: () => sheet(56, 16, (a, b) => { const c = Math.cos(b * TAU), s = Math.sin(b * TAU), x = Math.cos(a * TAU), z = Math.sin(a * TAU); return [[x * (0.41 + c * 0.118), s * 0.105, z * (0.41 + c * 0.118)], [x * c, s, z * c]]; },
      (x, y, z) => { const a = (Math.atan2(z, x) / TAU + 1.0625) * 8; const seam = Math.abs(Math.hypot(x, z) - 0.41) < 0.02 && y > 0 ? 0.8 : 1; return Math.floor(a) % 2 ? [0.8 * seam, 0.79 * seam, 0.72 * seam, 0, 0.7, 0] : [seam, seam, seam, 0, 0.7, TINT_A]; }),
    eyeball: () => round((x, y, z) => {
      const r = Math.hypot(x, y);
      if (z < 0 && r < 0.2) return [0, 0, 0, 0, 1, 0];
      if (z < 0 && r < 0.46) { const s = 0.6 + 0.6 * noise(Math.round(Math.atan2(y, x) * 9), 0, 0); return [0.26 * s, 0.36 * s, 0.2 * s, 0.12, 1, 0]; }
      const vein = Math.abs(Math.sin(Math.atan2(y, x) * 7 + Math.sin(r * 14) * 0.7)) < 0.16 && r > 0.5;
      return vein ? [0.6, 0.12, 0.1, 0.05, 0.9, 0] : [0.82, 0.8, 0.68, 0.1, 0.9, 0];
    }, 0, 72, 48),

    // --- people ---
    torso: () => grow(chest, (x, y) => [1, 1, 1, 0, 0.15, y > 0.565 - Math.abs(x) * 0.2 ? TINT_B : TINT_A], [-0.27, -0.22, -0.16, 0.27, 0.7, 0.16], 72),
    // Old-fashioned bathing suits: covered to the shoulder blades, broad straps, bare arms.
    swimmer: () => grow(chest, (x, y) => (suited(x, y) ? [1, 1, 1, 0, 0.45, TINT_A] : [1, 1, 1, 0, 0.3, TINT_B]), [-0.27, -0.22, -0.16, 0.27, 0.7, 0.16], 92),
    swimmerStriped: () => grow(chest, (x, y) => (!suited(x, y) ? [1, 1, 1, 0, 0.3, TINT_B] : y < 0.4 && Math.floor((y + 1) / 0.055) % 2 ? [0.74, 0.71, 0.62, 0, 0.45, 0] : [1, 1, 1, 0, 0.45, TINT_A]), [-0.27, -0.22, -0.16, 0.27, 0.7, 0.16], 92),
    head: () => {
      const eye = (x, y, z) => ball(Math.abs(x), y, z, 0.036, 0.107, -0.088, 0.017);
      return grow((x, y, z) => {
        let d = egg(x, y, z, 0, 0.1, 0.01, 0.092, 0.118, 0.108);
        d = smin(d, egg(x, y, z, 0, 0.02, -0.03, 0.06, 0.066, 0.068), 0.05);
        d = smin(d, rod(x, y, z, 0, 0.1, -0.103, 0, 0.068, -0.118, 0.008, 0.015), 0.02);
        d = smin(d, egg(Math.abs(x), y, z, 0.095, 0.085, 0.01, 0.013, 0.031, 0.02), 0.01);
        d = smax(d, -ball(Math.abs(x), y, z, 0.037, 0.108, -0.116, 0.022), 0.02);
        return Math.min(d, eye(x, y, z));
      }, (x, y, z) => {
        if (eye(x, y, z) < 0.003) return Math.hypot(Math.abs(x) - 0.036, y - 0.107) < 0.009 ? [0.03, 0.02, 0.02, 0, 0.9, 0] : [0.8, 0.8, 0.76, 0, 0.9, 0];
        if (z < -0.07 && Math.abs(y - 0.028) < 0.007 && Math.abs(x) < 0.03) return [0.4, 0.2, 0.18, 0, 0.3, 0];
        return [1, 1, 1, 0, 0.25, TINT_B];
      }, [-0.13, -0.07, -0.15, 0.13, 0.24, 0.14], 46);
    },
    duck: () => {
      const beak = (x, y, z) => egg(x, y, z, 0, 0.126, -0.11, 0.026, 0.011, 0.03);
      const eye = (x, y, z) => ball(Math.abs(x), y, z, 0.026, 0.152, -0.088, 0.009);
      return grow((x, y, z) => {
        let d = egg(x, y, z, 0, 0.045, 0.008, 0.073, 0.053, 0.092);
        d = smin(d, rod(x, y, z, 0, 0.06, 0.07, 0, 0.1, 0.115, 0.026, 0.008), 0.03);
        d = smin(d, egg(Math.abs(x), y, z, 0.066, 0.055, 0.02, 0.016, 0.03, 0.05), 0.012);
        d = smin(d, ball(x, y, z, 0, 0.135, -0.052, 0.047), 0.03);
        return Math.min(smax(d, -y, 0.01), beak(x, y, z), eye(x, y, z));
      }, (x, y, z) => (eye(x, y, z) < 0.002 ? [0.01, 0.01, 0.01, 0, 1, 0] : beak(x, y, z) < 0.003 ? [0.75, 0.25, 0.04, 0, 0.7, 0] : [0.86, 0.62, 0.09, 0, 0.8, 0]),
      [-0.1, -0.02, -0.16, 0.1, 0.2, 0.15], 40);
    },

    duckBody: () => grow((x, y, z) => {
      let d = egg(x, y, z, 0, 0.045, 0.008, 0.073, 0.053, 0.092);
      d = smin(d, rod(x, y, z, 0, 0.06, 0.07, 0, 0.1, 0.115, 0.026, 0.008), 0.03);
      d = smin(d, egg(Math.abs(x), y, z, 0.066, 0.055, 0.02, 0.016, 0.03, 0.05), 0.012);
      return smax(smin(d, rod(x, y, z, 0, 0.07, -0.04, 0, 0.105, -0.05, 0.036, 0.026), 0.02), -y, 0.01);
    }, () => [0.86, 0.62, 0.09, 0, 0.8, 0], [-0.1, -0.02, -0.12, 0.1, 0.16, 0.15], 40),

    // --- the staff of hell ---
    // What the great duck has instead of a beak, seen from close by.
    duckScream: () => {
      const eye = (x, y, z) => ball(Math.abs(x), y, z, 0.047, 0.163, -0.118, 0.0085);
      const socket = (x, y, z) => egg(Math.abs(x), y, z, 0.046, 0.162, -0.152, 0.03, 0.034, 0.045);
      const maw = (x, y, z) => egg(x, y, z, 0, 0.015, -0.15, 0.052, 0.082, 0.085);
      const teeth = (x, y, z) => { // all the way round, and none of them straight
        const a = Math.atan2(y - 0.015, x), n = Math.round(a / 0.33), b = n * 0.33, long = 0.017 + 0.009 * noise(n, 3, 1);
        const cx = Math.cos(b) * 0.05, cy = 0.015 + Math.sin(b) * 0.08, cz = -0.142 + Math.abs(cx) * 0.75 - Math.sin(b) * 0.012;
        return rod(x, y, z, cx, cy, cz, cx * (1 - long * 8), 0.015 + (cy - 0.015) * (1 - long * 8), cz - 0.008, 0.0085, 0.004);
      };
      const hood = (x, y, z) => {
        let d = ball(x, y, z, 0, 0.13, 0.03, 0.165);
        d = smin(d, rod(x, y, z, 0, 0, 0.03, 0, -0.16, 0.05, 0.1, 0.13), 0.08);
        return smin(d, rod(x, y, z, 0, 0.29, 0.03, 0, 0.345, 0.09, 0.03, 0.008), 0.03);
      };
      const face = (x, y, z) => {
        const ax = Math.abs(x);
        let d = egg(x, y, z, 0, 0.14, -0.06, 0.094, 0.125, 0.098);
        d = smin(d, egg(x, y, z, 0, -0.03, -0.075, 0.066, 0.085, 0.075), 0.04); // the jaw has come away
        d = smin(d, egg(ax, y, z, 0.064, 0.108, -0.112, 0.018, 0.014, 0.024), 0.025);
        d = smin(d, rod(ax, y, z, 0.014, 0.19, -0.15, 0.07, 0.216, -0.118, 0.011, 0.008), 0.02);
        d = smin(d, rod(ax, y, z, 0.082, 0.1, -0.09, 0.06, -0.05, -0.1, 0.007, 0.006), 0.02); // cheeks, stretched
        d = smin(d, rod(x, y, z, 0, 0.17, -0.15, 0, 0.122, -0.168, 0.007, 0.012), 0.016);
        d = smax(d, -socket(x, y, z), 0.014);
        return d + 0.0016 * Math.sin(x * 190 + Math.sin(y * 60) * 2) * Math.sin(y * 90);
      };
      return grow((x, y, z) => Math.min(smax(smax(smin(hood(x, y, z), face(x, y, z), 0.012), -maw(x, y, z), 0.01), -socket(x, y, z), 0.01), eye(x, y, z), teeth(x, y, z)), (x, y, z) => {
        const ax = Math.abs(x);
        const g = 0.86 + 0.2 * noise(Math.round(x * 110), Math.round(y * 110), Math.round(z * 110));
        if (eye(x, y, z) < 0.003) return [1, 0.95, 0.75, 1.6, 1, 0];
        if (teeth(x, y, z) < 0.0025) return [0.8 * g, 0.7 * g, 0.46 * g, 0.12, 0.9, 0];
        if (z > -0.128 && z < -0.03 && Math.hypot((ax - 0.046) / 0.03, (y - 0.162) / 0.034) < 1) return [0.012, 0.006, 0.005, 0, 0.3, 0]; // nothing behind the eyes
        if (maw(x, y, z) < 0.004 || (z > -0.125 && z < 0 && Math.hypot(x / 0.052, (y - 0.015) / 0.084) < 0.97)) return [0.13 * g, 0.008, 0.006, 0, 0.9, 0];
        if (face(x, y, z) < hood(x, y, z) - 0.004) {
          const k = Math.max(0, Math.min(1, Math.min(socket(x, y, z), maw(x, y, z)) / 0.022));
          return [0.72 * g * (0.05 + 0.95 * k), 0.56 * g * (0.03 + 0.97 * k), 0.45 * g * (0.03 + 0.97 * k), 0, 0.6, 0];
        }
        return [0.93 * g, 0.66 * g, 0.09 * g, 0, 0.8, 0];
      }, [-0.2, -0.24, -0.23, 0.2, 0.37, 0.21], 150);
    },
    // A bath duck's head, the size of a man's.
    duckHead: () => {
      const beak = (x, y, z) => Math.min(egg(x, y, z, 0, 0.1, -0.165, 0.066, 0.02, 0.075), egg(x, y, z, 0, 0.055, -0.145, 0.052, 0.014, 0.06));
      const eye = (x, y, z) => ball(Math.abs(x), y, z, 0.072, 0.175, -0.108, 0.027);
      return grow((x, y, z) => {
        let d = ball(x, y, z, 0, 0.125, 0.01, 0.15);
        d = smin(d, egg(Math.abs(x), y, z, 0.075, 0.075, -0.06, 0.06, 0.055, 0.06), 0.05);
        d = smin(d, rod(x, y, z, 0, 0, 0.03, 0, -0.24, 0.035, 0.07, 0.06), 0.06);
        d = smin(d, rod(x, y, z, 0, 0.26, 0.02, 0, 0.31, 0.08, 0.026, 0.008), 0.03);
        return Math.min(d, beak(x, y, z), eye(x, y, z));
      }, (x, y, z) => {
        if (eye(x, y, z) < 0.003) return Math.hypot(Math.abs(x) - 0.07, y - 0.182) < 0.007 ? [1, 0.9, 0.6, 1.4, 1, 0] : [0.01, 0.01, 0.01, 0, 1, 0];
        const g = 0.8 + 0.22 * noise(Math.round(x * 70), Math.round(y * 70), Math.round(z * 70)) - 0.2 * Math.max(0, Math.sin(x * 40 + y * 13) * Math.sin(y * 31));
        return beak(x, y, z) < 0.003 ? [0.85 * g, 0.25 * g, 0.03, 0.05, 0.8, 0] : [0.95 * g, 0.7 * g, 0.1 * g, 0.07, 0.8, 0];
      }, [-0.2, -0.27, -0.26, 0.2, 0.34, 0.2], 76);
    },
    jester: () => {
      const ruff = (x, y, z) => { const r = Math.hypot(x, z); return smax(Math.abs(y - 1.83 - 0.12 * r * Math.sin(Math.atan2(z, x) * 13)) - 0.016, r - 0.25, 0.012); };
      const poms = (x, y, z) => Math.min(ball(x, y, z, 0, 1.6, -0.16, 0.042), ball(x, y, z, 0, 1.38, -0.17, 0.042), ball(x, y, z, 0, 1.16, -0.165, 0.042));
      return grow((x, y, z) => {
        const ax = Math.abs(x);
        let d = egg(x, y, z, 0, 1.4, 0, 0.2, 0.37, 0.15);
        d = smin(d, egg(x, y, z, 0, 1.03, 0, 0.21, 0.2, 0.155), 0.1);
        d = smin(d, rod(x, y, z, -0.19, 1.68, 0.01, 0.19, 1.68, 0.01, 0.062), 0.08);
        d = smin(d, rod(x, y, z, 0, 1.68, 0.01, 0, 1.96, -0.02, 0.05, 0.042), 0.05);
        d = smin(d, rod(ax, y, z, 0.1, 1.0, 0, 0.13, 0.45, -0.02, 0.115, 0.12), 0.05);
        d = smin(d, rod(ax, y, z, 0.13, 0.45, -0.02, 0.12, -0.3, 0.02, 0.12, 0.09), 0.03);
        return Math.min(d + 0.007 * Math.sin(y * 34 + x * 9) * Math.sin(x * 26 + z * 20), ruff(x, y, z), poms(x, y, z));
      }, (x, y, z) => {
        const g = 0.65 + 0.4 * noise(Math.round(x * 45), Math.round(y * 45), Math.round(z * 45));
        if (poms(x, y, z) < 0.006) return [0.04, 0.03, 0.03, 0, 0.2, 0];
        if (ruff(x, y, z) < 0.006) return [0.85 * g, 0.8 * g, 0.7 * g, 0.03, 0.2, 0];
        const a = Math.floor((x + y * 0.55) / 0.13) + Math.floor((x - y * 0.55) / 0.13); // harlequin
        return a % 2 ? [0.8 * g, 0.74 * g, 0.62 * g, 0.03, 0.3, 0] : [0.42 * g, 0.03 * g, 0.03 * g, 0, 0.3, 0];
      }, [-0.28, -0.32, -0.26, 0.28, 2.0, 0.26], 128);
    },

    // --- things that are not people ---
    ghoul: () => { const g = ghoul(0); return grow(g.dist, g.paint, B, 66); },
    ghoulOpen: () => { const g = ghoul(1); return grow(g.dist, g.paint, B, 66); },
    blank: () => grow((x, y, z) => {
      let d = egg(x, y, z, 0, 0.11, 0, 0.096, 0.145, 0.112);
      d = smin(d, egg(x, y, z, 0, 0.0, -0.02, 0.062, 0.08, 0.072), 0.05);
      d = smin(d, rod(x, y, z, 0, 0, 0.02, 0, -0.16, 0.02, 0.047), 0.04);
      d = smax(d, -ball(Math.abs(x), y, z, 0.042, 0.115, -0.165, 0.064), 0.04); // where eyes would be
      return d;
    }, (x, y, z) => { const g = 0.92 + 0.1 * noise(Math.round(x * 60), Math.round(y * 60), Math.round(z * 60)); return [0.70 * g, 0.68 * g, 0.58 * g, 0, 0.45, 0]; }, B, 46),
    hand0: () => { const h = claw(0); return grow(h.dist, h.paint, [-0.08, -0.11, -0.2, 0.1, 0.29, 0.05], 64); },
    hand1: () => { const h = claw(0.5); return grow(h.dist, h.paint, [-0.08, -0.11, -0.2, 0.1, 0.29, 0.05], 64); },
    hand2: () => { const h = claw(1); return grow(h.dist, h.paint, [-0.08, -0.11, -0.2, 0.1, 0.29, 0.05], 64); },
    tall: () => grow((x, y, z) => {
      const ax = Math.abs(x);
      let d = egg(x, y, z, 0, 1.46, 0, 0.125, 0.3, 0.085);
      d = smin(d, egg(x, y, z, 0, 1.08, 0, 0.095, 0.13, 0.07), 0.12);
      d = smin(d, rod(x, y, z, -0.19, 1.7, 0.01, 0.19, 1.7, 0.01, 0.042), 0.07);
      d = smin(d, rod(x, y, z, 0, 1.68, 0.01, 0, 1.96, -0.03, 0.036, 0.032), 0.05);
      d = smin(d, rod(ax, y, z, 0.06, 1.04, 0, 0.085, 0.52, -0.03, 0.05, 0.034), 0.05);
      d = smin(d, rod(ax, y, z, 0.085, 0.52, -0.03, 0.075, -0.3, 0.02, 0.036, 0.028), 0.02);
      const ribs = y > 1.28 && y < 1.62 ? Math.sin(y * 95 + ax * 9) * 0.007 * (1 - Math.abs(y - 1.45) / 0.18) : 0;
      return d + ribs;
    }, (x, y, z) => { const g = 0.8 + 0.4 * noise(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40)); return [0.075 * g, 0.085 * g, 0.075 * g, 0, 0.9, 0]; }, [-0.26, -0.32, -0.14, 0.26, 2.0, 0.14], 110),
    phone: () => {
      const dial = (x, y, z) => { const a = 0.62, dy = y - 0.115, dz = z + 0.075; return [x, dy * Math.cos(a) - dz * -Math.sin(a), -dy * Math.sin(a) * -1 + dz * Math.cos(a)]; };
      return grow((x, y, z) => {
        let d = brick(x, y, z, 0, 0.045, 0, 0.135, 0.045, 0.115, 0.03);
        d = smin(d, brick(x, y, z, 0, 0.12, 0.03, 0.075, 0.06, 0.05, 0.02), 0.09);
        d = smin(d, brick(Math.abs(x), y, z, 0.075, 0.195, 0.03, 0.014, 0.03, 0.03, 0.01), 0.02);
        return smin(d, ball(x, y, z, 0, 0.075, -0.062, 0.078), 0.02);
      }, (x, y, z) => {
        const r = Math.hypot(x, y - 0.085);
        if (z < -0.06 && r < 0.068) {
          if (r < 0.022) return [0.75, 0.7, 0.55, 0, 0.5, 0];
          const a = Math.atan2(y - 0.085, x) * (10 / TAU);
          return Math.hypot((a - Math.round(a)) * 0.032, r - 0.048) < 0.0105 ? [0.05, 0.03, 0.03, 0, 0.3, 0] : [0.72, 0.68, 0.55, 0, 0.6, 0];
        }
        return [1, 1, 1, 0, 0.9, TINT_A];
      }, [-0.16, -0.02, -0.17, 0.16, 0.25, 0.14], 60);
    },
    handset: () => grow((x, y, z) => {
      const ax = Math.abs(x);
      const d = smin(rod(ax, y, z, 0, 0.045, 0, 0.11, 0.025, 0, 0.018, 0.02), egg(ax, y, z, 0.135, 0.0, 0, 0.04, 0.034, 0.038), 0.03);
      return d;
    }, () => [1, 1, 1, 0, 0.9, TINT_A], [-0.2, -0.05, -0.06, 0.2, 0.08, 0.06], 44),
    monitor: () => grow((x, y, z) => {
      let d = brick(x, y, z, 0, 0, -0.05, 0.5, 0.4, 0.2, 0.05);
      d = smin(d, brick(x, y, z, 0, 0.0, 0.2, 0.34, 0.29, 0.22, 0.08), 0.1);
      d = smax(d, -brick(x, y, z, -0.075, 0.02, -0.26, 0.365, 0.305, 0.07, 0.05), 0.03);
      return smin(d, Math.min(ball(x, y, z, 0.4, 0.2, -0.25, 0.034), ball(x, y, z, 0.4, 0.08, -0.25, 0.034)), 0.008);
    }, (x, y, z) => { const knob = x > 0.35 && z < -0.262 && y > 0.03; const g = 0.9 + 0.15 * noise(Math.round(x * 30), Math.round(y * 30), 1); return knob ? [0.5, 0.5, 0.46, 0, 0.7, 0] : [0.13 * g, 0.12 * g, 0.105 * g, 0, 0.5, 0]; }, [-0.56, -0.46, -0.32, 0.56, 0.46, 0.46], 58),
    pipe: () => grow((x, y, z) => {
      const r = Math.hypot(x, y);
      const lip = Math.hypot(r - 0.76, z + 0.3) - 0.075;
      return Math.min(Math.max(r - 0.78, 0.68 - r, Math.abs(z) - 0.32), lip) + 0.008 * Math.sin(x * 23) * Math.sin(y * 19);
    }, (x, y, z) => { const rust = Math.max(0, Math.sin(x * 9 + y * 3) * Math.sin(y * 5 + 1)) * (y < 0 ? 1 : 0.4); const g = 0.8 + 0.3 * noise(Math.round(x * 22), Math.round(y * 22), Math.round(z * 22)); return [(0.42 + rust * 0.1) * g, (0.46 - rust * 0.2) * g, (0.42 - rust * 0.28) * g, 0, 0.35, 0]; }, [-0.9, -0.9, -0.42, 0.9, 0.9, 0.36], 60),
  };
  for (const [i, dist] of Object.entries(hair)) recipes['hair' + i] = () => grow(dist, () => [1, 1, 1, 0, i === '6' ? 0.7 : 0.3, TINT_A], [-0.17, -0.32, -0.16, 0.17, 0.32, 0.23], 52);

  LR.M = M;
  LR.recipes = recipes;
})();
