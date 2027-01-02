/* =========================================================
   NORMALIZATION: figures and a live training lab
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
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

  /* ---------- 1. input scales and gradient descent ---------- */
  (function () {
    if (!$("fsPlot")) return;
    // least squares on two features: house size in m² (scale ~100) and rooms (scale ~1)
    const r = rng(3), X = [], y = [];
    for (let i = 0; i < 60; i++) { const a = 60 + 80 * r(), b = 1 + Math.round(4 * r()); X.push([a, b]); y.push(0.02 * a + 0.5 * b + 0.2 * gauss(r)); }
    let mode = "raw", timer = null;
    function data() {
      if (mode === "raw") return X;
      const m = [0, 1].map((j) => X.reduce((s, x) => s + x[j], 0) / X.length), s = [0, 1].map((j) => Math.sqrt(X.reduce((q, x) => q + (x[j] - m[j]) ** 2, 0) / X.length));
      return X.map((x) => [(x[0] - m[0]) / s[0], (x[1] - m[1]) / s[1]]);
    }
    const ym = y.reduce((a, b) => a + b, 0) / y.length, yc = y.map((v) => v - ym);
    function loss(Z, w) { return Z.reduce((s, z, i) => s + (w[0] * z[0] + w[1] * z[1] - (mode === "raw" ? y[i] : yc[i])) ** 2, 0) / (2 * Z.length); }
    function hess(Z) { const H = [[0, 0], [0, 0]]; Z.forEach((z) => { H[0][0] += z[0] * z[0]; H[0][1] += z[0] * z[1]; H[1][1] += z[1] * z[1]; }); H[1][0] = H[0][1]; return H.map((r) => r.map((v) => v / Z.length)); }
    function draw(path) {
      const Z = data(), t = T(), H = hess(Z), tr = H[0][0] + H[1][1], det = H[0][0] * H[1][1] - H[0][1] ** 2, l1 = tr / 2 + Math.sqrt(tr * tr / 4 - det), l2 = tr / 2 - Math.sqrt(tr * tr / 4 - det);
      // solve for the minimum
      const bvec = [0, 0]; Z.forEach((z, i) => { const yy = mode === "raw" ? y[i] : yc[i]; bvec[0] += (z[0] * yy) / Z.length; bvec[1] += (z[1] * yy) / Z.length; });
      const wst = [(H[1][1] * bvec[0] - H[0][1] * bvec[1]) / det, (H[0][0] * bvec[1] - H[0][1] * bvec[0]) / det];
      const span = mode === "raw" ? [[wst[0] - 0.05, wst[0] + 0.05], [wst[1] - 2.2, wst[1] + 2.2]] : [[wst[0] - 1.2, wst[0] + 1.2], [wst[1] - 1.2, wst[1] + 1.2]];
      const xs = Array.from({ length: 60 }, (_, i) => span[0][0] + ((span[0][1] - span[0][0]) * i) / 59), ys = Array.from({ length: 60 }, (_, i) => span[1][0] + ((span[1][1] - span[1][0]) * i) / 59);
      const zz = ys.map((b) => xs.map((a) => Math.log10(loss(Z, [a, b]) + 1e-6)));
      Plotly.react("fsPlot", [
        { x: xs, y: ys, z: zz, type: "contour", colorscale: "Viridis", showscale: false, contours: { coloring: "lines" }, line: { width: 1 }, hoverinfo: "skip" },
        { x: path.map((p) => p[0]), y: path.map((p) => p[1]), mode: "lines+markers", line: { color: "#f59e0b", width: 1.5 }, marker: { size: 4 }, hoverinfo: "skip" },
        { x: [wst[0]], y: [wst[1]], mode: "markers", marker: { symbol: "x", size: 11, color: "#4ade80" }, hoverinfo: "skip" },
      ], lay(t, { showlegend: false, xaxis: { title: mode === "raw" ? "weight on size (per m²)" : "weight on standardized size", range: span[0], gridcolor: t.grid }, yaxis: { title: mode === "raw" ? "weight on rooms" : "weight on standardized rooms", range: span[1], gridcolor: t.grid } }), cfg);
      return { l1, l2, wst, span };
    }
    function run() {
      if (timer) clearInterval(timer);
      const Z = data(), info = draw([]), eta = 1.8 / info.l1; let w = [info.span[0][0] + 0.15 * (info.span[0][1] - info.span[0][0]), info.span[1][0] + 0.15 * (info.span[1][1] - info.span[1][0])]; const path = [w.slice()]; let k = 0;
      timer = setInterval(() => {
        for (let rep = 0; rep < 2 && k < 100; rep++, k++) { const g = [0, 0]; Z.forEach((z, i) => { const e = w[0] * z[0] + w[1] * z[1] - (mode === "raw" ? y[i] : yc[i]); g[0] += (e * z[0]) / Z.length; g[1] += (e * z[1]) / Z.length; }); w = [w[0] - eta * g[0], w[1] - eta * g[1]]; path.push(w.slice()); }
        draw(path);
        const d = Math.hypot((w[0] - info.wst[0]) / (info.span[0][1] - info.span[0][0]), (w[1] - info.wst[1]) / (info.span[1][1] - info.span[1][0]));
        $("fsOut").innerHTML = `Step ${k} of 100, learning rate ${eta.toPrecision(2)} (just below the stability limit 2/λ<sub>max</sub>). Curvatures of the loss: λ<sub>max</sub> = ${info.l1.toPrecision(3)}, λ<sub>min</sub> = ${info.l2.toPrecision(3)}, condition number <b>${(info.l1 / info.l2).toFixed(0)}</b>.` + (k >= 100 ? (mode === "raw" ? " The rate that keeps the steep direction stable is far too small for the flat one: after 100 steps the weight on rooms has barely moved." : " With standardized inputs both directions have similar curvature and one rate suits both: it is there in a few steps.") : "");
        if (k >= 100) { clearInterval(timer); timer = null; }
      }, 40);
    }
    pills("data-fsm", (v) => { mode = v; draw([]); $("fsOut").textContent = ""; });
    $("fsRun").addEventListener("click", run);
    draw([]); redraws.push(() => draw([]));
  })();

  /* ---------- 2. which values share statistics: the N × C × HW cube ---------- */
  (function () {
    const svg = $("axSvg"); if (!svg) return;
    let mode = "bn", focus = 0;
    const N = 4, Cc = 6, S = 5, G = 2; // batch, channels, spatial positions (flattened)
    function inSet(n, c, s) {
      const [fn, fc] = [focus % N, Math.floor(focus / N) % Cc];
      if (mode === "bn") return c === fc;
      if (mode === "ln") return n === fn;
      if (mode === "in") return n === fn && c === fc;
      if (mode === "gn") return n === fn && Math.floor(c / (Cc / G)) === Math.floor(fc / (Cc / G));
    }
    function draw() {
      svg.innerHTML = ""; const f = fg(), cw = 22, ch = 16, dx = 9, dy = -7, ox = 110, oy = 220;
      // draw the cube as N slices (front to back), each C rows × S columns
      for (let n = N - 1; n >= 0; n--) for (let c = 0; c < Cc; c++) for (let s = 0; s < S; s++) {
        const x = ox + s * cw + n * dx * 3.2, y = oy - (Cc - c) * ch + n * dy * 3.2, on = inSet(n, c, s);
        el(svg, "rect", { x, y, width: cw - 2, height: ch - 2, fill: on ? "#f59e0b" : "#38bdf8", "fill-opacity": on ? 0.85 : 0.14 + 0.05 * (N - n), stroke: on ? "#f59e0b" : "#38bdf8", "stroke-opacity": 0.6 });
      }
      el(svg, "text", { x: ox + (S * cw) / 2, y: oy + 16, "text-anchor": "middle", "font-size": 12, fill: f }, "positions H × W (flattened)");
      el(svg, "text", { x: ox - 10, y: oy - (Cc * ch) / 2, "text-anchor": "end", "font-size": 12, fill: f }, "channels C");
      el(svg, "text", { x: ox + S * cw + N * dx * 3.2 + 6, y: oy - Cc * ch + N * dy * 3.2 - 4, "font-size": 12, fill: f }, "batch N →");
      const txt = { bn: "BatchNorm: one channel, across every example in the batch and every position. One mean and variance per channel.", ln: "LayerNorm: one example, across all its channels and positions. One mean and variance per example: no dependence on the batch.", in: "InstanceNorm: one channel of one example, across its positions only. Used for style transfer, where per-image contrast is noise.", gn: "GroupNorm: one example, across a group of channels (here 2 groups of 3) and all positions. Between LayerNorm (1 group) and InstanceNorm (one group per channel)." }[mode];
      $("axOut").innerHTML = `Orange: the values averaged together to normalize the highlighted one. ${txt}`;
    }
    pills("data-axm", (v) => { mode = v; draw(); });
    $("axNext").addEventListener("click", () => { focus = (focus + 5) % (N * Cc); draw(); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 3. BatchNorm's noise: the same example in different batches ---------- */
  (function () {
    if (!$("bnPlot")) return;
    let B = 8;
    const r = rng(8), pop = Array.from({ length: 5000 }, () => 3 + 2 * gauss(r)), x0 = 5;
    function draw() {
      const t = T(), out = [], rr = rng(100 + B);
      for (let k = 0; k < 2000; k++) { let s = x0, s2 = x0 * x0; for (let i = 1; i < B; i++) { const v = pop[Math.floor(rr() * pop.length)]; s += v; s2 += v * v; } const m = s / B, sd = Math.sqrt(Math.max(s2 / B - m * m, 0)) + 1e-5; out.push((x0 - m) / sd); }
      const mean = out.reduce((a, b) => a + b, 0) / out.length, sd = Math.sqrt(out.reduce((a, b) => a + (b - mean) ** 2, 0) / out.length);
      Plotly.react("bnPlot", [{ x: out, type: "histogram", name: "2,000 batches", xbins: { start: -3, end: 4, size: 0.1 }, marker: { color: "#38bdf8" } }, { x: [1, 1], y: [0, 400], mode: "lines", line: { color: "#f59e0b", dash: "dash", width: 2 }, name: "value with the true mean and SD: 1.0" }],
        lay(t, { showlegend: true, legend: { x: 0.55, y: 0.95 }, bargap: 0.02, xaxis: { title: "normalized value of the same example", range: [-3, 4], gridcolor: t.grid }, yaxis: { title: "batches (of 2,000)", gridcolor: t.grid } }), cfg);
      $("bnOut").innerHTML = `Batch size ${B}: across 2,000 random batches the example's normalized value has mean ${mean.toFixed(2)} and spreads with standard deviation <b>${sd.toFixed(2)}</b> around it.` + (B <= 4 ? " With so few examples the batch statistics are wild: the same input gets a very different value every step." : B >= 64 ? " The statistics are nearly those of the whole population: little noise." : "");
    }
    pills("data-bnb", (v) => { B = +v; draw(); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 4. the lab: a deep MLP with and without normalization ---------- */
  (function () {
    if (!$("nlRun")) return;
    function spirals(n, seed) { const r = rng(seed), X = [], Y = []; for (let i = 0; i < n; i++) { const c = i % 3, t = r(), a = 4 * t + (2 * Math.PI * c) / 3, rad = 0.15 + 0.85 * t; X.push([rad * Math.cos(a) + 0.07 * gauss(r), rad * Math.sin(a) + 0.07 * gauss(r)]); Y.push(c); } return [X, Y]; }
    const [Xtr, Ytr] = spirals(600, 1), [Xte, Yte] = spirals(900, 2);
    const H = 32, L = 8, BS = 32, STEPS = 1200;
    function init(seed, gain) { gain = gain || 1; const r = rng(seed), P = []; for (let l = 0; l <= L; l++) { const fin = l === 0 ? 2 : H, fout = l === L ? 3 : H, s = gain * Math.sqrt(2 / fin); P.push({ W: Float64Array.from({ length: fout * fin }, () => gauss(r) * s), b: new Float64Array(fout), g: new Float64Array(fout).fill(1), be: new Float64Array(fout), fin, fout }); } return P; }
    // normalize rows (examples) of Z [B][H] with the chosen method; returns normalized values and cache
    function normF(Z, kind, st, train) {
      const Bn = Z.length, Hn = Z[0].length, Y = Z.map((z) => Float64Array.from(z)), c = { kind };
      if (kind === "bn") {
        const mu = new Float64Array(Hn), sd = new Float64Array(Hn);
        if (train) { for (let j = 0; j < Hn; j++) { let m = 0, v = 0; for (let i = 0; i < Bn; i++) m += Z[i][j]; m /= Bn; for (let i = 0; i < Bn; i++) v += (Z[i][j] - m) ** 2; v /= Bn; mu[j] = m; sd[j] = Math.sqrt(v + 1e-5); st.m[j] = 0.9 * st.m[j] + 0.1 * m; st.v[j] = 0.9 * st.v[j] + 0.1 * v; } }
        else for (let j = 0; j < Hn; j++) { mu[j] = st.m[j]; sd[j] = Math.sqrt(st.v[j] + 1e-5); }
        for (let i = 0; i < Bn; i++) for (let j = 0; j < Hn; j++) Y[i][j] = (Z[i][j] - mu[j]) / sd[j];
        c.sd = sd;
      } else if (kind === "ln" || kind === "rms") {
        c.sd = new Float64Array(Bn);
        for (let i = 0; i < Bn; i++) { let m = 0; if (kind === "ln") { for (let j = 0; j < Hn; j++) m += Z[i][j]; m /= Hn; } let v = 0; for (let j = 0; j < Hn; j++) v += (Z[i][j] - m) ** 2; const s = Math.sqrt(v / Hn + 1e-5); c.sd[i] = s; for (let j = 0; j < Hn; j++) Y[i][j] = (Z[i][j] - m) / s; }
      }
      c.Y = Y; return c;
    }
    function normB(dY, c) { // gradient through the normalization (the set is the batch for BN, the features for LN/RMS)
      const Bn = dY.length, Hn = dY[0].length, dZ = dY.map((d) => new Float64Array(d.length)), Y = c.Y;
      if (c.kind === "bn") for (let j = 0; j < Hn; j++) { let a = 0, b = 0; for (let i = 0; i < Bn; i++) { a += dY[i][j]; b += dY[i][j] * Y[i][j]; } a /= Bn; b /= Bn; for (let i = 0; i < Bn; i++) dZ[i][j] = (dY[i][j] - a - Y[i][j] * b) / c.sd[j]; }
      else for (let i = 0; i < Bn; i++) { let a = 0, b = 0; for (let j = 0; j < Hn; j++) { a += dY[i][j]; b += dY[i][j] * Y[i][j]; } a /= Hn; b /= Hn; if (c.kind === "rms") a = 0; for (let j = 0; j < Hn; j++) dZ[i][j] = (dY[i][j] - a - Y[i][j] * b) / c.sd[i]; }
      return dZ;
    }
    function forward(P, X, kind, stats, train) {
      let A = X.map((x) => Float64Array.from(x)); const cache = [];
      for (let l = 0; l <= L; l++) {
        const p = P[l], Z = A.map((a) => { const z = new Float64Array(p.fout); for (let o = 0; o < p.fout; o++) { let s = p.b[o]; for (let i = 0; i < p.fin; i++) s += p.W[o * p.fin + i] * a[i]; z[o] = s; } return z; });
        if (l === L) { cache.push({ A, Z }); return { logits: Z, cache }; }
        let Nn = null, U = Z;
        if (kind !== "none") { Nn = normF(Z, kind, stats[l], train); U = Nn.Y.map((y) => y.map((v, j) => p.g[j] * v + p.be[j])); }
        const Aout = U.map((u) => u.map((v) => (v > 0 ? v : 0)));
        cache.push({ A, Z, Nn, U }); A = Aout;
      }
    }
    function step(P, X, Y, kind, stats, eta) {
      const { logits, cache } = forward(P, X, kind, stats, true); let loss = 0;
      let dZ = logits.map((z, i) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0), p = e.map((v) => v / s); loss -= Math.log(p[Y[i]] + 1e-12); return p.map((v, k) => (v - (k === Y[i] ? 1 : 0)) / X.length); });
      for (let l = L; l >= 0; l--) {
        const p = P[l], c = cache[l], gW = new Float64Array(p.W.length), gb = new Float64Array(p.fout), dA = c.A.map(() => new Float64Array(p.fin));
        for (let n = 0; n < X.length; n++) for (let o = 0; o < p.fout; o++) { const d = dZ[n][o]; if (!d) continue; gb[o] += d; for (let i = 0; i < p.fin; i++) { gW[o * p.fin + i] += d * c.A[n][i]; dA[n][i] += d * p.W[o * p.fin + i]; } }
        for (let i = 0; i < p.W.length; i++) p.W[i] -= eta * gW[i]; for (let o = 0; o < p.fout; o++) p.b[o] -= eta * gb[o];
        if (l === 0) break;
        const q = P[l - 1], cp = cache[l - 1];
        let dU = dA.map((d, n) => d.map((v, j) => (cp.U[n][j] > 0 ? v : 0)));
        if (kind === "none") dZ = dU;
        else { const gg = new Float64Array(q.fout), gbe = new Float64Array(q.fout); const dN = dU.map((d, n) => d.map((v, j) => { gg[j] += v * cp.Nn.Y[n][j]; gbe[j] += v; return v * q.g[j]; })); dZ = normB(dN, cp.Nn); for (let j = 0; j < q.fout; j++) { q.g[j] -= eta * gg[j]; q.be[j] -= eta * gbe[j]; } }
      }
      return loss / X.length;
    }
    function acc(P, kind, stats) { const { logits } = forward(P, Xte, kind, stats, false); return logits.reduce((s, z, i) => s + (z.indexOf(Math.max(...z)) === Yte[i] ? 1 : 0), 0) / Xte.length; }
    function layerStd(P, kind) { const stats = P.map(() => ({ m: new Float64Array(H), v: new Float64Array(H).fill(1) })); const { cache } = forward(P, Xtr.slice(0, 128), kind, stats, true); return cache.slice(1).map((c) => { let s = 0, n = 0; c.A.forEach((a) => a.forEach((v) => { s += v * v; n++; })); return Math.sqrt(s / n); }); }
    let kind = "bn", eta = 0.1, gain = 1, runs = [], timer = null;
    const GN = { 1: "He init", 2: "weights ×2", 0.5: "weights ×0.5" };
    const COL = { none: "#94a3b8", bn: "#38bdf8", ln: "#4ade80", rms: "#f59e0b" }, NAME = { none: "no normalization", bn: "BatchNorm", ln: "LayerNorm", rms: "RMSNorm" };
    function plot(cur) {
      const t = T(), all = cur ? [...runs, cur] : runs;
      Plotly.react("nlPlot", all.map((r, k) => ({ x: r.it.slice(), y: r.loss.slice(), mode: "lines", name: r.name, line: { color: COL[r.kind], width: cur && k === all.length - 1 ? 2.8 : 1.4, dash: r.eta >= 0.3 ? "dot" : r.eta <= 0.03 ? "dash" : "solid" } })),
        lay(t, { margin: { l: 58, r: 12, t: 10, b: 100 }, xaxis: { title: "step", range: [0, STEPS], gridcolor: t.grid }, yaxis: { title: "training loss (smoothed)", type: "log", autorange: true, gridcolor: t.grid }, legend: { orientation: "h", y: -0.28 } }), cfg);
    }
    function run() {
      if (timer) clearInterval(timer);
      const P = init(7, gain), stats = P.map(() => ({ m: new Float64Array(H), v: new Float64Array(H).fill(1) })), r = rng(42), cur = { kind, eta, name: `${NAME[kind]}, ${GN[gain]}, η = ${eta}`, it: [], loss: [] };
      let t = 0, ema = null, dead = false;
      timer = setInterval(() => {
        for (let rep = 0; rep < 12 && t < STEPS; rep++, t++) {
          const idx = Array.from({ length: BS }, () => Math.floor(r() * Xtr.length)), Lv = step(P, idx.map((i) => Xtr[i]), idx.map((i) => Ytr[i]), kind, stats, eta);
          if (!isFinite(Lv)) { dead = true; t = STEPS; break; }
          ema = ema === null ? Lv : 0.97 * ema + 0.03 * Lv; if (t % 10 === 0) { cur.it.push(t); cur.loss.push(Math.max(ema, 1e-4)); }
        }
        plot(cur);
        if (t >= STEPS) {
          clearInterval(timer); timer = null;
          const a = dead ? null : acc(P, kind, stats);
          cur.name += dead ? " (diverged)" : ` → ${(100 * a).toFixed(1)}%`;
          $("nlOut").innerHTML = dead ? `<b>${NAME[kind]}</b>, ${GN[gain]}, η = ${eta}: the loss became infinite: the weights blew up.` : `<b>${NAME[kind]}</b>, ${GN[gain]}, η = ${eta}: final training loss ${ema.toFixed(3)}, test accuracy <b>${(100 * a).toFixed(1)}%</b> (the ${L}-hidden-layer network, evaluated` + (kind === "bn" ? " with the running mean and variance collected during training)." : ").");
          runs.push(cur); if (runs.length > 6) runs.shift(); plot();
        } else $("nlOut").innerHTML = `Step ${t} of ${STEPS}…`;
      }, 20);
    }
    function initStd() {
      const t = T(), P = init(7, gain), ks = ["none", "bn", "ln", "rms"];
      Plotly.react("nsPlot", ks.map((k) => ({ x: Array.from({ length: L }, (_, i) => i + 1), y: layerStd(P, k), mode: "lines+markers", name: NAME[k], line: { color: COL[k], width: 2 } })),
        lay(t, { xaxis: { title: "hidden layer", dtick: 1, gridcolor: t.grid }, yaxis: { title: "RMS activation at initialization", type: "log", gridcolor: t.grid } }), cfg);
      $("nsOut").innerHTML = `${GN[gain]}: without normalization the last hidden layer's activations have RMS ${layerStd(P, "none")[L - 1].toPrecision(2)}; every normalized network stays near 1.`;
    }
    pills("data-nlk", (v) => { kind = v; });
    pills("data-nle", (v) => { eta = +v; });
    pills("data-nli", (v) => { gain = +v; initStd(); });
    $("nlRun").addEventListener("click", run);
    $("nlClear").addEventListener("click", () => { runs = []; Plotly.purge("nlPlot"); $("nlOut").textContent = ""; });
    initStd(); redraws.push(initStd, () => runs.length && plot());
    window.__normLab = { init, step, acc, forward, Xtr, Ytr, H, L }; // for testing
  })();
})();
