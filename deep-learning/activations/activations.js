/* =========================================================
   ACTIVATION FUNCTIONS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 50, r: 12, t: 10, b: 42 }, legend: { orientation: "h", y: -0.18 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6" };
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
    return { stop, start() { if (!id) btn.click(); } };
  }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }

  /* ---------- the activation functions and their derivatives ---------- */
  const sig = (z) => 1 / (1 + Math.exp(-z));
  // standard normal CDF, via an accurate erf approximation (max error ~1e-7)
  function erf(x) {
    const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return s * y;
  }
  const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
  const phi = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
  const SELU_L = 1.0507009873554805, SELU_A = 1.6732632423543772;
  // f(z, p), d(z, f, p): p is the function's parameter (α or β) where it has one
  const AF = {
    sigmoid: { name: "sigmoid", f: (z) => sig(z), d: (z, h) => h * (1 - h) },
    tanh: { name: "tanh", f: Math.tanh, d: (z, h) => 1 - h * h },
    relu: { name: "ReLU", f: (z) => (z > 0 ? z : 0), d: (z) => (z > 0 ? 1 : 0) },
    leaky: { name: "leaky ReLU", p: ["α", 0, 0.5, 0.1], f: (z, p) => (z > 0 ? z : p * z), d: (z, h, p) => (z > 0 ? 1 : p) },
    elu: { name: "ELU", p: ["α", 0.1, 2, 1], f: (z, p) => (z > 0 ? z : p * (Math.exp(z) - 1)), d: (z, h, p) => (z > 0 ? 1 : h + p) },
    selu: { name: "SELU", f: (z) => SELU_L * (z > 0 ? z : SELU_A * (Math.exp(z) - 1)), d: (z) => (z > 0 ? SELU_L : SELU_L * SELU_A * Math.exp(z)) },
    softplus: { name: "softplus", f: (z) => (z > 30 ? z : Math.log1p(Math.exp(z))), d: (z) => sig(z) },
    gelu: { name: "GELU", f: (z) => z * Phi(z), d: (z) => Phi(z) + z * phi(z) },
    swish: { name: "Swish", p: ["β", 0, 10, 1], f: (z, p) => z * sig(p * z), d: (z, h, p) => { const s = sig(p * z); return s + p * z * s * (1 - s); } },
  };

  /* =========================================================
     1. EXPLORER: each activation and its slope
  ========================================================= */
  (function () {
    if (!$("afFun")) return;
    const pS = $("afP");
    let key = "sigmoid";
    const xs = linspace(-5, 5, 401);
    function setParam() {
      const A = AF[key];
      $("afPWrap").hidden = !A.p;
      if (A.p) { $("afPName").textContent = A.p[0]; pS.min = A.p[1]; pS.max = A.p[2]; pS.value = A.p[3]; pS.step = A.p[2] > 3 ? 0.1 : 0.01; }
    }
    function draw() {
      const t = PT(), A = AF[key], p = A.p ? +pS.value : 0;
      if (A.p) $("afPVal").textContent = p.toFixed(2);
      const f = xs.map((z) => A.f(z, p)), d = xs.map((z, i) => A.d(z, f[i], p));
      const others = Object.keys(AF).filter((k) => k !== key);
      const ghost = (k, der) => ({ x: xs, y: xs.map((z) => { const B = AF[k], q = B.p ? B.p[3] : 0, h = B.f(z, q); return der ? B.d(z, h, q) : h; }), mode: "lines", showlegend: false, hoverinfo: "skip", line: { color: t.zero, width: 1 }, opacity: 0.35 });
      Plotly.react("afFun", [...others.map((k) => ghost(k, false)), { x: xs, y: f, mode: "lines", name: `${A.name}(z)`, line: { color: t.amber, width: 3.5 } }], lay(t, {
        xaxis: { title: "z (pre-activation)", range: [-5, 5], gridcolor: t.grid }, yaxis: { title: "a(z)", range: [-2, 3], gridcolor: t.grid },
      }), cfg);
      Plotly.react("afDer", [...others.map((k) => ghost(k, true)), { x: xs, y: d, mode: "lines", name: `slope a′(z)`, line: { color: C.blue, width: 3.5 } },
        { x: [-5, 5], y: [1, 1], mode: "lines", name: "slope 1", line: { color: C.green, width: 1.5, dash: "dash" }, hoverinfo: "skip" }], lay(t, {
        xaxis: { title: "z", range: [-5, 5], gridcolor: t.grid }, yaxis: { title: "a′(z)", range: [-0.3, 1.9], gridcolor: t.grid },
      }), cfg);
      const at = (z) => A.d(z, A.f(z, p), p);
      const mx = Math.max(...d), mn = Math.min(...d);
      const meanOut = (() => { const r = rng(3); let s = 0; for (let i = 0; i < 4000; i++) s += A.f(gauss(r), p); return s / 4000; })();
      $("afOut").textContent = `largest slope ${mx.toFixed(3)} · slope at z = 3: ${at(3).toFixed(3)}, at z = −3: ${at(-3).toFixed(3)} · average output when z ~ N(0, 1): ${meanOut.toFixed(3)}${mn < 0 ? ` · the slope goes negative (down to ${mn.toFixed(3)})` : ""}`;
    }
    pS.addEventListener("input", draw);
    pillGroup("af", (v) => { key = v; setParam(); draw(); });
    window.onRetheme.push(draw);
    setParam();
    draw();
  })();

  /* =========================================================
     A SMALL DEEP NETWORK: forward pass, backpropagation, Adam
     (the backward pass is derived in the Backpropagation chapter)
  ========================================================= */
  function makeNet(sizes, act, seed) {
    const r = rng(seed), W = [], b = [], mW = [], vW = [], mb = [], vb = [];
    // standard initialization per activation: variance 2/fan-in for the ReLU
    // family, 1/fan-in otherwise (the Initialization chapter explains why)
    const gain = act === "relu" || act === "leaky" ? 2 : 1;
    for (let l = 1; l < sizes.length; l++) {
      const n = sizes[l], m = sizes[l - 1], s = Math.sqrt(gain / m);
      W.push(Array.from({ length: n }, () => Float64Array.from({ length: m }, () => gauss(r) * s)));
      b.push(new Float64Array(n));
      mW.push(W[W.length - 1].map((row) => new Float64Array(row.length)));
      vW.push(W[W.length - 1].map((row) => new Float64Array(row.length)));
      mb.push(new Float64Array(n)); vb.push(new Float64Array(n));
    }
    return { sizes, act, p: act === "leaky" ? 0.05 : 0, W, b, mW, vW, mb, vb, t: 0 };
  }
  function forward(net, x) {
    const hs = [x], zs = [], L = net.W.length, A = AF[net.act];
    for (let l = 0; l < L; l++) {
      const W = net.W[l], b = net.b[l], h = hs[l], z = new Float64Array(W.length), o = new Float64Array(W.length);
      for (let j = 0; j < W.length; j++) {
        let s = b[j];
        const row = W[j];
        for (let i = 0; i < row.length; i++) s += row[i] * h[i];
        z[j] = s;
        o[j] = l === L - 1 ? sig(s) : A.f(s, net.p);
      }
      zs.push(z); hs.push(o);
    }
    return { hs, zs };
  }
  const predict = (net, x) => forward(net, x).hs[net.W.length][0];
  // gradients of the mean cross-entropy; returns {gW, gb, loss}
  function grads(net, X, Y) {
    const L = net.W.length, A = AF[net.act], N = X.length;
    const gW = net.W.map((W) => W.map((row) => new Float64Array(row.length)));
    const gb = net.b.map((b) => new Float64Array(b.length));
    let loss = 0;
    for (let n = 0; n < N; n++) {
      const { hs, zs } = forward(net, X[n]), p = hs[L][0], y = Y[n];
      loss -= y * Math.log(Math.max(p, 1e-12)) + (1 - y) * Math.log(Math.max(1 - p, 1e-12));
      let delta = new Float64Array([p - y]);
      for (let l = L - 1; l >= 0; l--) {
        const W = net.W[l], h = hs[l];
        for (let j = 0; j < W.length; j++) {
          gb[l][j] += delta[j] / N;
          for (let i = 0; i < h.length; i++) gW[l][j][i] += (delta[j] * h[i]) / N;
        }
        if (l === 0) break;
        const prev = new Float64Array(h.length);
        for (let i = 0; i < h.length; i++) {
          let s = 0;
          for (let j = 0; j < W.length; j++) s += W[j][i] * delta[j];
          prev[i] = s * A.d(zs[l - 1][i], h[i], net.p);
        }
        delta = prev;
      }
    }
    return { gW, gb, loss: loss / N };
  }
  function adam(net, g, lr) {
    net.t++;
    const b1 = 0.9, b2 = 0.999, eps = 1e-8, c1 = 1 - b1 ** net.t, c2 = 1 - b2 ** net.t;
    const upd = (P, G, M, V, k) => {
      M[k] = b1 * M[k] + (1 - b1) * G[k];
      V[k] = b2 * V[k] + (1 - b2) * G[k] * G[k];
      P[k] -= (lr * (M[k] / c1)) / (Math.sqrt(V[k] / c2) + eps);
    };
    for (let l = 0; l < net.W.length; l++)
      for (let j = 0; j < net.W[l].length; j++) {
        for (let i = 0; i < net.W[l][j].length; i++) upd(net.W[l][j], g.gW[l][j], net.mW[l][j], net.vW[l][j], i);
        upd(net.b[l], g.gb[l], net.mb[l], net.vb[l], j);
      }
  }
  const accuracy = (net, X, Y) => X.filter((x, i) => (predict(net, x) > 0.5 ? 1 : 0) === Y[i]).length / X.length;
  function makeData(kind, seed, n = 200) {
    const r = rng(seed), X = [], Y = [];
    for (let i = 0; i < n; i++) {
      let x, y, c;
      if (kind === "moons") {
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

  /* =========================================================
     2. VANISHING GRADIENTS THROUGH DEPTH
  ========================================================= */
  (function () {
    if (!$("vgPlot")) return;
    const lS = $("vgL");
    let act = "sigmoid";
    const r = rng(9), X = Array.from({ length: 48 }, () => [gauss(r), gauss(r)]), Y = X.map((x) => (x[0] * x[1] > 0 ? 1 : 0));
    function draw() {
      const t = PT(), L = +lS.value;
      $("vgLVal").textContent = L;
      const sizes = [2, ...Array(L).fill(32), 1];
      // average over a few random networks so the picture is not one lucky draw
      const norms = Array(L + 1).fill(0), R = 3;
      for (let s = 0; s < R; s++) {
        const g = grads(makeNet(sizes, act, 100 + s), X, Y).gW;
        g.forEach((Wl, l) => { let q = 0; Wl.forEach((row) => row.forEach((v) => (q += v * v))); norms[l] += Math.sqrt(q) / R; });
      }
      const hid = norms.slice(0, L); // hidden layers 1..L (skip the output layer)
      Plotly.react("vgPlot", [{ type: "bar", x: hid.map((_, i) => i + 1), y: hid, marker: { color: hid.map((v) => (v < hid[L - 1] * 1e-3 ? C.red : t.amber)) }, hovertemplate: "layer %{x}: %{y:.2e}<extra></extra>", name: "gradient size" }], lay(t, {
        showlegend: false, xaxis: { title: "hidden layer (1 = nearest the input)", dtick: L > 15 ? 5 : 1, gridcolor: t.grid },
        yaxis: { title: "size of the gradient on that layer's weights", type: "log", gridcolor: t.grid, exponentformat: "power" },
      }), cfg);
      const ratio = hid[0] / hid[L - 1];
      $("vgOut").textContent = `${AF[act].name}, ${L} layers: the first hidden layer's gradient is ${ratio < 1 ? `${1 / ratio >= 1000 ? (1 / ratio).toExponential(1).replace("e+", " × 10^") : (1 / ratio).toFixed(1)} times smaller` : `${ratio.toFixed(1)} times larger`} than the last one's.${act === "sigmoid" && L >= 8 ? " The early layers would barely learn." : ""}`;
    }
    lS.addEventListener("input", draw);
    pillGroup("vg", (v) => { act = v; draw(); });
    window.onRetheme.push(draw);
    onVisible($("vgPlot"), draw);
  })();

  /* =========================================================
     3. DYING ReLU UNITS
  ========================================================= */
  (function () {
    if (!$("drPlot")) return;
    const lrS = $("drLR");
    let act = "relu", seed = 1;
    const D = makeData("moons", 5, 160);
    // mini-batch gradient descent (8 points per step) for some epochs
    function epochs(net, lr, n, r) {
      for (let ep = 0; ep < n; ep++) {
        const idx = [...Array(D.X.length).keys()].sort(() => r() - 0.5);
        for (let s = 0; s < idx.length; s += 8) {
          const B = idx.slice(s, s + 8), g = grads(net, B.map((i) => D.X[i]), B.map((i) => D.Y[i]));
          for (let l = 0; l < net.W.length; l++)
            for (let j = 0; j < net.W[l].length; j++) {
              for (let i = 0; i < net.W[l][j].length; i++) net.W[l][j][i] -= lr * g.gW[l][j][i];
              net.b[l][j] -= lr * g.gb[l][j];
            }
        }
      }
    }
    const activeCounts = (net) => net.W[0].map((row, j) => D.X.filter((x) => row[0] * x[0] + row[1] * x[1] + net.b[0][j] > 0).length);
    function draw() {
      const t = PT(), lr = +lrS.value, r = rng(seed + 50);
      $("drLRVal").textContent = lr.toFixed(1);
      const net = makeNet([2, 40, 1], act, seed);
      epochs(net, lr, 3, r); // a few epochs at the chosen rate
      const off1 = activeCounts(net).filter((v) => v === 0).length;
      epochs(net, 0.3, 30, r); // then a long, gentle stretch that could repair them
      const on = activeCounts(net), off2 = on.filter((v) => v === 0).length;
      const order = on.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]);
      Plotly.react("drPlot", [{ type: "bar", x: order.map((_, i) => i + 1), y: order.map((o) => Math.max(o[0], 1.5)), marker: { color: order.map((o) => (o[0] > 0 ? C.blue : act === "relu" ? C.red : C.purple)) }, hovertemplate: "unit %{x}<extra></extra>" }], lay(t, {
        showlegend: false, xaxis: { title: "hidden units, most active first", gridcolor: t.grid },
        yaxis: { title: "training points that switch it on", range: [0, 160], gridcolor: t.grid },
      }), cfg);
      const acc = (100 * accuracy(net, D.X, D.Y)).toFixed(0);
      $("drOut").textContent = act === "relu"
        ? `${off1} of 40 units died during the fast phase; after 30 gentle epochs, ${off2} are dead (red stubs). Their gradient is exactly 0, so not one of their weights moved. Training accuracy ${acc}%.`
        : `${off1} of 40 units were switched off everywhere after the fast phase, ${off2} after the gentle epochs (purple stubs). Each still has slope 0.05 there, so it keeps receiving a small gradient and can be pulled back. Training accuracy ${acc}%.`;
    }
    lrS.addEventListener("input", draw);
    pillGroup("dr", (v) => { act = v; draw(); });
    $("drNew").addEventListener("click", () => { seed++; draw(); });
    window.onRetheme.push(draw);
    onVisible($("drPlot"), draw);
  })();

  /* =========================================================
     4. GELU AS A STOCHASTIC GATE, AND SWISH
  ========================================================= */
  (function () {
    if (!$("geluPlot")) return;
    const bS = $("swB");
    const xs = linspace(-4, 3, 351);
    function draw() {
      const t = PT(), b = +bS.value;
      $("swBVal").textContent = b.toFixed(1);
      Plotly.react("geluPlot", [
        { x: xs, y: xs.map(Phi), mode: "lines", name: "Φ(x): chance of keeping x", line: { color: C.purple, width: 2, dash: "dash" } },
        { x: xs, y: xs.map((x) => (x > 0 ? x : 0)), mode: "lines", name: "ReLU", line: { color: t.zero, width: 1.5 } },
        { x: xs, y: xs.map((x) => x * Phi(x)), mode: "lines", name: "GELU = x Φ(x)", line: { color: t.amber, width: 3.5 } },
        { x: [-0.752], y: [-0.17], mode: "markers+text", text: ["min ≈ −0.17"], textposition: "bottom center", showlegend: false, marker: { size: 8, color: t.amber }, textfont: { color: t.fg }, hoverinfo: "skip" },
      ], lay(t, { xaxis: { title: "x", range: [-4, 3], gridcolor: t.grid }, yaxis: { range: [-0.6, 3], gridcolor: t.grid } }), cfg);
      Plotly.react("swishPlot", [
        { x: xs, y: xs.map((x) => (x > 0 ? x : 0)), mode: "lines", name: "ReLU", line: { color: t.zero, width: 1.5 } },
        { x: xs, y: xs.map((x) => x * Phi(x)), mode: "lines", name: "GELU", line: { color: t.amber, width: 1.5, dash: "dot" } },
        { x: xs, y: xs.map((x) => x * sig(b * x)), mode: "lines", name: `Swish, β = ${b.toFixed(1)}${b === 1 ? " (SiLU)" : ""}`, line: { color: C.blue, width: 3.5 } },
      ], lay(t, { xaxis: { title: "x", range: [-4, 3], gridcolor: t.grid }, yaxis: { range: [-0.6, 3], gridcolor: t.grid } }), cfg);
    }
    bS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. THE RACE: one deep network, four activations
  ========================================================= */
  (function () {
    if (!$("rcPlot")) return;
    const lS = $("rcL");
    const ACTS = ["sigmoid", "tanh", "relu", "gelu"], COL = () => [C.red, C.purple, C.blue, PT().amber];
    const D = makeData("spiral", 3, 160);
    let nets, hist, steps, seed = 1;
    function rebuild() {
      const L = +lS.value;
      $("rcLVal").textContent = L;
      nets = ACTS.map((a) => makeNet([2, ...Array(L).fill(16), 1], a, seed));
      hist = ACTS.map(() => []); steps = 0;
      draw();
    }
    function draw() {
      const t = PT(), col = COL();
      Plotly.react("rcPlot", ACTS.map((a, k) => ({ x: hist[k].map((_, i) => (i + 1) * 2), y: hist[k], mode: "lines", name: AF[a].name, line: { color: col[k], width: 3 } })), lay(t, {
        xaxis: { title: "training steps", range: [0, 800], gridcolor: t.grid },
        yaxis: { title: "training loss (cross-entropy)", range: [0, 0.75], gridcolor: t.grid },
      }), cfg);
      $("rcOut").textContent = steps
        ? `after ${steps} steps, training accuracy: ` + ACTS.map((a, k) => `${AF[a].name} ${(100 * accuracy(nets[k], D.X, D.Y)).toFixed(0)}%`).join(" · ")
        : "press Race to train all four at once";
    }
    const pl = player($("rcPlay"), 16, () => {
      for (let s = 0; s < 2; s++) nets.forEach((n, k) => { const g = grads(n, D.X, D.Y); adam(n, g, 0.006); if (s === 1) hist[k].push(g.loss); });
      steps += 2;
      draw();
      if (steps >= 800) return false;
    }, () => { if (steps >= 800) rebuild(); });
    lS.addEventListener("input", rebuild);
    $("rcReset").addEventListener("click", () => { seed++; rebuild(); });
    window.onRetheme.push(draw);
    pl.stop;
    rebuild();
  })();
})();
