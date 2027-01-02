/* =========================================================
   ACTIVATIONS: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const sig = (z) => 1 / (1 + Math.exp(-z));

  /* =========================================================
     1. ZERO-CENTERED INPUTS: SGD PATHS
  ========================================================= */
  (function () {
    if (!$("zcPlot")) return;
    const WT = [2, -2], ETA = 0.5, N = 60;
    let P = null, shown = 0, raf = null;
    function simulate(kind) {
      const r = rng(5); let w = [0, 0]; const path = [w.slice()];
      for (let k = 0; k < N; k++) {
        const u = [r(), r()], h = kind === "sig" ? u.map((v) => sig(4 * (v - 0.5))) : u.map((v) => Math.tanh(4 * (v - 0.5)));
        const err = w[0] * h[0] + w[1] * h[1] - (WT[0] * h[0] + WT[1] * h[1]);
        w = [w[0] - ETA * err * h[0], w[1] - ETA * err * h[1]]; path.push(w.slice());
      }
      return path;
    }
    function draw() {
      const t = PT(), tr = [{ x: [WT[0]], y: [WT[1]], mode: "markers", marker: { size: 14, color: "#4ade80", symbol: "star" }, name: "target (2, −2)" }, { x: [0], y: [0], mode: "markers", marker: { size: 10, color: t.fg, symbol: "circle-open", line: { width: 2 } }, name: "start" }];
      if (P) {
        const a = P.sig.slice(0, shown + 1), b = P.tanh.slice(0, shown + 1);
        tr.push({ x: a.map((p) => p[0]), y: a.map((p) => p[1]), mode: "lines+markers", line: { color: "#f472b6", width: 2 }, marker: { size: 4 }, name: "sigmoid inputs (all positive)" });
        tr.push({ x: b.map((p) => p[0]), y: b.map((p) => p[1]), mode: "lines+markers", line: { color: "#38bdf8", width: 2 }, marker: { size: 4 }, name: "tanh inputs (both signs)" });
      }
      Plotly.react("zcPlot", tr, { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 12, t: 60, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" },
        xaxis: { title: "w₁", range: [-0.7, 2.8], gridcolor: t.grid, zerolinecolor: t.zero }, yaxis: { title: "w₂", range: [-2.7, 0.8], gridcolor: t.grid, zerolinecolor: t.zero, scaleanchor: "x" } }, cfg);
      if (!P) { $("zcOut").textContent = "Press Run. Both start at (0, 0) and must reach (2, −2): w₁ up and w₂ down."; return; }
      const d = (p) => Math.hypot(p[0] - WT[0], p[1] - WT[1]);
      $("zcOut").textContent = `Step ${shown}: distance to the target, sigmoid inputs ${d(P.sig[shown]).toFixed(2)}, tanh inputs ${d(P.tanh[shown]).toFixed(2)}. Every pink step is a multiple of (h₁, h₂) with both h's positive: it moves w₁ and w₂ the same way, so reaching "w₁ up, w₂ down" takes a zig-zag.`;
    }
    $("zcRun").addEventListener("click", () => {
      cancelAnimationFrame(raf); P = { sig: simulate("sig"), tanh: simulate("tanh") }; shown = 0;
      const f = () => { shown = Math.min(N, shown + 1); draw(); if (shown < N) raf = setTimeout(() => requestAnimationFrame(f), 60); }; f();
    });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. VANISHING GRADIENT THROUGH A CHAIN OF FIVE NEURONS
  ========================================================= */
  (function () {
    if (!$("vcSvg")) return;
    const W = [0.8, 1.2, 0.9, 1.5, 1.1];
    let act = "sig", shown = 6, timer = null;
    function calc() {
      const a = act === "sig" ? sig : (z) => Math.max(0, z), da = act === "sig" ? (z) => sig(z) * (1 - sig(z)) : (z) => (z > 0 ? 1 : 0);
      let h = 1; const Z = [], Hs = [1];
      W.forEach((w) => { const z = w * h; Z.push(z); h = a(z); Hs.push(h); });
      // gradient arriving at each neuron's output h_k (k = 5 … 1), and at the input h_0
      const G = new Array(6); G[5] = 1;
      for (let k = 4; k >= 0; k--) G[k] = G[k + 1] * da(Z[k]) * W[k];
      return { Z, Hs, G, da };
    }
    function draw() {
      const t = PT(), svg = $("vcSvg"), c = calc(); svg.innerHTML = "";
      const X = (k) => 70 + k * 124, Y = 70;
      for (let k = 0; k <= 5; k++) {
        if (k < 5) el(svg, "line", { x1: X(k) + 26, y1: Y, x2: X(k + 1) - 26, y2: Y, stroke: t.zero, "stroke-width": 2 });
        if (k < 5) el(svg, "text", { x: (X(k) + X(k + 1)) / 2, y: Y - 10, fill: t.zero, "font-size": 13, "text-anchor": "middle" }, `w = ${W[k]}`);
        el(svg, "circle", { cx: X(k), cy: Y, r: 26, fill: k === 0 ? "rgba(250,204,21,0.25)" : "rgba(56,189,248,0.2)", stroke: k === 0 ? "#facc15" : "#38bdf8", "stroke-width": 2 });
        el(svg, "text", { x: X(k), y: Y + 5, fill: t.fg, "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, k === 0 ? "x = 1" : `h${"₁₂₃₄₅"[k - 1]}`);
        // log-scale bar for the gradient at h_k: each factor 10 = 30 px, from 1 down to 1e-5
        const on = 5 - k < shown, g = Math.abs(c.G[k]);
        const base = 270, len = g > 0 ? Math.max(0, (5 + Math.log10(g)) * 30) : 0;
        if (k === 0 || true) {
          for (let d = 0; d <= 5; d++) el(svg, "line", { x1: X(k) - 24, y1: base - d * 30, x2: X(k) + 24, y2: base - d * 30, stroke: t.grid });
        }
        if (on) {
          el(svg, "rect", { x: X(k) - 18, y: base - len, width: 36, height: len, rx: 3, fill: g < 0.01 ? "#f472b6" : "#4ade80" });
          el(svg, "text", { x: X(k), y: base - len - 6, fill: t.fg, "font-size": 12, "text-anchor": "middle" }, g === 0 ? "0" : g < 1e-3 ? g.toExponential(1) : g.toFixed(3));
        }
      }
      el(svg, "text", { x: 4, y: 150, fill: t.zero, "font-size": 11 }, "1");
      el(svg, "text", { x: 4, y: 272, fill: t.zero, "font-size": 11 }, "10⁻⁵");
      const f3 = (v) => v.toFixed(3);
      let h = `<table class="data-table"><thead><tr><th>neuron k</th><th>z = w·h<sub>k−1</sub></th><th>slope a′(z)</th><th>× weight w</th><th>gradient at h<sub>k−1</sub></th></tr></thead><tbody>`;
      for (let k = 4; k >= 0; k--) h += `<tr><td>${k + 1}</td><td class="mono">${W[k]} × ${f3(c.Hs[k])} = ${f3(c.Z[k])}</td><td class="mono">${f3(c.da(c.Z[k]))}</td><td class="mono">${W[k]}</td><td class="mono">${f3(c.G[k + 1])} × ${f3(c.da(c.Z[k]))} × ${W[k]} = ${c.G[k] < 1e-3 ? c.G[k].toExponential(2) : f3(c.G[k])}</td></tr>`;
      $("vcTab").innerHTML = h + "</tbody></table>";
      const prodS = c.Z.reduce((p, z) => p * c.da(z), 1);
      $("vcOut").textContent = act === "sig" ? `The five sigmoid slopes multiply to ${prodS.toExponential(2)}: even with weights above 1, the gradient reaching the input is ${c.G[0].toExponential(2)}, about ${Math.round(1 / c.G[0])} times smaller than at the top.` :
        `Every pre-activation is positive, so every ReLU slope is exactly 1 and the gradient at the input is just the product of the weights, 0.8 × 1.2 × 0.9 × 1.5 × 1.1 = ${c.G[0].toFixed(3)}. Nothing vanishes.`;
    }
    function play() { clearInterval(timer); shown = 0; draw(); timer = setInterval(() => { shown++; draw(); if (shown >= 6) clearInterval(timer); }, 600); }
    $("vcPlay").addEventListener("click", play);
    pillGroup("vca", (v) => { act = v; clearInterval(timer); shown = 6; draw(); });
    window.onRetheme.push(draw); draw();
  })();
})();
