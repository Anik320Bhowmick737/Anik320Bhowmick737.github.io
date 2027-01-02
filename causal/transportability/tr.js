/* =========================================================
   TRANSPORTABILITY: reweighting trials, selection diagrams, invariance under shift
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const cfg = { responsive: true, displayModeBar: false };
  const T = () => (window.PT ? PT() : { bg: "#111827", fg: "#ffffff", grid: "#1f2937" });
  const fg = () => T().fg;
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  function el(p, tag, a, txt) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; p.appendChild(e); return e; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
  const redraws = []; window.onRetheme = window.onRetheme || []; window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function pills(attr, cb) { const bs = [...document.querySelectorAll(`[${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { setActive(bs, b); cb(b.getAttribute(attr)); })); return bs; }
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const sig = (z) => 1 / (1 + Math.exp(-z));
  function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } } return M.map((r, i) => r[n] / r[i]); }
  function ols(F, y) { const p = F[0].length, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0); F.forEach((f, i) => { for (let j = 0; j < p; j++) { b[j] += f[j] * y[i]; for (let k = 0; k < p; k++) A[j][k] += f[j] * f[k]; } }); return solve(A, b); }
  function logit(F, t) { // Newton's method for logistic regression
    const p = F[0].length; let w = new Array(p).fill(0);
    for (let it = 0; it < 25; it++) { const H = Array.from({ length: p }, () => new Array(p).fill(0)), g = new Array(p).fill(0);
      F.forEach((f, i) => { const q = sig(f.reduce((s, v, j) => s + v * w[j], 0)), d = q * (1 - q); for (let j = 0; j < p; j++) { g[j] += (t[i] - q) * f[j]; for (let k = 0; k < p; k++) H[j][k] += d * f[j] * f[k]; } });
      for (let j = 0; j < p; j++) H[j][j] += 1e-6; const step = solve(H, g); w = w.map((v, j) => v + step[j]); if (Math.hypot(...step) < 1e-8) break; }
    return (f) => sig(f.reduce((s, v, j) => s + v * w[j], 0));
  }
  const OR = "#f59e0b", BL = "#38bdf8", GR = "#22c55e", RD = "#ef4444", VI = "#a78bfa", GY = "#94a3b8";
  const tauA = (a) => 6 - 0.1 * (a - 20); // effect shrinks with age: 6 at 20, 1 at 70

  /* ---------- 1. transporting a trial to a target population ---------- */
  (function () {
    if (!$("twPlot")) return;
    const s = $("twS"), sv = $("twSv");
    function draw() {
      const mu = +s.value, t = T(), r = rng(12); sv.textContent = mu.toFixed(0);
      const trial = [], target = [];
      for (let i = 0; i < 1000; i++) { const a = Math.min(80, Math.max(18, 38 + 10 * gauss(r))), tt = r() < 0.5 ? 1 : 0; trial.push({ a, t: tt, y: 50 - 0.2 * a + tt * tauA(a) + 3 * gauss(r) }); }
      for (let i = 0; i < 2000; i++) target.push({ a: Math.min(80, Math.max(18, mu + 7 * gauss(r))) });
      // participation model: logistic regression of S (1 = trial) on age and age squared, on the stacked samples
      const F = (a) => [1, (a - 45) / 15, ((a - 45) / 15) ** 2], st = [...trial.map((d) => ({ a: d.a, s: 1 })), ...target.map((d) => ({ a: d.a, s: 0 }))];
      const pS = logit(st.map((d) => F(d.a)), st.map((d) => d.s));
      const w = trial.map((d) => { const p = Math.min(0.999, Math.max(0.001, pS(F(d.a)))); return (1 - p) / p; }); // inverse odds of participation
      const wm = (sel) => { let a = 0, b = 0; trial.forEach((d, i) => { if (sel(d)) { a += w[i] * d.y; b += w[i]; } }); return a / b; };
      const iosw = wm((d) => d.t) - wm((d) => !d.t), sw = w.reduce((q, v) => q + v, 0), ess = (sw * sw) / w.reduce((q, v) => q + v * v, 0);
      const trialATE = mean(trial.filter((d) => d.t).map((d) => d.y)) - mean(trial.filter((d) => !d.t).map((d) => d.y));
      // outcome model: linear regression with a treatment-by-age interaction, averaged over the target's ages
      const b = ols(trial.map((d) => [1, d.a, d.t, d.t * d.a]), trial.map((d) => d.y)), gform = mean(target.map((d) => b[2] + b[3] * d.a)), truth = mean(target.map((d) => tauA(d.a)));
      const ax = [...Array(63).keys()].map((k) => 18 + k);
      Plotly.react("twPlot", [{ x: trial.map((d) => d.a), type: "histogram", histnorm: "probability density", xbins: { start: 18, end: 80, size: 2 }, marker: { color: BL }, opacity: 0.6, name: "trial participants" },
        { x: target.map((d) => d.a), type: "histogram", histnorm: "probability density", xbins: { start: 18, end: 80, size: 2 }, marker: { color: OR }, opacity: 0.6, name: "target population" },
        { x: ax, y: ax.map(tauA), yaxis: "y2", mode: "lines", line: { color: GR, width: 3 }, name: "effect τ(age) (right axis)" }],
        lay(t, { barmode: "overlay", margin: { l: 58, r: 58, t: 10, b: 46 }, xaxis: { title: "age", range: [18, 80], gridcolor: t.grid }, yaxis: { title: "share of people", gridcolor: t.grid }, yaxis2: { title: "effect", overlaying: "y", side: "right", range: [0, 7], showgrid: false } }), cfg);
      $("twOut").innerHTML = `True average effect in the target population: <b>${truth.toFixed(2)}</b>. Trial estimate applied as it is: <b>${trialATE.toFixed(2)}</b>. Reweighted by inverse odds of participation: <b>${iosw.toFixed(2)}</b>. Outcome model averaged over the target: <b>${gform.toFixed(2)}</b>. Effective sample size of the reweighted trial: ${ess.toFixed(0)} of 1,000.` + (mu >= 58 ? " The target is mostly older than almost everyone in the trial. The weights pile onto a few old participants, so the weighted estimate rests on a handful of people; the outcome model extrapolates a straight line beyond the trial's ages, which is right here only because the simulated effect is exactly linear." : "");
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 2. selection diagrams ---------- */
  (function () {
    const svg = $("sdSvg"); if (!svg) return;
    let c = "z";
    const CASES = {
      z: { e: [["S", "Z"]], txt: "The populations differ only in how common each value of Z is (S points into Z). Effects given Z are the same in both, so the target effect is the trial's τ(z) averaged over the target's distribution of Z: reweight or standardize." },
      y: { e: [["S", "Y"]], txt: "The populations differ in the baseline level of Y (S points into Y directly), for reasons that do not interact with treatment. Levels differ, but if the difference adds the same amount with and without treatment, the effect carries over; whether it does is an assumption the graph alone cannot settle." },
      u: { e: [["S", "U"]], txt: "The populations differ in an unmeasured effect modifier U. The trial's effect cannot be adjusted to the target without measuring U, or bounding how much it changes: not transportable from these data." },
      m: { e: [["S", "M"]], txt: "The populations differ in how the treatment changes the mediator M (say, how often the drug is actually taken). Transportable if M is measured in the target too: combine the target's distribution of M given T with the trial's effect of M on Y." },
    };
    function draw() {
      const f = fg(); svg.innerHTML = ""; el(svg, "defs", {}); const d = svg.querySelector("defs");
      [["sdA", f], ["sdR", RD]].forEach(([id, col]) => { const m = el(d, "marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }); el(m, "path", { d: "M0,0 L10,5 L0,10 z", fill: col }); });
      const P = { T: [110, 180], M: [300, 180], Y: [490, 180], Z: [300, 70], U: [560, 70], S: [150, 60] }, show = ["T", "Y", "Z", "S"].concat(c === "m" ? ["M"] : []).concat(c === "u" ? ["U"] : []);
      const edge = (a, b, col) => { const [x1, y1] = P[a], [x2, y2] = P[b], L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L; el(svg, "path", { d: `M${x1 + ux * 28},${y1 + uy * 28} L${x2 - ux * 30},${y2 - uy * 30}`, stroke: col, "stroke-width": 2, fill: "none", "marker-end": `url(#${col === RD ? "sdR" : "sdA"})`, "stroke-dasharray": a === "U" ? "5 4" : "none" }); };
      if (c === "m") { edge("T", "M", f); edge("M", "Y", f); } else edge("T", "Y", f);
      edge("Z", c === "m" ? "M" : "T", f); edge("Z", "Y", f); if (c === "u") edge("U", "Y", f);
      CASES[c].e.forEach(([a, b]) => { if (b === "U") { el(svg, "path", { d: `M${P.S[0] + 26},${P.S[1] - 6} Q 360,-6 ${P.U[0] - 24},${P.U[1] - 12}`, stroke: RD, "stroke-width": 2, fill: "none", "marker-end": "url(#sdR)" }); } else edge(a, b, RD); });
      show.forEach((k) => { const sq = k === "S"; if (sq) el(svg, "rect", { x: P[k][0] - 24, y: P[k][1] - 24, width: 48, height: 48, rx: 6, fill: "none", stroke: RD, "stroke-width": 2.2 }); else el(svg, "circle", { cx: P[k][0], cy: P[k][1], r: 26, fill: "none", stroke: k === "U" ? VI : f, "stroke-width": 2, "stroke-dasharray": k === "U" ? "5 4" : "none" });
        el(svg, "text", { x: P[k][0], y: P[k][1] + 6, "text-anchor": "middle", "font-size": 17, "font-weight": 700, fill: sq ? RD : k === "U" ? VI : f }, k); });
      el(svg, "text", { x: 150, y: 16, "text-anchor": "middle", "font-size": 11, fill: RD }, "population difference");
      $("sdOut").innerHTML = CASES[c].txt;
    }
    pills("data-sdc", (v) => { c = v; draw(); }); draw(); redraws.push(draw);
  })();

  /* ---------- 3. invariance: causal features survive a shift, spurious ones do not ---------- */
  (function () {
    if (!$("ivPlot")) return;
    const s = $("ivS"), sv = $("ivSv");
    // environment: X1 -> Y -> X2, with X2 = gamma * Y + noise; training gamma = 1
    function env(n, g, seed) { const r = rng(seed), D = []; for (let i = 0; i < n; i++) { const x1 = gauss(r), y = x1 + 0.6 * gauss(r), x2 = g * y + 0.3 * gauss(r); D.push({ x1, x2, y }); } return D; }
    const tr = env(2000, 1, 1), bBoth = ols(tr.map((d) => [1, d.x1, d.x2]), tr.map((d) => d.y)), bCause = ols(tr.map((d) => [1, d.x1]), tr.map((d) => d.y));
    const mse = (D, f) => mean(D.map((d) => (d.y - f(d)) ** 2)), fB = (d) => bBoth[0] + bBoth[1] * d.x1 + bBoth[2] * d.x2, fC = (d) => bCause[0] + bCause[1] * d.x1;
    const gs = [...Array(41).keys()].map((k) => -1 + k * 0.075), curve = gs.map((g) => { const D = env(2000, g, 7); return [mse(D, fB), mse(D, fC)]; });
    function draw() {
      const g = +s.value, t = T(), D = env(2000, g, 7), eB = mse(D, fB), eC = mse(D, fC); sv.textContent = g.toFixed(2);
      Plotly.react("ivPlot", [{ x: gs, y: curve.map((c) => c[0]), mode: "lines", line: { color: RD, width: 3 }, name: "model using x₁ and x₂" }, { x: gs, y: curve.map((c) => c[1]), mode: "lines", line: { color: GR, width: 3 }, name: "model using the cause x₁ only" },
        { x: [g, g], y: [eB, eC], mode: "markers", marker: { size: 12, color: [RD, GR], line: { color: t.fg, width: 1.5 } }, showlegend: false }],
        lay(t, { shapes: [{ type: "line", x0: 1, x1: 1, yref: "paper", y0: 0, y1: 1, line: { color: t.fg, dash: "dot", width: 1 } }], annotations: [{ x: 1, yref: "paper", y: 0.97, text: "training environment", showarrow: false, yanchor: "top", xanchor: "left", xshift: 4, font: { color: t.fg, size: 11 } }],
          xaxis: { title: "how strongly x₂ follows y in the new environment (γ)", gridcolor: t.grid }, yaxis: { title: "prediction error (mean squared)", gridcolor: t.grid, type: "log", tickvals: [0.05, 0.1, 0.2, 0.5, 1, 2, 5], ticktext: ["0.05", "0.1", "0.2", "0.5", "1", "2", "5"] } }), cfg);
      $("ivOut").innerHTML = `Trained where γ = 1: the two-feature model has error ${mse(tr, fB).toFixed(2)}, the cause-only model ${mse(tr, fC).toFixed(2)}. In a new environment with γ = ${g.toFixed(2)}: two-feature <b>${eB.toFixed(2)}</b>, cause-only <b>${eC.toFixed(2)}</b>. The cause-only model's error never changes, because the mechanism from x₁ to y is the same everywhere; the two-feature model relied on x₂, an effect of y whose mechanism changed.`;
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();
})();
