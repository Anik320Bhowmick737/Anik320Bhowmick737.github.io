/* =========================================================
   BOOSTING: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 52, r: 12, t: 10, b: 42 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6" };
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

  /* =========================================================
     1. AdaBoost.M1 with decision stumps on a circle
  ========================================================= */
  (function () {
    if (!$("abPlot")) return;
    const M = 300, R2 = 1.5 * 1.5, G = linspace(-2, 2, 61);
    const mS = $("abM");
    let noise = "0", run = null;
    function data(n, seed, flip) {
      const r = rng(seed), X = [], y = [];
      for (let i = 0; i < n; i++) {
        const x = [4 * r() - 2, 4 * r() - 2];
        let lab = x[0] * x[0] + x[1] * x[1] < R2 ? 1 : -1;
        if (r() < flip) lab = -lab;
        X.push(x); y.push(lab);
      }
      return { X, y };
    }
    // best weighted stump: predict s if x_f > thr else -s
    function stump(X, y, w) {
      let best = { err: Infinity };
      const tot = w.reduce((a, b) => a + b, 0);
      for (let f = 0; f < 2; f++) {
        const idx = X.map((_, i) => i).sort((a, b) => X[a][f] - X[b][f]);
        // wpos_left: weight of +1 points at or below the threshold, etc.
        let posL = 0, negL = 0;
        const posT = idx.reduce((s, i) => s + (y[i] > 0 ? w[i] : 0), 0), negT = tot - posT;
        for (let k = -1; k < idx.length; k++) {
          if (k >= 0) { const i = idx[k]; if (y[i] > 0) posL += w[i]; else negL += w[i]; }
          const thr = k < 0 ? X[idx[0]][f] - 1e-6 : k === idx.length - 1 ? X[idx[k]][f] + 1e-6 : (X[idx[k]][f] + X[idx[k + 1]][f]) / 2;
          if (k >= 0 && k < idx.length - 1 && X[idx[k]][f] === X[idx[k + 1]][f]) continue;
          // s = +1: right side predicted +1 -> errors: negatives on the right + positives on the left
          const e1 = (negT - negL) + posL, e2 = tot - e1;
          if (e1 < best.err) best = { err: e1, f, thr, s: 1 };
          if (e2 < best.err) best = { err: e2, f, thr, s: -1 };
        }
      }
      best.err /= tot;
      return best;
    }
    const pred = (st, x) => (x[st.f] > st.thr ? st.s : -st.s);
    function fit() {
      const flip = noise === "10" ? 0.1 : 0;
      const D = data(200, 5, flip), T = data(2000, 77, flip);
      let w = new Array(D.X.length).fill(1 / D.X.length);
      const stumps = [], weights = [w.slice()], trainErr = [], testErr = [], stumpErr = [];
      const Ftr = new Float64Array(D.X.length), Fte = new Float64Array(T.X.length), Fg = new Float64Array(G.length * G.length), grid = [];
      for (let m = 0; m < M; m++) {
        const st = stump(D.X, D.y, w), err = Math.min(Math.max(st.err, 1e-10), 1 - 1e-10), alpha = Math.log((1 - err) / err);
        st.alpha = alpha;
        stumps.push(st); stumpErr.push(st.err);
        w = w.map((wi, i) => wi * (pred(st, D.X[i]) !== D.y[i] ? Math.exp(alpha) : 1));
        const s = w.reduce((a, b) => a + b, 0); w = w.map((wi) => wi / s);
        weights.push(w.slice());
        let e = 0; D.X.forEach((x, i) => { Ftr[i] += alpha * pred(st, x); e += Math.sign(Ftr[i]) !== D.y[i]; }); trainErr.push(e / D.X.length);
        e = 0; T.X.forEach((x, i) => { Fte[i] += alpha * pred(st, x); e += Math.sign(Fte[i]) !== T.y[i]; }); testErr.push(e / T.X.length);
        let k = 0; for (const yy of G) for (const xx of G) Fg[k++] += alpha * pred(st, [xx, yy]);
        if (m < 60 || m % 5 === 4) grid[m] = Float32Array.from(Fg);
      }
      return { D, stumps, weights, trainErr, testErr, stumpErr, grid, flip };
    }
    function gridAt(m) { for (let k = m; k >= 0; k--) if (run.grid[k]) return run.grid[k]; return null; }
    function draw() {
      const t = PT(), m = +mS.value, L = isLight();
      $("abMVal").textContent = m;
      const D = run.D, w = run.weights[m];
      const tr = [];
      if (m > 0) {
        const g = gridAt(m - 1), Z = [];
        for (let a = 0; a < G.length; a++) Z.push(Array.from(g.slice(a * G.length, (a + 1) * G.length)).map((v) => Math.sign(v)));
        tr.push({ type: "heatmap", x: G, y: G, z: Z, zmin: -1, zmax: 1, showscale: false, hoverinfo: "skip", colorscale: [[0, L ? "rgba(2,132,199,0.18)" : "rgba(56,189,248,0.18)"], [1, L ? "rgba(217,119,6,0.18)" : "rgba(250,204,21,0.16)"]] });
      }
      const th = linspace(0, 2 * Math.PI, 120);
      tr.push({ x: th.map((a) => 1.5 * Math.cos(a)), y: th.map((a) => 1.5 * Math.sin(a)), mode: "lines", name: "true boundary (circle)", line: { color: C.purple, width: 2, dash: "dash" }, hoverinfo: "skip" });
      const sz = w.map((v) => Math.min(30, 4 + 260 * Math.sqrt(v)));
      [1, -1].forEach((c) => {
        const ix = D.y.map((v, i) => (v === c ? i : -1)).filter((i) => i >= 0);
        tr.push({ x: ix.map((i) => D.X[i][0]), y: ix.map((i) => D.X[i][1]), mode: "markers", name: c > 0 ? "inside (+1)" : "outside (−1)", marker: { size: ix.map((i) => sz[i]), color: c > 0 ? t.amber : C.blue, opacity: 0.75, line: { color: t.bg, width: 0.5 } } });
      });
      const shapes = [];
      if (m > 0) {
        const st = run.stumps[m - 1];
        shapes.push(st.f === 0 ? { type: "line", x0: st.thr, x1: st.thr, y0: -2, y1: 2, line: { color: C.red, width: 3 } } : { type: "line", x0: -2, x1: 2, y0: st.thr, y1: st.thr, line: { color: C.red, width: 3 } });
      }
      Plotly.react("abPlot", tr, lay(t, { xaxis: { range: [-2, 2], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-2, 2], scaleanchor: "x", gridcolor: t.grid, zeroline: false }, shapes }), cfg);
      const ks = run.trainErr.map((_, i) => i + 1), upto = Math.max(1, m);
      Plotly.react("abErr", [
        { x: ks.slice(0, upto), y: run.trainErr.slice(0, upto).map((v) => 100 * v), mode: "lines", name: "training error", line: { color: C.blue, width: 2.5 } },
        { x: ks.slice(0, upto), y: run.testErr.slice(0, upto).map((v) => 100 * v), mode: "lines", name: "test error (2,000 points)", line: { color: t.amber, width: 2.5 } },
        { x: ks.slice(0, upto), y: run.stumpErr.slice(0, upto).map((v) => 100 * v), mode: "lines", name: "weighted error of each new stump", line: { color: C.red, width: 1, dash: "dot" } },
        { x: [1, M], y: [100 * run.flip, 100 * run.flip], mode: "lines", name: "Bayes error", line: { color: C.purple, width: 2, dash: "dash" } },
      ], lay(t, { xaxis: { title: "boosting round m (number of stumps)", type: "log", range: [0, Math.log10(M)], gridcolor: t.grid }, yaxis: { title: "error (%)", range: [0, 55], gridcolor: t.grid } }), cfg);
      if (m === 0) $("abOut").textContent = "all 200 points start with equal weight; press play";
      else {
        const st = run.stumps[m - 1];
        $("abOut").textContent = `stump ${m}: split ${st.f ? "x₂" : "x₁"} at ${st.thr.toFixed(2)}, weighted error ${(100 * st.err).toFixed(1)}%, vote α = ${st.alpha.toFixed(2)}. Committee: training error ${(100 * run.trainErr[m - 1]).toFixed(1)}%, test error ${(100 * run.testErr[m - 1]).toFixed(1)}%.`;
      }
    }
    pillGroup("abn", (v) => { noise = v; ap.stop(); run = fit(); draw(); });
    mS.addEventListener("input", draw);
    const ap = player($("abPlay"), 90, () => {
      const m = +mS.value;
      if (m >= M) return false;
      mS.value = m + (m < 20 ? 1 : m < 60 ? 2 : 10);
      draw();
    }, () => { if (+mS.value >= M) mS.value = 0; });
    window.onRetheme.push(draw);
    run = fit();
    draw();
    window.__ab = () => ({ train: run.trainErr, test: run.testErr });
    onVisible($("abPlot"), () => { if (!reduceMotion) { mS.value = 0; draw(); ap.start(); } });
  })();

  /* =========================================================
     2. LOSS FUNCTIONS vs the margin y·f(x)
  ========================================================= */
  (function () {
    if (!$("lossPlot")) return;
    const mS = $("lsM");
    const LOSS = [
      { k: "mis", name: "misclassification 1(yf < 0)", f: (m) => +(m < 0), g: () => 0, col: () => PT().zero, dash: "solid" },
      { k: "exp", name: "exponential e^(−yf) (AdaBoost)", f: (m) => Math.exp(-m), g: (m) => Math.exp(-m), col: () => C.red },
      { k: "dev", name: "binomial deviance log(1 + e^(−2yf)), scaled", f: (m) => Math.log1p(Math.exp(-2 * m)) / Math.LN2, g: (m) => (2 / Math.LN2) / (1 + Math.exp(2 * m)), col: () => C.green },
      { k: "hinge", name: "hinge (1 − yf)₊ (SVM)", f: (m) => Math.max(0, 1 - m), g: (m) => +(m < 1), col: () => C.purple },
      { k: "sq", name: "squared error (1 − yf)²", f: (m) => (1 - m) ** 2, g: (m) => Math.abs(2 * (1 - m)), col: () => C.blue },
    ];
    const MS = linspace(-2, 2, 401);
    function draw() {
      const t = PT(), m = +mS.value;
      $("lsMVal").textContent = m.toFixed(2);
      const tr = LOSS.map((L) => ({ x: MS, y: MS.map(L.f), mode: "lines", name: L.name, line: { color: L.col(), width: L.k === "mis" ? 2 : 3, shape: L.k === "mis" ? "hv" : "linear" } }));
      tr.push({ x: [m, m], y: [0, 4], mode: "lines", showlegend: false, line: { color: t.fg, width: 1, dash: "dot" }, hoverinfo: "skip" });
      Plotly.react("lossPlot", tr, lay(t, {
        xaxis: { title: "margin y·f(x)  (negative = wrong side)", range: [-2, 2], gridcolor: t.grid, zerolinecolor: t.zero },
        yaxis: { title: "loss", range: [0, 4], gridcolor: t.grid },
        legend: { orientation: "v", x: 0.62, y: 0.98, bgcolor: "rgba(0,0,0,0)" },
      }), cfg);
      const W = LOSS.filter((L) => L.k === "exp" || L.k === "dev");
      Plotly.react("lossW", [
        ...W.map((L) => ({ x: MS, y: MS.map(L.g), mode: "lines", name: L.k === "exp" ? "exponential: weight e^(−yf)" : "deviance: bounded pull", line: { color: L.col(), width: 3 } })),
        { x: [m, m], y: [0, 8], mode: "lines", showlegend: false, line: { color: t.fg, width: 1, dash: "dot" }, hoverinfo: "skip" },
      ], lay(t, { xaxis: { title: "margin y·f(x)", range: [-2, 2], gridcolor: t.grid, zerolinecolor: t.zero }, yaxis: { title: "how hard the loss pulls on the point", range: [0, 8], gridcolor: t.grid } }), cfg);
      $("lsOut").textContent = `at margin ${m.toFixed(2)}: exponential loss ${Math.exp(-m).toFixed(2)} vs deviance ${(Math.log1p(Math.exp(-2 * m)) / Math.LN2).toFixed(2)}. The exponential pull is ${(Math.exp(-m) / ((2 / Math.LN2) / (1 + Math.exp(2 * m)))).toFixed(1)}× the deviance pull here.`;
    }
    mS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. GRADIENT BOOSTING in 1D: trees fitted to residuals
  ========================================================= */
  (function () {
    if (!$("gbFit")) return;
    const mS = $("gbM"), nuS = $("gbNu"), dS = $("gbD");
    const r = rng(8), N = 80, X = [], Y = [];
    const f = (x) => Math.sin(1.5 * x) + 0.3 * x;
    for (let i = 0; i < N; i++) { const x = -3 + 6 * r(); X.push(x); Y.push(f(x) + 0.3 * gauss(r)); }
    const order = X.map((_, i) => i).sort((a, b) => X[a] - X[b]);
    // regression tree on one feature, by exhaustive best split, to a given depth
    function tree(idx, res, depth) {
      const mean = idx.reduce((s, i) => s + res[i], 0) / idx.length;
      if (depth === 0 || idx.length < 4) return { v: mean };
      let best = null, tot = idx.reduce((s, i) => s + res[i], 0), left = 0;
      for (let k = 1; k < idx.length; k++) {
        left += res[idx[k - 1]];
        if (X[idx[k - 1]] === X[idx[k]] || k < 2 || idx.length - k < 2) continue;
        const gain = (left * left) / k + ((tot - left) ** 2) / (idx.length - k);
        if (!best || gain > best.gain) best = { gain, k };
      }
      if (!best) return { v: mean };
      const thr = (X[idx[best.k - 1]] + X[idx[best.k]]) / 2;
      return { thr, l: tree(idx.slice(0, best.k), res, depth - 1), r: tree(idx.slice(best.k), res, depth - 1) };
    }
    const tp = (n, x) => (n.v !== undefined ? n.v : tp(x <= n.thr ? n.l : n.r, x));
    function boost(M, nu, depth) {
      const F = new Array(N).fill(Y.reduce((a, b) => a + b, 0) / N), trees = [];
      for (let m = 0; m < M; m++) {
        const res = Y.map((y, i) => y - F[i]), tr = tree(order, res, depth);
        trees.push(tr);
        for (let i = 0; i < N; i++) F[i] += nu * tp(tr, X[i]);
      }
      return { F0: Y.reduce((a, b) => a + b, 0) / N, trees };
    }
    const XS = linspace(-3, 3, 300);
    function draw() {
      const t = PT(), M = +mS.value, nu = +nuS.value, depth = +dS.value;
      $("gbMVal").textContent = M;
      $("gbNuVal").textContent = nu.toFixed(2);
      $("gbDVal").textContent = `${depth} (${2 ** depth} leaves)`;
      const B = boost(Math.max(M, 1), nu, depth);
      const predict = (x, upto) => B.F0 + B.trees.slice(0, upto).reduce((s, tr) => s + nu * tp(tr, x), 0);
      const before = X.map((x) => predict(x, M - 1)), res = Y.map((y, i) => y - before[i]);
      const nextTree = M > 0 ? B.trees[M - 1] : null;
      Plotly.react("gbFit", [
        { x: XS, y: XS.map(f), mode: "lines", name: "true function", line: { color: C.purple, width: 2, dash: "dash" } },
        { x: X, y: Y, mode: "markers", name: "data", marker: { size: 6, color: C.blue } },
        { x: XS, y: XS.map((x) => predict(x, M)), mode: "lines", name: `boosted model after ${M} tree${M === 1 ? "" : "s"}`, line: { color: t.amber, width: 3, shape: "hv" } },
      ], lay(t, { xaxis: { title: "x", range: [-3, 3], gridcolor: t.grid }, yaxis: { title: "y", range: [-2.5, 2.5], gridcolor: t.grid } }), cfg);
      Plotly.react("gbRes", [
        { x: X, y: res, mode: "markers", name: "residuals y − F(x) before this tree", marker: { size: 6, color: C.red } },
        ...(nextTree ? [{ x: XS, y: XS.map((x) => tp(nextTree, x)), mode: "lines", name: `tree ${M} fitted to them (added × ν)`, line: { color: C.green, width: 3, shape: "hv" } }] : []),
      ], lay(t, { xaxis: { title: "x", range: [-3, 3], gridcolor: t.grid }, yaxis: { title: "residual", range: [-2.5, 2.5], gridcolor: t.grid, zerolinecolor: t.zero } }), cfg);
      const mse = Y.reduce((s, y, i) => s + (y - predict(X[i], M)) ** 2, 0) / N;
      $("gbOut").textContent = `training mean squared error after ${M} tree${M === 1 ? "" : "s"}: ${mse.toFixed(3)} (noise variance alone: 0.090)`;
    }
    [mS, nuS, dS].forEach((s) => s.addEventListener("input", draw));
    player($("gbPlay"), 350, () => { if (+mS.value >= 60) return false; mS.value = +mS.value + 1; draw(); }, () => { mS.value = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4 & 5. TUNING CURVES + INTERPRETATION on a flight-delay simulation
  ========================================================= */
  const DELAY = (function () {
    const NAMES = ["departure delay (min)", "distance (km)", "departure hour", "crosswind (kt)", "weekend (0/1)"];
    const sigm = (z) => 1 / (1 + Math.exp(-z));
    // true effects, each a function of one feature, plus one interaction
    const eff = [(v) => 0.9 * v, (v) => -4 * (v / 1000), (v) => 12 * sigm((v - 16) / 1.2), (v) => 0.02 * v * v, () => 0];
    const draw1 = (r) => [60 * r() ** 1.4, 200 + 2800 * r(), 5 + 18 * r(), 30 * r(), +(r() < 0.3)];
    function sample(n, seed) {
      const r = rng(seed), X = [], y = [];
      for (let i = 0; i < n; i++) {
        const x = draw1(r);
        y.push(eff.reduce((s, e, j) => s + e(x[j]), 0) + 0.25 * x[0] * +(x[2] > 18) + 6 * gauss(r));
        X.push(x);
      }
      return { X, y };
    }
    const truth = (x) => eff.reduce((s, e, j) => s + e(x[j]), 0) + 0.25 * x[0] * +(x[2] > 18);
    return { NAMES, eff, truth, sample, TR: sample(400, 11), TE: sample(2000, 12) };
  })();
  // multi-feature regression tree with presorted features; returns the tree and per-feature SSE improvements
  function growTree(X, res, rows, depth, imp, sorted) {
    const p = X[0].length, inNode = new Uint8Array(X.length);
    function build(ids, d) {
      let sum = 0;
      for (const i of ids) sum += res[i];
      const mean = sum / ids.length;
      if (d === 0 || ids.length < 10) return { v: mean };
      ids.forEach((i) => (inNode[i] = 1));
      let best = null;
      for (let f = 0; f < p; f++) {
        let left = 0, nl = 0, prev = null;
        for (const i of sorted[f]) {
          if (!inNode[i]) continue;
          if (prev !== null && X[i][f] !== X[prev][f] && nl >= 5 && ids.length - nl >= 5) {
            const gain = (left * left) / nl + ((sum - left) ** 2) / (ids.length - nl) - (sum * sum) / ids.length;
            if (!best || gain > best.gain) best = { gain, f, thr: (X[i][f] + X[prev][f]) / 2 };
          }
          left += res[i]; nl++; prev = i;
        }
      }
      ids.forEach((i) => (inNode[i] = 0));
      if (!best || best.gain <= 1e-12) return { v: mean };
      imp[best.f] += best.gain;
      const L = ids.filter((i) => X[i][best.f] <= best.thr), R = ids.filter((i) => X[i][best.f] > best.thr);
      return { f: best.f, thr: best.thr, l: build(L, d - 1), r: build(R, d - 1) };
    }
    return build(rows, depth);
  }
  const tpred = (n, x) => { while (n.v === undefined) n = x[n.f] <= n.thr ? n.l : n.r; return n.v; };
  function gbm(D, T, { M, nu, depth, sub, seed = 3 }) {
    const n = D.X.length, p = D.X[0].length, r = rng(seed);
    const sorted = Array.from({ length: p }, (_, f) => D.X.map((_, i) => i).sort((a, b) => D.X[a][f] - D.X[b][f]));
    const F0 = D.y.reduce((a, b) => a + b, 0) / n, F = new Float64Array(n).fill(F0), Ft = new Float64Array(T.X.length).fill(F0);
    const trees = [], test = [], imp = new Float64Array(p);
    for (let m = 0; m < M; m++) {
      const res = D.y.map((y, i) => y - F[i]);
      const rows = sub < 1 ? D.X.map((_, i) => i).filter(() => r() < sub) : D.X.map((_, i) => i);
      const tr = growTree(D.X, res, rows, depth, imp, sorted);
      trees.push(tr);
      for (let i = 0; i < n; i++) F[i] += nu * tpred(tr, D.X[i]);
      let s = 0;
      for (let i = 0; i < T.X.length; i++) { Ft[i] += nu * tpred(tr, T.X[i]); s += (T.y[i] - Ft[i]) ** 2; }
      test.push(s / T.X.length);
    }
    return { F0, trees, test, imp, nu };
  }

  (function () {
    if (!$("tuPlot")) return;
    const dS = $("tuD"), MMAX = 400;
    const SET = [
      { k: "nu1", name: "no shrinkage (ν = 1)", nu: 1, sub: 1, col: () => C.red },
      { k: "nu01", name: "shrinkage ν = 0.1", nu: 0.1, sub: 1, col: () => C.blue },
      { k: "nu01s", name: "ν = 0.1 + subsample half the rows", nu: 0.1, sub: 0.5, col: () => C.green },
    ];
    let runs = {}, ready = false;
    function compute() {
      const depth = +dS.value;
      runs = {};
      SET.forEach((s) => (runs[s.k] = gbm(DELAY.TR, DELAY.TE, { M: MMAX, nu: s.nu, depth, sub: s.sub })));
      ready = true;
      window.__tu = runs;
    }
    function draw() {
      if (!ready) return;
      const t = PT(), depth = +dS.value;
      $("tuDVal").textContent = `${depth} (up to ${2 ** depth} leaves)`;
      const ms = Array.from({ length: MMAX }, (_, i) => i + 1);
      Plotly.react("tuPlot", SET.map((s) => ({ x: ms, y: runs[s.k].test, mode: "lines", name: s.name, line: { color: s.col(), width: 2.5 } })), lay(t, {
        xaxis: { title: "number of trees M", type: "log", range: [0, Math.log10(MMAX)], gridcolor: t.grid },
        yaxis: { title: "test mean squared error", range: [35, 100], gridcolor: t.grid },
      }), cfg);
      $("tuOut").innerHTML = SET.map((s) => {
        const te = runs[s.k].test, b = te.reduce((bi, v, i) => (v < te[bi] ? i : bi), 0);
        return `<span style="color:${s.col()}">${s.name}</span>: best ${te[b].toFixed(1)} at ${b + 1} trees, ${te[MMAX - 1].toFixed(1)} at ${MMAX}`;
      }).join("<br>") + "<br>noise variance (the floor): 36.0";
    }
    dS.addEventListener("input", () => { compute(); draw(); });
    window.onRetheme.push(draw);
    onVisible($("tuPlot"), () => { compute(); draw(); });
  })();

  (function () {
    if (!$("piImp")) return;
    let model = null, feat = 2;
    const cache = {};
    function ensure() {
      if (model) return;
      model = gbm(DELAY.TR, DELAY.TE, { M: 250, nu: 0.1, depth: 3, sub: 0.5 });
      window.__pi = model;
    }
    function pdp(j) {
      if (cache[j]) return cache[j];
      const vals = DELAY.TR.X.map((x) => x[j]), lo = Math.min(...vals), hi = Math.max(...vals);
      const grid = j === 4 ? [0, 1] : linspace(lo, hi, 25);
      const pd = grid.map((g) => DELAY.TR.X.reduce((s, x) => { const z = x.slice(); z[j] = g; return s + model.F0 + model.trees.reduce((a, tr) => a + model.nu * tpred(tr, z), 0); }, 0) / DELAY.TR.X.length);
      // the true partial dependence, computed exactly like the model's, from the noise-free function
      const truth = grid.map((g) => DELAY.TR.X.reduce((s, x) => { const z = x.slice(); z[j] = g; return s + DELAY.truth(z); }, 0) / DELAY.TR.X.length);
      const mp = pd.reduce((a, b) => a + b, 0) / pd.length, mt = truth.reduce((a, b) => a + b, 0) / truth.length;
      return (cache[j] = { grid, pd: pd.map((v) => v - mp), truth: truth.map((v) => v - mt) });
    }
    function draw() {
      if (!model) return;
      const t = PT(), imp = Array.from(model.imp), mx = Math.max(...imp), rel = imp.map((v) => (100 * v) / mx);
      const order = rel.map((v, i) => i).sort((a, b) => rel[a] - rel[b]);
      Plotly.react("piImp", [{ type: "bar", orientation: "h", y: order.map((i) => DELAY.NAMES[i]), x: order.map((i) => rel[i]), marker: { color: order.map((i) => (i === feat ? t.amber : C.blue)) }, text: order.map((i) => rel[i].toFixed(0)), textposition: "outside", hoverinfo: "skip" }], lay(t, {
        showlegend: false, margin: { l: 150, r: 30, t: 10, b: 42 }, xaxis: { title: "relative importance (largest = 100)", range: [0, 115], gridcolor: t.grid }, yaxis: { gridcolor: t.grid },
      }), cfg);
      const P = pdp(feat);
      Plotly.react("piPdp", [
        { x: P.grid, y: P.truth, mode: "lines", name: "true partial dependence (centered)", line: { color: C.purple, width: 2.5, dash: "dash" } },
        { x: P.grid, y: P.pd, mode: feat === 4 ? "lines+markers" : "lines", name: "partial dependence of the boosted model", line: { color: t.amber, width: 3 } },
      ], lay(t, { xaxis: { title: DELAY.NAMES[feat], gridcolor: t.grid }, yaxis: { title: "effect on predicted arrival delay (min)", gridcolor: t.grid, zerolinecolor: t.zero } }), cfg);
    }
    pillGroup("pi", (v) => { feat = +v; draw(); });
    window.onRetheme.push(draw);
    onVisible($("piImp"), () => { ensure(); draw(); });
  })();
})();
