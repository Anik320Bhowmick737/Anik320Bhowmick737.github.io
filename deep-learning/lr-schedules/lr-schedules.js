/* =========================================================
   LEARNING-RATE SCHEDULES: figures and a live training lab
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
   Nothing animates until the reader presses a button.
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
  const COL = { constant: "#94a3b8", step: "#f59e0b", exp: "#f472b6", cosine: "#38bdf8", linear: "#a78bfa", warmcos: "#4ade80", onecycle: "#f43f5e", wsd: "#facc15", invsqrt: "#e2e8f0", restarts: "#22d3ee" };
  const NAME = { constant: "constant", step: "step decay", exp: "exponential", cosine: "cosine", linear: "linear decay", warmcos: "warmup + cosine", onecycle: "1cycle", wsd: "warmup–stable–decay", invsqrt: "warmup + 1/√t", restarts: "cosine with restarts" };

  /* the schedules: each returns the factor multiplying the peak rate at step t of total n */
  function sched(kind, t, n, o) {
    o = o || {}; const w = Math.max(1, Math.round((o.warm === undefined ? 0.05 : o.warm) * n)), fl = o.floor || 0;
    const cos = (u) => fl + (1 - fl) * 0.5 * (1 + Math.cos(Math.PI * Math.min(1, Math.max(0, u))));
    switch (kind) {
      case "constant": return 1;
      case "step": return t < n / 3 ? 1 : t < (2 * n) / 3 ? 0.1 : 0.01;
      case "exp": return Math.pow(0.01, t / n);
      case "cosine": return cos(t / n);
      case "linear": return 1 - (1 - fl) * (t / n);
      case "warmcos": return t < w ? (t + 1) / w : cos((t - w) / (n - w));
      case "onecycle": { const up = Math.round(0.3 * n); if (t < up) return 0.04 + 0.96 * (t / up); return 0.5 * (1 + Math.cos((Math.PI * (t - up)) / (n - up))) * (1 - 1e-4) + 1e-4; }
      case "wsd": { const d = Math.round(0.1 * n); if (t < w) return (t + 1) / w; if (t < n - d) return 1; return 1 - (1 - fl) * ((t - (n - d)) / d); }
      case "invsqrt": return t < w ? (t + 1) / w : Math.sqrt(w / (t + 1));
      case "restarts": { let T0 = n / 7, s = t; while (s >= T0) { s -= T0; T0 *= 2; } return cos(s / T0); }
    }
    return 1;
  }

  /* ---------- 1. the noise ball: SGD on a noisy quadratic ---------- */
  (function () {
    if (!$("nbPlot")) return;
    const h = [1, 4], sig = 1.2, N = 400;
    let mode = "hi", timer = null;
    const rates = { hi: (t) => 0.2, lo: (t) => 0.02, decay: (t) => (t < 100 ? 0.2 : 0.2 * Math.pow(0.1, (t - 100) / 300)) };
    const ell = (() => { const xs = [], ys = []; for (let k = 0; k <= 80; k++) { const a = (2 * Math.PI * k) / 80; xs.push(Math.cos(a) * 2.8); ys.push((Math.sin(a) * 2.8) / 2); } return [xs, ys]; })();
    function draw(path) {
      const t = T(), L = path.map(([x, y]) => 0.5 * (h[0] * x * x + h[1] * y * y));
      Plotly.react("nbPlot", [
        { x: ell[0], y: ell[1], mode: "lines", line: { color: t.grid, width: 1 }, hoverinfo: "skip", showlegend: false },
        { x: ell[0].map((v) => v / 2), y: ell[1].map((v) => v / 2), mode: "lines", line: { color: t.grid, width: 1 }, hoverinfo: "skip", showlegend: false },
        { x: path.map((p) => p[0]), y: path.map((p) => p[1]), mode: "lines+markers", line: { color: "#38bdf8", width: 1 }, marker: { size: 3, color: path.map((_, i) => i), colorscale: "Viridis" }, showlegend: false, hoverinfo: "skip" },
        { x: [0], y: [0], mode: "markers", marker: { size: 10, color: "#4ade80", symbol: "x" }, showlegend: false, hoverinfo: "skip" },
        { x: path.map((_, i) => i), y: L, mode: "lines", line: { color: "#f59e0b", width: 0.8 }, opacity: 0.35, xaxis: "x2", yaxis: "y2", showlegend: false, hoverinfo: "skip" },
        { x: path.map((_, i) => i), y: L.map((_, i) => { const a = Math.max(0, i - 24); let s = 0; for (let k = a; k <= i; k++) s += L[k]; return s / (i - a + 1); }), mode: "lines", line: { color: "#f59e0b", width: 2.4 }, xaxis: "x2", yaxis: "y2", showlegend: false, hovertemplate: "step %{x}: average loss %{y:.3g}<extra></extra>" },
      ], lay(t, { grid: { rows: 1, columns: 2, pattern: "independent" }, margin: { l: 50, r: 10, t: 24, b: 46 },
        xaxis: { range: [-3.2, 3.2], gridcolor: t.grid, zeroline: false, title: "weight 1" }, yaxis: { range: [-1.8, 1.8], gridcolor: t.grid, zeroline: false, title: "weight 2", scaleanchor: "x" },
        xaxis2: { range: [0, N], gridcolor: t.grid, title: "step" }, yaxis2: { type: "log", range: [-4, 1], gridcolor: t.grid, title: "loss" },
        annotations: [{ text: "path on the contours", x: 0.2, y: 1.08, xref: "paper", yref: "paper", showarrow: false }, { text: "loss, 25-step average", x: 0.8, y: 1.08, xref: "paper", yref: "paper", showarrow: false }] }), cfg);
      return L;
    }
    function run() {
      if (timer) clearInterval(timer);
      const r = rng(17); let x = [-2.6, 1.2]; const path = [x.slice()]; let t = 0;
      timer = setInterval(() => {
        for (let k = 0; k < 8 && t < N; k++, t++) { const eta = rates[mode](t); x = [x[0] - eta * (h[0] * x[0] + sig * gauss(r)), x[1] - eta * (h[1] * x[1] + sig * gauss(r))]; path.push(x.slice()); }
        const L = draw(path), tail = L.slice(-100), mean = tail.reduce((a, b) => a + b, 0) / tail.length;
        $("nbOut").innerHTML = `Step ${t}, learning rate ${rates[mode](Math.min(t, N - 1)).toPrecision(2)}. Average loss over the last 100 steps: <b>${mean.toExponential(1)}</b>.` + (t >= N ? { hi: " Fast at first, then stuck rattling around the minimum: the noise keeps kicking it out.", lo: " A small floor, but it took most of the run just to get there.", decay: " The best of both: fast while far away, then the steps shrink and the noise ball with them." }[mode] : "");
        if (t >= N) { clearInterval(timer); timer = null; }
      }, 30);
    }
    pills("data-nbm", (v) => { mode = v; });
    $("nbRun").addEventListener("click", run);
    draw([[-2.6, 1.2]]); redraws.push(() => draw([[-2.6, 1.2]]));
  })();

  /* ---------- 2. schedule explorer ---------- */
  (function () {
    if (!$("sxPlot")) return;
    let on = new Set(["step", "cosine", "warmcos", "wsd"]);
    const btns = [...document.querySelectorAll("[data-sxk]")];
    btns.forEach((b) => { b.classList.toggle("active", on.has(b.dataset.sxk)); b.addEventListener("click", () => { const k = b.dataset.sxk; on.has(k) ? on.delete(k) : on.add(k); b.classList.toggle("active", on.has(k)); draw(); }); });
    const w = $("sxW"), wv = $("sxWv"), f = $("sxF"), fv = $("sxFv");
    function draw() {
      const t = T(), n = 1000, warm = +w.value / 100, floor = +f.value / 100; wv.textContent = w.value + "%"; fv.textContent = f.value + "%";
      const xs = Array.from({ length: n }, (_, i) => i);
      Plotly.react("sxPlot", [...on].map((k) => ({ x: xs, y: xs.map((i) => sched(k, i, n, { warm, floor })), mode: "lines", name: NAME[k], line: { color: COL[k], width: 2.2 } })),
        lay(t, { margin: { l: 58, r: 12, t: 10, b: 90 }, xaxis: { title: "training step (of 1,000)", gridcolor: t.grid }, yaxis: { title: "learning rate ÷ peak rate", range: [0, 1.05], gridcolor: t.grid }, legend: { orientation: "h", y: -0.28 } }), cfg);
    }
    w.addEventListener("input", draw); f.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* ---------- 3. the lab: an MLP on spirals, trained live ---------- */
  (function () {
    if (!$("labRun")) return;
    // data: three interleaved spirals with noise
    function spirals(n, seed) { const r = rng(seed), X = [], Y = []; for (let i = 0; i < n; i++) { const c = i % 3, t = r(), a = 4 * t + (2 * Math.PI * c) / 3, rad = 0.15 + 0.85 * t; X.push([rad * Math.cos(a) + 0.07 * gauss(r), rad * Math.sin(a) + 0.07 * gauss(r)]); Y.push(c); } return [X, Y]; }
    const [Xtr, Ytr] = spirals(600, 1), [Xte, Yte] = spirals(900, 2);
    const H = 48;
    function initNet(seed) { const r = rng(seed), he = (fan) => Math.sqrt(2 / fan); const m = (o, i) => Float64Array.from({ length: o * i }, () => gauss(r) * he(i)); return { W1: m(H, 2), b1: new Float64Array(H), W2: m(H, H), b2: new Float64Array(H), W3: m(3, H), b3: new Float64Array(3) }; }
    function fwd(P, x) {
      const z1 = new Float64Array(H), a1 = new Float64Array(H), z2 = new Float64Array(H), a2 = new Float64Array(H), z3 = new Float64Array(3);
      for (let i = 0; i < H; i++) { z1[i] = P.b1[i] + P.W1[2 * i] * x[0] + P.W1[2 * i + 1] * x[1]; a1[i] = z1[i] > 0 ? z1[i] : 0; }
      for (let i = 0; i < H; i++) { let s = P.b2[i]; for (let j = 0; j < H; j++) s += P.W2[i * H + j] * a1[j]; z2[i] = s; a2[i] = s > 0 ? s : 0; }
      for (let i = 0; i < 3; i++) { let s = P.b3[i]; for (let j = 0; j < H; j++) s += P.W3[i * H + j] * a2[j]; z3[i] = s; }
      const m = Math.max(z3[0], z3[1], z3[2]), e = [0, 1, 2].map((i) => Math.exp(z3[i] - m)), se = e[0] + e[1] + e[2];
      return { a1, a2, z1, z2, p: e.map((v) => v / se) };
    }
    function grad(P, idx) {
      const G = {}; for (const k in P) G[k] = new Float64Array(P[k].length); let loss = 0;
      for (const n of idx) {
        const x = Xtr[n], y = Ytr[n], c = fwd(P, x); loss -= Math.log(c.p[y] + 1e-12);
        const d3 = c.p.map((v, i) => v - (i === y ? 1 : 0)), d2 = new Float64Array(H), d1 = new Float64Array(H);
        for (let i = 0; i < 3; i++) { G.b3[i] += d3[i]; for (let j = 0; j < H; j++) { G.W3[i * H + j] += d3[i] * c.a2[j]; d2[j] += d3[i] * P.W3[i * H + j]; } }
        for (let j = 0; j < H; j++) if (c.z2[j] <= 0) d2[j] = 0;
        for (let i = 0; i < H; i++) { if (!d2[i]) continue; G.b2[i] += d2[i]; for (let j = 0; j < H; j++) { G.W2[i * H + j] += d2[i] * c.a1[j]; d1[j] += d2[i] * P.W2[i * H + j]; } }
        for (let j = 0; j < H; j++) if (c.z1[j] <= 0) d1[j] = 0;
        for (let i = 0; i < H; i++) { G.b1[i] += d1[i]; G.W1[2 * i] += d1[i] * x[0]; G.W1[2 * i + 1] += d1[i] * x[1]; }
      }
      for (const k in G) for (let i = 0; i < G[k].length; i++) G[k][i] /= idx.length;
      return [G, loss / idx.length];
    }
    const acc = (P) => Xte.reduce((s, x, i) => { const p = fwd(P, x).p; return s + (p.indexOf(Math.max(...p)) === Yte[i] ? 1 : 0); }, 0) / Xte.length;
    let kind = "warmcos", peak = 0.3, runs = [], timer = null;
    const STEPS = 1500, BS = 32;
    function boundary(P) {
      const cv = $("labMap"), ctx = cv.getContext("2d"), S = 100; cv.width = S; cv.height = S; const id = ctx.createImageData(S, S), cc = [[56, 189, 248], [245, 158, 11], [74, 222, 128]];
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const x = [(j / S) * 2.4 - 1.2, 1.2 - (i / S) * 2.4], p = fwd(P, x).p, k = p.indexOf(Math.max(...p)), q = 4 * (i * S + j); id.data[q] = cc[k][0] * 0.55; id.data[q + 1] = cc[k][1] * 0.55; id.data[q + 2] = cc[k][2] * 0.55; id.data[q + 3] = 255; }
      ctx.putImageData(id, 0, 0);
      Xtr.forEach((x, n) => { if (n % 2) return; ctx.fillStyle = `rgb(${cc[Ytr[n]].join(",")})`; ctx.fillRect(((x[0] + 1.2) / 2.4) * S - 1, ((1.2 - x[1]) / 2.4) * S - 1, 2, 2); });
    }
    function plot(cur) {
      const t = T(), all = cur ? [...runs, cur] : runs, pal = ["#94a3b8", "#38bdf8", "#f59e0b", "#4ade80", "#f472b6", "#a78bfa"];
      const tr = [];
      all.forEach((r, k) => {
        const col = COL[r.kind] || pal[k % 6], bold = cur && k === all.length - 1;
        tr.push({ x: r.it.slice(), y: r.loss.slice(), mode: "lines", name: r.name, line: { color: col, width: bold ? 2.6 : 1.4 }, legendgroup: r.name });
        tr.push({ x: r.it.slice(), y: r.lr.slice(), mode: "lines", name: r.name, line: { color: col, width: 1.2, dash: "dot" }, xaxis: "x2", yaxis: "y2", showlegend: false, legendgroup: r.name });
      });
      Plotly.react("labPlot", tr, lay(t, { grid: { rows: 2, columns: 1, pattern: "independent", roworder: "top to bottom" }, margin: { l: 58, r: 12, t: 10, b: 100 }, legend: { orientation: "h", y: -0.2 },
        yaxis: { title: "training loss (smoothed)", type: "log", autorange: true, gridcolor: t.grid, domain: [0.38, 1] }, xaxis: { gridcolor: t.grid, showticklabels: false, range: [0, STEPS] },
        yaxis2: { title: "learning rate", autorange: true, rangemode: "tozero", gridcolor: t.grid, domain: [0, 0.3] }, xaxis2: { title: "step", gridcolor: t.grid, range: [0, STEPS] } }), cfg);
    }
    function run() {
      if (timer) clearInterval(timer);
      const P = initNet(5), V = {}; for (const k in P) V[k] = new Float64Array(P[k].length);
      const r = rng(99), cur = { kind, name: `${NAME[kind]}, peak ${peak}`, it: [], loss: [], lr: [] }; let t = 0, ema = null, dead = false;
      timer = setInterval(() => {
        for (let rep = 0; rep < 25 && t < STEPS; rep++, t++) {
          const idx = Array.from({ length: BS }, () => Math.floor(r() * Xtr.length)), [G, L] = grad(P, idx), eta = peak * sched(kind, t, STEPS, { warm: 0.05 });
          if (!isFinite(L)) { dead = true; t = STEPS; break; }
          for (const k in P) for (let i = 0; i < P[k].length; i++) { V[k][i] = 0.9 * V[k][i] + G[k][i]; P[k][i] -= eta * V[k][i]; }
          ema = ema === null ? L : 0.97 * ema + 0.03 * L;
          if (t % 10 === 0) { cur.it.push(t); cur.loss.push(Math.max(ema, 1e-4)); cur.lr.push(eta); }
        }
        plot(cur);
        if (t >= STEPS) {
          clearInterval(timer); timer = null;
          if (dead) { $("labOut").innerHTML = `<b>${cur.name}</b>: the loss became infinite: the updates overshot and the weights blew up. Lower the peak rate, or add warmup.`; cur.name += " (diverged)"; }
          else { const a = acc(P); cur.name += ` → ${(100 * a).toFixed(1)}%`; boundary(P); $("labOut").innerHTML = `<b>${NAME[kind]}</b>, peak ${peak}: final training loss ${ema.toFixed(3)}, test accuracy <b>${(100 * a).toFixed(1)}%</b> on 900 new points.`; }
          runs.push(cur); if (runs.length > 6) runs.shift(); plot();
        } else $("labOut").innerHTML = `Step ${t} of ${STEPS}…`;
      }, 20);
    }
    pills("data-labk", (v) => { kind = v; });
    pills("data-labp", (v) => { peak = +v; });
    $("labRun").addEventListener("click", run);
    $("labClear").addEventListener("click", () => { runs = []; Plotly.purge("labPlot"); $("labOut").textContent = ""; });
    const P0 = initNet(5); boundary(P0);
    redraws.push(() => runs.length && plot());
  })();
})();
