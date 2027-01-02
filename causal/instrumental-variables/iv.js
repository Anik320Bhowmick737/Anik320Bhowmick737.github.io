/* =========================================================
   INSTRUMENTAL VARIABLES: conditions, Wald, 2SLS, LATE and weak instruments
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
  const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); };
  const cov = (a, b) => { const ma = mean(a), mb = mean(b); return a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0) / a.length; };
  const OR = "#f59e0b", BL = "#38bdf8", GR = "#22c55e", RD = "#ef4444", VI = "#a78bfa";
  function arrow(svg, id, col) { let d = svg.querySelector("defs") || el(svg, "defs", {}); const m = el(d, "marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }); el(m, "path", { d: "M0,0 L10,5 L0,10 z", fill: col }); }

  /* ---------- 1. the three conditions, and what breaks when one fails ---------- */
  (function () {
    const svg = $("dgSvg"); if (!svg) return;
    let mode = "valid";
    function sim(n, seed, o) { const r = rng(seed), Z = [], T = [], Y = [];
      for (let i = 0; i < n; i++) { const u = gauss(r), z = r() < (o.zc ? sig(1.5 * u) : 0.5) ? 1 : 0, t = o.a * z + u + 0.7 * gauss(r), y = 1 * t + 1.5 * u + o.d * z + gauss(r); Z.push(z); T.push(t); Y.push(y); }
      return { Z, T, Y }; }
    const opts = { valid: { a: 1, d: 0, zc: 0 }, direct: { a: 1, d: 0.5, zc: 0 }, confounded: { a: 1, d: 0, zc: 1 }, weak: { a: 0.08, d: 0, zc: 0 } };
    const res = {};
    for (const k in opts) { const iv = [], ol = []; for (let s = 0; s < 20; s++) { const D = sim(2000, 100 + s, opts[k]); iv.push(cov(D.Z, D.Y) / cov(D.Z, D.T)); ol.push(cov(D.T, D.Y) / cov(D.T, D.T)); } res[k] = { iv: mean(iv), ivs: sd(iv), ol: mean(ol), ols: sd(ol) }; }
    function draw() {
      const f = fg(); svg.innerHTML = ""; arrow(svg, "dgA", f); arrow(svg, "dgR", RD);
      const P = { Z: [90, 150], T: [330, 150], Y: [600, 150], U: [465, 45] };
      const node = (k, lbl, dash) => { el(svg, "circle", { cx: P[k][0], cy: P[k][1], r: 26, fill: "none", stroke: k === "U" ? VI : f, "stroke-width": 2, "stroke-dasharray": dash ? "5 4" : "none" }); el(svg, "text", { x: P[k][0], y: P[k][1] + 6, "text-anchor": "middle", "font-size": 18, fill: k === "U" ? VI : f, "font-weight": 700 }, k); el(svg, "text", { x: P[k][0], y: P[k][1] + (k === "U" ? -36 : 48), "text-anchor": "middle", "font-size": 12, fill: f, opacity: 0.75 }, lbl); };
      const edge = (a, b, col, w, dash, bend) => { const [x1, y1] = P[a], [x2, y2] = P[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, sx = x1 + ux * 30, sy = y1 + uy * 30, ex = x2 - ux * 30, ey = y2 - uy * 30;
        const d = bend ? `M${sx},${sy + 8} Q${(sx + ex) / 2},${sy + bend} ${ex},${ey + 8}` : `M${sx},${sy} L${ex},${ey}`;
        el(svg, "path", { d, fill: "none", stroke: col, "stroke-width": w, "stroke-dasharray": dash ? "6 5" : "none", "marker-end": `url(#${col === RD ? "dgR" : "dgA"})` }); };
      edge("Z", "T", mode === "weak" ? RD : f, mode === "weak" ? 1 : 2.2, mode === "weak");
      edge("T", "Y", f, 2.2); edge("U", "T", VI, 2, true); edge("U", "Y", VI, 2, true);
      if (mode === "direct") { edge("Z", "Y", RD, 2.2, false, 112); el(svg, "text", { x: 345, y: 250, "text-anchor": "middle", "font-size": 12, fill: RD }, "exclusion fails: Z affects Y directly"); }
      if (mode === "confounded") { el(svg, "path", { d: `M${P.U[0] - 28},${P.U[1] + 4} Q 200,40 ${P.Z[0] + 22},${P.Z[1] - 16}`, fill: "none", stroke: RD, "stroke-width": 2.2, "marker-end": "url(#dgR)" }); el(svg, "text", { x: 200, y: 30, "text-anchor": "middle", "font-size": 12, fill: RD }, "independence fails: U affects Z"); }
      if (mode === "weak") el(svg, "text", { x: 210, y: 128, "text-anchor": "middle", "font-size": 12, fill: RD }, "relevance weak");
      node("Z", "instrument"); node("T", "treatment"); node("Y", "outcome"); node("U", "unmeasured", true);
      const r = res[mode];
      $("dgOut").innerHTML = `Across 20 simulated studies of 2,000 people (true effect of T on Y: <b>1</b>): ordinary regression of Y on T gives <b>${r.ol.toFixed(2)}</b> ± ${r.ols.toFixed(2)}; the instrumental-variable estimate gives <b>${r.iv.toFixed(2)}</b> ± ${r.ivs.toFixed(2)}. ` +
        ({ valid: "All three conditions hold: the IV estimate is centred on the truth, with more spread than regression, which is the price of using only the variation in T that Z causes.", direct: "Part of Z's effect on Y bypasses T, and the IV formula credits all of it to T.", confounded: "Z is now as confounded as T was, so comparing Z groups no longer isolates anything.", weak: "Z barely moves T, so the denominator is tiny and the estimate swings wildly from study to study." })[mode];
    }
    pills("data-ivv", (v) => { mode = v; draw(); }); draw(); redraws.push(draw);
  })();

  /* ---------- 2. the Wald estimator: an encouragement experiment ---------- */
  (function () {
    if (!$("wdPlot")) return;
    const s = $("wdU"), sv = $("wdUv");
    function draw() {
      const k = +s.value, t = T(), r = rng(7), D = []; sv.textContent = k.toFixed(1);
      for (let i = 0; i < 1000; i++) { const u = gauss(r), z = i % 2, tr = -0.8 + 1.6 * z + k * u + 0.6 * gauss(r) > 0 ? 1 : 0, y = 40 + 20 * tr + 8 * k * u + 6 * gauss(r); D.push({ z, t: tr, y }); }
      const g = (z) => D.filter((d) => d.z === z), p1 = mean(g(1).map((d) => d.t)), p0 = mean(g(0).map((d) => d.t)), y1 = mean(g(1).map((d) => d.y)), y0 = mean(g(0).map((d) => d.y));
      const u1 = D.filter((d) => d.t), u0 = D.filter((d) => !d.t), naive = mean(u1.map((d) => d.y)) - mean(u0.map((d) => d.y)), w = (y1 - y0) / (p1 - p0);
      const jx = (d, i) => d.t + 0.18 * (((i * 7919) % 100) / 100 - 0.5);
      Plotly.react("wdPlot", [
        { x: u0.map(jx), y: u0.map((d) => d.y), mode: "markers", marker: { size: 4, color: BL, opacity: 0.25 }, name: "non-users", hoverinfo: "skip" },
        { x: u1.map(jx), y: u1.map((d) => d.y), mode: "markers", marker: { size: 4, color: OR, opacity: 0.25 }, name: "users", hoverinfo: "skip" },
        { x: [p0, p1], y: [y0, y1], mode: "lines+markers+text", line: { color: GR, width: 3 }, marker: { size: 14, color: GR, line: { color: t.fg, width: 1.5 } }, text: ["no nudge (Z = 0)", "nudged (Z = 1)"], textposition: ["bottom center", "top center"], textfont: { color: t.fg }, name: "group averages (slope = Wald)" }],
        lay(t, { xaxis: { title: "share using the feature (T)", range: [-0.2, 1.2], gridcolor: t.grid, zeroline: false }, yaxis: { title: "weekly minutes in app (Y)", gridcolor: t.grid } }), cfg);
      $("wdOut").innerHTML = `Nudged group: ${(100 * p1).toFixed(0)}% use the feature, average ${y1.toFixed(1)} minutes. Control group: ${(100 * p0).toFixed(0)}% use it, average ${y0.toFixed(1)}. Wald estimate: (${y1.toFixed(1)} − ${y0.toFixed(1)}) / (${p1.toFixed(2)} − ${p0.toFixed(2)}) = <b>${w.toFixed(1)}</b> minutes. Naive users-minus-non-users difference: <b>${naive.toFixed(1)}</b>. True effect: 20.`;
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 3. two-stage least squares, step by step ---------- */
  (function () {
    if (!$("tsPlot")) return;
    const s = $("tsU"), sv = $("tsUv"); let stage = 0;
    function draw() {
      const c = +s.value, t = T(), r = rng(11), Z = [], X = [], Y = []; sv.textContent = c.toFixed(1);
      for (let i = 0; i < 1000; i++) { const u = gauss(r), z = gauss(r), x = 0.8 * z + c * u + 0.6 * gauss(r), y = x + 1.5 * c * u + 0.8 * gauss(r); Z.push(z); X.push(x); Y.push(y); }
      const bo = cov(X, Y) / cov(X, X), ao = mean(Y) - bo * mean(X), g = cov(Z, X) / cov(Z, Z), g0 = mean(X) - g * mean(Z), Xh = Z.map((z) => g0 + g * z), b2 = cov(Xh, Y) / cov(Xh, Xh), a2 = mean(Y) - b2 * mean(Xh), biv = cov(Z, Y) / cov(Z, X);
      const line = (a, b, lo, hi, col, nm, dash) => ({ x: [lo, hi], y: [a + b * lo, a + b * hi], mode: "lines", line: { color: col, width: 3, dash: dash || "solid" }, name: nm });
      const mx = Math.max(...X.map(Math.abs)), mz = Math.max(...Z.map(Math.abs));
      let tr, xa, txt;
      if (stage === 0) { tr = [{ x: X, y: Y, mode: "markers", marker: { size: 5, color: BL, opacity: 0.5 }, name: "people" }, line(ao, bo, -mx, mx, OR, `regression slope ${bo.toFixed(2)}`), line(mean(Y) - mean(X), 1, -mx, mx, t.fg, "true effect 1", "dash")]; xa = "treatment T";
        txt = `Regressing Y on T gives slope <b>${bo.toFixed(2)}</b>: the true effect 1 plus the path through U. Press <b>Next stage</b>.`; }
      else if (stage === 1) { tr = [{ x: Z, y: X, mode: "markers", marker: { size: 5, color: VI, opacity: 0.5 }, name: "people" }, line(g0, g, -mz, mz, GR, `first stage: T̂ = ${g0.toFixed(2)} + ${g.toFixed(2)} Z`)]; xa = "instrument Z";
        txt = `<b>Stage 1.</b> Regress T on Z: slope <b>${g.toFixed(2)}</b>. The fitted values T̂ keep only the part of T that moves with Z, which by the independence condition carries none of U.`; }
      else { const mh = Math.max(...Xh.map(Math.abs)); tr = [{ x: Xh, y: Y, mode: "markers", marker: { size: 5, color: GR, opacity: 0.5 }, name: "people" }, line(a2, b2, -mh, mh, GR, `second-stage slope ${b2.toFixed(2)}`)]; xa = "fitted treatment T̂ (from stage 1)";
        txt = `<b>Stage 2.</b> Regress Y on T̂: slope <b>${b2.toFixed(2)}</b>, equal to Cov(Z, Y) / Cov(Z, T) = ${biv.toFixed(2)}. True effect 1; plain regression gave ${bo.toFixed(2)}.`; }
      const yl = stage === 1 ? "treatment T" : "outcome Y";
      Plotly.react("tsPlot", tr, lay(t, { xaxis: { title: xa, gridcolor: t.grid, zeroline: false }, yaxis: { title: yl, gridcolor: t.grid, zeroline: false } }), cfg);
      $("tsOut").innerHTML = txt; $("tsNext").textContent = stage < 2 ? "▶ Next stage" : "↺ Start again";
    }
    $("tsNext").addEventListener("click", () => { stage = (stage + 1) % 3; draw(); });
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 4. compliance types and the LATE ---------- */
  (function () {
    const svg = $("ltSvg"); if (!svg) return;
    const TY = { c: { n: "complier", col: GR, eff: 10 }, a: { n: "always-taker", col: OR, eff: 2 }, nv: { n: "never-taker", col: BL, eff: 0 }, d: { n: "defier", col: RD, eff: -5 } };
    const MIX = { mono: { c: 0.4, a: 0.3, nv: 0.3, d: 0 }, defiers: { c: 0.35, a: 0.25, nv: 0.25, d: 0.15 } };
    let mix = "mono", P = [], shown = 0, timer = null, seed = 5;
    function build() { const r = rng(seed), m = MIX[mix], N = 200, types = []; for (const k in m) for (let i = 0; i < Math.round(m[k] * N); i++) types.push(k);
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
      P = types.map((k) => { const z = r() < 0.5 ? 1 : 0, t = k === "a" ? 1 : k === "nv" ? 0 : k === "c" ? z : 1 - z, y0 = 50 + 3 * gauss(r); return { k, z, t, y: y0 + t * TY[k].eff }; }); }
    function draw() {
      const f = fg(); svg.innerHTML = "";
      el(svg, "text", { x: 190, y: 20, "text-anchor": "middle", "font-size": 13, fill: f, "font-weight": 700 }, shown ? "not encouraged (Z = 0)" : "the population (type is invisible in real data)");
      if (shown) el(svg, "text", { x: 570, y: 20, "text-anchor": "middle", "font-size": 13, fill: f, "font-weight": 700 }, "encouraged (Z = 1)");
      const cnt = [0, 0];
      P.forEach((p, i) => { let x, y;
        if (i < shown) { const j = cnt[p.z]++; x = (p.z ? 400 : 20) + (j % 17) * 20 + 10; y = 40 + Math.floor(j / 17) * 20 + 10; }
        else if (!shown) { x = 20 + (i % 36) * 20 + 10; y = 40 + Math.floor(i / 36) * 20 + 10; } else return;
        el(svg, "circle", { cx: x, cy: y, r: 7, fill: i < shown && !p.t ? "none" : TY[p.k].col, stroke: TY[p.k].col, "stroke-width": 2 }); });
      let lx = 20; for (const k in TY) { if (!MIX[mix][k]) continue; el(svg, "circle", { cx: lx + 7, cy: 190, r: 6, fill: TY[k].col }); el(svg, "text", { x: lx + 18, y: 194, "font-size": 12, fill: f }, `${TY[k].n} (effect ${TY[k].eff})`); lx += 190; }
      el(svg, "text", { x: 740, y: 194, "text-anchor": "end", "font-size": 12, fill: f, opacity: 0.75 }, "filled: treated · hollow: untreated");
      const m = MIX[mix], ate = Object.keys(m).reduce((s, k) => s + m[k] * TY[k].eff, 0), wald = (m.c * TY.c.eff - m.d * TY.d.eff) / (m.c - m.d);
      if (shown >= P.length) { const g = (z) => P.filter((p) => p.z === z), p1 = mean(g(1).map((p) => p.t)), p0 = mean(g(0).map((p) => p.t)), y1 = mean(g(1).map((p) => p.y)), y0 = mean(g(0).map((p) => p.y));
        $("ltOut").innerHTML = `This draw: treated share ${(100 * p1).toFixed(0)}% vs ${(100 * p0).toFixed(0)}%, mean outcome ${y1.toFixed(1)} vs ${y0.toFixed(1)}, Wald estimate <b>${((y1 - y0) / (p1 - p0)).toFixed(1)}</b>. In the long run the Wald estimate is <b>${wald.toFixed(2)}</b>; the complier effect is 10 and the average effect over everyone (ATE) is ${ate.toFixed(2)}.` + (mix === "defiers" ? " With defiers, their negative effect enters with a minus sign and the estimate matches no group's effect." : " Always-takers and never-takers do the same thing in both groups, so they cancel: only compliers move the numerator and denominator."); }
      else $("ltOut").innerHTML = `Press <b>Assign</b> to flip a coin for each person and see who takes the treatment.`;
    }
    function run() { if (timer) clearInterval(timer); seed++; build(); shown = 0; timer = setInterval(() => { shown = Math.min(P.length, shown + 5); draw(); if (shown >= P.length) { clearInterval(timer); timer = null; } }, 35); }
    pills("data-ltm", (v) => { mix = v; if (timer) clearInterval(timer); timer = null; build(); shown = 0; draw(); });
    $("ltRun").addEventListener("click", run); build(); draw(); redraws.push(draw);
  })();

  /* ---------- 5. weak instruments ---------- */
  (function () {
    if (!$("wkPlot")) return;
    const s = $("wkA"), sv = $("wkAv");
    function draw() {
      const a = +s.value, t = T(), est = [], F = [], ols = []; sv.textContent = a.toFixed(2);
      for (let rep = 0; rep < 300; rep++) { const r = rng(1000 + rep), Z = [], X = [], Y = [];
        for (let i = 0; i < 500; i++) { const u = gauss(r), z = gauss(r), x = a * z + u + gauss(r), y = x + u + gauss(r); Z.push(z); X.push(x); Y.push(y); }
        const g = cov(Z, X) / cov(Z, Z), res = X.map((x, i) => x - mean(X) - g * (Z[i] - mean(Z))), s2 = res.reduce((q, v) => q + v * v, 0) / (500 - 2), se = Math.sqrt(s2 / (cov(Z, Z) * 500));
        F.push((g / se) ** 2); est.push(cov(Z, Y) / cov(Z, X)); ols.push(cov(X, Y) / cov(X, X)); }
      const srt = [...est].sort((p, q) => p - q), med = srt[150], far = est.filter((v) => Math.abs(v - 1) > 0.5).length / 3, mF = mean(F), mo = mean(ols);
      Plotly.react("wkPlot", [{ x: est.map((v) => Math.max(-2, Math.min(4, v))), type: "histogram", xbins: { start: -2, end: 4.001, size: 0.1 }, marker: { color: GR }, opacity: 0.8, name: "IV estimates (clipped to [−2, 4])" },
        { x: [1, 1], y: [0, 1], yaxis: "y2", mode: "lines", line: { color: t.fg, dash: "dash", width: 2 }, name: "truth 1" }, { x: [mo, mo], y: [0, 1], yaxis: "y2", mode: "lines", line: { color: OR, width: 2 }, name: `regression ${mo.toFixed(2)}` }],
        lay(t, { xaxis: { title: "estimated effect of T on Y", range: [-2, 4], gridcolor: t.grid }, yaxis: { title: "studies (of 300)", gridcolor: t.grid }, yaxis2: { overlaying: "y", range: [0, 1], visible: false } }), cfg);
      $("wkOut").innerHTML = `Average first-stage F statistic: <b>${mF.toFixed(1)}</b>. Median IV estimate <b>${med.toFixed(2)}</b> (truth 1, regression ${mo.toFixed(2)}); ${far.toFixed(0)}% of studies miss the truth by more than 0.5.` + (mF < 10 ? " The instrument is weak: the estimates are pulled towards the regression answer and spread far into both tails." : "");
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();
})();
