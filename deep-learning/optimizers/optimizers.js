/* =========================================================
   OPTIMIZERS: interactive figures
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
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

  /* =========================================================
     1. NESTEROV VS HEAVY BALL IN A NARROW VALLEY
  ========================================================= */
  (function () {
    if (!$("nPlot")) return;
    const K = 25, B = 0.9, START = [-4, 1.5];
    let lr = 0.035, paths = null, shown = 0, running = false;
    const f = (x, y) => 0.5 * (x * x + K * y * y);
    function simulate(nes) {
      let x = START[0], y = START[1], vx = 0, vy = 0; const P = [[x, y]]; let hit = null;
      for (let n = 1; n <= 300; n++) {
        const ax = nes ? x + B * vx : x, ay = nes ? y + B * vy : y; // where the gradient is measured
        vx = B * vx - lr * ax; vy = B * vy - lr * K * ay; x += vx; y += vy; P.push([x, y]);
        if (hit === null && f(x, y) < 1e-6) hit = n;
      }
      return { P, hit };
    }
    function reset() { paths = null; shown = 0; running = false; $("nRun").textContent = "▶ Run both"; draw(); }
    function draw() {
      const t = PT(), xs = linspace(-4.5, 4.5, 90), ys = linspace(-1.8, 1.8, 60);
      const tr = [{ x: xs, y: ys, z: ys.map((y) => xs.map((x) => Math.log10(f(x, y) + 1e-3))), type: "contour", showscale: false, colorscale: "Blues", reversescale: true, opacity: 0.55, contours: { coloring: "lines" }, hoverinfo: "skip", ncontours: 18 },
        { x: [START[0]], y: [START[1]], mode: "markers", marker: { size: 11, color: t.fg, symbol: "circle-open", line: { width: 2 } }, name: "start", hoverinfo: "skip" },
        { x: [0], y: [0], mode: "markers", marker: { size: 11, color: "#4ade80", symbol: "star" }, name: "minimum", hoverinfo: "skip" }];
      if (paths) {
        const a = paths.hb.P.slice(0, shown + 1), b = paths.nes.P.slice(0, shown + 1);
        tr.push({ x: a.map((p) => p[0]), y: a.map((p) => p[1]), mode: "lines+markers", line: { color: "#f87171", width: 2 }, marker: { size: 4 }, name: "heavy-ball momentum" });
        tr.push({ x: b.map((p) => p[0]), y: b.map((p) => p[1]), mode: "lines+markers", line: { color: "#38bdf8", width: 2 }, marker: { size: 4 }, name: "Nesterov" });
      }
      Plotly.react("nPlot", tr, lay(t, { xaxis: { title: "θ₁", range: [-4.6, 4.6], gridcolor: t.grid, zeroline: false }, yaxis: { title: "θ₂", range: [-1.9, 1.9], gridcolor: t.grid, zeroline: false } }), cfg);
      if (!paths) { $("nOut").textContent = `Not run yet. Loss f(θ) = ½(θ₁² + ${K}θ₂²): a valley ${K} times steeper across (θ₂) than along (θ₁). Both methods use η = ${lr} and β = ${B}. Press Run.`; return; }
      const lab = (h) => (h && h <= shown ? `${h} steps` : h ? "not yet" : "more than 300 steps");
      $("nOut").textContent = `Step ${shown}. Steps to reach loss below 10⁻⁶: heavy ball ${lab(paths.hb.hit)}, Nesterov ${lab(paths.nes.hit)}.` + (shown >= 300 || (paths.hb.hit && shown >= paths.hb.hit) ? ` Nesterov measures the gradient where the momentum is about to carry it, so it feels the far wall before it gets there and brakes earlier.` : "");
    }
    function frame() {
      if (!running) return; shown = Math.min(shown + 2, 160); draw();
      if (shown >= 160) { running = false; $("nRun").textContent = "↺ Run again"; return; }
      requestAnimationFrame(frame);
    }
    $("nRun").addEventListener("click", () => {
      if (running) return;
      paths = { hb: simulate(false), nes: simulate(true) }; shown = 0; running = true; $("nRun").textContent = "running…"; requestAnimationFrame(frame);
    });
    pillGroup("nlr", (v) => { lr = +v; reset(); });
    window.onRetheme.push(draw);
    reset();
  })();

  /* =========================================================
     2. ADAM'S BIAS CORRECTION
  ========================================================= */
  (function () {
    if (!$("bPlot")) return;
    let b2 = 0.999;
    const B1 = 0.9;
    function draw() {
      const t = PT(), T = Array.from({ length: 300 }, (_, i) => i + 1);
      const mOnly = T.map((n) => 1 - B1 ** n), vOnly = T.map((n) => Math.sqrt(1 - b2 ** n)), step = T.map((n, i) => mOnly[i] / vOnly[i]);
      Plotly.react("bPlot", [
        { x: T, y: mOnly, mode: "lines", line: { color: "#a78bfa", width: 2, dash: "dot" }, name: "m alone: 1 − β₁ᵗ (too small)" },
        { x: T, y: vOnly, mode: "lines", line: { color: "#4ade80", width: 2, dash: "dot" }, name: "√v alone: √(1 − β₂ᵗ) (too small)" },
        { x: T, y: step, mode: "lines", line: { color: "#f87171", width: 3 }, name: "uncorrected step ÷ intended step" },
        { x: [1, 300], y: [1, 1], mode: "lines", line: { color: "#38bdf8", width: 2, dash: "dash" }, name: "with bias correction" },
      ], lay(t, { xaxis: { title: "step t", type: "log", dtick: 1, gridcolor: t.grid }, yaxis: { title: "ratio to the intended value", type: "log", dtick: 1, gridcolor: t.grid, range: [-2.1, 1.7] } }), cfg);
      const peak = Math.max(...step), at = step.indexOf(peak) + 1;
      $("bOut").textContent = `With β₁ = ${B1} and β₂ = ${b2}, the very first uncorrected step is ${step[0].toFixed(2)}× the intended size` + (at > 1 ? `, peaking at ${peak.toFixed(2)}× around step ${at}` : "") + `. Both averages start too small, but the denominator's is smaller still, so without correction the early steps are too big, not too small. By step 300 the ratio is ${step[299].toFixed(2)}.`;
    }
    pillGroup("bb2", (v) => { b2 = +v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. ADAM + L2 VS ADAMW: HOW MUCH EACH WEIGHT IS SHRUNK
  ========================================================= */
  (function () {
    if (!$("wPlot")) return;
    function draw() {
      const t = PT(), lam = 10 ** +$("wLam").value, eta = 1e-3, eps = 1e-8;
      $("wLamVal").textContent = `10^${Math.round(Math.log10(lam))}`;
      const s = linspace(-4, 1, 120).map((e) => 10 ** e);
      const l2 = s.map((r) => (eta * lam) / (r + eps)), dw = s.map(() => eta * lam);
      Plotly.react("wPlot", [
        { x: s, y: l2.map((v) => Math.min(v, 1)), mode: "lines", line: { color: "#f87171", width: 3 }, name: "Adam + L2 penalty" },
        { x: s, y: dw, mode: "lines", line: { color: "#38bdf8", width: 3 }, name: "AdamW (decoupled)" },
      ], lay(t, { xaxis: { title: "typical gradient size of the weight, √v̂", type: "log", dtick: 1, exponentformat: "power", gridcolor: t.grid }, yaxis: { title: "fraction removed per step", type: "log", dtick: 1, exponentformat: "power", gridcolor: t.grid, range: [-9, 0.2] } }), cfg);
      const r1 = 1e-3, r2 = 1;
      $("wOut").textContent = `η = 10⁻³, λ = 10^${Math.round(Math.log10(lam))}. AdamW shrinks every weight by the same ${(eta * lam).toExponential(1)} of itself per step. With the L2 penalty routed through Adam, a weight whose gradients are typically ${r1} is shrunk by ${Math.min(1, (eta * lam) / r1).toExponential(1)} per step, and one whose gradients are typically ${r2} by only ${((eta * lam) / r2).toExponential(1)}: a ${(r2 / r1).toFixed(0)}-fold difference that nobody asked for.`;
    }
    $("wLam").addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. THE RACE: SIX OPTIMIZERS TRAIN THE SAME NETWORK
  ========================================================= */
  (function () {
    if (!$("rLoss")) return;
    // data: two interleaved spirals, 100 points each
    const X = [], Y = [];
    (function () { const r = rng(3); for (let c = 0; c < 2; c++) for (let i = 0; i < 100; i++) { const t = (i / 100) * 3 * Math.PI + 0.3, rad = t / (3 * Math.PI), a = t + c * Math.PI; X.push([rad * Math.cos(a) + 0.03 * gauss(r), rad * Math.sin(a) + 0.03 * gauss(r)]); Y.push(c); } })();
    const N = X.length, H = 16, P = 5 * H + H * H + 1;
    const oW1 = 0, ob1 = 2 * H, oW2 = 3 * H, ob2 = 3 * H + H * H, oW3 = 4 * H + H * H, ob3 = 5 * H + H * H;
    function initParams() { const r = rng(5), p = new Float64Array(P); let o = 0; for (let i = 0; i < 2 * H; i++) p[o++] = gauss(r) * Math.sqrt(1 / 2); o += H; for (let i = 0; i < H * H; i++) p[o++] = gauss(r) * Math.sqrt(1 / H); o += H; for (let i = 0; i < H; i++) p[o++] = gauss(r) * Math.sqrt(1 / H); return p; }
    const h1 = new Float64Array(H), h2 = new Float64Array(H), d1 = new Float64Array(H), d2 = new Float64Array(H);
    function forward(p, x0, x1) {
      for (let j = 0; j < H; j++) h1[j] = Math.tanh(p[oW1 + 2 * j] * x0 + p[oW1 + 2 * j + 1] * x1 + p[ob1 + j]);
      for (let j = 0; j < H; j++) { let s = p[ob2 + j]; const o = oW2 + j * H; for (let k = 0; k < H; k++) s += p[o + k] * h1[k]; h2[j] = Math.tanh(s); }
      let z = p[ob3]; for (let k = 0; k < H; k++) z += p[oW3 + k] * h2[k]; return z;
    }
    function lossGrad(p, idx, g) { // mean binary cross-entropy and its gradient over the examples idx
      if (g) g.fill(0); let L = 0;
      for (const i of idx) {
        const x = X[i], y = Y[i], z = forward(p, x[0], x[1]);
        L += Math.max(z, 0) - z * y + Math.log1p(Math.exp(-Math.abs(z)));
        if (!g) continue;
        const dz = 1 / (1 + Math.exp(-z)) - y; g[ob3] += dz;
        for (let k = 0; k < H; k++) { g[oW3 + k] += dz * h2[k]; d2[k] = dz * p[oW3 + k] * (1 - h2[k] * h2[k]); d1[k] = 0; }
        for (let j = 0; j < H; j++) { g[ob2 + j] += d2[j]; const o = oW2 + j * H; for (let k = 0; k < H; k++) { g[o + k] += d2[j] * h1[k]; d1[k] += d2[j] * p[o + k]; } }
        for (let k = 0; k < H; k++) { const dd = d1[k] * (1 - h1[k] * h1[k]); g[ob1 + k] += dd; g[oW1 + 2 * k] += dd * x[0]; g[oW1 + 2 * k + 1] += dd * x[1]; }
      }
      const n = idx.length; if (g) for (let i = 0; i < P; i++) g[i] /= n; return L / n;
    }
    const OPTS = [
      { id: "sgd", name: "SGD", lr: 1, color: "#94a3b8" },
      { id: "momentum", name: "Momentum", lr: 0.1, color: "#f87171" },
      { id: "nesterov", name: "Nesterov", lr: 0.1, color: "#fb923c" },
      { id: "rmsprop", name: "RMSProp", lr: 0.01, color: "#4ade80" },
      { id: "adam", name: "Adam", lr: 0.01, color: "#38bdf8" },
      { id: "adamw", name: "AdamW (λ = 0.01)", lr: 0.01, color: "#a78bfa" },
    ];
    const STEPS = 1500, ALL = [...Array(N).keys()];
    let mult = 1, batch = N, runs = null, step = 0, running = false, view = "adam", r;
    function reset() {
      running = false; step = 0; r = rng(9);
      const p0 = initParams(), L0 = lossGrad(p0, ALL, null);
      runs = OPTS.map((o) => ({ o, p: Float64Array.from(p0), m: new Float64Array(P), v: new Float64Array(P), g: new Float64Array(P), t: 0, curve: [[0, L0]] }));
      $("rRun").textContent = "▶ Train all six"; $("rRun").classList.remove("active");
      draw();
    }
    function update(R) {
      const { p, m, v, g } = R, lr = R.o.lr * mult, id = R.o.id; R.t++;
      const c1 = 1 - 0.9 ** R.t, c2 = 1 - 0.999 ** R.t;
      for (let i = 0; i < P; i++) {
        const gi = g[i];
        if (id === "sgd") p[i] -= lr * gi;
        else if (id === "momentum") { m[i] = 0.9 * m[i] + gi; p[i] -= lr * m[i]; }
        else if (id === "nesterov") { m[i] = 0.9 * m[i] + gi; p[i] -= lr * (gi + 0.9 * m[i]); }
        else if (id === "rmsprop") { v[i] = 0.99 * v[i] + 0.01 * gi * gi; p[i] -= (lr * gi) / (Math.sqrt(v[i]) + 1e-8); }
        else { m[i] = 0.9 * m[i] + 0.1 * gi; v[i] = 0.999 * v[i] + 0.001 * gi * gi; p[i] -= (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8); if (id === "adamw") p[i] -= lr * 0.01 * p[i]; }
      }
    }
    function trainStep() {
      let idx = ALL; if (batch < N) { idx = []; for (let k = 0; k < batch; k++) idx.push(Math.floor(r() * N)); }
      runs.forEach((R) => { lossGrad(R.p, idx, R.g); update(R); });
      step++;
    }
    const GX = linspace(-1.25, 1.25, 46);
    function draw() {
      const t = PT();
      Plotly.react("rLoss", runs.map((R) => ({ x: R.curve.map((q) => q[0]), y: R.curve.map((q) => q[1]), mode: "lines", line: { color: R.o.color, width: R.o.id === view ? 4 : 2 }, name: R.o.name })),
        lay(t, { xaxis: { title: "training step", range: [0, STEPS], gridcolor: t.grid }, yaxis: { title: "training loss (cross-entropy)", type: "log", range: [-5, 0.3], dtick: 1, exponentformat: "power", gridcolor: t.grid } }), cfg);
      const R = runs.find((q) => q.o.id === view);
      const Z = GX.map((y) => GX.map((x) => 1 / (1 + Math.exp(-forward(R.p, x, y)))));
      Plotly.react("rMap", [
        { x: GX, y: GX, z: Z, type: "heatmap", zmin: 0, zmax: 1, colorscale: [[0, "#1e3a8a"], [0.5, "#e2e8f0"], [1, "#9a3412"]], showscale: false, hoverinfo: "skip", opacity: 0.75 },
        { x: X.map((q) => q[0]), y: X.map((q) => q[1]), mode: "markers", marker: { size: 6, color: Y.map((c) => (c ? "#fb923c" : "#38bdf8")), line: { color: t.fg, width: 0.6 } }, hoverinfo: "skip" },
      ], lay(t, { showlegend: false, margin: { l: 10, r: 10, t: 10, b: 10 }, xaxis: { visible: false, range: [-1.25, 1.25] }, yaxis: { visible: false, range: [-1.25, 1.25], scaleanchor: "x" } }), cfg);
      if (step === 0) { $("rOut").textContent = `Not trained yet: all six networks start from the same random weights, so the map shows a blurry guess. Learning rates: ${OPTS.map((o) => `${o.name.split(" ")[0]} ${+(o.lr * mult).toPrecision(2)}`).join(", ")}. Press Train.`; return; }
      let acc = 0; for (let i = 0; i < N; i++) acc += (forward(R.p, X[i][0], X[i][1]) > 0 ? 1 : 0) === Y[i];
      const fmt = (v) => (v < 0.01 ? v.toExponential(1) : v.toFixed(3));
      const last = runs.map((q) => [q.o.name.split(" ")[0], q.curve[q.curve.length - 1][1]]).sort((a, b) => a[1] - b[1]);
      $("rOut").textContent = `Step ${step} of ${STEPS}. The map shows ${R.o.name}'s network: ${((100 * acc) / N).toFixed(0)}% of the points on the right side. Lowest loss so far: ${last.slice(0, 3).map((q) => `${q[0]} ${fmt(q[1])}`).join(", ")}; highest: ${last[last.length - 1][0]} ${fmt(last[last.length - 1][1])}.`;
    }
    function frame() {
      if (!running) return;
      const per = batch < N ? 40 : 12;
      for (let s = 0; s < per && step < STEPS; s++) trainStep();
      runs.forEach((R) => R.curve.push([step, lossGrad(R.p, ALL, null)]));
      draw();
      if (step >= STEPS) { running = false; $("rRun").textContent = "✓ Done (click to restart)"; $("rRun").classList.remove("active"); return; }
      requestAnimationFrame(frame);
    }
    $("rRun").addEventListener("click", () => {
      if (running) { running = false; $("rRun").textContent = "▶ Resume"; $("rRun").classList.remove("active"); return; }
      if (step >= STEPS) reset();
      running = true; $("rRun").textContent = "❚❚ Pause"; $("rRun").classList.add("active"); requestAnimationFrame(frame);
    });
    pillGroup("rlr", (v) => { mult = +v; reset(); });
    pillGroup("rbs", (v) => { batch = +v; reset(); });
    pillGroup("rview", (v) => { view = v; draw(); });
    window.onRetheme.push(draw);
    reset();
  })();
})();
