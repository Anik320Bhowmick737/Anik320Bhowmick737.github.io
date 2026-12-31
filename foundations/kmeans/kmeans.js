/* =========================================================
   K-MEANS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 50, r: 12, t: 10, b: 42 }, legend: { orientation: "h", y: -0.18 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171" };
  const PAL = ["#38bdf8", "#f59e0b", "#4ade80", "#a78bfa", "#f87171", "#f472b6", "#2dd4bf", "#facc15"];
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    const u = Math.max(r(), 1e-12), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function onVisible(el, fn) {
    if (typeof IntersectionObserver === "undefined" || !el) return fn();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.3 });
    io.observe(el);
  }
  function player(btn, ms, tick, onStart) {
    if (!btn) return { stop() {}, start() {} };
    const label = btn.textContent;
    let id = null;
    // Pause keeps the place; finishing, or a setting changing (which calls
    // stop() from outside), means the next Play starts from the beginning
    let fresh = true;
    const halt = () => { if (id) clearTimeout(id); id = null; btn.textContent = label; btn.classList.remove("active"); };
    const stop = () => { halt(); fresh = true; };
    btn.addEventListener("click", () => {
      if (id) return halt(); // pause
      if (fresh && onStart) onStart();
      fresh = false;
      btn.textContent = "❚❚ Pause";
      btn.classList.add("active");
      // next frame only after this one has drawn, so frames never pile up
      // and a busy phone still has time to respond to the Pause tap
      const loop = () => { id = setTimeout(() => { if (!id) return; if (tick() === false) return stop(); requestAnimationFrame(() => { if (id) loop(); }); }, ms); };
      id = -1;
      loop();
    });
    // touching any other control in this figure while it plays stops the
    // animation (so it never fights a slider you are dragging); the next
    // Play then starts over, since a setting changed
    const box = btn.closest(".viz-box");
    if (box) {
      const interrupt = (e) => {
        if (!id || btn.contains(e.target)) return;
        if (e.target.closest && e.target.closest("input, select, button")) stop();
      };
      box.addEventListener("pointerdown", interrupt, true);
      box.addEventListener("input", interrupt, true);
    }
    return { stop, start() { if (!id) btn.click(); } };
  }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const fmt = (x, d = 2) => (+x).toFixed(d);

  /* ---------- core K-means routines on arrays of [x, y] ---------- */
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  function assign(X, M) {
    return X.map((x) => {
      let b = 0, bd = Infinity;
      M.forEach((m, j) => { const d = d2(x, m); if (d < bd) { bd = d; b = j; } });
      return b;
    });
  }
  function means(X, lab, M) {
    return M.map((m, j) => {
      let sx = 0, sy = 0, c = 0;
      X.forEach((x, i) => { if (lab[i] === j) { sx += x[0]; sy += x[1]; c++; } });
      return c ? [sx / c, sy / c] : m.slice();
    });
  }
  const W = (X, lab, M) => X.reduce((s, x, i) => s + d2(x, M[lab[i]]), 0);
  function randomInit(X, K, r) {
    const idx = new Set();
    while (idx.size < K) idx.add(Math.floor(r() * X.length));
    return [...idx].map((i) => X[i].slice());
  }
  function ppInit(X, K, r) {
    const M = [X[Math.floor(r() * X.length)].slice()];
    const D = X.map((x) => d2(x, M[0]));
    while (M.length < K) {
      const tot = D.reduce((a, b) => a + b, 0);
      let u = r() * tot, i = 0;
      while (i < X.length - 1 && (u -= D[i]) > 0) i++;
      M.push(X[i].slice());
      X.forEach((x, k) => { D[k] = Math.min(D[k], d2(x, M[M.length - 1])); });
    }
    return M;
  }
  function lloyd(X, M, maxIt = 100) {
    let lab = assign(X, M), it = 0;
    for (; it < maxIt; it++) {
      M = means(X, lab, M);
      const nl = assign(X, M);
      const same = nl.every((v, i) => v === lab[i]);
      lab = nl;
      if (same) break;
    }
    return { M, lab, W: W(X, lab, M), it: it + 1 };
  }
  function blobs(spec, seed) {
    // spec: [[cx, cy, sd, n], ...]
    const r = rng(seed), X = [], y = [];
    spec.forEach((s, k) => { for (let i = 0; i < s[3]; i++) { X.push([s[0] + s[2] * gauss(r), s[1] + (s[4] || s[2]) * gauss(r)]); y.push(k); } });
    return { X, y };
  }
  // discrete Voronoi background: nearest-centroid index on a grid
  function regions(M, xr, yr, n = 90) {
    const xs = linspace(xr[0], xr[1], n), ys = linspace(yr[0], yr[1], n);
    const z = ys.map((y) => xs.map((x) => assign([[x, y]], M)[0]));
    const K = M.length, cs = [];
    for (let k = 0; k < K; k++) {
      cs.push([k / K, PAL[k % PAL.length]], [(k + 1) / K, PAL[k % PAL.length]]);
    }
    return { type: "heatmap", x: xs, y: ys, z, zmin: -0.5, zmax: K - 0.5, colorscale: cs, showscale: false, opacity: 0.16, hoverinfo: "skip", zsmooth: false };
  }
  const scatterBy = (X, lab, extra = {}) =>
    Object.assign({
      type: "scatter", mode: "markers", x: X.map((p) => p[0]), y: X.map((p) => p[1]),
      marker: { size: 6, color: lab.map((l) => PAL[l % PAL.length]), opacity: 0.85 }, hoverinfo: "skip", showlegend: false,
    }, extra);
  const centTrace = (M, t, name = "centroids") => ({
    type: "scatter", mode: "markers", x: M.map((m) => m[0]), y: M.map((m) => m[1]), name,
    marker: { size: 16, symbol: "x-thin", line: { width: 4, color: t.fg } }, hoverinfo: "skip",
  });

  /* =========================================================
     1. THE GOAL: the mean minimizes the sum of squares (1-D)
  ========================================================= */
  (function () {
    const host = $("gmPlot");
    if (!host) return;
    const P = [1.2, 1.9, 2.4, 3.1, 3.3, 4.6, 5.0, 6.5];
    const mean = P.reduce((a, b) => a + b, 0) / P.length;
    const SS = (m) => P.reduce((s, x) => s + (x - m) ** 2, 0);
    function draw() {
      const t = PT(), m = +$("gmM").value;
      $("gmMVal").textContent = fmt(m);
      const ms = linspace(0, 8, 161);
      const tr = [
        { type: "scatter", mode: "lines", x: ms, y: ms.map(SS), name: "sum of squares S(m)", line: { color: C.purple, width: 3 }, xaxis: "x", yaxis: "y2" },
        { type: "scatter", mode: "markers", x: [m], y: [SS(m)], name: "current m", marker: { size: 12, color: t.amber }, xaxis: "x", yaxis: "y2", showlegend: false },
        { type: "scatter", mode: "markers", x: [mean], y: [SS(mean)], name: "minimum (the mean)", marker: { size: 10, color: C.green, symbol: "diamond" }, xaxis: "x", yaxis: "y2" },
        { type: "scatter", mode: "markers", x: P, y: P.map(() => 0), name: "points", marker: { size: 11, color: C.blue }, hoverinfo: "x" },
        { type: "scatter", mode: "markers", x: [m], y: [0], name: "candidate center m", marker: { size: 18, symbol: "x-thin", line: { width: 4, color: t.amber } } },
      ];
      // squared distances drawn as squares stacked above each point
      const shapes = P.map((x, i) => {
        const s = Math.abs(x - m);
        return { type: "rect", xref: "x", yref: "y", x0: Math.min(x, m), x1: Math.max(x, m), y0: 0.15 + i * 0.02, y1: 0.15 + i * 0.02 + s * 0.12,
          line: { color: C.blue, width: 1 }, fillcolor: "rgba(56,189,248,0.10)" };
      });
      Plotly.react(host, tr, lay(t, {
        height: 440, shapes,
        grid: { rows: 2, columns: 1, roworder: "top to bottom" },
        xaxis: { range: [0, 8], gridcolor: t.grid, title: "position (e.g. minutes after the hour)", anchor: "y" },
        yaxis: { domain: [0, 0.38], range: [-0.15, 1.3], showticklabels: false, gridcolor: t.grid, zeroline: false, title: "points" },
        yaxis2: { domain: [0.48, 1], gridcolor: t.grid, title: "S(m)", rangemode: "tozero" },
        legend: { orientation: "h", y: -0.2 },
      }), cfg);
      $("gmOut").textContent = `S(${fmt(m)}) = ${fmt(SS(m))}. The mean ${fmt(mean)} gives the smallest possible value, ${fmt(SS(mean))}; the extra cost is exactly ${P.length} × (${fmt(m)} − ${fmt(mean)})² = ${fmt(P.length * (m - mean) ** 2)}.`;
    }
    $("gmM").addEventListener("input", draw);
    draw();
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     2. LLOYD'S ALGORITHM: assign / update, Voronoi regions, W trace
  ========================================================= */
  (function () {
    const host = $("llPlot");
    if (!host) return;
    const D = blobs([[-2, 2, 0.6, 60], [2, 2.4, 0.7, 60], [0, -2, 0.8, 60], [3.2, -1.2, 0.5, 40], [-3, -1.5, 0.6, 40]], 11).X;
    const xr = [-5.5, 5.5], yr = [-4.5, 4.5];
    let K = 5, seed = 3, M, lab, phase, hist, prevM;
    function reset() {
      const r = rng(seed);
      // a deliberately clumped start: all centers from one corner, to make the motion visible
      M = randomInit(D.filter((p) => p[1] > 0.5), K, r);
      lab = null; phase = "assign"; hist = []; prevM = null;
    }
    function step() {
      if (phase === "assign") {
        const nl = assign(D, M);
        const changed = lab ? nl.filter((v, i) => v !== lab[i]).length : D.length;
        lab = nl; hist.push(W(D, lab, M)); phase = "update";
        $("llOut").textContent = lab && changed === 0 && hist.length > 1
          ? `Converged: no point changed cluster. W = ${fmt(hist[hist.length - 1], 1)} after ${hist.length} assign steps.`
          : `Assign step: each point joins its nearest centroid (${changed} point${changed === 1 ? "" : "s"} changed cluster). W = ${fmt(hist[hist.length - 1], 1)}.`;
        draw();
        return !(changed === 0 && hist.length > 1);
      }
      prevM = M.map((m) => m.slice());
      M = means(D, lab, M);
      hist.push(W(D, lab, M)); phase = "assign";
      $("llOut").textContent = `Update step: each centroid moves to the mean of its points. W = ${fmt(hist[hist.length - 1], 1)}.`;
      draw();
      return true;
    }
    function draw() {
      const t = PT();
      const tr = [regions(M, xr, yr), scatterBy(D, lab || D.map(() => 0), lab ? {} : { marker: { size: 6, color: t.fg, opacity: 0.45 } }), centTrace(M, t)];
      const ann = prevM ? prevM.map((p, j) => ({ x: M[j][0], y: M[j][1], ax: p[0], ay: p[1], xref: "x", yref: "y", axref: "x", ayref: "y", showarrow: true, arrowhead: 2, arrowwidth: 2, arrowcolor: t.amber, text: "" })) : [];
      Plotly.react(host, tr, lay(t, {
        height: 440, annotations: ann, showlegend: false,
        xaxis: { range: xr, gridcolor: t.grid, zeroline: false, title: "x₁" },
        yaxis: { range: yr, gridcolor: t.grid, zeroline: false, title: "x₂", scaleanchor: "x" },
      }), cfg);
      const steps = hist.map((_, i) => i + 1);
      Plotly.react($("llW"), [{
        type: "scatter", mode: "lines+markers", x: steps, y: hist, line: { color: C.purple, width: 3 },
        marker: { size: 8, color: hist.map((_, i) => (i % 2 ? C.green : t.amber)) }, hoverinfo: "y",
      }], lay(t, {
        height: 440, showlegend: false,
        xaxis: { title: "step (orange = assign, green = update)", gridcolor: t.grid, dtick: 2, rangemode: "tozero" },
        yaxis: { title: "W (within-cluster sum of squares)", gridcolor: t.grid, rangemode: "tozero" },
      }), cfg);
    }
    const play = player($("llPlay"), 750, () => step());
    $("llStep").addEventListener("click", () => { play.stop(); step(); });
    $("llNew").addEventListener("click", () => { play.stop(); seed++; reset(); draw(); $("llOut").textContent = "New starting centroids. Press Run or Step."; });
    pillGroup("llk", (v) => { play.stop(); K = +v; reset(); draw(); $("llOut").textContent = `K = ${K}. Press Run or Step.`; });
    reset(); draw();
    $("llOut").textContent = "Starting centroids (×) placed at random. Press Run or Step.";
    onVisible(host, () => { if (!reduceMotion) play.start(); });
    window.onRetheme.push(draw);
    window.__ll = () => { reset(); let n = 0; while (step() && n < 200) n++; return { steps: hist.length, W: hist[hist.length - 1], mono: hist.every((w, i) => i === 0 || w <= hist[i - 1] + 1e-9) }; };
  })();

  /* =========================================================
     3. INITIALIZATION: k-means++ seeding, random vs ++ restarts
  ========================================================= */
  const SPREAD = (function () {
    // 12 well-separated blobs on a jittered grid
    const r = rng(77), spec = [];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) spec.push([a * 3 + 0.6 * (r() - 0.5), b * 3 + 0.6 * (r() - 0.5), 0.45, 25]);
    return blobs(spec, 78).X;
  })();
  (function () {
    const host = $("inSeed");
    if (!host) return;
    const K = 12;
    let M, r, seed = 5;
    function reset() { r = rng(seed); M = [SPREAD[Math.floor(r() * SPREAD.length)].slice()]; }
    function draw() {
      const t = PT();
      const D = SPREAD.map((x) => Math.min(...M.map((m) => d2(x, m))));
      const tot = D.reduce((a, b) => a + b, 0);
      const P = D.map((d) => d / tot);
      const mx = Math.max(...P);
      Plotly.react(host, [
        { type: "scatter", mode: "markers", x: SPREAD.map((p) => p[0]), y: SPREAD.map((p) => p[1]),
          marker: { size: P.map((p) => 4 + 18 * Math.sqrt(p / mx)), color: P, colorscale: [[0, t.grid], [1, t.amber]], cmin: 0, cmax: mx, opacity: 0.9,
            colorbar: { title: { text: "chance of<br>being next", side: "right" }, thickness: 12, tickformat: ".1%" } },
          hovertemplate: "P(next) = %{marker.color:.2%}<extra></extra>", showlegend: false },
        centTrace(M, t),
      ], lay(t, {
        height: 430, showlegend: false,
        xaxis: { gridcolor: t.grid, zeroline: false, title: "x₁" },
        yaxis: { gridcolor: t.grid, zeroline: false, title: "x₂", scaleanchor: "x" },
      }), cfg);
      $("inOut").textContent = M.length < K
        ? `${M.length} center${M.length > 1 ? "s" : ""} chosen. Each point's chance of being next is its squared distance to the nearest chosen center, divided by the total. Points far from every center are the big orange dots.`
        : `All ${K} centers chosen: ${coverage()}. Lloyd's algorithm now starts from here.`;
    }
    function coverage() {
      const grp = (p) => Math.round(p[0] / 3) * 3 + Math.round(p[1] / 3);
      const n = new Set(M.map(grp)).size;
      return n === K ? "exactly one in each of the 12 groups" : `${n} of the 12 groups got a center this time (the draw is random, so a group is sometimes missed; Lloyd's algorithm and restarts take it from there)`;
    }
    // one D² draw per click, exactly the k-means++ rule
    function next() {
      if (M.length >= K) return false;
      const D = SPREAD.map((x) => Math.min(...M.map((m) => d2(x, m))));
      const tot = D.reduce((a, b) => a + b, 0);
      let u = r() * tot, i = 0;
      while (i < SPREAD.length - 1 && (u -= D[i]) > 0) i++;
      M.push(SPREAD[i].slice());
      draw();
      return M.length < K;
    }
    const play = player($("inPlay"), 700, next);
    $("inStep").addEventListener("click", () => { play.stop(); next(); });
    $("inReset").addEventListener("click", () => { play.stop(); seed++; reset(); draw(); });
    reset(); draw();
    window.onRetheme.push(draw);
  })();
  (function () {
    const host = $("inHist");
    if (!host) return;
    let res = null;
    function compute() {
      const K = 12, R = 100, rnd = [], pp = [];
      for (let s = 0; s < R; s++) {
        rnd.push(lloyd(SPREAD, randomInit(SPREAD, K, rng(1000 + s))).W);
        pp.push(lloyd(SPREAD, ppInit(SPREAD, K, rng(5000 + s))).W);
      }
      const best = Math.min(...rnd, ...pp);
      res = { rnd: rnd.map((w) => w / best), pp: pp.map((w) => w / best), best };
      window.__in = res;
    }
    function draw() {
      if (!res) return;
      const t = PT();
      const bins = { start: 0.975, end: Math.max(...res.rnd, ...res.pp) + 0.05, size: 0.05 };
      Plotly.react(host, [
        { type: "histogram", x: res.rnd, name: "random start", marker: { color: t.amber }, opacity: 0.75, xbins: bins },
        { type: "histogram", x: res.pp, name: "k-means++ start", marker: { color: C.green }, opacity: 0.75, xbins: bins },
      ], lay(t, {
        height: 380, barmode: "overlay",
        xaxis: { title: "final W ÷ best W found (1 = best)", gridcolor: t.grid },
        yaxis: { title: "runs (of 100)", gridcolor: t.grid },
      }), cfg);
      const hit = (a) => a.filter((v) => v < 1.0005).length;
      const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      $("inOut2").textContent = `Random starts reached the best solution in ${hit(res.rnd)} of 100 runs (average ${fmt(avg(res.rnd), 2)}× the best W); k-means++ starts in ${hit(res.pp)} of 100 (average ${fmt(avg(res.pp), 2)}×).`;
    }
    onVisible(host, () => setTimeout(() => { compute(); draw(); }, 30));
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     4. CHOOSING K: elbow, Gap statistic, silhouette
  ========================================================= */
  (function () {
    const host = $("ckPlot");
    if (!host) return;
    const SETS = {
      2: [[-2, 0, 0.7, 100], [2, 0.5, 0.7, 100]],
      4: [[-2, 2, 0.6, 50], [2, 2, 0.6, 50], [-2, -2, 0.6, 50], [2, -2, 0.6, 50]],
      6: [[-3, 2, 0.5, 35], [0, 2.5, 0.5, 35], [3, 2, 0.5, 35], [-3, -2, 0.5, 35], [0, -2.5, 0.5, 35], [3, -2, 0.5, 35]],
    };
    const KS = [1, 2, 3, 4, 5, 6, 7, 8], B = 10;
    let truth = "4", cache = {};
    const bestW = (X, K, seed) => {
      let b = null;
      for (let s = 0; s < 6; s++) { const f = lloyd(X, ppInit(X, K, rng(seed + s))); if (!b || f.W < b.W) b = f; }
      return b;
    };
    function silhouette(X, lab, K) {
      if (K < 2) return null;
      let tot = 0;
      X.forEach((x, i) => {
        const sum = new Array(K).fill(0), cnt = new Array(K).fill(0);
        X.forEach((y, j) => { if (i !== j) { sum[lab[j]] += Math.sqrt(d2(x, y)); cnt[lab[j]]++; } });
        const own = lab[i];
        if (!cnt[own]) return;
        const a = sum[own] / cnt[own];
        let b = Infinity;
        for (let k = 0; k < K; k++) if (k !== own && cnt[k]) b = Math.min(b, sum[k] / cnt[k]);
        tot += (b - a) / Math.max(a, b);
      });
      return tot / X.length;
    }
    function compute(key) {
      if (cache[key]) return cache[key];
      const X = blobs(SETS[key], 300 + +key).X;
      const xs = X.map((p) => p[0]), ys = X.map((p) => p[1]);
      const lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)];
      const logW = [], refMean = [], sK = [], sil = [];
      KS.forEach((K) => {
        const f = bestW(X, K, 10 * K);
        logW.push(Math.log(f.W));
        sil.push(silhouette(X, f.lab, K));
        const ref = [];
        for (let b = 0; b < B; b++) {
          const r = rng(7000 + 31 * b + K);
          const U = X.map(() => [lo[0] + (hi[0] - lo[0]) * r(), lo[1] + (hi[1] - lo[1]) * r()]);
          ref.push(Math.log(bestW(U, K, 900 + b).W));
        }
        const m = ref.reduce((a, b) => a + b, 0) / B;
        const sd = Math.sqrt(ref.reduce((a, b) => a + (b - m) ** 2, 0) / B);
        refMean.push(m);
        sK.push(sd * Math.sqrt(1 + 1 / B));
      });
      const gap = KS.map((_, i) => refMean[i] - logW[i]);
      let kGap = KS[KS.length - 1];
      for (let i = 0; i < KS.length - 1; i++) if (gap[i] >= gap[i + 1] - sK[i + 1]) { kGap = KS[i]; break; }
      let kPeak = 1;
      gap.forEach((g, i) => { if (g > gap[kPeak - 1]) kPeak = KS[i]; });
      let kSil = 2;
      sil.forEach((s, i) => { if (s !== null && s > sil[kSil - 1]) kSil = KS[i]; });
      return (cache[key] = { X, logW, refMean, sK, gap, sil, kGap, kSil, kPeak });
    }
    function draw() {
      const t = PT(), R = compute(truth);
      Plotly.react(host, [
        { type: "scatter", mode: "lines+markers", x: KS, y: R.logW, name: "log W, our data", line: { color: C.blue, width: 3 } },
        { type: "scatter", mode: "lines+markers", x: KS, y: R.refMean, name: "log W, no-cluster reference", line: { color: t.fg, width: 2, dash: "dot" } },
      ], lay(t, {
        height: 380,
        xaxis: { title: "number of clusters K", gridcolor: t.grid, dtick: 1 },
        yaxis: { title: "log W", gridcolor: t.grid },
      }), cfg);
      Plotly.react($("ckGap"), [
        { type: "scatter", mode: "lines+markers", x: KS, y: R.gap, name: "Gap(K)", line: { color: C.purple, width: 3 },
          error_y: { type: "data", array: R.sK, color: C.purple, thickness: 1.2, width: 4 } },
        { type: "scatter", mode: "lines+markers", x: KS.slice(1), y: R.sil.slice(1), name: "average silhouette", yaxis: "y2", line: { color: C.green, width: 3, dash: "dash" } },
      ], lay(t, {
        height: 380,
        xaxis: { title: "number of clusters K", gridcolor: t.grid, dtick: 1 },
        yaxis: { title: "Gap(K)", gridcolor: t.grid },
        yaxis2: { title: "silhouette", overlaying: "y", side: "right", range: [0, 1], showgrid: false },
        margin: { l: 50, r: 50, t: 10, b: 42 },
      }), cfg);
      $("ckOut").textContent = `True number of groups: ${truth}. Gap statistic picks K = ${R.kGap}; the highest average silhouette is at K = ${R.kSil}. On the left, look for the kink in the blue curve: it bends at K = ${truth}, after which extra clusters only split real groups.` +
        (R.kGap !== +truth
          ? ` Here the Gap rule stopped too early: going from 1 to 2 clusters helps these six evenly spread groups no more than it helps random points, so the very first comparison already says "stop". The Gap curve itself peaks clearly at K = ${R.kPeak}: always look at the whole curve, not just the rule's answer.`
          : "");
    }
    pillGroup("ckt", (v) => { truth = v; setTimeout(draw, 10); });
    onVisible(host, () => setTimeout(draw, 30));
    window.onRetheme.push(() => { if (cache[truth]) draw(); });
    window.__ck = (k) => { const R = compute(k); return { kGap: R.kGap, kSil: R.kSil, gap: R.gap.map((g) => +g.toFixed(3)), sil: R.sil.map((s) => (s === null ? null : +s.toFixed(3))) }; };
  })();

  /* =========================================================
     5. AT SCALE: Lloyd vs mini-batch (Sculley) vs e-means
  ========================================================= */
  (function () {
    const host = $("rcPlot");
    if (!host) return;
    const n = 6000, K = 40, G = 40, E = 10;
    // flat typed arrays for speed
    const X = new Float64Array(2 * n);
    (function () {
      const r = rng(5), cen = [];
      for (let g = 0; g < G; g++) cen.push([r() * 10, r() * 10, 0.3 + r()]);
      for (let i = 0; i < n; i++) {
        const c = cen[Math.floor(r() * G)];
        X[2 * i] = c[0] + 0.35 * c[2] * gauss(r);
        X[2 * i + 1] = c[1] + 0.35 * c[2] * gauss(r);
      }
    })();
    function nearest(cx, i) {
      let b = 0, bd = Infinity;
      for (let j = 0; j < K; j++) {
        const dx = X[2 * i] - cx[2 * j], dy = X[2 * i + 1] - cx[2 * j + 1], d = dx * dx + dy * dy;
        if (d < bd) { bd = d; b = j; }
      }
      return [b, bd];
    }
    function mse(cx) { let s = 0; for (let i = 0; i < n; i++) s += nearest(cx, i)[1]; return s / n; }
    function init(seed) {
      const q = rng(seed), c = new Float64Array(2 * K);
      for (let j = 0; j < K; j++) { const i = Math.floor(q() * n); c[2 * j] = X[2 * i]; c[2 * j + 1] = X[2 * i + 1]; }
      return c;
    }
    function perm(q) {
      const p = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(q() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
      return p;
    }
    function runLloyd(seed) {
      const c = init(seed), out = [mse(c)];
      for (let e = 0; e < E; e++) {
        const s = new Float64Array(2 * K), m = new Float64Array(K);
        for (let i = 0; i < n; i++) { const [b] = nearest(c, i); s[2 * b] += X[2 * i]; s[2 * b + 1] += X[2 * i + 1]; m[b]++; }
        for (let j = 0; j < K; j++) if (m[j]) { c[2 * j] = s[2 * j] / m[j]; c[2 * j + 1] = s[2 * j + 1] / m[j]; }
        out.push(mse(c));
      }
      return out;
    }
    function runSculley(seed, Bsz = 64) {
      const c = init(seed), v = new Float64Array(K), q = rng(seed + 1), out = [mse(c)];
      for (let e = 0; e < E; e++) {
        const p = perm(q);
        for (let s = 0; s < n; s += Bsz) {
          const idx = p.slice(s, s + Bsz), a = idx.map((i) => nearest(c, i)[0]); // assign the whole batch first
          idx.forEach((i, k) => {
            const j = a[k]; v[j]++; const eta = 1 / v[j];
            c[2 * j] += eta * (X[2 * i] - c[2 * j]); c[2 * j + 1] += eta * (X[2 * i + 1] - c[2 * j + 1]);
          });
        }
        out.push(mse(c));
      }
      return out;
    }
    function runE(seed, revive, Bsz = 64, a0 = 0.2) {
      const c0 = init(seed), N = new Float64Array(K).fill(1e-10), S = new Float64Array(2 * K);
      for (let j = 0; j < K; j++) { S[2 * j] = N[j] * c0[2 * j]; S[2 * j + 1] = N[j] * c0[2 * j + 1]; }
      const q = rng(seed + 1);
      const cx = () => { const c = new Float64Array(2 * K); for (let j = 0; j < K; j++) { c[2 * j] = S[2 * j] / N[j]; c[2 * j + 1] = S[2 * j + 1] / N[j]; } return c; };
      const out = [mse(c0)], steps = E * Math.ceil(n / Bsz);
      let t = 0;
      for (let e = 0; e < E; e++) {
        const p = perm(q), ls = new Float64Array(2 * K), lm = new Float64Array(K);
        for (let s = 0; s < n; s += Bsz) {
          const idx = p.slice(s, s + Bsz), c = cx(), ns = new Float64Array(K), ss = new Float64Array(2 * K);
          for (const i of idx) {
            const [j] = nearest(c, i);
            ns[j]++; ss[2 * j] += X[2 * i]; ss[2 * j + 1] += X[2 * i + 1];
            lm[j]++; ls[2 * j] += X[2 * i]; ls[2 * j + 1] += X[2 * i + 1];
          }
          const al = a0 * (0.1 + 0.9 * 0.5 * (1 + Math.cos((Math.PI * t) / steps))), g = 1 - al; // cosine decay to 0.1·α0
          for (let j = 0; j < K; j++) { N[j] = g * N[j] + al * ns[j]; S[2 * j] = g * S[2 * j] + al * ss[2 * j]; S[2 * j + 1] = g * S[2 * j + 1] + al * ss[2 * j + 1]; }
          t++;
          if (revive && t % 5 === 0) {
            const mean = N.reduce((a, b) => a + b, 0) / K;
            for (let j = 0; j < K; j++) if (N[j] < 0.1 * mean) {
              let d = 0; for (let k = 1; k < K; k++) if (N[k] > N[d]) d = k;
              const cd = [S[2 * d] / N[d], S[2 * d + 1] / N[d]], eps = 0.05;
              N[d] /= 2; N[j] = N[d];
              S[2 * d] = N[d] * (cd[0] + eps); S[2 * d + 1] = N[d] * cd[1];
              S[2 * j] = N[j] * (cd[0] - eps); S[2 * j + 1] = N[j] * cd[1];
            }
          }
        }
        if (e < E - 1) out.push(mse(cx()));
        else { // finalize: mean of the points assigned in the last epoch
          const c = cx();
          for (let j = 0; j < K; j++) if (lm[j]) { c[2 * j] = ls[2 * j] / lm[j]; c[2 * j + 1] = ls[2 * j + 1] / lm[j]; }
          out.push(mse(c));
        }
      }
      return out;
    }
    const SEEDS = [17, 34, 51];
    const avg = (fn) => { let acc = null; SEEDS.forEach((s) => { const o = fn(s); acc = acc ? acc.map((x, i) => x + o[i] / SEEDS.length) : o.map((x) => x / SEEDS.length); }); return acc; };
    let R = null, showNoRev = "off";
    function compute(done) {
      R = {};
      const jobs = [["lloyd", () => avg(runLloyd)], ["mini", () => avg((s) => runSculley(s))], ["e", () => avg((s) => runE(s, true))], ["eNo", () => avg((s) => runE(s, false))]];
      let k = 0;
      (function go() {
        if (k === jobs.length) { window.__rc = R; return done(); }
        R[jobs[k][0]] = jobs[k][1](); k++;
        $("rcOut").textContent = `Running… ${k} of ${jobs.length}`;
        setTimeout(go, 0);
      })();
    }
    function draw() {
      if (!R) return;
      const t = PT(), ep = Array.from({ length: E + 1 }, (_, i) => i);
      const tr = [
        { type: "scatter", mode: "lines+markers", x: ep, y: R.lloyd, name: "Lloyd (full passes)", line: { color: t.fg, width: 2.5 } },
        { type: "scatter", mode: "lines+markers", x: ep, y: R.mini, name: "mini-batch (step 1/count)", line: { color: t.amber, width: 2.5 } },
        { type: "scatter", mode: "lines+markers", x: ep, y: R.e, name: "e-means (EMA)", line: { color: C.green, width: 3 } },
      ];
      if (showNoRev === "on") tr.push({ type: "scatter", mode: "lines", x: ep, y: R.eNo, name: "e-means, no cluster revival", line: { color: C.green, width: 2, dash: "dot" } });
      const all = [].concat(R.lloyd.slice(1), R.mini.slice(1), R.e.slice(1));
      Plotly.react(host, tr, lay(t, {
        height: 420,
        xaxis: { title: "passes over the data (epochs)", gridcolor: t.grid, dtick: 1 },
        yaxis: { title: "mean squared distance to nearest center", gridcolor: t.grid, range: [Math.min(...all) * 0.96, Math.max(...all) * 1.08] },
      }), cfg);
      const L = R.lloyd, M = R.mini, Em = R.e;
      const pct = (a, b) => Math.round((100 * (a - b)) / a);
      $("rcOut").textContent = `After 1 pass: Lloyd ${fmt(L[1], 3)}, mini-batch ${fmt(M[1], 3)}, e-means ${fmt(Em[1], 3)}. After 10: Lloyd ${fmt(L[E], 3)}, mini-batch ${fmt(M[E], 3)}, e-means ${fmt(Em[E], 3)} (${pct(L[E], Em[E])}% below Lloyd).` +
        (showNoRev === "on" ? ` Without reviving empty clusters e-means ends at ${fmt(R.eNo[E], 3)}.` : "");
    }
    pillGroup("rcrev", (v) => { showNoRev = v; draw(); });
    onVisible(host, () => setTimeout(() => compute(draw), 30));
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     6. LIMITS: shapes K-means gets wrong
  ========================================================= */
  (function () {
    const host = $("lmPlot");
    if (!host) return;
    function make(kind) {
      const r = rng(41);
      if (kind === "elong") return { X: blobs([[0, 1.4, 3, 150, 0.35], [0, -1.4, 3, 150, 0.35]], 42).X, K: 2, note: "Two long, thin groups (top and bottom). K-means prefers round clusters of similar spread, so it cuts them left versus right instead." };
      if (kind === "sizes") return { X: blobs([[-1.5, 0, 1.4, 260], [2.6, 0, 0.3, 25]], 43).X, K: 2, note: "A big, wide group next to a small, tight one. The boundary sits halfway between the centers, so K-means steals the big group's edge for the small cluster." };
      if (kind === "scale") {
        const D = blobs([[0, -1, 1, 120, 0.15], [0, 1, 1, 120, 0.15]], 44).X.map((p) => [p[0] * 6, p[1]]);
        return { X: D, K: 2, note: "Two groups separated in x₂, but x₁ is measured in much larger units. Squared distance is dominated by x₁, so the split follows x₁. Standardizing the features fixes this.", equal: true };
      }
      const X = [];
      for (let i = 0; i < 300; i++) {
        const outer = i % 2, rad = outer ? 3 + 0.25 * gauss(r) : 0.8 + 0.25 * gauss(r), a = 2 * Math.PI * r();
        X.push([rad * Math.cos(a), rad * Math.sin(a)]);
      }
      return { X, K: 2, note: "A ring around a core. No pair of centers can separate them, because every K-means boundary is a straight line (the regions are convex). This needs a different method (DBSCAN, spectral clustering or a kernel)." };
    }
    function draw(kind) {
      const t = PT(), d = make(kind);
      let best = null;
      for (let s = 0; s < 10; s++) { const f = lloyd(d.X, ppInit(d.X, d.K, rng(60 + s))); if (!best || f.W < best.W) best = f; }
      const xs = d.X.map((p) => p[0]), ys = d.X.map((p) => p[1]);
      const pad = 0.8, xr = [Math.min(...xs) - pad, Math.max(...xs) + pad], yr = [Math.min(...ys) - pad, Math.max(...ys) + pad];
      Plotly.react(host, [regions(best.M, xr, yr), scatterBy(d.X, best.lab), centTrace(best.M, t)], lay(t, {
        height: 420, showlegend: false,
        xaxis: { range: xr, gridcolor: t.grid, zeroline: false, title: "x₁" },
        yaxis: Object.assign({ range: yr, gridcolor: t.grid, zeroline: false, title: "x₂" }, d.equal ? {} : { scaleanchor: "x" }),
      }), cfg);
      $("lmOut").textContent = d.note;
    }
    let cur = "elong";
    pillGroup("lm", (v) => { cur = v; draw(cur); });
    draw(cur);
    window.onRetheme.push(() => draw(cur));
  })();

  /* soft K-means: responsibilities of two Gaussians for one point (ESL style) */
  (function () {
    const host = $("skPlot");
    if (!host) return;
    function draw() {
      const t = PT(), s = +$("skS").value, x0 = +$("skX").value;
      $("skSVal").textContent = fmt(s); $("skXVal").textContent = fmt(x0);
      const xs = linspace(-3, 3, 241), g = (x, m) => Math.exp(-((x - m) ** 2) / (2 * s * s));
      const r1 = (x) => g(x, 1) / (g(x, -1) + g(x, 1));
      Plotly.react(host, [
        { type: "scatter", mode: "lines", x: xs, y: xs.map((x) => 1 - r1(x)), name: "responsibility of cluster A (center −1)", line: { color: C.blue, width: 3 } },
        { type: "scatter", mode: "lines", x: xs, y: xs.map(r1), name: "responsibility of cluster B (center +1)", line: { color: t.amber, width: 3 } },
        { type: "scatter", mode: "markers", x: [x0, x0], y: [1 - r1(x0), r1(x0)], marker: { size: 11, color: [C.blue, t.amber], line: { width: 2, color: t.fg } }, showlegend: false, hoverinfo: "y" },
      ], lay(t, {
        height: 340,
        xaxis: { title: "position of the point x", gridcolor: t.grid },
        yaxis: { title: "share of the point", gridcolor: t.grid, range: [-0.03, 1.03] },
        shapes: [{ type: "line", x0, x1: x0, y0: 0, y1: 1, line: { color: t.fg, dash: "dot", width: 1 } }],
      }), cfg);
      $("skOut").textContent = `With σ = ${fmt(s)}, the point at x = ${fmt(x0)} is split ${fmt(100 * (1 - r1(x0)), 0)}% to A and ${fmt(100 * r1(x0), 0)}% to B.` +
        (s <= 0.15 ? " At this small σ the split is all-or-nothing: exactly the K-means assignment." : "");
    }
    ["skS", "skX"].forEach((id) => $(id).addEventListener("input", draw));
    draw();
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     7. VECTOR QUANTIZATION: compress an image's colors to K colors
  ========================================================= */
  (function () {
    const cvA = $("vqOrig"), cvB = $("vqQuant");
    if (!cvA || !cvB || !cvA.getContext) return;
    const w = 320, h = 180;
    cvA.width = cvB.width = w; cvA.height = cvB.height = h;
    // a procedural sunset over a runway: smooth gradients make color loss easy to see
    const px = new Float32Array(w * h * 3);
    (function () {
      const r = rng(9);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = y / h, i = 3 * (y * w + x);
        let c;
        if (v < 0.62) { // sky: deep blue → purple → orange near the horizon
          const s = v / 0.62;
          c = s < 0.55 ? [30 + 120 * (s / 0.55), 40 + 30 * (s / 0.55), 110 + 40 * (s / 0.55)] : [150 + 105 * ((s - 0.55) / 0.45), 70 + 110 * ((s - 0.55) / 0.45), 150 - 110 * ((s - 0.55) / 0.45)];
          const ds = Math.hypot(x - 0.7 * w, y - 0.56 * h); // sun
          if (ds < 18) c = [255, 225, 140]; else if (ds < 45) { const f = 1 - (ds - 18) / 27; c = c.map((q, k) => q + f * ([255, 200, 120][k] - q) * 0.6); }
        } else { // ground with a runway in perspective
          const g = (v - 0.62) / 0.38;
          c = [40 + 20 * g, 45 + 35 * g, 35 + 10 * g];
          const half = 4 + 70 * g, cx = w / 2;
          if (Math.abs(x - cx) < half) {
            c = [70 + 30 * g, 72 + 30 * g, 78 + 30 * g];
            if (Math.abs(x - cx) < 1 + 2 * g && Math.floor(g * 14) % 2 === 0) c = [235, 235, 225]; // center-line
            if (Math.abs(Math.abs(x - cx) - half) < 1.2 && y % 6 < 2) c = [255, 210, 90]; // edge lights
          }
        }
        for (let k = 0; k < 3; k++) px[i + k] = Math.max(0, Math.min(255, c[k] + 4 * (r() - 0.5)));
      }
    })();
    function paint(cv, data) {
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const img = ctx.createImageData(w, h);
      for (let p = 0; p < w * h; p++) { img.data[4 * p] = data[3 * p]; img.data[4 * p + 1] = data[3 * p + 1]; img.data[4 * p + 2] = data[3 * p + 2]; img.data[4 * p + 3] = 255; }
      ctx.putImageData(img, 0, 0);
    }
    paint(cvA, px);
    const cache = {};
    function quantize(K) {
      if (cache[K]) return cache[K];
      // fit on a sample of pixels (3-D K-means in RGB), then map every pixel to its nearest color
      const r = rng(100 + K), S = [];
      for (let s = 0; s < 2500; s++) { const p = Math.floor(r() * w * h); S.push([px[3 * p], px[3 * p + 1], px[3 * p + 2]]); }
      const dd = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
      let M = [S[0].slice()];
      const D = S.map((x) => dd(x, M[0]));
      while (M.length < K) { // k-means++ seeding
        const tot = D.reduce((a, b) => a + b, 0); let u = r() * tot, i = 0;
        while (i < S.length - 1 && (u -= D[i]) > 0) i++;
        M.push(S[i].slice()); S.forEach((x, k) => { D[k] = Math.min(D[k], dd(x, M[M.length - 1])); });
      }
      const near = (x) => { let b = 0, bd = Infinity; for (let j = 0; j < M.length; j++) { const d = dd(x, M[j]); if (d < bd) { bd = d; b = j; } } return b; };
      for (let it = 0; it < 25; it++) {
        const sum = M.map(() => [0, 0, 0]), cnt = M.map(() => 0);
        S.forEach((x) => { const j = near(x); cnt[j]++; for (let k = 0; k < 3; k++) sum[j][k] += x[k]; });
        M = M.map((m, j) => (cnt[j] ? sum[j].map((v) => v / cnt[j]) : m));
      }
      const out = new Float32Array(w * h * 3);
      let err = 0;
      for (let p = 0; p < w * h; p++) {
        const x = [px[3 * p], px[3 * p + 1], px[3 * p + 2]], m = M[near(x)];
        for (let k = 0; k < 3; k++) out[3 * p + k] = m[k];
        err += dd(x, m);
      }
      return (cache[K] = { out, M, rmse: Math.sqrt(err / (w * h * 3)) });
    }
    function draw() {
      const K = +$("vqK").value;
      $("vqKVal").textContent = K;
      const q = quantize(K);
      paint(cvB, q.out);
      const bits = Math.ceil(Math.log2(K));
      $("vqOut").textContent = `${K} colors: each pixel stores only a ${bits}-bit index into a palette of ${K} RGB colors, instead of 24 bits. That is ${fmt((100 * bits) / 24, 0)}% of the original size (plus the tiny palette); typical error ${fmt(q.rmse, 1)} out of 255 per channel.`;
      $("vqPal").innerHTML = q.M.map((m) => `<span style="display:inline-block;width:18px;height:18px;margin:2px;border-radius:3px;background:rgb(${m.map(Math.round).join(",")})"></span>`).join("");
      window.__vq = { K, rmse: q.rmse };
    }
    $("vqK").addEventListener("input", draw);
    onVisible(cvB, () => setTimeout(draw, 20));
  })();
})();
