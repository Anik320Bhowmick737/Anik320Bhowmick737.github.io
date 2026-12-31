/* =========================================================
   SVM: interactive figures (uses window.SVM from svm-engine.js)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const S = window.SVM;
  const CP = "#f43f5e"; // class +1
  const CN = "#38bdf8"; // class −1
  const BOX = 4;
  const cfg = { responsive: true, displayModeBar: false };
  const fmt = (v, d = 2) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);

  const plane = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 45, r: 10, t: 10, b: 42 },
        xaxis: { title: "x₁", range: [-BOX, BOX], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "x₂", range: [-BOX, BOX], gridcolor: t.grid, zeroline: false, scaleanchor: "x", scaleratio: 1 },
        legend: { orientation: "h", y: -0.18 },
      },
      extra,
    );
  // endpoints of the line w·x + c = d inside the plot box
  function seg(w, c, d) {
    if (Math.abs(w[1]) > Math.abs(w[0])) {
      const xs = [-BOX - 1, BOX + 1];
      return { x: xs, y: xs.map((x) => (d - c - w[0] * x) / w[1]) };
    }
    const ys = [-BOX - 1, BOX + 1];
    return { x: ys.map((y) => (d - c - w[1] * y) / w[0]), y: ys };
  }
  function points(D, t, size = 8) {
    return [1, -1].map((k) => ({
      x: D.X.filter((_, i) => D.y[i] === k).map((p) => p[0]),
      y: D.X.filter((_, i) => D.y[i] === k).map((p) => p[1]),
      mode: "markers", name: k > 0 ? "class +1" : "class −1",
      marker: { size, color: k > 0 ? CP : CN, line: { color: t.bg, width: 1 } },
    }));
  }
  const rings = (D, idx, color, size, name) => ({
    x: idx.map((i) => D.X[i][0]), y: idx.map((i) => D.X[i][1]), mode: "markers", name, hoverinfo: "skip",
    marker: { symbol: "circle-open", size, color, line: { width: 2.5, color } },
  });
  function linearWB(D, m) {
    const w = [0, 0];
    m.alpha.forEach((a, i) => {
      w[0] += a * D.y[i] * D.X[i][0];
      w[1] += a * D.y[i] * D.X[i][1];
    });
    return { w, b: m.b };
  }
  // run fn at most once per animation frame (for heavy slider redraws)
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
     1. MANY SEPARATING LINES, ONE MAXIMUM MARGIN
  ========================================================= */
  (function () {
    if (!$("mmPlot")) return;
    const D = S.blobs(4, 20, 1.6, 0.7, true);
    const best = linearWB(D, S.smo(D.X, D.y, 1e4, { type: "linear" }));
    const nb = Math.hypot(...best.w);
    const bestTheta = (Math.atan2(best.w[1], best.w[0]) * 180) / Math.PI;
    const th = $("mmTheta"), of = $("mmOff");
    $("mmBestVal").textContent = (2 / nb).toFixed(3);

    function draw() {
      const t = PT();
      const a = (+th.value * Math.PI) / 180, w = [Math.cos(a), Math.sin(a)], c = +of.value;
      $("mmThetaVal").textContent = `${th.value}°`;
      $("mmOffVal").textContent = fmt(c);
      const m = D.X.map((x, i) => D.y[i] * (w[0] * x[0] + w[1] * x[1] + c));
      const M = Math.min(...m);
      const tr = points(D, t);
      const z = seg(w, c, 0);
      tr.push({ x: z.x, y: z.y, mode: "lines", name: "your line", line: { color: t.fg, width: 2.5 } });
      if (M > 0) {
        [M, -M].forEach((d, k) => {
          const s = seg(w, c, d);
          tr.push({ x: s.x, y: s.y, mode: "lines", name: "margin", showlegend: k === 0, line: { color: t.fg, width: 1.2, dash: "dash" } });
        });
        const close = m.map((v, i) => i).filter((i) => m[i] < M + 1e-6);
        tr.push(rings(D, close, "#fbbf24", 18, "closest points"));
        $("mmWidth").textContent = (2 * M).toFixed(3);
        $("mmStatus").textContent = Math.abs(2 * M - 2 / nb) < 0.01 ? "✓ maximum margin" : "separates the classes";
      } else {
        $("mmWidth").textContent = "–";
        $("mmStatus").textContent = `misclassifies ${m.filter((v) => v < 0).length} point(s)`;
      }
      Plotly.react("mmPlot", tr, plane(t), cfg);
    }
    [th, of].forEach((s) => s.addEventListener("input", draw));
    $("mmBest").onclick = () => {
      th.value = Math.round(bestTheta);
      of.value = (best.b / nb).toFixed(2);
      draw();
    };
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. SOFT MARGIN: the C dial and the three kinds of points
  ========================================================= */
  const OVER = S.blobs(9, 30, 1.1, 1.1, false);
  (function () {
    if (!$("softPlot")) return;
    const D = OVER, sl = $("softC");
    function draw() {
      const t = PT(), C = 10 ** +sl.value;
      const m = S.smo(D.X, D.y, C, { type: "linear" });
      const { w, b } = linearWB(D, m);
      const nw = Math.hypot(...w);
      const zero = [], free = [], bound = [];
      m.alpha.forEach((a, i) => {
        if (a <= 1e-8) zero.push(i);
        else if (a < C * (1 - 1e-6)) free.push(i);
        else bound.push(i);
      });
      const tr = points(D, t, 7);
      [0, 1, -1].forEach((d) => {
        const s = seg(w, b, d);
        tr.push({
          x: s.x, y: s.y, mode: "lines", showlegend: d !== -1,
          name: d === 0 ? "boundary f(x) = 0" : "margins f(x) = ±1",
          line: { color: t.fg, width: d === 0 ? 2.5 : 1.2, dash: d === 0 ? "solid" : "dash" },
        });
      });
      // slack: segment from each violating point to its own margin
      let xiSum = 0, errors = 0;
      bound.forEach((i, k) => {
        const f = w[0] * D.X[i][0] + w[1] * D.X[i][1] + b;
        const xi = Math.max(0, 1 - D.y[i] * f);
        xiSum += xi;
        if (D.y[i] * f < 0) errors++;
        const step = (D.y[i] * xi) / (nw * nw);
        tr.push({
          x: [D.X[i][0], D.X[i][0] + step * w[0]], y: [D.X[i][1], D.X[i][1] + step * w[1]],
          mode: "lines", hoverinfo: "skip", showlegend: k === 0, name: "slack ξᵢ",
          line: { color: t.amber, width: 2, dash: "dot" },
        });
      });
      tr.push(rings(D, free, "#4ade80", 17, "on the margin (0 < α < C)"));
      tr.push(rings(D, bound, t.amber, 17, "inside / wrong side (α = C)"));
      Plotly.react("softPlot", tr, plane(t), cfg);
      $("softCVal").textContent = C < 1 ? C.toPrecision(2) : C.toFixed(C < 10 ? 1 : 0);
      $("softSV").textContent = `${free.length + bound.length} (${free.length} on margin, ${bound.length} at α = C)`;
      $("softWidth").textContent = (2 / nw).toFixed(2);
      $("softErr").textContent = `${errors} / ${D.X.length}`;
      $("softXi").textContent = xiSum.toFixed(2);
      $("softB").textContent = fmt(b, 3);
    }
    sl.addEventListener("input", throttled(draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. LOSS FUNCTIONS (hinge vs logistic vs squared vs 0-1)
  ========================================================= */
  (function () {
    if (!$("lossPlot")) return;
    function draw() {
      const t = PT();
      const m = Array.from({ length: 301 }, (_, i) => -2 + i / 60);
      Plotly.react("lossPlot", [
        { x: m, y: m.map((v) => (v < 0 ? 1 : 0)), mode: "lines", name: "0–1 loss", line: { color: t.zero, width: 2, shape: "hv" } },
        { x: m, y: m.map((v) => Math.max(0, 1 - v)), mode: "lines", name: "hinge [1 − yf]₊ (SVM)", line: { color: "#a78bfa", width: 3.5 } },
        { x: m, y: m.map((v) => Math.log1p(Math.exp(-v)) / Math.LN2), mode: "lines", name: "logistic (log-loss, rescaled)", line: { color: "#4ade80", width: 2.5 } },
        { x: m, y: m.map((v) => (1 - v) ** 2), mode: "lines", name: "squared (1 − yf)²", line: { color: t.amber, width: 2, dash: "dash" } },
      ], {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 45, r: 10, t: 10, b: 42 },
        xaxis: { title: "margin y·f(x)   (negative = misclassified)", range: [-2, 3], gridcolor: t.grid, zerolinecolor: t.zero },
        yaxis: { title: "loss", range: [0, 3], gridcolor: t.grid },
        legend: { orientation: "h", y: -0.22 },
        shapes: [{ type: "line", x0: 1, x1: 1, y0: 0, y1: 3, line: { color: t.fg, width: 1, dash: "dot" } }],
        annotations: [{ x: 1, y: 2.8, text: "margin yf = 1", showarrow: false, xanchor: "left", font: { color: t.fg, size: 11 } }],
      }, cfg);
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. WATCH SMO SOLVE THE DUAL, TWO α AT A TIME
  ========================================================= */
  (function () {
    if (!$("smoPlot")) return;
    const D = OVER, C = 1;
    const run = S.smo(D.X, D.y, C, { type: "linear" }, { record: true, maxSnaps: 500 });
    const K = run.K, n = D.X.length;
    const snaps = [{ alpha: Array(n).fill(0), b: 0, i: -1, j: -1 }].concat(run.snaps);
    const dualOf = (al) => {
      let s1 = 0, s2 = 0;
      for (let i = 0; i < n; i++) {
        if (!al[i]) continue;
        s1 += al[i];
        for (let j = 0; j < n; j++) if (al[j]) s2 += al[i] * al[j] * D.y[i] * D.y[j] * K[i][j];
      }
      return s1 - 0.5 * s2;
    };
    const duals = snaps.map((s) => dualOf(s.alpha));
    let k = 0, playing = false, cancel = null;
    $("smoTotal").textContent = snaps.length - 1;

    function render(al, b, pair, kk) {
      const t = PT(), w = [0, 0];
      al.forEach((a, i) => {
        w[0] += a * D.y[i] * D.X[i][0];
        w[1] += a * D.y[i] * D.X[i][1];
      });
      const tr = [];
      // point size grows with α so you can see who carries weight
      [1, -1].forEach((cl) => {
        const idx = D.X.map((_, i) => i).filter((i) => D.y[i] === cl);
        tr.push({
          x: idx.map((i) => D.X[i][0]), y: idx.map((i) => D.X[i][1]), mode: "markers",
          name: cl > 0 ? "class +1 (size ∝ α)" : "class −1 (size ∝ α)",
          marker: { size: idx.map((i) => 6 + 12 * Math.min(al[i] / C, 1)), color: cl > 0 ? CP : CN, line: { color: t.bg, width: 1 } },
        });
      });
      if (Math.hypot(...w) > 1e-9) {
        [0, 1, -1].forEach((d) => {
          const s = seg(w, b, d);
          tr.push({ x: s.x, y: s.y, mode: "lines", showlegend: d === 0, name: "current boundary", line: { color: t.fg, width: d ? 1.2 : 2.5, dash: d ? "dash" : "solid" } });
        });
      }
      if (pair && pair[0] >= 0) tr.push(rings(D, pair, "#fbbf24", 22, "pair being optimized"));
      Plotly.react("smoPlot", tr, plane(t), cfg);
      const xs = duals.slice(0, Math.floor(kk) + 1).map((_, i) => i), ys = duals.slice(0, Math.floor(kk) + 1);
      if (kk % 1) {
        xs.push(kk);
        ys.push(dualOf(al));
      }
      Plotly.react("smoDual", [
        { x: xs, y: ys, mode: "lines", name: "dual objective L_D(α)", line: { color: "#4ade80", width: 2.5 } },
        { x: [0, snaps.length - 1], y: [run.dual, run.dual], mode: "lines", name: "optimum", line: { color: t.zero, dash: "dash", width: 1 } },
      ], {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 10, t: 10, b: 42 },
        xaxis: { title: "pair updates", range: [0, snaps.length - 1], gridcolor: t.grid },
        yaxis: { title: "L_D(α)", range: [0, run.dual * 1.12], gridcolor: t.grid },
        legend: { orientation: "h", y: -0.2 },
      }, cfg);
      $("smoK").textContent = Math.round(kk);
      $("smoDualVal").textContent = dualOf(al).toFixed(3);
      $("smoNSV").textContent = al.filter((a) => a > 1e-8).length;
    }
    function show(i) {
      const s = snaps[i];
      render(s.alpha, s.b, [s.i, s.j], i);
    }
    function stepTo(next, done, dur = 320) {
      const a0 = snaps[k], a1 = snaps[next];
      const t0 = performance.now();
      function frame(now) {
        const u = Math.min((now - t0) / dur, 1);
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const al = a0.alpha.map((v, i) => v + (a1.alpha[i] - v) * e);
        render(al, a0.b + (a1.b - a0.b) * e, [a1.i, a1.j], k + u);
        if (u < 1) cancel = requestAnimationFrame(frame);
        else {
          k = next;
          show(k);
          if (done) done();
        }
      }
      cancel = requestAnimationFrame(frame);
    }
    function loop() {
      if (!playing) return;
      if (k >= snaps.length - 1) {
        playing = false;
        $("smoPlay").textContent = "▶ Play";
        return;
      }
      // play is brisker than single steps: 166 updates in under half a minute
      stepTo(k + 1, () => setTimeout(loop, 20), 140);
    }
    $("smoPlay").onclick = () => {
      if (playing) {
        playing = false;
        $("smoPlay").textContent = "▶ Play";
        return;
      }
      if (k >= snaps.length - 1) {
        k = 0;
        show(0);
      }
      playing = true;
      $("smoPlay").textContent = "❚❚ Pause";
      loop();
    };
    $("smoStep").onclick = () => {
      playing = false;
      $("smoPlay").textContent = "▶ Play";
      if (k < snaps.length - 1) stepTo(k + 1);
    };
    $("smoReset").onclick = () => {
      playing = false;
      if (cancel) cancelAnimationFrame(cancel);
      $("smoPlay").textContent = "▶ Play";
      k = 0;
      show(0);
    };
    window.onRetheme.push(() => show(k));
    show(0);
  })();

  /* =========================================================
     5. THE KERNEL IDEA IN 3D: lift the circles
  ========================================================= */
  (function () {
    if (!$("liftPlot")) return;
    const D = S.circles(3, 120);
    const Z = D.X.map((p) => [p[0], p[1], p[0] ** 2 + p[1] ** 2]);
    const m = S.smo(Z, D.y, 10, { type: "linear" });
    const w = [0, 0, 0];
    m.alpha.forEach((a, i) => w.forEach((_, k) => (w[k] += a * D.y[i] * Z[i][k])));
    const g = Array.from({ length: 21 }, (_, i) => -3.5 + (7 * i) / 20);
    function draw() {
      const t = PT();
      const tr = [1, -1].map((k) => ({
        type: "scatter3d", mode: "markers", name: k > 0 ? "outer ring (+1)" : "inner ring (−1)",
        x: Z.filter((_, i) => D.y[i] === k).map((p) => p[0]),
        y: Z.filter((_, i) => D.y[i] === k).map((p) => p[1]),
        z: Z.filter((_, i) => D.y[i] === k).map((p) => p[2]),
        marker: { size: 4, color: k > 0 ? CP : CN },
      }));
      tr.push({
        type: "surface", name: "separating plane", showscale: false, opacity: 0.45, hoverinfo: "skip",
        x: g, y: g, z: g.map((yy) => g.map((xx) => -(m.b + w[0] * xx + w[1] * yy) / w[2])),
        colorscale: [[0, "#a78bfa"], [1, "#a78bfa"]],
      });
      Plotly.react("liftPlot", tr, {
        paper_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 0, r: 0, t: 0, b: 0 },
        scene: {
          xaxis: { title: "x₁", gridcolor: t.grid }, yaxis: { title: "x₂", gridcolor: t.grid },
          zaxis: { title: "x₁² + x₂²", gridcolor: t.grid, range: [0, 12] },
          camera: { eye: { x: 1.6, y: 1.4, z: 0.7 } },
        },
        legend: { orientation: "h", y: 0 },
      }, cfg);
    }
    $("liftR").textContent = Math.sqrt(-(m.b) / w[2]).toFixed(2);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. KERNEL LAB
  ========================================================= */
  (function () {
    if (!$("kerPlot")) return;
    const SETS = { circles: S.circles(3, 120), xor: S.xor(5, 120), blobs: OVER };
    let set = "circles", ker = "rbf";
    const cS = $("kerC"), gS = $("kerG"), dS = $("kerD");
    const G = Array.from({ length: 61 }, (_, i) => -BOX + (2 * BOX * i) / 60);

    function spec() {
      if (ker === "rbf") return { type: "rbf", gamma: 10 ** +gS.value };
      if (ker === "poly") return { type: "poly", degree: +dS.value, scale: 0.5 };
      return { type: "linear" };
    }
    function draw() {
      const t = PT(), D = SETS[set], C = 10 ** +cS.value, k = spec();
      $("kerCVal").textContent = C < 1 ? C.toPrecision(2) : C.toFixed(C < 10 ? 1 : 0);
      $("kerGVal").textContent = (10 ** +gS.value).toPrecision(2);
      $("kerDVal").textContent = dS.value;
      $("kerGWrap").hidden = ker !== "rbf"; // γ only matters for the RBF kernel
      $("kerDWrap").hidden = ker !== "poly"; // degree only matters for the polynomial kernel
      const m = S.smo(D.X, D.y, C, k);
      const Zg = G.map((yy) => G.map((xx) => m.decision([xx, yy])));
      const sv = m.alpha.map((a, i) => i).filter((i) => m.alpha[i] > 1e-8);
      const acc = D.X.filter((x, i) => Math.sign(m.fTrain[i]) === D.y[i]).length / D.X.length;
      const light = t.bg === "#ffffff";
      const tr = [
        {
          type: "heatmap", x: G, y: G, z: Zg, zmin: -2, zmax: 2, showscale: false, hoverinfo: "skip", zsmooth: "best",
          colorscale: [[0, "rgba(56,189,248,0.55)"], [0.5, light ? "rgba(255,255,255,0)" : "rgba(17,24,39,0)"], [1, "rgba(244,63,94,0.55)"]],
        },
        {
          type: "contour", x: G, y: G, z: Zg, showscale: false, hoverinfo: "skip", name: "f(x) = −1, 0, +1",
          contours: { start: -1, end: 1, size: 1, coloring: "none" }, line: { color: t.fg, width: 1.6 }, showlegend: true,
        },
        ...points(D, t, 6),
        rings(D, sv, "#fbbf24", 13, `support vectors (${sv.length})`),
      ];
      Plotly.react("kerPlot", tr, plane(t, { margin: { l: 45, r: 10, t: 10, b: 42 } }), cfg);
      $("kerSV").textContent = `${sv.length} / ${D.X.length}`;
      $("kerAcc").textContent = `${(100 * acc).toFixed(0)}%`;
    }
    const redraw = throttled(draw);
    [cS, gS, dS].forEach((s) => s.addEventListener("input", redraw));
    document.querySelectorAll("[data-kset]").forEach((b) =>
      b.addEventListener("click", () => {
        set = b.dataset.kset;
        document.querySelectorAll("[data-kset]").forEach((x) => x.classList.toggle("active", x === b));
        draw();
      }),
    );
    document.querySelectorAll("[data-kker]").forEach((b) =>
      b.addEventListener("click", () => {
        ker = b.dataset.kker;
        document.querySelectorAll("[data-kker]").forEach((x) => x.classList.toggle("active", x === b));
        draw();
      }),
    );
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     7. SUPPORT VECTOR REGRESSION: the ε-tube
  ========================================================= */
  (function () {
    if (!$("svrPlot")) return;
    const r = S.rng(12), X = [], y = [];
    for (let i = 0; i < 50; i++) {
      const x = -3 + (6 * (i + r())) / 50;
      X.push([x]);
      y.push(Math.sin(1.3 * x) + 0.25 * S.gauss(r) + 0.5);
    }
    const eS = $("svrE"), cS = $("svrC"), gS = $("svrG");
    const grid = Array.from({ length: 161 }, (_, i) => -3.2 + (6.4 * i) / 160);
    function draw() {
      const t = PT(), eps = +eS.value, C = 10 ** +cS.value, g = 10 ** +gS.value;
      $("svrEVal").textContent = eps.toFixed(2);
      $("svrCVal").textContent = C < 1 ? C.toPrecision(2) : C.toFixed(C < 10 ? 1 : 0);
      $("svrGVal").textContent = g.toPrecision(2);
      const m = S.svr(X, y, C, eps, { type: "rbf", gamma: g });
      const f = grid.map((x) => m.predict([x]));
      const sv = m.beta.map((b, i) => i).filter((i) => Math.abs(m.beta[i]) > 1e-8);
      Plotly.react("svrPlot", [
        { x: grid, y: f.map((v) => v + eps), mode: "lines", line: { width: 0 }, hoverinfo: "skip", showlegend: false },
        { x: grid, y: f.map((v) => v - eps), mode: "lines", line: { width: 0 }, fill: "tonexty", fillcolor: "rgba(167,139,250,0.18)", name: "ε-tube (no loss inside)", hoverinfo: "skip" },
        { x: grid, y: f, mode: "lines", name: "SVR fit f(x)", line: { color: "#a78bfa", width: 3 } },
        { x: X.map((p) => p[0]), y, mode: "markers", name: "data", marker: { size: 7, color: CN } },
        { x: sv.map((i) => X[i][0]), y: sv.map((i) => y[i]), mode: "markers", name: `support vectors (${sv.length})`, hoverinfo: "skip", marker: { symbol: "circle-open", size: 15, color: "#fbbf24", line: { width: 2.5, color: "#fbbf24" } } },
      ], {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 45, r: 10, t: 10, b: 42 },
        xaxis: { title: "x", range: [-3.2, 3.2], gridcolor: t.grid }, yaxis: { title: "y", range: [-1.2, 2.2], gridcolor: t.grid },
        legend: { orientation: "h", y: -0.2 },
      }, cfg);
      $("svrSV").textContent = `${sv.length} / ${X.length}`;
    }
    const redraw = throttled(draw);
    [eS, cS, gS].forEach((s) => s.addEventListener("input", redraw));
    window.onRetheme.push(draw);
    draw();
  })();
  /* =========================================================
     DISTANCE FROM A POINT TO THE HYPERPLANE: d = f(x)/‖β‖
  ========================================================= */
  (function () {
    const host = $("distPlot");
    if (!host) return;
    const ids = ["distX1", "distX2", "distAng", "distLen", "distB0"];
    const arr = (x0, y0, x1, y1, color, width) => ({ x: x1, y: y1, ax: x0, ay: y0, xref: "x", yref: "y", axref: "x", ayref: "y", showarrow: true, arrowhead: 2, arrowwidth: width, arrowcolor: color, text: "" });
    const lab = (x, y, text, color) => ({ x, y, text, showarrow: false, font: { color, size: 14 }, xanchor: "left", yanchor: "bottom" });
    function draw() {
      const t = PT();
      const x = [+$("distX1").value, +$("distX2").value], a = (+$("distAng").value * Math.PI) / 180, L = +$("distLen").value, sh = +$("distB0").value;
      const beta = [L * Math.cos(a), L * Math.sin(a)], b0 = sh * L, n = [Math.cos(a), Math.sin(a)];
      $("distX1Val").textContent = fmt(x[0]); $("distX2Val").textContent = fmt(x[1]);
      $("distAngVal").textContent = `${(+$("distAng").value).toFixed(0)}°`; $("distLenVal").textContent = L.toFixed(2); $("distB0Val").textContent = fmt(sh);
      const f = beta[0] * x[0] + beta[1] * x[1] + b0, d = f / L, x0 = [x[0] - d * n[0], x[1] - d * n[1]];
      const tr = [];
      // level lines f = k, spaced 1/‖β‖ apart
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        const s = seg(beta, b0, k);
        tr.push({ type: "scatter", mode: "lines", x: s.x, y: s.y, line: { color: k > 0 ? CP : CN, width: 1, dash: "dot" }, opacity: 0.6, hoverinfo: "skip", showlegend: k === 1, name: "f = ±1, ±2, ±3" });
      }
      const s0 = seg(beta, b0, 0);
      tr.push({ type: "scatter", mode: "lines", x: s0.x, y: s0.y, name: "hyperplane f(x) = 0", line: { color: t.fg, width: 3 } });
      tr.push({ type: "scatter", mode: "lines", x: [x0[0], x[0]], y: [x0[1], x[1]], name: "d = f(x)/‖β‖", line: { color: t.amber, width: 3, dash: "dash" } });
      tr.push({ type: "scatter", mode: "markers", x: [x0[0]], y: [x0[1]], name: "foot x₀ (f = 0)", marker: { size: 10, color: t.bg, line: { color: t.fg, width: 2 } } });
      tr.push({ type: "scatter", mode: "markers", x: [x[0]], y: [x[1]], name: "point x", marker: { size: 13, color: d >= 0 ? CP : CN, line: { color: t.fg, width: 1.5 } } });
      const ann = [
        arr(x0[0], x0[1], x0[0] + n[0], x0[1] + n[1], "#4ade80", 3.5), lab(x0[0] + n[0], x0[1] + n[1], "n = β/‖β‖", "#4ade80"),
        lab((x0[0] + x[0]) / 2, (x0[1] + x[1]) / 2, `d = ${fmt(d)}`, t.amber),
      ];
      Plotly.react(host, tr, plane(t, { height: 460, annotations: ann, legend: { orientation: "h", y: -0.2 } }), cfg);
      $("distOut").textContent = `f(x) = β·x + β₀ = ${fmt(f)}. ‖β‖ = ${L.toFixed(2)}, so d = f(x)/‖β‖ = ${fmt(d)}: the point is ${Math.abs(d).toFixed(2)} from the hyperplane, on the ${d >= 0 ? "+1 side (the side β points to)" : "−1 side"}. Its foot is x₀ = (${fmt(x0[0])}, ${fmt(x0[1])}), where f(x₀) = ${fmt(beta[0] * x0[0] + beta[1] * x0[1] + b0, 3)}.`;
    }
    ids.forEach((id) => $(id).addEventListener("input", draw));
    draw();
    window.onRetheme.push(draw);
  })();
  /* =========================================================
     LAGRANGIAN GAME IN ONE VARIABLE: min ½w² s.t. w ≥ c
  ========================================================= */
  (function () {
    const host = $("lgPrimal");
    if (!host) return;
    let c = 1;
    const W = Array.from({ length: 121 }, (_, i) => -2 + (4.5 * i) / 120);
    const A = Array.from({ length: 101 }, (_, i) => (2.5 * i) / 100);
    const L = (w, a) => 0.5 * w * w - a * (w - c);
    const lay2 = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 10, t: 10, b: 42 }, legend: { orientation: "h", y: -0.25 } }, extra);
    function draw() {
      const t = PT(), a = +$("lgA").value;
      $("lgAVal").textContent = a.toFixed(2);
      const ws = Math.max(c, 0), as = Math.max(c, 0), opt = 0.5 * ws * ws;
      Plotly.react(host, [
        { type: "scatter", mode: "lines", x: W, y: W.map((w) => 0.5 * w * w), name: "objective ½w²", line: { color: "#a78bfa", width: 3 } },
        { type: "scatter", mode: "lines", x: W, y: W.map((w) => L(w, a)), name: `L(w, α = ${a.toFixed(2)})`, line: { color: t.amber, width: 2.5, dash: "dash" } },
        { type: "scatter", mode: "markers", x: [a], y: [L(a, a)], name: "minimizer's best reply w = α", marker: { size: 11, color: t.amber, line: { color: t.fg, width: 1 } } },
        { type: "scatter", mode: "markers", x: [ws], y: [opt], name: "constrained minimum", marker: { size: 15, symbol: "star", color: "#4ade80", line: { color: t.fg, width: 1 } } },
      ], lay2(t, {
        height: 400,
        xaxis: { title: "w", range: [-2, 2.5], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero },
        yaxis: { title: "value", range: [-1, 3], gridcolor: t.grid },
        shapes: [
          { type: "rect", x0: c, x1: 2.5, y0: -1, y1: 3, fillcolor: "rgba(74,222,128,0.10)", line: { width: 0 }, layer: "below" },
          { type: "line", x0: c, x1: c, y0: -1, y1: 3, line: { color: "#4ade80", width: 2 } },
        ],
        annotations: [{ x: c, y: 2.8, text: ` allowed: w ≥ ${c}`, showarrow: false, xanchor: "left", font: { color: "#4ade80" } }],
      }), cfg);
      Plotly.react("lgDual", [
        { type: "scatter", mode: "lines", x: A, y: A.map((x) => -0.5 * x * x + x * c), name: "dual D(α) = min over w of L", line: { color: "#38bdf8", width: 3 } },
        { type: "scatter", mode: "lines", x: [0, 2.5], y: [opt, opt], name: "constrained minimum of ½w²", line: { color: "#4ade80", width: 1.5, dash: "dot" } },
        { type: "scatter", mode: "markers", x: [a], y: [-0.5 * a * a + a * c], name: "current α", marker: { size: 11, color: t.amber, line: { color: t.fg, width: 1 } } },
        { type: "scatter", mode: "markers", x: [as], y: [opt], name: "best price α*", marker: { size: 15, symbol: "star", color: "#4ade80", line: { color: t.fg, width: 1 } } },
      ], lay2(t, {
        height: 400,
        xaxis: { title: "price α", range: [0, 2.5], gridcolor: t.grid },
        yaxis: { title: "D(α)", range: [-2.5, 1], gridcolor: t.grid },
      }), cfg);
      const Z = A.map((x) => W.map((w) => L(w, x)));
      const path = A.map((x) => [x, x]).filter((p) => p[0] <= 2.5);
      Plotly.react("lg3d", [
        { type: "surface", x: W, y: A, z: Z, colorscale: "Viridis", opacity: 0.85, showscale: false, cmin: -2, cmax: 4, hovertemplate: "w=%{x:.2f}<br>α=%{y:.2f}<br>L=%{z:.2f}<extra></extra>", contours: { z: { show: true, size: 0.5, start: -2, end: 4, color: t.fg, width: 1 } } },
        { type: "scatter3d", mode: "lines", x: path.map((p) => p[0]), y: path.map((p) => p[1]), z: path.map((p) => L(p[0], p[1])), line: { color: t.amber, width: 7 }, name: "best replies w = α" },
        { type: "scatter3d", mode: "markers", x: [a], y: [a], z: [L(a, a)], marker: { size: 6, color: t.amber, line: { color: t.fg, width: 1 } }, name: "current α" },
        { type: "scatter3d", mode: "markers", x: [ws], y: [as], z: [opt], marker: { size: 7, color: "#4ade80", symbol: "diamond" }, name: "saddle point" },
      ], lay2(t, {
        height: 440, uirevision: "lg", margin: { l: 0, r: 0, t: 0, b: 0 }, legend: { orientation: "h", y: 0 },
        scene: {
          xaxis: { title: "w (minimizer)", gridcolor: t.grid, color: t.fg }, yaxis: { title: "α (maximizer)", gridcolor: t.grid, color: t.fg }, zaxis: { title: "L", range: [-2.5, 4], gridcolor: t.grid, color: t.fg },
          camera: { eye: { x: 1.7, y: -1.5, z: 0.9 } },
        },
      }), cfg);
      const w = a, dv = -0.5 * a * a + a * c;
      let txt = `At price α = ${a.toFixed(2)}, the minimizer's best reply is w = ${w.toFixed(2)}, worth D(α) = ${dv.toFixed(2)}. `;
      if (c > 0) {
        txt += Math.abs(a - c) < 0.026
          ? `This is the saddle point: w = ${c} sits exactly on the edge of the allowed region, and D(α) has reached its peak, ${opt.toFixed(2)}, equal to the constrained minimum. The constraint is active and its price is positive.`
          : a < c
          ? `That breaks the constraint (w < ${c}), so the maximizer gains by raising the price.`
          : `That overshoots into the allowed region with room to spare, and D(α) has started to fall: the price is too high.`;
      } else {
        txt += a < 0.026
          ? `With α = 0 the best reply w = 0 already satisfies w ≥ ${c}: the constraint is inactive, its best price is 0, and the minimum is the unconstrained one.`
          : `Any positive price only lowers D(α), because the unconstrained minimum w = 0 already satisfies the constraint. The best price is α* = 0.`;
      }
      $("lgOut").textContent = txt;
    }
    $("lgA").addEventListener("input", draw);
    document.querySelectorAll("[data-lgc]").forEach((b) =>
      b.addEventListener("click", () => {
        c = +b.dataset.lgc;
        document.querySelectorAll("[data-lgc]").forEach((x) => x.classList.toggle("active", x === b));
        draw();
      }),
    );
    draw();
    window.onRetheme.push(draw);
  })();
})();
