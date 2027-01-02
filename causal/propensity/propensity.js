/* =========================================================
   PROPENSITY SCORES: overlap, matching, IPW and doubly robust estimation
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
  // the shared simulated study: two covariates, nonlinear treatment assignment and outcome; true ATE = 2
  function study(n, seed, strength) {
    const r = rng(seed), D = [];
    for (let i = 0; i < n; i++) { const x1 = gauss(r), x2 = gauss(r), e = sig(strength * (0.8 * x1 - 0.6 * x2 + 0.5 * x1 * x1 - 0.5)), t = r() < e ? 1 : 0;
      const y0 = 1 + x1 - x2 + 0.8 * x1 * x2 + 0.5 * x1 * x1 + gauss(r), y1 = y0 + 2; D.push({ x1, x2, e, t, y: t ? y1 : y0 }); }
    return D;
  }
  const featE = { right: (d) => [1, d.x1, d.x2, d.x1 * d.x1], wrong: (d) => [1, d.x1, d.x2] };
  const featY = { right: (d) => [1, d.x1, d.x2, d.x1 * d.x2, d.x1 * d.x1], wrong: (d) => [1, d.x1, d.x2] };

  /* ---------- 1. overlap ---------- */
  (function () {
    if (!$("ovPlot")) return;
    const s = $("ovS"), sv = $("ovSv");
    function draw() {
      const k = +s.value, t = T(), D = study(1500, 3, k); sv.textContent = k.toFixed(1);
      const eh = logit(D.map(featE.right), D.map((d) => d.t)), e = D.map((d) => eh(featE.right(d)));
      const e1 = e.filter((_, i) => D[i].t), e0 = e.filter((_, i) => !D[i].t);
      Plotly.react("ovPlot", [{ x: e0, type: "histogram", name: "untreated", opacity: 0.6, marker: { color: "#38bdf8" }, xbins: { start: 0, end: 1, size: 0.025 } }, { x: e1, type: "histogram", name: "treated", opacity: 0.6, marker: { color: "#f59e0b" }, xbins: { start: 0, end: 1, size: 0.025 } }],
        lay(t, { barmode: "overlay", xaxis: { title: "estimated propensity score ê(x)", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "people", gridcolor: t.grid } }), cfg);
      const ext = e.filter((v) => v < 0.05 || v > 0.95).length;
      $("ovOut").innerHTML = `${e1.length} treated, ${e0.length} untreated. ${ext} people (${(100 * ext / e.length).toFixed(0)}%) have an estimated propensity below 0.05 or above 0.95, where almost everyone like them got the same treatment.` + (k >= 2 ? " The histograms barely overlap at the ends: those regions carry almost no information about the comparison." : "");
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 2. matching on the propensity score ---------- */
  (function () {
    const svg = $("mtSvg"); if (!svg) return;
    const D = study(500, 21, 1.2), eh = logit(D.map(featE.right), D.map((d) => d.t)); D.forEach((d) => (d.eh = eh(featE.right(d))));
    const tr = D.filter((d) => d.t), co = D.filter((d) => !d.t);
    let shown = 0, timer = null, cal = 0.05;
    function match() { const used = new Set(); return tr.map((d) => { let best = -1, bd = Infinity; co.forEach((c, j) => { const dist = Math.abs(c.eh - d.eh); if (dist < bd) { bd = dist; best = j; } }); return bd <= cal ? best : -1; }); }
    let M = match();
    function smd(get, set0, set1) { const a = set1.map(get), b = set0.map(get), va = a.reduce((s, v) => s + (v - mean(a)) ** 2, 0) / a.length, vb = b.reduce((s, v) => s + (v - mean(b)) ** 2, 0) / b.length; return (mean(a) - mean(b)) / Math.sqrt((va + vb) / 2); }
    function draw() {
      svg.innerHTML = ""; const f = fg(), X = (e) => 30 + 700 * e;
      el(svg, "line", { x1: 30, y1: 100, x2: 730, y2: 100, stroke: "#64748b" }); [0, 0.25, 0.5, 0.75, 1].forEach((v) => el(svg, "text", { x: X(v), y: 118, "text-anchor": "middle", "font-size": 11, fill: f, opacity: 0.7 }, v));
      el(svg, "text", { x: 30, y: 18, "font-size": 12, fill: "#f59e0b" }, "treated"); el(svg, "text", { x: 30, y: 190, "font-size": 12, fill: "#38bdf8" }, "untreated");
      const usedC = new Set(M.slice(0, shown).filter((j) => j >= 0));
      co.forEach((c, j) => el(svg, "circle", { cx: X(c.eh), cy: 160 + ((j * 37) % 20), r: 3, fill: "#38bdf8", "fill-opacity": usedC.has(j) ? 0.95 : 0.25 }));
      tr.forEach((d, i) => { const y = 30 + ((i * 53) % 24), j = M[i]; if (i < shown && j >= 0) el(svg, "line", { x1: X(d.eh), y1: y, x2: X(co[j].eh), y2: 160 + ((j * 37) % 20), stroke: "#4ade80", "stroke-opacity": 0.5 }); el(svg, "circle", { cx: X(d.eh), cy: y, r: 3, fill: i < shown && j < 0 ? "#f43f5e" : "#f59e0b", "fill-opacity": i < shown ? 0.95 : 0.35 }); });
      if (shown >= tr.length) {
        const pairs = tr.map((d, i) => [d, M[i] >= 0 ? co[M[i]] : null]).filter((p) => p[1]), att = mean(pairs.map(([a, b]) => a.y - b.y)), naive = mean(tr.map((d) => d.y)) - mean(co.map((d) => d.y));
        const b1 = smd((d) => d.x1, co, tr), a1 = smd((d) => d.x1, pairs.map((p) => p[1]), pairs.map((p) => p[0])), b2 = smd((d) => d.x2, co, tr), a2 = smd((d) => d.x2, pairs.map((p) => p[1]), pairs.map((p) => p[0]));
        $("mtOut").innerHTML = `${pairs.length} of ${tr.length} treated matched within a caliper of ${cal} (red: no match close enough). Estimated ATT: <b>${att.toFixed(2)}</b> (naive difference ${naive.toFixed(2)}, true effect 2). Standardized mean difference of X₁: ${b1.toFixed(2)} before matching, <b>${a1.toFixed(2)}</b> after; of X₂: ${b2.toFixed(2)} before, <b>${a2.toFixed(2)}</b> after.`;
      } else $("mtOut").innerHTML = `Matching treated person ${shown} of ${tr.length} to the untreated person with the closest propensity score…`;
    }
    function run() { if (timer) clearInterval(timer); M = match(); shown = 0; timer = setInterval(() => { shown = Math.min(tr.length, shown + 4); draw(); if (shown >= tr.length) { clearInterval(timer); timer = null; } }, 40); }
    pills("data-mtc", (v) => { cal = +v; });
    $("mtRun").addEventListener("click", run);
    draw(); redraws.push(draw);
  })();

  /* ---------- 3. IPW weights and trimming ---------- */
  (function () {
    if (!$("ipPlot")) return;
    const s = $("ipTr"), sv = $("ipTrv");
    const D = study(2000, 5, 2), eh = logit(D.map(featE.right), D.map((d) => d.t)); D.forEach((d) => { d.eh = eh(featE.right(d)); d.w = d.t ? 1 / d.eh : 1 / (1 - d.eh); });
    function draw() {
      const a = +s.value, t = T(); sv.textContent = a.toFixed(2);
      const K = D.filter((d) => d.eh >= a && d.eh <= 1 - a);
      const ht = mean(K.map((d) => (d.t ? d.y / d.eh : 0))) - mean(K.map((d) => (d.t ? 0 : d.y / (1 - d.eh))));
      const s1 = K.reduce((s, d) => s + (d.t ? d.w : 0), 0), s0 = K.reduce((s, d) => s + (d.t ? 0 : d.w), 0), hj = K.reduce((s, d) => s + (d.t ? d.w * d.y : 0), 0) / s1 - K.reduce((s, d) => s + (d.t ? 0 : d.w * d.y), 0) / s0;
      const w1 = K.filter((d) => d.t).map((d) => d.w), ess = w1.reduce((a, b) => a + b, 0) ** 2 / w1.reduce((a, b) => a + b * b, 0);
      Plotly.react("ipPlot", [{ x: K.map((d) => d.eh), y: K.map((d) => d.y), mode: "markers", marker: { size: K.map((d) => Math.min(30, 2 + 1.2 * Math.sqrt(d.w) * 2)), color: K.map((d) => (d.t ? "#f59e0b" : "#38bdf8")), opacity: 0.45, line: { width: 0 } }, hovertemplate: "ê = %{x:.3f}<extra></extra>", showlegend: false }],
        lay(t, { xaxis: { title: "estimated propensity ê(x) (bubble size ∝ √weight)", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "outcome Y", gridcolor: t.grid } }), cfg);
      $("ipOut").innerHTML = `Keeping the ${K.length} of 2,000 people with ê between ${a.toFixed(2)} and ${(1 - a).toFixed(2)}. Largest weight: ${Math.max(...K.map((d) => d.w)).toFixed(0)}. Estimates: Horvitz–Thompson IPW <b>${ht.toFixed(2)}</b>, normalized (Hájek) IPW <b>${hj.toFixed(2)}</b>; effective sample size of the treated group ${ess.toFixed(0)} of ${w1.length}.` + (a > 0 ? " Trimming changes the population: this is now the effect among people for whom both treatments were plausible." : "");
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 4. doubly robust: four combinations of right and wrong models ---------- */
  (function () {
    const tb = $("drTab"); if (!tb) return;
    const reps = 40, res = {};
    for (const me of ["right", "wrong"]) for (const my of ["right", "wrong"]) res[me + my] = { reg: [], ipw: [], dr: [] };
    for (let k = 0; k < reps; k++) {
      const D = study(1000, 1000 + k, 1);
      for (const me of ["right", "wrong"]) { const eh = logit(D.map(featE[me]), D.map((d) => d.t)), e = D.map((d) => Math.min(0.99, Math.max(0.01, eh(featE[me](d)))));
        for (const my of ["right", "wrong"]) {
          const f = featY[my], b1 = ols(D.filter((d) => d.t).map(f), D.filter((d) => d.t).map((d) => d.y)), b0 = ols(D.filter((d) => !d.t).map(f), D.filter((d) => !d.t).map((d) => d.y)), m = (b, d) => f(d).reduce((s, v, j) => s + v * b[j], 0);
          const reg = mean(D.map((d) => m(b1, d) - m(b0, d)));
          const ipw = mean(D.map((d, i) => (d.t ? d.y / e[i] : -d.y / (1 - e[i]))));
          const dr = mean(D.map((d, i) => m(b1, d) - m(b0, d) + (d.t ? (d.y - m(b1, d)) / e[i] : -(d.y - m(b0, d)) / (1 - e[i]))));
          const R = res[me + my]; R.reg.push(reg); R.ipw.push(ipw); R.dr.push(dr);
        } }
    }
    const cell = (a) => { const m = mean(a), sd = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1)), bad = Math.abs(m - 2) > 0.15; return `<td class="mono" style="color:${bad ? "#f43f5e" : "#4ade80"}">${m.toFixed(2)} <small style="opacity:.7">± ${sd.toFixed(2)}</small></td>`; };
    tb.innerHTML = [["right", "right"], ["right", "wrong"], ["wrong", "right"], ["wrong", "wrong"]].map(([me, my]) => { const R = res[me + my]; return `<tr><td>${me === "right" ? "correct" : "misspecified"}</td><td>${my === "right" ? "correct" : "misspecified"}</td>${my === "right" ? cell(R.reg) : cell(R.reg)}${cell(R.ipw)}${cell(R.dr)}</tr>`; }).join("");
  })();
})();
