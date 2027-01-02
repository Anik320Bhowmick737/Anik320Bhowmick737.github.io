/* =========================================================
   CAUSAL REPRESENTATION LEARNING: adaptation speed, identifiability, shortcuts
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
  const OR = "#f59e0b", BL = "#38bdf8", GR = "#22c55e", RD = "#ef4444", VI = "#a78bfa", GY = "#94a3b8";
  const lsm = (l) => { const m = Math.max(...l), e = l.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };

  /* ---------- 1. which factorization adapts faster? ---------- */
  (function () {
    if (!$("mtPlot")) return;
    let N = 10, res = {};
    const dir = (r, n) => { const g = [...Array(n)].map(() => -Math.log(r())), s = g.reduce((p, q) => p + q, 0); return g.map((v) => v / s); };
    const samp = (r, p) => { let u = r(), c = 0; for (let i = 0; i < p.length; i++) { c += p[i]; if (u < c) return i; } return p.length - 1; };
    function run(seed, steps, lr) { const r = rng(seed), pA = dir(r, N), pBA = [...Array(N)].map(() => dir(r, N));
      const joint = pA.map((a, i) => pBA[i].map((b) => a * b)), pB = [...Array(N)].map((_, j) => joint.reduce((s, row) => s + row[j], 0)), pAB = [...Array(N)].map((_, j) => joint.map((row) => row[j] / pB[j]));
      const fw = { m: pA.map(Math.log), c: pBA.map((q) => q.map(Math.log)) }, bw = { m: pB.map(Math.log), c: pAB.map((q) => q.map(Math.log)) }, pA2 = dir(r, N), out = { fw: [], bw: [] };
      const step = (M, x, y, o) => { const qm = lsm(M.m), qc = lsm(M.c[x]); o.push(Math.log(qm[x]) + Math.log(qc[y])); M.m = M.m.map((v, i) => v + lr * ((i === x) - qm[i])); M.c[x] = M.c[x].map((v, i) => v + lr * ((i === y) - qc[i])); };
      for (let s = 0; s < steps; s++) { const a = samp(r, pA2), b = samp(r, pBA[a]); step(fw, a, b, out.fw); step(bw, b, a, out.bw); }
      return out; }
    function compute() { if (res[N]) return res[N]; const S = 100, R = 200, F = new Array(S).fill(0), B = new Array(S).fill(0);
      for (let k = 0; k < R; k++) { const o = run(31 + k, S, 0.3); o.fw.forEach((v, i) => (F[i] += v / R)); o.bw.forEach((v, i) => (B[i] += v / R)); }
      const smooth = (a) => a.map((_, i) => mean(a.slice(Math.max(0, i - 4), i + 5))); res[N] = { F: smooth(F), B: smooth(B), rawF: F, rawB: B }; return res[N]; }
    function draw() {
      const t = T(), R = compute(), xs = R.F.map((_, i) => i + 1), gap = mean(R.rawF.slice(0, 100)) - mean(R.rawB.slice(0, 100));
      Plotly.react("mtPlot", [{ x: xs, y: R.F, mode: "lines", line: { color: GR, width: 3 }, name: "causal factorization: p(A) · p(B | A)" }, { x: xs, y: R.B, mode: "lines", line: { color: RD, width: 3 }, name: "anticausal factorization: p(B) · p(A | B)" }],
        lay(t, { xaxis: { title: "examples seen from the new distribution", gridcolor: t.grid }, yaxis: { title: "log-likelihood of the next example", gridcolor: t.grid } }), cfg);
      $("mtOut").innerHTML = `Averaged over 200 new distributions, A and B each with ${N} categories. Over the first 100 examples the causal model predicts better by <b>${gap.toFixed(2)}</b> nats per example on average. Only p(A) changed: the causal model must relearn ${N} numbers, while in the anticausal model the change spreads into p(B) and into all ${N} conditionals p(A | B), about ${N * (N + 1)} numbers.`;
    }
    pills("data-mtn", (v) => { N = +v; draw(); }); draw(); redraws.push(draw);
  })();

  /* ---------- 2. identifiability: rotating the unmixing of two sources ---------- */
  (function () {
    if (!$("icPlot")) return;
    let src = "uniform"; const s = $("icA"), sv = $("icAv"), TRUE = 35;
    const data = {}; ["uniform", "gauss"].forEach((k) => { const r = rng(k === "uniform" ? 6 : 7), Z = []; for (let i = 0; i < 1500; i++) Z.push(k === "uniform" ? [Math.sqrt(3) * (2 * r() - 1), Math.sqrt(3) * (2 * r() - 1)] : [gauss(r), gauss(r)]); data[k] = Z; });
    const rot = (p, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), si = Math.sin(a); return [c * p[0] - si * p[1], si * p[0] + c * p[1]]; };
    const kurt = (v) => { const m = mean(v), s2 = mean(v.map((x) => (x - m) ** 2)); return mean(v.map((x) => (x - m) ** 4)) / (s2 * s2) - 3; };
    const ng = (Y) => Math.abs(kurt(Y.map((p) => p[0]))) + Math.abs(kurt(Y.map((p) => p[1])));
    const angs = [...Array(91).keys()].map((k) => k * 2 - 90), curves = {};
    ["uniform", "gauss"].forEach((k) => { const X = data[k].map((p) => rot(p, TRUE)); curves[k] = angs.map((a) => ng(X.map((p) => rot(p, -a)))); });
    function draw() {
      const a = +s.value, t = T(); sv.textContent = `${a}°`;
      const X = data[src].map((p) => rot(p, TRUE)), Y = X.map((p) => rot(p, -a)), cur = ng(Y);
      Plotly.react("icPlot", [{ x: Y.map((p) => p[0]), y: Y.map((p) => p[1]), mode: "markers", marker: { size: 3, color: BL, opacity: 0.5 }, xaxis: "x", yaxis: "y", name: "recovered (y₁, y₂)", hoverinfo: "skip" },
        { x: angs, y: curves.uniform, mode: "lines", line: { color: GR, width: 2.5 }, xaxis: "x2", yaxis: "y2", name: "uniform sources" }, { x: angs, y: curves.gauss, mode: "lines", line: { color: RD, width: 2.5 }, xaxis: "x2", yaxis: "y2", name: "Gaussian sources" },
        { x: [a], y: [cur], mode: "markers", marker: { size: 11, color: src === "uniform" ? GR : RD, line: { color: t.fg, width: 1.5 } }, xaxis: "x2", yaxis: "y2", showlegend: false }],
        lay(t, { grid: { rows: 1, columns: 2, pattern: "independent" }, margin: { l: 50, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.22, yanchor: "top" },
          xaxis: { title: "recovered y₁", range: [-3.2, 3.2], gridcolor: t.grid, zeroline: false, domain: [0, 0.42] }, yaxis: { title: "recovered y₂", range: [-3.2, 3.2], gridcolor: t.grid, zeroline: false },
          xaxis2: { title: "unmixing angle (degrees)", gridcolor: t.grid, domain: [0.55, 1] }, yaxis2: { title: "non-Gaussianity", gridcolor: t.grid, rangemode: "tozero" } }), cfg);
      $("icOut").innerHTML = `The sources were mixed by a 35° rotation. At ${a}°, the recovered components have non-Gaussianity ${cur.toFixed(2)}. ` + (src === "uniform" ? (Math.abs(((a - TRUE + 135) % 90 + 90) % 90 - 45) < 4 ? "The square is aligned with the axes: the original sources are recovered (up to order and sign)." : "The square is tilted: each recovered component is still a mix of the two sources.") : "Every angle gives the same round cloud: the data contain no information about which rotation is the 'true' one.");
    }
    pills("data-ics", (v) => { src = v; draw(); }); s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();
})();
