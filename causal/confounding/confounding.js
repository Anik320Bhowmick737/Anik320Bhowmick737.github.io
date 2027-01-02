/* =========================================================
   CONFOUNDING & PARADOXES: figures and simulations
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
  function ols(X, y) { // least squares with intercept; X: rows of features
    const n = X.length, p = X[0].length + 1, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
    X.forEach((x, i) => { const r = [1, ...x]; for (let j = 0; j < p; j++) { b[j] += r[j] * y[i]; for (let k = 0; k < p; k++) A[j][k] += r[j] * r[k]; } });
    for (let c = 0; c < p; c++) { let piv = c; for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r; [A[c], A[piv]] = [A[piv], A[c]]; [b[c], b[piv]] = [b[piv], b[c]]; for (let r = 0; r < p; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < p; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
    return b.map((v, i) => v / A[i][i]);
  }
  const corr = (a, b) => { const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n; let c = 0, va = 0, vb = 0; for (let i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } return c / Math.sqrt(va * vb); };

  /* ---------- 1. kidney stones ---------- */
  (function () {
    if (!$("ksPlot")) return;
    const D = { A: { small: [81, 87], large: [192, 263] }, B: { small: [234, 270], large: [55, 80] } };
    let view = "split";
    const s = $("ksMix"), sv = $("ksMixv");
    function draw() {
      const t = T(), mix = +s.value / 100; sv.textContent = Math.round(100 * mix) + "%";
      const rA = { small: 81 / 87, large: 192 / 263 }, rB = { small: 234 / 270, large: 55 / 80 };
      const pooledA = (1 - mix) * rA.small + mix * rA.large, pooledB = (270 / 350) * rB.small + (80 / 350) * rB.large;
      let x, yA, yB;
      if (view === "pooled") { x = ["all patients"]; yA = [pooledA]; yB = [pooledB]; }
      else { x = ["small stones", "large stones", "all patients"]; yA = [rA.small, rA.large, pooledA]; yB = [rB.small, rB.large, pooledB]; }
      Plotly.react("ksPlot", [
        { x, y: yA.map((v) => 100 * v), type: "bar", name: "treatment A (open surgery)", marker: { color: "#38bdf8" }, text: yA.map((v) => (100 * v).toFixed(1) + "%"), textposition: "outside", cliponaxis: false },
        { x, y: yB.map((v) => 100 * v), type: "bar", name: "treatment B (keyhole)", marker: { color: "#f59e0b" }, text: yB.map((v) => (100 * v).toFixed(1) + "%"), textposition: "outside", cliponaxis: false },
      ], lay(t, { barmode: "group", margin: { l: 58, r: 12, t: 24, b: 60 }, yaxis: { title: "success rate (%)", range: [50, 100], gridcolor: t.grid } }), cfg);
      $("ksOut").innerHTML = `With ${Math.round(100 * mix)}% of A's patients having large stones (the real study: 263 of 350, 75%), A's overall success is (1 − ${mix.toFixed(2)}) × 93.1% + ${mix.toFixed(2)} × 73.0% = <b>${(100 * pooledA).toFixed(1)}%</b>, against B's ${(100 * pooledB).toFixed(1)}%.` + (pooledA < pooledB ? " A wins within each group and loses overall." : " With this mix A also wins overall: the reversal came entirely from who got which treatment.");
    }
    pills("data-ksv", (v) => { view = v; draw(); });
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 2. Simpson's paradox with continuous data ---------- */
  (function () {
    if (!$("scPlot")) return;
    let show = false; const s = $("scK"), sv = $("scKv");
    function draw() {
      const k = +s.value, t = T(), r = rng(7), cols = ["#38bdf8", "#4ade80", "#f59e0b", "#f472b6", "#a78bfa"], tr = [], X = [], Y = [], AGE = [];
      sv.textContent = k.toFixed(1);
      for (let g = 0; g < 5; g++) { const xs = [], ys = []; for (let i = 0; i < 40; i++) { const age = 30 + 10 * g + 4 * gauss(r); const ex = 2 + k * (age - 30) / 10 + 1.2 * gauss(r); const ch = 170 + 1.4 * (age - 30) - 3 * ex + 6 * gauss(r); xs.push(ex); ys.push(ch); X.push([ex]); Y.push(ch); AGE.push(age); }
        tr.push({ x: xs, y: ys, mode: "markers", name: `age ${30 + 10 * g}s`, marker: { size: 6, color: show ? cols[g] : "#94a3b8", opacity: 0.8 }, showlegend: show });
        if (show) { const [a, b] = ols(xs.map((v) => [v]), ys), mn = Math.min(...xs), mx = Math.max(...xs); tr.push({ x: [mn, mx], y: [a + b * mn, a + b * mx], mode: "lines", line: { color: cols[g], width: 2 }, showlegend: false, hoverinfo: "skip" }); } }
      const [a, b] = ols(X, Y), mn = Math.min(...X.map((v) => v[0])), mx = Math.max(...X.map((v) => v[0]));
      tr.push({ x: [mn, mx], y: [a + b * mn, a + b * mx], mode: "lines", name: "all data", line: { color: t.fg, width: 2.5, dash: "dash" } });
      const [, bx] = ols(X.map((x, i) => [x[0], Math.floor(i / 40)]), Y), [, ba] = ols(X.map((x, i) => [x[0], AGE[i]]), Y);
      Plotly.react("scPlot", tr, lay(t, { xaxis: { title: "exercise (hours per week)", gridcolor: t.grid }, yaxis: { title: "cholesterol (mg/dL)", gridcolor: t.grid }, legend: { orientation: "h", y: -0.25 } }), cfg);
      $("scOut").innerHTML = `Slope of cholesterol on exercise, all data: <b>${b >= 0 ? "+" : ""}${b.toFixed(2)}</b> per hour. Adjusting for the age <i>group</i> (decade): <b>${bx.toFixed(2)}</b>. Adjusting for exact age: <b>${ba.toFixed(2)}</b>. The data were generated with a true effect of −3.00.`;
    }
    pills("data-scs", (v) => { show = v === "1"; draw(); });
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 3. a confounder, simulated ---------- */
  (function () {
    if (!$("cfPlot")) return;
    const sa = $("cfA"), sb = $("cfB"), st = $("cfT");
    function draw() {
      const a = +sa.value, b = +sb.value, tau = +st.value, t = T(), r = rng(21), Z = [], X = [], Y = [];
      $("cfAv").textContent = a.toFixed(1); $("cfBv").textContent = b.toFixed(1); $("cfTv").textContent = tau.toFixed(1);
      for (let i = 0; i < 500; i++) { const z = gauss(r), x = a * z + gauss(r), y = tau * x + b * z + gauss(r); Z.push(z); X.push(x); Y.push(y); }
      const [, naive] = ols(X.map((x) => [x]), Y), [, adj] = ols(X.map((x, i) => [x, Z[i]]), Y), theory = tau + (a * b) / (a * a + 1);
      const mn = Math.min(...X), mx = Math.max(...X);
      Plotly.react("cfPlot", [
        { x: X, y: Y, mode: "markers", marker: { size: 5, color: Z, colorscale: "RdBu", reversescale: true, showscale: true, colorbar: { title: "Z", thickness: 10 } }, name: "people", hovertemplate: "T %{x:.2f}, Y %{y:.2f}<extra></extra>" },
        { x: [mn, mx], y: [naive * mn, naive * mx], mode: "lines", line: { color: "#f59e0b", width: 3 }, name: `naive slope ${naive.toFixed(2)}` },
        { x: [mn, mx], y: [tau * mn, tau * mx], mode: "lines", line: { color: "#4ade80", width: 3, dash: "dash" }, name: `true effect ${tau.toFixed(2)}` },
      ], lay(t, { margin: { l: 58, r: 12, t: 10, b: 80 }, xaxis: { title: "T (treatment)", gridcolor: t.grid }, yaxis: { title: "Y (outcome)", gridcolor: t.grid }, legend: { orientation: "h", y: -0.2 } }), cfg);
      $("cfOut").innerHTML = `500 simulated people. Regressing Y on T alone: slope <b>${naive.toFixed(2)}</b> (theory: τ + ab/(a² + 1) = ${theory.toFixed(2)}). Regressing Y on T and Z: <b>${adj.toFixed(2)}</b>, close to the true τ = ${tau.toFixed(1)}.` + (Math.abs(naive - tau) > 0.3 ? ` The bias, ${(naive - tau).toFixed(2)}, is the confounder's work.` : "");
      drawDag(a, b, tau);
    }
    function drawDag(a, b, tau) {
      const svg = $("cfDag"); svg.innerHTML = ""; const f = fg();
      const N = { Z: [160, 34], T: [70, 120], Y: [250, 120] };
      const edge = (p, q, w, lab) => { const [x1, y1] = N[p], [x2, y2] = N[q], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, sx = x1 + ux * 22, sy = y1 + uy * 22, ex = x2 - ux * 24, ey = y2 - uy * 24, col = w === 0 ? "#64748b" : w > 0 ? "#4ade80" : "#f43f5e";
        el(svg, "line", { x1: sx, y1: sy, x2: ex, y2: ey, stroke: col, "stroke-width": 1 + 1.2 * Math.abs(w), "stroke-dasharray": w === 0 ? "4 3" : "" });
        const ang = Math.atan2(ey - sy, ex - sx); el(svg, "path", { d: `M${ex},${ey} L${ex - 9 * Math.cos(ang - 0.4)},${ey - 9 * Math.sin(ang - 0.4)} L${ex - 9 * Math.cos(ang + 0.4)},${ey - 9 * Math.sin(ang + 0.4)} Z`, fill: col });
        el(svg, "text", { x: (sx + ex) / 2 + (q === "Y" && p === "T" ? 0 : p === "Z" && q === "T" ? -16 : 16), y: (sy + ey) / 2 + (p === "T" ? 16 : 0), "text-anchor": "middle", "font-size": 12, fill: f }, `${lab} = ${w.toFixed(1)}`); };
      edge("Z", "T", a, "a"); edge("Z", "Y", b, "b"); edge("T", "Y", tau, "τ");
      for (const k in N) { el(svg, "circle", { cx: N[k][0], cy: N[k][1], r: 20, fill: k === "Z" ? "#a78bfa" : k === "T" ? "#38bdf8" : "#f59e0b", "fill-opacity": 0.3, stroke: k === "Z" ? "#a78bfa" : k === "T" ? "#38bdf8" : "#f59e0b" }); el(svg, "text", { x: N[k][0], y: N[k][1] + 5, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: f }, k); }
    }
    [sa, sb, st].forEach((e) => e.addEventListener("input", draw)); draw(); redraws.push(draw);
  })();

  /* ---------- 4. Berkson: talent, beauty and fame ---------- */
  (function () {
    if (!$("bkPlot")) return;
    const s = $("bkP"), sv = $("bkPv"), r = rng(5), tal = [], bea = [];
    for (let i = 0; i < 2500; i++) { tal.push(gauss(r)); bea.push(gauss(r)); }
    function draw() {
      const p = +s.value / 100, t = T(); sv.textContent = Math.round(100 * p) + "%";
      const sum = tal.map((v, i) => v + bea[i]), cut = [...sum].sort((a, b) => b - a)[Math.max(0, Math.round(p * 2500) - 1)], star = sum.map((v) => v >= cut);
      const ts = tal.filter((_, i) => star[i]), bs = bea.filter((_, i) => star[i]), tn = tal.filter((_, i) => !star[i]), bn = bea.filter((_, i) => !star[i]);
      Plotly.react("bkPlot", [
        { x: tn, y: bn, mode: "markers", name: "not famous", marker: { size: 4, color: "#64748b", opacity: 0.5 } },
        { x: ts, y: bs, mode: "markers", name: "famous (top " + Math.round(100 * p) + "% of talent + beauty)", marker: { size: 5, color: "#f59e0b" } },
      ], lay(t, { xaxis: { title: "talent", gridcolor: t.grid, zeroline: false }, yaxis: { title: "beauty", gridcolor: t.grid, zeroline: false, scaleanchor: "x" } }), cfg);
      $("bkOut").innerHTML = `Correlation between talent and beauty: in all 2,500 people <b>${corr(tal, bea).toFixed(3)}</b>; among the ${ts.length} famous ones <b>${corr(ts, bs).toFixed(3)}</b>. Nothing links the two traits; selecting on their sum created the negative link.`;
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 5. same numbers, different stories ---------- */
  (function () {
    const svg = $("stDag"); if (!svg) return;
    let story = "conf";
    function draw() {
      svg.innerHTML = ""; const f = fg();
      const N = story === "collider" ? { T: [80, 60], Y: [280, 60], Z: [180, 140] } : { T: [80, 130], Y: [280, 130], Z: [180, 40] };
      const lab = { conf: ["stone size", "treatment", "recovery"], med: ["blood pressure after treatment", "treatment", "recovery"], collider: ["admitted to this hospital", "treatment", "recovery"] }[story];
      const edges = story === "conf" ? [["Z", "T"], ["Z", "Y"], ["T", "Y"]] : story === "med" ? [["T", "Z"], ["Z", "Y"], ["T", "Y"]] : [["T", "Z"], ["Y", "Z"], ["T", "Y"]];
      edges.forEach(([p, q]) => { const [x1, y1] = N[p], [x2, y2] = N[q], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, sx = x1 + ux * 24, sy = y1 + uy * 24, ex = x2 - ux * 26, ey = y2 - uy * 26;
        el(svg, "line", { x1: sx, y1: sy, x2: ex, y2: ey, stroke: "#94a3b8", "stroke-width": 2 }); const a = Math.atan2(ey - sy, ex - sx); el(svg, "path", { d: `M${ex},${ey} L${ex - 10 * Math.cos(a - 0.4)},${ey - 10 * Math.sin(a - 0.4)} L${ex - 10 * Math.cos(a + 0.4)},${ey - 10 * Math.sin(a + 0.4)} Z`, fill: "#94a3b8" }); });
      [["Z", lab[0], "#a78bfa"], ["T", lab[1], "#38bdf8"], ["Y", lab[2], "#f59e0b"]].forEach(([k, l, c]) => { el(svg, "circle", { cx: N[k][0], cy: N[k][1], r: 22, fill: c, "fill-opacity": 0.3, stroke: c }); el(svg, "text", { x: N[k][0], y: N[k][1] + 5, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: f }, k); el(svg, "text", { x: N[k][0], y: N[k][1] + (story === "collider" && k === "Z" ? 40 : k === "Z" ? -30 : 42), "text-anchor": "middle", "font-size": 12, fill: f, opacity: 0.85 }, l); });
      $("stOut").innerHTML = { conf: "Z (stone size) affects both which treatment a patient gets and how likely recovery is: it is a <b>confounder</b>. Compare treatments within each stone size and average over the size mix of all 700 patients (51% small, 49% large): <b>A is better</b>, 83.2% against 77.9%.", med: "Now suppose Z is measured <i>after</i> treatment, a <b>mediator</b> on the path by which the treatment works. Splitting by it would remove part of the treatment's own effect. The right comparison is the overall one: <b>B is better</b>, 82.6% against 78.0%.", collider: "Now suppose Z is caused by both the treatment and the outcome, say which patients end up in a given ward. It is a <b>collider</b>: comparing within its levels creates a spurious association. Again the overall comparison is the causal one." }[story];
    }
    pills("data-sts", (v) => { story = v; draw(); });
    draw(); redraws.push(draw);
  })();
})();
