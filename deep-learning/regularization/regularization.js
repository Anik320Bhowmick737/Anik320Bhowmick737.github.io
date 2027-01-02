/* =========================================================
   REGULARIZATION: figures and a live overfitting lab
   Needs Plotly, js/theme.js (PT), js/article.js (onRetheme),
   and ../cnn-lab/shapes-gen.js for the augmentation figure.
   Nothing animates until the reader presses a button.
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

  /* ---------- data: two noisy moons, a small training set, 15% of labels flipped ---------- */
  function moons(n, seed, flip) { const r = rng(seed), X = [], Y = []; for (let i = 0; i < n; i++) { const c = i % 2, a = Math.PI * r(); let x = c ? 1 - Math.cos(a) : Math.cos(a), y = c ? 0.5 - Math.sin(a) : Math.sin(a); x += 0.2 * gauss(r); y += 0.2 * gauss(r); X.push([(x - 0.5) / 1.2, (y - 0.25) / 1.2]); Y.push(flip && r() < flip ? 1 - c : c); } return [X, Y]; }
  const [Xtr, Ytr] = moons(80, 11, 0.15), [Xte, Yte] = moons(1000, 12, 0.15);

  /* ---------- a small MLP with dropout, weight decay and input noise ---------- */
  const H = 64;
  function init(seed) { const r = rng(seed), m = (o, i) => Float64Array.from({ length: o * i }, () => gauss(r) * Math.sqrt(2 / i)); return { W1: m(H, 2), b1: new Float64Array(H), W2: m(H, H), b2: new Float64Array(H), W3: m(2, H), b3: new Float64Array(2) }; }
  function fwd(P, x, drop, r) {
    const a1 = new Float64Array(H), a2 = new Float64Array(H), m1 = new Float64Array(H).fill(1), m2 = new Float64Array(H).fill(1);
    for (let i = 0; i < H; i++) { const z = P.b1[i] + P.W1[2 * i] * x[0] + P.W1[2 * i + 1] * x[1]; a1[i] = z > 0 ? z : 0; if (drop) { m1[i] = r() < drop ? 0 : 1 / (1 - drop); a1[i] *= m1[i]; } }
    for (let i = 0; i < H; i++) { let z = P.b2[i]; for (let j = 0; j < H; j++) z += P.W2[i * H + j] * a1[j]; a2[i] = z > 0 ? z : 0; if (drop) { m2[i] = r() < drop ? 0 : 1 / (1 - drop); a2[i] *= m2[i]; } }
    const z3 = [P.b3[0], P.b3[1]]; for (let k = 0; k < 2; k++) for (let j = 0; j < H; j++) z3[k] += P.W3[k * H + j] * a2[j];
    const m = Math.max(z3[0], z3[1]), e0 = Math.exp(z3[0] - m), e1 = Math.exp(z3[1] - m);
    return { a1, a2, m1, m2, p: [e0 / (e0 + e1), e1 / (e0 + e1)] };
  }
  function lossAcc(P, X, Y) { let l = 0, ok = 0; X.forEach((x, i) => { const p = fwd(P, x).p; l -= Math.log(p[Y[i]] + 1e-12); ok += p[Y[i]] > 0.5 ? 1 : 0; }); return [l / X.length, ok / X.length]; }
  function trainStep(P, V, idx, o, r) {
    const G = {}; for (const k in P) G[k] = new Float64Array(P[k].length);
    for (const n of idx) {
      const x = o.noise ? [Xtr[n][0] + o.noise * gauss(r), Xtr[n][1] + o.noise * gauss(r)] : Xtr[n], y = Ytr[n], c = fwd(P, x, o.drop, r);
      const d3 = [c.p[0] - (y === 0 ? 1 : 0), c.p[1] - (y === 1 ? 1 : 0)], d2 = new Float64Array(H), d1 = new Float64Array(H);
      for (let k = 0; k < 2; k++) { G.b3[k] += d3[k]; for (let j = 0; j < H; j++) { G.W3[k * H + j] += d3[k] * c.a2[j]; d2[j] += d3[k] * P.W3[k * H + j]; } }
      for (let j = 0; j < H; j++) d2[j] = c.a2[j] > 0 ? d2[j] * c.m2[j] : 0;
      for (let i = 0; i < H; i++) { if (!d2[i]) continue; G.b2[i] += d2[i]; for (let j = 0; j < H; j++) { G.W2[i * H + j] += d2[i] * c.a1[j]; d1[j] += d2[i] * P.W2[i * H + j]; } }
      for (let j = 0; j < H; j++) d1[j] = c.a1[j] > 0 ? d1[j] * c.m1[j] : 0;
      for (let i = 0; i < H; i++) { G.b1[i] += d1[i]; G.W1[2 * i] += d1[i] * x[0]; G.W1[2 * i + 1] += d1[i] * x[1]; }
    }
    for (const k in P) { const isW = k[0] === "W"; for (let i = 0; i < P[k].length; i++) { const g = G[k][i] / idx.length + (isW ? o.wd * P[k][i] : 0); V[k][i] = 0.9 * V[k][i] + g; P[k][i] -= o.lr * V[k][i]; } }
  }
  function boundary(cv, P) {
    const S = 110, ctx = cv.getContext("2d"); cv.width = S; cv.height = S; const id = ctx.createImageData(S, S);
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const x = [(j / S) * 2.6 - 1.3, 1.3 - (i / S) * 2.6], p = fwd(P, x).p[1], q = 4 * (i * S + j); id.data[q] = 56 + (245 - 56) * p; id.data[q + 1] = 120 + (158 - 120) * p; id.data[q + 2] = 200 - (200 - 11) * p; for (let c = 0; c < 3; c++) id.data[q + c] *= 0.45 + 0.1 * Math.abs(p - 0.5) * 2; id.data[q + 3] = 255; }
    ctx.putImageData(id, 0, 0);
    Xtr.forEach((x, n) => { const px = ((x[0] + 1.3) / 2.6) * S, py = ((1.3 - x[1]) / 2.6) * S; ctx.fillStyle = Ytr[n] ? "#f59e0b" : "#38bdf8"; ctx.strokeStyle = "#000"; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(px, py, 2.2, 0, 7); ctx.fill(); ctx.stroke(); });
  }

  /* ---------- 1. the lab ---------- */
  (function () {
    if (!$("rgRun")) return;
    const o = { wd: 0, drop: 0, noise: 0 }; let runs = [], timer = null;
    const STEPS = 2500, BS = 16;
    boundary($("rgMap"), init(3));
    function plot(cur) {
      const t = T(), all = cur ? [...runs, cur] : runs, pal = ["#94a3b8", "#38bdf8", "#4ade80", "#f472b6", "#a78bfa", "#f59e0b"], tr = [];
      all.forEach((r, k) => { const col = pal[k % 6], bold = cur && k === all.length - 1;
        tr.push({ x: r.it.slice(), y: r.te.slice(), mode: "lines", name: r.name + " (test)", line: { color: col, width: bold ? 2.8 : 1.6 } });
        tr.push({ x: r.it.slice(), y: r.tr.slice(), mode: "lines", name: r.name + " (train)", line: { color: col, width: 1.2, dash: "dot" }, showlegend: false });
        if (r.best) tr.push({ x: [r.best[0]], y: [r.best[1]], mode: "markers", marker: { color: col, size: 10, symbol: "diamond" }, showlegend: false, hovertemplate: "lowest test loss at step %{x}<extra></extra>" }); });
      Plotly.react("rgPlot", tr, lay(t, { margin: { l: 58, r: 12, t: 10, b: 110 }, xaxis: { title: "step", range: [0, STEPS], gridcolor: t.grid }, yaxis: { title: "cross-entropy loss (log scale)", type: "log", autorange: true, gridcolor: t.grid }, legend: { orientation: "h", y: -0.3 } }), cfg);
    }
    function run() {
      if (timer) clearInterval(timer);
      const P = init(3), V = {}; for (const k in P) V[k] = new Float64Array(P[k].length);
      const r = rng(77), parts = []; if (o.wd) parts.push(`weight decay ${o.wd}`); if (o.drop) parts.push(`dropout ${o.drop}`); if (o.noise) parts.push(`input noise ${o.noise}`);
      const cur = { name: parts.length ? parts.join(", ") : "no regularization", it: [], tr: [], te: [], best: null }; let t = 0;
      timer = setInterval(() => {
        for (let rep = 0; rep < 25 && t < STEPS; rep++, t++) {
          trainStep(P, V, Array.from({ length: BS }, () => Math.floor(r() * Xtr.length)), { lr: 0.05, ...o }, r);
          if (t % 25 === 0) { const [a] = lossAcc(P, Xtr, Ytr), [b] = lossAcc(P, Xte, Yte); cur.it.push(t); cur.tr.push(a); cur.te.push(b); if (!cur.best || b < cur.best[1]) cur.best = [t, b]; }
        }
        plot(cur); boundary($("rgMap"), P);
        const [ltr, atr] = lossAcc(P, Xtr, Ytr), [lte, ate] = lossAcc(P, Xte, Yte);
        $("rgOut").innerHTML = `Step ${t}: training loss ${ltr.toFixed(3)}, accuracy ${(100 * atr).toFixed(0)}% · test loss ${lte.toFixed(3)}, accuracy <b>${(100 * ate).toFixed(1)}%</b>. Lowest test loss ${cur.best[1].toFixed(3)} at step ${cur.best[0]}.` + (t >= STEPS ? " (15% of all labels are flipped, so no classifier can score much above 85% on the test set.)" : "");
        if (t >= STEPS) { clearInterval(timer); timer = null; cur.name += ` → ${(100 * ate).toFixed(1)}%`; runs.push(cur); if (runs.length > 6) runs.shift(); plot(); }
      }, 20);
    }
    pills("data-rgw", (v) => { o.wd = +v; }); pills("data-rgd", (v) => { o.drop = +v; }); pills("data-rgn", (v) => { o.noise = +v; });
    $("rgRun").addEventListener("click", run);
    $("rgClear").addEventListener("click", () => { runs = []; Plotly.purge("rgPlot"); $("rgOut").textContent = ""; });
    redraws.push(() => runs.length && plot());
  })();

  /* ---------- 2. weight decay on one weight ---------- */
  (function () {
    if (!$("wdPlot")) return;
    const s = $("wdL"), sv = $("wdLv");
    function draw() {
      const lam = +s.value, t = T(); sv.textContent = lam.toFixed(1);
      // data loss: (w - 2)^2 / 2 · a with flat direction; penalty lam/2 w^2
      const xs = Array.from({ length: 121 }, (_, i) => -1 + (4 * i) / 120), data = xs.map((w) => 0.5 * 0.4 * (w - 2) ** 2), pen = xs.map((w) => 0.5 * lam * w * w), tot = xs.map((_, i) => data[i] + pen[i]), wst = (0.4 * 2) / (0.4 + lam);
      Plotly.react("wdPlot", [
        { x: xs, y: data, mode: "lines", name: "data loss ½·0.4·(w − 2)²", line: { color: "#38bdf8", width: 2 } },
        { x: xs, y: pen, mode: "lines", name: "penalty ½λw²", line: { color: "#f472b6", width: 2, dash: "dash" } },
        { x: xs, y: tot, mode: "lines", name: "total", line: { color: "#f59e0b", width: 3 } },
        { x: [2, wst], y: [0, 0.5 * 0.4 * (wst - 2) ** 2 + 0.5 * lam * wst * wst], mode: "markers", marker: { size: [9, 12], color: ["#38bdf8", "#f59e0b"], symbol: ["x", "diamond"] }, showlegend: false, hoverinfo: "skip" },
      ], lay(t, { xaxis: { title: "weight w", gridcolor: t.grid }, yaxis: { title: "loss", range: [0, 2.2], gridcolor: t.grid } }), cfg);
      $("wdOut").innerHTML = `λ = ${lam.toFixed(1)}: the minimum moves from w = 2 to w* = 0.4 · 2 / (0.4 + λ) = <b>${wst.toFixed(3)}</b>, shrunk by the factor 0.4/(0.4 + λ) = ${(0.4 / (0.4 + lam)).toFixed(3)}. A direction the data pins down strongly (large curvature) would barely move; a weakly determined one shrinks a lot.`;
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 3. dropout: a different thinned network every step ---------- */
  (function () {
    const svg = $("dpSvg"); if (!svg) return;
    let p = 0.5, seed = 1;
    const layers = [3, 6, 6, 2];
    function draw() {
      svg.innerHTML = ""; const f = fg(), r = rng(seed), W = 640, Hh = 260, xs = layers.map((_, l) => 80 + (l * (W - 160)) / (layers.length - 1));
      const on = layers.map((n, l) => Array.from({ length: n }, () => (l === 0 || l === layers.length - 1 ? true : r() >= p)));
      const ys = (n) => Array.from({ length: n }, (_, i) => 30 + ((i + 0.5) * (Hh - 50)) / n);
      for (let l = 0; l < layers.length - 1; l++) { const y0 = ys(layers[l]), y1 = ys(layers[l + 1]); for (let i = 0; i < layers[l]; i++) for (let j = 0; j < layers[l + 1]; j++) { const act = on[l][i] && on[l + 1][j]; el(svg, "line", { x1: xs[l], y1: y0[i], x2: xs[l + 1], y2: y1[j], stroke: act ? "#38bdf8" : "#94a3b8", "stroke-opacity": act ? 0.55 : 0.08, "stroke-width": act ? 1.4 : 1 }); } }
      layers.forEach((n, l) => ys(n).forEach((y, i) => { const a = on[l][i]; el(svg, "circle", { cx: xs[l], cy: y, r: 13, fill: a ? (l === 0 ? "#4ade80" : l === layers.length - 1 ? "#f59e0b" : "#38bdf8") : "none", "fill-opacity": a ? 0.35 : 0, stroke: a ? "#38bdf8" : "#f43f5e", "stroke-width": 1.6 }); if (!a) { el(svg, "line", { x1: xs[l] - 8, y1: y - 8, x2: xs[l] + 8, y2: y + 8, stroke: "#f43f5e", "stroke-width": 2 }); el(svg, "line", { x1: xs[l] - 8, y1: y + 8, x2: xs[l] + 8, y2: y - 8, stroke: "#f43f5e", "stroke-width": 2 }); } else if (l > 0 && l < layers.length - 1 && p > 0) el(svg, "text", { x: xs[l], y: y + 4, "text-anchor": "middle", "font-size": 10, fill: f }, `×${(1 / (1 - p)).toFixed(1)}`); }));
      ["input", "hidden 1", "hidden 2", "output"].forEach((s, l) => el(svg, "text", { x: xs[l], y: Hh - 4, "text-anchor": "middle", "font-size": 12, fill: f, opacity: 0.8 }, s));
      const kept = on.slice(1, -1).flat().filter(Boolean).length;
      $("dpOut").innerHTML = `Minibatch ${seed}: ${kept} of 12 hidden units kept (dropout probability p = ${p}); the kept units' outputs are multiplied by 1/(1 − p) = ${(1 / (1 - p)).toFixed(2)} so their expected total is unchanged. These 12 units can be thinned in 2<sup>12</sup> = 4,096 ways, each a different sub-network sharing the same weights. At test time nothing is dropped.`;
    }
    pills("data-dpp", (v) => { p = +v; draw(); });
    $("dpNext").addEventListener("click", () => { seed++; draw(); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 4. data augmentation on a shape image ---------- */
  (function () {
    const box = $("auGrid"), G = window.ShapesGen; if (!box || !G) return;
    let seed = 20;
    function drawImg(cv, img) { cv.width = 32; cv.height = 32; const ctx = cv.getContext("2d"), id = ctx.createImageData(32, 32); for (let i = 0; i < 1024; i++) { const v = Math.round(255 * Math.min(1, Math.max(0, img[i]))); id.data[4 * i] = id.data[4 * i + 1] = id.data[4 * i + 2] = v; id.data[4 * i + 3] = 255; } ctx.putImageData(id, 0, 0); }
    function render() {
      const r = rng(seed * 31), a = G.make("A", seed % 8, 4000 + seed), b = G.make("A", (seed + 3) % 8, 9000 + seed), img = a.img, at = (im, y, x) => (y >= 0 && y < 32 && x >= 0 && x < 32 ? im[y * 32 + x] : 0.2);
      const out = [];
      out.push(["original", img, a.name]);
      out.push(["horizontal flip", img.map((_, i) => img[Math.floor(i / 32) * 32 + 31 - (i % 32)]), a.name]);
      const dy = Math.floor(r() * 9) - 4, dx = Math.floor(r() * 9) - 4; out.push([`shift (${dx}, ${dy}) px`, img.map((_, i) => at(img, Math.floor(i / 32) - dy, (i % 32) - dx)), a.name]);
      const ang = (r() - 0.5) * 0.8, c = Math.cos(ang), s = Math.sin(ang); out.push([`rotate ${Math.round((ang * 180) / Math.PI)}°`, img.map((_, i) => { const y = Math.floor(i / 32) - 15.5, x = (i % 32) - 15.5; return at(img, Math.round(c * y - s * x + 15.5), Math.round(s * y + c * x + 15.5)); }), a.name]);
      const gm = 0.6 + 0.8 * r(); out.push([`contrast ×${gm.toFixed(2)}`, img.map((v) => 0.5 + (v - 0.5) * gm), a.name]);
      out.push(["noise", img.map((v) => v + 0.12 * gauss(r)), a.name]);
      const cy = Math.floor(r() * 20), cx = Math.floor(r() * 20); out.push(["cutout 12×12", img.map((v, i) => { const y = Math.floor(i / 32), x = i % 32; return y >= cy && y < cy + 12 && x >= cx && x < cx + 12 ? 0.3 : v; }), a.name]);
      const lam = 0.3 + 0.4 * r(); out.push([`mixup λ = ${lam.toFixed(2)}`, img.map((v, i) => lam * v + (1 - lam) * b.img[i]), `${(100 * lam).toFixed(0)}% ${a.name}, ${(100 * (1 - lam)).toFixed(0)}% ${b.name}`]);
      out.push(["CutMix", img.map((v, i) => { const y = Math.floor(i / 32), x = i % 32; return y >= 8 && y < 24 && x >= 16 ? b.img[i] : v; }), `75% ${a.name}, 25% ${b.name}`]);
      box.innerHTML = "";
      out.forEach(([t, im, lab]) => { const f = document.createElement("figure"), cv = document.createElement("canvas"); cv.className = "px"; drawImg(cv, im); f.appendChild(cv); const cap = document.createElement("figcaption"); cap.innerHTML = `<b>${t}</b><br>label: ${lab}`; f.appendChild(cap); box.appendChild(f); });
    }
    $("auNew").addEventListener("click", () => { seed++; render(); });
    render();
  })();
})();
