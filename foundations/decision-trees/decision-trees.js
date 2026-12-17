/* =========================================================
   DECISION TREES: a small CART engine + interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const C0 = "#38bdf8"; // class 0 (on time)
  const C1 = "#f43f5e"; // class 1 (delayed)
  const FEAT = ["x₁", "x₂"];
  const cfg = { responsive: true, displayModeBar: false };

  /* ---------- numerics ---------- */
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
  const gini = (c) => {
    const n = c[0] + c[1];
    if (!n) return 0;
    const p = c[1] / n;
    return 2 * p * (1 - p);
  };
  const entropy = (c) => {
    const n = c[0] + c[1];
    let h = 0;
    c.forEach((k) => {
      if (k) h -= (k / n) * Math.log2(k / n);
    });
    return h;
  };
  const misclass = (c) => {
    const n = c[0] + c[1];
    return n ? Math.min(c[0], c[1]) / n : 0;
  };

  /* ---------- CART ----------
     data: { X: [[x1, x2], ...], y: [...] }, task "class" (y ∈ {0,1}) or "reg"
     impurity of a node is stored *per point*; split gain = N·I(parent) − N_L·I(L) − N_R·I(R)  */
  function nodeStats(data, idx, task) {
    if (task === "reg") {
      const n = idx.length;
      const mean = idx.reduce((s, i) => s + data.y[i], 0) / n;
      const sse = idx.reduce((s, i) => s + (data.y[i] - mean) ** 2, 0);
      return { n, mean, imp: sse / n, pred: mean };
    }
    const c = [0, 0];
    idx.forEach((i) => c[data.y[i]]++);
    return { n: idx.length, counts: c, imp: gini(c), pred: c[1] > c[0] ? 1 : 0 };
  }
  function bestSplit(data, idx, task, minLeaf) {
    let best = null;
    const parent = nodeStats(data, idx, task);
    const P = parent.n * parent.imp;
    for (let j = 0; j < data.X[0].length; j++) {
      const ord = idx.slice().sort((a, b) => data.X[a][j] - data.X[b][j]);
      // running sums for an O(n) scan per feature
      let nl = 0, sl = 0, ssl = 0;
      const cl = [0, 0];
      let st = 0, sst = 0;
      const ct = [0, 0];
      ord.forEach((i) => {
        st += data.y[i];
        sst += data.y[i] ** 2;
        if (task === "class") ct[data.y[i]]++;
      });
      for (let k = 0; k < ord.length - 1; k++) {
        const i = ord[k];
        nl++;
        sl += data.y[i];
        ssl += data.y[i] ** 2;
        if (task === "class") cl[data.y[i]]++;
        const a = data.X[i][j], b = data.X[ord[k + 1]][j];
        if (a === b) continue;
        const nr = ord.length - nl;
        if (nl < minLeaf || nr < minLeaf) continue;
        let child;
        if (task === "reg") {
          const sr = st - sl, ssr = sst - ssl;
          child = ssl - (sl * sl) / nl + (ssr - (sr * sr) / nr);
        } else {
          const cr = [ct[0] - cl[0], ct[1] - cl[1]];
          child = nl * gini(cl) + nr * gini(cr);
        }
        const gain = P - child;
        if (!best || gain > best.gain + 1e-12) best = { j, s: (a + b) / 2, gain };
      }
    }
    return best;
  }
  let NODE_ID = 0;
  function makeNode(data, idx, task, depth, bounds) {
    return Object.assign(nodeStats(data, idx, task), { id: NODE_ID++, idx, depth, bounds, left: null, right: null, split: null });
  }
  function applySplit(data, node, sp, task) {
    node.split = sp;
    const L = node.idx.filter((i) => data.X[i][sp.j] <= sp.s);
    const R = node.idx.filter((i) => data.X[i][sp.j] > sp.s);
    const bl = node.bounds.slice(), br = node.bounds.slice();
    bl[2 * sp.j + 1] = sp.s; // [x1min, x1max, x2min, x2max]
    br[2 * sp.j] = sp.s;
    node.left = makeNode(data, L, task, node.depth + 1, bl);
    node.right = makeNode(data, R, task, node.depth + 1, br);
  }
  // depth-first growth to maxDepth
  function growFull(data, task, { maxDepth = 30, minLeaf = 1 } = {}) {
    const root = makeNode(data, data.X.map((_, i) => i), task, 0, [0, 10, 0, 10]);
    (function rec(nd) {
      if (nd.depth >= maxDepth || nd.imp < 1e-12) return;
      const sp = bestSplit(data, nd.idx, task, minLeaf);
      if (!sp || sp.gain <= 1e-12) return;
      applySplit(data, nd, sp, task);
      rec(nd.left);
      rec(nd.right);
    })(root);
    return root;
  }
  // best-first growth: returns the sequence of trees after 0, 1, 2, ... splits
  function growBestFirst(data, task, maxSplits, minLeaf = 3) {
    const root = makeNode(data, data.X.map((_, i) => i), task, 0, [0, 10, 0, 10]);
    const order = [];
    for (let k = 0; k < maxSplits; k++) {
      let pick = null;
      leaves(root).forEach((lf) => {
        if (lf.imp < 1e-12) return;
        const sp = lf._cand === undefined ? (lf._cand = bestSplit(data, lf.idx, task, minLeaf)) : lf._cand;
        if (sp && sp.gain > 1e-9 && (!pick || sp.gain > pick.sp.gain)) pick = { lf, sp };
      });
      if (!pick) break;
      order.push(pick.lf.id);
      applySplit(data, pick.lf, pick.sp, task);
    }
    return { root, order };
  }
  function leaves(nd) {
    if (!nd.left) return [nd];
    return leaves(nd.left).concat(leaves(nd.right));
  }
  function predict(nd, x) {
    while (nd.left) nd = x[nd.split.j] <= nd.split.s ? nd.left : nd.right;
    return nd.pred;
  }
  // a copy of the tree where only the first k splits (in growth order) are applied
  function truncate(nd, allowed) {
    const c = Object.assign({}, nd);
    if (nd.left && allowed.has(nd.id)) {
      c.left = truncate(nd.left, allowed);
      c.right = truncate(nd.right, allowed);
    } else {
      c.left = c.right = null;
    }
    return c;
  }

  /* ---------- cost-complexity (weakest-link) pruning ----------
     R(t) = misclassified training points in node t / N            */
  function pruneSequence(root, N) {
    const R = (nd) => Math.min(nd.counts[0], nd.counts[1]) / N;
    const seq = [];
    let tree = cloneTree(root);
    seq.push({ alpha: 0, tree: cloneTree(tree), leaves: leaves(tree).length });
    while (tree.left) {
      let weakest = null;
      (function walk(nd) {
        if (!nd.left) return;
        const lv = leaves(nd);
        const RT = lv.reduce((s, l) => s + R(l), 0);
        const g = (R(nd) - RT) / (lv.length - 1);
        if (!weakest || g < weakest.g - 1e-12) weakest = { nd, g };
        walk(nd.left);
        walk(nd.right);
      })(tree);
      weakest.nd.left = weakest.nd.right = null;
      seq.push({ alpha: Math.max(weakest.g, 0), tree: cloneTree(tree), leaves: leaves(tree).length });
    }
    return seq;
  }
  function cloneTree(nd) {
    const c = Object.assign({}, nd);
    if (nd.left) {
      c.left = cloneTree(nd.left);
      c.right = cloneTree(nd.right);
    }
    return c;
  }

  /* ---------- drawing helpers ---------- */
  function regionShapes(root, opts = {}) {
    return leaves(root).map((lf) => {
      const pur = lf.counts ? Math.max(lf.counts[0], lf.counts[1]) / Math.max(lf.n, 1) : 1;
      const a = (0.1 + 0.32 * (pur - 0.5) * 2).toFixed(2);
      const col = lf.pred ? `rgba(244,63,94,${a})` : `rgba(56,189,248,${a})`;
      return {
        type: "rect", x0: lf.bounds[0], x1: lf.bounds[1], y0: lf.bounds[2], y1: lf.bounds[3],
        fillcolor: col, line: { color: opts.edge || "rgba(148,163,184,0.5)", width: 1 }, layer: "below",
      };
    });
  }
  function scatterTraces(data, t, size = 7) {
    return [0, 1].map((k) => ({
      x: data.X.filter((_, i) => data.y[i] === k).map((p) => p[0]),
      y: data.X.filter((_, i) => data.y[i] === k).map((p) => p[1]),
      mode: "markers", name: k ? "delayed (1)" : "on time (0)",
      marker: { size, color: k ? C1 : C0, line: { color: t.bg, width: 1 } },
    }));
  }
  const squareLayout = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 45, r: 10, t: 10, b: 42 },
        xaxis: { title: "x₁", range: [0, 10], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "x₂", range: [0, 10], gridcolor: t.grid, zeroline: false, scaleanchor: "x", scaleratio: 1 },
        legend: { orientation: "h", y: -0.18 },
      },
      extra,
    );

  // tree diagram as SVG (no library)
  function drawTreeSVG(el, root, { highlight = null, leafNames = true } = {}) {
    const t = PT();
    const light = t.bg === "#ffffff";
    const lv = leaves(root);
    let order = 0;
    const pos = new Map();
    let maxDepth = 0;
    (function place(nd) {
      maxDepth = Math.max(maxDepth, nd.depth);
      if (!nd.left) {
        pos.set(nd.id, { x: order++, d: nd.depth });
        return;
      }
      place(nd.left);
      place(nd.right);
      const a = pos.get(nd.left.id), b = pos.get(nd.right.id);
      pos.set(nd.id, { x: (a.x + b.x) / 2, d: nd.depth });
    })(root);
    let leafNo0 = 0;
    const leafName0 = new Map();
    lv.forEach((l) => leafName0.set(l.id, `R${++leafNo0}`));
    const labelOf = (nd) =>
      nd.left
        ? `${FEAT[nd.split.j]} ≤ ${nd.split.s.toFixed(2)}`
        : `${leafNames ? leafName0.get(nd.id) + " · " : ""}${nd.pred ? "delayed" : "on time"}`;
    const boxW = (nd) => Math.max(labelOf(nd).length * 7.4 + 20, 86);
    // spacing comes from the widest leaf, so neighbouring leaves never overlap
    const colW = Math.max(...lv.map(boxW)) + 14, rowH = 74, padY = 30;
    const padX = colW / 2 + 6;
    const W = Math.max(lv.length * colW, 320) + 2 * padX - colW;
    const H = maxDepth * rowH + 2 * padY + 34;
    const X = (p) => padX + p.x * colW + (W - 2 * padX - (lv.length - 1) * colW) / 2;
    const Y = (p) => padY + p.d * rowH;
    const fg = light ? "#0f172a" : "#e2e8f0";
    const muted = light ? "#64748b" : "#94a3b8";
    const nodeBg = light ? "#f1f5f9" : "#1e293b";
    let edges = "", nodes = "";
    let leafNo = 0;
    const leafName = new Map();
    lv.forEach((l) => leafName.set(l.id, `R${++leafNo}`));
    (function walk(nd) {
      const p = pos.get(nd.id);
      if (nd.left) {
        [nd.left, nd.right].forEach((ch, k) => {
          const q = pos.get(ch.id);
          edges += `<line x1="${X(p)}" y1="${Y(p) + 16}" x2="${X(q)}" y2="${Y(q) - 16}" stroke="${muted}" stroke-width="1.5"/>`;
          const mx = (X(p) + X(q)) / 2, my = (Y(p) + Y(q)) / 2;
          edges += `<text x="${mx + (k ? 8 : -8)}" y="${my}" font-size="11" fill="${muted}" text-anchor="${k ? "start" : "end"}">${k ? "no" : "yes"}</text>`;
        });
        walk(nd.left);
        walk(nd.right);
      }
      const hl = nd.id === highlight;
      const label = labelOf(nd);
      // counts shown as delayed / on time, like the worked example
      const sub = nd.counts ? `${nd.counts[1]} / ${nd.counts[0]}` : `ȳ = ${nd.pred.toFixed(2)}`;
      const w = boxW(nd);
      const fill = nd.left ? nodeBg : nd.pred ? "rgba(244,63,94,0.22)" : "rgba(56,189,248,0.22)";
      const stroke = hl ? "#fbbf24" : nd.left ? muted : nd.pred ? C1 : C0;
      nodes += `<g><rect x="${X(p) - w / 2}" y="${Y(p) - 16}" width="${w}" height="34" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${hl ? 3 : 1.4}"/>
        <text x="${X(p)}" y="${Y(p) - 1}" font-size="12.5" fill="${fg}" text-anchor="middle" font-weight="600">${label}</text>
        <text x="${X(p)}" y="${Y(p) + 13}" font-size="10.5" fill="${muted}" text-anchor="middle">${sub}</text></g>`;
    })(root);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:${Math.min(H * 1.25, 520)}px" font-family="Inter, system-ui, sans-serif" role="img" aria-label="Tree diagram">${edges}${nodes}</svg>`;
    return leafName;
  }

  /* ---------- datasets ---------- */
  function makeData2D(seed, n, noise, rule) {
    const r = rng(seed), X = [], y = [];
    for (let i = 0; i < n; i++) {
      const p = [+(10 * r()).toFixed(2), +(10 * r()).toFixed(2)];
      let c = rule(p) ? 1 : 0;
      if (r() < noise) c = 1 - c;
      X.push(p);
      y.push(c);
    }
    return { X, y };
  }
  const RULE = (p) => (p[0] > 5.5 && p[1] < 6) || (p[0] < 3 && p[1] > 7);

  /* =========================================================
     1. GROW A TREE, ONE SPLIT AT A TIME
  ========================================================= */
  (function () {
    if (!$("growPlot")) return;
    const data = makeData2D(3, 140, 0.05, RULE);
    NODE_ID = 0;
    const { root, order } = growBestFirst(data, "class", 8, 4);
    let k = 0, timer = null;

    function draw() {
      const t = PT();
      const tree = truncate(root, new Set(order.slice(0, k)));
      const newest = k ? order[k - 1] : null;
      const names = drawTreeSVG($("growTree"), tree, { highlight: newest });
      const shapes = regionShapes(tree);
      // highlight the newest cut
      if (newest !== null) {
        const nd = (function find(n) {
          if (!n) return null;
          if (n.id === newest) return n;
          return find(n.left) || find(n.right);
        })(tree);
        const b = nd.bounds, sp = nd.split;
        shapes.push(
          sp.j === 0
            ? { type: "line", x0: sp.s, x1: sp.s, y0: b[2], y1: b[3], line: { color: "#fbbf24", width: 4 } }
            : { type: "line", x0: b[0], x1: b[1], y0: sp.s, y1: sp.s, line: { color: "#fbbf24", width: 4 } },
        );
      }
      const ann = leaves(tree).map((lf) => ({
        x: (lf.bounds[0] + lf.bounds[1]) / 2, y: (lf.bounds[2] + lf.bounds[3]) / 2,
        text: `<b>${names.get(lf.id)}</b>`, showarrow: false,
        font: { color: t.fg, size: 13 }, bgcolor: t.bg === "#ffffff" ? "rgba(255,255,255,0.7)" : "rgba(15,23,42,0.6)",
      }));
      Plotly.react("growPlot", scatterTraces(data, t), squareLayout(t, { shapes, annotations: ann }), cfg);
      const acc = data.X.filter((x, i) => predict(tree, x) === data.y[i]).length / data.X.length;
      $("growK").textContent = k;
      $("growLeaves").textContent = leaves(tree).length;
      $("growAcc").textContent = `${(100 * acc).toFixed(0)}%`;
      $("growMsg").textContent =
        k === 0
          ? "One region, one prediction: the majority class. Press “Next split”."
          : (() => {
              const nd = (function find(n) {
                if (!n) return null;
                if (n.id === newest) return n;
                return find(n.left) || find(n.right);
              })(tree);
              return `Split ${k}: ${FEAT[nd.split.j]} ≤ ${nd.split.s.toFixed(2)} cuts one region in two (impurity drop ${(nd.split.gain / data.X.length).toFixed(3)} per point).`;
            })();
    }
    function stop() {
      clearInterval(timer);
      timer = null;
      $("growPlay").textContent = "▶ Play";
    }
    $("growNext").onclick = () => {
      stop();
      if (k < order.length) k++;
      draw();
    };
    $("growReset").onclick = () => {
      stop();
      k = 0;
      draw();
    };
    $("growPlay").onclick = () => {
      if (timer) return stop();
      if (k >= order.length) k = 0;
      $("growPlay").textContent = "❚❚ Pause";
      draw();
      timer = setInterval(() => {
        if (k >= order.length) return stop();
        k++;
        draw();
      }, 1400);
    };
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. REGRESSION SPLIT SCANNER (1D)
  ========================================================= */
  (function () {
    if (!$("scanPlot")) return;
    const r = rng(21), xs = [], ys = [];
    for (let i = 0; i < 40; i++) {
      const x = +(0.25 + (9.5 * (i + r())) / 40).toFixed(2);
      const m = x < 3.5 ? 2 : x < 7 ? 6 : 4;
      xs.push(x);
      ys.push(+(m + 0.7 * gauss(r)).toFixed(2));
    }
    const mids = xs.slice(0, -1).map((x, i) => (x + xs[i + 1]) / 2);
    const sse = (arr) => {
      const m = arr.reduce((a, b) => a + b, 0) / arr.length;
      return arr.reduce((a, b) => a + (b - m) ** 2, 0);
    };
    const total = sse(ys);
    const curve = mids.map((s) => sse(ys.filter((_, i) => xs[i] <= s)) + sse(ys.filter((_, i) => xs[i] > s)));
    const bestI = curve.indexOf(Math.min(...curve));
    const sl = $("scanS");

    function draw() {
      const t = PT(), s = +sl.value;
      const L = ys.filter((_, i) => xs[i] <= s), R = ys.filter((_, i) => xs[i] > s);
      const mL = L.length ? L.reduce((a, b) => a + b, 0) / L.length : NaN;
      const mR = R.length ? R.reduce((a, b) => a + b, 0) / R.length : NaN;
      const rss = (L.length ? sse(L) : 0) + (R.length ? sse(R) : 0);
      $("scanSVal").textContent = s.toFixed(2);
      $("scanRSS").textContent = rss.toFixed(2);
      $("scanMeans").textContent = `ȳ_L = ${L.length ? mL.toFixed(2) : "–"}, ȳ_R = ${R.length ? mR.toFixed(2) : "–"}`;
      const tr = [
        { x: xs, y: ys, mode: "markers", name: "data", marker: { size: 8, color: C0 } },
        { x: [0, s], y: [mL, mL], mode: "lines", name: "left mean", line: { color: "#a78bfa", width: 3 } },
        { x: [s, 10], y: [mR, mR], mode: "lines", name: "right mean", line: { color: "#4ade80", width: 3 } },
        { x: [s, s], y: [-1, 9], mode: "lines", name: "split s", line: { color: t.amber, width: 2, dash: "dot" } },
      ];
      // residual sticks
      xs.forEach((x, i) => {
        const m = x <= s ? mL : mR;
        if (Number.isFinite(m)) tr.push({ x: [x, x], y: [ys[i], m], mode: "lines", showlegend: false, hoverinfo: "skip", line: { color: "rgba(244,63,94,0.45)", width: 1 } });
      });
      Plotly.react("scanPlot", tr, {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 45, r: 10, t: 10, b: 42 },
        xaxis: { title: "x", range: [0, 10], gridcolor: t.grid }, yaxis: { title: "y", range: [-1, 9], gridcolor: t.grid },
        legend: { orientation: "h", y: -0.2 },
      }, cfg);
      Plotly.react("scanRSSPlot", [
        { x: mids, y: curve, mode: "lines+markers", name: "RSS_L + RSS_R", line: { color: "#a78bfa", width: 2.5 }, marker: { size: 4 } },
        { x: [0, 10], y: [total, total], mode: "lines", name: "no split", line: { color: t.zero, dash: "dash", width: 1 } },
        { x: [mids[bestI]], y: [curve[bestI]], mode: "markers", name: "best split", marker: { size: 13, color: "#4ade80", symbol: "star" } },
        { x: [s], y: [rss], mode: "markers", name: "current s", marker: { size: 11, color: t.amber } },
      ], {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 10, t: 10, b: 42 },
        xaxis: { title: "split point s", range: [0, 10], gridcolor: t.grid }, yaxis: { title: "RSS after the split", gridcolor: t.grid, rangemode: "tozero" },
        legend: { orientation: "h", y: -0.2 },
      }, cfg);
    }
    sl.addEventListener("input", draw);
    $("scanBest").onclick = () => {
      sl.value = mids[bestI].toFixed(2);
      draw();
    };
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. IMPURITY CURVES + "why concave matters" chord picture
  ========================================================= */
  (function () {
    if (!$("impPlot")) return;
    const F = {
      mis: { f: (p) => Math.min(p, 1 - p), name: "misclassification error", col: () => PT().amber },
      gini: { f: (p) => 2 * p * (1 - p), name: "Gini index", col: () => "#a78bfa" },
      ent: { f: (p) => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p)) / 2, name: "entropy ÷ 2", col: () => "#4ade80" },
    };
    // parent (200, 200). split A: (150,50)+(50,150). split B: (100,200)+(100,0). p = share of class 1
    const SPLITS = {
      A: { L: [150, 50], R: [50, 150] },
      B: { L: [100, 200], R: [100, 0] },
      C: { L: [40, 5], R: [30, 25] }, // parent (70, 30): both children keep majority "0"
    };
    let meas = "gini", split = "A";
    const grid = Array.from({ length: 201 }, (_, i) => i / 200);

    function draw() {
      const t = PT(), m = F[meas], S = SPLITS[split];
      const pL = S.L[1] / (S.L[0] + S.L[1]), pR = S.R[1] / (S.R[0] + S.R[1]);
      const N = S.L[0] + S.L[1] + S.R[0] + S.R[1];
      const pP = (S.L[1] + S.R[1]) / N;
      const wL = (S.L[0] + S.L[1]) / N, wR = 1 - wL;
      const iL = m.f(pL), iR = m.f(pR), iP = m.f(pP);
      const child = wL * iL + wR * iR;
      const tr = Object.entries(F).map(([k, v]) => ({
        x: grid, y: grid.map(v.f), mode: "lines", name: v.name,
        line: { color: v.col(), width: k === meas ? 3.5 : 1.5, dash: k === meas ? "solid" : "dot" },
      }));
      tr.push({ x: [pL, pR], y: [iL, iR], mode: "lines+markers", name: "children (chord)", line: { color: t.fg, width: 1.5, dash: "dash" }, marker: { size: 10, color: t.fg } });
      tr.push({ x: [pP], y: [iP], mode: "markers", name: "parent", marker: { size: 13, color: "#fbbf24", symbol: "diamond" } });
      tr.push({ x: [pP], y: [child], mode: "markers", name: "weighted children", marker: { size: 11, color: "#fbbf24", symbol: "circle-open", line: { width: 3, color: "#fbbf24" } } });
      tr.push({ x: [pP, pP], y: [child, iP], mode: "lines", name: "gain", line: { color: "#fbbf24", width: 4 } });
      Plotly.react("impPlot", tr, {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 10, t: 10, b: 42 },
        xaxis: { title: "p = share of class 1 in the node", range: [0, 1], gridcolor: t.grid },
        yaxis: { title: "impurity", range: [0, 0.56], gridcolor: t.grid },
        legend: { orientation: "h", y: -0.2 },
      }, cfg);
      // the curve is drawn as entropy ÷ 2 to share a scale; report true bits
      $("impGain").textContent = meas === "ent" ? `${(2 * (iP - child)).toFixed(4)} bits` : (iP - child).toFixed(4);
      $("impDesc").textContent = {
        A: "Split A: (200, 200) → (150, 50) + (50, 150)",
        B: "Split B: (200, 200) → (100, 200) + (100, 0)",
        C: "Split C: (70, 30) → (40, 5) + (30, 25)",
      }[split];
    }
    document.querySelectorAll("[data-imp]").forEach((b) =>
      b.addEventListener("click", () => {
        meas = b.dataset.imp;
        document.querySelectorAll("[data-imp]").forEach((x) => x.classList.toggle("active", x === b));
        draw();
      }),
    );
    document.querySelectorAll("[data-split]").forEach((b) =>
      b.addEventListener("click", () => {
        split = b.dataset.split;
        document.querySelectorAll("[data-split]").forEach((x) => x.classList.toggle("active", x === b));
        draw();
      }),
    );
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. FINAL TREE OF THE WORKED EXAMPLE (static diagram)
  ========================================================= */
  (function () {
    if (!$("flightTree")) return;
    function draw() {
      const t = PT(), light = t.bg === "#ffffff";
      const fg = light ? "#0f172a" : "#e2e8f0", muted = light ? "#64748b" : "#94a3b8", nb = light ? "#f1f5f9" : "#1e293b";
      const box = (x, y, w, label, sub, kind) => {
        const fill = kind === "y" ? "rgba(244,63,94,0.22)" : kind === "n" ? "rgba(56,189,248,0.22)" : nb;
        const st = kind === "y" ? C1 : kind === "n" ? C0 : muted;
        return `<rect x="${x - w / 2}" y="${y - 17}" width="${w}" height="36" rx="8" fill="${fill}" stroke="${st}" stroke-width="1.5"/>
          <text x="${x}" y="${y - 1}" font-size="13" fill="${fg}" text-anchor="middle" font-weight="600">${label}</text>
          <text x="${x}" y="${y + 13}" font-size="10.5" fill="${muted}" text-anchor="middle">${sub}</text>`;
      };
      const edge = (x1, y1, x2, y2, lab) =>
        `<line x1="${x1}" y1="${y1 + 19}" x2="${x2}" y2="${y2 - 17}" stroke="${muted}" stroke-width="1.5"/>
         <text x="${(x1 + x2) / 2 + (x2 < x1 ? -6 : 6)}" y="${(y1 + y2) / 2 + 2}" font-size="11.5" fill="${muted}" text-anchor="${x2 < x1 ? "end" : "start"}">${lab}</text>`;
      $("flightTree").innerHTML = `<svg viewBox="0 0 560 250" width="100%" style="max-height:330px" font-family="Inter, system-ui, sans-serif" role="img" aria-label="Final decision tree for the flight example">
        ${edge(280, 34, 90, 120, "Fog")}${edge(280, 34, 280, 120, "Rain")}${edge(280, 34, 470, 120, "Clear")}
        ${edge(280, 120, 190, 210, "Strong")}${edge(280, 120, 370, 210, "Calm")}
        ${box(280, 34, 150, "Weather?", "7 delayed / 7 on time", "")}
        ${box(90, 120, 130, "Delayed", "4 / 0", "y")}
        ${box(280, 120, 130, "Wind?", "3 / 2", "")}
        ${box(470, 120, 130, "On time", "0 / 5", "n")}
        ${box(190, 210, 130, "Delayed", "3 / 0", "y")}
        ${box(370, 210, 130, "On time", "0 / 2", "n")}
      </svg>`;
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. COST-COMPLEXITY PRUNING
  ========================================================= */
  (function () {
    if (!$("prunePlot")) return;
    const noisyRule = RULE;
    const train = makeData2D(8, 220, 0.15, noisyRule);
    const test = makeData2D(99, 2000, 0.15, noisyRule);
    NODE_ID = 0;
    const full = growFull(train, "class", { minLeaf: 1 });
    const seq = pruneSequence(full, train.X.length);
    const err = (tree, d) => d.X.filter((x, i) => predict(tree, x) !== d.y[i]).length / d.X.length;
    seq.forEach((s) => {
      s.train = err(s.tree, train);
      s.test = err(s.tree, test);
    });
    const bestTest = seq.reduce((b, s, i) => (s.test < seq[b].test ? i : b), 0);
    const sl = $("pruneA");
    sl.max = seq.length - 1;
    sl.value = 0;

    function draw() {
      const t = PT(), k = +sl.value, s = seq[k];
      $("pruneAVal").textContent = s.alpha.toFixed(4);
      $("pruneLeaves").textContent = s.leaves;
      $("pruneTrain").textContent = `${(100 * s.train).toFixed(1)}%`;
      $("pruneTest").textContent = `${(100 * s.test).toFixed(1)}%`;
      Plotly.react("prunePlot", scatterTraces(train, t, 6), squareLayout(t, { shapes: regionShapes(s.tree, { edge: "rgba(148,163,184,0.25)" }) }), cfg);
      Plotly.react("pruneCurve", [
        { x: seq.map((q) => q.leaves), y: seq.map((q) => 100 * q.train), mode: "lines+markers", name: "training error", line: { color: C0, width: 2.5, shape: "hv" }, marker: { size: 4 } },
        { x: seq.map((q) => q.leaves), y: seq.map((q) => 100 * q.test), mode: "lines+markers", name: "test error", line: { color: C1, width: 2.5, shape: "hv" }, marker: { size: 4 } },
        { x: [seq[bestTest].leaves], y: [100 * seq[bestTest].test], mode: "markers", name: "best test error", marker: { size: 14, symbol: "star", color: "#4ade80" } },
        { x: [s.leaves, s.leaves], y: [0, 50], mode: "lines", name: "current tree", line: { color: t.amber, dash: "dot", width: 2 } },
      ], {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 10, t: 10, b: 42 },
        xaxis: { title: "number of leaves |T| (log scale)", type: "log", gridcolor: t.grid },
        yaxis: { title: "error rate (%)", range: [0, 50], gridcolor: t.grid },
        legend: { orientation: "h", y: -0.2 },
      }, cfg);
    }
    sl.addEventListener("input", draw);
    $("pruneBest").onclick = () => {
      sl.value = bestTest;
      draw();
    };
    window.onRetheme.push(draw);
    draw();
    // expose for the text readout
    $("pruneFull").textContent = seq[0].leaves;
  })();

  /* =========================================================
     6. AXIS-ALIGNED STAIRCASE ON A DIAGONAL BOUNDARY
  ========================================================= */
  (function () {
    if (!$("diagPlot")) return;
    const data = makeData2D(31, 200, 0, (p) => p[0] + p[1] > 10);
    const sl = $("diagDepth");
    function draw() {
      const t = PT(), d = +sl.value;
      NODE_ID = 0;
      const tree = growFull(data, "class", { maxDepth: d, minLeaf: 1 });
      $("diagDepthVal").textContent = d;
      $("diagLeaves").textContent = leaves(tree).length;
      const acc = data.X.filter((x, i) => predict(tree, x) === data.y[i]).length / data.X.length;
      $("diagAcc").textContent = `${(100 * acc).toFixed(0)}%`;
      const shapes = regionShapes(tree, { edge: "rgba(148,163,184,0.25)" });
      shapes.push({ type: "line", x0: 0, y0: 10, x1: 10, y1: 0, line: { color: t.fg, width: 2.5, dash: "dash" } });
      Plotly.react("diagPlot", scatterTraces(data, t, 6), squareLayout(t, { shapes }), cfg);
    }
    sl.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     7. INSTABILITY: resample the data, get a different tree
  ========================================================= */
  (function () {
    if (!$("instA")) return;
    const base = makeData2D(3, 140, 0.1, RULE);
    let seed = 0;
    function boot(sd) {
      if (sd === 0) return base;
      const r = rng(1000 + sd), X = [], y = [];
      for (let i = 0; i < base.X.length; i++) {
        const k = Math.floor(r() * base.X.length);
        X.push(base.X[k]);
        y.push(base.y[k]);
      }
      return { X, y };
    }
    function panel(plotId, treeId, d) {
      const t = PT();
      NODE_ID = 0;
      const tree = growFull(d, "class", { maxDepth: 4, minLeaf: 3 });
      Plotly.react(plotId, scatterTraces(d, t, 6), squareLayout(t, { shapes: regionShapes(tree, { edge: "rgba(148,163,184,0.3)" }), showlegend: false, margin: { l: 40, r: 8, t: 8, b: 38 } }), cfg);
      drawTreeSVG($(treeId), tree, { leafNames: false });
      return tree;
    }
    function draw() {
      const a = panel("instA", "instTreeA", base);
      const b = panel("instB", "instTreeB", boot(seed));
      const rs = (tr) => `${FEAT[tr.split.j]} ≤ ${tr.split.s.toFixed(2)}`;
      $("instRootA").textContent = rs(a);
      $("instRootB").textContent = seed ? rs(b) : "(press “Resample”)";
      // how often the two trees disagree on a grid of points
      let dis = 0, tot = 0;
      for (let i = 0; i < 50; i++)
        for (let j = 0; j < 50; j++) {
          const x = [(i + 0.5) / 5, (j + 0.5) / 5];
          tot++;
          if (predict(a, x) !== predict(b, x)) dis++;
        }
      $("instDis").textContent = seed ? `${((100 * dis) / tot).toFixed(0)}%` : "–";
    }
    $("instResample").onclick = () => {
      seed++;
      draw();
    };
    window.onRetheme.push(draw);
    draw();
  })();

  // exported for tests
  if (typeof module !== "undefined") module.exports = { growFull, growBestFirst, pruneSequence, leaves, predict, makeData2D, RULE };
})();
