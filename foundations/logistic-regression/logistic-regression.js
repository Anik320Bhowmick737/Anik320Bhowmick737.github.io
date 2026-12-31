/* =========================================================
   LOGISTIC REGRESSION: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const sig = (z) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));
  const C0 = "#38bdf8"; // class 0
  const C1 = "#f43f5e"; // class 1
  const fmt = (v, d = 2) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);

  /* ---------- small numerics ---------- */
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
  // solve A x = b (Gaussian elimination, partial pivoting)
  function solve(A, b) {
    const n = b.length;
    const M = A.map((row, i) => [...row, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const m = M[r][c] / M[c][c];
        for (let k = c; k <= n; k++) M[r][k] -= m * M[c][k];
      }
    }
    return M.map((row, i) => row[n] / row[i]);
  }
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  function loglik(X, y, beta) {
    return X.reduce((s, x, i) => {
      const eta = dot(x, beta);
      // y·η − log(1 + e^η), computed stably
      const l1p = eta > 0 ? eta + Math.log1p(Math.exp(-eta)) : Math.log1p(Math.exp(eta));
      return s + y[i] * eta - l1p;
    }, 0);
  }
  // one Newton / IRLS step, optional L2 penalty lam on all but the intercept
  function newtonStep(X, y, beta, lam = 0) {
    const d = beta.length;
    const H = Array.from({ length: d }, () => Array(d).fill(0));
    const g = Array(d).fill(0);
    X.forEach((x, i) => {
      const p = sig(dot(x, beta));
      const w = Math.max(p * (1 - p), 1e-10);
      for (let a = 0; a < d; a++) {
        g[a] += x[a] * (y[i] - p);
        for (let b = 0; b < d; b++) H[a][b] += w * x[a] * x[b];
      }
    });
    for (let a = 1; a < d; a++) {
      g[a] -= 2 * lam * beta[a];
      H[a][a] += 2 * lam;
    }
    const step = solve(H, g);
    return beta.map((b, a) => b + step[a]);
  }
  function fitIRLS(X, y, lam = 0, iters = 25) {
    let beta = Array(X[0].length).fill(0);
    for (let k = 0; k < iters; k++) beta = newtonStep(X, y, beta, lam);
    return beta;
  }
  function ols1D(xs, ys) {
    const n = xs.length;
    const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0;
    xs.forEach((x, i) => {
      sxy += (x - mx) * (ys[i] - my);
      sxx += (x - mx) ** 2;
    });
    const m = sxy / sxx;
    return [my - m * mx, m];
  }

  const baseLayout = (extra) => {
    const t = PT();
    return Object.assign(
      {
        paper_bgcolor: t.bg,
        plot_bgcolor: t.bg,
        font: { color: t.fg },
        margin: { l: 50, r: 12, t: 10, b: 42 },
        legend: { orientation: "h", y: -0.22 },
      },
      extra,
    );
  };
  const cfg = { responsive: true, displayModeBar: false };

  // smoothly move a parameter vector from `from` to `to` (ease-in-out)
  function tween(from, to, dur, onFrame, done) {
    const t0 = performance.now();
    let id;
    function frame(now) {
      const u = Math.min((now - t0) / dur, 1);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      onFrame(from.map((b, i) => b + (to[i] - b) * e), e);
      if (u < 1) id = requestAnimationFrame(frame);
      else if (done) done();
    }
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }

  /* ---------- shared 1D data: "hours studied" vs pass/fail ---------- */
  const DATA1D = (() => {
    const r = rng(11), xs = [], ys = [];
    for (let i = 0; i < 34; i++) {
      const x = 0.5 + (9 * (i + r())) / 34;
      xs.push(+x.toFixed(2));
      ys.push(r() < sig(-5 + 1.0 * x) ? 1 : 0);
    }
    return { xs, ys };
  })();
  const X1D = (xs) => xs.map((x) => [1, x]);

  /* =========================================================
     1. WHY NOT LINEAR REGRESSION?
  ========================================================= */
  (function () {
    if (!$("lrVsLogit")) return;
    let extreme = false;
    const EXTRA = { xs: [16, 17, 18, 19, 20], ys: [1, 1, 1, 1, 1] };

    function draw() {
      const xs = extreme ? DATA1D.xs.concat(EXTRA.xs) : DATA1D.xs;
      const ys = extreme ? DATA1D.ys.concat(EXTRA.ys) : DATA1D.ys;
      const ols = ols1D(xs, ys);
      const lg = fitIRLS(X1D(xs), ys);
      const grid = Array.from({ length: 221 }, (_, i) => i * 0.1);
      const thrOLS = (0.5 - ols[0]) / ols[1];
      const thrLog = -lg[0] / lg[1];
      const t = PT();

      Plotly.react(
        "lrVsLogit",
        [
          {
            x: xs.filter((_, i) => ys[i] === 0), y: ys.filter((v) => v === 0),
            mode: "markers", name: "fail (y = 0)", marker: { size: 9, color: C0 },
          },
          {
            x: xs.filter((_, i) => ys[i] === 1), y: ys.filter((v) => v === 1),
            mode: "markers", name: "pass (y = 1)", marker: { size: 9, color: C1 },
          },
          {
            x: grid, y: grid.map((x) => ols[0] + ols[1] * x), mode: "lines",
            name: "linear regression", line: { color: t.amber, width: 2.5 },
          },
          {
            x: grid, y: grid.map((x) => sig(lg[0] + lg[1] * x)), mode: "lines",
            name: "logistic regression", line: { color: "#a78bfa", width: 3 },
          },
          // ring the original students each model gets wrong
          ...[
            [thrOLS, t.amber, 17, "linear gets wrong"],
            [thrLog, "#a78bfa", 25, "logistic gets wrong"],
          ].map(([cut, col, size, name]) => {
            const idx = DATA1D.xs.map((x, i) => i).filter((i) => (DATA1D.xs[i] >= cut ? 1 : 0) !== DATA1D.ys[i]);
            return {
              x: idx.map((i) => DATA1D.xs[i]), y: idx.map((i) => DATA1D.ys[i]),
              mode: "markers", name, hoverinfo: "skip",
              marker: { symbol: "circle-open", size, color: col, line: { width: 2.5, color: col } },
            };
          }),
          {
            x: [thrOLS, thrOLS], y: [-0.4, 1.4], mode: "lines", name: "linear: 0.5 cut-off",
            line: { color: t.amber, dash: "dot", width: 1.5 },
          },
          {
            x: [thrLog, thrLog], y: [-0.4, 1.4], mode: "lines", name: "logistic: 0.5 cut-off",
            line: { color: "#a78bfa", dash: "dot", width: 1.5 },
          },
        ],
        baseLayout({
          shapes: [
            { type: "rect", xref: "paper", x0: 0, x1: 1, y0: 1, y1: 1.4, fillcolor: "rgba(239,68,68,0.08)", line: { width: 0 } },
            { type: "rect", xref: "paper", x0: 0, x1: 1, y0: -0.4, y1: 0, fillcolor: "rgba(239,68,68,0.08)", line: { width: 0 } },
          ],
          xaxis: { title: "hours studied", range: [0, 21], gridcolor: t.grid },
          yaxis: { title: "P(pass)", range: [-0.4, 1.4], gridcolor: t.grid },
        }),
        cfg,
      );
      $("lvlThrOLS").textContent = thrOLS.toFixed(2);
      $("lvlThrLog").textContent = thrLog.toFixed(2);
      // errors among the original students only
      const wrong = (cut) => DATA1D.xs.filter((x, i) => (x >= cut ? 1 : 0) !== DATA1D.ys[i]).length;
      $("lvlMisOLS").textContent = `${wrong(thrOLS)} / ${DATA1D.xs.length}`;
      $("lvlMisLog").textContent = `${wrong(thrLog)} / ${DATA1D.xs.length}`;
    }
    $("lvlExtreme").onclick = () => {
      extreme = !extreme;
      $("lvlExtreme").classList.toggle("active", extreme);
      $("lvlExtreme").textContent = extreme ? "Remove the 5 keen students" : "Add 5 students who studied 16–20 h";
      draw();
    };
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. ODDS & LOG-ODDS: sigmoid lab
  ========================================================= */
  (function () {
    if (!$("sigProb")) return;
    const X = X1D(DATA1D.xs), y = DATA1D.ys;
    const mle = fitIRLS(X, y);
    const b0 = $("sigB0"), b1 = $("sigB1");

    function draw() {
      const B = [+b0.value, +b1.value];
      $("sigB0Val").textContent = fmt(B[0]);
      $("sigB1Val").textContent = fmt(B[1]);
      $("sigLL").textContent = fmt(loglik(X, y, B));
      $("sigOR").textContent = Math.exp(B[1]).toFixed(2);
      const t = PT();
      const grid = Array.from({ length: 121 }, (_, i) => i * 0.1);
      const cut = B[1] !== 0 ? -B[0] / B[1] : null;

      Plotly.react(
        "sigProb",
        [
          {
            x: DATA1D.xs, y: DATA1D.ys, mode: "markers", name: "data",
            marker: { size: 8, color: DATA1D.ys.map((v) => (v ? C1 : C0)) },
          },
          {
            x: grid, y: grid.map((x) => sig(B[0] + B[1] * x)), mode: "lines",
            name: "p(x) = σ(β₀ + β₁x)", line: { color: "#a78bfa", width: 3 },
          },
          {
            x: cut !== null ? [cut, cut] : [], y: [-0.05, 1.05], mode: "lines", name: "p = 0.5",
            line: { color: t.amber, dash: "dot", width: 1.5 },
          },
        ],
        baseLayout({
          xaxis: { title: "hours studied (x)", range: [0, 12], gridcolor: t.grid },
          yaxis: { title: "probability scale", range: [-0.05, 1.05], gridcolor: t.grid },
        }),
        cfg,
      );
      Plotly.react(
        "sigLogit",
        [
          {
            x: grid, y: grid.map((x) => B[0] + B[1] * x), mode: "lines",
            name: "log-odds = β₀ + β₁x", line: { color: "#4ade80", width: 3 },
          },
          {
            x: [0, 12], y: [0, 0], mode: "lines", name: "log-odds = 0  ⇔  p = 0.5",
            line: { color: t.amber, dash: "dot", width: 1.5 },
          },
        ],
        baseLayout({
          xaxis: { title: "hours studied (x)", range: [0, 12], gridcolor: t.grid },
          yaxis: { title: "log-odds scale", range: [-8, 8], gridcolor: t.grid, zerolinecolor: t.zero },
        }),
        cfg,
      );
    }
    [b0, b1].forEach((s) => s.addEventListener("input", draw));
    $("sigFit").onclick = () => {
      b0.value = mle[0].toFixed(2);
      b1.value = mle[1].toFixed(2);
      draw();
    };
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. GEOMETRY: 2D decision boundary
  ========================================================= */
  const DATA2D = (() => {
    const r = rng(5), pts = [], ys = [];
    for (let i = 0; i < 45; i++) {
      pts.push([-1.0 + 1.0 * gauss(r), -0.6 + 1.0 * gauss(r)]);
      ys.push(0);
      pts.push([1.0 + 1.0 * gauss(r), 0.8 + 1.0 * gauss(r)]);
      ys.push(1);
    }
    return { pts, ys };
  })();

  (function () {
    if (!$("bound2d")) return;
    const X = DATA2D.pts.map((p) => [1, p[0], p[1]]), y = DATA2D.ys;
    const mle = fitIRLS(X, y);
    const th = $("bdTheta"), st = $("bdSteep"), of = $("bdOff");
    const G = Array.from({ length: 61 }, (_, i) => -4 + (8 * i) / 60);

    function beta() {
      const a = (+th.value * Math.PI) / 180, s = +st.value;
      // the shift slider is the boundary's offset in distance units (β₀/‖β‖),
      // so changing the steepness never moves the boundary
      return [+of.value * s, s * Math.cos(a), s * Math.sin(a)];
    }
    function draw() {
      const B = beta(), t = PT();
      $("bdThetaVal").textContent = `${th.value}°`;
      $("bdSteepVal").textContent = (+st.value).toFixed(2);
      $("bdOffVal").textContent = fmt(+of.value);
      $("bdBeta").textContent = `β₀ = ${fmt(B[0])}, β₁ = ${fmt(B[1])}, β₂ = ${fmt(B[2])}`;
      $("bdLL").textContent = fmt(loglik(X, y, B));
      const acc = X.filter((x, i) => (dot(x, B) >= 0 ? 1 : 0) === y[i]).length / X.length;
      $("bdAcc").textContent = `${(100 * acc).toFixed(0)}%`;

      const Z = G.map((yy) => G.map((xx) => sig(B[0] + B[1] * xx + B[2] * yy)));
      // boundary line β₀ + β₁x + β₂y = 0
      let bx = [], by = [];
      if (Math.abs(B[2]) > 1e-6) {
        bx = [-4, 4];
        by = bx.map((x) => -(B[0] + B[1] * x) / B[2]);
      } else if (Math.abs(B[1]) > 1e-6) {
        bx = [-B[0] / B[1], -B[0] / B[1]];
        by = [-4, 4];
      }
      // arrow along β, starting on the boundary at the point closest to the origin
      const nb = Math.max(Math.hypot(B[1], B[2]), 1e-9);
      const u = [B[1] / nb, B[2] / nb];
      const base = [(-B[0] * B[1]) / (nb * nb), (-B[0] * B[2]) / (nb * nb)];
      const arrow = { x0: base[0], y0: base[1], x1: base[0] + 1.3 * u[0], y1: base[1] + 1.3 * u[1] };
      const mid = t.bg === "#ffffff" ? "rgba(255,255,255,0)" : "rgba(17,24,39,0)";
      Plotly.react(
        "bound2d",
        [
          {
            type: "heatmap", x: G, y: G, z: Z, zmin: 0, zmax: 1, showscale: true,
            colorscale: [[0, "rgba(56,189,248,0.55)"], [0.5, mid], [1, "rgba(244,63,94,0.55)"]],
            colorbar: { title: { text: "p(class 1)", side: "right" }, thickness: 12, len: 0.8 },
            hovertemplate: "x₁=%{x:.2f}<br>x₂=%{y:.2f}<br>p=%{z:.2f}<extra></extra>",
          },
          {
            x: DATA2D.pts.filter((_, i) => !y[i]).map((p) => p[0]),
            y: DATA2D.pts.filter((_, i) => !y[i]).map((p) => p[1]),
            mode: "markers", name: "class 0", marker: { size: 7, color: C0, line: { color: t.bg, width: 1 } },
          },
          {
            x: DATA2D.pts.filter((_, i) => y[i]).map((p) => p[0]),
            y: DATA2D.pts.filter((_, i) => y[i]).map((p) => p[1]),
            mode: "markers", name: "class 1", marker: { size: 7, color: C1, line: { color: t.bg, width: 1 } },
          },
          {
            x: bx, y: by, mode: "lines", name: "boundary: β₀ + βᵀx = 0",
            line: { color: t.fg, width: 2.5 },
          },
          {
            // shaft only (legend entry); the head is a rotating annotation below
            x: [arrow.x0, arrow.x1], y: [arrow.y0, arrow.y1], mode: "lines",
            name: "β (perpendicular to boundary)", line: { color: "#4ade80", width: 3 },
          },
        ],
        baseLayout({
          xaxis: { title: "x₁", range: [-4, 4], gridcolor: t.grid, zeroline: false },
          yaxis: { title: "x₂", range: [-4, 4], gridcolor: t.grid, zeroline: false, scaleanchor: "x", scaleratio: 1 },
          margin: { l: 45, r: 10, t: 10, b: 42 },
          annotations: [{
            x: arrow.x1, y: arrow.y1, ax: arrow.x0, ay: arrow.y0,
            xref: "x", yref: "y", axref: "x", ayref: "y",
            showarrow: true, arrowhead: 2, arrowsize: 1.2, arrowwidth: 3,
            arrowcolor: "#4ade80", text: "",
          }],
        }),
        cfg,
      );
    }
    // 3-D view of the same model: the probability surface, the points at height 0 or 1,
    // and the S-curve read along β (signed distance from the boundary)
    const G3 = Array.from({ length: 41 }, (_, i) => -4 + (8 * i) / 40);
    function draw3d(B, t) {
      if (!$("bound3d")) return;
      const nb = Math.max(Math.hypot(B[1], B[2]), 1e-9);
      const Z = G3.map((yy) => G3.map((xx) => sig(B[0] + B[1] * xx + B[2] * yy)));
      const cls = (k) => DATA2D.pts.filter((_, i) => y[i] === k);
      const pts3 = (k, col, name) => ({
        type: "scatter3d", mode: "markers", name,
        x: cls(k).map((p) => p[0]), y: cls(k).map((p) => p[1]), z: cls(k).map(() => k),
        marker: { size: 3.5, color: col, line: { color: t.bg, width: 0.5 } },
        hovertemplate: `${name}<br>x₁=%{x:.2f}<br>x₂=%{y:.2f}<extra></extra>`,
      });
      // the boundary drawn on the surface at height ½
      const bnd = [];
      const u = [B[1] / nb, B[2] / nb], base = [(-B[0] * B[1]) / (nb * nb), (-B[0] * B[2]) / (nb * nb)];
      for (let s = -8; s <= 8; s += 0.1) {
        const px = base[0] - s * u[1], py = base[1] + s * u[0];
        if (Math.abs(px) <= 4 && Math.abs(py) <= 4) bnd.push([px, py]);
      }
      Plotly.react("bound3d", [
        { type: "surface", x: G3, y: G3, z: Z, cmin: 0, cmax: 1, opacity: 0.85, showscale: false,
          colorscale: [[0, "#38bdf8"], [0.5, t.bg === "#ffffff" ? "#f8fafc" : "#334155"], [1, "#f43f5e"]],
          contours: { z: { show: true, start: 0.1, end: 0.9, size: 0.1, color: t.fg, width: 1 } },
          hovertemplate: "x₁=%{x:.2f}<br>x₂=%{y:.2f}<br>p=%{z:.2f}<extra></extra>", name: "p(class 1)" },
        pts3(0, C0, "class 0 (height 0)"), pts3(1, C1, "class 1 (height 1)"),
        { type: "scatter3d", mode: "lines", name: "boundary (p = ½)", x: bnd.map((p) => p[0]), y: bnd.map((p) => p[1]), z: bnd.map(() => 0.5),
          line: { color: t.fg, width: 6 }, hoverinfo: "skip" },
      ], baseLayout({
        height: 480, uirevision: "bd3d", margin: { l: 0, r: 0, t: 0, b: 0 },
        legend: { orientation: "h", y: 0 },
        scene: {
          xaxis: { title: "x₁", range: [-4, 4], gridcolor: t.grid, color: t.fg },
          yaxis: { title: "x₂", range: [-4, 4], gridcolor: t.grid, color: t.fg },
          zaxis: { title: "p", range: [0, 1], gridcolor: t.grid, color: t.fg },
          aspectratio: { x: 1, y: 1, z: 0.7 },
          camera: { eye: { x: 1.5, y: -1.6, z: 0.9 } },
        },
      }), cfg);

      // the same surface read along β: p against signed distance d from the boundary
      const ds = Array.from({ length: 161 }, (_, i) => -4 + (8 * i) / 160);
      const r = rng(5);
      const dist = DATA2D.pts.map((p) => (B[0] + B[1] * p[0] + B[2] * p[1]) / nb);
      const jit = DATA2D.pts.map(() => 0.04 * (r() - 0.5));
      const side = (k, col, name) => ({
        type: "scatter", mode: "markers", name,
        x: dist.filter((_, i) => y[i] === k), y: jit.filter((_, i) => y[i] === k).map((v) => k + v),
        marker: { size: 6, color: col, opacity: 0.8, line: { color: t.bg, width: 1 } }, hoverinfo: "skip",
      });
      Plotly.react("boundS", [
        { type: "scatter", mode: "lines", name: "p = σ(‖β‖·d)", x: ds, y: ds.map((d) => sig(nb * d)), line: { color: "#a78bfa", width: 3.5 } },
        { type: "scatter", mode: "lines", name: `tangent at the boundary (slope ‖β‖/4 = ${(nb / 4).toFixed(2)})`,
          // spans p from 0 to 1: d = ±2/‖β‖, clipped to the chart
          x: [-1, 1].map((k) => Math.max(-4, Math.min(4, (2 * k) / nb))),
          y: [-1, 1].map((k) => 0.5 + (nb / 4) * Math.max(-4, Math.min(4, (2 * k) / nb))),
          line: { color: t.amber, width: 2, dash: "dash" } },
        side(0, C0, "class 0"), side(1, C1, "class 1"),
      ], baseLayout({
        height: 380, showlegend: true, legend: { orientation: "h", y: -0.3 },
        xaxis: { title: "signed distance d from the boundary (along β)", range: [-4, 4], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero },
        yaxis: { title: "p(class 1)", range: [-0.08, 1.08], gridcolor: t.grid },
      }), cfg);
    }
    const drawAll = () => { draw(); draw3d(beta(), PT()); };
    [th, st, of].forEach((s) => s.addEventListener("input", drawAll));
    $("bdFit").onclick = () => {
      let a = (Math.atan2(mle[2], mle[1]) * 180) / Math.PI;
      if (a < 0) a += 360;
      th.value = Math.round(a);
      st.value = Math.hypot(mle[1], mle[2]).toFixed(2);
      of.value = (mle[0] / Math.hypot(mle[1], mle[2])).toFixed(2);
      drawAll();
    };
    window.onRetheme.push(drawAll);
    drawAll();
  })();

  /* =========================================================
     4. IRLS: Newton's method, one step at a time
  ========================================================= */
  (function () {
    if (!$("irlsFit")) return;
    const X = X1D(DATA1D.xs), y = DATA1D.ys;
    const STEP_MS = 700, PAUSE_MS = 280, MAXSTEPS = 7;
    let history, playing = false, busy = false, cancel = null;

    function setLabel() {
      $("irlsPlay").textContent = playing ? "❚❚ Pause" : "▶ Play";
    }
    function reset() {
      if (cancel) cancel();
      busy = false;
      playing = false;
      setLabel();
      history = [[0, 0]];
      render(history[0], null);
    }
    function step() {
      if (busy) return;
      const last = history[history.length - 1];
      const nb = newtonStep(X, y, last);
      if (Math.hypot(nb[0] - last[0], nb[1] - last[1]) < 1e-7 || history.length > MAXSTEPS) {
        playing = false;
        setLabel();
        return;
      }
      busy = true;
      cancel = tween(last, nb, STEP_MS, (B, u) => render(B, u), () => {
        history.push(nb);
        busy = false;
        render(nb, null);
        if (playing) setTimeout(() => playing && step(), PAUSE_MS);
      });
    }
    // B = parameters being shown; u = progress of the current step (null when settled)
    function render(B, u) {
      const t = PT();
      const animating = u !== null;
      const ghosts = animating ? history : history.slice(0, -1);
      const k = animating ? history.length : history.length - 1;
      const grid = Array.from({ length: 121 }, (_, i) => i * 0.1);
      const tr = [];
      ghosts.forEach((h, i) => {
        tr.push({
          x: grid, y: grid.map((x) => sig(h[0] + h[1] * x)), mode: "lines",
          line: { color: "rgba(167,139,250,0.3)", width: 1.5 }, hoverinfo: "skip",
          showlegend: i === 0, name: "earlier iterations",
        });
      });
      const p = X.map((x) => sig(dot(x, B)));
      tr.push({
        x: DATA1D.xs, y: DATA1D.ys, mode: "markers", name: "data (size = weight p(1−p))",
        marker: {
          size: p.map((pi) => 4 + 56 * pi * (1 - pi)),
          color: DATA1D.ys.map((v) => (v ? C1 : C0)),
          line: { color: t.fg, width: 0.5 },
        },
      });
      tr.push({
        x: grid, y: grid.map((x) => sig(B[0] + B[1] * x)), mode: "lines",
        name: `iteration ${k}`, line: { color: "#a78bfa", width: 3 },
      });
      Plotly.react(
        "irlsFit", tr,
        baseLayout({
          xaxis: { title: "hours studied (x)", range: [0, 12], gridcolor: t.grid },
          yaxis: { title: "p(x)", range: [-0.08, 1.08], gridcolor: t.grid },
        }),
        cfg,
      );
      const xsLL = history.map((_, i) => i);
      const ysLL = history.map((h) => loglik(X, y, h));
      if (animating) {
        xsLL.push(history.length - 1 + u);
        ysLL.push(loglik(X, y, B));
      }
      Plotly.react(
        "irlsLL",
        [{
          x: xsLL, y: ysLL, mode: "lines+markers", name: "log-likelihood ℓ(β)",
          line: { color: "#4ade80", width: 2.5 },
          marker: { size: xsLL.map((x) => (Number.isInteger(x) ? 8 : 0)) },
        }],
        baseLayout({
          xaxis: { title: "iteration", dtick: 1, range: [-0.3, MAXSTEPS - 0.7], gridcolor: t.grid },
          yaxis: { title: "ℓ(β)", range: [-25, -10], gridcolor: t.grid },
        }),
        cfg,
      );
      $("irlsIter").textContent = k;
      $("irlsBeta").textContent = `β₀ = ${fmt(B[0], 3)}, β₁ = ${fmt(B[1], 3)}`;
      $("irlsLLv").textContent = fmt(loglik(X, y, B), 4);
    }
    $("irlsStep").onclick = () => {
      playing = false;
      setLabel();
      step();
    };
    $("irlsReset").onclick = reset;
    $("irlsPlay").onclick = () => {
      if (playing) {
        playing = false; // the current step finishes, then it stops
        setLabel();
        return;
      }
      if (history.length > MAXSTEPS - 1 && !busy) reset();
      playing = true;
      setLabel();
      step();
    };
    window.onRetheme.push(() => render(history[history.length - 1], null));
    reset();
  })();

  /* =========================================================
     5. PERFECT SEPARATION: the MLE runs away
  ========================================================= */
  (function () {
    if (!$("sepFit")) return;
    const xs = [1, 1.6, 2.2, 2.9, 3.4, 4.0, 6.0, 6.5, 7.1, 7.8, 8.4, 9.0];
    const ys = xs.map((x) => (x > 5 ? 1 : 0));
    const X = X1D(xs);
    let beta, it, hist, lam = 0;

    const MAXIT = 25, STEP_MS = 320;
    let playing = false, cancel = null;
    function reset() {
      if (cancel) cancel();
      playing = false;
      beta = [0, 0];
      it = 0;
      hist = [[0, 0]];
      stop();
      draw();
    }
    function stop() {
      playing = false;
      $("sepPlay").textContent = "▶ Run Newton / IRLS";
    }
    function tick() {
      if (!playing) return;
      if (it >= MAXIT) return stop();
      const from = beta.slice(), to = newtonStep(X, ys, beta, lam);
      cancel = tween(from, to, STEP_MS, (B, u) => {
        beta = B;
        draw(it + u);
      }, () => {
        beta = to;
        it++;
        hist.push([it, beta[1]]);
        draw();
        tick();
      });
    }
    function draw(partialIt) {
      const t = PT();
      const grid = Array.from({ length: 201 }, (_, i) => i * 0.05);
      const path = partialIt === undefined ? hist : hist.concat([[partialIt, beta[1]]]);
      Plotly.react(
        "sepFit",
        [
          { x: xs, y: ys, mode: "markers", name: "data", marker: { size: 10, color: ys.map((v) => (v ? C1 : C0)) } },
          {
            x: grid, y: grid.map((x) => sig(beta[0] + beta[1] * x)), mode: "lines",
            name: "fitted p(x)", line: { color: "#a78bfa", width: 3 },
          },
        ],
        baseLayout({
          xaxis: { title: "x", range: [0, 10], gridcolor: t.grid },
          yaxis: { title: "p(x)", range: [-0.08, 1.08], gridcolor: t.grid },
        }),
        cfg,
      );
      Plotly.react(
        "sepPath",
        [{
          x: path.map((h) => h[0]), y: path.map((h) => h[1]), mode: "lines+markers", name: "slope β₁",
          line: { color: t.amber, width: 2.5 },
          marker: { size: path.map((h) => (Number.isInteger(h[0]) ? 6 : 0)) },
        }],
        baseLayout({
          xaxis: { title: "Newton / IRLS iteration", range: [-0.5, MAXIT + 0.5], gridcolor: t.grid },
          yaxis: { title: "β₁", range: [0, 22], gridcolor: t.grid },
        }),
        cfg,
      );
      $("sepB1").textContent = fmt(beta[1]);
      $("sepLL").textContent = fmt(loglik(X, ys, beta), 4);
      $("sepIt").textContent = it;
    }
    $("sepPlay").onclick = () => {
      if (playing) return stop(); // finishes the current step, then stops
      if (it >= MAXIT) reset();
      playing = true;
      $("sepPlay").textContent = "❚❚ Pause";
      tick();
    };
    $("sepReset").onclick = reset;
    $("sepRidge").onclick = () => {
      lam = lam ? 0 : 0.05;
      $("sepRidge").classList.toggle("active", !!lam);
      $("sepRidge").textContent = lam ? "L2 penalty: on (λ = 0.05)" : "L2 penalty: off";
      reset();
    };
    window.onRetheme.push(draw);
    reset();
  })();
  /* =========================================================
     NEWTON IN 1-D: the parabola q(β) at the current guess, and its top
  ========================================================= */
  (function () {
    const host = $("nwPlot");
    if (!host) return;
    // one feature, no intercept: 40 points drawn with true β = 1.5
    const r = rng(12), X = [], Y = [];
    for (let i = 0; i < 40; i++) { const x = -2 + 4 * r(); X.push(x); Y.push(r() < sig(1.5 * x) ? 1 : 0); }
    const ll = (b) => X.reduce((s, x, i) => s + Y[i] * b * x - (b * x > 0 ? b * x + Math.log1p(Math.exp(-b * x)) : Math.log1p(Math.exp(b * x))), 0);
    const der = (b) => { let g = 0, h = 0; X.forEach((x, i) => { const p = sig(b * x); g += x * (Y[i] - p); h -= x * x * p * (1 - p); }); return [g, h]; };
    const B = Array.from({ length: 241 }, (_, i) => -3 + (7.5 * i) / 240);
    const LL = B.map(ll);
    const lo = Math.min(...LL) - 2, hi = Math.max(...LL) + 3;
    let path = [];
    const start = $("nwStart");
    function reset() { path = [+start.value]; $("nwStartVal").textContent = fmt(+start.value); draw(); }
    function step() {
      const b = path[path.length - 1];
      if (!Number.isFinite(b) || Math.abs(b) > 50) return false;
      const [g, h] = der(b);
      path.push(b - g / h);
      draw();
      return Math.abs(g / h) > 1e-6 && Math.abs(path[path.length - 1]) <= 50;
    }
    function draw() {
      const t = PT(), b = path[path.length - 1];
      const tr = [{ type: "scatter", mode: "lines", x: B, y: LL, name: "log-likelihood ℓ(β)", line: { color: "#a78bfa", width: 3 } }];
      const inView = Number.isFinite(b) && b >= -3 && b <= 4.5;
      let txt, yTop = hi;
      if (inView) {
        const [g, h] = der(b), f0 = ll(b);
        const q = (x) => f0 + g * (x - b) + 0.5 * h * (x - b) ** 2;
        const top = b - g / h;
        tr.push({ type: "scatter", mode: "lines", x: B, y: B.map(q), name: "parabola q(β) at the current guess", line: { color: t.amber, width: 2, dash: "dash" } });
        tr.push({ type: "scatter", mode: "markers", x: [b], y: [f0], name: "current guess", marker: { size: 12, color: t.amber, line: { color: t.fg, width: 1 } } });
        if (top >= -3 && top <= 4.5) yTop = Math.max(hi, q(top) + 0.08 * (hi - lo)); // keep the parabola's top on the chart
        if (top >= -3 && top <= 4.5) tr.push({ type: "scatter", mode: "markers", x: [top], y: [q(top)], name: "top of the parabola = next guess", marker: { size: 13, symbol: "diamond", color: "#4ade80", line: { color: t.fg, width: 1 } } });
        txt = `Guess ${path.length - 1}: β = ${fmt(b, 3)}, slope ℓ′ = ${fmt(Math.abs(g) < 5e-4 ? 0 : g, 3)}, curvature ℓ″ = ${fmt(h, 2)}. Top of the parabola: β − ℓ′/ℓ″ = ${fmt(top, 3)}.` +
          (Math.abs(g) < 1e-6 ? " The slope is zero: the parabola's top is where we already stand, so we are at the maximum of ℓ." : "") +
          (top < -3 || top > 4.5 ? " Far from the peak the curve is almost flat (tiny curvature), so the parabola is very wide and its top is far off the chart: the step overshoots." : "");
      } else {
        txt = `The guesses have run off to β = ${Number.isFinite(b) ? fmt(b, 1) : "∞"}: starting far out on the flat tail, each parabola overshoots more. This is why IRLS usually starts at β = 0 and practical solvers shrink the step whenever ℓ would go down.`;
      }
      const vis = path.filter((v) => Number.isFinite(v) && v >= -3 && v <= 4.5);
      tr.push({ type: "scatter", mode: "markers", x: vis, y: vis.map(ll), name: "earlier guesses", marker: { size: 7, color: t.fg, opacity: 0.5 }, showlegend: false });
      Plotly.react(host, tr, baseLayout({
        height: 400,
        xaxis: { title: "β", range: [-3, 4.5], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "ℓ(β)", range: [lo, yTop], gridcolor: t.grid },
      }), cfg);
      $("nwOut").textContent = txt;
    }
    let tid = null, nwDone = false;
    const btn = $("nwPlay"), label = btn.textContent;
    const stop = () => { if (tid) clearInterval(tid); tid = null; btn.textContent = label; btn.classList.remove("active"); };
    btn.addEventListener("click", () => {
      if (tid) return stop(); // pause: keeps the place
      if (nwDone) { reset(); nwDone = false; }
      btn.textContent = "❚❚ Pause"; btn.classList.add("active");
      tid = setInterval(() => { if (!step()) { stop(); nwDone = true; } }, 1100);
    });
    $("nwStep").addEventListener("click", () => { stop(); step(); });
    start.addEventListener("input", () => { stop(); reset(); nwDone = false; });
    reset();
    window.onRetheme.push(draw);
    window.__nw = (s, n = 8) => { start.value = s; reset(); for (let k = 0; k < n; k++) if (!step()) break; return path.map((v) => +v.toFixed(4)); };
  })();
})();
