/* =========================================================
   REGRESSION DISCONTINUITY AND SYNTHETIC CONTROL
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
  const OR = "#f59e0b", BL = "#38bdf8", GR = "#22c55e", RD = "#ef4444", VI = "#a78bfa", GY = "#94a3b8";
  // weighted least squares for y = a + b x (+ c x^2 ...): returns coefficients and the variance of the intercept
  function wls(F, y, w) { const p = F[0].length, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
    F.forEach((f, i) => { for (let j = 0; j < p; j++) { b[j] += w[i] * f[j] * y[i]; for (let k = 0; k < p; k++) A[j][k] += w[i] * f[j] * f[k]; } });
    const c = solve(A, b), e0 = new Array(p).fill(0); e0[0] = 1; const inv0 = solve(A, e0); // first column of A^-1
    // heteroskedasticity-robust (sandwich) variance of the intercept: sum of (w q e)^2, q = f . (A^-1)[:,0]
    let v = 0; F.forEach((f, i) => { const e = y[i] - f.reduce((s, x, j) => s + x * c[j], 0), q = f.reduce((s, x, j) => s + x * inv0[j], 0); v += (w[i] * q * e) ** 2; });
    return { c, v }; }
  const TAU = 0.5, fTrue = (x) => 0.35 * Math.sin(3 * x) + 0.3 * x + 1;
  const rdData = (() => { const r = rng(17), D = []; for (let i = 0; i < 700; i++) { const x = 2 * r() - 1; D.push({ x, y: fTrue(x) + (x >= 0 ? TAU : 0) + 0.25 * gauss(r) }); } return D; })();
  function rdFit(kind, h) { // returns { est, se, L, R } where L/R are curves on each side
    const side = (s) => rdData.filter((d) => (s ? d.x >= 0 : d.x < 0) && (kind.startsWith("global") || Math.abs(d.x) <= h));
    const deg = kind === "global4" ? 4 : kind === "mean" ? 0 : 1, fs = (x) => [...Array(deg + 1).keys()].map((k) => x ** k);
    const fit = (s) => { const D = side(s); if (D.length < deg + 3) return null; const w = D.map((d) => (kind === "local" ? 1 - Math.abs(d.x) / h : 1)); return wls(D.map((d) => fs(d.x)), D.map((d) => d.y), w); };
    const l = fit(0), r = fit(1); if (!l || !r) return null;
    const rng0 = kind.startsWith("global") ? 1 : h, curve = (m, a, b) => { const xs = [...Array(41).keys()].map((k) => a + (b - a) * k / 40); return { x: xs, y: xs.map((x) => fs(x).reduce((s, v, j) => s + v * m.c[j], 0)) }; };
    return { est: r.c[0] - l.c[0], se: Math.sqrt(l.v + r.v), L: curve(l, -rng0, 0), R: curve(r, 0, rng0) };
  }

  /* ---------- 1. sharp RD: estimators and bandwidth ---------- */
  (function () {
    if (!$("rdPlot")) return;
    const s = $("rdH"), sv = $("rdHv"); let kind = "local";
    function draw() {
      const h = +s.value, t = T(); sv.textContent = h.toFixed(2);
      const f = rdFit(kind, h), inW = (d) => kind.startsWith("global") || Math.abs(d.x) <= h;
      const tr = [{ x: rdData.map((d) => d.x), y: rdData.map((d) => d.y), mode: "markers", marker: { size: 4, color: rdData.map((d) => (inW(d) ? (d.x >= 0 ? OR : BL) : GY)), opacity: rdData.map((d) => (inW(d) ? 0.55 : 0.18)) }, name: "people", hoverinfo: "skip", xaxis: "x", yaxis: "y" }];
      if (f) { tr.push({ x: f.L.x, y: f.L.y, mode: "lines", line: { color: BL, width: 3.5 }, name: "fit below cutoff", xaxis: "x", yaxis: "y" }, { x: f.R.x, y: f.R.y, mode: "lines", line: { color: OR, width: 3.5 }, name: "fit above cutoff", xaxis: "x", yaxis: "y" }); }
      const hs = [], es = [], lo = [], hi = []; for (let hh = 0.06; hh <= 1.001; hh += 0.02) { const g = rdFit(kind === "mean" ? "mean" : "local", hh); if (g) { hs.push(hh); es.push(g.est); lo.push(g.est - 1.96 * g.se); hi.push(g.est + 1.96 * g.se); } }
      if (!kind.startsWith("global")) tr.push({ x: hs.concat([...hs].reverse()), y: hi.concat([...lo].reverse()), fill: "toself", fillcolor: "rgba(34,197,94,0.18)", line: { width: 0 }, name: "95% interval", hoverinfo: "skip", xaxis: "x2", yaxis: "y2" }, { x: hs, y: es, mode: "lines", line: { color: GR, width: 2.5 }, name: "estimate by bandwidth", xaxis: "x2", yaxis: "y2" });
      tr.push({ x: [0, 1], y: [TAU, TAU], mode: "lines", line: { color: t.fg, dash: "dash", width: 1.5 }, name: "true jump 0.5", xaxis: "x2", yaxis: "y2" });
      if (f && !kind.startsWith("global")) tr.push({ x: [h], y: [f.est], mode: "markers", marker: { size: 11, color: GR, line: { color: t.fg, width: 1.5 } }, showlegend: false, xaxis: "x2", yaxis: "y2" });
      Plotly.react("rdPlot", tr, lay(t, { grid: { rows: 1, columns: 2, pattern: "independent" }, margin: { l: 52, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2, yanchor: "top" },
        xaxis: { title: "running variable (cutoff at 0)", gridcolor: t.grid, zeroline: false, domain: [0, 0.56] }, yaxis: { title: "outcome", gridcolor: t.grid },
        xaxis2: { title: "bandwidth h", gridcolor: t.grid, domain: [0.66, 1], range: [0, 1] }, yaxis2: { title: "estimated jump", gridcolor: t.grid, range: [-0.3, 1.2] },
        shapes: [{ type: "line", xref: "x", yref: "y domain", x0: 0, x1: 0, y0: 0, y1: 1, line: { color: t.fg, dash: "dot", width: 1 } }] }), cfg);
      $("rdOut").innerHTML = f ? `Estimated jump at the cutoff: <b>${f.est.toFixed(2)}</b> ± ${(1.96 * f.se).toFixed(2)} (true jump 0.5). ` + ({
        mean: "Comparing average outcomes just above and just below ignores the slope inside the window, so it is biased unless the window is tiny, and then it is noisy.",
        local: "Local linear regression follows the slope up to the cutoff on each side. Wide bandwidths add bias from curvature; narrow ones add noise (right panel).",
        global1: "A single straight line on each side over the whole range cannot follow the curvature, and the error lands exactly at the cutoff.",
        global4: "A quartic over the whole range bends to fit far-away points; its value at the cutoff, the edge of each fit, is unstable." })[kind] : "Too few points in this window.";
    }
    pills("data-rdk", (v) => { kind = v; draw(); }); s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 2. manipulation of the running variable ---------- */
  (function () {
    if (!$("mcPlot")) return;
    let m = "none";
    function draw() {
      const t = T(), r = rng(23), X = [], C = [];
      for (let i = 0; i < 4000; i++) { let x = 100 * (0.55 + 0.17 * gauss(r)), c = x / 100 + 0.1 * gauss(r); if (m === "bunch" && x >= 56 && x < 60 && r() < 0.4) { x = 60 + 1.5 * r(); c += 0.15; } X.push(x); C.push(c); }
      const below = X.filter((x) => x >= 57 && x < 60).length, above = X.filter((x) => x >= 60 && x < 63).length;
      const bin = (lo) => { const k = X.map((x, i) => (x >= lo && x < lo + 1 ? C[i] : null)).filter((v) => v !== null); return k.length ? mean(k) : null; };
      const bx = [...Array(50).keys()].map((k) => 35 + k);
      Plotly.react("mcPlot", [{ x: X, type: "histogram", xbins: { start: 20, end: 90, size: 1 }, marker: { color: X.length ? BL : BL }, opacity: 0.75, name: "people per point of score", xaxis: "x", yaxis: "y" },
        { x: bx.map((b) => b + 0.5), y: bx.map(bin), mode: "markers", marker: { size: 6, color: bx.map((b) => (b >= 60 ? OR : BL)) }, name: "average prior grade (covariate)", xaxis: "x2", yaxis: "y2" }],
        lay(t, { grid: { rows: 1, columns: 2, pattern: "independent" }, margin: { l: 52, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2, yanchor: "top" },
          xaxis: { title: "exam score", gridcolor: t.grid, domain: [0, 0.48] }, yaxis: { title: "people", gridcolor: t.grid }, xaxis2: { title: "exam score", gridcolor: t.grid, domain: [0.58, 1] }, yaxis2: { title: "prior grade", gridcolor: t.grid },
          shapes: ["x", "x2"].map((xr) => ({ type: "line", xref: xr, yref: xr === "x" ? "y domain" : "y2 domain", x0: 60, x1: 60, y0: 0, y1: 1, line: { color: RD, dash: "dot", width: 1.5 } })) }), cfg);
      $("mcOut").innerHTML = `People scoring 57–59.9: <b>${below}</b>; scoring 60–62.9: <b>${above}</b> (ratio ${(above / below).toFixed(2)}). ` + (m === "none" ? "The density is smooth through the cutoff, and so is the covariate: nothing suggests people sorted themselves across it." : "A pile-up just above 60 and a hole just below it: scores were nudged over the line (re-grading, retakes). The nudged students also differ (higher prior grades jump at the cutoff), so people just above and just below are no longer comparable.");
    }
    pills("data-mcm", (v) => { m = v; draw(); }); draw(); redraws.push(draw);
  })();

  /* ---------- 3. synthetic control ---------- */
  (function () {
    if (!$("scPlot")) return;
    const J = 20, NT = 30, T0 = 20, yrs = [...Array(NT).keys()].map((k) => 1991 + k);
    const r = rng(41), fac = yrs.map((_, t) => [1, Math.sin(t / 4), t / 15]), mu = [...Array(J).keys()].map(() => [0.6 + 0.4 * r(), 2 * r() - 1, 2 * r() - 0.5]);
    const base = yrs.map((_, t) => 10 + 0.15 * t);
    const Y = mu.map((m) => yrs.map((_, t) => base[t] + 4 * fac[t].reduce((s, f, k) => s + f * m[k], 0) + 0.12 * gauss(r)));
    const wTrue = new Array(J).fill(0); wTrue[3] = 0.5; wTrue[11] = 0.3; wTrue[16] = 0.2;
    const eff = (t) => (t >= T0 ? -0.35 * (t - T0 + 1) : 0);
    const Y1 = yrs.map((_, t) => Y.reduce((s, y, j) => s + wTrue[j] * y[t], 0) + 0.12 * gauss(r) + eff(t));
    function proj(v) { const u = [...v].sort((a, b) => b - a); let c = 0, th = 0; for (let i = 0; i < u.length; i++) { c += u[i]; const tt = (c - 1) / (i + 1); if (u[i] - tt > 0) th = tt; } return v.map((x) => Math.max(0, x - th)); }
    // accelerated projected gradient descent (FISTA); gradients are centred because the weights must keep summing to 1
    function fitW(tgt, donors, iters, onStep) { const n = donors.length, grad = (v, off) => { const g = new Array(n).fill(0); for (let t = 0; t < T0; t++) { const e = donors.reduce((s, d, j) => s + v[j] * d[t], 0) - (off ? tgt[t] : 0); donors.forEach((d, j) => (g[j] += 2 * e * d[t] / T0)); } const m = mean(g); return g.map((x) => x - m); };
      let v = donors.map((_, i) => Math.sin(i + 1)); for (let k = 0; k < 40; k++) { const g = grad(v, false), nr = Math.hypot(...g); v = g.map((x) => x / nr); }
      const L = 1.05 * Math.hypot(...grad(v, false)); let w = new Array(n).fill(1 / n), z = w.slice(), tk = 1;
      for (let it = 0; it < iters; it++) { const g = grad(z, true), wn = proj(z.map((x, j) => x - g[j] / L)), tn = (1 + Math.sqrt(1 + 4 * tk * tk)) / 2; z = wn.map((x, j) => x + ((tk - 1) / tn) * (x - w[j])); w = wn; tk = tn; if (onStep && it % 5 === 0) onStep(w, it); }
      return w; }
    const synth = (w, donors) => yrs.map((_, t) => donors.reduce((s, d, j) => s + w[j] * d[t], 0));
    const rmspe = (a, b, lo, hi) => Math.sqrt(mean(yrs.slice(lo, hi).map((_, k) => (a[lo + k] - b[lo + k]) ** 2)));
    let view = "paths", W = new Array(J).fill(1 / J), it = 0, timer = null, fitted = false, plac = null;
    function placebos() { if (plac) return plac; plac = Y.map((tgt, j) => { const don = Y.filter((_, k) => k !== j), w = fitW(tgt, don, 300), s = synth(w, don); return { gap: tgt.map((v, t) => v - s[t]), ratio: rmspe(tgt, s, T0, NT) / rmspe(tgt, s, 0, T0) }; }); return plac; }
    function draw() {
      const t = T(), S = synth(W, Y), gap = Y1.map((v, k) => v - S[k]), pre = rmspe(Y1, S, 0, T0), tr = [];
      if (view === "paths") {
        Y.forEach((y, j) => tr.push({ x: yrs, y, mode: "lines", line: { color: GY, width: 1 }, opacity: 0.25 + 0.75 * Math.min(1, W[j] * 3), showlegend: j === 0, name: "donor units (darker = more weight)", hoverinfo: "skip", xaxis: "x", yaxis: "y" }));
        tr.push({ x: yrs, y: S, mode: "lines", line: { color: GR, width: 3, dash: "dash" }, name: "synthetic control", xaxis: "x", yaxis: "y" }, { x: yrs, y: Y1, mode: "lines", line: { color: OR, width: 3 }, name: "treated unit", xaxis: "x", yaxis: "y" });
      } else {
        const P = placebos(), post = rmspe(Y1, S, T0, NT), rT = post / pre, rank = 1 + P.filter((p) => p.ratio >= rT).length;
        P.forEach((p, j) => tr.push({ x: yrs, y: p.gap, mode: "lines", line: { color: GY, width: 1 }, opacity: 0.5, showlegend: j === 0, name: "placebo gaps (each donor treated as if treated)", hoverinfo: "skip", xaxis: "x", yaxis: "y" }));
        tr.push({ x: yrs, y: gap, mode: "lines", line: { color: OR, width: 3 }, name: "treated unit gap", xaxis: "x", yaxis: "y" });
        $("scOut").innerHTML = `Ratio of post-treatment to pre-treatment fit error: treated unit <b>${rT.toFixed(1)}</b>, larger than ${J + 1 - rank} of the ${J} placebos. Permutation p-value: ${rank}/${J + 1} = <b>${(rank / (J + 1)).toFixed(3)}</b>, the smallest possible with ${J} donors.`;
      }
      tr.push({ x: W.map((_, j) => `${j + 1}`), y: W, type: "bar", marker: { color: GR }, showlegend: false, xaxis: "x2", yaxis: "y2", hovertemplate: "donor %{x}: %{y:.2f}<extra></extra>" });
      Plotly.react("scPlot", tr, lay(t, { grid: { rows: 2, columns: 1, pattern: "independent" }, margin: { l: 52, r: 12, t: 10, b: 40 }, legend: { orientation: "h", y: 1.02, yanchor: "bottom", x: 0 },
        xaxis: { title: "year", gridcolor: t.grid, domain: [0, 1] }, yaxis: { title: view === "paths" ? "outcome" : "treated minus synthetic", gridcolor: t.grid, domain: [0.4, 1], zerolinecolor: t.fg },
        xaxis2: { title: "donor unit", gridcolor: t.grid, type: "category" }, yaxis2: { title: "weight", gridcolor: t.grid, domain: [0, 0.24], range: [0, 0.6] },
        shapes: [{ type: "line", xref: "x", yref: "y domain", x0: 1991 + T0 - 0.5, x1: 1991 + T0 - 0.5, y0: 0, y1: 1, line: { color: t.fg, dash: "dot", width: 1 } }] }), cfg);
      if (view === "paths") { const postGap = mean(gap.slice(T0)), trueGap = mean(yrs.slice(T0).map((_, k) => eff(T0 + k)));
        $("scOut").innerHTML = fitted || it ? `Iteration ${it}: pre-treatment fit error (RMSPE) <b>${pre.toFixed(2)}</b>. Average post-treatment gap <b>${postGap.toFixed(2)}</b> (true average effect ${trueGap.toFixed(2)}). Nonzero weights: ${W.map((w, j) => (w > 0.01 ? `donor ${j + 1} ${w.toFixed(2)}` : null)).filter(Boolean).join(", ")}.` + (fitted ? " The treated unit was built from donors 4, 12 and 17; the fit picked a different but equally good blend, because several donors share the same underlying trends. The weights need not be unique for the gap to be right." : "") : `Starting from equal weights (1/${J} each), the synthetic control is just the donor average, which does not track the treated unit before treatment (fit error ${pre.toFixed(2)}). Press <b>Fit weights</b>.`; }
      $("scRun").textContent = fitted ? "↺ Reset weights" : "▶ Fit weights";
    }
    $("scRun").addEventListener("click", () => { if (timer) clearInterval(timer); if (fitted) { W = new Array(J).fill(1 / J); it = 0; fitted = false; draw(); return; }
      const steps = []; fitW(Y1, Y, 300, (w, k) => steps.push([w.slice(), k])); let i = 0;
      timer = setInterval(() => { [W, it] = steps[i]; i++; if (i >= steps.length) { clearInterval(timer); timer = null; fitted = true; } draw(); }, 50); });
    pills("data-scv", (v) => { view = v; if (v === "gaps" && !fitted) { if (timer) clearInterval(timer); timer = null; W = fitW(Y1, Y, 300); it = 300; fitted = true; } draw(); }); draw(); redraws.push(draw);
  })();
})();
