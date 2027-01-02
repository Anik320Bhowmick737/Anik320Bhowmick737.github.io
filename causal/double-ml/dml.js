/* =========================================================
   DOUBLE MACHINE LEARNING: orthogonality, cross-fitting, a repeated-study lab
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
  const TH = 0.5;
  // one confounder x: treatment t = m(x) + noise, outcome y = 0.5 t + g(x) + noise
  const mF = (x) => Math.tanh(2 * x) + 0.4 * Math.sin(3 * x), gF = (x) => 1.5 * Math.tanh(2 * x) + Math.cos(2 * x);
  function study(n, r) { const D = []; for (let i = 0; i < n; i++) { const x = gauss(r), t = mF(x) + 0.7 * gauss(r), y = TH * t + gF(x) + gauss(r); D.push({ x, t, y }); } return D; }

  /* ---------- 1. orthogonality: how nuisance errors move each estimator ---------- */
  (function () {
    if (!$("ogPlot")) return;
    const D = study(20000, rng(3)), s = $("ogD"), sv = $("ogDv");
    const est = (d) => { // both nuisance functions off by d * x1
      let a = 0, b = 0, c = 0, e = 0; D.forEach((p) => { const h = d * p.x, gh = gF(p.x) + h, mh = mF(p.x) + h, lh = TH * mF(p.x) + gF(p.x) + h, v = p.t - mh;
        a += p.t * (p.y - gh); b += p.t * p.t; c += v * (p.y - lh); e += v * v; });
      return { plug: a / b, orth: c / e }; };
    const ds = [...Array(41).keys()].map((k) => -1 + k / 20), E = ds.map(est);
    function draw() {
      const d = +s.value, t = T(), cur = est(d); sv.textContent = d.toFixed(2);
      Plotly.react("ogPlot", [{ x: ds, y: E.map((q) => q.plug - TH), mode: "lines", line: { color: RD, width: 3 }, name: "plug-in: (Y − ĝ(X)) regressed on T" }, { x: ds, y: E.map((q) => q.orth - TH), mode: "lines", line: { color: GR, width: 3 }, name: "orthogonal: residual on residual" },
        { x: [d, d], y: [cur.plug - TH, cur.orth - TH], mode: "markers", marker: { size: 12, color: [RD, GR], line: { color: t.fg, width: 1.5 } }, showlegend: false }],
        lay(t, { xaxis: { title: "size of the error in the nuisance functions, δ", gridcolor: t.grid, zerolinecolor: t.fg }, yaxis: { title: "bias of the effect estimate", gridcolor: t.grid, zerolinecolor: t.fg } }), cfg);
      $("ogOut").innerHTML = `Both nuisance functions are off by δ·x with δ = ${d.toFixed(2)}. Plug-in estimate <b>${cur.plug.toFixed(3)}</b> (bias ${(cur.plug - TH).toFixed(3)}); orthogonal estimate <b>${cur.orth.toFixed(3)}</b> (bias ${(cur.orth - TH).toFixed(3)}); true θ = 0.5. The plug-in bias grows in proportion to the error; the orthogonal bias grows with its square, so it stays flat near δ = 0.`;
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 2. cross-fitting, animated ---------- */
  (function () {
    const svg = $("cfSvg"); if (!svg) return;
    const K = 5, CC = [BL, OR, GR, VI, "#f472b6"]; let step = -1, timer = null;
    function draw() {
      const f = fg(); svg.innerHTML = "";
      for (let k = 0; k < K; k++) {
        const y = 24 + k * 36;
        el(svg, "text", { x: 8, y: y + 17, "font-size": 12, fill: f, opacity: step >= k ? 1 : 0.45 }, `round ${k + 1}`);
        for (let j = 0; j < K; j++) { const x = 70 + j * 96, pred = j === k, on = step >= k;
          el(svg, "rect", { x, y, width: 90, height: 24, rx: 4, fill: on ? (pred ? CC[k] : "rgba(148,163,184,0.35)") : "rgba(148,163,184,0.12)", stroke: on && pred ? f : "none", "stroke-width": 1.5 });
          if (on) el(svg, "text", { x: x + 45, y: y + 16, "text-anchor": "middle", "font-size": 11, fill: pred ? "#0f172a" : f, "font-weight": pred ? 700 : 400 }, pred ? "residualize" : "fit ℓ̂, m̂"); }
      }
      el(svg, "text", { x: 70, y: 16, "font-size": 11, fill: f, opacity: 0.75 }, "data split into 5 folds →");
      const done = step >= K - 1;
      el(svg, "rect", { x: 70, y: 210, width: 474, height: 24, rx: 4, fill: done ? "none" : "rgba(148,163,184,0.08)", stroke: done ? GR : "rgba(148,163,184,0.3)", "stroke-width": 1.5 });
      if (done) for (let j = 0; j < K; j++) el(svg, "rect", { x: 72 + j * 94, y: 212, width: 92, height: 20, rx: 3, fill: CC[j], opacity: 0.85 });
      el(svg, "text", { x: 307, y: 250, "text-anchor": "middle", "font-size": 12, fill: f }, done ? "every person now has residuals from models that never saw them;" : "out-of-fold residuals collected so far");
      if (done) el(svg, "text", { x: 307, y: 266, "text-anchor": "middle", "font-size": 12, fill: f }, "one regression of Ỹ on T̃ over everyone gives θ̂");
      $("cfRun").textContent = done ? "↺ Replay" : "▶ Cross-fit";
    }
    $("cfRun").addEventListener("click", () => { if (timer) clearInterval(timer); step = -1; draw(); timer = setInterval(() => { step++; draw(); if (step >= K - 1) { clearInterval(timer); timer = null; } }, 700); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 3. the repeated-study lab ---------- */
  (function () {
    if (!$("dmPlot")) return;
    const HB = { "0.1": "wiggly (bandwidth 0.1)", "0.3": "smooth (bandwidth 0.3)", "0.6": "very smooth (bandwidth 0.6)" };
    let h = 0.3, res = null, timer = null;
    const N = 400, REPS = 100;
    function one(seed) {
      const D = study(N, rng(seed)), fold = D.map((_, i) => i % 2);
      const K = D.map((a) => D.map((b) => Math.exp(-0.5 * ((a.x - b.x) / h) ** 2))); // kernel weights
      const smooth = (z, i, cross) => { let sw = 0, s = 0; for (let j = 0; j < N; j++) { if (cross && fold[j] === fold[i]) continue; sw += K[i][j]; s += K[i][j] * z[j]; } return s / sw; };
      const Tt = D.map((d) => d.t), Y = D.map((d) => d.y);
      // DML with 2-fold cross-fitting
      const vt = D.map((d, i) => d.t - smooth(Tt, i, true)), vy = D.map((d, i) => d.y - smooth(Y, i, true));
      const sxx = vt.reduce((s, v) => s + v * v, 0), th = vt.reduce((s, v, i) => s + v * vy[i], 0) / sxx, J = sxx / N;
      const se = Math.sqrt(mean(vt.map((v, i) => (v * (vy[i] - th * v)) ** 2)) / (J * J) / N);
      // plug-in: alternate between smoothing Y - theta T on x and regressing Y - g on T (backfitting)
      let tp = 0; const stt = Tt.reduce((s, v) => s + v * v, 0);
      for (let it = 0; it < 15; it++) { const z = D.map((d) => d.y - tp * d.t), g = D.map((_, i) => smooth(z, i, false)); tp = D.reduce((s, d, i) => s + d.t * (d.y - g[i]), 0) / stt; }
      // linear regression of Y on T and x
      const F = D.map((d) => [1, d.t, d.x]), b = ols(F, Y);
      return { lin: b[1], plug: tp, dml: th, se };
    }
    const M = { lin: ["linear regression, Y on T and x", GY], plug: ["plug-in machine learning (not orthogonal)", RD], dml: ["double ML (orthogonal, cross-fitted)", GR] };
    function draw() {
      const t = T(), tr = [];
      if (res && res.length) for (const m in M) tr.push({ x: res.map((q) => q[m]), type: "histogram", xbins: { start: 0.1, end: 1.2, size: 0.02 }, marker: { color: M[m][1] }, opacity: 0.6, name: M[m][0] });
      tr.push({ x: [TH, TH], y: [0, 1], yaxis: "y2", mode: "lines", line: { color: t.fg, dash: "dash", width: 2 }, name: "true θ = 0.5" });
      Plotly.react("dmPlot", tr, lay(t, { barmode: "overlay", xaxis: { title: "estimated effect θ̂", range: [0.1, 1.2], gridcolor: t.grid }, yaxis: { title: "studies", gridcolor: t.grid }, yaxis2: { overlaying: "y", range: [0, 1], visible: false } }), cfg);
      if (!res || !res.length) { $("dmOut").innerHTML = `Each study draws 400 new people. The machine-learning model is a kernel smoother, ${HB[h]}. Press <b>Run 100 studies</b>.`; return; }
      const cov = res.filter((q) => Math.abs(q.dml - TH) <= 1.96 * q.se).length / res.length;
      $("dmOut").innerHTML = `${res.length} studies with a kernel smoother, ${HB[h]}. Average estimates: linear regression <b>${mean(res.map((q) => q.lin)).toFixed(3)}</b>, plug-in ML <b>${mean(res.map((q) => q.plug)).toFixed(3)}</b>, double ML <b>${mean(res.map((q) => q.dml)).toFixed(3)}</b> (truth 0.5). Double ML's 95% intervals cover the truth in <b>${(100 * cov).toFixed(0)}%</b> of studies. ` + ({ "0.1": "With little smoothing every method except linear regression is close; the fits are noisy but nearly unbiased.", "0.3": "With more smoothing, the plug-in estimator inherits the bias of the smoothed ĝ directly, while double ML, whose bias depends on the product of the two fits' errors, barely moves.", "0.6": "Too much smoothing: now both fits are badly wrong, and even their product is large. Orthogonality reduces the damage from nuisance errors; it cannot remove errors this big." })[h];
    }
    $("dmRun").addEventListener("click", () => { if (timer) clearInterval(timer); res = []; let s = 0;
      timer = setInterval(() => { for (let q = 0; q < 4 && s < REPS; q++, s++) res.push(one(500 + s)); draw(); if (s >= REPS) { clearInterval(timer); timer = null; } }, 16); });
    pills("data-dmh", (v) => { h = +v; res = null; if (timer) clearInterval(timer); draw(); });
    draw(); redraws.push(draw);
  })();
})();
