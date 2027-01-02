/* =========================================================
   LINEAR FILTERING: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme).
   Nothing animates until the reader presses a button.
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(p, tag, a, txt) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; p.appendChild(e); return e; }
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 48, r: 16, t: 10, b: 42 }, legend: { orientation: "h", y: -0.25 } }, extra);
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6", amber: "#f59e0b" };
  const redraws = [];
  window.onRetheme = window.onRetheme || [];
  window.onRetheme.push(() => redraws.forEach((f) => f()));
  function pills(attr, fn) { const bs = [...document.querySelectorAll(`[data-${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { bs.forEach((x) => x.classList.toggle("active", x === b)); fn(b.dataset[attr]); })); }
  const f1 = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : (v < 0 ? "−" : "") + Math.abs(v).toFixed(d));

  const S = 256, NP = S * S;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const gaussFrom = (r) => () => { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  /* ---------- value noise, for textures ---------- */
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = ((h ^ (h >>> 13)) * 1274126177) | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return mix(mix(a, b, u), mix(c, d, u), v);
  }
  function fbm(x, y, s, oct = 4) { let t = 0, amp = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { t += amp * vnoise(x * f, y * f, s + o); n += amp; amp *= 0.5; f *= 2; } return t / n; }

  /* ---------- the scene, drawn in code: returns gamma-encoded RGB in [0, 1] and a region label ---------- */
  const HORIZON = 0.6;
  const skyAt = (v) => mix3([0.16, 0.34, 0.74], [0.98, 0.78, 0.58], smooth(0, HORIZON, v) ** 1.3);
  function scene(u, v) {
    const ridge = 0.4 + 0.1 * fbm(u * 3, 0.5, 11, 5);
    const hill = 0.53 + 0.04 * Math.sin(u * 5.5 + 1) + 0.03 * fbm(u * 6, 1.5, 21);
    // sky, sun, clouds
    if (v < ridge && v < hill) {
      let c = skyAt(v);
      const d2 = (u - 0.74) ** 2 + (v - 0.3) ** 2;
      c = c.map((x) => x + 0.28 * Math.exp(-d2 / 0.006));
      if (d2 < 0.045 ** 2) c = [1, 0.97, 0.86];
      const cl = smooth(0.52, 0.72, fbm(u * 4, v * 9, 3, 5)) * smooth(0.42, 0.12, v);
      c = mix3(c, [1, 0.97, 0.95], 0.85 * cl);
      return { c, sky: true };
    }
    // far mountains
    if (v < hill) {
      const t = fbm(u * 18, v * 18, 5) - 0.5, hz = smooth(ridge, hill, v);
      const snow = v < ridge + 0.025 && fbm(u * 30, v * 30, 8) > 0.45 ? 0.35 : 0;
      return { c: mix3([0.4 + t * 0.1, 0.46 + t * 0.1, 0.62 + t * 0.1], [0.92, 0.93, 0.98], snow).map((x, i) => mix(x, [0.62, 0.6, 0.66][i], 0.35 * hz)) };
    }
    // a house
    if (u > 0.12 && u < 0.26) {
      const roof = 0.515 + Math.abs(u - 0.19) * 0.75;
      if (v > roof && v < 0.575) return { c: [0.74, 0.14, 0.1].map((x) => x * (0.9 + 0.2 * vnoise(u * 90, v * 90, 4))) };
      if (v >= 0.575 && v < 0.64) {
        if (u > 0.175 && u < 0.2 && v > 0.6) return { c: [0.35, 0.2, 0.1] };
        if (u > 0.215 && u < 0.24 && v > 0.585 && v < 0.61) return { c: [0.35, 0.6, 0.85] };
        return { c: [0.93, 0.9, 0.84] };
      }
    }
    // trees
    for (const [tu, tv, w] of [[0.05, 0.64, 0.035], [0.3, 0.62, 0.028], [0.34, 0.64, 0.032]]) {
      const top = tv - 0.11;
      if (v > top && v < tv && Math.abs(u - tu) < ((v - top) / 0.11) * w) return { c: [0.08, 0.26, 0.12].map((x) => x * (0.8 + 0.4 * vnoise(u * 120, v * 120, 6))) };
    }
    // green hills down to the water line
    if (v < HORIZON) {
      const t = fbm(u * 24, v * 24, 7);
      return { c: [0.22, 0.48, 0.2].map((x) => x * (0.75 + 0.5 * t) * (1.05 - 0.6 * smooth(hill, HORIZON, v))) };
    }
    // a lake reflecting the sky
    const shore = 0.72 + 0.03 * Math.sin(u * 7);
    if (u > 0.36 + 0.04 * Math.sin(v * 30) && v < shore) {
      const rip = 0.06 * (vnoise(u * 12, v * 160, 9) - 0.5);
      return { c: mix3(skyAt(2 * HORIZON - v - 0.2), [0.1, 0.24, 0.42], 0.5).map((x) => x + rip) };
    }
    // a wooden fence with fine pickets (they alias when sampled badly)
    if (v > 0.8 && v < 0.9 && u > 0.44 && u < 0.98) {
      const picket = (u * S / 3.4) % 1 < 0.5, rail = Math.abs(v - 0.83) < 0.006 || Math.abs(v - 0.87) < 0.006;
      if (picket || rail) return { c: [0.86, 0.78, 0.6] };
    }
    // meadow with flowers
    const t = fbm(u * 40, v * 40, 12);
    if (hash(Math.floor(u * 256), Math.floor(v * 256), 31) > 0.985) return { c: [0.98, 0.84, 0.2] };
    return { c: [0.34, 0.55, 0.18].map((x) => x * (0.6 + 0.55 * t) * (1.1 - 0.45 * smooth(0.6, 1, v))) };
  }
  // render at 256 × 256 with 2 × 2 supersampling, except that region labels come from the pixel center
  const RGB = new Float32Array(NP * 3), SKY = new Uint8Array(NP);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let r = 0, g = 0, b = 0;
      for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const p = scene((x + dx) / S, (y + dy) / S).c;
        r += p[0]; g += p[1]; b += p[2];
      }
      const i = y * S + x;
      RGB[3 * i] = clamp(r / 4, 0, 1); RGB[3 * i + 1] = clamp(g / 4, 0, 1); RGB[3 * i + 2] = clamp(b / 4, 0, 1);
      SKY[i] = scene((x + 0.5) / S, (y + 0.5) / S).sky ? 1 : 0;
    }
  const luma601 = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const GRAY = new Float32Array(NP);
  for (let i = 0; i < NP; i++) GRAY[i] = 255 * luma601(RGB[3 * i], RGB[3 * i + 1], RGB[3 * i + 2]);


  /* ---------- shared image helpers ---------- */
  const W = S, H = S;
  function gaussKernel(sigma) { const r = Math.max(1, Math.ceil(3 * sigma)), k = []; let s = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); s += v; } return k.map((v) => v / s); }
  function boxKernel(n) { return Array.from({ length: n }, () => 1 / n); }
  const reflect = (i, n) => { while (i < 0 || i >= n) i = i < 0 ? -i - 1 : 2 * n - i - 1; return i; };
  // separable filtering of one channel (Float32Array W*H) with 1-D kernel k, mirror borders
  function sep(src, k) {
    const r = (k.length - 1) / 2, tmp = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = -r; j <= r; j++) s += k[j + r] * src[y * W + reflect(x + j, W)]; tmp[y * W + x] = s; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = -r; j <= r; j++) s += k[j + r] * tmp[reflect(y + j, H) * W + x]; out[y * W + x] = s; }
    return out;
  }
  const chan = (c) => { const a = new Float32Array(W * H); for (let i = 0; i < W * H; i++) a[i] = 255 * RGB[3 * i + c]; return a; };
  const BASE = [chan(0), chan(1), chan(2)];
  function noisy(sd, seed, salt) {
    const r = rng(seed), g = gaussFrom(rng(seed + 7));
    const out = BASE.map((c) => c.slice());
    for (let i = 0; i < W * H; i++) {
      if (salt) { const u = r(); if (u < salt / 2) { out[0][i] = out[1][i] = out[2][i] = 0; continue; } if (u < salt) { out[0][i] = out[1][i] = out[2][i] = 255; continue; } }
      if (sd) { const n = sd * g(); for (let c = 0; c < 3; c++) out[c][i] += n; }
    }
    return out;
  }
  function paint(cv, ch) {
    const ctx = cv.getContext("2d"); cv.width = W; cv.height = H;
    const im = ctx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { im.data[4 * i] = clamp(ch[0][i], 0, 255); im.data[4 * i + 1] = clamp(ch[1][i], 0, 255); im.data[4 * i + 2] = clamp(ch[2][i], 0, 255); im.data[4 * i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
  }
  // noise level measured in a flat patch of sky (top-left), as a standard deviation
  function skySd(ch) { let s = 0, s2 = 0, n = 0; for (let y = 6; y < 40; y++) for (let x = 6; x < 60; x++) { const i = y * W + x, v = ch[1][i] - BASE[1][i]; s += v; s2 += v * v; n++; } return Math.sqrt(s2 / n - (s / n) ** 2); }

  /* =========================================================
     1. A KERNEL SLIDING OVER A SMALL IMAGE
  ========================================================= */
  (function () {
    const svg = $("slSvg"); if (!svg) return;
    const IMG = [
      [10, 10, 10, 10, 200, 200, 200, 200],
      [10, 10, 10, 10, 200, 200, 200, 200],
      [10, 10, 10, 10, 200, 200, 200, 200],
      [10, 10, 10, 10, 200, 200, 200, 200],
      [10, 10, 10, 10, 200, 200, 200, 200],
      [10, 250, 10, 10, 200, 200, 200, 200],
      [10, 10, 10, 10, 200, 200, 200, 200],
      [10, 10, 10, 10, 200, 200, 200, 200],
    ];
    const N = 8;
    const KS = {
      box: { name: "3×3 box (mean)", k: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], d: 9 },
      gauss: { name: "3×3 Gaussian", k: [[1, 2, 1], [2, 4, 2], [1, 2, 1]], d: 16 },
      sharpen: { name: "sharpen", k: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]], d: 1 },
      sobel: { name: "Sobel x (horizontal change)", k: [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]], d: 1 },
      identity: { name: "identity", k: [[0, 0, 0], [0, 1, 0], [0, 0, 0]], d: 1 },
    };
    let kk = "box", pad = "zero", pos = -1, timer = null, out = null;
    const at = (r, c) => {
      if (r >= 0 && r < N && c >= 0 && c < N) return IMG[r][c];
      if (pad === "zero") return 0;
      if (pad === "replicate") return IMG[clamp(r, 0, N - 1)][clamp(c, 0, N - 1)];
      return IMG[reflect(r, N)][reflect(c, N)];
    };
    function value(r, c) { const K = KS[kk]; let s = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) s += K.k[i + 1][j + 1] * at(r + i, c + j); return s / K.d; }
    function reset() { stop(); pos = -1; out = Array.from({ length: N }, () => Array(N).fill(null)); draw(); }
    function step() { if (pos >= N * N - 1) return false; pos++; const r = Math.floor(pos / N), c = pos % N; out[r][c] = value(r, c); draw(); return pos < N * N - 1; }
    function stop() { if (timer) clearInterval(timer); timer = null; $("slPlay").textContent = "▶ Play"; }
    const shade = (v) => { const g = clamp(Math.round(v), 0, 255); return `rgb(${g},${g},${g})`; };
    function draw() {
      svg.innerHTML = ""; const c = fg(), cs = 34, X0 = 20, Y0 = 40, OX = 440;
      el(svg, "text", { x: X0 + 5 * cs, y: 24, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: c }, "input (with a ring of padding)");
      el(svg, "text", { x: OX + 4 * cs, y: 24, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: c }, "output");
      for (let r = -1; r <= N; r++) for (let q = -1; q <= N; q++) {
        const v = at(r, q), inside = r >= 0 && r < N && q >= 0 && q < N;
        el(svg, "rect", { x: X0 + (q + 1) * cs, y: Y0 + (r + 1) * cs, width: cs - 2, height: cs - 2, rx: 3, fill: shade(v), "fill-opacity": inside ? 1 : 0.45, stroke: inside ? "none" : c, "stroke-opacity": 0.3, "stroke-dasharray": inside ? "" : "2 2" });
        el(svg, "text", { x: X0 + (q + 1) * cs + cs / 2 - 1, y: Y0 + (r + 1) * cs + cs / 2 + 3, "text-anchor": "middle", "font-size": 10, fill: v > 120 ? "#111" : "#eee" }, v);
      }
      if (pos >= 0) {
        const r = Math.floor(pos / N), q = pos % N;
        el(svg, "rect", { x: X0 + q * cs - 1, y: Y0 + r * cs - 1, width: 3 * cs, height: 3 * cs, fill: "none", stroke: C.amber, "stroke-width": 3, rx: 4 });
        el(svg, "rect", { x: OX + q * cs - 1, y: Y0 + cs + r * cs - 1, width: cs, height: cs, fill: "none", stroke: C.amber, "stroke-width": 3, rx: 4 });
      }
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
        const v = out[r][q];
        el(svg, "rect", { x: OX + q * cs, y: Y0 + cs + r * cs, width: cs - 2, height: cs - 2, rx: 3, fill: v === null ? "rgba(148,163,184,0.12)" : kk === "sobel" ? (v >= 0 ? `rgba(248,113,113,${Math.min(1, Math.abs(v) / 760)})` : `rgba(56,189,248,${Math.min(1, Math.abs(v) / 760)})`) : shade(v) });
        if (v !== null) el(svg, "text", { x: OX + q * cs + cs / 2 - 1, y: Y0 + cs + r * cs + cs / 2 + 3, "text-anchor": "middle", "font-size": 9.5, fill: kk === "sobel" ? c : v > 120 ? "#111" : "#eee" }, Math.round(v));
      }
      // kernel
      const K = KS[kk];
      el(svg, "text", { x: OX, y: Y0 + 9 * cs + 30, "font-size": 12, fill: c }, `kernel: ${K.name}${K.d > 1 ? `, divided by ${K.d}` : ""}`);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { el(svg, "rect", { x: OX + j * 30, y: Y0 + 9 * cs + 40 + i * 26, width: 28, height: 24, rx: 3, fill: "rgba(245,158,11,0.18)" }); el(svg, "text", { x: OX + j * 30 + 14, y: Y0 + 9 * cs + 57 + i * 26, "text-anchor": "middle", "font-size": 12, fill: c }, K.k[i][j]); }
      // readout
      if (pos < 0) { $("slOut").innerHTML = "Press Play or Next pixel. The amber window is the kernel's footprint; its center visits every pixel."; return; }
      const r = Math.floor(pos / N), q = pos % N;
      const terms = []; let sum = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const w = K.k[i + 1][j + 1], v = at(r + i, q + j); sum += w * v; if (w !== 0) terms.push(`${w === 1 ? "" : w === -1 ? "−" : w + "·"}${v}`); }
      $("slOut").innerHTML = `pixel (row ${r}, column ${q}): ${terms.join(" + ").replace(/\+ −/g, "− ")} = ${f1(sum, 0)}${K.d > 1 ? `, ÷ ${K.d} = <b>${f1(sum / K.d, 1)}</b>` : ` → <b>${f1(sum, 0)}</b>`}`;
    }
    $("slStep").addEventListener("click", () => { stop(); step(); });
    $("slPlay").addEventListener("click", () => { if (timer) { stop(); return; } if (pos >= N * N - 1) reset(); $("slPlay").textContent = "❚❚ Pause"; timer = setInterval(() => { if (!step()) stop(); }, 260); });
    $("slAll").addEventListener("click", () => { stop(); while (step()); });
    $("slReset").addEventListener("click", reset);
    pills("slk", (v) => { kk = v; reset(); });
    pills("slp", (v) => { pad = v; reset(); });
    redraws.push(draw); reset();
  })();

  /* =========================================================
     2. CORRELATION VS CONVOLUTION ON A UNIT IMPULSE (1-D)
  ========================================================= */
  (function () {
    const svg = $("imSvg"); if (!svg) return;
    const F = [0, 0, 0, 1, 0, 0, 0, 0], Wk = [1, 2, 4, 2, 8];
    let mode = "corr", k = -1;
    function draw() {
      svg.innerHTML = ""; const c = fg(), cs = 44, X0 = 40 + 2 * cs;
      const w = mode === "corr" ? Wk : Wk.slice().reverse();
      el(svg, "text", { x: 20, y: 52, "font-size": 13, fill: c }, "f");
      for (let i = -2; i < F.length + 2; i++) {
        const v = i >= 0 && i < F.length ? F[i] : 0;
        el(svg, "rect", { x: X0 + i * cs, y: 32, width: cs - 4, height: 30, rx: 4, fill: v ? "rgba(245,158,11,0.6)" : "rgba(148,163,184,0.15)", "stroke-dasharray": i < 0 || i >= F.length ? "3 3" : "", stroke: i < 0 || i >= F.length ? c : "none", "stroke-opacity": 0.3 });
        el(svg, "text", { x: X0 + i * cs + cs / 2 - 2, y: 52, "text-anchor": "middle", "font-size": 13, fill: c }, v);
      }
      if (k >= 0) {
        el(svg, "text", { x: 20, y: 102, "font-size": 13, fill: c }, mode === "corr" ? "w" : "w flipped");
        w.forEach((v, j) => {
          const i = k - 2 + j;
          el(svg, "rect", { x: X0 + i * cs, y: 82, width: cs - 4, height: 30, rx: 4, fill: "rgba(56,189,248,0.3)", stroke: C.blue });
          el(svg, "text", { x: X0 + i * cs + cs / 2 - 2, y: 102, "text-anchor": "middle", "font-size": 13, fill: c }, v);
        });
      }
      el(svg, "text", { x: 20, y: 152, "font-size": 13, fill: c }, "g");
      for (let i = 0; i < F.length; i++) {
        let val = null;
        if (i <= k) { val = 0; for (let j = 0; j < 5; j++) { const t = i - 2 + j; val += w[j] * (t >= 0 && t < F.length ? F[t] : 0); } }
        el(svg, "rect", { x: X0 + i * cs, y: 132, width: cs - 4, height: 30, rx: 4, fill: val ? "rgba(74,222,128,0.5)" : "rgba(148,163,184,0.15)", stroke: i === k ? C.amber : "none", "stroke-width": 2.5 });
        if (val !== null) el(svg, "text", { x: X0 + i * cs + cs / 2 - 2, y: 152, "text-anchor": "middle", "font-size": 13, fill: c }, val);
      }
      let txt = "";
      if (k < 0) txt = "Press Next position. f is a unit impulse (a single 1); w = (1, 2, 4, 2, 8).";
      else {
        const terms = w.map((v, j) => { const t = k - 2 + j; return `${v}·${t >= 0 && t < F.length ? F[t] : 0}`; }).join(" + ");
        let val = 0; w.forEach((v, j) => { const t = k - 2 + j; val += v * (t >= 0 && t < F.length ? F[t] : 0); });
        txt = `position ${k}: ${terms} = <b>${val}</b>`;
        if (k === F.length - 1) txt += mode === "corr" ? ". Done: correlation left a <b>mirror image</b> of w (8, 2, 4, 2, 1) where the impulse was." : ". Done: convolution left an <b>exact copy</b> of w (1, 2, 4, 2, 8) where the impulse was.";
      }
      $("imOut").innerHTML = txt;
      $("imNext").textContent = k < F.length - 1 ? "Next position ▶" : "↺ Start again";
    }
    $("imNext").addEventListener("click", () => { k = k < F.length - 1 ? k + 1 : -1; draw(); });
    pills("imm", (v) => { mode = v; k = -1; draw(); });
    redraws.push(draw); draw();
  })();

  /* =========================================================
     3. BORDER MODES ON A 1-D SIGNAL
  ========================================================= */
  (function () {
    const svg = $("bdSvg"); if (!svg) return;
    const Sg = [3, 5, 8, 6, 4, 7], P = 3;
    let mode = "zero";
    const val = (i) => {
      const n = Sg.length;
      if (i >= 0 && i < n) return Sg[i];
      if (mode === "zero") return 0;
      if (mode === "replicate") return Sg[clamp(i, 0, n - 1)];
      if (mode === "wrap") return Sg[((i % n) + n) % n];
      return Sg[reflect(i, n)];
    };
    function draw() {
      svg.innerHTML = ""; const c = fg(), cs = 46, X0 = 14;
      for (let i = -P; i < Sg.length + P; i++) {
        const inside = i >= 0 && i < Sg.length, v = val(i), x = X0 + (i + P) * cs;
        el(svg, "rect", { x, y: 20, width: cs - 4, height: 34, rx: 5, fill: inside ? "rgba(56,189,248,0.45)" : "rgba(245,158,11,0.3)", stroke: inside ? "none" : C.amber, "stroke-dasharray": "3 3" });
        el(svg, "text", { x: x + cs / 2 - 2, y: 42, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: c }, v);
        // bar
        el(svg, "rect", { x: x + 8, y: 150 - v * 10, width: cs - 20, height: v * 10, rx: 3, fill: inside ? C.blue : C.amber, "fill-opacity": inside ? 0.7 : 0.45 });
      }
      el(svg, "line", { x1: X0 + P * cs - 3, y1: 12, x2: X0 + P * cs - 3, y2: 156, stroke: c, "stroke-dasharray": "4 3", "stroke-opacity": 0.5 });
      el(svg, "line", { x1: X0 + (P + Sg.length) * cs - 3, y1: 12, x2: X0 + (P + Sg.length) * cs - 3, y2: 156, stroke: c, "stroke-dasharray": "4 3", "stroke-opacity": 0.5 });
      const g0 = (val(-1) + val(0) + val(1)) / 3, g5 = (val(4) + val(5) + val(6)) / 3;
      $("bdOut").innerHTML = `3-tap average at the first sample: (${val(-1)} + ${val(0)} + ${val(1)})/3 = <b>${g0.toFixed(2)}</b>; at the last: (${val(4)} + ${val(5)} + ${val(6)})/3 = <b>${g5.toFixed(2)}</b>. ` +
        ({ zero: "Zero padding drags both ends toward 0: filtered images get dark borders.", replicate: "Replicate (clamp) copies the edge value outward; good default for photos.", reflect: "Reflect (mirror) copies the signal backward across the edge; usually the most natural for photos and OpenCV's default.", wrap: "Wrap treats the signal as periodic: the right end leaks into the left. Right for the FFT, odd for photos." })[mode];
    }
    pills("bdm", (v) => { mode = v; draw(); });
    redraws.push(draw); draw();
  })();

  /* =========================================================
     4. SMOOTHING THE SCENE: BOX VS GAUSSIAN
  ========================================================= */
  (function () {
    const cA = $("smIn"), cB = $("smOut"); if (!cA) return;
    let kind = "gauss", size = 1.5, sd = 20, NOISY = null;
    function run() {
      $("smSv").textContent = kind === "gauss" ? `σ = ${size.toFixed(1)} px` : `${2 * Math.round(size) + 1} × ${2 * Math.round(size) + 1}`;
      $("smNv").textContent = sd;
      NOISY = noisy(sd, 3, 0); paint(cA, NOISY);
      const k = kind === "gauss" ? gaussKernel(size) : boxKernel(2 * Math.round(size) + 1);
      const OUT = NOISY.map((ch) => sep(ch, k)); paint(cB, OUT);
      const a = skySd(NOISY), b = skySd(OUT);
      $("smOut2").innerHTML = `noise in the flat sky: σ = ${a.toFixed(1)} gray levels before, <b>${b.toFixed(1)}</b> after (${(a / b).toFixed(1)}× lower). Kernel: ${k.length} taps per pass, weights ${k.length <= 9 ? k.map((v) => v.toFixed(3)).join(", ") : k.slice(0, 4).map((v) => v.toFixed(3)).join(", ") + ", …"}.`;
    }
    let tmr = null; const later = () => { clearTimeout(tmr); tmr = setTimeout(run, 60); };
    $("smS").addEventListener("input", (e) => { size = +e.target.value; later(); });
    $("smN").addEventListener("input", (e) => { sd = +e.target.value; later(); });
    pills("smk", (v) => { kind = v; run(); });
    run();
  })();

  /* =========================================================
     5. THE GAUSSIAN KERNEL'S WEIGHTS
  ========================================================= */
  (function () {
    const host = $("gkPlot"); if (!host || !window.Plotly) return;
    const sl = $("gkS");
    function draw() {
      const s = +sl.value, t = PT(); $("gkSv").textContent = s.toFixed(2);
      const k = gaussKernel(s), r = (k.length - 1) / 2, xs = k.map((_, i) => i - r);
      const fine = [], fy = []; for (let x = -r - 0.5; x <= r + 0.5; x += 0.05) { fine.push(x); fy.push(Math.exp(-(x * x) / (2 * s * s)) / (Math.sqrt(2 * Math.PI) * s)); }
      Plotly.react(host, [
        { x: xs, y: k, type: "bar", marker: { color: C.amber }, name: "kernel weights (sum to 1)" },
        { x: fine, y: fy, mode: "lines", line: { color: C.blue, width: 2 }, name: "Gaussian density" },
      ], lay(t, { xaxis: { title: "offset from the center (pixels)", gridcolor: t.grid, dtick: 1 }, yaxis: { gridcolor: t.grid, rangemode: "tozero" }, bargap: 0.25 }), cfg);
      $("gkOut").innerHTML = `σ = ${s.toFixed(2)}: radius ⌈3σ⌉ = ${r}, so ${k.length} taps: ${k.map((v) => v.toFixed(3)).join(", ")}.`;
    }
    sl.addEventListener("input", draw); redraws.push(draw); draw();
  })();

  /* =========================================================
     6. SEPARABILITY: TWO 1-D PASSES = ONE 2-D PASS
  ========================================================= */
  (function () {
    const svg = $("spSvg"); if (!svg) return;
    let st = 0;
    const N = 5, imp = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => (r === 2 && c === 2 ? 16 : 0)));
    const k = [1, 2, 1];
    const hpass = (A) => A.map((row) => row.map((_, c) => (c > 0 ? k[0] * row[c - 1] : 0) + k[1] * row[c] + (c < N - 1 ? k[2] * row[c + 1] : 0)).map((v) => v / 4));
    const vpass = (A) => A.map((row, r) => row.map((_, c) => ((r > 0 ? k[0] * A[r - 1][c] : 0) + k[1] * A[r][c] + (r < N - 1 ? k[2] * A[r + 1][c] : 0)) / 4));
    const STAGES = [imp, hpass(imp), vpass(hpass(imp))];
    const LBL = ["input: an impulse of 16", "after the horizontal pass [1 2 1]/4", "after the vertical pass [1 2 1]ᵀ/4"];
    function draw() {
      svg.innerHTML = ""; const c = fg(), cs = 40;
      for (let s = 0; s <= 2; s++) {
        const X0 = 16 + s * 250, A = STAGES[s], on = s <= st;
        el(svg, "text", { x: X0 + 100, y: 20, "text-anchor": "middle", "font-size": 12, fill: c, opacity: on ? 1 : 0.35 }, LBL[s]);
        for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
          const v = A[r][q];
          el(svg, "rect", { x: X0 + q * cs, y: 32 + r * cs, width: cs - 3, height: cs - 3, rx: 4, fill: `rgba(245,158,11,${on ? 0.08 + v / 16 : 0.05})` });
          if (on) el(svg, "text", { x: X0 + q * cs + cs / 2 - 1, y: 32 + r * cs + cs / 2 + 4, "text-anchor": "middle", "font-size": 12, fill: c }, +v.toFixed(2));
        }
        if (s < 2) el(svg, "text", { x: X0 + 5 * cs + 14, y: 140, "font-size": 20, fill: c, opacity: s < st ? 1 : 0.3 }, "→");
      }
      $("spOut").innerHTML = st === 0 ? "Press Next pass." : st === 1 ? "Each row was averaged with weights 1, 2, 1 (÷ 4): the impulse spread into a horizontal line 4, 8, 4." : "Each column was then averaged the same way. The result (1, 2, 1 / 2, 4, 2 / 1, 2, 1) is exactly the 3 × 3 Gaussian kernel: two cheap 1-D passes did the work of one 2-D pass.";
      $("spNext").textContent = st < 2 ? "Next pass ▶" : "↺ Start again";
    }
    $("spNext").addEventListener("click", () => { st = (st + 1) % 3; draw(); });
    redraws.push(draw); draw();
  })();

  /* =========================================================
     7. DERIVATIVE FILTERS ON A NOISY EDGE (1-D)
  ========================================================= */
  (function () {
    const host = $("dvPlot"); if (!host || !window.Plotly) return;
    const sN = $("dvN"), sS = $("dvS");
    const n = 120, base = Array.from({ length: n }, (_, i) => (i < 60 ? 60 : 180));
    function draw() {
      const sd = +sN.value, sg = +sS.value, t = PT(); $("dvNv").textContent = sd; $("dvSv").textContent = sg.toFixed(1);
      const g = gaussFrom(rng(5));
      const f = base.map((v) => v + sd * g());
      const d = f.map((_, i) => (i > 0 && i < n - 1 ? (f[i + 1] - f[i - 1]) / 2 : 0));
      const k = gaussKernel(sg), r = (k.length - 1) / 2;
      const sm = f.map((_, i) => { let s = 0; for (let j = -r; j <= r; j++) s += k[j + r] * f[reflect(i + j, n)]; return s; });
      const ds = sm.map((_, i) => (i > 0 && i < n - 1 ? (sm[i + 1] - sm[i - 1]) / 2 : 0));
      const xs = f.map((_, i) => i);
      Plotly.react(host, [
        { x: xs, y: f, mode: "lines", line: { color: t.fg, width: 1.5 }, name: "brightness along a row", yaxis: "y" },
        { x: xs, y: d, mode: "lines", line: { color: C.red, width: 1.4 }, name: "derivative of the raw row", yaxis: "y2" },
        { x: xs, y: ds, mode: "lines", line: { color: C.green, width: 2.4 }, name: "derivative after Gaussian smoothing", yaxis: "y2" },
      ], lay(t, { grid: { rows: 2, columns: 1, pattern: "independent" }, xaxis: { gridcolor: t.grid, anchor: "y2", title: "position along the row (pixels)" }, yaxis: { domain: [0.58, 1], gridcolor: t.grid, title: "gray level" }, yaxis2: { domain: [0, 0.42], gridcolor: t.grid, title: "change per pixel" }, margin: { l: 56, r: 16, t: 10, b: 42 } }), cfg);
      const peak = Math.max(...ds.map(Math.abs)), noiseD = Math.sqrt(d.slice(5, 50).reduce((a, v) => a + v * v, 0) / 45);
      $("dvOut").innerHTML = `The edge is a jump of 120 levels. The raw derivative's noise alone has a typical size of ${noiseD.toFixed(1)}, so the edge's spike (up to ${Math.max(...d.map(Math.abs)).toFixed(0)}) ${noiseD * 4 > 60 ? "is hard to pick out" : "stands out"}. After smoothing with σ = ${sg.toFixed(1)}, the peak is ${peak.toFixed(0)} and the flat parts are nearly quiet.`;
    }
    sN.addEventListener("input", draw); sS.addEventListener("input", draw); redraws.push(draw); draw();
  })();

  /* =========================================================
     8. UNSHARP MASKING (IMAGE + EDGE PROFILE)
  ========================================================= */
  (function () {
    const cv = $("usImg"); if (!cv) return;
    const sA = $("usA"), sS = $("usS");
    if ($("usOrig")) paint($("usOrig"), BASE);
    function run() {
      const a = +sA.value, s = +sS.value; $("usAv").textContent = a.toFixed(1); $("usSv").textContent = s.toFixed(1);
      const k = gaussKernel(s);
      const OUT = BASE.map((ch) => { const b = sep(ch, k), o = new Float32Array(W * H); for (let i = 0; i < W * H; i++) o[i] = ch[i] + a * (ch[i] - b[i]); return o; });
      paint(cv, OUT);
      // 1-D edge profile
      const n = 60, f = Array.from({ length: n }, (_, i) => 60 + 120 / (1 + Math.exp(-(i - 29.5) / 0.35)));
      const r = (k.length - 1) / 2, bl = f.map((_, i) => { let q = 0; for (let j = -r; j <= r; j++) q += k[j + r] * f[clamp(i + j, 0, n - 1)]; return q; });
      const sh = f.map((v, i) => v + a * (v - bl[i]));
      const t = PT(), xs = f.map((_, i) => i);
      Plotly.react("usPlot", [
        { x: xs, y: f, mode: "lines", line: { color: t.fg, width: 2 }, name: "original edge" },
        { x: xs, y: bl, mode: "lines", line: { color: C.blue, width: 1.6, dash: "dot" }, name: "blurred" },
        { x: xs, y: sh, mode: "lines", line: { color: C.amber, width: 2.6 }, name: "sharpened = f + a (f − blurred)" },
      ], lay(t, { xaxis: { gridcolor: t.grid, title: "position across the edge (pixels)" }, yaxis: { gridcolor: t.grid, title: "gray level", range: [0, 250] } }), cfg);
      const over = Math.max(...sh) - Math.max(...f);
      $("usOut").innerHTML = `amount a = ${a.toFixed(1)}, σ = ${s.toFixed(1)}: the bright side overshoots by ${over.toFixed(0)} levels and the dark side undershoots by the same. A little overshoot reads as crispness; a lot reads as halos.`;
    }
    let tmr = null; const later = () => { clearTimeout(tmr); tmr = setTimeout(run, 60); };
    sA.addEventListener("input", later); sS.addEventListener("input", later);
    redraws.push(run); run();
  })();

  /* =========================================================
     9. MEDIAN VS GAUSSIAN ON SALT-AND-PEPPER NOISE
  ========================================================= */
  (function () {
    const cA = $("mdIn"), cB = $("mdG"), cC = $("mdM"); if (!cA) return;
    const sP = $("mdP");
    function median3(ch) {
      const o = new Float32Array(W * H), w = new Float32Array(9);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) w[n++] = ch[reflect(y + j, H) * W + reflect(x + i, W)];
        w.sort(); o[y * W + x] = w[4];
      }
      return o;
    }
    function run() {
      const p = +sP.value; $("mdPv").textContent = `${(p * 100).toFixed(0)}%`;
      const N = noisy(0, 11, p); paint(cA, N);
      const k = gaussKernel(1);
      paint(cB, N.map((ch) => sep(ch, k)));
      paint(cC, N.map(median3));
    }
    let tmr = null; sP.addEventListener("input", () => { clearTimeout(tmr); tmr = setTimeout(run, 80); });
    run();
  })();

  /* =========================================================
     10. BILATERAL FILTER ON A NOISY STEP (1-D) AND THE SCENE
  ========================================================= */
  (function () {
    const host = $("blPlot"); if (!host || !window.Plotly) return;
    const sD = $("blD"), sR = $("blR");
    const n = 100, g = gaussFrom(rng(21)), f = Array.from({ length: n }, (_, i) => (i < 50 ? 70 : 170) + 12 * g());
    function bil1(sd, sr) { const R = Math.ceil(3 * sd); return f.map((v, i) => { let s = 0, w = 0; for (let j = -R; j <= R; j++) { const u = f[reflect(i + j, n)], ww = Math.exp(-(j * j) / (2 * sd * sd)) * Math.exp(-((u - v) ** 2) / (2 * sr * sr)); s += ww * u; w += ww; } return s / w; }); }
    function draw() {
      const sd = +sD.value, sr = +sR.value, t = PT(); $("blDv").textContent = sd.toFixed(1); $("blRv").textContent = sr;
      const k = gaussKernel(sd), r = (k.length - 1) / 2;
      const gs = f.map((_, i) => { let s = 0; for (let j = -r; j <= r; j++) s += k[j + r] * f[reflect(i + j, n)]; return s; });
      const bl = bil1(sd, sr), xs = f.map((_, i) => i);
      Plotly.react(host, [
        { x: xs, y: f, mode: "markers", marker: { color: t.fg, size: 4, opacity: 0.6 }, name: "noisy step" },
        { x: xs, y: gs, mode: "lines", line: { color: C.blue, width: 2 }, name: "Gaussian (blurs the edge)" },
        { x: xs, y: bl, mode: "lines", line: { color: C.amber, width: 2.6 }, name: "bilateral (keeps it)" },
      ], lay(t, { xaxis: { gridcolor: t.grid, title: "position (pixels)" }, yaxis: { gridcolor: t.grid, title: "gray level" } }), cfg);
      $("blOut").innerHTML = `σ<sub>d</sub> = ${sd.toFixed(1)} px sets how far the filter reaches; σ<sub>r</sub> = ${sr} gray levels sets how different a neighbor may be and still count. The jump is 100 levels, ${sr < 50 ? "far larger than σ<sub>r</sub>, so pixels across the edge get almost no weight and the edge survives" : "comparable to σ<sub>r</sub>, so the far side leaks in and the edge starts to blur, like a Gaussian"}.`;
    }
    sD.addEventListener("input", draw); sR.addEventListener("input", draw); redraws.push(draw); draw();
    // the scene, on request only (it is the slowest figure)
    const cv = $("blImg"), btn = $("blRun");
    if (cv && btn) {
      const NOI = noisy(14, 41, 0); paint($("blImgIn"), NOI);
      btn.addEventListener("click", () => {
        btn.textContent = "filtering…"; btn.disabled = true;
        setTimeout(() => {
          const sd = 2.5, sr = 40, R = 6, OUT = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)];
          const sw = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) sw.push(Math.exp(-(i * i + j * j) / (2 * sd * sd)));
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const c0 = y * W + x; let wsum = 0, a = 0, b = 0, cc = 0, q = 0;
            for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++, q++) {
              const k2 = reflect(y + j, H) * W + reflect(x + i, W);
              const d2 = (NOI[0][k2] - NOI[0][c0]) ** 2 + (NOI[1][k2] - NOI[1][c0]) ** 2 + (NOI[2][k2] - NOI[2][c0]) ** 2;
              const ww = sw[q] * Math.exp(-d2 / (2 * sr * sr));
              wsum += ww; a += ww * NOI[0][k2]; b += ww * NOI[1][k2]; cc += ww * NOI[2][k2];
            }
            OUT[0][c0] = a / wsum; OUT[1][c0] = b / wsum; OUT[2][c0] = cc / wsum;
          }
          paint(cv, OUT); btn.textContent = "✓ Filtered (σd = 2.5 px, σr = 40)";
        }, 30);
      });
    }
  })();
})();
