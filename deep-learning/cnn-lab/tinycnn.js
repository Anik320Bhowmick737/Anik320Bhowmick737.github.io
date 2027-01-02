/* =========================================================
   TinyCNN: the small network trained for these pages, run in the browser.
   conv 3×3 (1→8) · ReLU · max pool 2 → conv 3×3 (8→16) · ReLU · max pool 2
   → conv 3×3 (16→32) · ReLU → global average pool → fully connected (32→4)
   Weights come from weights-*.js (trained offline with plain numpy).
========================================================= */
(function (root) {
  const CH = [1, 8, 16, 32], SZ = [32, 16, 8];
  function conv(x, C, H, W, Wt, b, F) { // x: C*H*W, 3×3, zero padding 1
    const out = new Float32Array(F * H * W);
    for (let f = 0; f < F; f++) for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      let s = b[f];
      for (let c = 0; c < C; c++) { const wb = ((f * C + c) * 9), xb = c * H * W;
        for (let u = -1; u <= 1; u++) { const ii = i + u; if (ii < 0 || ii >= H) continue;
          for (let v = -1; v <= 1; v++) { const jj = j + v; if (jj < 0 || jj >= W) continue; s += Wt[wb + (u + 1) * 3 + v + 1] * x[xb + ii * W + jj]; } } }
      out[(f * H + i) * W + j] = s;
    }
    return out;
  }
  function convBackInput(d, C, H, W, Wt, F) { // gradient with respect to the conv input
    const dx = new Float32Array(C * H * W);
    for (let f = 0; f < F; f++) for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
      const g = d[(f * H + i) * W + j]; if (g === 0) continue;
      for (let c = 0; c < C; c++) { const wb = ((f * C + c) * 9), xb = c * H * W;
        for (let u = -1; u <= 1; u++) { const ii = i + u; if (ii < 0 || ii >= H) continue;
          for (let v = -1; v <= 1; v++) { const jj = j + v; if (jj < 0 || jj >= W) continue; dx[xb + ii * W + jj] += Wt[wb + (u + 1) * 3 + v + 1] * g; } } }
    }
    return dx;
  }
  function pool(x, C, H, W) {
    const h = H / 2, w = W / 2, out = new Float32Array(C * h * w), arg = new Int32Array(C * h * w);
    for (let c = 0; c < C; c++) for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
      let best = -Infinity, bi = 0;
      for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { const k = c * H * W + (2 * i + u) * W + 2 * j + v; if (x[k] > best) { best = x[k]; bi = k; } }
      out[c * h * w + i * w + j] = best; arg[c * h * w + i * w + j] = bi;
    }
    return [out, arg];
  }
  function flat(a) { return Float32Array.from(a.flat(Infinity)); }
  class Net {
    constructor(P) { this.P = {}; for (const k in P) this.P[k] = flat(P[k]); this.ncls = P.Wf.length; }
    clone() { const n = Object.create(Net.prototype); n.P = {}; for (const k in this.P) n.P[k] = Float32Array.from(this.P[k]); n.ncls = this.ncls; return n; }
    forward(x) {
      const P = this.P, c = { x, z: [], a: [], arg: [] }; let h = x;
      for (let l = 0; l < 3; l++) {
        const S = SZ[l], z = conv(h, CH[l], S, S, P["W" + l], P["b" + l], CH[l + 1]);
        const a = z.map((v) => (v > 0 ? v : 0)); c.z.push(z); c.a.push(a);
        if (l < 2) { const [p, arg] = pool(a, CH[l + 1], S, S); c.arg.push(arg); h = p; } else h = a;
      }
      const g = new Float32Array(32); for (let k = 0; k < 32; k++) { let s = 0; for (let i = 0; i < 64; i++) s += h[k * 64 + i]; g[k] = s / 64; }
      const logits = new Float32Array(this.ncls);
      for (let o = 0; o < this.ncls; o++) { let s = P.bf[o]; for (let k = 0; k < 32; k++) s += P.Wf[o * 32 + k] * g[k]; logits[o] = s; }
      const m = Math.max(...logits), e = logits.map((v) => Math.exp(v - m)), se = e.reduce((p, q) => p + q, 0);
      c.gap = g; c.logits = logits; c.probs = e.map((v) => v / se);
      return c;
    }
    // gradient of logit `cls` (or of a dL/dlogits vector) with respect to the input image
    backward(c, cls) {
      const P = this.P, dl = new Float32Array(this.ncls);
      if (typeof cls === "number") dl[cls] = 1; else dl.set(cls);
      const dg = new Float32Array(32); for (let k = 0; k < 32; k++) { let s = 0; for (let o = 0; o < this.ncls; o++) s += dl[o] * P.Wf[o * 32 + k]; dg[k] = s; }
      let da = new Float32Array(32 * 64); for (let k = 0; k < 32; k++) for (let i = 0; i < 64; i++) da[k * 64 + i] = dg[k] / 64;
      const dA3 = Float32Array.from(da);
      for (let l = 2; l >= 0; l--) {
        const S = SZ[l], z = c.z[l];
        const dz = da.map((v, i) => (z[i] > 0 ? v : 0));
        let dx = convBackInput(dz, CH[l], S, S, P["W" + l], CH[l + 1]);
        if (l > 0) { const up = new Float32Array(CH[l] * SZ[l - 1] * SZ[l - 1]), arg = c.arg[l - 1]; for (let i = 0; i < dx.length; i++) up[arg[i]] += dx[i]; dx = up; }
        da = dx;
      }
      return { dx: da, dA3 };
    }
    // activation maps of a layer as an array of channels
    maps(c, l) { const S = SZ[l], n = CH[l + 1], out = []; for (let k = 0; k < n; k++) out.push(c.a[l].subarray(k * S * S, (k + 1) * S * S)); return out; }
    gradcam(x, cls) {
      const c = this.forward(x), { dA3 } = this.backward(c, cls), A = c.a[2];
      const alpha = new Float32Array(32); for (let k = 0; k < 32; k++) { let s = 0; for (let i = 0; i < 64; i++) s += dA3[k * 64 + i]; alpha[k] = s / 64; }
      const cam = new Float32Array(64); for (let i = 0; i < 64; i++) { let s = 0; for (let k = 0; k < 32; k++) s += alpha[k] * A[k * 64 + i]; cam[i] = Math.max(0, s); }
      return { cam, alpha, c };
    }
  }
  // bilinear upsampling of an n×n map to 32×32
  function upsample(m, n) {
    const out = new Float32Array(1024), r = n / 32;
    for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) {
      const y = Math.min(n - 1, Math.max(0, (i + 0.5) * r - 0.5)), x = Math.min(n - 1, Math.max(0, (j + 0.5) * r - 0.5));
      const y0 = Math.floor(y), x0 = Math.floor(x), y1 = Math.min(n - 1, y0 + 1), x1 = Math.min(n - 1, x0 + 1), fy = y - y0, fx = x - x0;
      out[i * 32 + j] = m[y0 * n + x0] * (1 - fy) * (1 - fx) + m[y0 * n + x1] * (1 - fy) * fx + m[y1 * n + x0] * fy * (1 - fx) + m[y1 * n + x1] * fy * fx;
    }
    return out;
  }
  // drawing helpers: grayscale image, and heatmap blended over an image
  function drawGray(cv, img, n, lo, hi) {
    n = n || Math.round(Math.sqrt(img.length)); cv.width = n; cv.height = n;
    const ctx = cv.getContext("2d"), id = ctx.createImageData(n, n);
    if (lo === undefined) { lo = Infinity; for (const v of img) if (v < lo) lo = v; }
    if (hi === undefined) { hi = -Infinity; for (const v of img) if (v > hi) hi = v; }
    if (hi - lo < 1e-9) hi = lo + 1;
    for (let i = 0; i < n * n; i++) { const v = Math.round(255 * Math.min(1, Math.max(0, (img[i] - lo) / (hi - lo)))); id.data[4 * i] = id.data[4 * i + 1] = id.data[4 * i + 2] = v; id.data[4 * i + 3] = 255; }
    ctx.putImageData(id, 0, 0);
  }
  function heatColor(t) { // dark blue → red → yellow
    const s = [[0, [20, 20, 90]], [0.35, [120, 30, 160]], [0.65, [235, 70, 50]], [1, [255, 235, 90]]];
    for (let k = 1; k < s.length; k++) if (t <= s[k][0]) { const [a, ca] = s[k - 1], [b, cb] = s[k], f = (t - a) / (b - a); return ca.map((v, i) => Math.round(v + f * (cb[i] - v))); }
    return s[s.length - 1][1];
  }
  function drawHeat(cv, img, heat, alpha) {
    cv.width = 32; cv.height = 32; const ctx = cv.getContext("2d"), id = ctx.createImageData(32, 32);
    let hi = 0; for (const v of heat) hi = Math.max(hi, v); hi = hi || 1;
    for (let i = 0; i < 1024; i++) { const g = img[i] * 255, t = heat[i] / hi, c = heatColor(t), a = alpha === undefined ? 0.6 : alpha;
      id.data[4 * i] = g * (1 - a) + c[0] * a; id.data[4 * i + 1] = g * (1 - a) + c[1] * a; id.data[4 * i + 2] = g * (1 - a) + c[2] * a; id.data[4 * i + 3] = 255; }
    ctx.putImageData(id, 0, 0);
  }
  function drawSigned(cv, m, n) { // red positive, blue negative
    cv.width = n; cv.height = n; const ctx = cv.getContext("2d"), id = ctx.createImageData(n, n);
    let hi = 0; for (const v of m) hi = Math.max(hi, Math.abs(v)); hi = hi || 1;
    for (let i = 0; i < n * n; i++) { const t = m[i] / hi; id.data[4 * i] = t > 0 ? 255 : 255 * (1 + t); id.data[4 * i + 1] = 255 * (1 - Math.abs(t)); id.data[4 * i + 2] = t < 0 ? 255 : 255 * (1 - t); id.data[4 * i + 3] = 255; }
    ctx.putImageData(id, 0, 0);
  }
  root.TinyCNN = { Net, upsample, drawGray, drawHeat, drawSigned, heatColor, CH, SZ };
})(typeof window !== "undefined" ? window : globalThis);
