/* =========================================================
   K-NEAREST NEIGHBORS: interactive figures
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
  const isLight = () => PT().bg === "#ffffff";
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
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.35 });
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
  const COL0 = () => C.blue, COL1 = () => PT().amber;
  const NAME = ["on time", "delayed"];

  /* ---------- shared simulated data: ESL-style Gaussian mixtures ---------- */
  // each class: 10 centres; a point picks a centre at random and adds N(0, I/5) noise
  const MIX = (function () {
    const r = rng(2024), centres = [[], []];
    for (let k = 0; k < 10; k++) {
      centres[0].push([gauss(r) * 0.9 - 0.6, gauss(r) * 0.9 + 0.6]);
      centres[1].push([gauss(r) * 0.9 + 0.6, gauss(r) * 0.9 - 0.6]);
    }
    const sd = Math.sqrt(1 / 5);
    function sample(n, seed) {
      const q = rng(seed), X = [], y = [];
      for (let c = 0; c < 2; c++)
        for (let i = 0; i < n; i++) {
          const m = centres[c][Math.floor(q() * 10)];
          X.push([m[0] + sd * gauss(q), m[1] + sd * gauss(q)]);
          y.push(c);
        }
      return { X, y };
    }
    const dens = (x, c) => centres[c].reduce((s, m) => s + Math.exp(-((x[0] - m[0]) ** 2 + (x[1] - m[1]) ** 2) / (2 / 5)), 0);
    const bayes = (x) => +(dens(x, 1) > dens(x, 0));
    return { sample, bayes, dens };
  })();
  const TRAIN = MIX.sample(100, 7), TEST = MIX.sample(1000, 99);
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  // labels of the training points sorted by distance from x
  function sortedLabels(x, D = TRAIN) {
    return D.X.map((p, i) => [d2(p, x), D.y[i], i]).sort((a, b) => a[0] - b[0]);
  }

  /* =========================================================
     1. THE IDEA: a query point and its k neighbors
  ========================================================= */
  (function () {
    if (!$("idPlot")) return;
    const qx = $("idX"), qy = $("idY"), kS = $("idK");
    function draw() {
      const t = PT(), q = [+qx.value, +qy.value], k = +kS.value;
      $("idXVal").textContent = q[0].toFixed(2);
      $("idYVal").textContent = q[1].toFixed(2);
      $("idKVal").textContent = k;
      const nb = sortedLabels(q).slice(0, k), votes = [0, 0];
      nb.forEach((n) => votes[n[1]]++);
      const pred = votes[1] > votes[0] ? 1 : votes[1] < votes[0] ? 0 : nb[0][1];
      const rad = Math.sqrt(nb[k - 1][0]), th = linspace(0, 2 * Math.PI, 90);
      const lx = [], ly = [];
      nb.forEach((n) => { const p = TRAIN.X[n[2]]; lx.push(q[0], p[0], null); ly.push(q[1], p[1], null); });
      const pts = (c) => ({ x: TRAIN.X.filter((_, i) => TRAIN.y[i] === c).map((p) => p[0]), y: TRAIN.X.filter((_, i) => TRAIN.y[i] === c).map((p) => p[1]), mode: "markers", name: NAME[c], marker: { size: 7, color: c ? COL1() : COL0(), opacity: 0.75 } });
      Plotly.react("idPlot", [
        pts(0), pts(1),
        { x: lx, y: ly, mode: "lines", name: `the ${k} nearest neighbors`, line: { color: t.fg, width: 1 }, hoverinfo: "skip" },
        { x: th.map((a) => q[0] + rad * Math.cos(a)), y: th.map((a) => q[1] + rad * Math.sin(a)), mode: "lines", showlegend: false, line: { color: t.zero, width: 1.5, dash: "dot" }, hoverinfo: "skip" },
        { x: [q[0]], y: [q[1]], mode: "markers", name: `query → predicted "${NAME[pred]}"`, marker: { size: 18, symbol: "star", color: pred ? COL1() : COL0(), line: { color: t.fg, width: 1.5 } } },
      ], lay(t, { xaxis: { title: "airport congestion (standardized)", range: [-3.2, 3.2], gridcolor: t.grid, zeroline: false }, yaxis: { title: "weather severity (standardized)", range: [-3.2, 3.2], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      $("idVotes").innerHTML = `<span style="color:${COL0()}">${votes[0]} on time</span> vs <span style="color:${COL1()}">${votes[1]} delayed</span> → predict <b>${NAME[pred]}</b>, with estimated P(delayed) = ${(votes[1] / k).toFixed(2)}${votes[0] === votes[1] ? " (a tie, broken by the single nearest point)" : ""}`;
    }
    [qx, qy, kS].forEach((s) => s.addEventListener("input", draw));
    let tt = 0;
    const wander = player($("idPlay"), 40, () => {
      tt += 0.012;
      qx.value = (2.3 * Math.sin(tt * 2 * Math.PI)).toFixed(2);
      qy.value = (1.6 * Math.sin(tt * 4 * Math.PI)).toFixed(2);
      draw();
      if (tt >= 1) return false;
    }, () => { tt = 0; });
    window.onRetheme.push(draw);
    draw();
    onVisible($("idPlot"), () => { if (!reduceMotion) wander.start(); });
  })();

  /* =========================================================
     2. CHOOSING k: decision regions, train/test error, Bayes rate
  ========================================================= */
  (function () {
    if (!$("ckPlot")) return;
    const KS = [1, 3, 5, 7, 9, 11, 15, 21, 31, 45, 69, 101, 151];
    const kS = $("ckK");
    const G = linspace(-3.2, 3.2, 72);
    // precompute sorted neighbor labels once
    const testSorted = TEST.X.map((x) => sortedLabels(x).map((n) => n[1]));
    const trainSorted = TRAIN.X.map((x) => sortedLabels(x).map((n) => n[1]));
    const gridSorted = G.map((y) => G.map((x) => sortedLabels([x, y]).map((n) => n[1])));
    const vote = (labs, k) => { let s = 0; for (let i = 0; i < k; i++) s += labs[i]; return s * 2 > k ? 1 : s * 2 < k ? 0 : labs[0]; };
    const err = (sorted, ys, k) => sorted.reduce((e, labs, i) => e + (vote(labs, k) !== ys[i]), 0) / ys.length;
    const curve = KS.map((k) => ({ k, test: err(testSorted, TEST.y, k), train: err(trainSorted, TRAIN.y, k) }));
    const bayesErr = TEST.X.reduce((e, x, i) => e + (MIX.bayes(x) !== TEST.y[i]), 0) / TEST.y.length;
    const bayesZ = G.map((y) => G.map((x) => Math.log(MIX.dens([x, y], 1) / MIX.dens([x, y], 0))));
    window.__knnCurve = { curve, bayesErr };
    function draw() {
      const t = PT(), k = KS[+kS.value];
      $("ckKVal").textContent = `${k} (effective parameters N/k ≈ ${Math.round(200 / k)})`;
      const Z = gridSorted.map((row) => row.map((labs) => vote(labs, k)));
      const light = isLight();
      const c0 = light ? "rgba(2,132,199,0.18)" : "rgba(56,189,248,0.22)", c1 = light ? "rgba(217,119,6,0.18)" : "rgba(250,204,21,0.20)";
      const pts = (c) => ({ x: TRAIN.X.filter((_, i) => TRAIN.y[i] === c).map((p) => p[0]), y: TRAIN.X.filter((_, i) => TRAIN.y[i] === c).map((p) => p[1]), mode: "markers", name: NAME[c], marker: { size: 6, color: c ? COL1() : COL0() } });
      Plotly.react("ckPlot", [
        { type: "heatmap", x: G, y: G, z: Z, showscale: false, colorscale: [[0, c0], [1, c1]], zmin: 0, zmax: 1, hoverinfo: "skip" },
        { type: "contour", x: G, y: G, z: bayesZ, showscale: false, contours: { start: 0, end: 0, size: 1, coloring: "none" }, line: { color: C.purple, width: 2.5, dash: "dash" }, name: "Bayes boundary (best possible)", showlegend: true, hoverinfo: "skip" },
        pts(0), pts(1),
      ], lay(t, { xaxis: { range: [-3.2, 3.2], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-3.2, 3.2], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      const cur = curve.find((c) => c.k === k);
      Plotly.react("ckErr", [
        { x: curve.map((c) => c.k), y: curve.map((c) => c.train), mode: "lines+markers", name: "training error", line: { color: C.blue, width: 2.5 } },
        { x: curve.map((c) => c.k), y: curve.map((c) => c.test), mode: "lines+markers", name: "test error (2,000 new points)", line: { color: t.amber, width: 2.5 } },
        { x: [0.85, 180], y: [bayesErr, bayesErr], mode: "lines", name: "Bayes error", line: { color: C.purple, width: 2, dash: "dash" } },
        { x: [k], y: [cur.test], mode: "markers", showlegend: false, marker: { size: 14, color: t.amber, line: { color: t.fg, width: 2 } } },
      ], lay(t, {
        xaxis: { title: "number of neighbors k (log scale)", type: "log", range: [Math.log10(180), Math.log10(0.85)], tickvals: [1, 3, 5, 11, 21, 45, 101, 151], ticktext: ["1", "3", "5", "11", "21", "45", "101", "151"], gridcolor: t.grid },
        yaxis: { title: "misclassification rate", range: [0, 0.35], gridcolor: t.grid },
        annotations: [
          { xref: "paper", yref: "paper", x: 0.01, y: 0.98, xanchor: "left", text: "← simpler, smoother", showarrow: false, font: { color: t.fg, size: 12 } },
          { xref: "paper", yref: "paper", x: 0.99, y: 0.98, xanchor: "right", text: "more complex, jagged →", showarrow: false, font: { color: t.fg, size: 12 } },
        ],
      }), cfg);
      const best = curve.reduce((a, b) => (b.test < a.test ? b : a));
      $("ckOut").textContent = `k = ${k}: training error ${(100 * cur.train).toFixed(1)}%, test error ${(100 * cur.test).toFixed(1)}%. Best test error ${(100 * best.test).toFixed(1)}% at k = ${best.k}; Bayes error ${(100 * bayesErr).toFixed(1)}%.`;
    }
    kS.addEventListener("input", draw);
    player($("ckPlay"), 700, () => { if (+kS.value <= 0) return false; kS.value = +kS.value - 1; draw(); }, () => { kS.value = KS.length - 1; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. DISTANCE & SCALING: km vs minutes
  ========================================================= */
  (function () {
    if (!$("scPlot")) return;
    const r = rng(31), N = 300, X = [], y = [];
    for (let i = 0; i < N; i++) {
      const km = 200 + 2800 * r(), dep = 60 * r() ** 1.3;
      // arrival delay depends mostly on departure delay, a little on distance (longer flights can make up time)
      const score = (dep - 18) / 6 - (km - 1600) / 1400 + 0.8 * gauss(r);
      X.push([km, dep]); y.push(+(score > 0));
    }
    const mean = [0, 1].map((j) => X.reduce((s, p) => s + p[j], 0) / N);
    const sd = [0, 1].map((j) => Math.sqrt(X.reduce((s, p) => s + (p[j] - mean[j]) ** 2, 0) / N));
    const Z = X.map((p) => [(p[0] - mean[0]) / sd[0], (p[1] - mean[1]) / sd[1]]);
    let scale = "raw", metric = "l2";
    const kS = $("scK"), qa = $("scKm"), qb = $("scDep");
    const dist = (a, b, m) => (m === "l1" ? Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) : Math.hypot(a[0] - b[0], a[1] - b[1]));
    const feats = (sc) => (sc === "raw" ? X : Z);
    const toF = (p, sc) => (sc === "raw" ? p : [(p[0] - mean[0]) / sd[0], (p[1] - mean[1]) / sd[1]]);
    function looAcc(sc, m, k) {
      const F = feats(sc);
      let ok = 0;
      for (let i = 0; i < N; i++) {
        const nb = F.map((p, j) => [j === i ? Infinity : dist(p, F[i], m), y[j]]).sort((a, b) => a[0] - b[0]).slice(0, k);
        const v = nb.reduce((s, n) => s + n[1], 0);
        ok += +((v * 2 > k ? 1 : 0) === y[i]);
      }
      return ok / N;
    }
    const accCache = {};
    function draw() {
      const t = PT(), k = +kS.value, q = [+qa.value, +qb.value];
      $("scKVal").textContent = k;
      $("scKmVal").textContent = Math.round(q[0]) + " km";
      $("scDepVal").textContent = q[1].toFixed(0) + " min";
      const F = feats(scale), fq = toF(q, scale);
      const nb = F.map((p, j) => [dist(p, fq, metric), j]).sort((a, b) => a[0] - b[0]).slice(0, k);
      const isN = new Set(nb.map((n) => n[1]));
      const tr = [0, 1].map((c) => ({ x: X.filter((_, i) => y[i] === c && !isN.has(i)).map((p) => p[0]), y: X.filter((_, i) => y[i] === c && !isN.has(i)).map((p) => p[1]), mode: "markers", name: c ? "arrived late" : "arrived on time", marker: { size: 6, color: c ? COL1() : COL0(), opacity: 0.45 } }));
      tr.push({ x: nb.map((n) => X[n[1]][0]), y: nb.map((n) => X[n[1]][1]), mode: "markers", name: `the ${k} neighbors used`, marker: { size: 11, color: nb.map((n) => (y[n[1]] ? COL1() : COL0())), line: { color: t.fg, width: 2 } } });
      tr.push({ x: [q[0]], y: [q[1]], mode: "markers", name: "query flight", marker: { size: 18, symbol: "star", color: C.green, line: { color: t.fg, width: 1.5 } } });
      Plotly.react("scPlot", tr, lay(t, { xaxis: { title: "distance flown (km)", range: [100, 3100], gridcolor: t.grid }, yaxis: { title: "departure delay (min)", range: [-3, 63], gridcolor: t.grid } }), cfg);
      const key = (s, m) => `${s}|${m}|${k}`;
      for (const s of ["raw", "std"]) for (const m of ["l2", "l1"]) if (accCache[key(s, m)] === undefined) accCache[key(s, m)] = looAcc(s, m, k);
      const labels = ["raw units, L2", "raw units, L1", "standardized, L2", "standardized, L1"];
      const vals = [accCache[key("raw", "l2")], accCache[key("raw", "l1")], accCache[key("std", "l2")], accCache[key("std", "l1")]];
      Plotly.react("scAcc", [{ type: "bar", x: labels, y: vals.map((v) => 100 * v), marker: { color: [0, 1, 2, 3].map((i) => ((i < 2) === (scale === "raw") && (i % 2 === 0) === (metric === "l2") ? C.green : "rgba(148,163,184,0.5)")) }, text: vals.map((v) => (100 * v).toFixed(1) + "%"), textposition: "outside", hoverinfo: "skip" }], lay(t, {
        showlegend: false, xaxis: { gridcolor: t.grid }, yaxis: { title: "leave-one-out accuracy (%)", range: [50, 100], gridcolor: t.grid },
      }), cfg);
      const span = [0, 1].map((j) => { const vs = nb.map((n) => X[n[1]][j]); return Math.max(...vs) - Math.min(...vs); });
      $("scOut").textContent = `the neighbors span ${Math.round(span[0])} km and ${span[1].toFixed(0)} minutes of departure delay`;
    }
    pillGroup("sc", (v) => { scale = v; draw(); });
    pillGroup("scm", (v) => { metric = v; draw(); });
    [kS, qa, qb].forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. kNN REGRESSION: averaging neighbors, weighting, variance
  ========================================================= */
  (function () {
    if (!$("rgPlot")) return;
    const kS = $("rgK");
    let wmode = "uniform", many = false;
    const f = (x) => Math.sin(2 * x) + 0.3 * x;
    const make = (seed) => { const r = rng(seed), X = [], Y = []; for (let i = 0; i < 60; i++) { const x = -3 + 6 * r(); X.push(x); Y.push(f(x) + 0.35 * gauss(r)); } return { X, Y }; };
    const D0 = make(5), XS = linspace(-3, 3, 400);
    function fit(D, k, x) {
      const nb = D.X.map((xi, i) => [Math.abs(xi - x), D.Y[i]]).sort((a, b) => a[0] - b[0]).slice(0, k);
      if (wmode === "uniform") return nb.reduce((s, n) => s + n[1], 0) / k;
      const w = nb.map((n) => 1 / (n[0] + 1e-3));
      return nb.reduce((s, n, i) => s + w[i] * n[1], 0) / w.reduce((a, b) => a + b, 0);
    }
    function mse(k) {
      const T = make(777);
      let s = 0;
      for (let i = 0; i < T.X.length; i++) s += (fit(D0, k, T.X[i]) - T.Y[i]) ** 2;
      return s / T.X.length;
    }
    function draw() {
      const t = PT(), k = +kS.value;
      $("rgKVal").textContent = k;
      const tr = [{ x: XS, y: XS.map(f), mode: "lines", name: "true function", line: { color: C.purple, width: 2, dash: "dash" } }];
      if (many) {
        for (let s = 0; s < 20; s++) { const D = make(100 + s); tr.push({ x: XS, y: XS.map((x) => fit(D, k, x)), mode: "lines", showlegend: s === 0, name: "fits on 20 different training sets", line: { color: "rgba(74,222,128,0.35)", width: 1.2, shape: "hv" }, hoverinfo: "skip" }); }
      } else {
        tr.push({ x: D0.X, y: D0.Y, mode: "markers", name: "training data", marker: { size: 6, color: C.blue } });
        tr.push({ x: XS, y: XS.map((x) => fit(D0, k, x)), mode: "lines", name: `${k}-NN fit (${wmode === "uniform" ? "plain average" : "distance-weighted"})`, line: { color: PT().amber, width: 3, shape: "hv" } });
      }
      Plotly.react("rgPlot", tr, lay(t, { xaxis: { title: "x", range: [-3, 3], gridcolor: t.grid }, yaxis: { title: "y", range: [-2.6, 2.6], gridcolor: t.grid } }), cfg);
      $("rgOut").textContent = `test mean squared error at k = ${k}: ${mse(k).toFixed(3)} (noise variance alone is ${(0.35 ** 2).toFixed(3)})`;
    }
    kS.addEventListener("input", draw);
    pillGroup("rgw", (v) => { wmode = v; draw(); });
    pillGroup("rgm", (v) => { many = v === "many"; draw(); });
    player($("rgPlay"), 220, () => { if (+kS.value >= 40) return false; kS.value = +kS.value + 1; draw(); }, () => { kS.value = 1; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. THE CURSE OF DIMENSIONALITY
  ========================================================= */
  (function () {
    if (!$("cuEdge")) return;
    const pS = $("cuP"), rS = $("cuR");
    const PS = [1, 2, 3, 5, 10, 20, 50, 100, 300, 1000];
    function draw() {
      const t = PT(), p = PS[+pS.value], rr = +rS.value;
      $("cuPVal").textContent = p;
      $("cuRVal").textContent = `${(100 * rr).toFixed(0)}%`;
      const fr = linspace(0.001, 1, 200), cols = [C.blue, C.green, C.purple, t.amber];
      const tr = [1, 2, 3, 10].map((q, i) => ({ x: fr, y: fr.map((v) => v ** (1 / q)), mode: "lines", name: `p = ${q}`, line: { color: cols[i], width: 2.5 } }));
      tr.push({ x: [rr], y: [rr ** (1 / p)], mode: "markers", name: `your p = ${p}`, marker: { size: 13, color: t.fg, symbol: "diamond" } });
      Plotly.react("cuEdge", tr, lay(t, { xaxis: { title: "fraction of data in the neighborhood", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "edge length of the cube needed", range: [0, 1.02], gridcolor: t.grid } }), cfg);
      // distances from a random query to 500 uniform points in p dims
      const r = rng(13 + p), Q = Array.from({ length: p }, r), ds = [];
      for (let i = 0; i < 500; i++) { let s = 0; for (let j = 0; j < p; j++) s += (r() - Q[j]) ** 2; ds.push(Math.sqrt(s)); }
      const mn = Math.min(...ds), mx = Math.max(...ds);
      Plotly.react("cuDist", [{ type: "histogram", x: ds.map((d) => d / mx), nbinsx: 40, marker: { color: C.purple }, name: "distance / farthest distance" }], lay(t, {
        showlegend: false, xaxis: { title: "distance to each of 500 points, divided by the farthest", range: [0, 1.02], gridcolor: t.grid }, yaxis: { title: "count", gridcolor: t.grid }, bargap: 0.05,
      }), cfg);
      $("cuOut").textContent = `p = ${p}: to capture ${(100 * rr).toFixed(0)}% of the data, a cube must span ${(100 * rr ** (1 / p)).toFixed(0)}% of each axis. The nearest of 500 points is ${(mn / mx).toFixed(2)}× as far as the farthest.`;
    }
    [pS, rS].forEach((s) => s.addEventListener("input", draw));
    player($("cuPlay"), 800, () => { if (+pS.value >= PS.length - 1) return false; pS.value = +pS.value + 1; draw(); }, () => { pS.value = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. KD-TREE: build it, then search it with pruning
  ========================================================= */
  (function () {
    if (!$("kdPlot")) return;
    const r = rng(77), P = Array.from({ length: 64 }, () => [r(), r()]);
    // build: split at the median, alternating axes; leaves hold up to 2 points
    const splits = [];
    function build(idx, depth, box) {
      if (idx.length <= 2) return { leaf: true, idx, box };
      const ax = depth % 2, s = idx.slice().sort((a, b) => P[a][ax] - P[b][ax]), m = s.length >> 1, val = (P[s[m - 1]][ax] + P[s[m]][ax]) / 2;
      splits.push({ ax, val, box, depth });
      const lb = box.slice(), rb = box.slice();
      if (ax === 0) { lb[1] = val; rb[0] = val; } else { lb[3] = val; rb[2] = val; }
      return { ax, val, box, left: build(s.slice(0, m), depth + 1, lb), right: build(s.slice(m), depth + 1, rb) };
    }
    const root = build(P.map((_, i) => i), 0, [0, 1, 0, 1]);
    const maxDepth = Math.max(...splits.map((s) => s.depth));
    let level = maxDepth, search = null;
    const qx = $("kdX"), qy = $("kdY");
    function nn(q) {
      let best = Infinity, bi = -1, checked = 0;
      const leaves = [];
      const boxDist = (b) => { const dx = Math.max(b[0] - q[0], 0, q[0] - b[1]), dy = Math.max(b[2] - q[1], 0, q[1] - b[3]); return dx * dx + dy * dy; };
      (function go(n) {
        if (boxDist(n.box) >= best) return; // prune: this whole cell is farther than the best so far
        if (n.leaf) { leaves.push(n.box); for (const i of n.idx) { checked++; const d = d2(P[i], q); if (d < best) { best = d; bi = i; } } return; }
        const first = q[n.ax] < n.val ? [n.left, n.right] : [n.right, n.left];
        go(first[0]); go(first[1]);
      })(root);
      return { bi, best: Math.sqrt(best), checked, leaves };
    }
    function draw() {
      const t = PT(), q = [+qx.value, +qy.value];
      $("kdXVal").textContent = q[0].toFixed(2);
      $("kdYVal").textContent = q[1].toFixed(2);
      const sx = [], sy = [];
      splits.filter((s) => s.depth <= level).forEach((s) => {
        if (s.ax === 0) { sx.push(s.val, s.val, null); sy.push(s.box[2], s.box[3], null); } else { sx.push(s.box[0], s.box[1], null); sy.push(s.val, s.val, null); }
      });
      const tr = [];
      if (search) search.leaves.forEach((b, i) => tr.push({ x: [b[0], b[1], b[1], b[0], b[0]], y: [b[2], b[2], b[3], b[3], b[2]], mode: "lines", fill: "toself", fillcolor: "rgba(74,222,128,0.18)", line: { width: 0 }, showlegend: i === 0, name: "cells actually searched", hoverinfo: "skip" }));
      tr.push({ x: sx, y: sy, mode: "lines", name: "kd-tree splits", line: { color: C.purple, width: 1.5 }, hoverinfo: "skip" });
      tr.push({ x: P.map((p) => p[0]), y: P.map((p) => p[1]), mode: "markers", name: "64 points", marker: { size: 7, color: C.blue } });
      tr.push({ x: [q[0]], y: [q[1]], mode: "markers", name: "query", marker: { size: 16, symbol: "star", color: t.amber, line: { color: t.fg, width: 1.5 } } });
      if (search) {
        const p = P[search.bi], th = linspace(0, 2 * Math.PI, 80);
        tr.push({ x: th.map((a) => q[0] + search.best * Math.cos(a)), y: th.map((a) => q[1] + search.best * Math.sin(a)), mode: "lines", showlegend: false, line: { color: t.amber, width: 1.5, dash: "dot" }, hoverinfo: "skip" });
        tr.push({ x: [q[0], p[0]], y: [q[1], p[1]], mode: "lines+markers", name: "nearest neighbor", line: { color: t.amber, width: 2.5 }, marker: { size: [0, 12], color: t.amber } });
      }
      Plotly.react("kdPlot", tr, lay(t, { xaxis: { range: [0, 1], gridcolor: t.grid, zeroline: false, showticklabels: false }, yaxis: { range: [0, 1], scaleanchor: "x", gridcolor: t.grid, zeroline: false, showticklabels: false } }), cfg);
      $("kdOut").textContent = search
        ? `checked ${search.checked} of ${P.length} points (${search.leaves.length} cells); brute force would check all ${P.length}`
        : level < maxDepth ? `building: depth ${level + 1} of ${maxDepth + 1}` : "tree built; move the query and press search";
    }
    const bp = player($("kdBuild"), 650, () => { if (level >= maxDepth) return false; level++; draw(); }, () => { level = -1; search = null; draw(); });
    $("kdSearch").addEventListener("click", () => { bp.stop(); level = maxDepth; search = nn([+qx.value, +qy.value]); draw(); });
    [qx, qy].forEach((s) => s.addEventListener("input", () => { if (search) search = nn([+qx.value, +qy.value]); draw(); }));
    window.onRetheme.push(draw);
    draw();
    window.__kdNN = (q) => { const s = nn(q); let bf = -1, bd = Infinity; P.forEach((p, i) => { const d = d2(p, q); if (d < bd) { bd = d; bf = i; } }); return { kd: s.bi, brute: bf, checked: s.checked }; };
  })();
})();
