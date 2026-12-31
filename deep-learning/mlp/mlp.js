/* =========================================================
   FROM PERCEPTRON TO MLP: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 46, r: 12, t: 10, b: 42 }, legend: { orientation: "h", y: -0.18 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171" };
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    const u = Math.max(r(), 1e-12), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function onVisible(el, fn) {
    if (typeof IntersectionObserver === "undefined" || !el) return fn();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.3 });
    io.observe(el);
  }
  function player(btn, ms, tick, onStart) {
    if (!btn) return { stop() {}, start() {} };
    const label = btn.textContent;
    let id = null;
    // Pause keeps the place; finishing, or a setting changing (which calls
    // stop() from outside), means the next Play starts from the beginning
    let fresh = true;
    const halt = () => { if (id) clearTimeout(id); id = null; btn.textContent = label; btn.classList.remove("active"); };
    const stop = () => { halt(); fresh = true; };
    btn.addEventListener("click", () => {
      if (id) return halt(); // pause
      if (fresh && onStart) onStart();
      fresh = false;
      btn.textContent = "❚❚ Pause";
      btn.classList.add("active");
      // next frame only after this one has drawn, so frames never pile up
      const loop = () => { id = setTimeout(() => { if (!id) return; if (tick() === false) return stop(); requestAnimationFrame(() => { if (id) loop(); }); }, ms); };
      id = -1;
      loop();
    });
    // touching any other control in this figure while it plays stops it
    const box = btn.closest(".viz-box");
    if (box) {
      const interrupt = (e) => {
        if (!id || btn.contains(e.target)) return;
        if (e.target.closest && e.target.closest("input, select, button")) stop();
      };
      box.addEventListener("pointerdown", interrupt, true);
      box.addEventListener("input", interrupt, true);
    }
    return { stop, start() { if (!id) btn.click(); }, resume() { fresh = false; } };
  }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const sig = (z) => 1 / (1 + Math.exp(-z));
  const COL0 = () => C.blue, COL1 = () => PT().amber;
  const regionScale = () => [[0, "rgba(56,189,248,0.42)"], [0.5, "rgba(128,128,128,0)"], [1, hexA(PT().amber, 0.42)]];
  function hexA(hex, a) {
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  /* =========================================================
     A TINY MLP: forward pass, backpropagation and Adam
     (the maths of the backward pass is the Backpropagation chapter)
  ========================================================= */
  const ACT = {
    tanh: { f: Math.tanh, d: (z, h) => 1 - h * h },
    relu: { f: (z) => (z > 0 ? z : 0), d: (z) => (z > 0 ? 1 : 0) },
    identity: { f: (z) => z, d: () => 1 },
  };
  function makeNet(sizes, act, seed) {
    const r = rng(seed), W = [], b = [], mW = [], vW = [], mb = [], vb = [];
    for (let l = 1; l < sizes.length; l++) {
      const n = sizes[l], m = sizes[l - 1], s = act === "relu" ? Math.sqrt(2 / m) : Math.sqrt(1 / m);
      W.push(Array.from({ length: n }, () => Float64Array.from({ length: m }, () => gauss(r) * s)));
      b.push(new Float64Array(n).fill(act === "relu" ? 0.05 : 0));
      mW.push(W[W.length - 1].map((row) => new Float64Array(row.length)));
      vW.push(W[W.length - 1].map((row) => new Float64Array(row.length)));
      mb.push(new Float64Array(n)); vb.push(new Float64Array(n));
    }
    return { sizes, act, W, b, mW, vW, mb, vb, t: 0 };
  }
  function forward(net, x) {
    const hs = [x], zs = [], L = net.W.length, A = ACT[net.act];
    for (let l = 0; l < L; l++) {
      const W = net.W[l], b = net.b[l], h = hs[l], z = new Float64Array(W.length), o = new Float64Array(W.length);
      for (let j = 0; j < W.length; j++) {
        let s = b[j];
        const row = W[j];
        for (let i = 0; i < row.length; i++) s += row[i] * h[i];
        z[j] = s;
        o[j] = l === L - 1 ? sig(s) : A.f(s);
      }
      zs.push(z); hs.push(o);
    }
    return { hs, zs };
  }
  const predict = (net, x) => forward(net, x).hs[net.W.length][0];
  // one full-batch step of gradient descent with Adam; returns the mean loss
  function trainStep(net, X, Y, lr) {
    const L = net.W.length, A = ACT[net.act], N = X.length;
    const gW = net.W.map((W) => W.map((row) => new Float64Array(row.length)));
    const gb = net.b.map((b) => new Float64Array(b.length));
    let loss = 0;
    for (let n = 0; n < N; n++) {
      const { hs, zs } = forward(net, X[n]), p = hs[L][0], y = Y[n];
      loss -= y * Math.log(Math.max(p, 1e-12)) + (1 - y) * Math.log(Math.max(1 - p, 1e-12));
      let delta = new Float64Array([p - y]); // cross-entropy + sigmoid: dLoss/dz = p − y
      for (let l = L - 1; l >= 0; l--) {
        const W = net.W[l], h = hs[l];
        for (let j = 0; j < W.length; j++) {
          gb[l][j] += delta[j];
          for (let i = 0; i < h.length; i++) gW[l][j][i] += delta[j] * h[i];
        }
        if (l === 0) break;
        const prev = new Float64Array(h.length);
        for (let i = 0; i < h.length; i++) {
          let s = 0;
          for (let j = 0; j < W.length; j++) s += W[j][i] * delta[j];
          prev[i] = s * A.d(zs[l - 1][i], h[i]);
        }
        delta = prev;
      }
    }
    net.t++;
    const b1 = 0.9, b2 = 0.999, eps = 1e-8, c1 = 1 - b1 ** net.t, c2 = 1 - b2 ** net.t;
    const upd = (P, G, M, V, k) => {
      const g = G[k] / N;
      M[k] = b1 * M[k] + (1 - b1) * g;
      V[k] = b2 * V[k] + (1 - b2) * g * g;
      P[k] -= (lr * (M[k] / c1)) / (Math.sqrt(V[k] / c2) + eps);
    };
    for (let l = 0; l < L; l++) {
      for (let j = 0; j < net.W[l].length; j++) {
        for (let i = 0; i < net.W[l][j].length; i++) upd(net.W[l][j], gW[l][j], net.mW[l][j], net.vW[l][j], i);
        upd(net.b[l], gb[l], net.mb[l], net.vb[l], j);
      }
    }
    return loss / N;
  }
  const accuracy = (net, X, Y) => X.filter((x, i) => (predict(net, x) > 0.5 ? 1 : 0) === Y[i]).length / X.length;
  const paramCount = (sizes) => sizes.slice(1).reduce((s, n, i) => s + n * (sizes[i] + 1), 0);

  /* ---------- datasets (labels 0 / 1) ---------- */
  function makeData(kind, seed, n = 200) {
    const r = rng(seed), X = [], Y = [];
    for (let i = 0; i < n; i++) {
      let x, y, c;
      if (kind === "xor") {
        const sx = r() < 0.5 ? -1 : 1, sy = r() < 0.5 ? -1 : 1;
        x = sx + gauss(r) * 0.35; y = sy + gauss(r) * 0.35; c = sx * sy < 0 ? 1 : 0;
      } else if (kind === "circles") {
        c = i % 2; const rad = c ? 0.6 + gauss(r) * 0.12 : 1.45 + gauss(r) * 0.15, a = r() * 2 * Math.PI;
        x = rad * Math.cos(a); y = rad * Math.sin(a);
      } else if (kind === "moons") {
        c = i % 2; const a = r() * Math.PI;
        x = c ? 1 - Math.cos(a) - 0.5 : Math.cos(a) - 0.5; y = c ? 0.5 - Math.sin(a) + 0.15 : Math.sin(a) - 0.25;
        x = x * 1.25 + gauss(r) * 0.12; y = y * 1.25 + gauss(r) * 0.12;
      } else {
        c = i % 2; const t = Math.floor(i / 2) / (n / 2), a = 0.6 + t * 2.4 * Math.PI + (c ? Math.PI : 0);
        const rad = 0.2 + t * 1.9;
        x = rad * Math.cos(a) + gauss(r) * 0.07; y = rad * Math.sin(a) + gauss(r) * 0.07;
      }
      X.push([x, y]); Y.push(c);
    }
    return { X, Y };
  }
  const pointTraces = (D, extra = {}) => [0, 1].map((c) => ({
    x: D.X.filter((_, i) => D.Y[i] === c).map((p) => p[0]),
    y: D.X.filter((_, i) => D.Y[i] === c).map((p) => p[1]),
    mode: "markers", name: `class ${c}`, hoverinfo: "skip",
    marker: Object.assign({ size: 6, color: c ? COL1() : COL0(), line: { color: PT().bg, width: 0.6 } }, extra),
  }));
  function regionTrace(net, R, n = 46) {
    const g = linspace(-R, R, n);
    return { type: "heatmap", x: g, y: g, z: g.map((yy) => g.map((xx) => predict(net, [xx, yy]))), zmin: 0, zmax: 1, colorscale: regionScale(), showscale: false, hoverinfo: "skip", zsmooth: "best" };
  }

  /* =========================================================
     1. XOR BY HAND: OR + NAND, then AND
  ========================================================= */
  (function () {
    if (!$("xorIn")) return;
    const b1S = $("xb1"), b2S = $("xb2");
    let act = "step";
    const PTS = [[0, 0, 0], [0, 1, 1], [1, 0, 1], [1, 1, 0]];
    const f = (z) => (act === "step" ? (z > 0 ? 1 : 0) : sig(6 * z));
    const hid = (x1, x2) => [f(x1 + x2 + +b1S.value), f(-x1 - x2 + +b2S.value)];
    const out = (h) => f(h[0] + h[1] - 1.5);
    function draw() {
      const t = PT(), b1 = +b1S.value, b2 = +b2S.value;
      $("xb1Val").textContent = b1.toFixed(2);
      $("xb2Val").textContent = b2.toFixed(2);
      const g = linspace(-0.5, 1.5, 81);
      const ln = (c, col, nm) => ({ x: [-0.5, 1.5], y: [c + 0.5, c - 1.5], mode: "lines", name: nm, line: { color: col, width: 2.5 }, hoverinfo: "skip" });
      const pts = (xy, isIn) => [0, 1].map((c) => ({
        x: PTS.filter((p) => p[2] === c).map((p) => (isIn ? p[0] : xy(p)[0])),
        y: PTS.filter((p) => p[2] === c).map((p) => (isIn ? p[1] : xy(p)[1])),
        mode: "markers", name: `XOR = ${c}`, hoverinfo: "skip", showlegend: isIn,
        marker: { size: 15, color: c ? t.amber : C.blue, line: { color: t.fg, width: 1.5 } },
      }));
      Plotly.react("xorIn", [
        { type: "heatmap", x: g, y: g, z: g.map((yy) => g.map((xx) => out(hid(xx, yy)))), zmin: 0, zmax: 1, colorscale: regionScale(), showscale: false, hoverinfo: "skip", zsmooth: "best" },
        ln(-b1, C.green, "OR neuron's line (h₁)"), ln(b2, C.purple, "NAND neuron's line (h₂)"),
        ...pts(null, true),
      ], lay(t, {
        xaxis: { title: "x₁", range: [-0.5, 1.5], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "x₂", range: [-0.5, 1.5], scaleanchor: "x", gridcolor: t.grid, zeroline: false },
      }), cfg);
      // hidden space: where each input lands; points that land on the same
      // spot are nudged apart so both stay visible
      const H = PTS.map((p) => hid(p[0], p[1]));
      const hg = linspace(-0.25, 1.25, 61);
      Plotly.react("xorHid", [
        { type: "heatmap", x: hg, y: hg, z: hg.map((yy) => hg.map((xx) => out([xx, yy]))), zmin: 0, zmax: 1, colorscale: regionScale(), showscale: false, hoverinfo: "skip", zsmooth: "best" },
        { x: [-0.25, 1.25], y: [1.75, 0.25], mode: "lines", name: "output neuron's line h₁ + h₂ = 1.5", line: { color: t.fg, width: 2, dash: "dash" }, hoverinfo: "skip" },
        ...pts((p) => { const i = PTS.indexOf(p), h = H[i], k = i === 2 ? 0.05 : i === 1 ? -0.05 : 0; return [h[0] + k, h[1] - k]; }, false),
      ], lay(t, {
        xaxis: { title: "h₁ (OR)", range: [-0.25, 1.25], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "h₂ (NAND)", range: [-0.25, 1.25], scaleanchor: "x", gridcolor: t.grid, zeroline: false },
      }), cfg);
      const rows = PTS.map((p, i) => {
        const y = out(H[i]), ok = (y > 0.5 ? 1 : 0) === p[2];
        return `(${p[0]},${p[1]}) → h = (${H[i][0].toFixed(2)}, ${H[i][1].toFixed(2)}) → ŷ = ${y.toFixed(2)} ${ok ? "✓" : "✗"}`;
      });
      const all = PTS.every((p, i) => (out(H[i]) > 0.5 ? 1 : 0) === p[2]);
      $("xorOut").innerHTML = rows.join("<br>") + `<br><b>${all ? "XOR solved: all four correct" : "Not XOR yet: a line has moved past a point"}</b>`;
    }
    [b1S, b2S].forEach((s) => s.addEventListener("input", draw));
    pillGroup("xact", (v) => { act = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. WITHOUT A NON-LINEARITY, LAYERS COLLAPSE
  ========================================================= */
  (function () {
    if (!$("linPlot")) return;
    const D = makeData("xor", 11);
    const cache = {};
    let act = "relu";
    function trained(a) {
      if (cache[a]) return cache[a];
      const net = makeNet([2, 8, 1], a, 5);
      let loss = 0;
      for (let s = 0; s < 700; s++) loss = trainStep(net, D.X, D.Y, 0.05);
      return (cache[a] = { net, loss, acc: accuracy(net, D.X, D.Y) });
    }
    function draw() {
      const t = PT(), m = trained(act);
      Plotly.react("linPlot", [regionTrace(m.net, 2.4), ...pointTraces(D)], lay(t, {
        xaxis: { title: "x₁", range: [-2.4, 2.4], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "x₂", range: [-2.4, 2.4], scaleanchor: "x", gridcolor: t.grid, zeroline: false },
      }), cfg);
      $("linOut").textContent = act === "identity"
        ? `No activation: training accuracy ${(100 * m.acc).toFixed(0)}%. Eight hidden units, but the whole network is still one straight line, so at least one corner cluster is always on the wrong side.`
        : `${act === "relu" ? "ReLU" : "tanh"}: training accuracy ${(100 * m.acc).toFixed(0)}%. The bent boundary wraps around the clusters.`;
    }
    pillGroup("linact", (v) => { act = v; draw(); });
    window.onRetheme.push(draw);
    onVisible($("linPlot"), draw);
  })();

  /* =========================================================
     3. A HIDDEN LAYER BENDS SPACE
  ========================================================= */
  (function () {
    if (!$("warpPlot")) return;
    const tS = $("wpT");
    const D = makeData("moons", 5, 160);
    // weights of a 2-2-1 tanh network trained on these points (stopped as
    // soon as it separated them, so the weights stay moderate)
    const W = [[5.519, 3.539], [0.717, -0.506]], b = [-0.796, 0.148], W2 = [-3.752, 7.227], b2 = -0.269;
    const hmap = (x, y) => [Math.tanh(W[0][0] * x + W[0][1] * y + b[0]), Math.tanh(W[1][0] * x + W[1][1] * y + b[1])];
    function draw() {
      const t = PT(), s = +tS.value;
      $("wpTVal").textContent = s.toFixed(2);
      const mv = (x, y) => { const h = hmap(x, y); return [(1 - s) * x + s * h[0], (1 - s) * y + s * h[1]]; };
      const gx = [], gy = [];
      const ticks = linspace(-2, 2, 11), fine = linspace(-2, 2, 80);
      ticks.forEach((c) => {
        fine.forEach((u) => { const p = mv(c, u); gx.push(p[0]); gy.push(p[1]); }); gx.push(null); gy.push(null);
        fine.forEach((u) => { const p = mv(u, c); gx.push(p[0]); gy.push(p[1]); }); gx.push(null); gy.push(null);
      });
      const tr = [{ x: gx, y: gy, mode: "lines", name: "grid lines", line: { color: t.zero, width: 1 }, hoverinfo: "skip" }];
      [0, 1].forEach((c) => {
        const q = D.X.filter((_, i) => D.Y[i] === c).map((p) => mv(p[0], p[1]));
        tr.push({ x: q.map((p) => p[0]), y: q.map((p) => p[1]), mode: "markers", name: `class ${c}`, hoverinfo: "skip", marker: { size: 7, color: c ? t.amber : C.blue, line: { color: t.bg, width: 0.6 } } });
      });
      // the output neuron's boundary in hidden space: W2 · h + b2 = 0
      const hx = [-1.15, 1.15];
      tr.push({ x: hx, y: hx.map((v) => -(W2[0] * v + b2) / W2[1]), mode: "lines", name: "output neuron's straight line", opacity: Math.max(0, (s - 0.6) / 0.4), line: { color: C.green, width: 2.5, dash: "dash" }, hoverinfo: "skip" });
      Plotly.react("warpPlot", tr, lay(t, {
        xaxis: { title: s < 0.5 ? "x₁" : "h₁", range: [-2.1, 2.1], gridcolor: t.grid, zeroline: false },
        yaxis: { title: s < 0.5 ? "x₂" : "h₂", range: [-2.1, 2.1], scaleanchor: "x", gridcolor: t.grid, zeroline: false },
      }), cfg);
    }
    tS.addEventListener("input", draw);
    let dir = 1;
    const pl = player($("wpPlay"), 30, () => {
      const v = +tS.value + 0.015 * dir;
      tS.value = Math.min(1, Math.max(0, v)); draw();
      if (v >= 1 || v <= 0) return false;
    }, () => { dir = +tS.value >= 1 ? -1 : 1; });
    window.onRetheme.push(draw);
    draw();
    onVisible($("warpPlot"), () => { if (!reduceMotion) pl.start(); });
  })();

  /* =========================================================
     4. UNIVERSAL APPROXIMATION: BUMPS FROM PAIRS OF NEURONS
  ========================================================= */
  (function () {
    if (!$("uaPlot")) return;
    const nS = $("uaN"), kS = $("uaK");
    const f = (x) => 0.55 * Math.sin(2 * Math.PI * x) + 0.25 * Math.sin(6 * Math.PI * x) + 0.4 * x;
    const xs = linspace(0, 1, 400);
    function draw() {
      const t = PT(), m = +nS.value / 2, k = 10 ** +kS.value * m * 4;
      $("uaNVal").textContent = `${2 * m} (${m} bump${m === 1 ? "" : "s"})`;
      $("uaKVal").textContent = k < 100 ? k.toFixed(0) : k.toExponential(1);
      const a = linspace(0, 1, m + 1), cj = a.slice(0, m).map((v, j) => (v + a[j + 1]) / 2);
      // the first and last bumps reach past the ends, so they are full height on [0, 1]
      a[0] = -1; a[m] = 2;
      const bump = (x, j) => sig(k * (x - a[j])) - sig(k * (x - a[j + 1]));
      const g = xs.map((x) => cj.reduce((s, c, j) => s + f(c) * bump(x, j), 0));
      const tr = [];
      if (m <= 12) cj.forEach((c, j) => tr.push({ x: xs, y: xs.map((x) => f(c) * bump(x, j)), mode: "lines", showlegend: j === 0, name: "one bump (2 hidden units)", line: { color: C.purple, width: 1 }, opacity: 0.55, hoverinfo: "skip" }));
      tr.push({ x: xs, y: xs.map(f), mode: "lines", name: "target f(x)", line: { color: t.fg, width: 2, dash: "dash" }, hoverinfo: "skip" });
      tr.push({ x: xs, y: g, mode: "lines", name: "network output g(x)", line: { color: t.amber, width: 3 }, hoverinfo: "skip" });
      Plotly.react("uaPlot", tr, lay(t, { xaxis: { title: "x", range: [0, 1], gridcolor: t.grid }, yaxis: { range: [-1, 1.3], gridcolor: t.grid } }), cfg);
      const err = Math.max(...xs.map((x, i) => Math.abs(g[i] - f(x))));
      $("uaOut").textContent = `largest gap between g and f: ${err.toFixed(3)} with ${2 * m} hidden units`;
    }
    [nS, kS].forEach((s) => s.addEventListener("input", draw));
    const pl = player($("uaPlay"), 260, () => { if (+nS.value >= 80) return false; nS.value = +nS.value + 2; draw(); }, () => { nS.value = 2; draw(); });
    window.onRetheme.push(draw);
    draw();
    void pl;
  })();

  /* =========================================================
     5. DEPTH: COMPOSING THE TENT FUNCTION
  ========================================================= */
  (function () {
    if (!$("depthPlot")) return;
    const lS = $("dpL");
    const relu = (z) => (z > 0 ? z : 0);
    const tent = (x) => 2 * relu(x) - 4 * relu(x - 0.5);
    const xs = linspace(0, 1, 2049);
    function draw() {
      const t = PT(), L = +lS.value;
      $("dpLVal").textContent = L;
      const tr = [];
      for (let l = 1; l <= L; l++) {
        const ys = xs.map((x) => { let v = x; for (let k = 0; k < l; k++) v = tent(v); return v; });
        const last = l === L;
        tr.push({ x: xs, y: ys, mode: "lines", name: last ? `after ${L} layer${L > 1 ? "s" : ""}` : `after ${l}`, showlegend: last || l === 1, line: { color: last ? t.amber : C.blue, width: last ? 2.5 : 1 }, opacity: last ? 1 : 0.25, hoverinfo: "skip" });
      }
      Plotly.react("depthPlot", tr, lay(t, { xaxis: { title: "x", range: [0, 1], gridcolor: t.grid }, yaxis: { range: [-0.05, 1.1], gridcolor: t.grid } }), cfg);
      $("dpOut").textContent = `${L} layer${L > 1 ? "s" : ""} × 2 ReLUs = ${2 * L} hidden units → ${2 ** (L - 1)} teeth, ${2 ** L} linear pieces. A single hidden layer would need at least ${2 ** L - 1} ReLUs for that many pieces.`;
    }
    lS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. WATCH A NETWORK LEARN
  ========================================================= */
  (function () {
    if (!$("trPlot")) return;
    const hS = $("trH");
    let kind = "xor", layers = 1, act = "tanh", seed = 1, D = makeData("xor", 3), net, losses, steps;
    const R = () => (kind === "spiral" ? 2.3 : kind === "circles" ? 2.1 : 2.4);
    function sizes() { const h = +hS.value; return layers === 2 ? [2, h, h, 1] : [2, h, 1]; }
    function rebuild() {
      net = makeNet(sizes(), act, seed); losses = []; steps = 0;
      $("trHVal").textContent = hS.value;
      draw();
    }
    function draw() {
      const t = PT(), r = R();
      Plotly.react("trPlot", [regionTrace(net, r, 40), ...pointTraces(D)], lay(t, {
        xaxis: { title: "x₁", range: [-r, r], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "x₂", range: [-r, r], scaleanchor: "x", gridcolor: t.grid, zeroline: false },
      }), cfg);
      Plotly.react("trLoss", [{ x: losses.map((_, i) => (i + 1) * 5), y: losses, mode: "lines", name: "training loss (cross-entropy)", line: { color: t.amber, width: 2.5 }, hoverinfo: "skip" }], lay(t, {
        xaxis: { title: "training steps", range: [0, Math.max(500, steps)], gridcolor: t.grid },
        yaxis: { title: "loss", range: [0, 0.8], gridcolor: t.grid },
      }), cfg);
      const acc = accuracy(net, D.X, D.Y);
      $("trOut").textContent = `${sizes().join("-")} network, ${paramCount(sizes())} parameters · step ${steps} · loss ${losses.length ? losses[losses.length - 1].toFixed(3) : "–"} · training accuracy ${(100 * acc).toFixed(0)}%`;
    }
    const pl = player($("trPlay"), 16, () => {
      let l = 0;
      for (let k = 0; k < 5; k++) l = trainStep(net, D.X, D.Y, 0.012);
      steps += 5; losses.push(l);
      draw();
      if (steps >= 3000 || l < 0.02) return false;
    }, () => { if (steps >= 3000 || (losses.length && losses[losses.length - 1] < 0.02)) rebuild(); });
    pillGroup("trd", (v) => { kind = v; D = makeData(v, 3); rebuild(); });
    pillGroup("trl", (v) => { layers = +v; rebuild(); });
    pillGroup("tra", (v) => { act = v; rebuild(); });
    hS.addEventListener("input", rebuild);
    $("trReset").addEventListener("click", () => { seed++; rebuild(); });
    window.onRetheme.push(draw);
    rebuild();
    onVisible($("trPlot"), () => { if (!reduceMotion) pl.start(); });
  })();
})();
