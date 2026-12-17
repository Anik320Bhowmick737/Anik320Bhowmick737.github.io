/* =========================================================
   RANDOM FOREST: interactive figures (uses window.RF)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const R = window.RF;
  const C0 = "#38bdf8", C1 = "#f43f5e";
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 50, r: 12, t: 10, b: 44 }, legend: { orientation: "h", y: -0.22 },
      },
      extra,
    );
  function throttled(fn) {
    let pending = false;
    return () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        fn();
      });
    };
  }

  /* =========================================================
     1. THE BOOTSTRAP
  ========================================================= */
  (function () {
    if (!$("bsPlot")) return;
    const n = 20;
    const r = R.rng(42);
    let counts = new Array(n).fill(1), fracs = [];

    function draw() {
      const t = PT();
      const oob = counts.map((c, i) => i).filter((i) => counts[i] === 0);
      Plotly.react("bsPlot", [
        {
          type: "bar", x: counts.map((_, i) => `#${i + 1}`), y: counts, name: "times drawn",
          marker: { color: counts.map((c) => (c === 0 ? "rgba(148,163,184,0.25)" : c === 1 ? "#a78bfa" : "#fbbf24")) },
          hovertemplate: "point %{x}: drawn %{y}×<extra></extra>",
        },
        {
          x: oob.map((i) => `#${i + 1}`), y: oob.map(() => 0.12), mode: "markers", name: "out-of-bag (never drawn)",
          marker: { symbol: "x", size: 11, color: t.fg },
        },
      ], lay(t, {
        xaxis: { title: "the 20 original data points", gridcolor: t.grid, tickangle: 0, tickfont: { size: 10 } },
        yaxis: { title: "copies in the bootstrap sample", dtick: 1, range: [0, 4.5], gridcolor: t.grid },
      }), cfg);
      const uniq = counts.filter((c) => c > 0).length;
      $("bsUnique").textContent = `${uniq} / ${n} (${((100 * uniq) / n).toFixed(0)}%)`;
      $("bsOOB").textContent = `${n - uniq}`;

      const H = fracs.length;
      Plotly.react("bsHist", [
        { type: "histogram", x: fracs, name: "share of distinct points", xbins: { start: 0.3, end: 1, size: 0.025 }, marker: { color: "#a78bfa" } },
        { x: [1 - Math.pow(1 - 1 / n, n), 1 - Math.pow(1 - 1 / n, n)], y: [0, Math.max(10, H / 5)], mode: "lines", name: `theory: 1 − (1 − 1/n)ⁿ = ${(1 - Math.pow(1 - 1 / n, n)).toFixed(3)}`, line: { color: "#4ade80", width: 3 } },
        { x: [1 - 1 / Math.E, 1 - 1 / Math.E], y: [0, Math.max(10, H / 5)], mode: "lines", name: "limit 1 − 1/e = 0.632", line: { color: t.amber, width: 2, dash: "dot" } },
      ], lay(t, {
        xaxis: { title: "share of the data that appears in a bootstrap sample", range: [0.35, 0.95], gridcolor: t.grid },
        yaxis: { title: H ? `count (of ${H} samples)` : "count", gridcolor: t.grid },
        bargap: 0.05,
      }), cfg);
      $("bsMean").textContent = H ? (fracs.reduce((a, b) => a + b, 0) / H).toFixed(3) : "–";
    }
    function one() {
      const c = new Array(n).fill(0);
      for (let k = 0; k < n; k++) c[Math.floor(r() * n)]++;
      return c;
    }
    $("bsDraw").onclick = () => {
      counts = one();
      fracs.push(counts.filter((v) => v > 0).length / n);
      draw();
    };
    $("bsMany").onclick = () => {
      for (let k = 0; k < 1000; k++) {
        const c = one();
        fracs.push(c.filter((v) => v > 0).length / n);
        if (k === 999) counts = c;
      }
      draw();
    };
    $("bsReset").onclick = () => {
      counts = new Array(n).fill(1);
      fracs = [];
      draw();
    };
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2 + 4. GROWING THE FOREST, and its out-of-bag error
  ========================================================= */
  const SHARED = (() => {
    const tr = R.grid2D(8, 300, 0.1), te = R.grid2D(99, 2000, 0.1);
    const G = 50, gx = Array.from({ length: G }, (_, i) => (10 * (i + 0.5)) / G);
    const B = 200;
    const made = {};
    function build(kind) {
      if (made[kind]) return made[kind];
      const F =
        kind === "tree"
          ? R.forest(tr.X, tr.y, { B: 1, mtry: 2, seed: 5, bootstrap: false })
          : R.forest(tr.X, tr.y, { B, mtry: kind === "rf" ? 1 : 2, seed: kind === "rf" ? 11 : 5 });
      const nT = F.trees.length;
      // cumulative sums over trees, so any ensemble size is instant
      const cumGrid = [], cumTest = [];
      let g = new Float64Array(G * G), s = new Float64Array(te.X.length);
      for (let b = 0; b < nT; b++) {
        const tree = F.trees[b];
        g = g.slice();
        s = s.slice();
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) g[j * G + i] += R.predictTree(tree, [gx[i], gx[j]]);
        te.X.forEach((x, k) => (s[k] += R.predictTree(tree, x)));
        cumGrid.push(g);
        cumTest.push(s);
      }
      const testErr = cumTest.map((sum, b) => te.y.filter((yy, k) => (sum[k] / (b + 1) >= 0.5 ? 1 : 0) !== yy).length / te.y.length);
      const oob = kind === "tree" ? null : R.oobCurve(F, tr.X, tr.y);
      return (made[kind] = { F, cumGrid, testErr, oob, nT });
    }
    return { tr, te, G, gx, B, build };
  })();

  (function () {
    if (!$("forestPlot")) return;
    let kind = "bag";
    const sl = $("forestB");
    function draw() {
      const t = PT(), S = SHARED;
      const M = S.build(kind), tree = S.build("tree");
      const b = Math.min(+sl.value, M.nT);
      $("forestBVal").textContent = kind === "tree" ? "1 (no bootstrap)" : b;
      const g = M.cumGrid[kind === "tree" ? 0 : b - 1], k = kind === "tree" ? 1 : b;
      const Z = Array.from({ length: S.G }, (_, j) => Array.from({ length: S.G }, (_, i) => g[j * S.G + i] / k));
      const light = t.bg === "#ffffff";
      const pts = [0, 1].map((c) => ({
        x: S.tr.X.filter((_, i) => S.tr.y[i] === c).map((p) => p[0]),
        y: S.tr.X.filter((_, i) => S.tr.y[i] === c).map((p) => p[1]),
        mode: "markers", name: c ? "delayed (1)" : "on time (0)",
        marker: { size: 5, color: c ? C1 : C0, line: { color: t.bg, width: 0.8 } },
      }));
      Plotly.react("forestPlot", [
        {
          type: "heatmap", x: S.gx, y: S.gx, z: Z, zmin: 0, zmax: 1, zsmooth: false, showscale: false, hoverinfo: "skip",
          colorscale: [[0, "rgba(56,189,248,0.6)"], [0.5, light ? "rgba(255,255,255,0)" : "rgba(17,24,39,0)"], [1, "rgba(244,63,94,0.6)"]],
        },
        { type: "contour", x: S.gx, y: S.gx, z: Z, showscale: false, hoverinfo: "skip", contours: { start: 0.5, end: 0.5, size: 1, coloring: "none" }, line: { color: t.fg, width: 1.5 }, name: "vote = 50%", showlegend: true },
        ...pts,
      ], lay(t, {
        margin: { l: 42, r: 10, t: 10, b: 42 },
        xaxis: { title: "x₁", range: [0, 10], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "x₂", range: [0, 10], gridcolor: t.grid, zeroline: false, scaleanchor: "x", scaleratio: 1 },
      }), cfg);
      const bag = S.build("bag"), rf = S.build("rf"), xs = Array.from({ length: S.B }, (_, i) => i + 1);
      Plotly.react("forestCurve", [
        { x: [1, S.B], y: [100 * tree.testErr[0], 100 * tree.testErr[0]], mode: "lines", name: "single full tree", line: { color: t.zero, dash: "dash", width: 1.5 } },
        { x: xs, y: bag.testErr.map((v) => 100 * v), mode: "lines", name: "bagging (m = p = 2)", line: { color: "#a78bfa", width: 2.5 } },
        { x: xs, y: rf.testErr.map((v) => 100 * v), mode: "lines", name: "random forest (m = 1)", line: { color: "#4ade80", width: 2.5 } },
        { x: [10, 10], y: [0, 0], mode: "lines", name: "Bayes error (10% label noise)", line: { color: t.amber, width: 1.5, dash: "dot" } },
        { x: [b, b], y: [0, 40], mode: "lines", showlegend: false, hoverinfo: "skip", line: { color: t.fg, width: 1, dash: "dot" } },
      ], lay(t, {
        xaxis: { title: "number of trees B", type: "log", range: [0, Math.log10(S.B)], gridcolor: t.grid },
        yaxis: { title: "test error (%)", range: [8, 30], gridcolor: t.grid },
        shapes: [{ type: "line", xref: "paper", x0: 0, x1: 1, y0: 10, y1: 10, line: { color: t.amber, width: 1.5, dash: "dot" } }],
      }), cfg);
      $("forestErr").textContent = `${(100 * (kind === "tree" ? tree.testErr[0] : M.testErr[b - 1])).toFixed(1)}%`;
    }
    const redraw = throttled(draw);
    sl.addEventListener("input", redraw);
    document.querySelectorAll("[data-fm]").forEach((btn) =>
      btn.addEventListener("click", () => {
        kind = btn.dataset.fm;
        document.querySelectorAll("[data-fm]").forEach((x) => x.classList.toggle("active", x === btn));
        sl.disabled = kind === "tree";
        draw();
      }),
    );
    window.onRetheme.push(draw);
    draw();
  })();

  (function () {
    if (!$("oobPlot")) return;
    function draw() {
      const t = PT(), rf = SHARED.build("rf"), xs = Array.from({ length: SHARED.B }, (_, i) => i + 1);
      Plotly.react("oobPlot", [
        { x: xs, y: rf.oob.map((v) => 100 * v), mode: "lines", name: "out-of-bag error (training data only)", line: { color: t.amber, width: 2.5 } },
        { x: xs, y: rf.testErr.map((v) => 100 * v), mode: "lines", name: "test error (2,000 fresh points)", line: { color: "#4ade80", width: 2.5 } },
      ], lay(t, {
        xaxis: { title: "number of trees B", type: "log", range: [0, Math.log10(SHARED.B)], gridcolor: t.grid },
        yaxis: { title: "error (%)", range: [8, 40], gridcolor: t.grid },
      }), cfg);
      $("oobFinal").textContent = `${(100 * rf.oob[SHARED.B - 1]).toFixed(1)}%`;
      $("testFinal").textContent = `${(100 * rf.testErr[SHARED.B - 1]).toFixed(1)}%`;
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. CORRELATION SETS THE FLOOR
  ========================================================= */
  (function () {
    if (!$("varPlot")) return;
    const sl = $("varRho");
    function draw() {
      const t = PT(), rho = +sl.value;
      const Bs = Array.from({ length: 100 }, (_, i) => i + 1);
      const v = (r) => Bs.map((B) => r + (1 - r) / B);
      $("varRhoVal").textContent = rho.toFixed(2);
      $("varFloor").textContent = rho.toFixed(2);
      Plotly.react("varPlot", [
        { x: Bs, y: v(0), mode: "lines", name: "independent trees (ρ = 0)", line: { color: t.zero, dash: "dash", width: 1.5 } },
        { x: Bs, y: v(rho), mode: "lines", name: `your trees (ρ = ${rho.toFixed(2)})`, line: { color: "#a78bfa", width: 3 } },
        { x: [1, 100], y: [rho, rho], mode: "lines", name: "floor ρσ²", line: { color: t.amber, dash: "dot", width: 2 } },
      ], lay(t, {
        xaxis: { title: "number of trees B", gridcolor: t.grid },
        yaxis: { title: "variance of the average (σ² = 1)", range: [0, 1.05], gridcolor: t.grid },
      }), cfg);
    }
    sl.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  (function () {
    if (!$("corrRun")) return;
    const MS = [1, 2, 3, 5, 7, 10];
    const test = R.friedman1(500, 80, 0);
    let res = null;
    function drawRes() {
      const t = PT();
      if (!res) return;
      const done = res.filter(Boolean);
      const ms = MS.slice(0, done.length);
      Plotly.react("corrPlot", [
        { x: ms, y: done.map((d) => d.rho), mode: "lines+markers", name: "correlation ρ between two trees", line: { color: "#a78bfa", width: 3 }, marker: { size: 9 } },
        { x: ms, y: done.map((d) => d.sigma2), mode: "lines+markers", yaxis: "y2", name: "variance σ² of one tree", line: { color: t.amber, width: 2.5, dash: "dot" }, marker: { size: 8 } },
      ], lay(t, {
        margin: { l: 50, r: 50, t: 10, b: 44 },
        xaxis: { title: "m = features tried at each split (of p = 10)", range: [0.5, 10.5], dtick: 1, gridcolor: t.grid },
        yaxis: { title: "ρ", range: [0, 0.2], gridcolor: t.grid },
        yaxis2: { title: "σ²", overlaying: "y", side: "right", range: [0, 16], showgrid: false },
      }), cfg);
      Plotly.react("corrMse", [
        { x: ms, y: done.map((d) => d.treeMse), mode: "lines+markers", name: "a single tree (average)", line: { color: t.zero, width: 2, dash: "dash" }, marker: { size: 8 } },
        { x: ms, y: done.map((d) => d.forestMse), mode: "lines+markers", name: "forest of 100 trees", line: { color: "#4ade80", width: 3 }, marker: { size: 9 } },
      ], lay(t, {
        xaxis: { title: "m = features tried at each split (of p = 10)", range: [0.5, 10.5], dtick: 1, gridcolor: t.grid },
        yaxis: { title: "test MSE", rangemode: "tozero", gridcolor: t.grid },
      }), cfg);
    }
    // one value of m per timer tick, so the page stays responsive
    function experimentFor(m) {
      // ρ and σ² are taken over random training sets *and* tree randomness:
      // for each of NR training sets, grow two trees and record both predictions
      const NR = 100, T1 = [], T2 = [];
      for (let r = 0; r < NR; r++) {
        const tr = R.friedman1(1000 + r, 200);
        const F = R.forest(tr.X, tr.y, { B: 2, mtry: m, task: "reg", minLeaf: 5, seed: 77 + r });
        T1.push(test.X.map((x) => R.predictTree(F.trees[0], x)));
        T2.push(test.X.map((x) => R.predictTree(F.trees[1], x)));
      }
      let ab = 0, aa = 0, bb = 0;
      test.X.forEach((_, k) => {
        const a = T1.map((v) => v[k]), b = T2.map((v) => v[k]);
        const ma = a.reduce((s, v) => s + v, 0) / NR, mb = b.reduce((s, v) => s + v, 0) / NR;
        a.forEach((v, i) => {
          ab += (v - ma) * (b[i] - mb);
          aa += (v - ma) ** 2;
          bb += (b[i] - mb) ** 2;
        });
      });
      const rho = ab / Math.sqrt(aa * bb), sigma2 = (aa + bb) / (2 * NR * test.X.length);
      const tr = R.friedman1(7, 200), big = R.friedman1(8, 1000, 0);
      const F = R.forest(tr.X, tr.y, { B: 100, mtry: m, task: "reg", minLeaf: 5, seed: 3 });
      const forestMse = big.X.reduce((s, x, i) => s + (R.predict(F, x) - big.y[i]) ** 2, 0) / big.X.length;
      let treeMse = 0;
      F.trees.forEach((t) => (treeMse += big.X.reduce((s, x, i) => s + (R.predictTree(t, x) - big.y[i]) ** 2, 0) / big.X.length));
      treeMse /= F.trees.length;
      return { rho, sigma2, forestMse, treeMse };
    }
    $("corrRun").onclick = () => {
      $("corrRun").disabled = true;
      res = new Array(MS.length).fill(null);
      let k = 0;
      const step = () => {
        $("corrStatus").textContent = `running m = ${MS[k]} (${k + 1} of ${MS.length})…`;
        setTimeout(() => {
          res[k] = experimentFor(MS[k]);
          drawRes();
          k++;
          if (k < MS.length) step();
          else {
            const best = res.reduce((b, d, i) => (d.forestMse < res[b].forestMse ? i : b), 0);
            $("corrStatus").textContent = `done. Best forest here: m = ${MS[best]}.`;
            $("corrRun").disabled = false;
          }
        }, 30);
      };
      step();
    };
    window.onRetheme.push(drawRes);
  })();

  /* =========================================================
     5. VARIABLE IMPORTANCE: impurity vs permutation
  ========================================================= */
  (function () {
    if (!$("impMDI")) return;
    const names = ["visibility", "crosswind", "flight number (noise)", "weekend (noise)"];
    function make(seed, n) {
      const r = R.rng(seed), X = [], y = [];
      for (let i = 0; i < n; i++) {
        const vis = r() * 10, wind = r() * 40, flightNo = r() * 1000, weekend = r() < 0.5 ? 1 : 0;
        const z = -1.2 * (vis - 4) + 0.12 * (wind - 20) + 1.2 * R.gauss(r);
        X.push([vis, wind, flightNo, weekend]);
        y.push(z > 0 ? 1 : 0);
      }
      return { X, y };
    }
    const tr = make(4, 400);
    const F = R.forest(tr.X, tr.y, { B: 150, mtry: 2, minLeaf: 1, seed: 9 });
    const mdi = R.mdi(F), perm = R.permImportance(F, tr.X, tr.y);
    function bars(id, vals, title, fmtv) {
      const t = PT();
      const ys = names.slice().reverse(), xs = vals.slice().reverse();
      const top = Math.max(...vals);
      Plotly.react(id, [{
        type: "bar", orientation: "h", y: ys, x: xs, hoverinfo: "skip",
        marker: { color: names.map((nm, i) => (i >= 2 ? "rgba(148,163,184,0.6)" : "#a78bfa")).reverse() },
      }], lay(t, {
        margin: { l: 150, r: 20, t: 34, b: 40 }, showlegend: false,
        title: { text: title, font: { size: 13 } },
        xaxis: { gridcolor: t.grid, zerolinecolor: t.zero, range: [-0.02 * top, 1.25 * top] },
        yaxis: { gridcolor: t.grid },
        // labels always sit just right of the bar (or of zero), never over the names
        annotations: xs.map((v, k) => ({
          x: Math.max(v, 0), y: ys[k], xanchor: "left", showarrow: false, xshift: 4,
          text: v < 0.002 ? "≈ 0" : fmtv(v), // tiny or negative scores mean "no importance"
          font: { color: t.fg, size: 12 },
        })),
      }), cfg);
    }
    function draw() {
      bars("impMDI", mdi, "Impurity decrease (MDI, share of total)", (v) => v.toFixed(3));
      bars("impPerm", perm, "Permutation (OOB accuracy drop)", (v) => v.toFixed(3));
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. WHEN IT BREAKS: no extrapolation
  ========================================================= */
  (function () {
    if (!$("extraPlot")) return;
    const r = R.rng(31), X = [], y = [];
    for (let i = 0; i < 60; i++) {
      const x = 6 * r();
      X.push([x]);
      y.push(2 + 0.8 * x + 0.4 * R.gauss(r));
    }
    const F = R.forest(X, y, { B: 100, mtry: 1, task: "reg", minLeaf: 3, seed: 2 });
    const n = X.length, mx = X.reduce((s, p) => s + p[0], 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
    let sxy = 0, sxx = 0;
    X.forEach((p, i) => {
      sxy += (p[0] - mx) * (y[i] - my);
      sxx += (p[0] - mx) ** 2;
    });
    const slope = sxy / sxx, icpt = my - slope * mx;
    const grid = Array.from({ length: 241 }, (_, i) => -2 + (12 * i) / 240);
    function draw() {
      const t = PT();
      Plotly.react("extraPlot", [
        { x: grid, y: grid.map((x) => 2 + 0.8 * x), mode: "lines", name: "true trend", line: { color: t.fg, dash: "dash", width: 1.5 } },
        { x: grid, y: grid.map((x) => icpt + slope * x), mode: "lines", name: "linear regression", line: { color: t.amber, width: 2.5 } },
        { x: grid, y: grid.map((x) => R.predict(F, [x])), mode: "lines", name: "random forest", line: { color: "#a78bfa", width: 3 } },
        { x: X.map((p) => p[0]), y, mode: "markers", name: "training data (x from 0 to 6)", marker: { size: 7, color: C0 } },
      ], lay(t, {
        xaxis: { title: "x", range: [-2, 10], gridcolor: t.grid },
        yaxis: { title: "y", range: [-1, 11], gridcolor: t.grid },
        shapes: [
          { type: "rect", x0: -2, x1: 0, y0: -1, y1: 11, fillcolor: "rgba(239,68,68,0.07)", line: { width: 0 }, layer: "below" },
          { type: "rect", x0: 6, x1: 10, y0: -1, y1: 11, fillcolor: "rgba(239,68,68,0.07)", line: { width: 0 }, layer: "below" },
        ],
        annotations: [{ x: 8, y: 10.2, text: "no training data here", showarrow: false, font: { color: t.fg, size: 12 } }],
      }), cfg);
      $("extraAt9").textContent = `forest ${R.predict(F, [9]).toFixed(2)} vs truth ${(2 + 0.8 * 9).toFixed(2)}`;
    }
    window.onRetheme.push(draw);
    draw();
  })();
})();
