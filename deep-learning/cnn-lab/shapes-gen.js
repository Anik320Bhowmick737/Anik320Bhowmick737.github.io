/* Synthetic 32 × 32 shape images, shared by the browser pages and the training script.
   Task A (8 shapes): circle, square, triangle, plus, square frame, half-disk, L, T.   Task B (4 new shapes): ring, diamond, X, bar. */
(function (root) {
  const S = 32;
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const sdBox = (x, y, a, b) => { const dx = Math.abs(x) - a, dy = Math.abs(y) - b; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0); };
  function sdTri(x, y, r) { // equilateral triangle pointing up, size r
    const k = Math.sqrt(3); x = Math.abs(x); y = -y + r * 0.25;
    return Math.max((k * x + y) / 2 - r * 0.375, -y - r * 0.375);
  }
  const SHAPES = {
    circle: (x, y, s) => Math.hypot(x, y) - s,
    square: (x, y, s) => sdBox(x, y, s * 0.85, s * 0.85),
    triangle: (x, y, s) => sdTri(x, y, s * 1.35),
    plus: (x, y, s) => Math.min(sdBox(x, y, s, s * 0.3), sdBox(x, y, s * 0.3, s)),
    ring: (x, y, s) => Math.abs(Math.hypot(x, y) - s * 0.8) - s * 0.25,
    diamond: (x, y, s) => sdBox(x, y, s * 0.8, s * 0.8),
    x: (x, y, s) => Math.min(sdBox(x, y, s, s * 0.3), sdBox(x, y, s * 0.3, s)),
    bar: (x, y, s) => sdBox(x, y, s * 1.2, s * 0.35),
    frame: (x, y, s) => Math.abs(sdBox(x, y, s * 0.7, s * 0.7)) - s * 0.22,
    halfdisk: (x, y, s) => Math.max(Math.hypot(x, y + s * 0.3) - s, -(y + s * 0.3)),
    ell: (x, y, s) => Math.min(sdBox(x + s * 0.35, y, s * 0.3, s), sdBox(x, y - s * 0.7, s * 0.65, s * 0.3)),
    tee: (x, y, s) => Math.min(sdBox(x, y + s * 0.7, s, s * 0.3), sdBox(x, y + s * 0.1, s * 0.3, s * 0.9)),
  };
  const ROT = { circle: [0, 0], square: [0, 15], triangle: [0, 12], plus: [0, 10], ring: [0, 0], diamond: [45, 10], x: [45, 10], bar: [0, 180], frame: [0, 15], halfdisk: [0, 15], ell: [0, 15], tee: [0, 15] };
  const TASKS = { A: ["circle", "square", "triangle", "plus", "square frame", "half-disk", "L-shape", "T-shape"], B: ["ring", "diamond", "X", "bar"] };
  const KEY = { "square frame": "frame", "half-disk": "halfdisk", "L-shape": "ell", "T-shape": "tee", X: "x" };
  // make one image; returns {img: Float32Array(1024) in [0,1], cls, box:[cx,cy,s]}
  function make(task, cls, seed, opts) {
    opts = opts || {};
    const r = rng(seed), name = KEY[TASKS[task][cls]] || TASKS[task][cls], img = new Float32Array(S * S);
    let s = 5 + r() * 4, cx = s + 2 + r() * (S - 2 * s - 4), cy = s + 2 + r() * (S - 2 * s - 4);
    if (opts.pos) { cx = opts.pos[0]; cy = opts.pos[1]; s = opts.pos[2]; }
    const [r0, dr] = ROT[name], ang = ((r0 + (r() * 2 - 1) * dr) * Math.PI) / 180, ca = Math.cos(ang), sa = Math.sin(ang);
    const g0 = 0.1 + r() * 0.25, gx = (r() - 0.5) * 0.3, gy = (r() - 0.5) * 0.3;
    const fgv = 0.7 + r() * 0.3, noise = opts.noise === undefined ? 0.06 : opts.noise;
    // background gradient and distractor strokes
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) img[i * S + j] = g0 + gx * (j / S - 0.5) + gy * (i / S - 0.5);
    const nstroke = opts.clutter === 0 ? 0 : 2 + Math.floor(r() * 2);
    for (let k = 0; k < nstroke; k++) {
      let x0 = r() * S, y0 = r() * S; const a = r() * Math.PI, len = 4 + r() * 5, v = 0.35 + r() * 0.3;
      for (let t = 0; t <= len; t += 0.5) { const x = Math.round(x0 + Math.cos(a) * t), y = Math.round(y0 + Math.sin(a) * t); if (x >= 0 && x < S && y >= 0 && y < S) img[y * S + x] = Math.max(img[y * S + x], v); }
    }
    const paint = (f, cx, cy, s, ca, sa, fgv) => {
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
        let cov = 0;
        for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) {
          const px = j + (v + 0.5) / 3 - cx, py = i + (u + 0.5) / 3 - cy;
          const xr = ca * px + sa * py, yr = -sa * px + ca * py;
          if (f(xr, yr, s) < 0) cov++;
        }
        if (cov) img[i * S + j] = img[i * S + j] * (1 - cov / 9) + fgv * (cov / 9);
      }
    };
    paint(SHAPES[name], cx, cy, s, ca, sa, fgv);
    if (opts.second) { // a second shape: [class, cx, cy, size]
      const [c2, x2, y2, s2] = opts.second, n2 = KEY[TASKS[task][c2]] || TASKS[task][c2], a2 = (ROT[n2][0] * Math.PI) / 180;
      paint(SHAPES[n2], x2, y2, s2, Math.cos(a2), Math.sin(a2), fgv);
    }
    if (opts.tag !== undefined && opts.tag >= 0) { // a small bright marker in one corner (a "watermark")
      const cxs = [1, 28, 1, 28, 14, 14, 1, 28], cys = [1, 1, 28, 28, 1, 28, 14, 14], t = opts.tag;
      for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) img[(cys[t] + u) * S + cxs[t] + v] = 0.95;
    }
    for (let i = 0; i < S * S; i++) img[i] = Math.min(1, Math.max(0, img[i] + noise * gauss(r)));
    return { img, cls, name: TASKS[task][cls], box: [cx, cy, s] };
  }
  root.ShapesGen = { S, TASKS, make, rng };
  if (typeof module !== "undefined") module.exports = root.ShapesGen;
})(typeof window !== "undefined" ? window : globalThis);
