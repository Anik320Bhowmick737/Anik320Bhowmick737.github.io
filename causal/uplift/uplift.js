/* =========================================================
   UPLIFT MODELLING AND META-LEARNERS: S, T, X, DR and R learners, Qini curves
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
  const OR = "#f59e0b", BL = "#38bdf8", GR = "#22c55e", RD = "#ef4444", VI = "#a78bfa", PK = "#f472b6", GY = "#94a3b8";
  const COL = { S: BL, T: OR, X: GR, DR: VI, R: PK };

  /* ---------- a small gradient-boosted tree library (histogram splits, sample weights) ---------- */
  function GBM(X, y, w, o) {
    o = Object.assign({ trees: 120, depth: 3, lr: 0.1, minLeaf: 20, bins: 24, binary: false }, o || {});
    const n = X.length, p = X[0].length; w = w || new Array(n).fill(1);
    const edges = []; for (let j = 0; j < p; j++) { const v = X.map((r) => r[j]).sort((a, b) => a - b), e = []; for (let b = 1; b < o.bins; b++) e.push(v[Math.floor((b * n) / o.bins)]); edges.push([...new Set(e)]); }
    const bin = (j, x) => { const e = edges[j]; let lo = 0, hi = e.length; while (lo < hi) { const m = (lo + hi) >> 1; if (x < e[m]) hi = m; else lo = m + 1; } return lo; };
    const B = X.map((r) => r.map((x, j) => bin(j, x)));
    const sw = w.reduce((s, v) => s + v, 0), init = o.binary ? (() => { const q = Math.min(0.99, Math.max(0.01, w.reduce((s, v, i) => s + v * y[i], 0) / sw)); return Math.log(q / (1 - q)); })() : w.reduce((s, v, i) => s + v * y[i], 0) / sw;
    const F = new Array(n).fill(init), trees = [];
    for (let t = 0; t < o.trees; t++) {
      const g = y.map((v, i) => (o.binary ? v - sig(F[i]) : v - F[i])), h = o.binary ? F.map((f) => { const q = sig(f); return Math.max(1e-3, q * (1 - q)); }) : null;
      const build = (idx, d) => {
        let G = 0, H = 0; idx.forEach((i) => { G += w[i] * g[i]; H += w[i] * (h ? h[i] : 1); });
        const leaf = { v: (o.lr * G) / Math.max(H, 1e-9) };
        if (d >= o.depth || idx.length < 2 * o.minLeaf) return leaf;
        let best = null;
        for (let j = 0; j < p; j++) { const nb = edges[j].length + 1, Gb = new Float64Array(nb), Hb = new Float64Array(nb), Cb = new Int32Array(nb);
          idx.forEach((i) => { const b = B[i][j]; Gb[b] += w[i] * g[i]; Hb[b] += w[i] * (h ? h[i] : 1); Cb[b]++; });
          let gl = 0, hl = 0, cl = 0; for (let b = 0; b < nb - 1; b++) { gl += Gb[b]; hl += Hb[b]; cl += Cb[b]; const cr = idx.length - cl; if (cl < o.minLeaf || cr < o.minLeaf) continue;
            const gain = (gl * gl) / Math.max(hl, 1e-9) + ((G - gl) ** 2) / Math.max(H - hl, 1e-9) - (G * G) / Math.max(H, 1e-9); if (!best || gain > best.gain) best = { gain, j, b }; } }
        if (!best || best.gain <= 1e-9) return leaf;
        const L = [], R = []; idx.forEach((i) => (B[i][best.j] <= best.b ? L : R).push(i));
        return { j: best.j, b: best.b, L: build(L, d + 1), R: build(R, d + 1) };
      };
      const tree = build([...Array(n).keys()], 0); trees.push(tree);
      const val = (nd, bi) => (nd.L ? val(bi[nd.j] <= nd.b ? nd.L : nd.R, bi) : nd.v); B.forEach((bi, i) => (F[i] += val(tree, bi)));
    }
    return (x) => { const bi = x.map((v, j) => bin(j, v)); let f = init; trees.forEach((tr) => { let nd = tr; while (nd.L) nd = bi[nd.j] <= nd.b ? nd.L : nd.R; f += nd.v; }); return o.binary ? sig(f) : f; };
  }

  /* ---------- simulated studies ---------- */
  const SC = {
    complex: { mu0: (x) => 2 * Math.sin(6 * x[0]) + 2 * x[1] + Math.cos(5 * x[2]), tau: (x) => 0.5 + x[0], e: () => 0.5 },
    rare: { mu0: (x) => 1 + x[0] + x[1], tau: (x) => (x[0] > 0.5 ? 2 : 0.3), e: () => 0.08 },
    confounded: { mu0: (x) => 3 * x[0] + Math.sin(6 * x[1]), tau: (x) => 1 + Math.sin(2 * Math.PI * x[0]), e: (x) => sig(5 * (x[0] - 0.5)) },
  };
  function draw_(sc, n, seed, randomized) { const r = rng(seed), s = SC[sc], D = [];
    for (let i = 0; i < n; i++) { const x = [r(), r(), r(), r(), r()], e = randomized ? 0.5 : s.e(x), t = r() < e ? 1 : 0, tau = s.tau(x), y = s.mu0(x) + t * tau + gauss(r); D.push({ x, t, y, tau, e }); }
    return D; }
  const cache = {}; let curSc = "complex";
  function learners(sc) {
    if (cache[sc]) return cache[sc];
    const D = draw_(sc, 2000, 5, false), test = draw_(sc, 1000, 77, true), X = D.map((d) => d.x), Y = D.map((d) => d.y), Tt = D.map((d) => d.t);
    const tr = D.filter((d) => d.t), co = D.filter((d) => !d.t), fit = (S, yk, w, o) => GBM(S.map((d) => d.x), S.map(yk), w, o);
    const clip = (v) => Math.min(0.95, Math.max(0.05, v));
    // S-learner: one model with T as a feature
    const fS = GBM(D.map((d) => [...d.x, d.t]), Y); const S = (x) => fS([...x, 1]) - fS([...x, 0]);
    // T-learner
    const f1 = fit(tr, (d) => d.y), f0 = fit(co, (d) => d.y); const Tl = (x) => f1(x) - f0(x);
    // propensity model
    const eh = GBM(X, Tt, null, { binary: true, trees: 60 });
    // X-learner
    const FIN = { trees: 60, depth: 2, minLeaf: 60 }; // the effect models are kept simpler than the outcome models
    const t1 = fit(tr, (d) => d.y - f0(d.x), null, FIN), t0 = fit(co, (d) => f1(d.x) - d.y, null, FIN); const Xl = (x) => { const g = clip(eh(x)); return g * t0(x) + (1 - g) * t1(x); };
    // DR- and R-learners with two-fold cross-fitting of the nuisance models
    const fold = D.map((_, i) => i % 2), phi = new Array(D.length), rY = new Array(D.length), rT = new Array(D.length);
    for (let k = 0; k < 2; k++) { const A = D.filter((_, i) => fold[i] !== k), a1 = A.filter((d) => d.t), a0 = A.filter((d) => !d.t);
      const m1 = fit(a1, (d) => d.y), m0 = fit(a0, (d) => d.y), ek = GBM(A.map((d) => d.x), A.map((d) => d.t), null, { binary: true, trees: 60 }), mk = fit(A, (d) => d.y);
      D.forEach((d, i) => { if (fold[i] !== k) return; const e = clip(ek(d.x)), u1 = m1(d.x), u0 = m0(d.x); phi[i] = u1 - u0 + (d.t * (d.y - u1)) / e - ((1 - d.t) * (d.y - u0)) / (1 - e); rY[i] = d.y - mk(d.x); rT[i] = d.t - e; }); }
    const DRf = GBM(X, phi, null, FIN), DR = (x) => DRf(x);
    const Rf = GBM(X, rY.map((v, i) => v / rT[i]), rT.map((v) => v * v), FIN), R = (x) => Rf(x);
    const L = { S, T: Tl, X: Xl, DR, R }, est = {};
    for (const k in L) est[k] = test.map((d) => L[k](d.x));
    cache[sc] = { D, test, est }; return cache[sc];
  }
  const rmse = (a, b) => Math.sqrt(mean(a.map((v, i) => (v - b[i]) ** 2)));

  /* ---------- 1. the meta-learner lab ---------- */
  (function () {
    if (!$("mlPlot")) return;
    let sc = "complex", show = "all", ready = {};
    function draw() {
      const t = T(), C = cache[sc];
      if (!C) { Plotly.react("mlPlot", [], lay(t, { xaxis: { title: "x₁", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "effect τ(x)", gridcolor: t.grid } }), cfg); $("mlOut").innerHTML = "Press <b>Fit the learners</b> to train all five (about 30 boosted-tree models) on this study."; $("mlRun").disabled = false; return; }
      const xs = C.test.map((d) => d.x[0]), tr = [];
      const nb = 20, binned = (v) => { const s = new Array(nb).fill(0), c = new Array(nb).fill(0); xs.forEach((x, i) => { const b = Math.min(nb - 1, Math.floor(x * nb)); s[b] += v[i]; c[b]++; }); return s.map((q, b) => q / c[b]); };
      const bx = [...Array(nb).keys()].map((b) => (b + 0.5) / nb), grid = [...Array(101).keys()].map((k) => k / 100);
      if (show !== "all") tr.push({ x: xs, y: C.est[show], mode: "markers", marker: { size: 4, color: COL[show], opacity: 0.35 }, name: `${show}-learner, each test person`, hoverinfo: "skip" });
      tr.push({ x: grid, y: grid.map((g) => SC[sc].tau([g, 0.5, 0.5, 0.5, 0.5])), mode: "lines", line: { color: t.fg, width: 3, dash: "dash" }, name: "true τ(x)" });
      for (const k in COL) if (show === "all" || show === k) tr.push({ x: bx, y: binned(C.est[k]), mode: "lines+markers", line: { color: COL[k], width: 2.5 }, marker: { size: 5 }, name: `${k}-learner (average by x₁)` });
      Plotly.react("mlPlot", tr, lay(t, { xaxis: { title: "x₁ (the covariate the effect depends on)", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "effect τ(x)", gridcolor: t.grid } }), cfg);
      const truth = C.test.map((d) => d.tau), rs = Object.keys(COL).map((k) => [k, rmse(C.est[k], truth)]), best = rs.reduce((a, b) => (b[1] < a[1] ? b : a));
      $("mlOut").innerHTML = "Error of the estimated effects on 1,000 new people (root mean squared error, lower is better): " + rs.map(([k, v]) => `${k} <b>${v.toFixed(2)}</b>`).join(" · ") + `. Best here: <b>${best[0]}</b>. ` + ({
        complex: "The baseline outcome is wiggly but the effect is a simple line. The T-learner subtracts two separately fitted wiggly models whose errors do not cancel, so its curve is bumpy; learners that model the effect directly (X, DR, R) or share one model (S) do better.",
        rare: "Only 8% are treated, so the T-learner's treated-only model is fitted on about 160 people and is poor. The X-learner imputes effects for those treated people with the control model, fitted on about 1,840, and does best. The DR-learner suffers from dividing by small propensities, which makes its pseudo-outcomes very noisy.",
        confounded: "Treatment depends strongly on x₁: near x₁ = 0 almost nobody is treated and near x₁ = 1 almost everybody is. There every learner is extrapolating, and the curves disagree most at the two ends; in the middle, where both groups are present, they agree. Overlap limits what any learner can do." })[sc];
    }
    $("mlRun").addEventListener("click", () => { $("mlRun").disabled = true; $("mlOut").innerHTML = "Training…"; setTimeout(() => { learners(sc); draw(); }, 30); });
    pills("data-mls", (v) => { sc = v; curSc = v; draw(); if (window.__qnDraw) window.__qnDraw(); });
    pills("data-mlv", (v) => { show = v; draw(); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 2. Qini curves and targeting ---------- */
  (function () {
    if (!$("qnPlot")) return;
    let who = "DR"; const s = $("qnC"), sv = $("qnCv");
    function draw() {
      const t = T(), C = cache[curSc], c = +s.value; sv.textContent = c.toFixed(1);
      if (!C) { Plotly.react("qnPlot", [], lay(t, {}), cfg); $("qnOut").innerHTML = "Fit the learners in the figure above first (for the study selected there); this figure evaluates them on a randomized test set."; return; }
      const test = C.test, N = test.length;
      const qini = (score) => { const o = [...test.keys()].sort((a, b) => score[b] - score[a]); let yt = 0, yc = 0, nt = 0, nc = 0; const xs = [0], ys = [0];
        o.forEach((i, k) => { const d = test[i]; if (d.t) { yt += d.y; nt++; } else { yc += d.y; nc++; } xs.push((k + 1) / N); ys.push(nt && nc ? yt - (yc * nt) / nc : yt); }); return { xs, ys }; };
      const q = qini(C.est[who]), qo = qini(test.map((d) => d.tau)), end = q.ys[q.ys.length - 1];
      const val = (score) => test.reduce((sum, d, i) => sum + (score[i] > c ? d.tau - c : 0), 0) / N;
      Plotly.react("qnPlot", [{ x: qo.xs, y: qo.ys, mode: "lines", line: { color: t.fg, dash: "dot", width: 2 }, name: "ranked by the true effect" }, { x: q.xs, y: q.ys, mode: "lines", line: { color: COL[who], width: 3 }, name: `ranked by the ${who}-learner` }, { x: [0, 1], y: [0, end], mode: "lines", line: { color: GY, dash: "dash", width: 2 }, name: "random targeting" }],
        lay(t, { xaxis: { title: "fraction of people targeted (highest predicted effect first)", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "cumulative extra outcome (Qini)", gridcolor: t.grid } }), cfg);
      const auc = (z) => z.ys.reduce((s2, v) => s2 + v, 0) / z.ys.length - end / 2;
      $("qnOut").innerHTML = `Area between the curve and the random line: ${who} <b>${auc(q).toFixed(1)}</b>, perfect ranking ${auc(qo).toFixed(1)}. With a cost of ${c.toFixed(1)} per treatment, the average net gain per person is <b>${val(C.est[who]).toFixed(2)}</b> when treating those with predicted effect above the cost, against ${val(test.map(() => 1e9)).toFixed(2)} for treating everyone, 0 for treating no one, and ${val(test.map((d) => d.tau)).toFixed(2)} with perfect knowledge.`;
    }
    pills("data-qnl", (v) => { who = v; draw(); }); s.addEventListener("input", draw);
    window.__qnDraw = draw; draw(); redraws.push(draw);
    document.getElementById("mlRun").addEventListener("click", () => setTimeout(draw, 60));
  })();
})();
