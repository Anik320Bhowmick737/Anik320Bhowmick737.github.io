/* =========================================================
   OPTIMIZERS: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 36, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }, extra);
  const NS = "http://www.w3.org/2000/svg";
  const C = { yel: "#facc15", grn: "#4ade80", pink: "#f472b6", blue: "#38bdf8", red: "#f87171", vio: "#a78bfa", amber: "#f59e0b" };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function defsArrow(svg, id, color) {
    let d = svg.querySelector("defs"); if (!d) d = el(svg, "defs", {});
    const m = el(d, "marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    el(m, "path", { d: "M0,0 L10,5 L0,10 z", fill: color });
  }
  const arrow = (svg, x1, y1, x2, y2, color, w, id, dash) => el(svg, "line", { x1, y1, x2, y2, stroke: color, "stroke-width": w || 2.5, "marker-end": `url(#${id})`, "stroke-dasharray": dash || "" });
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const f3 = (x) => (Math.abs(x) < 5e-4 && x !== 0 ? x.toExponential(2) : x.toFixed(3));

  /* =========================================================
     1. MINI-BATCHES: A DIFFERENT LOSS CURVE EVERY STEP
  ========================================================= */
  (function () {
    if (!$("mbPlot")) return;
    const D = [[-2.515, 1.098], [-2.2, 0.768], [-1.953, 0.692], [-1.934, 0.575], [-0.782, -0.922], [-0.741, -1.208], [-0.417, -0.775], [-0.137, -0.25], [0.068, -0.013], [0.264, 0.602], [0.644, 0.978], [0.653, 1.066], [0.994, 1.01], [1.229, 0.533], [1.734, -0.4], [1.811, -0.483], [2.23, -0.893], [2.413, -0.908], [2.574, -0.977], [2.657, -0.885], [2.658, -0.903], [2.814, -0.668], [2.857, -0.562], [2.905, -0.469]];
    const W0 = 3.5, ETA = 0.2, BS = 3, WS = linspace(0, 6, 301);
    const loss = (w, idx) => idx.reduce((s, i) => s + (Math.sin(w * D[i][0]) - D[i][1]) ** 2, 0) / idx.length;
    const grad = (w, idx) => idx.reduce((s, i) => s + 2 * (Math.sin(w * D[i][0]) - D[i][1]) * Math.cos(w * D[i][0]) * D[i][0], 0) / idx.length;
    const ALL = D.map((_, i) => i), FULL = WS.map((w) => loss(w, ALL));
    let w, path, batch, r, seed = 5, timer = null, mode = "sgd", ups;
    function reset() { clearInterval(timer); timer = null; w = W0; path = [[w, null]]; batch = null; ups = 0; r = rng(seed++); mode = "sgd"; draw(); }
    function drawBatch() { const p = ALL.slice(); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p.slice(0, BS); }
    function step(full) {
      const idx = full ? ALL : drawBatch(); batch = full ? null : idx;
      const w1 = Math.min(6, Math.max(0, w - ETA * grad(w, idx)));
      const up = loss(w1, ALL) > loss(w, ALL) + 1e-9; if (up && !full) ups++;
      path.push([w1, up]); w = w1;
    }
    function draw() {
      const t = PT(), tr = [{ x: WS, y: FULL, mode: "lines", line: { color: C.blue, width: 4 }, name: "full loss L(w), all 24 points" }];
      if (batch) tr.push({ x: WS, y: WS.map((v) => loss(v, batch)), mode: "lines", line: { color: C.vio, width: 2, dash: "dash" }, name: `this batch's loss (points ${batch.map((i) => i + 1).join(", ")})` });
      const pts = path.map(([v]) => v);
      tr.push({ x: pts, y: pts.map((v) => loss(v, ALL)), mode: "markers", marker: { size: 7, color: path.map(([, u], i) => (i === 0 ? t.fg : u ? C.amber : C.grn)) }, name: "w after each step (orange: went uphill)", hovertemplate: "w = %{x:.3f}, L = %{y:.3f}<extra></extra>" });
      const last = path[path.length - 1][0];
      tr.push({ x: [last], y: [loss(last, ALL)], mode: "markers", marker: { size: 15, color: C.red, symbol: "circle-open", line: { width: 3 } }, name: "now", hoverinfo: "skip" });
      Plotly.react("mbPlot", tr, lay(t, { margin: { l: 58, r: 12, t: 60, b: 46 }, xaxis: { title: "the weight w", range: [0, 6], gridcolor: t.grid }, yaxis: { title: "loss", range: [0, 2.6], gridcolor: t.grid }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom", font: { size: 11 } } }), cfg);
      const n = path.length - 1, L = loss(w, ALL);
      $("mbOut").textContent = n === 0 ? `Start at w = ${W0}, full loss ${loss(W0, ALL).toFixed(3)}. The global minimum is near w = 2 (loss ≈ 0.01); the local one near w = 4.3 (loss ≈ 0.81).` :
        `${mode === "gd" ? "Full-batch gradient descent" : "SGD"}, ${n} steps: w = ${w.toFixed(3)}, full loss ${L.toFixed(3)}` + (mode === "sgd" ? `, ${ups} of the steps went uphill on the full loss.` : ".") +
        (Math.abs(w - 2) < 0.2 ? " It reached the global minimum." : Math.abs(w - 4.31) < 0.2 && n >= 20 ? (mode === "gd" ? " Stuck in the local minimum: the full gradient there is zero." : " Still in the local dip; reset for a new random sequence of batches (about 4 runs in 10 escape).") : "");
    }
    const run = (full) => {
      reset(); mode = full ? "gd" : "sgd";
      let k = 0; timer = setInterval(() => { step(full); k++; draw(); if (k >= 80) { clearInterval(timer); timer = null; } }, 70);
    };
    $("mbStep").addEventListener("click", () => { if (timer) return; if (mode === "gd") reset(); step(false); draw(); });
    $("mbRun").addEventListener("click", () => run(false));
    $("mbGD").addEventListener("click", () => run(true));
    $("mbReset").addEventListener("click", reset);
    window.onRetheme.push(draw);
    reset();
  })();

  /* =========================================================
     2. A SADDLE POINT
  ========================================================= */
  (function () {
    if (!$("sdSurf")) return;
    let delta = 0.0001, noise = 0, P = null;
    const f = (a, b) => a * a - b * b;
    function simulate() {
      const r = rng(7), pts = [[1.5, delta]];
      for (let k = 0; k < 150; k++) {
        const [a, b] = pts[pts.length - 1];
        const ga = 2 * a + noise * gauss(r), gb = -2 * b + noise * gauss(r), na = a - 0.1 * ga, nb = b - 0.1 * gb;
        pts.push([na, nb]); if (Math.abs(nb) > 2) break;
      }
      return pts;
    }
    function draw() {
      const t = PT(), g = linspace(-2, 2, 41);
      const tr = [{ type: "surface", x: g, y: g, z: g.map((b) => g.map((a) => f(a, b))), colorscale: "Blues", showscale: false, opacity: 0.85, hoverinfo: "skip", contours: { z: { show: true, color: "#94a3b8", width: 1 } } }];
      if (P) tr.push({ type: "scatter3d", mode: "lines+markers", x: P.map((p) => p[0]), y: P.map((p) => p[1]), z: P.map((p) => f(p[0], p[1]) + 0.05), line: { color: C.red, width: 6 }, marker: { size: 2.5, color: C.red }, hoverinfo: "skip" });
      Plotly.react("sdSurf", tr, { paper_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 0, r: 0, t: 0, b: 0 }, showlegend: false,
        scene: { xaxis: { title: "θ₁", color: t.fg }, yaxis: { title: "θ₂", color: t.fg }, zaxis: { title: "f", color: t.fg }, camera: { eye: { x: 1.6, y: -1.4, z: 1.0 } } } }, cfg);
      const L = P ? P.map((p) => f(p[0], p[1])) : [];
      Plotly.react("sdLoss", [{ y: L, mode: "lines", line: { color: C.red, width: 3 }, name: "loss" }], lay(t, { xaxis: { title: "step", gridcolor: t.grid, range: [0, 150] }, yaxis: { title: "f(θ)", gridcolor: t.grid, range: [-4, 2.5] }, showlegend: false }), cfg);
      if (!P) { $("sdOut").textContent = "Press Run to start gradient descent at (1.5, δ)."; return; }
      const flat = P.findIndex((p) => Math.abs(p[1]) > 0.5);
      $("sdOut").textContent = `θ₁ shrinks by a factor 0.8 each step, θ₂ grows by 1.2 (from the update θ₂ ← θ₂ + 0.1·2θ₂). ` + (flat > 0 ? `|θ₂| passed 0.5 after ${flat} steps; until then the loss sat near 0 on the plateau.` : "Still on the plateau after 150 steps.") + (noise ? " The noise kicks θ₂ off the ridge right away." : "");
    }
    $("sdRun").addEventListener("click", () => { P = simulate(); draw(); });
    pillGroup("sdd", (v) => { delta = +v; P = null; draw(); });
    pillGroup("sdn", (v) => { noise = +v; P = null; draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     3. ONE NESTEROV STEP BY HAND
  ========================================================= */
  (function () {
    if (!$("nsSvg")) return;
    const K = 25, ETA = 0.035, B = 0.9, th = [-3, 0.5], v = [0.3, -0.6];
    const grad = (p) => [p[0], K * p[1]], L = (p) => 0.5 * (p[0] ** 2 + K * p[1] ** 2);
    const mom = v.map((x) => B * x), la = [th[0] + mom[0], th[1] + mom[1]];
    const gH = grad(th), sH = gH.map((x) => -ETA * x), newH = [la[0] + sH[0], la[1] + sH[1]];
    const gN = grad(la), sN = gN.map((x) => -ETA * x), newN = [la[0] + sN[0], la[1] + sN[1]];
    const v2 = (a) => `(${a.map(f3).join(", ")})`;
    const STAGES = [
      ["Where we are", `θₜ = ${v2(th)}, loss ${L(th).toFixed(3)}. Velocity vₜ = ${v2(v)} (the faint arrow): we are already moving toward the valley floor θ₂ = 0.`],
      ["1. The momentum part (same for both)", `β·vₜ = 0.9 × ${v2(v)} = ${v2(mom)}. On its own it would take us to θₜ + βvₜ = ${v2(la)}, almost exactly onto the floor. This is the look-ahead point.`],
      ["2. Heavy ball: gradient at θₜ", `∇L(θₜ) = (θ₁, 25θ₂) = (−3, 25 × 0.5) = ${v2(gH)}. Gradient part of the step: −η∇L = −0.035 × ${v2(gH)} = ${v2(sH)}.<br>New point = θₜ + βvₜ − η∇L(θₜ) = ${v2(newH)}, loss ${L(newH).toFixed(3)}. The gradient was measured up the slope, where it pushes hard downward, and that push is added on top of momentum that was already enough: overshoot.`],
      ["3. Nesterov: gradient at the look-ahead point", `∇L(θₜ + βvₜ) = (−2.73, 25 × (−0.04)) = ${v2(gN)}. −η∇L = ${v2(sN)}: a small push back <i>up</i>, because at the look-ahead point the floor is already reached.<br>New point = ${v2(newN)}, loss ${L(newN).toFixed(3)}.`],
      ["4. Compare", `Heavy ball lands at θ₂ = ${f3(newH[1])}, overshooting the floor by almost as much as it started above it. Nesterov lands at θ₂ = ${f3(newN[1])}, on the floor. Same cost (one gradient each), very different result: that is why Nesterov zigzags less in the figure below.`],
    ];
    let st = 0;
    const X = (a) => 40 + (a + 3.6) * 330, Y = (b) => 165 - b * 190;
    function draw() {
      const t = PT(), svg = $("nsSvg"); svg.innerHTML = "";
      ["g", "m", "h", "n"].forEach((k, i) => defsArrow(svg, "ns" + k, [t.zero, C.vio, C.red, C.blue][i]));
      for (const c of [2, 3, 4, 5, 6, 8]) { // level curves L = c
        const pts = []; for (let a = -3.6; a <= -1.9; a += 0.02) { const q = (2 * c - a * a) / K; if (q >= 0) pts.push([a, Math.sqrt(q)]); }
        const d = (s) => pts.map(([a, b], i) => `${i ? "L" : "M"}${X(a)},${Y(s * b)}`).join(" ");
        if (pts.length) { el(svg, "path", { d: d(1), fill: "none", stroke: t.grid, "stroke-width": 1.5 }); el(svg, "path", { d: d(-1), fill: "none", stroke: t.grid, "stroke-width": 1.5 }); }
      }
      el(svg, "line", { x1: 20, y1: Y(0), x2: 630, y2: Y(0), stroke: C.grn, "stroke-dasharray": "6 5", "stroke-width": 1.5 });
      el(svg, "text", { x: 625, y: Y(0) - 8, fill: C.grn, "font-size": 13, "text-anchor": "end" }, "valley floor θ₂ = 0");
      const dot = (p, col, lbl, dx, dy) => { el(svg, "circle", { cx: X(p[0]), cy: Y(p[1]), r: 6, fill: col }); if (lbl) el(svg, "text", { x: X(p[0]) + (dx || 10), y: Y(p[1]) + (dy || -8), fill: col, "font-size": 14, "font-weight": 700 }, lbl); };
      arrow(svg, X(th[0] - 0.4 * v[0]), Y(th[1] - 0.4 * v[1]), X(th[0]), Y(th[1]), t.zero, 2, "nsg", "4 4");
      dot(th, t.fg, "θₜ", -34, -6);
      if (st >= 1) { arrow(svg, X(th[0]), Y(th[1]), X(la[0]), Y(la[1]), C.vio, 3, "nsm"); dot(la, C.vio, st >= 3 ? "look-ahead" : "θₜ + βvₜ", 10, -10); }
      if (st >= 2) { arrow(svg, X(la[0]), Y(la[1]), X(newH[0]), Y(newH[1]), C.red, 3, "nsh"); dot(newH, C.red, "heavy ball", 12, 20); }
      if (st >= 3) { arrow(svg, X(la[0]), Y(la[1]), X(newN[0]), Y(newN[1]), C.blue, 3, "nsn"); dot(newN, C.blue, "Nesterov", 12, 22); }
      const [h, b] = STAGES[st];
      $("nsPanel").innerHTML = `<h4>${h}</h4><div class="mono">${b}</div>`;
      $("nsPrev").disabled = st === 0; $("nsNext").disabled = st === STAGES.length - 1;
    }
    $("nsNext").addEventListener("click", () => { st = Math.min(STAGES.length - 1, st + 1); draw(); });
    $("nsPrev").addEventListener("click", () => { st = Math.max(0, st - 1); draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     4. ONE LEARNING RATE CANNOT SUIT BOTH DIRECTIONS
  ========================================================= */
  (function () {
    if (!$("adPlot")) return;
    const K = 50, START = [-4, 1], N = 60, f = (a, b) => 0.5 * (a * a + K * b * b);
    const M = {
      gdS: { name: "gradient descent, η = 0.015", eta: 0.015 },
      gdL: { name: "gradient descent, η = 0.041", eta: 0.041 },
      sign: { name: "sign steps, η = 0.15", eta: 0.15 },
      adam: { name: "Adam, η = 0.15", eta: 0.15 },
    };
    let meth = "gdS";
    function simulate(k) {
      const { eta } = M[k]; let [a, b] = START, m = [0, 0], v = [0, 0]; const P = [[a, b]];
      for (let t = 1; t <= N; t++) {
        const g = [a, K * b];
        if (k === "gdS" || k === "gdL") { a -= eta * g[0]; b -= eta * g[1]; }
        else if (k === "sign") { a -= eta * Math.sign(g[0]); b -= eta * Math.sign(g[1]); }
        else {
          for (let i = 0; i < 2; i++) { m[i] = 0.9 * m[i] + 0.1 * g[i]; v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i]; }
          const st = [0, 1].map((i) => (eta * (m[i] / (1 - 0.9 ** t))) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8));
          a -= st[0]; b -= st[1];
        }
        P.push([a, b]);
      }
      return P;
    }
    function draw() {
      const t = PT(), xs = linspace(-4.5, 1.5, 80), ys = linspace(-1.5, 1.5, 60), P = simulate(meth);
      Plotly.react("adPlot", [
        { x: xs, y: ys, z: ys.map((b) => xs.map((a) => Math.log10(f(a, b) + 1e-3))), type: "contour", showscale: false, colorscale: "Blues", reversescale: true, opacity: 0.55, contours: { coloring: "lines" }, hoverinfo: "skip" },
        { x: P.map((p) => p[0]), y: P.map((p) => p[1]), mode: "lines+markers", line: { color: C.red, width: 2 }, marker: { size: 4 }, name: M[meth].name },
        { x: [0], y: [0], mode: "markers", marker: { size: 12, color: C.grn, symbol: "star" }, name: "minimum", hoverinfo: "skip" },
      ], lay(t, { xaxis: { title: "θ₁ (gentle direction)", range: [-4.5, 1.5], gridcolor: t.grid, zeroline: false }, yaxis: { title: "θ₂ (steep direction)", range: [-1.5, 1.5], gridcolor: t.grid, zeroline: false } }), cfg);
      const last = P[N], lv = f(...last);
      const msg = { gdS: "Stable across the steep direction, but the gentle direction crawls: θ₁ is still far from 0.", gdL: "Good progress along θ₁, but across the steep direction each step overshoots a little more: it is diverging (the stability limit is η < 2/50 = 0.04).", sign: "Equal progress along both directions, then it bounces back and forth by ±η around the minimum and never settles.", adam: "Each coordinate steps in units of its own gradient size, with momentum: fast along both directions, and the steps shrink as it settles." }[meth];
      $("adOut").textContent = `After ${N} steps: θ = (${last.map((x) => x.toFixed(3)).join(", ")}), loss ${lv > 1e4 ? lv.toExponential(1) : lv.toFixed(4)}. ${msg}`;
    }
    pillGroup("adm", (v) => { meth = v; draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     5. ADAM BY HAND
  ========================================================= */
  (function () {
    if (!$("atTab")) return;
    const G = [2.0, 1.6, 2.4, -0.4, 1.8], B1 = 0.9, B2 = 0.999, ETA = 0.1, EPS = 1e-8;
    let k = 0, par = "A";
    function rows() {
      const s = par === "A" ? 1 : 0.01; let m = 0, v = 0; const R = [];
      G.forEach((g0, i) => {
        const t = i + 1, g = g0 * s, m0 = m, v0 = v;
        m = B1 * m + (1 - B1) * g; v = B2 * v + (1 - B2) * g * g;
        const mh = m / (1 - B1 ** t), vh = v / (1 - B2 ** t);
        R.push({ t, g, m0, v0, m, v, mh, vh, step: (ETA * mh) / (Math.sqrt(vh) + EPS), unc: (ETA * m) / (Math.sqrt(v) + EPS), sgd: ETA * g });
      });
      return R;
    }
    const n = (x) => (x === 0 ? "0" : Math.abs(x) < 0.001 ? x.toExponential(3) : x.toFixed(4));
    function draw() {
      const R = rows();
      $("atTab").innerHTML = `<table class="data-table"><thead><tr><th>t</th><th>g</th><th>m</th><th>v</th><th>m̂</th><th>v̂</th><th>Adam step</th><th>plain GD step ηg</th><th>uncorrected step</th></tr></thead><tbody>` +
        R.map((r, i) => `<tr class="${i + 1 === k ? "now" : i + 1 > k ? "later" : ""}"><td>${r.t}</td><td class="mono">${n(r.g)}</td><td class="mono">${n(r.m)}</td><td class="mono">${n(r.v)}</td><td class="mono">${n(r.mh)}</td><td class="mono">${n(r.vh)}</td><td class="mono"><b>${r.step.toFixed(4)}</b></td><td class="mono">${n(r.sgd)}</td><td class="mono">${r.unc.toFixed(4)}</td></tr>`).join("") + "</tbody></table>";
      if (k === 0) { $("atPanel").innerHTML = `<h4>Start</h4><div class="mono">m₀ = 0, v₀ = 0. Press "Next step".</div>`; }
      else {
        const r = R[k - 1];
        $("atPanel").innerHTML = `<h4>Step ${r.t}, parameter ${par}</h4><div class="mono">` +
          `m = 0.9 × ${n(r.m0)} + 0.1 × ${n(r.g)} = ${n(r.m)}<br>` +
          `v = 0.999 × ${n(r.v0)} + 0.001 × ${n(r.g)}² = ${n(r.v)}<br>` +
          `m̂ = m / (1 − 0.9^${r.t}) = ${n(r.m)} / ${(1 - B1 ** r.t).toFixed(4)} = ${n(r.mh)}<br>` +
          `v̂ = v / (1 − 0.999^${r.t}) = ${n(r.v)} / ${(1 - B2 ** r.t).toFixed(6)} = ${n(r.vh)}<br>` +
          `step = η m̂ / (√v̂ + ε) = 0.1 × ${n(r.mh)} / ${n(Math.sqrt(r.vh))} = <b>${r.step.toFixed(4)}</b>` +
          `</div><div style="margin-top:6px">` + (par === "B" ? "Every number in the averages is 100 or 10,000 times smaller than for A, but the ratio m̂/√v̂ is the same, so the step is the same." : r.t === 4 ? "The gradient flipped sign, but m̂ is still positive: momentum keeps the step going the same way, only shorter." : r.t === 1 ? "At t = 1 the corrections turn m̂ and v̂ into exactly g and g², so the step is η × sign(g) = 0.1." : "") + "</div>";
      }
      $("atPrev").disabled = k === 0; $("atNext").disabled = k === G.length;
    }
    $("atNext").addEventListener("click", () => { k = Math.min(G.length, k + 1); draw(); });
    $("atPrev").addEventListener("click", () => { k = Math.max(0, k - 1); draw(); });
    pillGroup("atp", (v) => { par = v; draw(); });
    draw();
  })();

  /* =========================================================
     6. GRADIENT CLIPPING
  ========================================================= */
  (function () {
    if (!$("clSvg")) return;
    function draw() {
      const t = PT(), svg = $("clSvg"), g = [+$("clG1").value, +$("clG2").value], c = +$("clC").value; svg.innerHTML = "";
      $("clG1v").textContent = g[0]; $("clG2v").textContent = g[1]; $("clCv").textContent = c;
      ["r", "n", "v"].forEach((k, i) => defsArrow(svg, "cl" + k, [t.zero, C.grn, C.pink][i]));
      const O = 210, s = 48, X = (a) => O + a * s, Y = (b) => O - b * s;
      for (let i = -4; i <= 4; i++) { el(svg, "line", { x1: X(i), y1: 15, x2: X(i), y2: 405, stroke: t.grid }); el(svg, "line", { x1: 15, y1: Y(i), x2: 405, y2: Y(i), stroke: t.grid }); }
      el(svg, "line", { x1: 15, y1: O, x2: 405, y2: O, stroke: t.zero }); el(svg, "line", { x1: O, y1: 15, x2: O, y2: 405, stroke: t.zero });
      el(svg, "circle", { cx: O, cy: O, r: c * s, fill: "rgba(74,222,128,0.08)", stroke: C.grn, "stroke-width": 1.5, "stroke-dasharray": "5 4" });
      el(svg, "rect", { x: X(-c), y: Y(c), width: 2 * c * s, height: 2 * c * s, fill: "none", stroke: C.pink, "stroke-width": 1.5, "stroke-dasharray": "5 4" });
      const L = Math.hypot(...g), fN = Math.min(1, c / (L || 1)), gn = g.map((x) => x * fN), gv = g.map((x) => Math.max(-c, Math.min(c, x)));
      if (L > 0) {
        arrow(svg, O, O, X(g[0]), Y(g[1]), t.zero, 3, "clr");
        el(svg, "text", { x: X(g[0]) + 8, y: Y(g[1]) - 6, fill: t.fg, "font-size": 14 }, `g = (${g.join(", ")})`);
        arrow(svg, O, O, X(gv[0]), Y(gv[1]), C.pink, 3, "clv");
        arrow(svg, O, O, X(gn[0]), Y(gn[1]), C.grn, 3.5, "cln");
      }
      const ang = (v) => ((Math.atan2(v[1], v[0]) * 180) / Math.PI).toFixed(1);
      $("clOut").textContent = L === 0 ? "Zero gradient: nothing to clip." : L <= c ? `‖g‖ = ${L.toFixed(2)} ≤ c = ${c}: norm clipping leaves it alone.` + (gv.some((x, i) => x !== g[i]) ? ` Value clipping still changes it to (${gv.join(", ")}).` : "") :
        `‖g‖ = √(${g[0]}² + ${g[1]}²) = ${L.toFixed(2)} > c = ${c}, so multiply by c/‖g‖ = ${fN.toFixed(3)}: norm-clipped (${gn.map((x) => x.toFixed(2)).join(", ")}), angle ${ang(gn)}° (unchanged). Value-clipped (${gv.join(", ")}), angle ${ang(gv)}°.`;
    }
    ["clG1", "clG2", "clC"].forEach((id) => $(id).addEventListener("input", draw));
    window.onRetheme.push(draw); draw();
  })();
})();
