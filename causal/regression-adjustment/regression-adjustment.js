/* =========================================================
   REGRESSION ADJUSTMENT: outcome models, FWL, misspecification, good & bad controls
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const T = () => (window.PT ? PT() : { bg: "#111827", fg: "#ffffff", grid: "#1f2937" });
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
  const redraws = []; window.onRetheme = window.onRetheme || []; window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function pills(attr, cb) { const bs = [...document.querySelectorAll(`[${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { setActive(bs, b); cb(b.getAttribute(attr)); })); return bs; }
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  // least squares with intercept; returns coefficients and standard errors
  function ols(X, y) {
    const n = X.length, p = X[0].length + 1, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
    X.forEach((x, i) => { const r = [1, ...x]; for (let j = 0; j < p; j++) { b[j] += r[j] * y[i]; for (let k = 0; k < p; k++) A[j][k] += r[j] * r[k]; } });
    const inv = A.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))]);
    for (let c = 0; c < p; c++) { let piv = c; for (let r = c + 1; r < p; r++) if (Math.abs(inv[r][c]) > Math.abs(inv[piv][c])) piv = r; [inv[c], inv[piv]] = [inv[piv], inv[c]]; const d = inv[c][c]; for (let k = 0; k < 2 * p; k++) inv[c][k] /= d; for (let r = 0; r < p; r++) if (r !== c) { const f = inv[r][c]; for (let k = 0; k < 2 * p; k++) inv[r][k] -= f * inv[c][k]; } }
    const Ai = inv.map((r) => r.slice(p)), beta = Ai.map((r) => r.reduce((s, v, j) => s + v * b[j], 0));
    let rss = 0; X.forEach((x, i) => { const r = [1, ...x]; const e = y[i] - r.reduce((s, v, j) => s + v * beta[j], 0); rss += e * e; });
    const s2 = rss / (n - p); return { beta, se: Ai.map((r, i) => Math.sqrt(s2 * r[i])) };
  }

  /* ---------- 1. outcome models: from linear to flexible ---------- */
  (function () {
    if (!$("omPlot")) return;
    let model = "linear";
    const s = $("omOv"), sv = $("omOvv");
    const mu0 = (x) => 2 + 1.5 * Math.sin(1.6 * x) + 0.6 * x * x, tau = (x) => 1 + 0.8 * x; // true outcome curves
    function draw() {
      const k = +s.value, t = T(), r = rng(12), X = [], Tt = [], Y = []; sv.textContent = k.toFixed(1);
      for (let i = 0; i < 400; i++) { const x = -2 + 4 * r(), p = 1 / (1 + Math.exp(-k * x)), tt = r() < p ? 1 : 0; X.push(x); Tt.push(tt); Y.push(mu0(x) + tt * tau(x) + 0.6 * gauss(r)); }
      const trueATE = mean(X.map(tau)), naive = mean(Y.filter((_, i) => Tt[i])) - mean(Y.filter((_, i) => !Tt[i]));
      const feats = (x, tt) => model === "linear" ? [tt, x] : model === "inter" ? [tt, x, tt * x] : [tt, x, x * x, x ** 3, tt * x, tt * x * x, tt * x ** 3];
      const fit = ols(X.map((x, i) => feats(x, Tt[i])), Y).beta, pred = (x, tt) => [1, ...feats(x, tt)].reduce((a, v, j) => a + v * fit[j], 0);
      const est = mean(X.map((x) => pred(x, 1) - pred(x, 0)));
      const grid = Array.from({ length: 81 }, (_, i) => -2 + i * 0.05);
      Plotly.react("omPlot", [
        { x: X.filter((_, i) => !Tt[i]), y: Y.filter((_, i) => !Tt[i]), mode: "markers", name: "untreated", marker: { size: 5, color: "#38bdf8", opacity: 0.6 } },
        { x: X.filter((_, i) => Tt[i]), y: Y.filter((_, i) => Tt[i]), mode: "markers", name: "treated", marker: { size: 5, color: "#f59e0b", opacity: 0.6 } },
        { x: grid, y: grid.map((x) => pred(x, 0)), mode: "lines", name: "fitted μ₀(x)", line: { color: "#38bdf8", width: 3 } },
        { x: grid, y: grid.map((x) => pred(x, 1)), mode: "lines", name: "fitted μ₁(x)", line: { color: "#f59e0b", width: 3 } },
        { x: grid, y: grid.map(mu0), mode: "lines", name: "true curves", line: { color: t.fg, width: 1.2, dash: "dot" } },
        { x: grid, y: grid.map((x) => mu0(x) + tau(x)), mode: "lines", showlegend: false, line: { color: t.fg, width: 1.2, dash: "dot" } },
      ], lay(t, { margin: { l: 58, r: 12, t: 10, b: 90 }, xaxis: { title: "covariate X", gridcolor: t.grid }, yaxis: { title: "outcome Y", gridcolor: t.grid }, legend: { orientation: "h", y: -0.22 } }), cfg);
      const nT = Tt.filter((v, i) => v && X[i] < -1).length, nC = Tt.filter((v, i) => !v && X[i] > 1).length;
      $("omOut").innerHTML = `True ATE <b>${trueATE.toFixed(2)}</b>. Naive difference in means: ${naive.toFixed(2)}. Regression estimate (average of μ̂₁(x) − μ̂₀(x) over everyone): <b>${est.toFixed(2)}</b>.` + (k >= 3 ? ` With strong selection there are only ${nT} treated people with X < −1 and ${nC} untreated with X > 1: the model must extrapolate there.` : "");
    }
    pills("data-omm", (v) => { model = v; draw(); });
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 2. Frisch–Waugh–Lovell, step by step ---------- */
  (function () {
    if (!$("fwPlot")) return;
    let step = 0;
    const r = rng(4), X = [], Tt = [], Y = [];
    for (let i = 0; i < 200; i++) { const x = gauss(r), tt = 1.2 * x + 0.8 * gauss(r); X.push(x); Tt.push(tt); Y.push(0.5 * tt + 2 * x + 0.8 * gauss(r)); }
    const full = ols(X.map((x, i) => [Tt[i], x]), Y).beta[1];
    const bT = ols(X.map((x) => [x]), Tt).beta, bY = ols(X.map((x) => [x]), Y).beta;
    const rT = Tt.map((v, i) => v - bT[0] - bT[1] * X[i]), rY = Y.map((v, i) => v - bY[0] - bY[1] * X[i]);
    const slopeRes = ols(rT.map((v) => [v]), rY).beta[1], naive = ols(Tt.map((v) => [v]), Y).beta[1];
    function draw() {
      const t = T(); let xs, ys, xt, yt, slope, note;
      if (step === 0) { xs = Tt; ys = Y; xt = "treatment T"; yt = "outcome Y"; slope = naive; note = `Raw data: the slope of Y on T is <b>${naive.toFixed(2)}</b>, mixing the effect of T with that of X (which raises both). The true effect is 0.50.`; }
      else if (step === 1) { xs = X; ys = Tt; xt = "covariate X"; yt = "treatment T"; slope = bT[1]; note = `Step 1: regress T on X (slope ${bT[1].toFixed(2)}) and keep the residual, the part of T that X does not predict.`; }
      else if (step === 2) { xs = X; ys = Y; xt = "covariate X"; yt = "outcome Y"; slope = bY[1]; note = `Step 2: regress Y on X (slope ${bY[1].toFixed(2)}) and keep the residual, the part of Y that X does not predict.`; }
      else { xs = rT; ys = rY; xt = "residual of T"; yt = "residual of Y"; slope = slopeRes; note = `Step 3: regress residual on residual: slope <b>${slopeRes.toFixed(3)}</b>, identical to the coefficient of T in the full regression Y ~ T + X (${full.toFixed(3)}), and within sampling error of the true 0.50 (200 points).`; }
      const mx = mean(xs), my = mean(ys), lo = Math.min(...xs), hi = Math.max(...xs);
      Plotly.react("fwPlot", [{ x: xs, y: ys, mode: "markers", marker: { size: 5, color: step === 3 ? "#4ade80" : "#38bdf8", opacity: 0.7 }, showlegend: false }, { x: [lo, hi], y: [my + slope * (lo - mx), my + slope * (hi - mx)], mode: "lines", line: { color: "#f59e0b", width: 3 }, showlegend: false }],
        lay(t, { xaxis: { title: xt, gridcolor: t.grid, zeroline: false }, yaxis: { title: yt, gridcolor: t.grid, zeroline: false } }), cfg);
      $("fwOut").innerHTML = note; $("fwNext").textContent = step === 3 ? "↺ Start again" : "Next step ▶";
    }
    $("fwNext").addEventListener("click", () => { step = (step + 1) % 4; draw(); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 3. good and bad controls ---------- */
  (function () {
    const tb = $("gcTab"); if (!tb) return;
    const r = rng(8), n = 3000, D = { X: [], P: [], I: [], T: [], M: [], C: [], Y: [] };
    for (let i = 0; i < n; i++) { const x = gauss(r), p = gauss(r), ins = gauss(r), tt = 0.8 * x + 1.2 * ins + gauss(r), m = 0.8 * tt + gauss(r), y = 0.4 * tt + 0.5 * m + 1.0 * x + 1.5 * p + gauss(r), c = 0.7 * tt + 0.7 * y + gauss(r);
      D.X.push(x); D.P.push(p); D.I.push(ins); D.T.push(tt); D.M.push(m); D.C.push(c); D.Y.push(y); }
    const truth = 0.4 + 0.8 * 0.5;
    const sets = [["", "nothing"], ["X", "X (confounder)"], ["X,P", "X + P (predicts Y only)"], ["X,I", "X + I (predicts T only)"], ["X,M", "X + M (mediator)"], ["X,C", "X + C (collider)"], ["X,P,I", "X + P + I"]];
    const rows = sets.map(([s, label]) => { const vars = s ? s.split(",") : [], fit = ols(D.T.map((t, i) => [t, ...vars.map((v) => D[v][i])]), D.Y); return [label, fit.beta[1], fit.se[1]]; });
    tb.innerHTML = rows.map(([label, b, se]) => { const bias = b - truth, ok = Math.abs(bias) < 4 * se + 0.02; return `<tr><td>${label}</td><td class="mono">${b.toFixed(3)}</td><td class="mono">${se.toFixed(3)}</td><td class="mono" style="color:${ok ? "#4ade80" : "#f43f5e"}">${bias >= 0 ? "+" : ""}${bias.toFixed(3)}</td></tr>`; }).join("");
  })();
})();
