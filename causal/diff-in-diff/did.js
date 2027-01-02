/* =========================================================
   DIFFERENCE-IN-DIFFERENCES: 2x2, event studies, staggered adoption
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
  const OR = "#f59e0b", BL = "#38bdf8", GR = "#22c55e", RD = "#ef4444", VI = "#a78bfa";
  const vr = (a) => { const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1); };

  /* ---------- 1. the 2x2 picture, step by step ---------- */
  (function () {
    if (!$("ddPlot")) return;
    const s = $("ddG"), sv = $("ddGv"); let step = 0;
    const steps = ["▶ After-only comparison", "▶ Before-after comparison", "▶ Draw the counterfactual", "▶ Difference-in-differences", "↺ Start again"];
    function draw() {
      const g = +s.value, t = T(); sv.textContent = g.toFixed(1);
      const c0 = 10, c1 = 13, t0 = 10 + g, t1 = t0 + 3 + 3, cf = t0 + (c1 - c0);
      const tr = [{ x: [0, 1], y: [c0, c1], mode: "lines+markers", line: { color: BL, width: 3 }, marker: { size: 11 }, name: "control group" }, { x: [0, 1], y: [t0, t1], mode: "lines+markers", line: { color: OR, width: 3 }, marker: { size: 11 }, name: "treated group" }];
      const sh = [], an = [];
      const brk = (x, a, b, col, txt, side) => { sh.push({ type: "line", x0: x, x1: x, y0: a, y1: b, line: { color: col, width: 3 } }); an.push({ x, y: (a + b) / 2, text: txt, showarrow: false, xanchor: side, xshift: side === "left" ? 8 : -8, font: { color: col, size: 13 } }); };
      if (step === 1) brk(1.04, c1, t1, RD, `after-only: ${(t1 - c1).toFixed(1)}`, "left");
      if (step === 2) { sh.push({ type: "line", x0: 0, x1: 1, y0: t0, y1: t0, line: { color: RD, width: 1.5, dash: "dot" } }); brk(1.04, t0, t1, RD, `before-after: ${(t1 - t0).toFixed(1)}`, "left"); }
      if (step >= 3) { tr.push({ x: [0, 1], y: [t0, cf], mode: "lines", line: { color: OR, width: 2.5, dash: "dash" }, name: "treated without treatment (parallel to control)" }); sh.push({ type: "line", x0: -0.04, x1: -0.04, y0: c0, y1: t0, line: { color: t.fg, width: 1.5 } }); an.push({ x: -0.04, y: (c0 + t0) / 2, text: `gap ${g.toFixed(1)}`, showarrow: false, xanchor: "right", xshift: -6, font: { color: t.fg, size: 12 } }); }
      if (step === 4) brk(1.04, cf, t1, GR, `effect: ${(t1 - cf).toFixed(1)}`, "left");
      Plotly.react("ddPlot", tr, lay(t, { shapes: sh, annotations: an, margin: { l: 58, r: 20, t: 10, b: 46 }, xaxis: { tickvals: [0, 1], ticktext: ["before", "after"], range: [-0.35, 1.45], gridcolor: t.grid, zeroline: false }, yaxis: { title: "average outcome", range: [8, 24], gridcolor: t.grid } }), cfg);
      $("ddOut").innerHTML = [
        `Control: ${c0} → ${c1}. Treated: ${t0.toFixed(1)} → ${t1.toFixed(1)}. The true effect of the treatment is 3. Press the button to try three ways of estimating it.`,
        `<b>After-only</b>: treated minus control after = ${t1.toFixed(1)} − ${c1} = <b>${(t1 - c1).toFixed(1)}</b>. It mixes the effect with the gap that existed before anything happened (${g.toFixed(1)}).`,
        `<b>Before-after</b>: treated after minus before = ${t1.toFixed(1)} − ${t0.toFixed(1)} = <b>${(t1 - t0).toFixed(1)}</b>. It mixes the effect with the change everyone experienced over time (${c1 - c0}).`,
        `<b>Counterfactual</b>: had they not been treated, the treated group would have moved like the control group, from ${t0.toFixed(1)} to ${t0.toFixed(1)} + (${c1} − ${c0}) = ${cf.toFixed(1)}.`,
        `<b>Difference-in-differences</b>: (${t1.toFixed(1)} − ${t0.toFixed(1)}) − (${c1} − ${c0}) = <b>${(t1 - cf).toFixed(1)}</b>, the true effect whatever the gap. Move the slider: only the first estimate changes.`][step];
      $("ddStep").textContent = steps[step];
    }
    $("ddStep").addEventListener("click", () => { step = (step + 1) % 5; draw(); });
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 2. event study: checking parallel trends ---------- */
  (function () {
    if (!$("esPlot")) return;
    let sc = "parallel";
    const G = 7, NT = 12, n = 60;
    function panel() { const r = rng(31), D = [];
      for (let g = 0; g < 2; g++) for (let i = 0; i < n; i++) { const a = (g ? 3 : 0) + gauss(r), row = [];
        for (let t = 1; t <= NT; t++) { let y = a + 0.4 * t + Math.sin(t / 2) + 0.8 * gauss(r); if (g) { if (t >= G) y += 2;
            if (sc === "trend") y += 0.3 * (t - G); if (sc === "antic" && (t === G - 1 || t === G - 2)) y += 1; if (sc === "dip" && t === G - 1) y -= 1.5; } row.push(y); }
        D.push({ g, row }); }
      return D; }
    function draw() {
      const t = T(), D = panel(), tr = D.filter((d) => d.g), co = D.filter((d) => !d.g), ks = [], b = [], se = [];
      for (let tt = 1; tt <= NT; tt++) { const dT = tr.map((d) => d.row[tt - 1] - d.row[G - 2]), dC = co.map((d) => d.row[tt - 1] - d.row[G - 2]); ks.push(tt - G); b.push(mean(dT) - mean(dC)); se.push(tt === G - 1 ? 0 : Math.sqrt(vr(dT) / n + vr(dC) / n)); }
      const mT = (tt) => mean(tr.map((d) => d.row[tt])), mC = (tt) => mean(co.map((d) => d.row[tt]));
      const pre = [...Array(G - 1).keys()], post = [...Array(NT - G + 1).keys()].map((k) => k + G - 1);
      const did = (mean(post.map(mT)) - mean(pre.map(mT))) - (mean(post.map(mC)) - mean(pre.map(mC)));
      const x = ks, truth = ks.map((k) => (k >= 0 ? 2 : 0));
      Plotly.react("esPlot", [
        { x: [...Array(NT).keys()].map((k) => k + 1 - G), y: [...Array(NT).keys()].map(mC), mode: "lines+markers", line: { color: BL, width: 2 }, name: "control average", xaxis: "x", yaxis: "y" },
        { x: [...Array(NT).keys()].map((k) => k + 1 - G), y: [...Array(NT).keys()].map(mT), mode: "lines+markers", line: { color: OR, width: 2 }, name: "treated average", xaxis: "x", yaxis: "y" },
        { x, y: truth, mode: "lines", line: { color: t.fg, dash: "dash", width: 1.5, shape: "hv" }, name: "true effect", xaxis: "x2", yaxis: "y2" },
        { x, y: b, mode: "markers", marker: { size: 9, color: x.map((k) => (k < 0 ? VI : GR)) }, error_y: { type: "data", array: se.map((v) => 1.96 * v), color: t.fg, thickness: 1.2, width: 4 }, name: "estimate ± 95% interval", xaxis: "x2", yaxis: "y2" }],
        lay(t, { grid: { rows: 1, columns: 2, pattern: "independent" }, margin: { l: 56, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2, yanchor: "top", x: 0.5, xanchor: "center" },
          shapes: [{ type: "line", xref: "x", yref: "y domain", x0: -0.5, x1: -0.5, y0: 0, y1: 1, line: { color: t.fg, dash: "dot", width: 1 } }, { type: "line", xref: "x2", yref: "y2 domain", x0: -0.5, x1: -0.5, y0: 0, y1: 1, line: { color: t.fg, dash: "dot", width: 1 } }],
          xaxis: { title: "periods since treatment", gridcolor: t.grid, zeroline: false }, yaxis: { title: "average outcome", gridcolor: t.grid }, xaxis2: { title: "periods since treatment", gridcolor: t.grid, zeroline: false }, yaxis2: { title: "estimate vs period −1", gridcolor: t.grid, zerolinecolor: t.fg } }), cfg);
      const preMax = Math.max(...b.slice(0, G - 2).map(Math.abs));
      $("esOut").innerHTML = `Pooled difference-in-differences (all periods after vs all before): <b>${did.toFixed(2)}</b> (true effect 2). Largest pre-period coefficient: ${preMax.toFixed(2)}. ` + ({
        parallel: "Pre-period coefficients hover around zero, as parallel trends predicts; after treatment they jump to about 2.",
        trend: "The treated group was already pulling away before treatment: the pre-period coefficients slope upward, and the post-period ones keep climbing because they contain the trend too.",
        antic: "People changed behavior two periods before the official start (anticipation). The pooled estimate counts that as part of the baseline and understates the effect; the fix is to start the comparison before anticipation begins.",
        dip: "Units entered treatment right after a temporary bad spell (an Ashenfelter dip). Using that low point as the baseline makes every later period look like an improvement." })[sc];
    }
    pills("data-esc", (v) => { sc = v; draw(); }); draw(); redraws.push(draw);
  })();

  /* ---------- 3. staggered adoption: what two-way fixed effects averages ---------- */
  (function () {
    if (!$("sgPlot")) return;
    let dyn = "const";
    const NT = 12, coh = [{ g: 4, nm: "early (treated from period 4)", col: OR, lvl: 2 }, { g: 8, nm: "late (treated from period 8)", col: VI, lvl: 1 }, { g: 99, nm: "never treated", col: BL, lvl: 0 }];
    const eff = (t, g) => (t < g ? 0 : dyn === "const" ? 2 : 0.6 * (t - g + 1));
    function draw() {
      const t = T(), r = rng(8), U = [];
      coh.forEach((c, ci) => { for (let i = 0; i < 30; i++) { const a = c.lvl + 0.5 * gauss(r); U.push({ ci, g: c.g, y: [...Array(NT).keys()].map((k) => { const tt = k + 1; return a + 0.3 * tt + Math.sin(tt) * 0.5 + eff(tt, c.g) + 0.3 * gauss(r); }), d: [...Array(NT).keys()].map((k) => (k + 1 >= c.g ? 1 : 0)) }); } });
      // two-way fixed effects on the balanced panel: double-demean D and Y, then one slope
      const dm = (key) => { const M = U.map((u) => u[key]), rm = M.map((r) => mean(r)), cm = [...Array(NT).keys()].map((k) => mean(M.map((r) => r[k]))), gm = mean(rm); return M.map((row, i) => row.map((v, k) => v - rm[i] - cm[k] + gm)); };
      const Dd = dm("d").flat(), Yd = dm("y").flat(), twfe = Dd.reduce((s, v, i) => s + v * Yd[i], 0) / Dd.reduce((s, v) => s + v * v, 0);
      let sN = 0, sE = 0; U.forEach((u) => u.d.forEach((d, k) => { if (d) { sN++; sE += eff(k + 1, u.g); } })); const att = sE / sN;
      const cm = (ci, k) => mean(U.filter((u) => u.ci === ci).map((u) => u.y[k]));
      const dd = (a, b, pre, post) => (mean(post.map((k) => cm(a, k))) - mean(pre.map((k) => cm(a, k)))) - (mean(post.map((k) => cm(b, k))) - mean(pre.map((k) => cm(b, k))));
      const rg = (a, b) => [...Array(b - a).keys()].map((k) => k + a - 1);
      const two = [["early vs never", dd(0, 2, rg(1, 4), rg(4, 13)), GR], ["late vs never", dd(1, 2, rg(1, 8), rg(8, 13)), GR], ["early vs late<br>(late not yet treated)", dd(0, 1, rg(1, 4), rg(4, 8)), GR], ["late vs early<br>(early already treated)", dd(1, 0, rg(4, 8), rg(8, 13)), RD]];
      // clean estimator: each cohort's post periods against the never-treated, relative to the period before treatment, weighted by cells
      let cs = 0, cw = 0; [0, 1].forEach((ci) => { const g = coh[ci].g; for (let k = g - 1; k < NT; k++) { cs += (cm(ci, k) - cm(ci, g - 2)) - (cm(2, k) - cm(2, g - 2)); cw++; } }); const clean = cs / cw;
      const tx = [...Array(NT).keys()].map((k) => k + 1);
      const tr = coh.map((c, ci) => ({ x: tx, y: tx.map((_, k) => cm(ci, k)), mode: "lines+markers", line: { color: c.col, width: 2.5 }, marker: { size: 6 }, name: c.nm, xaxis: "x", yaxis: "y" }));
      tr.push({ y: two.map((v) => v[0]), x: two.map((v) => v[1]), type: "bar", orientation: "h", marker: { color: two.map((v) => v[2]) }, text: two.map((v) => v[1].toFixed(2)), textposition: "outside", textfont: { color: t.fg }, cliponaxis: false, showlegend: false, xaxis: "x2", yaxis: "y2", hoverinfo: "skip" });
      const xs = two.map((v) => v[1]).concat([twfe, att, 0]), lo = Math.min(...xs) - 1.1, hi = Math.max(...xs) + 1;
      Plotly.react("sgPlot", tr, lay(t, { grid: { rows: 2, columns: 1, pattern: "independent", roworder: "top to bottom" }, height: 560, margin: { l: 150, r: 20, t: 10, b: 40 }, legend: { orientation: "h", y: 1.02, yanchor: "bottom", x: 0 },
        xaxis: { title: "period", gridcolor: t.grid, dtick: 1 }, yaxis: { title: "average outcome", gridcolor: t.grid, domain: [0.63, 0.95] },
        xaxis2: { title: "2×2 difference-in-differences estimate", gridcolor: t.grid, range: [lo, hi], zerolinecolor: t.fg }, yaxis2: { domain: [0, 0.38], automargin: true, autorange: "reversed" },
        shapes: [{ type: "line", xref: "x2", yref: "y2 domain", x0: att, x1: att, y0: 0, y1: 1, line: { color: t.fg, dash: "dash", width: 2 } }, { type: "line", xref: "x2", yref: "y2 domain", x0: twfe, x1: twfe, y0: 0, y1: 1, line: { color: RD, width: 2 } }],
        annotations: [{ xref: "x2", yref: "y2 domain", x: att, y: 1.02, text: "true ATT", showarrow: false, yanchor: "bottom", font: { color: t.fg, size: 11 } }, { xref: "x2", yref: "y2 domain", x: twfe, y: -0.02, text: "TWFE", showarrow: false, yanchor: "top", font: { color: RD, size: 11 } }] }), cfg);
      $("sgOut").innerHTML = `True average effect on the treated cells (ATT): <b>${att.toFixed(2)}</b>. Two-way fixed-effects regression: <b>${twfe.toFixed(2)}</b>. Clean comparisons (each cohort against the never-treated only): <b>${clean.toFixed(2)}</b>. ` +
        (dyn === "const" ? "With an effect that is the same in every period, all four 2×2 comparisons agree and TWFE is fine." : "With effects that grow over time, the red comparison uses the early cohort as a control while its own effect is still growing, so that growth is subtracted as if it were a time trend. TWFE averages it in and misses the truth; the clean estimator does not.");
    }
    pills("data-sgh", (v) => { dyn = v; draw(); }); draw(); redraws.push(draw);
  })();
})();
