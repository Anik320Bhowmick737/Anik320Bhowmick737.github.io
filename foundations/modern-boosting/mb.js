/* =========================================================
   XGBOOST, LIGHTGBM & CATBOOST: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 52, r: 12, t: 10, b: 42 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6" };
  const isLight = () => PT().bg === "#ffffff";
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const sig = (z) => 1 / (1 + Math.exp(-z));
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
      // and a busy phone still has time to respond to the Pause tap
      const loop = () => { id = setTimeout(() => { if (!id) return; if (tick() === false) return stop(); requestAnimationFrame(() => { if (id) loop(); }); }, ms); };
      id = -1;
      loop();
    });
    // touching any other control in this figure while it plays stops the
    // animation (so it never fights a slider you are dragging); the next
    // Play then starts over, since a setting changed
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

  /* =========================================================
     1. XGBOOST SPLIT GAIN: gradients, Hessians, λ and γ
  ========================================================= */
  (function () {
    if (!$("xgPlot")) return;
    const lS = $("xgL"), gS = $("xgG"), tS = $("xgT");
    const r = rng(21), N = 60, X = [], Y = [];
    for (let i = 0; i < N; i++) { const x = 10 * r(); X.push(x); Y.push(+(r() < sig(1.3 * (x - 6)) * 0.85 + 0.05)); }
    const ord = X.map((_, i) => i).sort((a, b) => X[a] - X[b]);
    const base = Math.log(Y.reduce((a, b) => a + b, 0) / (N - Y.reduce((a, b) => a + b, 0)));
    const p0 = sig(base), g = Y.map((y) => p0 - y), h = Y.map(() => p0 * (1 - p0));
    const G = g.reduce((a, b) => a + b, 0), H = h.reduce((a, b) => a + b, 0);
    const thr = []; for (let k = 1; k < N; k++) thr.push((X[ord[k - 1]] + X[ord[k]]) / 2);
    function split(t, lam) {
      let GL = 0, HL = 0;
      for (const i of ord) if (X[i] <= t) { GL += g[i]; HL += h[i]; }
      const GR = G - GL, HR = H - HL;
      const raw = 0.5 * (GL * GL / (HL + lam) + GR * GR / (HR + lam) - G * G / (H + lam));
      return { GL, HL, GR, HR, raw, wL: -GL / (HL + lam), wR: -GR / (HR + lam) };
    }
    function draw() {
      const t = PT(), lam = +lS.value, gam = +gS.value, tt = +tS.value;
      $("xgLVal").textContent = lam.toFixed(1);
      $("xgGVal").textContent = gam.toFixed(2);
      $("xgTVal").textContent = tt.toFixed(2);
      const gains = thr.map((v) => split(v, lam).raw - gam);
      const bi = gains.reduce((b, v, i) => (v > gains[b] ? i : b), 0), S = split(tt, lam), gainNow = S.raw - gam;
      const jit = (i) => (Y[i] ? 1 : 0) + (((i * 37) % 11) - 5) * 0.012;
      Plotly.react("xgPlot", [
        { x: X, y: X.map((_, i) => jit(i)), mode: "markers", name: "flights (1 = delayed)", marker: { size: 7, color: Y.map((y) => (y ? t.amber : C.blue)) } },
        { x: [0, 10], y: [p0, p0], mode: "lines", name: `current prediction p = ${p0.toFixed(2)} (start of boosting)`, line: { color: t.zero, width: 2, dash: "dot" } },
        { x: [0, tt], y: [sig(base + S.wL), sig(base + S.wL)], mode: "lines", name: "after adding this tree", line: { color: C.green, width: 3.5 } },
        { x: [tt, 10], y: [sig(base + S.wR), sig(base + S.wR)], mode: "lines", showlegend: false, line: { color: C.green, width: 3.5 } },
      ], lay(t, {
        xaxis: { title: "feature x (e.g. inbound delay)", range: [0, 10], gridcolor: t.grid }, yaxis: { title: "label / predicted probability", range: [-0.15, 1.15], gridcolor: t.grid },
        shapes: [{ type: "line", x0: tt, x1: tt, y0: -0.15, y1: 1.15, line: { color: C.purple, width: 2.5 } }],
        annotations: [
          { x: tt / 2, y: 1.1, text: `w*ₗ = ${S.wL.toFixed(2)}`, showarrow: false, font: { color: C.green, size: 13 } },
          { x: (tt + 10) / 2, y: 1.1, text: `w*ᵣ = ${S.wR.toFixed(2)}`, showarrow: false, font: { color: C.green, size: 13 } },
        ],
      }), cfg);
      Plotly.react("xgGain", [
        { x: thr, y: gains, mode: "lines", name: "gain − γ for every threshold", line: { color: C.purple, width: 3 } },
        { x: [tt], y: [gainNow], mode: "markers", name: "your threshold", marker: { size: 13, color: C.purple, line: { color: t.fg, width: 2 } } },
        { x: [thr[bi]], y: [gains[bi]], mode: "markers", name: "best split", marker: { size: 13, color: C.green, symbol: "star" } },
      ], lay(t, { xaxis: { title: "threshold", range: [0, 10], gridcolor: t.grid }, yaxis: { title: "split gain", gridcolor: t.grid, zerolinecolor: t.fg, zerolinewidth: 2 } }), cfg);
      $("xgSums").textContent = `left: G = ${S.GL.toFixed(2)}, H = ${S.HL.toFixed(2)} → w* = −G/(H+λ) = ${S.wL.toFixed(3)}; right: G = ${S.GR.toFixed(2)}, H = ${S.HR.toFixed(2)} → w* = ${S.wR.toFixed(3)}`;
      $("xgOut").textContent = gains[bi] > 0
        ? `best split at x = ${thr[bi].toFixed(2)} with gain ${gains[bi].toFixed(2)}; your split's gain is ${gainNow.toFixed(2)}`
        : `no threshold has positive gain once γ is subtracted, so XGBoost does not split this node at all (pruned)`;
    }
    [lS, gS, tS].forEach((s) => s.addEventListener("input", draw));
    player($("xgPlay"), 60, () => { const v = +tS.value + 0.08; tS.value = v > 9.9 ? 0.1 : v; draw(); if (v > 9.9) return false; }, () => { tS.value = 0.1; });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. HISTOGRAMS: binning a feature before searching for splits
  ========================================================= */
  (function () {
    if (!$("hiPlot")) return;
    const bS = $("hiB");
    const BS = [4, 8, 16, 32, 64, 128, 256];
    const r = rng(5), N = 5000, X = [], g = [];
    for (let i = 0; i < N; i++) {
      const x = r() < 0.7 ? 3 + 1.2 * gauss(r) : 7 + 0.8 * gauss(r);
      X.push(x); g.push((x > 4.37 ? -0.6 : 0.3) + 0.9 * gauss(r));
    }
    const ord = X.map((_, i) => i).sort((a, b) => X[a] - X[b]), Gt = g.reduce((a, b) => a + b, 0);
    const gainAt = (GL, nL) => (GL * GL) / nL + ((Gt - GL) ** 2) / (N - nL) - (Gt * Gt) / N;
    // exact: scan every distinct threshold
    const exact = [];
    let GL = 0;
    for (let k = 0; k < N - 1; k++) { GL += g[ord[k]]; if (k % 10 === 9) exact.push({ t: (X[ord[k]] + X[ord[k + 1]]) / 2, gain: gainAt(GL, k + 1) }); }
    const exBest = exact.reduce((b, e) => (e.gain > b.gain ? e : b));
    function draw() {
      const t = PT(), B = BS[+bS.value];
      $("hiBVal").textContent = B;
      // quantile bin edges, then one pass to fill (gradient sum, count) per bin
      const edges = Array.from({ length: B - 1 }, (_, k) => X[ord[Math.floor(((k + 1) * N) / B)]]);
      const sumG = new Array(B).fill(0), cnt = new Array(B).fill(0);
      for (let i = 0; i < N; i++) { let lo = 0, hi = B - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (X[i] <= edges[m]) hi = m; else lo = m + 1; } sumG[lo] += g[i]; cnt[lo]++; }
      const cand = [];
      let gl = 0, nl = 0;
      for (let k = 0; k < B - 1; k++) { gl += sumG[k]; nl += cnt[k]; if (nl > 0 && nl < N) cand.push({ t: edges[k], gain: gainAt(gl, nl) }); }
      const bb = cand.reduce((b, e) => (e.gain > b.gain ? e : b));
      const mids = Array.from({ length: B }, (_, k) => (k === 0 ? (Math.min(...X) + edges[0]) / 2 : k === B - 1 ? (edges[B - 2] + Math.max(...X)) / 2 : (edges[k - 1] + edges[k]) / 2));
      const widths = Array.from({ length: B }, (_, k) => (k === 0 ? edges[0] - Math.min(...X) : k === B - 1 ? Math.max(...X) - edges[B - 2] : edges[k] - edges[k - 1]));
      Plotly.react("hiPlot", [
        { type: "bar", x: mids, y: sumG.map((s, k) => s / cnt[k]), width: widths.map((w) => w * 0.92), name: "average gradient in each bin", marker: { color: sumG.map((s) => (s < 0 ? C.green : C.red)), opacity: 0.6 }, yaxis: "y2" },
        { x: exact.map((e) => e.t), y: exact.map((e) => e.gain), mode: "lines", name: "exact gain (every threshold)", line: { color: t.zero, width: 2 } },
        { x: cand.map((e) => e.t), y: cand.map((e) => e.gain), mode: "markers", name: `gain at the ${B - 1} bin edges`, marker: { size: 7, color: C.purple } },
        { x: [bb.t], y: [bb.gain], mode: "markers", name: "best binned split", marker: { size: 15, color: C.purple, symbol: "star" } },
        { x: [exBest.t], y: [exBest.gain], mode: "markers", name: "best exact split", marker: { size: 12, color: t.amber, symbol: "diamond-open", line: { width: 2.5 } } },
      ], lay(t, {
        xaxis: { title: "feature value", gridcolor: t.grid },
        yaxis: { title: "split gain", gridcolor: t.grid },
        yaxis2: { overlaying: "y", side: "right", showgrid: false, range: [-2, 2], showticklabels: false },
      }), cfg);
      $("hiOut").textContent = `${B} bins: best binned split at ${bb.t.toFixed(2)} keeps ${(100 * bb.gain / exBest.gain).toFixed(1)}% of the best exact gain (exact split at ${exBest.t.toFixed(2)}). Split search checks ${B - 1} candidates instead of ${(N - 1).toLocaleString()}.`;
    }
    bS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. LEAF-WISE vs LEVEL-WISE tree growth
  ========================================================= */
  const GROW = (function () {
    const r = rng(17), N = 800, X = [], y = [];
    for (let i = 0; i < N; i++) {
      const a = r(), b = r();
      // most of the structure sits in one corner: a sharp bump plus a gentle slope
      const v = 0.6 * a + 3 * Math.exp(-((a - 0.8) ** 2 + (b - 0.8) ** 2) / 0.008) + 1.5 * +(a > 0.75 && b < 0.25) + 0.25 * gauss(r);
      X.push([a, b]); y.push(v);
    }
    const mean = y.reduce((s, v) => s + v, 0) / N;
    const res = y.map((v) => v - mean);
    function bestSplit(ids, box) {
      let best = null, S = 0;
      for (const i of ids) S += res[i];
      for (let f = 0; f < 2; f++) {
        const s = ids.slice().sort((p, q) => X[p][f] - X[q][f]);
        let L = 0;
        for (let k = 0; k < s.length - 1; k++) {
          L += res[s[k]];
          const nl = k + 1, nr = s.length - nl;
          if (nl < 10 || nr < 10 || X[s[k]][f] === X[s[k + 1]][f]) continue;
          const gain = L * L / nl + (S - L) ** 2 / nr - S * S / s.length;
          if (!best || gain > best.gain) best = { gain, f, t: (X[s[k]][f] + X[s[k + 1]][f]) / 2 };
        }
      }
      if (!best) return null;
      const lb = box.slice(), rb = box.slice();
      if (best.f === 0) { lb[1] = best.t; rb[0] = best.t; } else { lb[3] = best.t; rb[2] = best.t; }
      return Object.assign(best, { L: ids.filter((i) => X[i][best.f] <= best.t), R: ids.filter((i) => X[i][best.f] > best.t), lb, rb });
    }
    const sse = (leaves) => leaves.reduce((s, lf) => { const m = lf.ids.reduce((a, i) => a + res[i], 0) / lf.ids.length; return s + lf.ids.reduce((a, i) => a + (res[i] - m) ** 2, 0); }, 0);
    function grow(mode, K) {
      let leaves = [{ ids: X.map((_, i) => i), box: [0, 1, 0, 1], depth: 0 }];
      const hist = [{ leaves: leaves.slice(), sse: sse(leaves), split: null }];
      let queue = [0]; // level-wise: split leaves in order, one depth at a time
      for (let k = 0; k < K; k++) {
        let pickI;
        if (mode === "leaf") {
          let bg = -1;
          leaves.forEach((lf, i) => { if (!lf.cand) lf.cand = bestSplit(lf.ids, lf.box); if (lf.cand && lf.cand.gain > bg) { bg = lf.cand.gain; pickI = i; } });
        } else {
          const minD = Math.min(...leaves.map((lf) => lf.depth));
          pickI = leaves.findIndex((lf) => lf.depth === minD);
          if (!leaves[pickI].cand) leaves[pickI].cand = bestSplit(leaves[pickI].ids, leaves[pickI].box);
        }
        const lf = leaves[pickI], c = lf.cand;
        if (!c) break;
        const nl = [{ ids: c.L, box: c.lb, depth: lf.depth + 1 }, { ids: c.R, box: c.rb, depth: lf.depth + 1 }];
        leaves = leaves.slice(0, pickI).concat(nl, leaves.slice(pickI + 1));
        hist.push({ leaves: leaves.slice(), sse: sse(leaves), split: { f: c.f, t: c.t, box: lf.box } });
      }
      void queue;
      return hist;
    }
    return { X, y, res, grow, N };
  })();
  (function () {
    if (!$("gwLeaf")) return;
    const kS = $("gwK"), K = 15;
    const H = { leaf: GROW.grow("leaf", K), level: GROW.grow("level", K) };
    const G = linspace(0.005, 0.995, 60);
    function surface(leaves) {
      const mean = leaves.map((lf) => lf.ids.reduce((a, i) => a + GROW.res[i], 0) / lf.ids.length);
      return G.map((b) => G.map((a) => { const i = leaves.findIndex((lf) => a >= lf.box[0] && a <= lf.box[1] && b >= lf.box[2] && b <= lf.box[3]); return mean[i]; }));
    }
    function drawOne(id, hist, k) {
      const t = PT(), st = hist[Math.min(k, hist.length - 1)];
      const lx = [], ly = [];
      hist.slice(1, k + 1).forEach((h) => { const b = h.split.box; if (h.split.f === 0) { lx.push(h.split.t, h.split.t, null); ly.push(b[2], b[3], null); } else { lx.push(b[0], b[1], null); ly.push(h.split.t, h.split.t, null); } });
      Plotly.react(id, [
        { type: "heatmap", x: G, y: G, z: surface(st.leaves), zmin: -1, zmax: 2.5, showscale: false, colorscale: [[0, "#0f172a"], [0.4, "#1e3a8a"], [0.7, "#7c3aed"], [1, "#fbbf24"]], hoverinfo: "skip", opacity: 0.85 },
        { x: lx, y: ly, mode: "lines", line: { color: t.fg, width: 2 }, hoverinfo: "skip", showlegend: false },
      ], lay(t, { margin: { l: 30, r: 10, t: 10, b: 30 }, showlegend: false, xaxis: { range: [0, 1], showgrid: false, zeroline: false }, yaxis: { range: [0, 1], scaleanchor: "x", showgrid: false, zeroline: false } }), cfg);
      return st;
    }
    function draw() {
      const t = PT(), k = +kS.value;
      $("gwKVal").textContent = `${k} split${k === 1 ? "" : "s"} (${k + 1} leaves)`;
      const a = drawOne("gwLeaf", H.leaf, k), b = drawOne("gwLevel", H.level, k);
      const sse0 = H.leaf[0].sse;
      $("gwOut").textContent = `variance explained with ${k + 1} leaves: leaf-wise ${(100 * (1 - a.sse / sse0)).toFixed(1)}%, level-wise ${(100 * (1 - b.sse / sse0)).toFixed(1)}%. Deepest leaf: leaf-wise depth ${Math.max(...a.leaves.map((l) => l.depth))}, level-wise depth ${Math.max(...b.leaves.map((l) => l.depth))}.`;
      const ks = Array.from({ length: K + 1 }, (_, i) => i + 1);
      Plotly.react("gwCurve", [
        { x: ks, y: H.leaf.map((h) => 100 * (1 - h.sse / sse0)), mode: "lines+markers", name: "leaf-wise (LightGBM)", line: { color: t.amber, width: 3 } },
        { x: ks, y: H.level.map((h) => 100 * (1 - h.sse / sse0)), mode: "lines+markers", name: "level-wise (XGBoost default)", line: { color: C.blue, width: 3 } },
        { x: [k + 1, k + 1], y: [0, 100], mode: "lines", showlegend: false, line: { color: t.zero, dash: "dot", width: 1 } },
      ], lay(t, { xaxis: { title: "number of leaves", dtick: 2, gridcolor: t.grid }, yaxis: { title: "variance explained by one tree (%)", range: [0, 100], gridcolor: t.grid } }), cfg);
    }
    kS.addEventListener("input", draw);
    const pl = player($("gwPlay"), 650, () => { if (+kS.value >= K) return false; kS.value = +kS.value + 1; draw(); }, () => { kS.value = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
    window.__gw = H;
    onVisible($("gwLeaf"), () => { if (!reduceMotion) pl.start(); });
  })();

  /* =========================================================
     4. GOSS: keep the big gradients, sample the small ones
  ========================================================= */
  (function () {
    if (!$("goPlot")) return;
    const aS = $("goA"), bS = $("goB");
    // gradients mid-training: most points are already fitted (tiny gradients); one region is still wrong
    const N = 2000, xs = [], g = [];
    { const r = rng(61); for (let i = 0; i < N; i++) { const x = r(); xs.push(x); g.push(x > 0.85 && r() < 0.7 ? -1.2 + 0.35 * gauss(r) : 0.12 * gauss(r)); } }
    const ord = xs.map((_, i) => i).sort((p, q) => xs[p] - xs[q]);
    const TH = linspace(0.05, 0.95, 46);
    function gainCurve(idx, w) {
      // variance gain with weights: (sum w g)^2 / sum w on each side
      return TH.map((t) => {
        let GL = 0, WL = 0, GR = 0, WR = 0;
        idx.forEach((i, k) => { const wi = w[k]; if (xs[i] <= t) { GL += wi * g[i]; WL += wi; } else { GR += wi * g[i]; WR += wi; } });
        const Gt = GL + GR, Wt = WL + WR;
        return WL > 0 && WR > 0 ? GL * GL / WL + GR * GR / WR - Gt * Gt / Wt : 0;
      });
    }
    const all = ord, full = gainCurve(all, all.map(() => 1));
    function draw() {
      const t = PT(), a = +aS.value, b = +bS.value;
      $("goAVal").textContent = `${Math.round(100 * a)}%`;
      $("goBVal").textContent = `${Math.round(100 * b)}%`;
      const byMag = g.map((v, i) => i).sort((p, q) => Math.abs(g[q]) - Math.abs(g[p]));
      const topN = Math.round(a * N), randN = Math.round(b * N), fact = (1 - a) / b;
      const tr = [{ x: TH, y: full, mode: "lines", name: "gain using all data", line: { color: t.fg, width: 3 } }];
      let eG = 0, eU = 0;
      const R = 12;
      for (let rep = 0; rep < R; rep++) {
        const rr = rng(100 + rep), rest = byMag.slice(topN);
        for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
        const goIdx = byMag.slice(0, topN).concat(rest.slice(0, randN)), goW = goIdx.map((_, k) => (k < topN ? 1 : fact));
        const gc = gainCurve(goIdx, goW).map((v) => (v * N) / goW.reduce((s, w) => s + w, 0));
        const uni = byMag.slice(); for (let i = uni.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); [uni[i], uni[j]] = [uni[j], uni[i]]; }
        const uIdx = uni.slice(0, topN + randN), uc = gainCurve(uIdx, uIdx.map(() => 1)).map((v) => (v * N) / uIdx.length);
        eG += Math.sqrt(gc.reduce((s, v, i) => s + (v - full[i]) ** 2, 0) / TH.length);
        eU += Math.sqrt(uc.reduce((s, v, i) => s + (v - full[i]) ** 2, 0) / TH.length);
        if (rep < 6) {
          tr.push({ x: TH, y: gc, mode: "lines", name: "GOSS estimates", showlegend: rep === 0, line: { color: t.amber, width: 1.4 }, opacity: 0.8 });
          tr.push({ x: TH, y: uc, mode: "lines", name: "uniform random sample, same size", showlegend: rep === 0, line: { color: C.blue, width: 1.4, dash: "dot" }, opacity: 0.8 });
        }
      }
      Plotly.react("goPlot", tr, lay(t, { xaxis: { title: "split threshold on feature 1", gridcolor: t.grid }, yaxis: { title: "split gain", gridcolor: t.grid } }), cfg);
      window.__go = { eG: eG / R, eU: eU / R };
      $("goOut").textContent = `data used per tree: ${Math.round(100 * (a + b))}% (top ${Math.round(100 * a)}% by |gradient| + ${Math.round(100 * b)}% of the rest, upweighted ×${fact.toFixed(1)}). Average error of the gain curve: GOSS ${(eG / R).toFixed(2)} vs uniform sampling ${(eU / R).toFixed(2)}.`;
    }
    [aS, bS].forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. CATBOOST: target statistics and target leakage
  ========================================================= */
  (function () {
    if (!$("ctPlot")) return;
    const aS = $("ctA"), kS = $("ctK");
    let mode = "greedy";
    function data(K, seed) {
      // a categorical feature (say, aircraft tail number) with many rare values and a weak true effect
      const r = rng(seed), rate = Array.from({ length: K }, () => sig(-1 + 0.5 * gauss(r)));
      const w = Array.from({ length: K }, (_, c) => 1 / (c + 1) ** 0.9), wt = w.reduce((s, v) => s + v, 0);
      const draw1 = (q) => { let u = q() * wt, c = 0; while (u > w[c] && c < K - 1) { u -= w[c]; c++; } return c; };
      const mk = (n, q) => { const cat = [], y = []; for (let i = 0; i < n; i++) { const c = draw1(q); cat.push(c); y.push(+(q() < rate[c])); } return { cat, y }; };
      return { train: mk(3000, rng(seed + 1)), test: mk(3000, rng(seed + 2)), rate };
    }
    function auc(score, y) {
      const idx = score.map((_, i) => i).sort((p, q) => score[p] - score[q]);
      let rank = 0, sumPos = 0, nPos = 0, i = 0;
      while (i < idx.length) { let j = i; while (j + 1 < idx.length && score[idx[j + 1]] === score[idx[i]]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) if (y[idx[k]]) { sumPos += avg; nPos++; } i = j + 1; rank = j; }
      void rank;
      const nNeg = y.length - nPos;
      return (sumPos - (nPos * (nPos + 1)) / 2) / (nPos * nNeg);
    }
    let D = null, K = 0;
    function encode(a) {
      const T = D.train, n = T.y.length, p = T.y.reduce((s, v) => s + v, 0) / n;
      const cnt = new Array(K).fill(0), pos = new Array(K).fill(0);
      T.cat.forEach((c, i) => { cnt[c]++; pos[c] += T.y[i]; });
      const testTS = D.test.cat.map((c) => (pos[c] + a * p) / (cnt[c] + a));
      let trainTS;
      if (mode === "greedy") trainTS = T.cat.map((c) => (pos[c] + a * p) / (cnt[c] + a));
      else if (mode === "loo") trainTS = T.cat.map((c, i) => (pos[c] - T.y[i] + a * p) / (cnt[c] - 1 + a));
      else {
        // ordered: a random order; each example sees only the examples before it
        const r = rng(7), perm = T.cat.map((_, i) => i);
        for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
        const c2 = new Array(K).fill(0), p2 = new Array(K).fill(0);
        trainTS = new Array(n);
        for (const i of perm) { const c = T.cat[i]; trainTS[i] = (p2[c] + a * p) / (c2[c] + a); c2[c]++; p2[c] += T.y[i]; }
      }
      return { trainTS, testTS, p };
    }
    function draw() {
      const t = PT(), a = +aS.value, Kn = Math.round(10 ** +kS.value);
      $("ctAVal").textContent = a.toFixed(1);
      $("ctKVal").textContent = Kn.toLocaleString();
      if (!D || K !== Kn) { K = Kn; D = data(K, 31); }
      const E = encode(a);
      const aucTr = auc(E.trainTS, D.train.y), aucTe = auc(E.testTS, D.test.y);
      const oracle = auc(D.test.cat.map((c) => D.rate[c]), D.test.y);
      const hist = (vals, ys, cls, nm, col, dash) => ({ type: "histogram", x: vals.filter((_, i) => ys[i] === cls), histnorm: "probability", xbins: { start: 0, end: 1, size: 0.04 }, name: nm, marker: { color: col, line: { width: 0 } }, opacity: 0.55, legendgroup: nm });
      Plotly.react("ctPlot", [
        hist(E.trainTS, D.train.y, 1, "train: delayed", t.amber),
        hist(E.trainTS, D.train.y, 0, "train: on time", C.blue),
      ], lay(t, { barmode: "overlay", xaxis: { title: "encoded value of the category (training rows)", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "share of rows", gridcolor: t.grid } }), cfg);
      Plotly.react("ctTest", [
        hist(E.testTS, D.test.y, 1, "test: delayed", t.amber),
        hist(E.testTS, D.test.y, 0, "test: on time", C.blue),
      ], lay(t, { barmode: "overlay", xaxis: { title: "encoded value of the category (test rows)", range: [0, 1], gridcolor: t.grid }, yaxis: { title: "share of rows", gridcolor: t.grid } }), cfg);
      const nm = { greedy: "greedy target statistic", loo: "leave-one-out statistic", ordered: "ordered target statistic (CatBoost)" }[mode];
      $("ctOut").textContent = `${nm}: AUC on training rows ${aucTr.toFixed(3)}, on test rows ${aucTe.toFixed(3)} (the true rates would score ${oracle.toFixed(3)}). ${aucTr - aucTe > 0.05 ? "The training rows look far more predictive than they really are: target leakage." : "Training and test now agree: no leak."}`;
    }
    pillGroup("ct", (v) => { mode = v; draw(); });
    [aS, kS].forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();
})();
