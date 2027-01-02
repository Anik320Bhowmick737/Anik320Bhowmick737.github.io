/* =========================================================
   OPTIMIZATION: the one-neuron, two-point problem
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
  const X = [0.5, 2.5], Y = [0.2, 0.9];
  const sig = (z) => 1 / (1 + Math.exp(-z));
  const loss = (w, b) => 0.5 * X.reduce((s, x, i) => s + (sig(w * x + b) - Y[i]) ** 2, 0);
  const grad = (w, b) => X.reduce((g, x, i) => { const f = sig(w * x + b), d = (f - Y[i]) * f * (1 - f); return [g[0] + d * x, g[1] + d]; }, [0, 0]);

  /* 1. the guessing table */
  (function () {
    if (!$("n1Guess")) return;
    const G = [[0.5, 0, "a start"], [-0.1, 0, "worse: pushed the wrong way"], [0.94, -0.94, "better"], [1.42, -1.73, "better still"], [1.78, -2.27, "almost perfect"]];
    let prev = null;
    $("n1Guess").innerHTML = G.map(([w, b, v]) => { const L = loss(w, b); const r = `<tr><td class="mono">(${w}, ${b})</td><td class="mono">${sig(w * 0.5 + b).toFixed(3)}</td><td class="mono">${sig(w * 2.5 + b).toFixed(3)}</td><td class="mono">${L < 1e-4 ? L.toExponential(1) : L.toFixed(4)}</td><td>${v}</td></tr>`; prev = L; return r; }).join("");
  })();

  /* 2. which direction is downhill? */
  (function () {
    if (!$("tySvg")) return;
    const G = [1, 0.5], gn = Math.hypot(...G), ga = Math.atan2(G[1], G[0]);
    function draw() {
      const t = PT(), svg = $("tySvg"), beta = (+$("tyB").value * Math.PI) / 180; svg.innerHTML = "";
      $("tyBv").textContent = `${$("tyB").value}°`;
      const O = [210, 160], R = 110;
      for (let a = 0; a < 360; a += 5) {
        const th = ga + (a * Math.PI) / 180, c = Math.cos((a * Math.PI) / 180), th2 = ga + ((a + 5) * Math.PI) / 180;
        el(svg, "path", { d: `M${O[0] + R * Math.cos(th)},${O[1] - R * Math.sin(th)} A${R},${R} 0 0 0 ${O[0] + R * Math.cos(th2)},${O[1] - R * Math.sin(th2)}`, stroke: c < 0 ? `rgba(56,189,248,${0.2 + 0.8 * -c})` : `rgba(244,114,182,${0.2 + 0.8 * c})`, "stroke-width": 14, fill: "none" });
      }
      const mk = (id, col) => { let d = svg.querySelector("defs"); if (!d) d = el(svg, "defs", {}); const m = el(d, "marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto" }); el(m, "path", { d: "M0,0 L10,5 L0,10 z", fill: col }); };
      mk("tyG", "#f59e0b"); mk("tyU", "#4ade80");
      el(svg, "line", { x1: O[0], y1: O[1], x2: O[0] + 80 * Math.cos(ga), y2: O[1] - 80 * Math.sin(ga), stroke: "#f59e0b", "stroke-width": 3, "marker-end": "url(#tyG)" });
      el(svg, "text", { x: O[0] + 88 * Math.cos(ga), y: O[1] - 88 * Math.sin(ga) - 4, fill: "#f59e0b", "font-size": 14, "font-weight": 700 }, "∇L");
      const ua = ga + beta;
      el(svg, "line", { x1: O[0], y1: O[1], x2: O[0] + 95 * Math.cos(ua), y2: O[1] - 95 * Math.sin(ua), stroke: "#4ade80", "stroke-width": 3, "marker-end": "url(#tyU)" });
      el(svg, "text", { x: O[0] + 104 * Math.cos(ua) - 6, y: O[1] - 104 * Math.sin(ua) + 5, fill: "#4ade80", "font-size": 14, "font-weight": 700 }, "u");
      el(svg, "circle", { cx: O[0], cy: O[1], r: 5, fill: t.fg });
      const ch = gn * Math.cos(beta);
      $("tyOut").textContent = `‖u‖ = 1, ‖∇L‖ = ${gn.toFixed(3)}, cos β = ${Math.cos(beta).toFixed(3)}: first-order change per unit of η = ${ch.toFixed(3)}. ` + (Math.abs(+$("tyB").value - 180) < 1 ? "The most negative value possible: this is steepest descent." : ch < 0 ? "Downhill, but not as steeply as straight against the gradient." : "Uphill: this direction makes the loss worse.");
    }
    $("tyB").addEventListener("input", draw);
    window.onRetheme.push(draw); draw();
  })();

  /* 3. GD, momentum and Nesterov on the two-point loss surface */
  (function () {
    if (!$("n1Cont")) return;
    const START = [-4, 0], ETA = 1, B = 0.9, N = 500;
    const ws = Array.from({ length: 61 }, (_, i) => -6 + i * 0.2), bs = Array.from({ length: 61 }, (_, i) => -6 + i * 0.2);
    const Z = bs.map((b) => ws.map((w) => loss(w, b)));
    let meth = "gd", P = null, shown = 0, raf = null;
    function simulate() {
      let th = START.slice(), v = [0, 0]; const path = [th.slice()];
      for (let k = 0; k < N; k++) {
        const at = meth === "nag" ? [th[0] + B * v[0], th[1] + B * v[1]] : th, g = grad(...at);
        if (meth === "gd") th = [th[0] - ETA * g[0], th[1] - ETA * g[1]];
        else { v = [B * v[0] - ETA * g[0], B * v[1] - ETA * g[1]]; th = [th[0] + v[0], th[1] + v[1]]; }
        path.push(th.slice());
      }
      return path;
    }
    function draw(light) {
      const t = PT(), cur = P ? P[shown] : START, sub = P ? P.slice(0, shown + 1) : [START];
      if (!light) Plotly.react("n1Surf", [
        { type: "surface", x: ws, y: bs, z: Z, colorscale: "Blues", reversescale: true, showscale: false, opacity: 0.9, hoverinfo: "skip", contours: { z: { show: true, color: "#94a3b8", width: 1, start: 0, end: 0.45, size: 0.03 } } },
        { type: "scatter3d", mode: "lines+markers", x: sub.map((p) => p[0]), y: sub.map((p) => p[1]), z: sub.map((p) => loss(...p) + 0.005), line: { color: "#f87171", width: 5 }, marker: { size: 2, color: "#f87171" }, hoverinfo: "skip" },
      ], { paper_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 0, r: 0, t: 0, b: 0 }, showlegend: false, scene: { xaxis: { title: "w", color: t.fg }, yaxis: { title: "b", color: t.fg }, zaxis: { title: "loss", color: t.fg }, camera: { eye: { x: -1.4, y: -1.5, z: 1.0 } } } }, cfg);
      Plotly.react("n1Cont", [
        { type: "contour", x: ws, y: bs, z: Z, colorscale: "Blues", reversescale: true, showscale: false, contours: { start: 0, end: 0.45, size: 0.03, coloring: "lines" }, line: { width: 1.2 }, hoverinfo: "skip" },
        { x: sub.map((p) => p[0]), y: sub.map((p) => p[1]), mode: "lines", line: { color: "#f87171", width: 2 }, hoverinfo: "skip" },
        { x: [cur[0]], y: [cur[1]], mode: "markers", marker: { size: 10, color: "#f87171" }, hoverinfo: "skip" },
        { x: [START[0]], y: [START[1]], mode: "markers", marker: { size: 11, color: t.fg, symbol: "circle-open", line: { width: 2 } }, hoverinfo: "skip" },
      ], { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 46, r: 10, t: 10, b: 40 }, showlegend: false, xaxis: { title: "w", range: [-6, 6], gridcolor: t.grid }, yaxis: { title: "b", range: [-6, 6], gridcolor: t.grid } }, cfg);
      const xs = Array.from({ length: 101 }, (_, i) => -0.5 + i * 0.04);
      Plotly.react("n1Fit", [
        { x: xs, y: xs.map((x) => sig(cur[0] * x + cur[1])), mode: "lines", line: { color: "#4ade80", width: 3 }, name: "current f(x)" },
        { x: X, y: Y, mode: "markers", marker: { size: 11, color: "#f59e0b" }, name: "the two points" },
      ], { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 46, r: 10, t: 30, b: 40 }, legend: { orientation: "h", x: 0, y: 1.08 }, xaxis: { title: "x", gridcolor: t.grid }, yaxis: { title: "f(x)", range: [0, 1], gridcolor: t.grid } }, cfg);
      const L = loss(...cur), g = grad(...cur);
      $("n1Out").textContent = `Step ${P ? shown : 0}: (w, b) = (${cur[0].toFixed(2)}, ${cur[1].toFixed(2)}), loss ${L < 1e-4 ? L.toExponential(1) : L.toFixed(4)}, gradient size ${Math.hypot(...g).toExponential(1)}.` +
        (!P ? " Press Run." : shown < N ? "" : meth === "gd" ? " Still on the plateau: the gradient there is around 10⁻³, so each step moves by about that much." : " Reached the valley; the curve now passes through both points.");
    }
    $("n1Run").addEventListener("click", () => {
      cancelAnimationFrame(raf); P = simulate(); shown = 0;
      const f = () => { shown = Math.min(N, shown + 5); draw(shown < N && shown % 100 !== 0); if (shown < N) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
    });
    pillGroup("n1m", (v) => { cancelAnimationFrame(raf); meth = v; P = null; shown = 0; draw(); });
    window.onRetheme.push(() => draw()); draw();
  })();
})();
