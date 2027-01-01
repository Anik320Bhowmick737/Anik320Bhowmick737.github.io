/* =========================================================
   IMAGES AS SIGNALS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 52, r: 52, t: 10, b: 46 }, legend: { orientation: "h", y: -0.22 },
        bargap: 0,
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6" };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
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
  // four versions of the gray scene, each with a little sensor noise, rounded to 8 bits
  const VARIANTS = {};
  {
    const mk = (name, fn, seed) => {
      const g = gaussFrom(rng(seed)), out = new Uint8Array(NP);
      for (let i = 0; i < NP; i++) out[i] = clamp(Math.round(fn(GRAY[i], i) + 1.1 * g()), 0, 255);
      VARIANTS[name] = out;
    };
    mk("normal", (v) => v, 1);
    mk("hazy", (v) => 96 + 0.34 * v, 2);
    mk("dark", (v) => 255 * 0.5 * (v / 255) ** 2.4, 3);
    mk("backlit", (v, i) => (SKY[i] ? 150 + 0.4 * v : 5 + 0.16 * v), 4);
    // a shadow falling across the scene: light drops from the left edge to the right
    mk("shadow", (v, i) => { const u = (i % S) / S, w = Math.floor(i / S) / S; return v * (0.22 + 0.78 * (1 - smooth(0.2, 0.8, 0.8 * u + 0.2 * w))); }, 5);
  }

  /* ---------- helpers for canvases and histograms ---------- */
  function putGray(cv, a) {
    const ctx = cv.getContext("2d"), im = ctx.createImageData(S, S);
    for (let i = 0; i < NP; i++) { const v = a[i]; im.data[4 * i] = v; im.data[4 * i + 1] = v; im.data[4 * i + 2] = v; im.data[4 * i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
  }
  function putRGB(cv, a, w = S) {
    const ctx = cv.getContext("2d"), im = ctx.createImageData(w, a.length / 3 / w);
    for (let i = 0; i < a.length / 3; i++) { im.data[4 * i] = 255 * a[3 * i]; im.data[4 * i + 1] = 255 * a[3 * i + 1]; im.data[4 * i + 2] = 255 * a[3 * i + 2]; im.data[4 * i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
  }
  function hist(a, mask) {
    const h = new Float64Array(256); let n = 0;
    for (let i = 0; i < a.length; i++) if (!mask || mask[i]) { h[a[i]]++; n++; }
    const p = Array.from(h, (x) => x / n), c = []; let s = 0;
    for (const x of p) { s += x; c.push(s); }
    let mu = 0; p.forEach((x, k) => (mu += k * x));
    let v2 = 0; p.forEach((x, k) => (v2 += (k - mu) ** 2 * x));
    let lo = 0; while (lo < 255 && !h[lo]) lo++;
    let hi = 255; while (hi > 0 && !h[hi]) hi--;
    return { h, p, c, mu, sd: Math.sqrt(v2), lo, hi, used: h.reduce((s, x) => s + (x > 0), 0) };
  }
  const applyLUT = (a, T) => { const o = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) o[i] = T[a[i]]; return o; };
  const K = Array.from({ length: 256 }, (_, k) => k);
  const pct = (H, q) => { let k = 0; while (k < 255 && H.c[k] < q) k++; return k; };
  const stretchLUT = (H) => { const a = pct(H, 0.01), b = Math.max(pct(H, 0.99), a + 1); return K.map((k) => clamp(Math.round((255 * (k - a)) / (b - a)), 0, 255)); };
  const eqLUT = (H) => K.map((k) => Math.round(255 * H.c[k]));
  const fmt1 = (x) => x.toFixed(1);

  /* =========================================================
     1. SAMPLING AND QUANTIZATION
  ========================================================= */
  (function () {
    if (!$("sqImg")) return;
    let N = 256, bits = 8, mode = "avg", px = 170, py = 215;
    let cur = null;
    function sample() {
      const cell = S / N, L = 2 ** bits, q = (v) => Math.round(v * (L - 1)) / (L - 1);
      const small = new Float32Array(N * N * 3), level = new Uint16Array(N * N);
      for (let i = 0; i < N; i++)
        for (let j = 0; j < N; j++) {
          let r = 0, g = 0, b = 0, n = 0;
          if (mode === "avg") {
            for (let y = i * cell; y < (i + 1) * cell; y++)
              for (let x = j * cell; x < (j + 1) * cell; x++) { const k = 3 * (y * S + x); r += RGB[k]; g += RGB[k + 1]; b += RGB[k + 2]; n++; }
          } else { const k = 3 * ((i * cell + (cell >> 1)) * S + j * cell + (cell >> 1)); r = RGB[k]; g = RGB[k + 1]; b = RGB[k + 2]; n = 1; }
          const o = 3 * (i * N + j);
          small[o] = q(r / n); small[o + 1] = q(g / n); small[o + 2] = q(b / n);
          level[i * N + j] = Math.round(luma601(small[o], small[o + 1], small[o + 2]) * (L - 1));
        }
      cur = { small, level, cell, L };
    }
    function draw() {
      const { small, level, cell, L } = cur;
      const big = new Float32Array(NP * 3);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const s = 3 * (Math.floor(y / cell) * N + Math.floor(x / cell)), d = 3 * (y * S + x); big[d] = small[s]; big[d + 1] = small[s + 1]; big[d + 2] = small[s + 2]; }
      const cv = $("sqImg"); putRGB(cv, big);
      // the 8 × 8 patch of pixels around the clicked spot
      const W = Math.min(8, N), ci = clamp(Math.floor(py / cell) - (W >> 1), 0, N - W), cj = clamp(Math.floor(px / cell) - (W >> 1), 0, N - W);
      const ctx = cv.getContext("2d");
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.strokeRect(cj * cell + 1, ci * cell + 1, W * cell - 2, W * cell - 2);
      let html = "";
      for (let i = ci; i < ci + W; i++) {
        html += "<tr>";
        for (let j = cj; j < cj + W; j++) {
          const lv = level[i * N + j], g = Math.round((255 * lv) / (L - 1));
          html += `<td style="background: rgb(${g},${g},${g}); color: ${g > 140 ? "#0f172a" : "#e2e8f0"}">${lv}</td>`;
        }
        html += "</tr>";
      }
      $("sqPix").innerHTML = html;
      $("sqPixCap").textContent = `gray levels (0 to ${L - 1}) of the ${W} × ${W} pixels in the yellow box`;
      const bytes = (N * N * 3 * bits) / 8;
      $("sqOut").textContent = `${N} × ${N} pixels, ${L} levels per channel: ${(N * N).toLocaleString("en-US")} pixels × 3 channels × ${bits} bit${bits > 1 ? "s" : ""} = ${bytes.toLocaleString("en-US")} bytes (the full 256 × 256, 8-bit image: 196,608 bytes).` + (N <= 64 && mode === "pt" ? " Reading one point per cell: look at the fence." : "") + (bits <= 4 ? " Few levels: the smooth sky breaks into bands." : "");
    }
    $("sqImg").addEventListener("click", (e) => { const r = e.currentTarget.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width) * S; py = ((e.clientY - r.top) / r.height) * S; draw(); });
    pillGroup("sr", (v) => { N = +v; sample(); draw(); });
    pillGroup("qb", (v) => { bits = +v; sample(); draw(); });
    pillGroup("sm", (v) => { mode = v; sample(); draw(); });
    sample(); draw();
  })();

  /* =========================================================
     2. COLOR SPACES
  ========================================================= */
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const toEnc = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  function rgb2hsv(r, g, b) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d > 0) { if (mx === r) h = 60 * ((g - b) / d); else if (mx === g) h = 60 * ((b - r) / d) + 120; else h = 60 * ((r - g) / d) + 240; if (h < 0) h += 360; }
    return [h, mx > 0 ? d / mx : 0, mx, d > 0];
  }
  function hsv2rgb(h, s, v) {
    const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [r + m, g + m, b + m];
  }
  const WN = [0.95047, 1, 1.08883];
  const gL = (t) => (t > (6 / 29) ** 3 ? Math.cbrt(t) : t / (3 * (6 / 29) ** 2) + 4 / 29);
  const gInv = (t) => (t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29));
  function rgb2lab(r, g, b) {
    const R = toLin(r), G = toLin(g), B = toLin(b);
    const X = 0.4124 * R + 0.3576 * G + 0.1805 * B, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = 0.0193 * R + 0.1192 * G + 0.9505 * B;
    const fx = gL(X / WN[0]), fy = gL(Y / WN[1]), fz = gL(Z / WN[2]);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function lab2rgb(L, a, b) {
    const fy = (L + 16) / 116, X = WN[0] * gInv(fy + a / 500), Y = WN[1] * gInv(fy), Z = WN[2] * gInv(fy - b / 200);
    const R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z, G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z, B = 0.0557 * X - 0.204 * Y + 1.057 * Z;
    return [R, G, B].map((c) => clamp(toEnc(clamp(c, 0, 1)), 0, 1));
  }
  (function () {
    if (!$("cImg")) return;
    putRGB($("cImg"), RGB);
    let ch = "h", pick = null;
    const caps = {
      r: "R alone, as gray", g: "G alone, as gray", b: "B alone, as gray",
      h: "hue H, drawn at S = V = 1 (grays have no hue: shown black)", s: "saturation S, as gray", v: "value V = max(R, G, B), as gray",
      L: "lightness L* (0 to 100), as gray", a: "a*: green (−) to magenta-red (+), at L* = 65", bb: "b*: blue (−) to yellow (+), at L* = 65",
      y601: "luma Y′ = 0.299 R′ + 0.587 G′ + 0.114 B′", avg: "plain average (R + G + B) / 3",
    };
    function draw() {
      const out = new Float32Array(NP * 3);
      for (let i = 0; i < NP; i++) {
        const r = RGB[3 * i], g = RGB[3 * i + 1], b = RGB[3 * i + 2];
        let c;
        if (ch === "r" || ch === "g" || ch === "b") { const v = { r, g, b }[ch]; c = [v, v, v]; }
        else if (ch === "h" || ch === "s" || ch === "v") { const [H, Sv, V, ok] = rgb2hsv(r, g, b); c = ch === "h" ? (ok ? hsv2rgb(H, 1, 1) : [0, 0, 0]) : ch === "s" ? [Sv, Sv, Sv] : [V, V, V]; }
        else if (ch === "L" || ch === "a" || ch === "bb") { const [Lv, a, bb] = rgb2lab(r, g, b); c = ch === "L" ? [Lv / 100, Lv / 100, Lv / 100] : ch === "a" ? lab2rgb(65, 1.6 * a, 0) : lab2rgb(65, 0, 1.6 * bb); }
        else if (ch === "y601") { const v = luma601(r, g, b); c = [v, v, v]; }
        else { const v = (r + g + b) / 3; c = [v, v, v]; }
        out[3 * i] = c[0]; out[3 * i + 1] = c[1]; out[3 * i + 2] = c[2];
      }
      putRGB($("cCh"), out);
      $("cChCap").textContent = caps[ch];
      if (pick !== null) {
        const r = RGB[3 * pick], g = RGB[3 * pick + 1], b = RGB[3 * pick + 2], [H, Sv, V, ok] = rgb2hsv(r, g, b), [Lv, a, bb] = rgb2lab(r, g, b);
        const x = pick % S, y = Math.floor(pick / S);
        for (const id of ["cImg", "cCh"]) { const ctx = $(id).getContext("2d"); ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.strokeRect(x - 5, y - 5, 10, 10); }
        $("cOut").textContent = `Pixel (${x}, ${y}): RGB (${Math.round(255 * r)}, ${Math.round(255 * g)}, ${Math.round(255 * b)}) · HSV (${ok ? Math.round(H) + "°" : "undefined"}, ${Sv.toFixed(2)}, ${V.toFixed(2)}) · L*a*b* (${Lv.toFixed(1)}, ${a.toFixed(1)}, ${bb.toFixed(1)}) · luma ${Math.round(255 * luma601(r, g, b))}, plain average ${Math.round((255 * (r + g + b)) / 3)}`;
      } else $("cOut").textContent = "Click a pixel of the left image to read its values in every space. Compare the roof, the sky and the grass.";
      if (ch === "avg" || ch === "y601") $("cOut").textContent += " Compare luma and the plain average on the blue sky and the green hills: the average makes blue too bright and green too dark.";
    }
    $("cImg").addEventListener("click", (e) => { const r = e.currentTarget.getBoundingClientRect(); const x = clamp(Math.floor(((e.clientX - r.left) / r.width) * S), 0, S - 1), y = clamp(Math.floor(((e.clientY - r.top) / r.height) * S), 0, S - 1); pick = y * S + x; putRGB($("cImg"), RGB); draw(); });
    pillGroup("ch", (v) => { ch = v; draw(); });
    draw();
  })();

  /* =========================================================
     3. GAMMA AND LINEAR LIGHT
  ========================================================= */
  (function () {
    if (!$("gPlot")) return;
    const pairs = { rg: [[1, 0, 0], [0, 1, 0]], by: [[0, 0, 1], [1, 1, 0]], kw: [[0, 0, 0], [1, 1, 1]] };
    let pair = "rg";
    function checker() {
      const cv = $("gChecker"), dpr = window.devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr) || 120, h = Math.round(cv.clientHeight * dpr) || 120;
      cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d"), im = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = (x + y) % 2 ? 255 : 0, i = 4 * (y * w + x); im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      ctx.putImageData(im, 0, 0);
    }
    function strips() {
      const [A, B] = pairs[pair], W = 512, nv = new Float32Array(W * 3), lv = new Float32Array(W * 3);
      for (let x = 0; x < W; x++) {
        const t = x / (W - 1);
        for (let k = 0; k < 3; k++) { nv[3 * x + k] = mix(A[k], B[k], t); lv[3 * x + k] = toEnc(mix(toLin(A[k]), toLin(B[k]), t)); }
      }
      putRGB($("gNaive"), nv, W); putRGB($("gLin"), lv, W);
      const mid = (a) => `(${Math.round(255 * a[3 * 256])}, ${Math.round(255 * a[3 * 256 + 1])}, ${Math.round(255 * a[3 * 256 + 2])})`;
      $("gOut").textContent = `Halfway color: ${mid(nv)} when averaged as stored values, ${mid(lv)} when averaged in linear light. Stored 128 decodes to ${(100 * toLin(128 / 255)).toFixed(1)}% of white's light; half of the light is stored as ${Math.round(255 * toEnc(0.5))}.`;
    }
    function plot() {
      const t = PT(), xs = Array.from({ length: 256 }, (_, k) => k);
      Plotly.react("gPlot", [
        { x: xs, y: xs.map((k) => toLin(k / 255)), mode: "lines", name: "sRGB decoding", line: { color: C.blue, width: 3 } },
        { x: xs, y: xs.map((k) => (k / 255) ** 2.2), mode: "lines", name: "V′^2.2", line: { color: t.amber, width: 1.5, dash: "dash" } },
        { x: xs, y: xs.map((k) => k / 255), mode: "lines", name: "proportional (linear)", line: { color: C.purple, width: 1.5, dash: "dot" } },
        { x: [128, 128, 0], y: [0, toLin(128 / 255), toLin(128 / 255)], mode: "lines", name: "128 → 0.22", line: { color: C.pink, width: 1.5 }, showlegend: false, hoverinfo: "skip" },
        { x: [0, 188, 188], y: [0.5, 0.5, 0], mode: "lines", name: "0.5 → 188", line: { color: C.green, width: 1.5 }, showlegend: false, hoverinfo: "skip" },
      ], lay(t, { margin: { l: 52, r: 12, t: 10, b: 46 }, xaxis: { title: "stored value V′ (0–255)", gridcolor: t.grid, range: [0, 255] }, yaxis: { title: "light V (fraction of white)", gridcolor: t.grid, range: [0, 1] } }), cfg);
    }
    function match() {
      const v = +$("gMatch").value, light = toLin(v / 255);
      $("gPatch").style.background = `rgb(${v}, ${v}, ${v})`;
      $("gPatchVal").textContent = v;
      $("gMatchOut").textContent = `Stored ${v} sends out ${(100 * light).toFixed(0)}% of white's light; the checkerboard sends out 50%. ` + (Math.abs(v - 188) <= 6 ? "That is a match: half the light is stored as about 188." : v < 182 ? "Your gray is darker than the checkerboard: most people find the match near 188, not 128." : "Your gray is brighter than the checkerboard.") + " (If your screen is scaled or zoomed, the checkerboard can shimmer; set the browser zoom to 100%.)";
      document.querySelectorAll("[data-gm]").forEach((b) => b.classList.toggle("active", +b.dataset.gm === v));
    }
    $("gMatch").addEventListener("input", match);
    document.querySelectorAll("[data-gm]").forEach((b) => b.addEventListener("click", () => { $("gMatch").value = b.dataset.gm; match(); }));
    match();
    pillGroup("bl", (v) => { pair = v; strips(); });
    window.onRetheme.push(plot);
    window.addEventListener("resize", checker);
    checker(); strips(); plot();
  })();

  /* ---------- a histogram-plus-CDF chart used by figures 4 and 6 ---------- */
  function histPlot(id, H, extra = {}) {
    const t = PT();
    Plotly.react(id, [
      { x: K, y: H.p, type: "bar", name: "histogram p(k)", marker: { color: C.blue }, hovertemplate: "k = %{x}: %{y:.4f}<extra></extra>" },
      { x: K, y: H.c, mode: "lines", name: "CDF c(k)", yaxis: "y2", line: { color: t.amber, width: 2.5 }, hovertemplate: "c(%{x}) = %{y:.3f}<extra></extra>" },
      ...(extra.diag ? [{ x: [0, 255], y: [0, 1], mode: "lines", yaxis: "y2", name: "uniform CDF", line: { color: t.fg, width: 1, dash: "dot" }, hoverinfo: "skip" }] : []),
    ], lay(t, {
      xaxis: { title: "intensity k", gridcolor: t.grid, range: [-1, 256] },
      yaxis: { title: "p(k)", gridcolor: t.grid, rangemode: "tozero" },
      yaxis2: { title: "c(k)", overlaying: "y", side: "right", range: [0, 1.02], showgrid: false },
    }), cfg);
  }

  /* =========================================================
     4. HISTOGRAMS
  ========================================================= */
  (function () {
    if (!$("hPlot")) return;
    let sc = "normal", shuf = false;
    function draw() {
      let a = VARIANTS[sc];
      if (shuf) { a = a.slice(); const r = rng(7); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const tmp = a[i]; a[i] = a[j]; a[j] = tmp; } }
      putGray($("hImg"), a);
      const H = hist(a);
      histPlot("hPlot", H);
      $("hOut").textContent = `Mean μ = ${fmt1(H.mu)}, standard deviation σ = ${fmt1(H.sd)}, darkest ${H.lo}, brightest ${H.hi}; ${H.used} of 256 levels are used; half the pixels are at or below ${pct(H, 0.5)}.` + (shuf ? " The pixels are shuffled, yet every number here is unchanged." : "");
    }
    pillGroup("hs", (v) => { sc = v; draw(); });
    pillGroup("hp", (v) => { shuf = v === "shuffle"; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. POINT OPERATIONS
  ========================================================= */
  (function () {
    if (!$("poCurve")) return;
    let op = "contrast", sc = "hazy";
    const slider = $("poP");
    const OPS = {
      bright: { def: 700, par: (p) => Math.round((p / 1000) * 256 - 128), T: (k, b) => k + b, show: (b) => `β = ${b > 0 ? "+" : ""}${b}` },
      contrast: { def: 800, par: (p) => 10 ** mix(-0.7, 0.6, p / 1000), T: (k, a) => a * (k - 128) + 128, show: (a) => `α = ${a.toFixed(2)}` },
      neg: { par: () => 0, T: (k) => 255 - k },
      gamma: { def: 250, par: (p) => 10 ** mix(-0.7, 0.7, p / 1000), T: (k, g) => 255 * (k / 255) ** g, show: (g) => `γ = ${g.toFixed(2)}` },
      log: { par: () => 0, T: (k) => (255 / Math.log(256)) * Math.log(1 + k) },
      thresh: { def: 520, par: (p) => Math.round((p / 1000) * 255), T: (k, t) => (k >= t ? 255 : 0), show: (t) => `t = ${t}` },
    };
    function setOp(v) {
      op = v; const o = OPS[op];
      slider.disabled = !o.show; $("poLbl").style.opacity = o.show ? 1 : 0.4;
      if (o.def !== undefined) slider.value = o.def;
      draw();
    }
    function draw() {
      const t = PT(), o = OPS[op], p = o.par(+slider.value);
      $("poVal").textContent = o.show ? o.show(p) : "(no parameter)";
      const T = K.map((k) => clamp(Math.round(o.T(k, p)), 0, 255));
      const f = VARIANTS[sc], g = applyLUT(f, T), Hf = hist(f), Hg = hist(g);
      putGray($("poIn"), f); putGray($("poOutImg"), g);
      Plotly.react("poCurve", [
        { x: K, y: Hf.p, type: "bar", yaxis: "y2", name: "input histogram", marker: { color: t.fg }, opacity: 0.25, hoverinfo: "skip" },
        { x: K, y: K, mode: "lines", name: "identity", line: { color: t.fg, width: 1, dash: "dot" }, hoverinfo: "skip" },
        { x: K, y: T, mode: "lines", name: "transfer curve T", line: { color: C.blue, width: 3, shape: "hv" }, hovertemplate: "T(%{x}) = %{y}<extra></extra>" },
      ], lay(t, { margin: { l: 52, r: 12, t: 10, b: 46 }, xaxis: { title: "input r", gridcolor: t.grid, range: [0, 255] }, yaxis: { title: "output T(r)", gridcolor: t.grid, range: [0, 256] }, yaxis2: { overlaying: "y", side: "right", showticklabels: false, showgrid: false, rangemode: "tozero" } }), cfg);
      Plotly.react("poHist", [
        { x: K, y: Hf.p, type: "bar", name: "before", marker: { color: t.fg }, opacity: 0.35 },
        { x: K, y: Hg.p, type: "bar", name: "after", marker: { color: C.blue }, opacity: 0.8 },
      ], lay(t, { barmode: "overlay", margin: { l: 52, r: 12, t: 10, b: 46 }, xaxis: { title: "intensity", gridcolor: t.grid, range: [-1, 256] }, yaxis: { title: "p(k), log scale", gridcolor: t.grid, type: "log" } }), cfg);
      const c0 = g.reduce((s, v) => s + (v === 0), 0) / NP, c255 = g.reduce((s, v) => s + (v === 255), 0) / NP;
      $("poOut").textContent = `Distinct levels: ${Hf.used} before, ${Hg.used} after. Mean ${fmt1(Hf.mu)} → ${fmt1(Hg.mu)}, σ ${fmt1(Hf.sd)} → ${fmt1(Hg.sd)}. Clipped: ${(100 * c0).toFixed(1)}% of pixels at 0, ${(100 * c255).toFixed(1)}% at 255.` + (Hg.used < Hf.used ? " Levels were merged, never split: the count can only go down." : "");
    }
    slider.addEventListener("input", draw);
    pillGroup("po", setOp);
    pillGroup("ps", (v) => { sc = v; draw(); });
    window.onRetheme.push(draw);
    setOp("contrast");
  })();

  /* =========================================================
     6. STRETCHING AND EQUALIZATION
  ========================================================= */
  (function () {
    if (!$("ePlot")) return;
    let sc = "hazy", m = "eq";
    function draw() {
      const f = VARIANTS[sc], Hf = hist(f);
      const g = m === "none" ? f : applyLUT(f, m === "stretch" ? stretchLUT(Hf) : eqLUT(Hf)), Hg = hist(g);
      putGray($("eImg"), g);
      histPlot("ePlot", Hg, { diag: true });
      const dev = (H) => Math.max(...K.map((k) => Math.abs(H.c[k] - k / 255)));
      $("eOut").textContent = `σ = ${fmt1(Hg.sd)} (original ${fmt1(Hf.sd)}); levels used ${Hg.used} of 256, range ${Hg.lo}–${Hg.hi}. Largest gap between the CDF and the straight diagonal: ${dev(Hg).toFixed(2)} (original ${dev(Hf).toFixed(2)}).` + (m === "eq" ? " The histogram is not flat, because a level cannot be split, but its CDF is close to the diagonal." : m === "stretch" ? " A stretch keeps the histogram's shape and only widens it." : "");
    }
    pillGroup("es", (v) => { sc = v; draw(); });
    pillGroup("em", (v) => { m = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     7. CLAHE
  ========================================================= */
  function clahe(a, tiles, clip) {
    const ts = S / tiles, maps = [];
    for (let ty = 0; ty < tiles; ty++)
      for (let tx = 0; tx < tiles; tx++) {
        const h = new Float64Array(256), n = ts * ts;
        for (let y = ty * ts; y < (ty + 1) * ts; y++) for (let x = tx * ts; x < (tx + 1) * ts; x++) h[a[y * S + x]]++;
        if (isFinite(clip)) {
          // clip every bin at the limit and spread the excess evenly over all bins
          const lim = (clip * n) / 256;
          let ex = 0;
          for (let k = 0; k < 256; k++) if (h[k] > lim) { ex += h[k] - lim; h[k] = lim; }
          for (let k = 0; k < 256; k++) h[k] += ex / 256;
        }
        const map = new Float32Array(256); let s = 0;
        for (let k = 0; k < 256; k++) { s += h[k]; map[k] = (255 * s) / n; }
        maps.push(map);
      }
    // bilinear interpolation between the four nearest tile centers
    const o = new Uint8Array(NP);
    for (let y = 0; y < S; y++) {
      const fy = (y + 0.5) / ts - 0.5, y0 = clamp(Math.floor(fy), 0, tiles - 1), y1 = Math.min(y0 + 1, tiles - 1), wy = clamp(fy - y0, 0, 1);
      for (let x = 0; x < S; x++) {
        const fx = (x + 0.5) / ts - 0.5, x0 = clamp(Math.floor(fx), 0, tiles - 1), x1 = Math.min(x0 + 1, tiles - 1), wx = clamp(fx - x0, 0, 1);
        const v = a[y * S + x];
        const top = mix(maps[y0 * tiles + x0][v], maps[y0 * tiles + x1][v], wx), bot = mix(maps[y1 * tiles + x0][v], maps[y1 * tiles + x1][v], wx);
        o[y * S + x] = clamp(Math.round(mix(top, bot, wy)), 0, 255);
      }
    }
    return o;
  }
  (function () {
    if (!$("clLocal")) return;
    let sc = "shadow", tiles = 8, grid = false;
    const CLIPS = [1, 1.5, 2, 3, 4, 6, 8, 12, 20, Infinity];
    // local contrast: the average standard deviation inside 8 × 8 blocks, over the left or the right third
    function localSD(a, x0, x1) {
      let tot = 0, n = 0;
      for (let by = 0; by < S; by += 8)
        for (let bx = x0; bx + 8 <= x1; bx += 8) {
          let s1 = 0, s2 = 0;
          for (let y = by; y < by + 8; y++) for (let x = bx; x < bx + 8; x++) { const v = a[y * S + x]; s1 += v; s2 += v * v; }
          tot += Math.sqrt(Math.max(0, s2 / 64 - (s1 / 64) ** 2)); n++;
        }
      return tot / n;
    }
    const meanOf = (a, x0, x1) => { let s1 = 0, n = 0; for (let y = 0; y < S; y++) for (let x = x0; x < x1; x++) { s1 += a[y * S + x]; n++; } return s1 / n; };
    function draw() {
      const clip = CLIPS[+$("clP").value];
      $("clVal").textContent = isFinite(clip) ? `${clip} × the average bin` : "none (plain AHE)";
      $("clCap").textContent = isFinite(clip) ? `CLAHE, ${tiles} × ${tiles} tiles, clip ${clip}` : `plain AHE, ${tiles} × ${tiles} tiles`;
      const f = VARIANTS[sc], G = applyLUT(f, eqLUT(hist(f))), A = clahe(f, tiles, clip);
      putGray($("clGlobal"), G); putGray($("clLocal"), A);
      if (grid) {
        const ctx = $("clLocal").getContext("2d"), ts = S / tiles;
        ctx.strokeStyle = "rgba(250, 204, 21, 0.8)"; ctx.lineWidth = 1;
        for (let k = 1; k < tiles; k++) { ctx.beginPath(); ctx.moveTo(k * ts, 0); ctx.lineTo(k * ts, S); ctx.moveTo(0, k * ts); ctx.lineTo(S, k * ts); ctx.stroke(); }
        ctx.fillStyle = "#facc15";
        for (let i = 0; i < tiles; i++) for (let j = 0; j < tiles; j++) ctx.fillRect((j + 0.5) * ts - 1.5, (i + 0.5) * ts - 1.5, 3, 3);
      }
      const nm = isFinite(clip) ? "CLAHE" : "AHE", L3 = [0, 85], R3 = [171, 256];
      const row = (a) => `${fmt1(localSD(a, ...L3))} left, ${fmt1(localSD(a, ...R3))} right (brightness ${Math.round(meanOf(a, ...L3))} vs ${Math.round(meanOf(a, ...R3))})`;
      $("clOut").textContent = `Local contrast, the average σ inside 8 × 8 blocks of the left and right thirds. Original: ${row(f)}. Global: ${row(G)}. ${nm}: ${row(A)}. The bright side is ${(meanOf(G, ...L3) / meanOf(G, ...R3)).toFixed(1)}× brighter than the dark side after global equalization and ${(meanOf(A, ...L3) / meanOf(A, ...R3)).toFixed(1)}× after ${nm}: the higher the clip limit, the more ${nm} evens out the shadow, and the more noise it amplifies too.`;
    }
    $("clP").addEventListener("input", draw);
    pillGroup("cs", (v) => { sc = v; draw(); });
    pillGroup("ct", (v) => { tiles = +v; draw(); });
    pillGroup("cg", (v) => { grid = v === "1"; draw(); });
    draw();
  })();
})();
