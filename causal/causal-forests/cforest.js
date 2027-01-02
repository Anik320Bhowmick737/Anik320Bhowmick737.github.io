/* =========================================================
   CAUSAL FORESTS: causal trees, honesty, forest weights, calibration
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
  const sd = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, a.length - 1)); };
  // difference in means and its standard error, optionally weighted
  function dim(I, D, w) { let a = 0, b = 0, c = 0, d = 0, a2 = 0, c2 = 0; I.forEach((i, k) => { const q = w ? w[k] : 1, p = D[i]; if (p.t) { a += q * p.y; a2 += q * p.y * p.y; b += q; } else { c += q * p.y; c2 += q * p.y * p.y; d += q; } });
    if (b <= 0 || d <= 0) return null; const m1 = a / b, m0 = c / d, v1 = Math.max(0, a2 / b - m1 * m1), v0 = Math.max(0, c2 / d - m0 * m0); return { tau: m1 - m0, se: Math.sqrt(v1 / Math.max(1, b - 1) + v0 / Math.max(1, d - 1)) }; }
  // one causal tree: splits chosen on the indices S, leaf effects estimated on the indices E (E = S when not honest)
  function growTree(D, S, E, o, r) {
    const p = D[0].x.length;
    const leafOK = (I) => { let t = 0; I.forEach((i) => (t += D[i].t)); return t >= o.minLeaf && I.length - t >= o.minLeaf; };
    const node = (Si, Ei, d) => {
      const leaf = () => ({ leaf: true, S: Si, E: Ei, est: dim(Ei, D) });
      if (d >= o.depth || !leafOK(Si)) return leaf();
      let best = null; const feats = [...Array(p).keys()].sort(() => r() - 0.5).slice(0, o.mtry || p);
      for (const j of feats) { const v = Si.map((i) => D[i].x[j]).sort((a, b) => a - b);
        for (let q = 1; q < o.cuts; q++) { const c = v[Math.floor((q * v.length) / o.cuts)], L = Si.filter((i) => D[i].x[j] < c), R = Si.filter((i) => D[i].x[j] >= c);
          if (!leafOK(L) || !leafOK(R)) continue; if (o.honest && (!leafOK(Ei.filter((i) => D[i].x[j] < c)) || !leafOK(Ei.filter((i) => D[i].x[j] >= c)))) continue;
          const a = dim(L, D), b = dim(R, D); if (!a || !b) continue; const gain = (L.length * R.length) / Si.length * (a.tau - b.tau) ** 2; if (!best || gain > best.gain) best = { gain, j, c, L, R }; } }
      if (!best) return leaf();
      return { j: best.j, c: best.c, L: node(best.L, Ei.filter((i) => D[i].x[best.j] < best.c), d + 1), R: node(best.R, Ei.filter((i) => D[i].x[best.j] >= best.c), d + 1) };
    };
    return node(S, E, 0);
  }
  const leafOf = (tr, x) => { let nd = tr; while (!nd.leaf) nd = x[nd.j] < nd.c ? nd.L : nd.R; return nd; };
  const leaves = (tr) => (tr.leaf ? [tr] : [...leaves(tr.L), ...leaves(tr.R)]);

  /* ---------- 1. honesty: spurious heterogeneity under a null effect ---------- */
  (function () {
    const svg = $("hnSvg"); if (!svg) return;
    let acc = { ad: [], ho: [], adMax: [], hoMax: [], adCov: 0, hoCov: 0, nAd: 0, nHo: 0 }, last = null, timer = null, count = 0;
    function one(seed) { const r = rng(seed), D = [];
      for (let i = 0; i < 400; i++) { const x = [r(), r(), r()], t = r() < 0.5 ? 1 : 0; D.push({ x, t, y: 2 * x[0] + gauss(r) }); }
      const all = [...D.keys()], half = all.filter((i) => i % 2 === 0), other = all.filter((i) => i % 2 === 1), o = { depth: 2, minLeaf: 15, cuts: 12 };
      const ad = growTree(D, all, all, o, r), ho = growTree(D, half, other, Object.assign({ honest: true }, o), r);
      return { ad, ho }; }
    function drawTree(tr, x0, w, title, key) {
      const f = fg(); el(svg, "text", { x: x0 + w / 2, y: 18, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: f }, title);
      const box = (x, y, bw, lines, col) => { el(svg, "rect", { x: x - bw / 2, y, width: bw, height: 18 * lines.length + 8, rx: 5, fill: "none", stroke: col || f, "stroke-width": 1.4, opacity: 0.9 }); lines.forEach((l, k) => el(svg, "text", { x, y: y + 17 + 18 * k, "text-anchor": "middle", "font-size": 11.5, fill: col || f }, l)); };
      const put = (nd, x, y, span, depth) => {
        if (nd.leaf) { const e = nd.est; box(x, y, Math.min(span - 8, 128), [`n = ${nd.E.length}`, e ? `effect ${e.tau >= 0 ? "+" : ""}${e.tau.toFixed(2)}` : "—"], e && Math.abs(e.tau) > 1.96 * e.se ? RD : GR); return; }
        const lbl = `x${nd.j + 1} < ${nd.c.toFixed(2)}?`; box(x, y, 118, [lbl]);
        const cy = y + 70; [[nd.L, x - span / 4], [nd.R, x + span / 4]].forEach(([c, cx], k) => { el(svg, "path", { d: `M${x},${y + 26} L${cx},${cy}`, stroke: f, "stroke-width": 1.2, opacity: 0.6, fill: "none" }); el(svg, "text", { x: (x + cx) / 2 + (k ? 10 : -10), y: (y + 26 + cy) / 2, "text-anchor": k ? "start" : "end", "font-size": 10.5, fill: f, opacity: 0.7 }, k ? "no" : "yes"); put(c, cx, cy, span / 2, depth + 1); });
      };
      put(tr, x0 + w / 2, 30, w, 0);
    }
    function draw() {
      svg.innerHTML = ""; const t = T();
      if (last) { drawTree(last.ad, 0, 380, "adaptive: same data for splits and effects"); drawTree(last.ho, 390, 380, "honest: splits on one half, effects on the other"); el(svg, "line", { x1: 385, x2: 385, y1: 8, y2: 240, stroke: fg(), opacity: 0.2 }); }
      else el(svg, "text", { x: 385, y: 120, "text-anchor": "middle", "font-size": 13, fill: fg() }, "Press Grow trees. The true effect is 0 for everyone.");
      Plotly.react("hnPlot", [{ x: acc.ad.slice(), type: "histogram", xbins: { start: -2, end: 2, size: 0.08 }, marker: { color: RD }, opacity: 0.6, name: "adaptive leaf estimates" }, { x: acc.ho.slice(), type: "histogram", xbins: { start: -2, end: 2, size: 0.08 }, marker: { color: GR }, opacity: 0.6, name: "honest leaf estimates" }],
        lay(t, { barmode: "overlay", xaxis: { title: "estimated effect in a leaf (truth: 0 everywhere)", range: [-2, 2], gridcolor: t.grid, zerolinecolor: t.fg }, yaxis: { title: "leaves", gridcolor: t.grid } }), cfg);
      $("hnOut").innerHTML = count ? `${count} trees. Average of the most extreme leaf in each tree: adaptive <b>${mean(acc.adMax).toFixed(2)}</b>, honest <b>${mean(acc.hoMax).toFixed(2)}</b>. Leaves whose 95% interval excludes 0 (red boxes): adaptive <b>${(100 * acc.adCov / acc.nAd).toFixed(0)}%</b>, honest <b>${(100 * acc.hoCov / acc.nHo).toFixed(0)}%</b> (5% expected by chance). The adaptive tree chose its splits to make the leaf effects differ, so it finds differences that are not there.` : "";
    }
    $("hnRun").addEventListener("click", () => { if (timer) clearInterval(timer); acc = { ad: [], ho: [], adMax: [], hoMax: [], adCov: 0, hoCov: 0, nAd: 0, nHo: 0 }; count = 0;
      timer = setInterval(() => { for (let q = 0; q < 5 && count < 200; q++) { const o = one(900 + count); last = o; count++;
          for (const [k, tr] of [["ad", o.ad], ["ho", o.ho]]) { const ls = leaves(tr).map((l) => l.est).filter(Boolean); ls.forEach((e) => { acc[k].push(e.tau); if (Math.abs(e.tau) > 1.96 * e.se) acc[k === "ad" ? "adCov" : "hoCov"]++; }); acc[k === "ad" ? "nAd" : "nHo"] += ls.length; acc[k + "Max"].push(Math.max(...ls.map((e) => Math.abs(e.tau)))); } }
        draw(); if (count >= 200) { clearInterval(timer); timer = null; } }, 30); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 2. a causal forest on a 2-D effect surface ---------- */
  const sgm = (x) => 1 + 1 / (1 + Math.exp(-20 * (x - 1 / 3))), TAU = (x) => sgm(x[0]) * sgm(x[1]);
  let FOREST = null;
  function forest() {
    if (FOREST) return FOREST;
    const r = rng(4), D = []; for (let i = 0; i < 2000; i++) { const x = [r(), r(), r(), r()], t = r() < 0.5 ? 1 : 0; D.push({ x, t, y: 2 * x[2] + Math.sin(4 * x[3]) + t * TAU(x) + gauss(r) }); }
    const trees = [], o = { depth: 7, minLeaf: 6, cuts: 10, mtry: 2, honest: true };
    for (let b = 0; b < 200; b++) { const idx = [...D.keys()].filter(() => r() < 0.5), S = idx.filter(() => r() < 0.5), Sset = new Set(S), E = idx.filter((i) => !Sset.has(i)); trees.push(growTree(D, S, E, o, r)); }
    const weights = (x, B) => { const w = new Map(); for (let b = 0; b < B; b++) { const l = leafOf(trees[b], x); if (!l.E.length) continue; l.E.forEach((i) => w.set(i, (w.get(i) || 0) + 1 / l.E.length / B)); } return w; };
    const predict = (x, B) => { const w = weights(x, B), I = [...w.keys()], e = dim(I, D, I.map((i) => w.get(i))); return e ? e.tau : NaN; };
    FOREST = { D, trees, weights, predict }; return FOREST;
  }
  (function () {
    if (!$("cfPlot")) return;
    const s = $("cfB"), sv = $("cfBv"); let sel = [0.8, 0.2], built = false;
    const G = 30, gx = [...Array(G).keys()].map((k) => (k + 0.5) / G);
    function draw() {
      const t = T(), B = +s.value; sv.textContent = B;
      const truth = gx.map((b) => gx.map((a) => TAU([a, b, 0.5, 0.5])));
      const tr = [{ z: truth, x: gx, y: gx, type: "heatmap", colorscale: "Viridis", zmin: 1, zmax: 4, showscale: false, xaxis: "x", yaxis: "y", hovertemplate: "true τ = %{z:.2f}<extra></extra>" }];
      let txt = "Press <b>Grow the forest</b> (200 honest causal trees on 2,000 people from a randomized experiment).";
      if (built) { const F = forest(), est = gx.map((b) => gx.map((a) => F.predict([a, b, 0.5, 0.5], B)));
        tr.push({ z: est, x: gx, y: gx, type: "heatmap", colorscale: "Viridis", zmin: 1, zmax: 4, colorbar: { title: { text: "τ" }, len: 0.9 }, xaxis: "x2", yaxis: "y2", hovertemplate: "forest τ̂ = %{z:.2f}<extra></extra>" });
        const w = F.weights([sel[0], sel[1], 0.5, 0.5], B), I = [...w.keys()], mx = Math.max(...I.map((i) => w.get(i)));
        tr.push({ x: I.map((i) => F.D[i].x[0]), y: I.map((i) => F.D[i].x[1]), mode: "markers", marker: { size: I.map((i) => 3 + 14 * Math.sqrt(w.get(i) / mx)), color: "rgba(255,255,255,0.0)", line: { color: "#ffffff", width: 1.3 } }, xaxis: "x2", yaxis: "y2", hoverinfo: "skip", showlegend: false },
          { x: [sel[0]], y: [sel[1]], mode: "markers", marker: { size: 14, symbol: "x", color: RD, line: { color: "#fff", width: 1 } }, xaxis: "x2", yaxis: "y2", hoverinfo: "skip", showlegend: false });
        const err = Math.sqrt(mean(gx.flatMap((b, i) => gx.map((a, j) => (est[i][j] - truth[i][j]) ** 2)))), here = F.predict([sel[0], sel[1], 0.5, 0.5], B), top = I.sort((p, q) => w.get(q) - w.get(p)), eff = 1 / I.reduce((q, i) => q + w.get(i) ** 2, 0);
        txt = `${B} trees. Root mean squared error over the grid: <b>${err.toFixed(2)}</b>. At the red cross (x₁ = ${sel[0].toFixed(2)}, x₂ = ${sel[1].toFixed(2)}): forest <b>${here.toFixed(2)}</b>, truth ${TAU([sel[0], sel[1]]).toFixed(2)}. The circles are the people the forest averages over for that point, sized by weight: ${I.length} people with nonzero weight, worth about ${eff.toFixed(0)} equally weighted ones. Click anywhere on the right map to move the cross.`; }
      Plotly.react("cfPlot", tr, lay(t, { grid: { rows: 1, columns: 2, pattern: "independent" }, margin: { l: 46, r: 10, t: 30, b: 46 },
        annotations: [{ text: "true effect τ(x)", xref: "x domain", yref: "y domain", x: 0.5, y: 1.07, showarrow: false, font: { color: t.fg } }, { text: built ? "forest estimate τ̂(x)" : "forest estimate (not grown yet)", xref: "x2 domain", yref: "y2 domain", x: 0.5, y: 1.07, showarrow: false, font: { color: t.fg } }],
        xaxis: { title: "x₁", range: [0, 1] }, yaxis: { title: "x₂", range: [0, 1] }, xaxis2: { title: "x₁", range: [0, 1] }, yaxis2: { range: [0, 1] } }), cfg);
      $("cfOut").innerHTML = txt;
    }
    $("cfRun").addEventListener("click", () => { $("cfRun").disabled = true; $("cfOut").innerHTML = "Growing 200 trees…"; setTimeout(() => { forest(); built = true; draw(); if (window.__gtDraw) window.__gtDraw(); $("cfRun").style.display = "none"; }, 30); });
    s.addEventListener("change", draw); s.addEventListener("input", () => (sv.textContent = s.value));
    $("cfPlot").addEventListener("plotly_click", () => {});
    const hook = () => { const gd = $("cfPlot"); if (gd.on) gd.on("plotly_click", (ev) => { const p = ev.points && ev.points[0]; if (!p || !built || !(p.xaxis && p.xaxis._id === "x2")) return; sel = [p.x, p.y]; draw(); }); };
    draw(); hook(); redraws.push(draw);
  })();

  /* ---------- 3. is the heterogeneity real? sorted groups on new data ---------- */
  (function () {
    if (!$("gtPlot")) return;
    function draw() {
      const t = T();
      if (!FOREST) { Plotly.react("gtPlot", [], lay(t, { xaxis: { visible: false }, yaxis: { visible: false } }), cfg); $("gtOut").innerHTML = "Grow the forest in the figure above first."; return; }
      const r = rng(55), D = []; for (let i = 0; i < 2000; i++) { const x = [r(), r(), r(), r()], tt = r() < 0.5 ? 1 : 0; D.push({ x, t: tt, y: 2 * x[2] + Math.sin(4 * x[3]) + tt * TAU(x) + gauss(r), tau: TAU(x) }); }
      const p = D.map((d) => FOREST.predict(d.x, 200)), o = [...D.keys()].sort((a, b) => p[a] - p[b]), Q = 4, res = [];
      for (let q = 0; q < Q; q++) { const I = o.slice((q * D.length) / Q, ((q + 1) * D.length) / Q), e = dim(I, D); res.push({ e, pred: mean(I.map((i) => p[i])), truth: mean(I.map((i) => D[i].tau)) }); }
      const lab = ["lowest 25%", "second 25%", "third 25%", "highest 25%"];
      Plotly.react("gtPlot", [{ x: lab, y: res.map((q) => q.e.tau), type: "bar", marker: { color: GR }, error_y: { type: "data", array: res.map((q) => 1.96 * q.e.se), color: t.fg }, name: "measured effect in new data (± 95%)" },
        { x: lab, y: res.map((q) => q.pred), mode: "markers", marker: { size: 12, color: OR, symbol: "diamond" }, name: "forest's average prediction" }, { x: lab, y: res.map((q) => q.truth), mode: "markers", marker: { size: 11, color: t.fg, symbol: "line-ew-open", line: { width: 3 } }, name: "true average effect" }],
        lay(t, { xaxis: { title: "new people, grouped by the forest's predicted effect", gridcolor: t.grid }, yaxis: { title: "average effect", gridcolor: t.grid, rangemode: "tozero" } }), cfg);
      $("gtOut").innerHTML = `Measured effects by group in 2,000 new randomized people: ${res.map((q, k) => `${lab[k]} <b>${q.e.tau.toFixed(2)}</b> ± ${(1.96 * q.e.se).toFixed(2)}`).join(", ")}. The groups the forest ranks higher really do respond more, and the difference between the top and bottom groups is far outside the noise: the heterogeneity is real, not an artifact of the fit.`;
    }
    window.__gtDraw = draw; draw(); redraws.push(draw);
  })();
})();
