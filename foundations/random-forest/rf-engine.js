/* =========================================================
   RANDOM FOREST ENGINE: CART trees on bootstrap samples with a
   random subset of m features at every split, out-of-bag
   tracking, and two kinds of variable importance. No DOM.
========================================================= */
(function (root) {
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

  /* ---------- one tree ----------
     idx: training rows for this tree (with repeats, from the bootstrap)
     task "class": y ∈ {0,1}, leaf value = share of class 1, impurity = Gini
     task "reg":   leaf value = mean,                    impurity = variance
     Nodes are stored in flat arrays for speed. */
  function growTree(X, y, idx, opt, r) {
    const p = X[0].length, task = opt.task;
    const feat = [], thr = [], left = [], right = [], val = [], imp = new Float64Array(p);
    const N = idx.length;

    function stats(ids) {
      let s = 0, s2 = 0;
      for (const i of ids) {
        s += y[i];
        s2 += y[i] * y[i];
      }
      const n = ids.length, m = s / n;
      return { n, m, impurity: task === "class" ? 2 * m * (1 - m) : s2 / n - m * m };
    }
    function node(ids, depth) {
      const id = feat.length;
      feat.push(-1); thr.push(0); left.push(-1); right.push(-1);
      const st = stats(ids);
      val.push(st.m);
      if (ids.length < 2 * opt.minLeaf || depth >= opt.maxDepth || st.impurity < 1e-12) return id;

      // choose m candidate features at random (without replacement)
      const cand = [];
      const pool = Array.from({ length: p }, (_, j) => j);
      for (let k = 0; k < Math.min(opt.mtry, p); k++) {
        const pick = k + Math.floor(r() * (p - k));
        [pool[k], pool[pick]] = [pool[pick], pool[k]];
        cand.push(pool[k]);
      }
      let best = null;
      const n = ids.length;
      for (const j of cand) {
        const ord = ids.slice().sort((a, b) => X[a][j] - X[b][j]);
        let sl = 0, s2l = 0, st_ = 0, s2t = 0;
        for (const i of ord) {
          st_ += y[i];
          s2t += y[i] * y[i];
        }
        for (let k = 0; k < n - 1; k++) {
          const i = ord[k];
          sl += y[i];
          s2l += y[i] * y[i];
          const a = X[i][j], b = X[ord[k + 1]][j];
          if (a === b) continue;
          const nl = k + 1, nr = n - nl;
          if (nl < opt.minLeaf || nr < opt.minLeaf) continue;
          const sr = st_ - sl, s2r = s2t - s2l;
          let child;
          if (task === "class") {
            const ml = sl / nl, mr = sr / nr;
            child = nl * 2 * ml * (1 - ml) + nr * 2 * mr * (1 - mr);
          } else child = s2l - (sl * sl) / nl + (s2r - (sr * sr) / nr);
          if (!best || child < best.child - 1e-12) best = { j, s: (a + b) / 2, child };
        }
      }
      if (!best) return id;
      const gain = n * st.impurity - best.child;
      if (gain <= 1e-12) return id;
      imp[best.j] += gain / N; // mean decrease in impurity (MDI), per tree
      const L = [], R = [];
      for (const i of ids) (X[i][best.j] <= best.s ? L : R).push(i);
      feat[id] = best.j;
      thr[id] = best.s;
      left[id] = node(L, depth + 1);
      right[id] = node(R, depth + 1);
      return id;
    }
    node(idx, 0);
    return { feat, thr, left, right, val, imp };
  }
  function predictTree(t, x) {
    let k = 0;
    while (t.feat[k] >= 0) k = x[t.feat[k]] <= t.thr[k] ? t.left[k] : t.right[k];
    return t.val[k];
  }

  /* ---------- forest ----------
     opts: { B, mtry, minLeaf, maxDepth, task, seed, bootstrap }            */
  function forest(X, y, opts) {
    const o = Object.assign({ B: 100, minLeaf: 1, maxDepth: 1e9, task: "class", seed: 1, bootstrap: true }, opts);
    if (!o.mtry) o.mtry = X[0].length;
    const r = rng(o.seed), n = X.length, trees = [], inbag = [];
    for (let b = 0; b < o.B; b++) {
      const idx = [], counts = new Uint16Array(n);
      for (let i = 0; i < n; i++) {
        const k = o.bootstrap ? Math.floor(r() * n) : i;
        idx.push(k);
        counts[k]++;
      }
      trees.push(growTree(X, y, idx, o, r));
      inbag.push(counts);
    }
    return { trees, inbag, opts: o, n };
  }
  // ensemble prediction from the first `upto` trees
  function predict(F, x, upto = F.trees.length) {
    let s = 0;
    for (let b = 0; b < upto; b++) s += predictTree(F.trees[b], x);
    return s / upto;
  }

  /* ---------- out-of-bag curve ----------
     After each tree b, every training point is predicted by the trees
     (among the first b) whose bootstrap sample did not contain it.        */
  function oobCurve(F, X, y) {
    const n = X.length, sum = new Float64Array(n), cnt = new Uint16Array(n), out = [];
    F.trees.forEach((t, b) => {
      for (let i = 0; i < n; i++)
        if (!F.inbag[b][i]) {
          sum[i] += predictTree(t, X[i]);
          cnt[i]++;
        }
      let err = 0, m = 0;
      for (let i = 0; i < n; i++) {
        if (!cnt[i]) continue;
        const p = sum[i] / cnt[i];
        err += F.opts.task === "class" ? ((p >= 0.5 ? 1 : 0) !== y[i] ? 1 : 0) : (p - y[i]) ** 2;
        m++;
      }
      out.push(m ? err / m : NaN);
    });
    return out;
  }

  /* ---------- importances ---------- */
  function mdi(F) {
    const p = F.trees[0].imp.length, s = new Array(p).fill(0);
    F.trees.forEach((t) => t.imp.forEach((v, j) => (s[j] += v)));
    const tot = s.reduce((a, b) => a + b, 0) || 1;
    return s.map((v) => v / tot);
  }
  // Breiman's OOB permutation importance: shuffle feature j among each tree's
  // out-of-bag points and record the increase in error, averaged over trees
  function permImportance(F, X, y, seed = 3) {
    const r = rng(seed), p = X[0].length, inc = new Array(p).fill(0);
    const loss = (pred, yy) => (F.opts.task === "class" ? ((pred >= 0.5 ? 1 : 0) !== yy ? 1 : 0) : (pred - yy) ** 2);
    F.trees.forEach((t, b) => {
      const oob = [];
      for (let i = 0; i < X.length; i++) if (!F.inbag[b][i]) oob.push(i);
      if (!oob.length) return;
      const base = oob.reduce((s, i) => s + loss(predictTree(t, X[i]), y[i]), 0) / oob.length;
      for (let j = 0; j < p; j++) {
        const shuffled = oob.map((i) => X[i][j]);
        for (let k = shuffled.length - 1; k > 0; k--) {
          const m = Math.floor(r() * (k + 1));
          [shuffled[k], shuffled[m]] = [shuffled[m], shuffled[k]];
        }
        let e = 0;
        oob.forEach((i, k) => {
          const x = X[i].slice();
          x[j] = shuffled[k];
          e += loss(predictTree(t, x), y[i]);
        });
        inc[j] += e / oob.length - base;
      }
    });
    return inc.map((v) => v / F.trees.length);
  }

  /* ---------- datasets ---------- */
  const RULE = (p) => (p[0] > 5.5 && p[1] < 6) || (p[0] < 3 && p[1] > 7);
  function grid2D(seed, n, noise) {
    const r = rng(seed), X = [], y = [];
    for (let i = 0; i < n; i++) {
      const p = [10 * r(), 10 * r()];
      let c = RULE(p) ? 1 : 0;
      if (r() < noise) c = 1 - c;
      X.push(p);
      y.push(c);
    }
    return { X, y };
  }
  // Friedman #1: 5 relevant inputs, 5 pure noise inputs
  function friedman1(seed, n, sd = 1) {
    const r = rng(seed), X = [], y = [];
    for (let i = 0; i < n; i++) {
      const x = Array.from({ length: 10 }, () => r());
      X.push(x);
      y.push(10 * Math.sin(Math.PI * x[0] * x[1]) + 20 * (x[2] - 0.5) ** 2 + 10 * x[3] + 5 * x[4] + sd * gauss(r));
    }
    return { X, y };
  }

  const api = { rng, gauss, growTree, predictTree, forest, predict, oobCurve, mdi, permImportance, grid2D, friedman1, RULE };
  if (typeof module !== "undefined") module.exports = api;
  root.RF = api;
})(typeof window !== "undefined" ? window : globalThis);
