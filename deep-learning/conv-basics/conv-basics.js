/* =========================================================
   CONVOLUTION BASICS: interactive figures
   Needs js/theme.js and js/article.js
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }

  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 36, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }, extra);
  const gauss = (r) => { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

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
  function toCanvas(cv, a, w, h, map) { // a: Float32Array of w*h values, map: value -> [r, g, b] in 0..255
    const ctx = cv.getContext("2d"), im = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const c = map(a[i], i); im.data[4 * i] = c[0]; im.data[4 * i + 1] = c[1]; im.data[4 * i + 2] = c[2]; im.data[4 * i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
  }
  const grayMap = (v) => { const x = clamp(Math.round(v), 0, 255); return [x, x, x]; };
  // cross-correlation of a w×h image with a (2r+1)×(2r+1) kernel, zero padding, stride 1 ("same" size)
  function xcorr(img, w, h, K) {
    const k = Math.round(Math.sqrt(K.length)), r = (k - 1) / 2, out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0;
      for (let a = 0; a < k; a++) { const yy = y + a - r; if (yy < 0 || yy >= h) continue; for (let b = 0; b < k; b++) { const xx = x + b - r; if (xx < 0 || xx >= w) continue; s += K[a * k + b] * img[yy * w + xx]; } }
      out[y * w + x] = s;
    }
    return out;
  }
  const CH = [0, 1, 2].map((c) => { const a = new Float32Array(NP); for (let i = 0; i < NP; i++) a[i] = 255 * RGB[3 * i + c]; return a; });
  const SOBEL_X = [-1, 0, 1, -2, 0, 2, -1, 0, 1], SOBEL_Y = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
  function canvasXY(cv, ev) { const r = cv.getBoundingClientRect(); return [clamp(Math.floor(((ev.clientX - r.left) / r.width) * cv.width), 0, cv.width - 1), clamp(Math.floor(((ev.clientY - r.top) / r.height) * cv.height), 0, cv.height - 1)]; }

  /* =========================================================
     0. THE WORKED EXAMPLE: A KERNEL SLIDING OVER NUMBERS
  ========================================================= */
  (function () {
    if (!$("wkIn")) return;
    const ONE = { inputs: [[[1, 2, 0, 3, 1], [0, 1, 2, 1, 0], [2, 1, 0, 1, 3], [1, 0, 2, 2, 1], [3, 1, 1, 0, 2]]], kernels: [[[1, 0, -1], [1, 0, -1], [1, 0, -1]]], bias: 0, names: ["input"] };
    const THREE = {
      inputs: [[[1, 2, 0, 1, 3], [0, 1, 3, 1, 0], [2, 0, 1, 2, 1], [1, 1, 0, 3, 2], [0, 2, 1, 1, 0]], [[2, 1, 1, 0, 1], [1, 3, 0, 2, 0], [0, 1, 2, 1, 3], [2, 0, 1, 1, 1], [1, 2, 0, 3, 2]], [[0, 1, 2, 1, 0], [1, 0, 1, 3, 2], [3, 1, 0, 0, 1], [1, 2, 1, 0, 2], [2, 0, 3, 1, 1]]],
      kernels: [[[1, 0, -1], [1, 0, -1], [1, 0, -1]], [[0, 1, 0], [1, -4, 1], [0, 1, 0]], [[1, 1, 1], [0, 0, 0], [-1, -1, -1]]], bias: 1, names: ["red", "green", "blue"],
    };
    const CC = ["#f87171", "#4ade80", "#60a5fa"];
    let ch = 1, stride = 1, pad = 0, pos = 0, timer = null;
    const cfgNow = () => (ch === 1 ? ONE : THREE);
    const sizes = () => { const n = cfgNow().inputs[0].length, N = n + 2 * pad, o = Math.floor((N - 3) / stride) + 1; return { n, N, o }; };
    const val = (A, i, j) => { const n = A.length; i -= pad; j -= pad; return i < 0 || j < 0 || i >= n || j >= n ? null : A[i][j]; };
    function compute(oi, oj) { // per channel: products and sum at output (oi, oj)
      const C = cfgNow(), r0 = oi * stride, c0 = oj * stride;
      const per = C.inputs.map((A, c) => { const pr = []; let s = 0; for (let a = 0; a < 3; a++) { pr.push([]); for (let b = 0; b < 3; b++) { const v = val(A, r0 + a, c0 + b) ?? 0, w = C.kernels[c][a][b]; pr[a].push([v, w, v * w]); s += v * w; } } return { pr, s }; });
      return { per, total: per.reduce((a, p) => a + p.s, 0) + C.bias };
    }
    function grid(A, c, win) { // padded input grid with the window highlighted
      const { N } = sizes(); let h = `<table class="wg">`;
      for (let i = 0; i < N; i++) { h += "<tr>"; for (let j = 0; j < N; j++) { const v = val(A, i, j), inw = win && i >= win[0] && i < win[0] + 3 && j >= win[1] && j < win[1] + 3; h += `<td class="${v === null ? "pad" : ""}${inw ? " win" : ""}" style="${inw ? `outline-color: ${CC[c]}` : ""}">${v === null ? 0 : v}</td>`; } h += "</tr>"; }
      return h + "</table>";
    }
    const kgrid = (K) => `<table class="wg k">${K.map((r) => `<tr>${r.map((w) => `<td>${w}</td>`).join("")}</tr>`).join("")}</table>`;
    const pgrid = (pr) => `<table class="wg p">${pr.map((r) => `<tr>${r.map(([v, w, p]) => `<td title="${v} × ${w}"><small>${v}×${w}</small><br>${p}</td>`).join("")}</tr>`).join("")}</table>`;
    function draw() {
      const C = cfgNow(), { n, N, o } = sizes(), total = o * o, cur = Math.min(pos, total - 1), oi = Math.floor(cur / o), oj = cur % o, win = [oi * stride, oj * stride];
      const res = compute(oi, oj);
      // inputs with the window, kernels, products
      let h = "";
      C.inputs.forEach((A, c) => {
        h += `<div class="wrow">` +
          `<figure><figcaption>${ch === 1 ? `input ${n}×${n}` : `${C.names[c]} channel`}${pad ? `, padded to ${N}×${N}` : ""}</figcaption>${grid(A, c, win)}</figure>` +
          `<div class="op">⊙</div><figure><figcaption>kernel${ch > 1 ? ` (${C.names[c]} slice)` : ""}</figcaption>${kgrid(C.kernels[c])}</figure>` +
          `<div class="op">=</div><figure><figcaption>products</figcaption>${pgrid(res.per[c].pr)}</figure>` +
          `<div class="op">→</div><figure><figcaption>sum</figcaption><div class="sumbox" style="border-color: ${ch > 1 ? CC[c] : "#f59e0b"}">${res.per[c].s}</div></figure></div>`;
      });
      $("wkIn").innerHTML = h;
      // the arithmetic, written out
      const terms = (p) => p.pr.flat().map(([v, w]) => `${v}·${w < 0 ? `(${w})` : w}`).join(" + ");
      $("wkSum").innerHTML = ch === 1
        ? `Output (${oi + 1}, ${oj + 1}) = ${terms(res.per[0])} = <b>${res.total}</b>`
        : res.per.map((p, c) => `<span style="color: ${CC[c]}">${C.names[c]}: ${p.s}</span>`).join(" + ") + ` + bias ${C.bias} = <b>${res.total}</b>`;
      // the output grid, filled up to the current position
      let g = `<table class="wg out">`;
      for (let i = 0; i < o; i++) { g += "<tr>"; for (let j = 0; j < o; j++) { const k = i * o + j, done = k <= cur; g += `<td class="${k === cur ? "now" : ""}">${done ? compute(i, j).total : ""}</td>`; } g += "</tr>"; }
      $("wkOut").innerHTML = g + "</table>";
      $("wkOutCap").textContent = `output ${o}×${o}`;
      $("wkTxt").textContent = `Position ${cur + 1} of ${total}. The kernel's top-left corner sits at row ${win[0] + 1}, column ${win[1] + 1} of the ${pad ? "padded " : ""}grid; each step moves it ${stride} column${stride > 1 ? "s" : ""} to the right, and at the end of a row it returns to the left and moves ${stride} row${stride > 1 ? "s" : ""} down. ` +
        `Output size: ⌊(${n} + 2·${pad} − 3) / ${stride}⌋ + 1 = ${o}.` + (ch > 1 ? ` With ${C.inputs.length} channels, one filter has 3 × 3 × 3 = 27 weights plus 1 bias and still gives one number per position.` : "");
      $("wkStep").disabled = cur >= total - 1; $("wkBack").disabled = cur <= 0;
    }
    function stop() { if (timer) clearInterval(timer); timer = null; $("wkPlay").textContent = "▶ Play"; }
    function reset() { stop(); pos = 0; draw(); }
    $("wkStep").addEventListener("click", () => { stop(); pos++; draw(); });
    $("wkBack").addEventListener("click", () => { stop(); pos = Math.max(0, pos - 1); draw(); });
    $("wkPlay").addEventListener("click", () => {
      if (timer) return stop();
      const { o } = sizes(); if (pos >= o * o - 1) pos = 0;
      $("wkPlay").textContent = "❚❚ Pause"; draw();
      timer = setInterval(() => { const { o } = sizes(); if (pos >= o * o - 1) return stop(); pos++; draw(); }, 1100);
    });
    pillGroup("wkc", (v) => { ch = +v; reset(); });
    pillGroup("wks", (v) => { stride = +v; reset(); });
    pillGroup("wkp", (v) => { pad = +v; reset(); });
    draw();
  })();

  /* =========================================================
     1. A KERNEL SLIDING OVER THE SCENE
  ========================================================= */
  (function () {
    if (!$("kIn")) return;
    const PRESETS = {
      identity: [0, 0, 0, 0, 1, 0, 0, 0, 0],
      blur: Array(9).fill(1 / 9),
      sharpen: [0, -1, 0, -1, 5, -1, 0, -1, 0],
      vedge: SOBEL_X,
      hedge: SOBEL_Y,
      outline: [-1, -1, -1, -1, 8, -1, -1, -1, -1],
    };
    let K = PRESETS.vedge.slice(), px = 31, py = 156;
    const cells = [...document.querySelectorAll("#kGrid input")];
    const fmt = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(3).replace(/0+$/, ""));
    function setGrid() { cells.forEach((c, i) => (c.value = fmt(K[i]))); }
    function draw() {
      const out = xcorr(GRAY, S, S, K), sum = K.reduce((a, b) => a + b, 0), signed = Math.abs(sum) < 1e-9;
      let lo = Infinity, hi = -Infinity; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
      // scale so that the 99th percentile of |response| reaches full contrast (a few flowers would otherwise set it)
      const q99 = signed ? Float32Array.from(out, Math.abs).sort()[Math.floor(0.99 * NP)] : 1, sc = signed ? 127 / Math.max(1, q99) : 1;
      toCanvas($("kIn"), GRAY, S, S, grayMap);
      toCanvas($("kOut"), out, S, S, signed ? (v) => grayMap(128 + v * sc) : grayMap);
      for (const id of ["kIn", "kOut"]) { const ctx = $(id).getContext("2d"); ctx.strokeStyle = "#f43f5e"; ctx.lineWidth = 2; ctx.strokeRect(px - 2.5, py - 2.5, 5, 5); }
      // the arithmetic at the chosen pixel
      let rows = "", total = 0;
      for (let a = 0; a < 3; a++) {
        rows += "<tr>";
        for (let b = 0; b < 3; b++) { const yy = py + a - 1, xx = px + b - 1, v = yy < 0 || yy >= S || xx < 0 || xx >= S ? 0 : GRAY[yy * S + xx], w = K[a * 3 + b]; total += v * w; rows += `<td style="background: rgb(${v},${v},${v}); color: ${v > 140 ? "#0f172a" : "#f8fafc"}">${Math.round(v)}<br><span style="opacity: 0.8">×${fmt(w)}</span></td>`; }
        rows += "</tr>";
      }
      $("kCalc").innerHTML = `<table class="pix">${rows}</table>`;
      $("kOut2").textContent = `At pixel (${px}, ${py}): the nine products add up to ${total.toFixed(1)}, which is that output pixel. Kernel sum ${fmt(sum)}: ` +
        (signed ? `the weights cancel, so flat regions give 0 (shown as mid-gray); bright means a positive response, dark a negative one. Output range ${lo.toFixed(0)} to ${hi.toFixed(0)}.` : Math.abs(sum - 1) < 1e-9 ? "the weights add to 1, so flat regions keep their brightness." : "flat regions are scaled by the sum.");
    }
    pillGroup("kp", (v) => { K = PRESETS[v].slice(); setGrid(); draw(); });
    cells.forEach((c, i) => c.addEventListener("input", () => { const v = parseFloat(c.value); if (!Number.isFinite(v)) return; K[i] = v; document.querySelectorAll("[data-kp]").forEach((x) => x.classList.remove("active")); draw(); }));
    for (const id of ["kIn", "kOut"]) $(id).addEventListener("click", (ev) => { [px, py] = canvasXY($(id), ev); draw(); });
    setGrid(); draw();
  })();

  /* =========================================================
     2. PADDING, STRIDE, DILATION AND THE OUTPUT SIZE
  ========================================================= */
  (function () {
    if (!$("gCan")) return;
    const st = { n: 7, k: 3, p: 0, s: 1, d: 1 }; let pos = 0, timer = null;
    const outSize = () => Math.floor((st.n + 2 * st.p - st.d * (st.k - 1) - 1) / st.s) + 1;
    function draw() {
      const cv = $("gCan"), ctx = cv.getContext("2d"), W = cv.width, Hh = cv.height, dark = document.documentElement.getAttribute("data-theme") !== "light";
      ctx.clearRect(0, 0, W, Hh);
      const N = st.n + 2 * st.p, o = outSize(), span = st.d * (st.k - 1) + 1;
      const cell = Math.min(Math.floor((W * 0.58) / N), Math.floor((Hh - 40) / N), 36), x0 = 10, y0 = 24;
      ctx.font = "13px Inter, sans-serif"; ctx.fillStyle = dark ? "#e2e8f0" : "#0f172a";
      ctx.fillText(`input ${st.n}×${st.n}` + (st.p ? ` + padding ${st.p}` : ""), x0, 15);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const pad = i < st.p || j < st.p || i >= N - st.p || j >= N - st.p;
        ctx.fillStyle = pad ? (dark ? "#1e293b" : "#e2e8f0") : dark ? "#334155" : "#cbd5e1";
        ctx.fillRect(x0 + j * cell + 1, y0 + i * cell + 1, cell - 2, cell - 2);
        if (pad && cell > 14) { ctx.fillStyle = dark ? "#64748b" : "#94a3b8"; ctx.fillText("0", x0 + j * cell + cell / 2 - 4, y0 + i * cell + cell / 2 + 5); }
      }
      if (o > 0) {
        const oi = Math.floor(pos / o) % o, oj = pos % o, r0 = oi * st.s, c0 = oj * st.s;
        ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
        for (let a = 0; a < st.k; a++) for (let b = 0; b < st.k; b++) ctx.fillRect(x0 + (c0 + b * st.d) * cell + 1, y0 + (r0 + a * st.d) * cell + 1, cell - 2, cell - 2);
        ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2; ctx.strokeRect(x0 + c0 * cell, y0 + r0 * cell, span * cell, span * cell);
        const ox = x0 + N * cell + 40, oc = Math.min(cell, Math.floor((W - ox - 10) / o));
        ctx.fillStyle = dark ? "#e2e8f0" : "#0f172a"; ctx.fillText(`output ${o}×${o}`, ox, 15);
        for (let i = 0; i < o; i++) for (let j = 0; j < o; j++) {
          const done = i * o + j < pos, cur = i === oi && j === oj;
          ctx.fillStyle = cur ? "#38bdf8" : done ? (dark ? "#0e7490" : "#7dd3fc") : dark ? "#334155" : "#cbd5e1";
          ctx.fillRect(ox + j * oc + 1, y0 + i * oc + 1, oc - 2, oc - 2);
        }
      }
      $("gOut").innerHTML = `output = ⌊(n + 2p − d(k − 1) − 1) / s⌋ + 1 = ⌊(${st.n} + ${2 * st.p} − ${st.d * (st.k - 1)} − 1) / ${st.s}⌋ + 1 = <b>${o > 0 ? o : "none"}</b>` + (o <= 0 ? ": the kernel's footprint is wider than the padded input." : `. The kernel covers a ${span}×${span} footprint` + (st.d > 1 ? ` with gaps (dilation ${st.d})` : "") + `; ` + ((st.n + 2 * st.p - span) % st.s ? `the last ${(st.n + 2 * st.p - span) % st.s} column(s) are never reached, which is what the floor ⌊ ⌋ accounts for.` : "every input column is reached.") + (o === st.n ? " Same size as the input." : ""));
    }
    function stop() { if (timer) clearInterval(timer); timer = null; $("gRun").textContent = "▶ Slide the kernel"; }
    ["n", "k", "p", "s", "d"].forEach((key) => $("g" + key).addEventListener("input", () => { st[key] = +$("g" + key).value; $("g" + key + "Val").textContent = st[key]; pos = 0; stop(); draw(); }));
    $("gRun").addEventListener("click", () => {
      if (timer) return stop();
      const o = outSize(); if (o <= 0) return; pos = 0; $("gRun").textContent = "❚❚ Stop";
      timer = setInterval(() => { pos++; if (pos >= o * o) { pos = o * o - 1; draw(); stop(); return; } draw(); }, 260);
    });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. CHANNELS: A FILTER SPANS ALL INPUT CHANNELS
  ========================================================= */
  (function () {
    if (!$("chR")) return;
    const cols = [[255, 60, 60], [60, 220, 90], [70, 140, 255]];
    ["chR", "chG", "chB"].forEach((id, c) => toCanvas($(id), CH[c], S, S, (v) => cols[c].map((q) => Math.round((q * v) / 255))));
    // three filters, each 3×3×3: written as a per-channel weight times a 3×3 pattern
    const ONE = [0, 0, 0, 0, 1, 0, 0, 0, 0], BLUR = Array(9).fill(1 / 9);
    const FILTERS = [
      { id: "f1", parts: [[1 / 3, SOBEL_X], [1 / 3, SOBEL_X], [1 / 3, SOBEL_X]], signed: true },
      { id: "f2", parts: [[1, BLUR], [-1, BLUR], [0, ONE]], signed: true },
      { id: "f3", parts: [[-0.5, BLUR], [-0.5, BLUR], [1, BLUR]], signed: true },
    ];
    FILTERS.forEach((F) => {
      const out = new Float32Array(NP);
      F.parts.forEach(([w, k], c) => { if (!w) return; const o = xcorr(CH[c], S, S, k); for (let i = 0; i < NP; i++) out[i] += w * o[i]; });
      const m = Math.max(1, Float32Array.from(out, Math.abs).sort()[Math.floor(0.99 * NP)]);
      toCanvas($(F.id), out, S, S, (v) => grayMap(128 + (127 * v) / m));
    });
    function calc() {
      const cin = +$("pCin").value, cout = +$("pCout").value, k = +$("pK").value;
      ["pCin", "pCout", "pK"].forEach((id) => ($(id + "Val").textContent = $(id).value));
      const conv = cout * (k * k * cin + 1), dense = (224 * 224 * cin) * (224 * 224 * cout);
      const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(1) + " billion" : x >= 1e6 ? (x / 1e6).toFixed(1) + " million" : x.toLocaleString("en-US"));
      $("pOut").textContent = `${cout} filters, each ${k}×${k}×${cin} plus a bias: ${cout} × (${k}·${k}·${cin} + 1) = ${big(conv)} parameters, whatever the image size. A dense layer mapping a 224×224×${cin} image to a 224×224×${cout} output would need ${big(dense)} weights.`;
    }
    ["pCin", "pCout", "pK"].forEach((id) => $(id).addEventListener("input", calc));
    calc();
  })();

  /* =========================================================
     4. POOLING AND SMALL SHIFTS
  ========================================================= */
  (function () {
    if (!$("plMap")) return;
    let kind = "max", shift = 1;
    function edgeMap(dx) { // |vertical-edge response| of the scene moved dx pixels to the right
      const src = new Float32Array(NP);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) src[y * S + x] = GRAY[y * S + clamp(x - dx, 0, S - 1)];
      const e = xcorr(src, S, S, SOBEL_X); for (let i = 0; i < NP; i++) e[i] = Math.abs(e[i]); return e;
    }
    function pool(a, w, how) {
      const h2 = w / 2, out = new Float32Array(h2 * h2);
      for (let y = 0; y < h2; y++) for (let x = 0; x < h2; x++) {
        const v = [a[2 * y * w + 2 * x], a[2 * y * w + 2 * x + 1], a[(2 * y + 1) * w + 2 * x], a[(2 * y + 1) * w + 2 * x + 1]];
        out[y * h2 + x] = how === "max" ? Math.max(...v) : (v[0] + v[1] + v[2] + v[3]) / 4;
      }
      return out;
    }
    // how much of a map changes: mean absolute difference over mean value, away from the image border
    function change(a, b, w) { let d = 0, s = 0; const m = Math.ceil(w / 32); for (let y = m; y < w - m; y++) for (let x = m; x < w - m; x++) { d += Math.abs(a[y * w + x] - b[y * w + x]); s += a[y * w + x]; } return d / s; }
    const E0 = edgeMap(0);
    function draw() {
      const E1 = edgeMap(shift), P0 = pool(E0, S, kind), P1 = pool(E1, S, kind);
      let m = 1; for (const v of E0) m = Math.max(m, v);
      const map = (v) => grayMap((255 * Math.min(1, v / (0.5 * m))) );
      toCanvas($("plMap"), E0, S, S, map);
      toCanvas($("plPool"), P0, S / 2, S / 2, map);
      const a = change(E0, E1, S), b = change(P0, P1, S / 2);
      $("plOut").textContent = shift === 0 ? `Pick a shift to move the scene sideways and compare how much each map changes.` :
        `Moving the scene ${shift} pixel${shift > 1 ? "s" : ""} to the right changes the edge map by ${(100 * a).toFixed(0)}% (mean absolute change relative to the mean response) and the ${kind}-pooled map by ${(100 * b).toFixed(0)}%. ` + (b < a ? (kind === "max" ? `Pooling absorbs part of the shift: a strongest response that moves within its 2×2 window leaves the pooled value unchanged.` : `Averaging each window smooths the map, so a small move changes it less.`) : `Here pooling does not help: the shift moves responses across window boundaries.`);
    }
    pillGroup("plk", (v) => { kind = v; draw(); });
    pillGroup("pls", (v) => { shift = +v; draw(); });
    draw();
  })();

  /* =========================================================
     5. RECEPTIVE FIELDS
  ========================================================= */
  (function () {
    if (!$("rfImg")) return;
    let arch = "conv", L = 3, cx = 150, cy = 150;
    function layers() {
      const out = [];
      for (let l = 1; l <= L; l++) {
        if (arch === "conv") out.push({ name: `conv 3×3`, k: 3, s: 1, d: 1 });
        else if (arch === "pool") { out.push({ name: `conv 3×3`, k: 3, s: 1, d: 1 }); out.push({ name: `max-pool 2×2, stride 2`, k: 2, s: 2, d: 1 }); }
        else out.push({ name: `conv 3×3, dilation ${2 ** (l - 1)}`, k: 3, s: 1, d: 2 ** (l - 1) });
      }
      return out;
    }
    function draw() {
      $("rfLVal").textContent = L;
      let r = 1, j = 1; const rows = [];
      for (const ly of layers()) { r += (ly.k - 1) * ly.d * j; j *= ly.s; rows.push(`<tr><td>${rows.length + 1}</td><td>${ly.name}</td><td class="mono">${r}×${r}</td><td class="mono">${j}</td></tr>`); }
      $("rfTable").innerHTML = rows.join("");
      const cv = $("rfImg"), ctx = cv.getContext("2d");
      toCanvas(cv, CH[0], S, S, (v, i) => [Math.round(255 * RGB[3 * i]), Math.round(255 * RGB[3 * i + 1]), Math.round(255 * RGB[3 * i + 2])]);
      const h = r / 2;
      ctx.fillStyle = "rgba(15, 23, 42, 0.45)"; ctx.fillRect(0, 0, S, S);
      // redraw the visible window at full brightness
      const im = ctx.getImageData(0, 0, S, S), x0 = Math.max(0, Math.floor(cx - h)), x1 = Math.min(S, Math.ceil(cx + h)), y0 = Math.max(0, Math.floor(cy - h)), y1 = Math.min(S, Math.ceil(cy + h));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * S + x; im.data[4 * i] = 255 * RGB[3 * i]; im.data[4 * i + 1] = 255 * RGB[3 * i + 1]; im.data[4 * i + 2] = 255 * RGB[3 * i + 2]; }
      ctx.putImageData(im, 0, 0);
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.strokeRect(cx - h, cy - h, r, r);
      ctx.fillStyle = "#f43f5e"; ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      $("rfOut").textContent = `After ${L} ${arch === "pool" ? "conv-plus-pool blocks" : "layers"}, one unit's value depends on a ${r}×${r} patch of the input (the bright square: ${((100 * r * r) / NP).toFixed(r * r < NP / 100 ? 2 : 0)}% of this 256×256 scene` + (r >= S ? ", all of it" : "") + `). ` +
        (arch === "conv" ? `Stacking 3×3 layers grows it by only 2 pixels a layer.` : arch === "pool" ? `Each pooling doubles the jump j between neighboring units, so every later layer grows the field twice as fast.` : `Doubling the dilation each layer grows the field exponentially with no loss of resolution.`);
    }
    pillGroup("rfa", (v) => { arch = v; draw(); });
    $("rfL").addEventListener("input", () => { L = +$("rfL").value; draw(); });
    $("rfImg").addEventListener("click", (ev) => { [cx, cy] = canvasXY($("rfImg"), ev); draw(); });
    draw();
  })();
  /* =========================================================
     6. DENSE VS LOCAL VS SHARED: THE WIRING, ONE UNIT AT A TIME
  ========================================================= */
  (function () {
    if (!$("wireCan")) return;
    const NIN = 9, NH = 7, K = 3, WC = ["#f87171", "#4ade80", "#60a5fa"];
    const X = [2, 5, 9, 8, 3, 1, 1, 6, 9]; // pixel brightness, 0 (black) to 9 (white)
    const r = rng(12), ri = () => Math.round(4 * r() - 2) || 1; // small whole-number weights
    const WD = Array.from({ length: NH }, () => Array.from({ length: NIN }, ri)); // dense: 7 × 9 weights
    const WL = Array.from({ length: NH }, () => Array.from({ length: K }, ri)); // local: 7 × 3 weights
    const WS = [1, 0, -1]; // shared: one kernel
    let mode = "dense", cur = -1, timer = null;
    const inputsOf = (j) => (mode === "dense" ? Array.from({ length: NIN }, (_, i) => i) : [j, j + 1, j + 2]);
    const wOf = (j, i) => (mode === "dense" ? WD[j][i] : mode === "local" ? WL[j][i - j] : WS[i - j]);
    const out = (j) => inputsOf(j).reduce((s, i) => s + wOf(j, i) * X[i], 0);
    const hue = (j, i) => `hsl(${((j * 53 + i * 97) % 360)}, 70%, 62%)`;
    function draw() {
      const cv = $("wireCan"), ctx = cv.getContext("2d"), W = cv.width, H = cv.height, dark = document.documentElement.getAttribute("data-theme") !== "light", fg = dark ? "#e2e8f0" : "#0f172a";
      ctx.clearRect(0, 0, W, H);
      const xin = (i) => 70 + (i * (W - 140)) / (NIN - 1), xh = (j) => 70 + ((j + 1) * (W - 140)) / (NIN - 1), yi = H - 104, yh = 70;
      // connections: the current unit's are bright and labeled, the rest faint
      for (let j = 0; j < NH; j++) for (const i of inputsOf(j)) {
        const c = mode === "shared" ? WC[i - j] : hue(j, i), active = j === cur, done = cur < 0;
        ctx.strokeStyle = c; ctx.globalAlpha = active ? 1 : done ? (mode === "dense" ? 0.45 : 0.85) : 0.12; ctx.lineWidth = active ? 3.2 : mode === "dense" ? 1.1 : 2.2;
        ctx.beginPath(); ctx.moveTo(xin(i), yi - 14); ctx.lineTo(xh(j), yh + 14); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.font = "13px Inter, sans-serif"; ctx.textAlign = "center";
      // input pixels with their values
      for (let i = 0; i < NIN; i++) {
        const v = Math.round((255 * X[i]) / 9), used = cur >= 0 && inputsOf(cur).includes(i);
        ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(xin(i) - 16, yi - 14, 32, 32);
        ctx.strokeStyle = used ? "#f59e0b" : "#94a3b8"; ctx.lineWidth = used ? 3 : 1; ctx.strokeRect(xin(i) - 16, yi - 14, 32, 32);
        ctx.fillStyle = fg; ctx.fillText(String(X[i]), xin(i), yi + 36);
      }
      // the weight on each active line, written near the input end
      if (cur >= 0) for (const i of inputsOf(cur)) {
        const t = 0.2, x = xin(i) + (xh(cur) - xin(i)) * t, y = yi - 14 + (yh + 14 - (yi - 14)) * t, w = wOf(cur, i);
        ctx.fillStyle = dark ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.9)"; ctx.fillRect(x - 13, y - 10, 26, 18);
        ctx.fillStyle = mode === "shared" ? WC[i - cur] : fg; ctx.font = "bold 12px Inter, sans-serif"; ctx.fillText(String(w), x, y + 4); ctx.font = "13px Inter, sans-serif";
      }
      // in shared mode, the kernel drawn under the pixels it covers, sliding along
      if (mode === "shared" && cur >= 0) WS.forEach((w, k) => { const x = xin(cur + k); ctx.fillStyle = WC[k]; ctx.globalAlpha = 0.9; ctx.fillRect(x - 16, yi + 46, 32, 20); ctx.globalAlpha = 1; ctx.fillStyle = "#0f172a"; ctx.font = "bold 12px Inter, sans-serif"; ctx.fillText(String(w), x, yi + 61); ctx.font = "13px Inter, sans-serif"; });
      // hidden units, with their computed values once reached
      for (let j = 0; j < NH; j++) {
        const reached = cur < 0 || j <= cur;
        ctx.fillStyle = j === cur ? "#f59e0b" : reached ? "rgba(245, 158, 11, 0.75)" : "rgba(245, 158, 11, 0.25)"; ctx.beginPath(); ctx.arc(xh(j), yh, j === cur ? 16 : 13, 0, 7); ctx.fill();
        if (reached && cur >= 0) { ctx.fillStyle = fg; ctx.font = "bold 13px Inter, sans-serif"; ctx.fillText(String(out(j)), xh(j), yh - 24); ctx.font = "13px Inter, sans-serif"; }
      }
      ctx.textAlign = "left"; ctx.fillStyle = fg; ctx.fillText("hidden units", 4, 20); ctx.fillText("input pixels (one row of an image; brightness 0–9)", 4, H - 6);
      if (mode === "shared") { WC.forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(W - 230 + k * 76, 8, 14, 14); ctx.fillStyle = fg; ctx.fillText(`w${k + 1} = ${WS[k]}`, W - 212 + k * 76, 20); }); }
      const nW = mode === "dense" ? NIN * NH : mode === "local" ? NH * K : K, nC = NH * inputsOf(0).length;
      let txt = mode === "dense" ? `Fully connected: each hidden unit has its own weight for every one of the ${NIN} pixels: ${nC} connections, ${nW} different weights to learn.` :
        mode === "local" ? `Local: each hidden unit looks only at ${K} neighboring pixels, with its own ${K} weights: ${nC} connections, ${nW} weights to learn.` :
        `Local and shared: every hidden unit uses the same ${K} weights, (${WS.join(", ")}), slid one pixel along each time: ${nC} connections, only ${nW} weights to learn. That sliding, shared set of weights is a convolution; (${WS.join(", ")}) is its kernel.`;
      if (cur >= 0) { const ins = inputsOf(cur); txt = `Hidden unit ${cur + 1} = ${ins.map((i) => `${wOf(cur, i) < 0 ? `(${wOf(cur, i)})` : wOf(cur, i)}·${X[i]}`).join(" + ")} = ${out(cur)}.  ` + txt; }
      $("wireOut").textContent = txt;
      $("wireStep").disabled = cur >= NH - 1;
    }
    function stop() { if (timer) clearInterval(timer); timer = null; $("wirePlay").textContent = "▶ Play"; }
    $("wireStep").addEventListener("click", () => { stop(); cur = Math.min(NH - 1, cur + 1); draw(); });
    $("wirePlay").addEventListener("click", () => {
      if (timer) return stop();
      if (cur >= NH - 1) cur = -1;
      $("wirePlay").textContent = "❚❚ Pause"; cur++; draw();
      timer = setInterval(() => { if (cur >= NH - 1) return stop(); cur++; draw(); }, 1300);
    });
    $("wireReset").addEventListener("click", () => { stop(); cur = -1; draw(); });
    pillGroup("wm", (v) => { mode = v; stop(); cur = -1; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     7. HOW MANY WEIGHTS: DENSE VERSUS CONVOLUTIONAL
  ========================================================= */
  (function () {
    if (!$("cntPlot")) return;
    function draw() {
      const t = PT(), side = +$("cntS").value, units = 1000, k = 3, filt = 64;
      $("cntSVal").textContent = `${side}×${side}`;
      const sizes = [28, 64, 128, 224, 512, 1024], dense = sizes.map((s) => s * s * 3 * units), conv = sizes.map(() => filt * (k * k * 3 + 1));
      Plotly.react("cntPlot", [
        { x: sizes.map((s) => `${s}×${s}`), y: dense, type: "bar", name: "dense layer, 1,000 units", marker: { color: "#f87171" } },
        { x: sizes.map((s) => `${s}×${s}`), y: conv, type: "bar", name: "conv layer, 64 filters of 3×3×3", marker: { color: "#38bdf8" } },
      ], lay(t, { barmode: "group", margin: { l: 64, r: 12, t: 40, b: 46 }, yaxis: { title: "weights in the first layer", type: "log", dtick: 1, exponentformat: "power", gridcolor: t.grid }, xaxis: { title: "color image size (pixels)" }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }), cfg);
      const d = side * side * 3 * units, c = filt * (k * k * 3 + 1);
      $("cntOut").textContent = `A ${side}×${side} color image has ${side} × ${side} × 3 = ${(side * side * 3).toLocaleString("en-US")} numbers. A dense layer of 1,000 units needs one weight per number per unit: ${d.toLocaleString("en-US")} weights${d > 1e9 ? ` (${(d / 1e9).toFixed(1)} billion, about ${((4 * d) / 1e9).toFixed(0)} GB in 32-bit floats)` : ""}. A convolutional layer with 64 filters of 3×3×3 needs 64 × (27 + 1) = ${c.toLocaleString("en-US")}, and the number does not change with the image size.`;
    }
    $("cntS").addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     8. STRUCTURE MATTERS: THE SCENE, ITS PIXELS SHUFFLED, AND NOISE
  ========================================================= */
  (function () {
    if (!$("scOrig")) return;
    const rgb = (i) => [Math.round(255 * RGB[3 * i]), Math.round(255 * RGB[3 * i + 1]), Math.round(255 * RGB[3 * i + 2])];
    toCanvas($("scOrig"), GRAY, S, S, (v, i) => rgb(i));
    const r = rng(77), perm = Array.from({ length: NP }, (_, i) => i);
    for (let i = NP - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    toCanvas($("scPerm"), GRAY, S, S, (v, i) => rgb(perm[i]));
    toCanvas($("scRand"), GRAY, S, S, () => [Math.floor(256 * r()), Math.floor(256 * r()), Math.floor(256 * r())]);
    // how alike are neighbors? correlation of each pixel's brightness with its right-hand neighbor
    const corr = (f) => { let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, n = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S - 1; x++) { const a = f(y * S + x), b = f(y * S + x + 1); sx += a; sy += b; sxx += a * a; syy += b * b; sxy += a * b; n++; } const cv = sxy / n - (sx / n) * (sy / n); return cv / Math.sqrt((sxx / n - (sx / n) ** 2) * (syy / n - (sy / n) ** 2)); };
    $("scOut").textContent = `Brightness of each pixel against its right-hand neighbor: correlation ${corr((i) => GRAY[i]).toFixed(2)} in the scene and ${corr((i) => GRAY[perm[i]]).toFixed(2)} after shuffling. The middle image holds exactly the same pixel values as the left one, in a different order. To a fully connected layer, whose weights are tied to input positions in no particular order, the two are equally natural inputs.`;
  })();

  /* =========================================================
     9. FROM EDGES TO PARTS TO OBJECTS (THE HIERARCHY)
  ========================================================= */
  (function () {
    if (!$("hierCan")) return;
    function crop(ctx, x0, y0, w, h, dx, dy, dw, dh) {
      const im = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y0 + y) * S + x0 + x, o = 4 * (y * w + x); im.data[o] = 255 * RGB[3 * i]; im.data[o + 1] = 255 * RGB[3 * i + 1]; im.data[o + 2] = 255 * RGB[3 * i + 2]; im.data[o + 3] = 255; }
      const tmp = document.createElement("canvas"); tmp.width = w; tmp.height = h; tmp.getContext("2d").putImageData(im, 0, 0);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(tmp, dx, dy, dw, dh); ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1; ctx.strokeRect(dx, dy, dw, dh);
    }
    function draw() {
      const cv = $("hierCan"), ctx = cv.getContext("2d"), W = cv.width, H = cv.height, dark = document.documentElement.getAttribute("data-theme") !== "light";
      ctx.clearRect(0, 0, W, H); ctx.font = "13px Inter, sans-serif"; ctx.fillStyle = dark ? "#e2e8f0" : "#0f172a"; ctx.textAlign = "center";
      // level 1: tiny edge patches (4×4 pixels, drawn large); level 2: parts; level 3: the house
      const edges = [[28, 153], [42, 157], [52, 150], [38, 161], [46, 150], [8, 150]], parts = [["door", 42, 151, 12, 14], ["window", 52, 147, 12, 11], ["wall", 29, 146, 40, 20], ["tree", 3, 134, 20, 31]];
      const cols = [W * 0.17, W * 0.5, W * 0.83];
      ctx.fillText("layer 1: edges (3–5 pixels)", cols[0], 20); ctx.fillText("middle layers: parts", cols[1], 20); ctx.fillText("later layers: objects", cols[2], 20);
      edges.forEach(([x, y], k) => crop(ctx, x, y, 5, 5, cols[0] - 80 + (k % 2) * 90, 40 + Math.floor(k / 2) * 72, 60, 60));
      parts.forEach(([name, x, y, w, h], k) => { const dw = 110, dh = Math.min(70, (dw * h) / w); crop(ctx, x, y, w, h, cols[1] - 60, 38 + k * 56, Math.min(dw, (70 * w) / h), Math.min(dh, 50)); ctx.textAlign = "left"; ctx.fillText(name, cols[1] + 60, 66 + k * 56); ctx.textAlign = "center"; });
      crop(ctx, 0, 124, 80, 48, cols[2] - 100, 60, 200, 120); ctx.fillText("house among trees", cols[2], 204);
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2; for (const [a, b] of [[cols[0] + 50, cols[1] - 75], [cols[1] + 110, cols[2] - 95]]) { ctx.beginPath(); ctx.moveTo(a, H / 2); ctx.lineTo(b, H / 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(b, H / 2); ctx.lineTo(b - 8, H / 2 - 5); ctx.lineTo(b - 8, H / 2 + 5); ctx.closePath(); ctx.fillStyle = "#f59e0b"; ctx.fill(); ctx.fillStyle = dark ? "#e2e8f0" : "#0f172a"; }
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     10. SHIFT THE INPUT: CONVOLUTION VERSUS A DENSE LAYER
  ========================================================= */
  (function () {
    if (!$("eqIn")) return;
    const n = 32, N = n * n, obj = new Float32Array(12 * 12);
    // the object: the house from the scene, shrunk to 12×12 gray values
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { let s = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) s += GRAY[(122 + 4 * y + a) * S + 22 + 4 * x + b]; obj[y * 12 + x] = s / 16; }
    const r = rng(5), Wd = new Float32Array(N * N); for (let i = 0; i < N * N; i++) Wd[i] = gauss(r) / Math.sqrt(N);
    const K = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
    function frame(dx, dy) { const a = new Float32Array(N).fill(40); for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) a[(4 + dy + y) * n + 4 + dx + x] = obj[y * 12 + x]; return a; }
    function conv(a) { const o = new Float32Array(N); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { const yy = Math.min(n - 1, Math.max(0, y + p)), xx = Math.min(n - 1, Math.max(0, x + q)); s += K[(p + 1) * 3 + q + 1] * a[yy * n + xx]; } o[y * n + x] = s; } return o; }
    function dense(a) { const o = new Float32Array(N), m = a.reduce((s, v) => s + v, 0) / N; for (let j = 0; j < N; j++) { let s = 0; const row = j * N; for (let i = 0; i < N; i++) s += Wd[row + i] * (a[i] - m); o[j] = s; } return o; }
    const signed = (m) => (v) => { const x = Math.max(0, Math.min(255, Math.round(128 + (127 * v) / m))); return [x, x, x]; };
    const base = frame(0, 0), c0 = conv(base), d0 = dense(base), mc = Math.max(...c0.map(Math.abs)), md = Math.max(...d0.map(Math.abs));
    function corr(a, b) { const ma = a.reduce((s, v) => s + v, 0) / a.length, mb = b.reduce((s, v) => s + v, 0) / b.length; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); }
    function draw() {
      const dx = +$("eqX").value, dy = +$("eqY").value; $("eqXVal").textContent = dx; $("eqYVal").textContent = dy;
      const a = frame(dx, dy), c = conv(a), d = dense(a);
      toCanvas($("eqIn"), a, n, n, grayMap); toCanvas($("eqConv"), c, n, n, signed(mc)); toCanvas($("eqDense"), d, n, n, signed(md));
      // compare the new conv output with the old one moved by the same amount (away from the borders)
      const sh = [], ref = [];
      for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) { const y0 = y - dy, x0 = x - dx; if (y0 < 2 || x0 < 2 || y0 >= n - 2 || x0 >= n - 2) continue; sh.push(c[y * n + x]); ref.push(c0[y0 * n + x0]); }
      const ce = corr(sh, ref), de = corr(Array.from(d), Array.from(d0));
      $("eqOut").textContent = dx === 0 && dy === 0 ? `Move the house with the sliders. The convolution's output (middle) will move with it; the dense layer's output (right) will not.` :
        `The house moved ${dx} pixel${Math.abs(dx) === 1 ? "" : "s"} across and ${dy} down. The convolution's new output equals its old output moved by the same amount (correlation ${ce.toFixed(3)}): the same edges, in the new place. The dense layer's new output has correlation ${de.toFixed(2)} with its old one: to it, a moved house is a different input, which it would have to learn again.`;
    }
    ["eqX", "eqY"].forEach((id) => $(id).addEventListener("input", draw));
    draw();
  })();

  /* =========================================================
     11. A TINY CNN, LAYER BY LAYER, ON THE SCENE
  ========================================================= */
  (function () {
    if (!$("tnRow")) return;
    const relu = (a) => a.map((v) => Math.max(0, v));
    function pool(a, w) { const h = w / 2, o = new Float32Array(h * h); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) o[y * h + x] = Math.max(a[2 * y * w + 2 * x], a[2 * y * w + 2 * x + 1], a[(2 * y + 1) * w + 2 * x], a[(2 * y + 1) * w + 2 * x + 1]); return o; }
    const gray = Float32Array.from(GRAY, (v) => v - 128);
    const F1 = [["vertical edges", SOBEL_X], ["horizontal edges", SOBEL_Y], ["diagonal ↘ edges", [-2, -1, 0, -1, 0, 1, 0, 1, 2]], ["diagonal ↙ edges", [0, -1, -2, 1, 0, -1, 2, 1, 0]]];
    const L1 = F1.map(([, k]) => relu(xcorr(gray, S, S, k))), P1 = L1.map((a) => pool(a, S));
    // layer 2: each filter looks at all 4 channels of layer 1 (here: a 3×3 blur on chosen channels, minus a threshold)
    const B = Array(9).fill(1 / 9), H2 = S / 2;
    const mix = (ws, thr) => { const o = new Float32Array(H2 * H2); ws.forEach((w, c) => { if (!w) return; const b = xcorr(P1[c], H2, H2, B); for (let i = 0; i < o.length; i++) o[i] += w * b[i]; }); return relu(o.map((v) => v - thr)); };
    const L2 = [["corners", mix([1, 1, 0, 0], 120)], ["slanted lines", mix([0, 0, 1, 1], 120)]], P2 = L2.map(([, a]) => pool(a, H2));
    const norm = (a) => { const m = Math.max(1, ...a); return (v) => grayMap((255 * v) / m); };
    const fig = (id, cap) => `<figure><canvas class="img tiny" id="${id}"></canvas><figcaption>${cap}</figcaption></figure>`;
    $("tnRow").innerHTML =
      `<div class="tnStage"><h5>input<br><small>256 × 256 × 1</small></h5>${fig("tn0", "gray scene")}</div>` +
      `<div class="tnStage"><h5>conv 3×3, 4 filters + ReLU<br><small>256 × 256 × 4 · ${4 * (9 + 1)} parameters</small></h5>${F1.map((f, c) => fig("tn1_" + c, f[0])).join("")}</div>` +
      `<div class="tnStage"><h5>max pool 2×2<br><small>128 × 128 × 4 · 0 parameters</small></h5>${F1.map((f, c) => fig("tn2_" + c, f[0])).join("")}</div>` +
      `<div class="tnStage"><h5>conv 3×3×4, 2 filters + ReLU<br><small>128 × 128 × 2 · ${2 * (9 * 4 + 1)} parameters</small></h5>${L2.map((f, c) => fig("tn3_" + c, f[0])).join("")}</div>` +
      `<div class="tnStage"><h5>max pool 2×2<br><small>64 × 64 × 2 = 8,192 numbers</small></h5>${L2.map((f, c) => fig("tn4_" + c, f[0])).join("")}</div>`;
    const put = (id, a, w) => { const cv = $(id); cv.width = w; cv.height = w; toCanvas(cv, a, w, w, norm(a)); };
    { const cv = $("tn0"); cv.width = S; cv.height = S; toCanvas(cv, GRAY, S, S, grayMap); }
    L1.forEach((a, c) => put("tn1_" + c, a, S)); P1.forEach((a, c) => put("tn2_" + c, a, H2)); L2.forEach(([, a], c) => put("tn3_" + c, a, H2)); P2.forEach((a, c) => put("tn4_" + c, a, H2 / 2));
  })();
})();

