/* =========================================================
   TRANSFER LEARNING: the pretrained shape network reused for new shapes
   Needs Plotly, js/theme.js (PT), js/article.js (onRetheme),
   ../cnn-lab/shapes-gen.js, ../cnn-lab/tinycnn.js, ../cnn-lab/weights-a.js
   Nothing animates until the reader presses a button.
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const T = () => (window.PT ? PT() : { bg: "#111827", fg: "#ffffff", grid: "#1f2937" });
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  const G = window.ShapesGen, TC = window.TinyCNN;
  if (!G || !TC || !window.WEIGHTS_A) return;
  const pre = new TC.Net(window.WEIGHTS_A), B = G.TASKS.B, COL = ["#38bdf8", "#f59e0b", "#4ade80", "#f472b6"];
  const redraws = []; window.onRetheme = window.onRetheme || []; window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function pills(attr, cb) { const bs = [...document.querySelectorAll(`[${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { setActive(bs, b); cb(b.getAttribute(attr)); })); return bs; }
  // a network with the same layers and random (He-initialized) weights, for comparison
  function randomNet(seed) {
    const r = G.rng(seed), g = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
    const P = {}, ch = [1, 8, 16, 32];
    for (let l = 0; l < 3; l++) { const sd = Math.sqrt(2 / (ch[l] * 9)); P["W" + l] = Array.from({ length: ch[l + 1] * ch[l] * 9 }, () => sd * g()); P["b" + l] = new Array(ch[l + 1]).fill(0); }
    P.Wf = Array.from({ length: 4 * 32 }, () => g() / Math.sqrt(32)); P.bf = [0, 0, 0, 0];
    const n = new TC.Net({ W0: [[0]], b0: [0], W1: [[0]], b1: [0], W2: [[0]], b2: [0], Wf: [[0], [0], [0], [0]], bf: [0] });
    for (const k in P) n.P[k] = Float32Array.from(P[k]); n.ncls = 4; return n;
  }
  const rnd = randomNet(2024);

  /* ---------- 0. the two tasks ---------- */
  (function () {
    const a = $("tlA"), b = $("tlB"); if (!a) return;
    const fill = (box, task, names) => { box.innerHTML = ""; names.forEach((n, c) => { const f = document.createElement("figure"), cv = document.createElement("canvas"); cv.className = "px md"; TC.drawGray(cv, G.make(task, c, 8800 + c).img, 32, 0, 1); f.appendChild(cv); const cap = document.createElement("figcaption"); cap.textContent = n; f.appendChild(cap); box.appendChild(f); }); };
    fill(a, "A", G.TASKS.A); fill(b, "B", B);
  })();

  /* ---------- features of task-B images, computed once on demand ---------- */
  let FEAT = null;
  function features() {
    if (FEAT) return FEAT;
    const mk = (n, s0) => { const X = [], R = [], Y = []; for (let k = 0; k < n; k++) { const m = G.make("B", k % 4, s0 + k); X.push(Array.from(pre.forward(m.img).gap)); R.push(Array.from(rnd.forward(m.img).gap)); Y.push(m.cls); } return { X, R, Y }; };
    FEAT = { train: mk(100, 140000), test: mk(400, 950000) };
    return FEAT;
  }

  /* ---------- 1. PCA of features: pretrained vs random ---------- */
  (function () {
    if (!$("pcPlot")) return;
    let which = "pre", done = false;
    function pca(X) {
      const n = X.length, d = X[0].length, mu = new Array(d).fill(0); X.forEach((x) => x.forEach((v, i) => (mu[i] += v / n)));
      const sd = new Array(d).fill(0); X.forEach((x) => x.forEach((v, i) => (sd[i] += (v - mu[i]) ** 2 / n))); const s = sd.map((v) => Math.sqrt(v) + 1e-6);
      const Z = X.map((x) => x.map((v, i) => (v - mu[i]) / s[i])), C = Array.from({ length: d }, () => new Array(d).fill(0));
      Z.forEach((z) => { for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) C[i][j] += (z[i] * z[j]) / n; });
      const comps = [], Cw = C.map((r) => r.slice());
      for (let c = 0; c < 2; c++) { let v = new Array(d).fill(0).map((_, i) => Math.sin(i + 1 + c)); for (let it = 0; it < 200; it++) { const w = Cw.map((r) => r.reduce((p, q, j) => p + q * v[j], 0)), nn = Math.hypot(...w); v = w.map((x) => x / nn); } const lam = v.reduce((p, q, i) => p + q * Cw[i].reduce((a, b, j) => a + b * v[j], 0), 0); comps.push(v); for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) Cw[i][j] -= lam * v[i] * v[j]; }
      return Z.map((z) => comps.map((v) => z.reduce((p, q, i) => p + q * v[i], 0)));
    }
    function draw() {
      if (!done) return;
      const F = features().test, X = which === "pre" ? F.X : F.R, P = pca(X.slice(0, 240)), Y = F.Y.slice(0, 240), t = T();
      Plotly.react("pcPlot", B.map((n, c) => ({ x: P.filter((_, i) => Y[i] === c).map((p) => p[0]), y: P.filter((_, i) => Y[i] === c).map((p) => p[1]), mode: "markers", name: n, marker: { size: 7, color: COL[c], opacity: 0.8 } })),
        lay(t, { xaxis: { title: "principal component 1", gridcolor: t.grid, zeroline: false }, yaxis: { title: "principal component 2", gridcolor: t.grid, zeroline: false } }), cfg);
      $("pcOut").innerHTML = which === "pre" ? "Features from the network pretrained on the <b>other</b> eight shapes, seen along only 2 of their 32 directions: bars already stand far apart and rings drift to one side, though the network has never seen either. The other classes overlap in this flat view; in all 32 dimensions they are far better separated, as the probe below shows." : "The same 32 numbers from a network with random weights: the classes overlap heavily. Random convolutions still measure brightness and edges, but not in a way that separates these shapes.";
    }
    pills("data-pcf", (v) => { which = v; draw(); });
    $("pcRun").addEventListener("click", () => { $("pcRun").textContent = "Computing…"; setTimeout(() => { features(); done = true; $("pcRun").style.display = "none"; $("pcCtl").style.display = ""; draw(); }, 30); });
    redraws.push(draw);
  })();

  /* ---------- 2. a linear probe trained live ---------- */
  (function () {
    if (!$("lpRun")) return;
    let nper = 5, feat = "pre", timer = null, runs = [];
    function standardize(Xtr, Xte) { const d = Xtr[0].length, mu = new Array(d).fill(0), sd = new Array(d).fill(0); Xtr.forEach((x) => x.forEach((v, i) => (mu[i] += v / Xtr.length))); Xtr.forEach((x) => x.forEach((v, i) => (sd[i] += (v - mu[i]) ** 2 / Xtr.length))); const s = sd.map((v) => Math.sqrt(v) + 1e-3); const f = (X) => X.map((x) => x.map((v, i) => (v - mu[i]) / s[i])); return [f(Xtr), f(Xte)]; }
    function run() {
      if (timer) clearInterval(timer);
      const F = features(), key = feat === "pre" ? "X" : "R";
      const idx = []; for (let c = 0; c < 4; c++) { let k = 0; for (let i = 0; i < F.train.Y.length && k < nper; i++) if (F.train.Y[i] === c) { idx.push(i); k++; } }
      const [Xtr, Xte] = standardize(idx.map((i) => F.train[key][i]), F.test[key]), Ytr = idx.map((i) => F.train.Y[i]), Yte = F.test.Y;
      const W = Array.from({ length: 4 }, () => new Array(33).fill(0)), lr = 0.5, lam = 0.01, hist = { it: [], loss: [], acc: [] };
      const probs = (x) => { const z = W.map((w) => w[32] + x.reduce((p, q, i) => p + q * w[i], 0)), m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };
      const testAcc = () => Xte.reduce((ok, x, i) => { const p = probs(x); return ok + (p.indexOf(Math.max(...p)) === Yte[i] ? 1 : 0); }, 0) / Xte.length;
      let it = 0; const N = 300;
      timer = setInterval(() => {
        for (let rep = 0; rep < 10 && it < N; rep++, it++) {
          const g = Array.from({ length: 4 }, () => new Array(33).fill(0)); let loss = 0;
          Xtr.forEach((x, n) => { const p = probs(x); loss -= Math.log(p[Ytr[n]] + 1e-12); for (let c = 0; c < 4; c++) { const d = p[c] - (c === Ytr[n] ? 1 : 0); for (let i = 0; i < 32; i++) g[c][i] += d * x[i]; g[c][32] += d; } });
          for (let c = 0; c < 4; c++) for (let i = 0; i < 33; i++) W[c][i] -= lr * (g[c][i] / Xtr.length + (i < 32 ? lam * W[c][i] : 0));
          if (it % 10 === 9) { hist.it.push(it + 1); hist.loss.push(loss / Xtr.length); hist.acc.push(testAcc()); }
        }
        const t = T(), cur = { name: `${feat === "pre" ? "pretrained" : "random"} features, ${nper} per class`, hist };
        Plotly.react("lpPlot", [...runs, cur].map((r, k) => ({ x: r.hist.it.slice(), y: r.hist.acc.map((a) => 100 * a), mode: "lines", name: r.name, line: { width: k === runs.length ? 3 : 1.5, color: ["#94a3b8", "#38bdf8", "#f59e0b", "#4ade80", "#f472b6", "#a78bfa"][k % 6] } })),
          lay(t, { xaxis: { title: "gradient-descent step", gridcolor: t.grid }, yaxis: { title: "accuracy on 400 new images (%)", range: [0, 100], gridcolor: t.grid }, legend: { orientation: "h", y: -0.3 } }), cfg);
        $("lpOut").innerHTML = `Step ${it}: training loss ${hist.loss[hist.loss.length - 1].toFixed(3)}, test accuracy <b>${(100 * hist.acc[hist.acc.length - 1]).toFixed(1)}%</b> from ${4 * nper} labeled images (chance: 25%). Only ${4 * 33} numbers are trained: the 4 × 32 weights and 4 biases of the new last layer.`;
        if (it >= N) { clearInterval(timer); timer = null; runs.push(cur); if (runs.length > 5) runs.shift(); }
      }, 30);
    }
    pills("data-lpn", (v) => { nper = +v; });
    pills("data-lpf", (v) => { feat = v; });
    $("lpRun").addEventListener("click", () => { $("lpOut").textContent = "Computing features…"; setTimeout(run, 30); });
    $("lpClear").addEventListener("click", () => { runs = []; Plotly.purge("lpPlot"); $("lpOut").textContent = ""; });
  })();

  /* ---------- 3. results of the offline experiments ---------- */
  const R = window.TRANSFER_RESULTS;
  (function () {
    if (!$("tfPlot") || !R) return;
    const N = [2, 5, 10, 25, 100, 400];
    const M = [["scratch", "train from scratch", "#f43f5e"], ["random-probe", "linear probe on random features", "#94a3b8"], ["probe", "linear probe on pretrained features", "#38bdf8"], ["finetune", "fine-tune everything, new random head", "#a78bfa"], ["lp-ft", "linear probe, then fine-tune (LP-FT)", "#4ade80"]];
    function draw() {
      const t = T();
      Plotly.react("tfPlot", M.map(([k, name, col]) => ({ x: N, y: N.map((n) => (R[`${k}_${n}`] ? 100 * R[`${k}_${n}`].mean : null)), mode: "lines+markers", name, line: { color: col, width: 2.2 }, marker: { size: 7 }, hovertemplate: "%{x} per class: %{y:.1f}%<extra>" + name + "</extra>" })),
        lay(t, { margin: { l: 58, r: 12, t: 10, b: 110 }, xaxis: { title: "labeled training images per class (log scale)", type: "log", tickvals: N, gridcolor: t.grid }, yaxis: { title: "test accuracy (%)", range: [20, 100], gridcolor: t.grid }, legend: { orientation: "h", y: -0.32 } }), cfg);
    }
    draw(); redraws.push(draw);
  })();
  (function () {
    if (!$("rlPlot") || !R) return;
    function draw() {
      const t = T(), k = [0, 1, 2, 3], lab = ["0 (all layers new)", "1 (conv 1 kept)", "2 (conv 1–2 kept)", "3 (all conv kept)"];
      Plotly.react("rlPlot", [{ x: lab, y: k.map((i) => 100 * R[`reinit${i}_10`].mean), type: "bar", marker: { color: ["#f43f5e", "#f59e0b", "#38bdf8", "#4ade80"] }, text: k.map((i) => (100 * R[`reinit${i}_10`].mean).toFixed(1) + "%"), textposition: "outside", cliponaxis: false, hovertemplate: "%{y:.1f}%<extra></extra>" }],
        lay(t, { showlegend: false, margin: { l: 58, r: 12, t: 20, b: 60 }, xaxis: { title: "pretrained conv layers kept (frozen); the rest re-initialized and trained" }, yaxis: { title: "test accuracy (%)", range: [0, 100], gridcolor: t.grid } }), cfg);
    }
    draw(); redraws.push(draw);
  })();
})();
