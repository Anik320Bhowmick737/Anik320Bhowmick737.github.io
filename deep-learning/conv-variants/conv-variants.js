/* =========================================================
   CONVOLUTION VARIANTS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 36, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }, extra);
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }

  /* ---------- the same scene as the Images as Signals chapter, drawn in code ---------- */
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

  /* ---------- helpers ---------- */
  function toCanvas(cv, a, w, h, map) {
    const ctx = cv.getContext("2d"), im = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const c = map(a[i], i); im.data[4 * i] = c[0]; im.data[4 * i + 1] = c[1]; im.data[4 * i + 2] = c[2]; im.data[4 * i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
  }
  const grayMap = (v) => { const x = clamp(Math.round(v), 0, 255); return [x, x, x]; };
  function canvasXY(cv, ev) { const r = cv.getBoundingClientRect(); return [clamp(((ev.clientX - r.left) / r.width) * cv.width, 0, cv.width - 1), clamp(((ev.clientY - r.top) / r.height) * cv.height, 0, cv.height - 1)]; }
  function xcorr(img, w, h, K, k) {
    const r = (k - 1) / 2, out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let a = 0; a < k; a++) { const yy = y + a - r; if (yy < 0 || yy >= h) continue; for (let b = 0; b < k; b++) { const xx = x + b - r; if (xx < 0 || xx >= w) continue; s += K[a * k + b] * img[yy * w + xx]; } } out[y * w + x] = s; }
    return out;
  }

  /* =========================================================
     1. ONE-DIMENSIONAL CONVOLUTION ON A HEARTBEAT
  ========================================================= */
  (function () {
    if (!$("eSig")) return;
    const FS = 250, T = 4, N = FS * T, g = gaussFrom(rng(4));
    const bump = (t, c, w, a) => a * Math.exp(-(((t - c) / w) ** 2) / 2);
    const beats = [0.35, 1.18, 1.95, 2.8, 3.62];
    const SIG = Float32Array.from({ length: N }, (_, i) => {
      const t = i / FS; let v = 0.15 * Math.sin(2 * Math.PI * 0.3 * t); // slow baseline wander
      for (const b of beats) v += bump(t, b - 0.18, 0.025, 0.12) + bump(t, b - 0.03, 0.008, -0.15) + bump(t, b, 0.01, 1.1) + bump(t, b + 0.03, 0.009, -0.25) + bump(t, b + 0.25, 0.04, 0.3);
      return v + 0.05 * g() + 0.04 * Math.sin(2 * Math.PI * 50 * t); // sensor noise and mains hum
    });
    const tpl = Array.from({ length: 21 }, (_, i) => { const t = (i - 10) / FS; return bump(t, -0.03, 0.008, -0.15) + bump(t, 0, 0.01, 1.1) + bump(t, 0.03, 0.009, -0.25); });
    const tm = tpl.reduce((a, b) => a + b, 0) / tpl.length;
    const KER = {
      smooth: { k: Array(5).fill(1 / 5), name: "moving average (5 samples)" },
      deriv: { k: [-1, 0, 1], name: "difference [−1, 0, 1]" },
      match: { k: tpl.map((v) => v - tm), name: "heartbeat template (21 samples)" },
    };
    let pick = "match";
    function draw() {
      const t = PT(), K = KER[pick].k, k = K.length, r = (k - 1) / 2, out = new Float32Array(N);
      for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < k; j++) { const ii = i + j - r; if (ii >= 0 && ii < N) s += K[j] * SIG[ii]; } out[i] = s; }
      const tt = Array.from({ length: N }, (_, i) => i / FS);
      Plotly.react("eSig", [{ x: tt, y: Array.from(SIG), mode: "lines", line: { color: "#4ade80", width: 1.5 }, name: "signal" }],
        lay(t, { margin: { l: 58, r: 12, t: 10, b: 30 }, xaxis: { gridcolor: t.grid, showticklabels: false }, yaxis: { title: "ECG (mV)", gridcolor: t.grid }, showlegend: false }), cfg);
      const mx = Math.max(...out), thr = 0.6 * mx, peaks = [];
      if (pick === "match") for (let i = 1; i < N - 1; i++) if (out[i] > thr && out[i] >= out[i - 1] && out[i] > out[i + 1]) peaks.push(i);
      Plotly.react("eOut", [{ x: tt, y: Array.from(out), mode: "lines", line: { color: "#38bdf8", width: 1.5 }, name: "output" },
        ...(peaks.length ? [{ x: peaks.map((i) => i / FS), y: peaks.map((i) => out[i]), mode: "markers", marker: { color: "#f59e0b", size: 10, symbol: "triangle-down" }, name: "detected beats" }] : [])],
        lay(t, { xaxis: { title: "time (s)", gridcolor: t.grid }, yaxis: { title: "filter output", gridcolor: t.grid }, showlegend: false }), cfg);
      const rr = peaks.slice(1).map((p, i) => (p - peaks[i]) / FS), hr = rr.length ? 60 / (rr.reduce((a, b) => a + b, 0) / rr.length) : 0;
      $("eTxt").textContent = `Kernel: ${KER[pick].name}, ${k} weights, slid along time. ` + (pick === "smooth" ? `Averaging neighbors removes the fast jitter and the 50 Hz hum, but also blunts the sharp spikes.` : pick === "deriv" ? `A difference kernel responds to change, so the output is largest on the steep sides of each spike and near 0 on flat stretches.` : `A kernel shaped like the spike it should find (a matched filter) responds most where the signal looks like it: ${peaks.length} beats found, a heart rate of about ${hr.toFixed(0)} beats per minute.`);
    }
    pillGroup("ek", (v) => { pick = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. DILATED CAUSAL STACKS (WAVENET)
  ========================================================= */
  (function () {
    if (!$("dCan")) return;
    let dil = true;
    const NT = 32, LAYERS = 4;
    function draw() {
      const cv = $("dCan"), ctx = cv.getContext("2d"), W = cv.width, H = cv.height, dark = document.documentElement.getAttribute("data-theme") !== "light";
      ctx.clearRect(0, 0, W, H);
      const dx = (W - 60) / (NT - 1), dy = (H - 50) / LAYERS, X = (i) => 40 + i * dx, Y = (l) => H - 25 - l * dy;
      const ds = Array.from({ length: LAYERS }, (_, l) => (dil ? 2 ** l : 1));
      // which units feed the last output
      const act = Array.from({ length: LAYERS + 1 }, () => new Set()); act[LAYERS].add(NT - 1);
      for (let l = LAYERS; l > 0; l--) for (const i of act[l]) { act[l - 1].add(i); if (i - ds[l - 1] >= 0) act[l - 1].add(i - ds[l - 1]); }
      for (let l = 1; l <= LAYERS; l++) for (let i = 0; i < NT; i++) for (const j of [i, i - ds[l - 1]]) {
        if (j < 0) continue; const on = act[l].has(i) && act[l - 1].has(j);
        ctx.strokeStyle = on ? "#f59e0b" : dark ? "rgba(148, 163, 184, 0.18)" : "rgba(71, 85, 105, 0.18)"; ctx.lineWidth = on ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(X(j), Y(l - 1)); ctx.lineTo(X(i), Y(l)); ctx.stroke();
      }
      for (let l = 0; l <= LAYERS; l++) for (let i = 0; i < NT; i++) {
        ctx.fillStyle = act[l].has(i) ? "#f59e0b" : dark ? "#475569" : "#94a3b8"; ctx.beginPath(); ctx.arc(X(i), Y(l), act[l].has(i) ? 5 : 3.5, 0, 7); ctx.fill();
      }
      ctx.fillStyle = dark ? "#e2e8f0" : "#0f172a"; ctx.font = "12px Inter, sans-serif";
      ctx.fillText("input", 2, Y(0) + 4); for (let l = 1; l <= LAYERS; l++) ctx.fillText(`d=${ds[l - 1]}`, 2, Y(l) + 4);
      const rf = 1 + ds.reduce((a, b) => a + b, 0);
      $("dOut").textContent = `Kernel size 2, causal (each unit sees only the present and the past). ${dil ? "Dilations 1, 2, 4, 8" : "No dilation"}: the last output sees ${rf} input steps with ${LAYERS} layers. ` + (dil ? `Each added layer doubles the reach; ten such layers see 1,024 steps, about 0.06 s of 16 kHz audio.` : `Each layer adds a single step; reaching 1,024 steps would take 1,023 layers.`);
    }
    pillGroup("dd", (v) => { dil = v === "1"; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. TRANSPOSED CONVOLUTION AND CHECKERBOARDS
  ========================================================= */
  (function () {
    if (!$("tIn")) return;
    const n = 32, SMALL = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) s += GRAY[(8 * y + a) * S + 8 * x + b]; SMALL[y * n + x] = s / 64; }
    let mode = "k3";
    function tconv(img, k, s, p) { // scatter: each input pixel adds a copy of the kernel, scaled by its value
      const full = (n - 1) * s + k, out = new Float32Array(full * full), cov = new Float32Array(full * full), w = (s * s) / (k * k);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const o = (y * s + a) * full + x * s + b; out[o] += w * img[y * n + x]; cov[o] += 1; }
      const m = full - 2 * p, o2 = new Float32Array(m * m), c2 = new Float32Array(m * m);
      for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { o2[y * m + x] = out[(y + p) * full + x + p]; c2[y * m + x] = cov[(y + p) * full + x + p]; }
      return { out: o2, cov: c2, m };
    }
    function draw() {
      toCanvas($("tIn"), SMALL, n, n, grayMap);
      let res;
      if (mode === "k3") res = tconv(SMALL, 3, 2, 1);
      else if (mode === "k4") res = tconv(SMALL, 4, 2, 1);
      else { // nearest-neighbor resize, then an ordinary 3×3 blur
        const m = 2 * n, up = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) up[y * m + x] = SMALL[(y >> 1) * n + (x >> 1)];
        res = { out: xcorr(up, m, m, Array(9).fill(1 / 9), 3), cov: new Float32Array(m * m).fill(9), m };
      }
      const cv = $("tOut"); cv.width = res.m; cv.height = res.m; toCanvas(cv, res.out, res.m, res.m, grayMap);
      const vs = new Set(); for (let y = 4; y < res.m - 4; y++) for (let x = 4; x < res.m - 4; x++) vs.add(res.cov[y * res.m + x]); const vals = [...vs].sort((a, b) => a - b);
      // checkerboard strength: mean |pixel − average of its 4 neighbors| on the smooth sky
      let e = 0, c = 0; for (let y = 2; y < res.m / 3; y++) for (let x = 2; x < res.m - 2; x++) { const i = y * res.m + x; e += Math.abs(res.out[i] - (res.out[i - 1] + res.out[i + 1] + res.out[i - res.m] + res.out[i + res.m]) / 4); c++; }
      $("tOut2").textContent = (mode === "k3" ? `Kernel 3×3, stride 2, padding 1: output (32 − 1)·2 + 3 − 2 = 63 pixels wide. ` : mode === "k4" ? `Kernel 4×4, stride 2, padding 1: output (32 − 1)·2 + 4 − 2 = 64 pixels wide. ` : `Nearest-neighbor resize to 64×64, then an ordinary 3×3 convolution. `) +
        (mode === "resize" ? `` : `Inside the image, each output pixel receives ${vals.length > 1 ? vals.slice(0, -1).join(", ") + " or " + vals[vals.length - 1] : vals[0]} kernel stamps. `) + (mode === "resize" ? `Every output pixel is computed the same way, so no grid appears (roughness ${(e / c).toFixed(2)}); this is the usual fix.` : vals.length > 1 ? `Uneven overlap, because 3 is not a multiple of 2, prints a grid pattern even on the smooth sky (roughness ${(e / c).toFixed(2)}).` : `Every pixel gets the same number of stamps, so the pattern disappears (roughness ${(e / c).toFixed(2)}).`);
    }
    pillGroup("tk", (v) => { mode = v; draw(); });
    draw();
  })();

  /* =========================================================
     4. DEPTHWISE-SEPARABLE CONVOLUTION: THE SAVINGS
  ========================================================= */
  (function () {
    if (!$("sBars")) return;
    function draw() {
      const t = PT(), cin = +$("sCin").value, cout = +$("sCout").value, k = +$("sK").value, hw = 56;
      ["sCin", "sCout", "sK"].forEach((id) => ($(id + "Val").textContent = $(id).value));
      const std = k * k * cin * cout, dw = k * k * cin, pw = cin * cout, sep = dw + pw;
      Plotly.react("sBars", [
        { y: ["standard", "separable"], x: [std, 0], type: "bar", orientation: "h", name: `standard k²·C_in·C_out`, marker: { color: "#f87171" } },
        { y: ["standard", "separable"], x: [0, dw], type: "bar", orientation: "h", name: "depthwise k²·C_in", marker: { color: "#f59e0b" } },
        { y: ["standard", "separable"], x: [0, pw], type: "bar", orientation: "h", name: "pointwise 1×1: C_in·C_out", marker: { color: "#38bdf8" } },
      ], lay(t, { barmode: "stack", margin: { l: 80, r: 14, t: 36, b: 46 }, xaxis: { title: "weights (biases left out)", gridcolor: t.grid }, yaxis: { autorange: "reversed" } }), cfg);
      $("sOut").textContent = `${k}×${k} kernels, ${cin} → ${cout} channels. Standard: ${std.toLocaleString("en-US")} weights. Separable: ${dw.toLocaleString("en-US")} + ${pw.toLocaleString("en-US")} = ${sep.toLocaleString("en-US")}, which is ${(sep / std).toFixed(3)} of it (the formula 1/C_out + 1/k² gives ${(1 / cout + 1 / (k * k)).toFixed(3)}). On a ${hw}×${hw} feature map the multiply-adds shrink by the same factor: ${((std * hw * hw) / 1e6).toFixed(0)} million versus ${((sep * hw * hw) / 1e6).toFixed(1)} million.`;
    }
    ["sCin", "sCout", "sK"].forEach((id) => $(id).addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. DEFORMABLE SAMPLING (ILLUSTRATION)
  ========================================================= */
  (function () {
    if (!$("fImg")) return;
    const E = (function () { // smoothed edge strength, which the illustrative offsets climb
      const gx = xcorr(GRAY, S, S, [-1, 0, 1, -2, 0, 2, -1, 0, 1], 3), gy = xcorr(GRAY, S, S, [-1, -2, -1, 0, 0, 0, 1, 2, 1], 3), m = new Float32Array(NP);
      for (let i = 0; i < NP; i++) m[i] = Math.hypot(gx[i], gy[i]);
      let a = m; for (let r = 0; r < 3; r++) a = xcorr(a, S, S, Array(9).fill(1 / 9), 3); return a;
    })();
    const at = (x, y) => { const xi = clamp(Math.floor(x), 0, S - 2), yi = clamp(Math.floor(y), 0, S - 2), fx = x - xi, fy = y - yi; return mix(mix(E[yi * S + xi], E[yi * S + xi + 1], fx), mix(E[(yi + 1) * S + xi], E[(yi + 1) * S + xi + 1], fx), fy); };
    let mode = "regular", cx = 50, cy = 150;
    function points() {
      const sp = mode === "dilated" ? 12 : 4, P = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) P.push([cx + b * sp, cy + a * sp]);
      if (mode !== "deform") return P;
      return P.map(([x, y]) => { for (let it = 0; it < 30; it++) { const gx = at(x + 1, y) - at(x - 1, y), gy = at(x, y + 1) - at(x, y - 1), L = Math.hypot(gx, gy) || 1; x = clamp(x + (0.8 * gx) / L, 1, S - 2); y = clamp(y + (0.8 * gy) / L, 1, S - 2); } return [x, y]; });
    }
    function draw() {
      const cv = $("fImg"), ctx = cv.getContext("2d");
      toCanvas(cv, GRAY, S, S, (v, i) => [Math.round(255 * RGB[3 * i]), Math.round(255 * RGB[3 * i + 1]), Math.round(255 * RGB[3 * i + 2])]);
      const P = points();
      if (mode === "deform") { const sp = 4; ctx.strokeStyle = "rgba(255, 255, 255, 0.7)"; ctx.setLineDash([2, 2]); ctx.strokeRect(cx - sp - 2, cy - sp - 2, 2 * sp + 4, 2 * sp + 4); ctx.setLineDash([]); }
      P.forEach(([x, y]) => { ctx.fillStyle = "#f43f5e"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill(); ctx.stroke(); });
      $("fOut").textContent = mode === "regular" ? `An ordinary 3×3 kernel samples a fixed square grid around the point you click (drawn on a feature map whose cells are 4 pixels apart, so the points are visible).` : mode === "dilated" ? `Dilation 3 spreads the same 9 samples three times as far apart, still a rigid grid.` : `A deformable convolution adds a learned offset to each sample, predicted from the features themselves, so the 9 samples can bend to follow a shape. Here the offsets are only an illustration, moving each sample toward nearby strong edges; a trained network learns whatever offsets help its task. Fractional positions are read by bilinear interpolation.`;
    }
    pillGroup("fm", (v) => { mode = v; draw(); });
    $("fImg").addEventListener("click", (ev) => { [cx, cy] = canvasXY($("fImg"), ev); draw(); });
    draw();
  })();
})();