/* =========================================================
   1-D CONVOLUTION: SMOOTHING NOISY AIRCRAFT POSITIONS
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  if (!$("odPlot")) return;
  const X = [1.0, 1.3, 1.1, 1.6, 1.5, 1.9, 2.0, 2.4, 2.2, 2.7, 2.6, 3.0], W = [0.2, 0.3, 0.5], N = X.length;
  const S = X.map((_, t) => (t < 2 ? null : W[0] * X[t - 2] + W[1] * X[t - 1] + W[2] * X[t]));
  let k = 1, timer = null; // k = index of the latest computed output (outputs start at t = 2)
  function draw() {
    const t = PT(), shown = S.map((v, i) => (i <= k ? v : null)), last = k >= 2 ? k : null;
    const tr = [
      { x: X.map((_, i) => i), y: X, mode: "markers", marker: { size: 9, color: "#38bdf8" }, name: "noisy readings x" },
      { x: shown.map((_, i) => i), y: shown, mode: "lines+markers", line: { color: "#4ade80", width: 3 }, marker: { size: 7 }, name: "smoothed s (the convolution)", connectgaps: false },
    ];
    const ann = last !== null ? [{ x: last, y: S[last] + 0.28, text: "✈", showarrow: false, font: { size: 28, color: t.fg } }] : [];
    const shapes = last !== null ? [{ type: "rect", x0: last - 2.4, x1: last + 0.4, y0: 0.6, y1: 3.5, fillcolor: "rgba(245,158,11,0.12)", line: { color: "#f59e0b", width: 1.5, dash: "dot" } }] : [];
    Plotly.react("odPlot", tr, { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 56, r: 12, t: 36, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" }, annotations: ann, shapes,
      xaxis: { title: "time t (seconds)", dtick: 1, range: [-0.5, N - 0.5], gridcolor: t.grid }, yaxis: { title: "position (km along the track)", range: [0.6, 3.5], gridcolor: t.grid } }, { responsive: true, displayModeBar: false });
    const cell = (v, cls) => `<td class="${cls || ""}">${v}</td>`;
    const inWin = (i) => last !== null && i >= last - 2 && i <= last;
    let h = `<table class="wg" style="margin:10px auto"><tr><td class="pad" style="width:6.5em">reading x</td>${X.map((v, i) => cell(v.toFixed(1), inWin(i) ? "win" : "")).join("")}</tr>`;
    h += `<tr><td class="pad">kernel w</td>${X.map((_, i) => cell(inWin(i) ? W[i - last + 2] : "", inWin(i) ? "win" : "")).join("")}</tr>`;
    h += `<tr><td class="pad">output s</td>${S.map((v, i) => cell(v !== null && i <= k ? v.toFixed(2) : "", i === last ? "win" : "")).join("")}</tr></table>`;
    $("odTab").innerHTML = h;
    $("odOut").textContent = last === null ? "The first output needs three readings, so it appears at t = 2. Press Play or step through." :
      `s_${last} = 0.2 × ${X[last - 2].toFixed(1)} + 0.3 × ${X[last - 1].toFixed(1)} + 0.5 × ${X[last].toFixed(1)} = ${(W[0] * X[last - 2]).toFixed(2)} + ${(W[1] * X[last - 1]).toFixed(2)} + ${(W[2] * X[last]).toFixed(2)} = ${S[last].toFixed(2)}.` +
      (k === N - 1 ? " Done: the green track is smoother than the readings, and it lags slightly behind them, because it averages the past." : "");
  }
  const stop = () => { clearInterval(timer); timer = null; $("odPlay").textContent = "▶ Play"; };
  $("odStep").addEventListener("click", () => { stop(); if (k < N - 1) k++; draw(); });
  $("odReset").addEventListener("click", () => { stop(); k = 1; draw(); });
  $("odPlay").addEventListener("click", () => {
    if (timer) { stop(); return; }
    if (k >= N - 1) k = 1;
    $("odPlay").textContent = "❚❚ Pause";
    timer = setInterval(() => { k++; draw(); if (k >= N - 1) stop(); }, 800);
  });
  window.onRetheme.push(draw);
  draw();
})();
