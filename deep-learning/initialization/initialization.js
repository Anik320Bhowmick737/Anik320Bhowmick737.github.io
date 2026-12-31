/* =========================================================
   WEIGHT INITIALIZATION: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2 },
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
  function onVisible(el, fn) {
    if (typeof IntersectionObserver === "undefined" || !el) return fn();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.2 });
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
  const sig = (z) => 1 / (1 + Math.exp(-z));

  /* ---------- the four initial scales, σ² as a function of fan-in and fan-out ---------- */
  const INIT = {
    small: { name: "too small (0.1/n)", s2: (i) => 0.1 / i },
    xavier: { name: "Xavier (2/(n_in+n_out))", s2: (i, o) => 2 / (i + o) },
    he: { name: "He (2/n)", s2: (i) => 2 / i },
    large: { name: "too large (8/n)", s2: (i) => 8 / i },
  };
  const ACT = {
    tanh: { f: Math.tanh, d: (z, h) => 1 - h * h },
    relu: { f: (z) => (z > 0 ? z : 0), d: (z) => (z > 0 ? 1 : 0) },
  };

  /* ---------- a small MLP: tanh/ReLU hidden layers, sigmoid output ---------- */
  function makeNet(sizes, act, wInit, seed) {
    const r = rng(seed), W = [], b = [];
    for (let l = 1; l < sizes.length; l++) {
      const n = sizes[l], m = sizes[l - 1];
      W.push(Array.from({ length: n }, (_, j) => Float64Array.from({ length: m }, (_, i) => wInit(m, n, r, l, j, i))));
      b.push(new Float64Array(n));
    }
    const zeros = (A) => A.map((row) => new Float64Array(row.length));
    return { act, W, b, mW: W.map(zeros), vW: W.map(zeros), mb: b.map((x) => new Float64Array(x.length)), vb: b.map((x) => new Float64Array(x.length)), t: 0 };
  }
  const randomInit = (s2) => (m, n, r) => gauss(r) * Math.sqrt(s2(m, n));
  function forward(net, x) {
    const hs = [x], zs = [], L = net.W.length, A = ACT[net.act];
    for (let l = 0; l < L; l++) {
      const W = net.W[l], h = hs[l], z = new Float64Array(W.length), o = new Float64Array(W.length);
      for (let j = 0; j < W.length; j++) {
        let s = net.b[l][j];
        const row = W[j];
        for (let i = 0; i < row.length; i++) s += row[i] * h[i];
        z[j] = s;
        o[j] = l === L - 1 ? sig(s) : A.f(s);
      }
      zs.push(z); hs.push(o);
    }
    return { hs, zs };
  }
  function grads(net, X, Y) {
    const L = net.W.length, A = ACT[net.act], N = X.length;
    const gW = net.W.map((W) => W.map((row) => new Float64Array(row.length)));
    const gb = net.b.map((x) => new Float64Array(x.length));
    let loss = 0;
    for (let n = 0; n < N; n++) {
      const { hs, zs } = forward(net, X[n]), p = Math.min(Math.max(hs[L][0], 1e-12), 1 - 1e-12), y = Y[n];
      loss -= y * Math.log(p) + (1 - y) * Math.log(1 - p);
      let d = new Float64Array([p - y]);
      for (let l = L - 1; l >= 0; l--) {
        const W = net.W[l], h = hs[l];
        for (let j = 0; j < W.length; j++) {
          gb[l][j] += d[j] / N;
          for (let i = 0; i < h.length; i++) gW[l][j][i] += (d[j] * h[i]) / N;
        }
        if (l === 0) break;
        const prev = new Float64Array(h.length);
        for (let i = 0; i < h.length; i++) {
          let s = 0;
          for (let j = 0; j < W.length; j++) s += W[j][i] * d[j];
          prev[i] = s * A.d(zs[l - 1][i], h[i]);
        }
        d = prev;
      }
    }
    return { gW, gb, loss: loss / N };
  }
  function sgd(net, g, lr) {
    for (let l = 0; l < net.W.length; l++)
      for (let j = 0; j < net.W[l].length; j++) {
        for (let i = 0; i < net.W[l][j].length; i++) net.W[l][j][i] -= lr * g.gW[l][j][i];
        net.b[l][j] -= lr * g.gb[l][j];
      }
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
  const accuracy = (net, X, Y) => X.filter((x, i) => (forward(net, x).hs[net.W.length][0] > 0.5 ? 1 : 0) === Y[i]).length / X.length;
  function makeData(kind, seed, n) {
    const r = rng(seed), X = [], Y = [];
    for (let i = 0; i < n; i++) {
      let x, y, c;
      if (kind === "moons") {
        c = i % 2; const a = r() * Math.PI;
        x = c ? 1 - Math.cos(a) - 0.5 : Math.cos(a) - 0.5; y = c ? 0.5 - Math.sin(a) + 0.15 : Math.sin(a) - 0.25;
        x = x * 1.25 + gauss(r) * 0.12; y = y * 1.25 + gauss(r) * 0.12;
      } else {
        c = i % 2; const t = Math.floor(i / 2) / (n / 2), a = 0.6 + t * 2.4 * Math.PI + (c ? Math.PI : 0), rad = 0.2 + t * 1.9;
        x = rad * Math.cos(a) + gauss(r) * 0.07; y = rad * Math.sin(a) + gauss(r) * 0.07;
      }
      X.push([x, y]); Y.push(c);
    }
    return { X, Y };
  }

  /* =========================================================
     1. SYMMETRY: identical units stay identical
  ========================================================= */
  (function () {
    if (!$("syPlot")) return;
    const D = makeData("moons", 5, 120), H = 6, COLS = [C.blue, C.green, C.purple, C.red, C.pink, "#fbbf24"];
    let mode = "random", net, trail, steps, seed = 2;
    function build() {
      const init = mode === "zero" ? () => 0 : mode === "equal" ? () => 0.5 : (m, n, r) => gauss(r) * Math.sqrt(1 / m) * 1.6;
      net = makeNet([2, H, 1], "tanh", init, seed);
      trail = Array.from({ length: H }, () => []);
      steps = 0;
      record();
      draw();
    }
    const record = () => net.W[0].forEach((row, j) => trail[j].push([row[0], row[1]]));
    function distinct() {
      const pts = net.W[0].map((row, j) => [row[0], row[1], net.W[1][0][j], net.b[0][j]]), reps = [];
      pts.forEach((p) => { if (!reps.some((q) => p.every((v, k) => Math.abs(v - q[k]) < 1e-9))) reps.push(p); });
      return reps.length;
    }
    function draw() {
      const t = PT();
      const all = trail.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
      const pad = (a) => { const lo = Math.min(-1, ...a), hi = Math.max(1, ...a), m = 0.15 * (hi - lo); return [lo - m, hi + m]; };
      const tr = [];
      trail.forEach((T, j) => {
        tr.push({ x: T.map((p) => p[0]), y: T.map((p) => p[1]), mode: "lines", line: { color: COLS[j], width: 1.5 }, opacity: 0.45, showlegend: false, hoverinfo: "skip" });
        const p = T[T.length - 1];
        tr.push({ x: [p[0]], y: [p[1]], mode: "markers", marker: { size: 13, color: COLS[j], line: { color: t.bg, width: 1.5 } }, name: `unit ${j + 1}`, showlegend: false, hovertemplate: `unit ${j + 1}: (%{x:.2f}, %{y:.2f})<extra></extra>` });
      });
      Plotly.react("syPlot", tr, lay(t, { xaxis: { title: "weight from x₁", range: pad(xs), gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero }, yaxis: { title: "weight from x₂", range: pad(ys), gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero } }), cfg);
      // decision regions of the current network
      const gx = linspace(-2.2, 2.4, 46), gy = linspace(-1.9, 1.9, 40);
      const z = gy.map((y) => gx.map((x) => forward(net, [x, y]).hs[2][0]));
      Plotly.react("syRegion", [
        { type: "heatmap", x: gx, y: gy, z, zmin: 0, zmax: 1, colorscale: [[0, C.blue], [0.5, t.bg], [1, t.amber]], opacity: 0.55, showscale: false, hoverinfo: "skip" },
        { x: D.X.filter((_, i) => !D.Y[i]).map((p) => p[0]), y: D.X.filter((_, i) => !D.Y[i]).map((p) => p[1]), mode: "markers", marker: { color: C.blue, size: 6, line: { color: t.fg, width: 0.5 } }, name: "class 0", hoverinfo: "skip" },
        { x: D.X.filter((_, i) => D.Y[i]).map((p) => p[0]), y: D.X.filter((_, i) => D.Y[i]).map((p) => p[1]), mode: "markers", marker: { color: t.amber, size: 6, line: { color: t.fg, width: 0.5 } }, name: "class 1", hoverinfo: "skip" },
      ], lay(t, { xaxis: { range: [-2.2, 2.4], gridcolor: t.grid, title: "x₁" }, yaxis: { range: [-1.9, 1.9], gridcolor: t.grid, title: "x₂" } }), cfg);
      const k = distinct();
      $("syOut").textContent = `step ${steps} · distinct hidden units: ${k} of ${H} · training accuracy ${(100 * accuracy(net, D.X, D.Y)).toFixed(0)}%` +
        (mode === "zero" && steps ? " · every weight gradient is exactly 0; only the output bias moves" : mode === "equal" && steps ? " · all six units get identical gradients, so they act as one" : "");
    }
    const pl = player($("syPlay"), 40, () => {
      for (let s = 0; s < 4; s++) adam(net, grads(net, D.X, D.Y), 0.03);
      steps += 4;
      record();
      draw();
      if (steps >= 600) return false;
    }, () => { if (steps >= 600) build(); });
    pillGroup("sy", (v) => { mode = v; pl.stop(); build(); });
    $("syReset").addEventListener("click", () => { pl.stop(); seed++; build(); });
    window.onRetheme.push(draw);
    build();
  })();

  /* =========================================================
     2. VARIANCE THROUGH DEPTH: forward activations, backward errors
  ========================================================= */
  (function () {
    if (!$("vStd")) return;
    const LS = $("vL"), WIDTH = 64, N = 200;
    let act = "relu", init = "he";
    function simulate(L) {
      const r = rng(17), A = ACT[act], s2 = INIT[init].s2;
      // weights of L layers, each WIDTH x WIDTH (input is also WIDTH-dimensional)
      const Ws = Array.from({ length: L }, () => Array.from({ length: WIDTH }, () => Float64Array.from({ length: WIDTH }, () => gauss(r) * Math.sqrt(s2(WIDTH, WIDTH)))));
      let h = Array.from({ length: N }, () => Float64Array.from({ length: WIDTH }, () => gauss(r)));
      const zs = [], hs = [], hStd = [];
      for (let l = 0; l < L; l++) {
        const W = Ws[l], Z = [], Hn = [];
        let s = 0, c = 0;
        for (let n = 0; n < N; n++) {
          const z = new Float64Array(WIDTH), o = new Float64Array(WIDTH);
          for (let j = 0; j < WIDTH; j++) {
            let v = 0;
            const row = W[j];
            for (let i = 0; i < WIDTH; i++) v += row[i] * h[n][i];
            z[j] = v; o[j] = A.f(v); s += o[j] * o[j]; c++;
          }
          Z.push(z); Hn.push(o);
        }
        zs.push(Z); hs.push(Hn); h = Hn;
        const mean = Hn.reduce((a, o) => a + o.reduce((x, y) => x + y, 0), 0) / c;
        hStd.push(Math.sqrt(Math.max(s / c - mean * mean, 1e-300)));
      }
      // backward: random errors at the top, passed down with δ = a'(z) ⊙ Wᵀδ
      let d = Array.from({ length: N }, () => Float64Array.from({ length: WIDTH }, () => gauss(r)));
      const dStd = Array(L);
      for (let l = L - 1; l >= 0; l--) {
        let s = 0;
        d = d.map((dv, n) => { const o = new Float64Array(WIDTH); for (let i = 0; i < WIDTH; i++) { o[i] = dv[i] * A.d(zs[l][n][i], hs[l][n][i]); s += o[i] * o[i]; } return o; });
        dStd[l] = Math.sqrt(Math.max(s / (N * WIDTH), 1e-300));
        if (l > 0) {
          const W = Ws[l];
          d = d.map((dv) => { const o = new Float64Array(WIDTH); for (let j = 0; j < WIDTH; j++) { const row = W[j], v = dv[j]; if (v) for (let i = 0; i < WIDTH; i++) o[i] += row[i] * v; } return o; });
        }
      }
      const sample = (l) => { const out = []; for (let n = 0; n < 60; n++) for (let j = 0; j < WIDTH; j++) out.push(hs[l][n][j]); return out; };
      return { hStd, dStd, hist: [0, Math.floor((L - 1) / 2), L - 1].map((l) => ({ l: l + 1, v: sample(l) })) };
    }
    function draw() {
      const t = PT(), L = +LS.value;
      $("vLVal").textContent = L;
      const S = simulate(L), layers = S.hStd.map((_, i) => i + 1);
      Plotly.react("vStd", [
        { x: layers, y: S.hStd, mode: "lines+markers", name: "activations (forward)", line: { color: t.amber, width: 3 }, marker: { size: 6 } },
        { x: layers, y: S.dStd, mode: "lines+markers", name: "errors δ (backward)", line: { color: C.blue, width: 3, dash: "dot" }, marker: { size: 6 } },
      ], lay(t, {
        xaxis: { title: "layer", gridcolor: t.grid, dtick: L > 15 ? 5 : 1 },
        yaxis: { title: "standard deviation", type: "log", gridcolor: t.grid, exponentformat: "power" },
      }), cfg);
      const cols = [C.green, C.purple, t.amber];
      Plotly.react("vHist", S.hist.map((h, k) => ({ type: "histogram", x: h.v, name: `layer ${h.l}`, opacity: 0.6, histnorm: "probability", nbinsx: 50, marker: { color: cols[k] } })), lay(t, {
        barmode: "overlay", xaxis: { title: "activation value", gridcolor: t.grid }, yaxis: { title: "fraction of units", gridcolor: t.grid },
      }), cfg);
      const fh = S.hStd[L - 1] / S.hStd[0], fd = S.dStd[0] / S.dStd[L - 1];
      const say = (f) => (f > 3 ? `grew ${f < 1e4 ? f.toFixed(0) : f.toExponential(0)}×` : f < 1 / 3 ? `shrank ${1 / f < 1e4 ? (1 / f).toFixed(0) : (1 / f).toExponential(0)}×` : "stayed about the same");
      const sat = act === "tanh" ? S.hist[2].v.filter((v) => Math.abs(v) > 0.95).length / S.hist[2].v.length : 0;
      $("vOut").textContent = `From layer 1 to layer ${L}, the activations' spread ${say(fh)}; on the way back, the errors' spread ${say(fd)}.` +
        (sat > 0.3 ? ` ${(100 * sat).toFixed(0)}% of the last layer's tanh units are saturated (|h| > 0.95).` : "");
    }
    LS.addEventListener("input", draw);
    pillGroup("va", (v) => { act = v; draw(); });
    pillGroup("vi", (v) => { init = v; draw(); });
    window.onRetheme.push(draw);
    onVisible($("vStd"), draw);
  })();

  /* =========================================================
     3. THE RACE: four initial scales, plain gradient descent
  ========================================================= */
  (function () {
    if (!$("rPlot")) return;
    const LS = $("rL"), KEYS = ["small", "xavier", "he", "large"], STEPS = 500;
    const D = makeData("spiral", 3, 100);
    let act = "relu", nets, hist, dead, steps, seed = 3;
    const lr = () => (act === "relu" ? 0.02 : 0.05);
    function rebuild() {
      const L = +LS.value;
      $("rLVal").textContent = L;
      nets = KEYS.map((k) => makeNet([2, ...Array(L).fill(16), 1], act, randomInit(INIT[k].s2), seed));
      hist = KEYS.map(() => []); dead = KEYS.map(() => false); steps = 0;
      draw();
    }
    function draw() {
      const t = PT(), col = [C.purple, C.blue, t.amber, C.red];
      Plotly.react("rPlot", KEYS.map((k, i) => ({ x: hist[i].map((_, s) => (s + 1) * 2), y: hist[i], mode: "lines", name: INIT[k].name + (dead[i] ? " · diverged" : ""), line: { color: col[i], width: 3 } })), lay(t, {
        xaxis: { title: "gradient descent steps", range: [0, STEPS], gridcolor: t.grid },
        yaxis: { title: "training loss", range: [0, 1], gridcolor: t.grid },
        shapes: [{ type: "line", x0: 0, x1: STEPS, y0: Math.LN2, y1: Math.LN2, line: { color: t.zero, width: 1, dash: "dash" } }],
      }), cfg);
      $("rOut").textContent = steps
        ? `after ${steps} steps, training accuracy: ` + KEYS.map((k, i) => `${INIT[k].name.split(" (")[0]} ${dead[i] ? "diverged" : (100 * accuracy(nets[i], D.X, D.Y)).toFixed(0) + "%"}`).join(" · ")
        : "press Train to start all four from the same random seed";
    }
    const pl = player($("rPlay"), 16, () => {
      for (let s = 0; s < 2; s++)
        nets.forEach((n, i) => {
          if (dead[i]) return;
          const g = grads(n, D.X, D.Y);
          if (!isFinite(g.loss) || g.loss > 20) { dead[i] = true; return; }
          sgd(n, g, lr());
          if (s === 1) hist[i].push(g.loss);
        });
      steps += 2;
      draw();
      if (steps >= STEPS) return false;
    }, () => { if (steps >= STEPS) rebuild(); });
    LS.addEventListener("input", rebuild);
    pillGroup("ra", (v) => { act = v; rebuild(); });
    $("rReset").addEventListener("click", () => { pl.stop(); seed++; rebuild(); });
    window.onRetheme.push(draw);
    rebuild();
  })();
})();
