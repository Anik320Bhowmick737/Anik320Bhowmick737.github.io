/* =========================================================
   OPTIMIZATION: interactive figures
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
  const arrow = (x0, y0, x1, y1, color, width = 3) => ({
    x: x1, y: y1, ax: x0, ay: y0, xref: "x", yref: "y", axref: "x", ayref: "y",
    showarrow: true, arrowhead: 2, arrowsize: 1, arrowwidth: width, arrowcolor: color, text: "",
  });
  const contour = (t, X, Y, Z, n = 26, extra = {}) => Object.assign({
    type: "contour", x: X, y: Y, z: Z, showscale: false, ncontours: n, contours: { coloring: "lines" },
    line: { width: 1 }, colorscale: [[0, "#475569"], [1, t.zero]], hoverinfo: "skip", showlegend: false,
  }, extra);

  /* =========================================================
     1. CONVEXITY: chords, and balls rolling downhill
  ========================================================= */
  (function () {
    if (!$("cvxPlot")) return;
    const aS = $("cvA"), bS = $("cvB");
    const F = {
      convex: { f: (x) => Math.log(Math.cosh(x - 0.7)) + 0.15 * x * x, name: "convex: log cosh(x − 0.7) + 0.15x²" },
      bumpy: { f: (x) => 0.06 * x ** 4 - 0.5 * x * x + 0.25 * x + 0.45 * Math.sin(3 * x) + 1.2, name: "non-convex: several valleys" },
    };
    let key = "convex", balls = [];
    const df = (f, x) => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5;
    const XS = linspace(-4, 4, 401);
    function draw() {
      const t = PT(), f = F[key].f, a = +aS.value, b = +bS.value;
      $("cvAVal").textContent = a.toFixed(2);
      $("cvBVal").textContent = b.toFixed(2);
      const ys = XS.map(f), lo = Math.min(a, b), hi = Math.max(a, b);
      // does the chord ever dip below the curve?
      let worst = 0, at = null;
      for (const x of XS) if (x > lo && x < hi) {
        const ch = f(lo) + ((f(hi) - f(lo)) * (x - lo)) / (hi - lo || 1), gap = f(x) - ch;
        if (gap > worst) { worst = gap; at = x; }
      }
      const tr = [
        { x: XS, y: ys, mode: "lines", name: F[key].name, line: { color: C.purple, width: 3 } },
        { x: [a, b], y: [f(a), f(b)], mode: "lines+markers", name: "chord between two points", line: { color: worst > 1e-6 ? C.red : C.green, width: 2.5, dash: "dash" }, marker: { size: 9 } },
      ];
      if (balls.length) tr.push({ x: balls, y: balls.map(f), mode: "markers", name: "balls doing gradient descent", marker: { size: 14, color: t.amber, line: { color: t.bg, width: 2 } } });
      Plotly.react("cvxPlot", tr, lay(t, { xaxis: { title: "x", range: [-4, 4], gridcolor: t.grid }, yaxis: { title: "f(x)", range: [Math.min(...ys) - 0.4, Math.min(Math.max(...ys), Math.min(...ys) + 6)], gridcolor: t.grid } }), cfg);
      $("cvChord").innerHTML = worst > 1e-6
        ? `<span style="color:${C.red}">the curve rises above this chord near x = ${at.toFixed(2)}: not convex</span>`
        : "the chord lies on or above the curve, as convexity requires";
      if (balls.length) {
        const ends = [...new Set(balls.map((x) => x.toFixed(1)))];
        $("cvBalls").textContent = `balls settled in ${ends.length} different place${ends.length > 1 ? "s" : ""}: x ≈ ${ends.join(", ")}`;
      } else $("cvBalls").textContent = "press drop";
    }
    pillGroup("cv", (k) => { key = k; balls = []; drop.stop(); draw(); });
    [aS, bS].forEach((s) => s.addEventListener("input", draw));
    let it = 0;
    const drop = player($("cvDrop"), 40, () => {
      const f = F[key].f;
      balls = balls.map((x) => Math.max(-4, Math.min(4, x - 0.08 * df(f, x))));
      draw();
      if (++it > 120) return false;
    }, () => { it = 0; balls = linspace(-3.7, 3.7, 9); });
    window.onRetheme.push(draw);
    draw();
    onVisible($("cvxPlot"), () => { if (!reduceMotion) drop.start(); });
  })();

  /* =========================================================
     2. GRADIENT DESCENT ON A QUADRATIC BOWL
  ========================================================= */
  (function () {
    if (!$("gdPlot")) return;
    const kS = $("gdK"), rS = $("gdR");
    let shown = 60;
    const GX = linspace(-5, 5, 81), GY = linspace(-3, 3, 61);
    function draw() {
      const t = PT(), kap = 10 ** +kS.value, rr = +rS.value, L = kap, eta = (rr * 2) / L;
      $("gdKVal").textContent = kap.toFixed(1);
      $("gdRVal").textContent = `${eta.toFixed(4)} (= ${rr.toFixed(2)} × 2/L)`;
      const f = (x, y) => 0.5 * (x * x + kap * y * y);
      const path = [[-4.5, 2.2]];
      for (let k = 0; k < 60; k++) { const [x, y] = path[k]; path.push([x - eta * x, y - eta * kap * y]); }
      const vis = path.slice(0, shown + 1).filter((p) => Math.abs(p[0]) < 50 && Math.abs(p[1]) < 50);
      const Z = GY.map((y) => GX.map((x) => Math.log(1 + f(x, y))));
      Plotly.react("gdPlot", [
        contour(t, GX, GY, Z, 22),
        { x: vis.map((p) => p[0]), y: vis.map((p) => p[1]), mode: "lines+markers", name: "gradient descent", line: { color: t.amber, width: 2 }, marker: { size: 5 } },
        { x: [0], y: [0], mode: "markers", name: "minimum", marker: { size: 12, color: C.green, symbol: "star" } },
      ], lay(t, { xaxis: { title: "x₁ (curvature 1)", range: [-5, 5], gridcolor: t.grid, zeroline: false }, yaxis: { title: `x₂ (curvature ${kap.toFixed(1)})`, range: [-3, 3], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      const loss = path.slice(0, shown + 1).map(([x, y]) => Math.max(1e-16, f(x, y)));
      Plotly.react("gdLoss", [{ x: loss.map((_, i) => i), y: loss, mode: "lines+markers", name: "f(x_k) − f*", line: { color: t.amber, width: 2.5 }, marker: { size: 4 } }], lay(t, {
        showlegend: false, xaxis: { title: "iteration k", range: [0, 60], gridcolor: t.grid }, yaxis: { title: "f(x_k) − f* (log)", type: "log", range: [-12, 4], gridcolor: t.grid, exponentformat: "power" },
      }), cfg);
      const rates = [Math.abs(1 - eta), Math.abs(1 - eta * kap)], rho = Math.max(...rates);
      $("gdOut").textContent = rho >= 1
        ? `η is above 2/L: the steep direction is multiplied by ${(1 - eta * kap).toFixed(2)} each step, so it blows up`
        : `each step shrinks the error by at least ${rho.toFixed(3)} (slow direction ${rates[0].toFixed(3)}, steep direction ${rates[1].toFixed(3)})${rates[1] > 0.5 && 1 - eta * kap < 0 ? "; the negative factor is the zigzag" : ""}`;
    }
    [kS, rS].forEach((s) => s.addEventListener("input", () => { shown = 60; draw(); }));
    player($("gdPlay"), 120, () => { if (shown >= 60) return false; shown++; draw(); }, () => { shown = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. MOMENTUM: plain GD vs heavy ball vs Nesterov in a ravine
  ========================================================= */
  (function () {
    if (!$("momPlot")) return;
    const bS = $("momB");
    let shown = 150;
    const kap = 40, th = Math.PI / 7, c = Math.cos(th), s = Math.sin(th);
    // rotated ravine: curvature 1 along (c, s), kap across it
    const f = (x, y) => { const u = c * x + s * y, v = -s * x + c * y; return 0.5 * (u * u + kap * v * v); };
    const g = (x, y) => { const u = c * x + s * y, v = -s * x + c * y; return [c * u - s * kap * v, s * u + c * kap * v]; };
    const GX = linspace(-5, 5, 81), GY = linspace(-3.5, 3.5, 61), Z = GY.map((y) => GX.map((x) => Math.log(1 + f(x, y))));
    const eta = 1 / kap, start = [-4.2, 0.4];
    function run(kind, beta) {
      let x = start.slice(), v = [0, 0];
      const p = [x.slice()];
      for (let k = 0; k < 150; k++) {
        if (kind === "gd") { const gr = g(...x); x = [x[0] - eta * gr[0], x[1] - eta * gr[1]]; }
        else {
          const at = kind === "nag" ? [x[0] + beta * v[0], x[1] + beta * v[1]] : x, gr = g(...at);
          v = [beta * v[0] - eta * gr[0], beta * v[1] - eta * gr[1]];
          x = [x[0] + v[0], x[1] + v[1]];
        }
        p.push(x.slice());
      }
      return p;
    }
    function draw() {
      const t = PT(), beta = +bS.value;
      $("momBVal").textContent = beta.toFixed(2);
      const P = { gd: run("gd"), hb: run("hb", beta), nag: run("nag", beta) };
      const col = { gd: t.amber, hb: C.blue, nag: C.pink }, nm = { gd: "plain gradient descent", hb: `momentum (β = ${beta.toFixed(2)})`, nag: "Nesterov momentum" };
      const tr = [contour(t, GX, GY, Z, 22)];
      for (const k of ["gd", "hb", "nag"]) {
        const q = P[k].slice(0, shown + 1);
        tr.push({ x: q.map((p) => p[0]), y: q.map((p) => p[1]), mode: "lines+markers", name: nm[k], line: { color: col[k], width: 2 }, marker: { size: 3 } });
      }
      Plotly.react("momPlot", tr, lay(t, { xaxis: { range: [-5, 5], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-3.5, 3.5], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      const lt = [];
      const firstBelow = {};
      for (const k of ["gd", "hb", "nag"]) {
        const l = P[k].map((p) => Math.max(1e-16, f(...p)));
        firstBelow[k] = l.findIndex((v) => v < 1e-6);
        lt.push({ x: l.slice(0, shown + 1).map((_, i) => i), y: l.slice(0, shown + 1), mode: "lines", name: nm[k], line: { color: col[k], width: 2.5 } });
      }
      Plotly.react("momLoss", lt, lay(t, { xaxis: { title: "iteration", range: [0, 150], gridcolor: t.grid }, yaxis: { title: "f(x) − f* (log)", type: "log", range: [-10, 2], gridcolor: t.grid, exponentformat: "power" } }), cfg);
      const say = (k) => (firstBelow[k] < 0 ? "not within 150 steps" : `${firstBelow[k]} steps`);
      $("momOut").textContent = `steps to reach f < 10⁻⁶: plain GD ${say("gd")}, momentum ${say("hb")}, Nesterov ${say("nag")}`;
    }
    bS.addEventListener("input", () => { shown = 150; draw(); });
    const pl = player($("momPlay"), 45, () => { if (shown >= 150) return false; shown += 2; draw(); }, () => { shown = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
    onVisible($("momPlot"), () => { if (!reduceMotion) pl.start(); });
  })();

  /* =========================================================
     4. NEWTON'S METHOD in one dimension: fit a parabola, jump to its bottom
  ========================================================= */
  (function () {
    if (!$("ntPlot")) return;
    const x0S = $("ntX0");
    const f = (x) => Math.exp(x) - 3 * x, d1 = (x) => Math.exp(x) - 3, d2 = (x) => Math.exp(x), xs = Math.log(3);
    let steps = 0;
    const XS = linspace(-2.5, 3.2, 300);
    function iters() {
      const nt = [+x0S.value], gd = [+x0S.value];
      for (let k = 0; k < 8; k++) {
        const x = nt[k]; nt.push(x - d1(x) / d2(x));
        const y = gd[k]; gd.push(y - 0.25 * d1(y));
      }
      return { nt, gd };
    }
    function draw() {
      const t = PT(), { nt, gd } = iters();
      $("ntX0Val").textContent = (+x0S.value).toFixed(2);
      const xk = nt[Math.min(steps, nt.length - 1)];
      const q = (x) => f(xk) + d1(xk) * (x - xk) + 0.5 * d2(xk) * (x - xk) ** 2;
      const tr = [
        { x: XS, y: XS.map(f), mode: "lines", name: "f(x) = eˣ − 3x", line: { color: C.purple, width: 3 } },
        { x: XS, y: XS.map(q), mode: "lines", name: "parabola fitted at the current point", line: { color: C.green, width: 2, dash: "dash" } },
        { x: nt.slice(0, steps + 1), y: nt.slice(0, steps + 1).map(f), mode: "markers+text", name: "Newton iterates", text: nt.slice(0, steps + 1).map((_, i) => String(i)), textposition: "top center", marker: { size: 11, color: t.amber }, textfont: { color: t.fg } },
      ];
      if (steps < nt.length - 1) tr.push({ x: [nt[steps + 1]], y: [q(nt[steps + 1])], mode: "markers", name: "bottom of the parabola = next point", marker: { size: 11, color: C.green, symbol: "x" } });
      Plotly.react("ntPlot", tr, lay(t, { xaxis: { title: "x", range: [-2.5, 3.2], gridcolor: t.grid }, yaxis: { title: "f(x)", range: [-1, 14], gridcolor: t.grid } }), cfg);
      const en = nt.map((x) => Math.max(1e-17, Math.abs(x - xs))), eg = gd.map((x) => Math.max(1e-17, Math.abs(x - xs)));
      Plotly.react("ntErr", [
        { x: en.map((_, i) => i), y: en, mode: "lines+markers", name: "Newton", line: { color: t.amber, width: 3 }, marker: { size: 8 } },
        { x: eg.map((_, i) => i), y: eg, mode: "lines+markers", name: "gradient descent (η = 0.25)", line: { color: C.blue, width: 2.5 }, marker: { size: 6 } },
      ], lay(t, { xaxis: { title: "iteration", dtick: 1, gridcolor: t.grid }, yaxis: { title: "error |x − x*| (log)", type: "log", range: [-17, 1], gridcolor: t.grid, exponentformat: "power" } }), cfg);
      $("ntTable").textContent = "Newton's error: " + en.slice(0, 7).map((e) => (e < 1e-15 ? "< 10⁻¹⁵" : e.toExponential(1))).join(" → ");
    }
    x0S.addEventListener("input", () => { steps = 0; draw(); });
    player($("ntPlay"), 900, () => { if (steps >= 6) return false; steps++; draw(); }, () => { steps = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. SGD: minibatches on a real regression fit
  ========================================================= */
  (function () {
    if (!$("sgdPlot")) return;
    const bS = $("sgB");
    const BS = [1, 4, 16, 64, 200];
    let sched = "const", shownEp = 10;
    const r = rng(9), N = 200, X = [], Y = [];
    for (let i = 0; i < N; i++) { const x = 4 * r() - 2; X.push(x); Y.push(1.5 * x + 0.5 + 0.8 * gauss(r)); }
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < N; i++) { sx += X[i]; sy += Y[i]; sxx += X[i] * X[i]; sxy += X[i] * Y[i]; }
    const wOpt = (N * sxy - sx * sy) / (N * sxx - sx * sx), bOpt = (sy - wOpt * sx) / N;
    const loss = (w, b) => { let s = 0; for (let i = 0; i < N; i++) s += (w * X[i] + b - Y[i]) ** 2; return s / N; };
    const lOpt = loss(wOpt, bOpt);
    const GW = linspace(-1, 3, 61), GB = linspace(-1.5, 2.5, 61), Z = GB.map((b) => GW.map((w) => Math.log(loss(w, b) - lOpt + 1e-3)));
    function run(B, seed) {
      const rr = rng(seed), EP = 10, steps = Math.round((EP * N) / B);
      let w = -0.6, b = 2.0;
      const pts = [[w, b, 0]];
      for (let s = 1; s <= steps; s++) {
        let gw = 0, gb = 0;
        for (let j = 0; j < B; j++) { const i = B === N ? j : Math.floor(rr() * N), e = w * X[i] + b - Y[i]; gw += 2 * e * X[i]; gb += 2 * e; }
        const eta = sched === "const" || B === N ? 0.05 : 0.05 / (1 + (s * B) / (5 * N));
        w -= (eta * gw) / B; b -= (eta * gb) / B;
        pts.push([w, b, (s * B) / N]);
      }
      return pts;
    }
    function draw() {
      const t = PT(), B = BS[+bS.value];
      $("sgBVal").textContent = B === N ? `${B} (full batch)` : B;
      const sgd = run(B, 21), full = run(N, 1);
      const cut = (p) => p.filter((q) => q[2] <= shownEp + 1e-9);
      const s1 = cut(sgd), f1 = cut(full);
      Plotly.react("sgdPlot", [
        contour(t, GW, GB, Z, 20),
        { x: f1.map((p) => p[0]), y: f1.map((p) => p[1]), mode: "lines+markers", name: "full-batch gradient descent", line: { color: C.blue, width: 2.5 }, marker: { size: 6 } },
        { x: s1.map((p) => p[0]), y: s1.map((p) => p[1]), mode: "lines", name: `SGD, batch size ${B}`, line: { color: t.amber, width: 1.4 } },
        { x: [wOpt], y: [bOpt], mode: "markers", name: "least-squares optimum", marker: { size: 13, color: C.green, symbol: "star" } },
      ], lay(t, { xaxis: { title: "slope w", range: [-1, 3], gridcolor: t.grid, zeroline: false }, yaxis: { title: "intercept b", range: [-1.5, 2.5], gridcolor: t.grid, zeroline: false } }), cfg);
      const ex = (p) => ({ x: p.map((q) => q[2]), y: p.map((q) => Math.max(1e-6, loss(q[0], q[1]) - lOpt)) });
      Plotly.react("sgdLoss", [
        Object.assign(ex(f1), { mode: "lines+markers", name: "full batch", line: { color: C.blue, width: 2.5 }, marker: { size: 6 } }),
        Object.assign(ex(s1), { mode: "lines", name: `SGD, batch ${B}`, line: { color: t.amber, width: 1.5 } }),
      ], lay(t, { xaxis: { title: "epochs (passes through the 200 examples)", range: [0, 10], gridcolor: t.grid }, yaxis: { title: "excess loss (log)", type: "log", range: [-5, 1], gridcolor: t.grid, exponentformat: "power" } }), cfg);
      const last = sgd[sgd.length - 1], lf = full[full.length - 1];
      $("sgOut").textContent = `after 10 epochs: SGD made ${sgd.length - 1} updates, excess loss ${(loss(last[0], last[1]) - lOpt).toExponential(1)}; full batch made ${full.length - 1} updates, excess loss ${(loss(lf[0], lf[1]) - lOpt).toExponential(1)}`;
    }
    bS.addEventListener("input", () => { shownEp = 10; draw(); });
    pillGroup("sg", (v) => { sched = v; shownEp = 10; draw(); });
    player($("sgPlay"), 60, () => { if (shownEp >= 10) return false; shownEp = Math.min(10, shownEp + 0.1); draw(); }, () => { shownEp = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. THE OPTIMIZER RACE: GD, momentum, RMSProp, Adam
  ========================================================= */
  (function () {
    if (!$("racePlot")) return;
    const FN = {
      scaled: {
        name: "badly scaled bowl", f: (x, y) => 0.5 * (x * x + 50 * y * y), g: (x, y) => [x, 50 * y], start: [-4.5, 1.2], xr: [-5, 5], yr: [-2, 2], steps: 200,
        lr: { gd: 0.038, mom: 0.01, rms: 0.05, adam: 0.15 },
      },
      banana: {
        name: "Rosenbrock banana", f: (x, y) => (1 - x) ** 2 + 100 * (y - x * x) ** 2, g: (x, y) => [-2 * (1 - x) - 400 * x * (y - x * x), 200 * (y - x * x)], start: [-1.5, 2.0], xr: [-2, 2], yr: [-1, 3], steps: 600, min: [1, 1],
        lr: { gd: 0.0015, mom: 0.001, rms: 0.005, adam: 0.15 },
      },
      saddle: {
        name: "saddle point", f: (x, y) => x * x - y * y + 0.25 * y ** 4 + 4, g: (x, y) => [2 * x, -2 * y + y ** 3], start: [-2.5, 0.001], xr: [-3, 3], yr: [-2.5, 2.5], steps: 150,
        lr: { gd: 0.05, mom: 0.02, rms: 0.1, adam: 0.3 },
      },
    };
    let key = "scaled", shown = 0;
    function run(F, kind) {
      let x = F.start.slice(), m = [0, 0], v = [0, 0];
      const p = [x.slice()], lr = F.lr[kind], b1 = 0.9, b2 = 0.999, eps = 1e-8;
      for (let k = 1; k <= F.steps; k++) {
        const gr = F.g(...x);
        if (kind === "gd") x = [x[0] - lr * gr[0], x[1] - lr * gr[1]];
        else if (kind === "mom") { m = [0.9 * m[0] - lr * gr[0], 0.9 * m[1] - lr * gr[1]]; x = [x[0] + m[0], x[1] + m[1]]; }
        else if (kind === "rms") { v = v.map((vi, i) => 0.9 * vi + 0.1 * gr[i] * gr[i]); x = x.map((xi, i) => xi - (lr * gr[i]) / (Math.sqrt(v[i]) + eps)); }
        else {
          m = m.map((mi, i) => b1 * mi + (1 - b1) * gr[i]); v = v.map((vi, i) => b2 * vi + (1 - b2) * gr[i] * gr[i]);
          const mh = m.map((mi) => mi / (1 - b1 ** k)), vh = v.map((vi) => vi / (1 - b2 ** k));
          x = x.map((xi, i) => xi - (lr * mh[i]) / (Math.sqrt(vh[i]) + eps));
        }
        if (!x.every(Number.isFinite) || Math.abs(x[0]) > 1e3 || Math.abs(x[1]) > 1e3) { x = x.map((z) => (Number.isFinite(z) ? Math.max(-1e3, Math.min(1e3, z)) : 1e3)); }
        p.push(x.slice());
      }
      return p;
    }
    const cache = {};
    function paths(k) { if (!cache[k]) { const F = FN[k]; cache[k] = { gd: run(F, "gd"), mom: run(F, "mom"), rms: run(F, "rms"), adam: run(F, "adam") }; } return cache[k]; }
    function draw() {
      const t = PT(), F = FN[key], P = paths(key), n = Math.min(shown, F.steps);
      const GX = linspace(F.xr[0], F.xr[1], 81), GY = linspace(F.yr[0], F.yr[1], 81);
      const fmin = key === "saddle" ? 3 : 0;
      const Z = GY.map((y) => GX.map((x) => Math.log(1 + F.f(x, y) - fmin)));
      const col = { gd: t.amber, mom: C.blue, rms: C.purple, adam: C.green }, nm = { gd: "gradient descent", mom: "momentum", rms: "RMSProp", adam: "Adam" };
      const tr = [contour(t, GX, GY, Z, 24)];
      for (const k of ["gd", "mom", "rms", "adam"]) {
        const q = P[k].slice(0, n + 1);
        tr.push({ x: q.map((p) => p[0]), y: q.map((p) => p[1]), mode: "lines", name: nm[k], line: { color: col[k], width: 2.2 } });
        tr.push({ x: [q[q.length - 1][0]], y: [q[q.length - 1][1]], mode: "markers", showlegend: false, marker: { size: 10, color: col[k], line: { color: t.bg, width: 1.5 } }, hoverinfo: "skip" });
      }
      Plotly.react("racePlot", tr, lay(t, { xaxis: { range: F.xr, gridcolor: t.grid, zeroline: false }, yaxis: { range: F.yr, gridcolor: t.grid, zeroline: false } }), cfg);
      const lt = [];
      for (const k of ["gd", "mom", "rms", "adam"]) {
        const l = P[k].slice(0, n + 1).map((p) => Math.max(1e-10, F.f(...p) - fmin));
        lt.push({ x: l.map((_, i) => i), y: l, mode: "lines", name: nm[k], line: { color: col[k], width: 2.5 } });
      }
      Plotly.react("raceLoss", lt, lay(t, { xaxis: { title: "step", range: [0, F.steps], gridcolor: t.grid }, yaxis: { title: key === "saddle" ? "f(x) − 3 (log)" : "f(x) − f* (log)", type: "log", gridcolor: t.grid, exponentformat: "power" } }), cfg);
      $("raceStep").textContent = `${n} / ${F.steps}`;
    }
    const pl = player($("racePlay"), 30, () => {
      const F = FN[key];
      if (shown >= F.steps) return false;
      shown = Math.min(F.steps, shown + Math.ceil(F.steps / 120));
      draw();
    }, () => { shown = 0; draw(); });
    pillGroup("race", (k) => { key = k; pl.stop(); shown = FN[k].steps; draw(); });
    window.onRetheme.push(draw);
    shown = FN[key].steps;
    draw();
    window.__raceFinal = () => Object.fromEntries(Object.keys(FN).map((k) => [k, Object.fromEntries(Object.entries(paths(k)).map(([o, p]) => [o, FN[k].f(...p[p.length - 1])]))]));
  })();

  /* =========================================================
     7. LAGRANGE MULTIPLIERS AND KKT on a disk
  ========================================================= */
  (function () {
    if (!$("lgPlot")) return;
    const cxS = $("lgCx"), cyS = $("lgCy"), thS = $("lgTh");
    let mode = "eq";
    const G = linspace(-3, 3, 81);
    function draw() {
      const t = PT(), cx = +cxS.value, cy = +cyS.value, th = (+thS.value * Math.PI) / 180;
      $("lgCxVal").textContent = cx.toFixed(2);
      $("lgCyVal").textContent = cy.toFixed(2);
      $("lgThVal").textContent = thS.value + "°";
      const f = (x, y) => (x - cx) ** 2 + (y - cy) ** 2, Z = G.map((y) => G.map((x) => f(x, y)));
      const P = [Math.cos(th), Math.sin(th)], gf = [2 * (P[0] - cx), 2 * (P[1] - cy)], gg = [2 * P[0], 2 * P[1]];
      const nc = Math.hypot(cx, cy), inside = nc <= 1;
      const opt = mode === "ineq" && inside ? [cx, cy] : nc > 1e-9 ? [cx / nc, cy / nc] : [1, 0];
      const lam = mode === "ineq" && inside ? 0 : nc - 1;
      const circ = linspace(0, 2 * Math.PI, 121);
      const sc = (v, s) => { const n = Math.hypot(...v) || 1; return [(s * v[0]) / n, (s * v[1]) / n]; };
      const nf = sc([-gf[0], -gf[1]], 0.9), ng = sc(gg, 0.9);
      const cosang = (-gf[0] * gg[0] - gf[1] * gg[1]) / ((Math.hypot(...gf) || 1) * (Math.hypot(...gg) || 1));
      Plotly.react("lgPlot", [
        { type: "contour", x: G, y: G, z: Z, showscale: false, ncontours: 18, contours: { coloring: "lines" }, line: { width: 1 }, colorscale: [[0, C.blue], [1, t.zero]], hoverinfo: "skip", showlegend: false },
        { x: circ.map(Math.cos), y: circ.map(Math.sin), mode: "lines", name: mode === "eq" ? "constraint: on the circle x² + y² = 1" : "constraint: inside the disk x² + y² ≤ 1", fill: mode === "ineq" ? "toself" : "none", fillcolor: "rgba(167,139,250,0.15)", line: { color: C.purple, width: 3 } },
        { x: [cx], y: [cy], mode: "markers", name: "unconstrained minimum of f", marker: { size: 10, color: C.blue, symbol: "circle-open", line: { width: 2.5 } } },
        { x: [opt[0]], y: [opt[1]], mode: "markers", name: "constrained optimum", marker: { size: 15, color: C.green, symbol: "star" } },
        { x: [P[0]], y: [P[1]], mode: "markers", name: "your point P", marker: { size: 11, color: t.amber } },
      ], lay(t, {
        xaxis: { range: [-3, 3], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-3, 3], scaleanchor: "x", gridcolor: t.grid, zeroline: false },
        annotations: [arrow(P[0], P[1], P[0] + nf[0], P[1] + nf[1], t.amber, 3), arrow(P[0], P[1], P[0] + ng[0], P[1] + ng[1], C.purple, 3),
          { x: P[0] + nf[0] * 1.25, y: P[1] + nf[1] * 1.25, text: "−∇f", showarrow: false, font: { color: t.amber, size: 13 } },
          { x: P[0] + ng[0] * 1.25, y: P[1] + ng[1] * 1.25, text: "∇g", showarrow: false, font: { color: C.purple, size: 13 } }],
      }), cfg);
      const aligned = Math.abs(Math.abs(cosang) - 1) < 2e-3;
      $("lgAngle").textContent = `angle between −∇f and ∇g at P: ${((Math.acos(Math.max(-1, Math.min(1, cosang))) * 180) / Math.PI).toFixed(1)}°${aligned ? " (parallel: a candidate optimum)" : ""}`;
      $("lgLam").textContent = mode === "ineq" && inside
        ? "λ = 0: the unconstrained minimum is already inside the disk, so the constraint is inactive (complementary slackness)"
        : `λ = ${lam.toFixed(3)}${mode === "ineq" ? " ≥ 0, constraint active" : lam < 0 ? " (negative is allowed for an equality constraint)" : ""}: at the optimum ∇f + λ∇g = 0`;
    }
    pillGroup("lg", (v) => { mode = v; draw(); });
    [cxS, cyS, thS].forEach((s) => s.addEventListener("input", draw));
    player($("lgPlay"), 30, () => { const v = +thS.value + 2; thS.value = v >= 360 ? 0 : v; draw(); if (v >= 360) return false; }, () => { thS.value = 0; });
    window.onRetheme.push(draw);
    draw();
  })();
})();
