/* =========================================================
   SVM ENGINE: kernels, SMO (classification), dual coordinate
   descent (regression). Pure functions, no DOM.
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

  /* ---------- kernels ---------- */
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  function kernelFn(spec) {
    if (spec.type === "poly") return (a, b) => Math.pow(1 + spec.scale * dot(a, b), spec.degree);
    if (spec.type === "rbf")
      return (a, b) => {
        let d = 0;
        for (let i = 0; i < a.length; i++) d += (a[i] - b[i]) ** 2;
        return Math.exp(-spec.gamma * d);
      };
    return dot; // linear
  }
  function gram(X, k) {
    const n = X.length, K = Array.from({ length: n }, () => new Float64Array(n));
    for (let i = 0; i < n; i++)
      for (let j = i; j < n; j++) K[i][j] = K[j][i] = k(X[i], X[j]);
    return K;
  }

  /* ---------- SMO (Platt, 1998) ----------
     Solves  max Σα − ½ΣΣ αᵢαⱼ yᵢyⱼ K(xᵢ,xⱼ)  s.t. 0 ≤ α ≤ C, Σ αᵢyᵢ = 0
     Decision function f(x) = Σ αᵢ yᵢ K(xᵢ, x) + b.
     opts.record: store {alpha, b, i, j} after every successful pair update. */
  function smo(X, y, C, kspec, opts = {}) {
    const n = X.length, tol = opts.tol ?? 1e-3, eps = 1e-7;
    const K = gram(X, kernelFn(kspec));
    const alpha = new Float64Array(n);
    let b = 0;
    const f = new Float64Array(n); // f(xᵢ) without b
    const r = rng(opts.seed ?? 7);
    const snaps = [];
    const E = (i) => f[i] + b - y[i];

    function takeStep(i1, i2) {
      if (i1 === i2) return false;
      const a1 = alpha[i1], a2 = alpha[i2], y1 = y[i1], y2 = y[i2];
      const E1 = E(i1), E2 = E(i2), s = y1 * y2;
      let L, H;
      if (y1 !== y2) {
        L = Math.max(0, a2 - a1);
        H = Math.min(C, C + a2 - a1);
      } else {
        L = Math.max(0, a1 + a2 - C);
        H = Math.min(C, a1 + a2);
      }
      if (H - L < 1e-12) return false;
      const k11 = K[i1][i1], k12 = K[i1][i2], k22 = K[i2][i2];
      const eta = k11 + k22 - 2 * k12;
      if (eta <= 1e-12) return false;
      let a2n = a2 + (y2 * (E1 - E2)) / eta;
      a2n = Math.min(H, Math.max(L, a2n));
      if (Math.abs(a2n - a2) < eps * (a2n + a2 + eps)) return false;
      const a1n = a1 + s * (a2 - a2n);
      const d1 = y1 * (a1n - a1), d2 = y2 * (a2n - a2);
      const b1 = b - E1 - d1 * k11 - d2 * k12;
      const b2 = b - E2 - d1 * k12 - d2 * k22;
      let bn;
      if (a1n > 1e-9 && a1n < C - 1e-9) bn = b1;
      else if (a2n > 1e-9 && a2n < C - 1e-9) bn = b2;
      else bn = (b1 + b2) / 2;
      for (let i = 0; i < n; i++) f[i] += d1 * K[i1][i] + d2 * K[i2][i];
      alpha[i1] = a1n;
      alpha[i2] = a2n;
      b = bn;
      if (opts.record && snaps.length < (opts.maxSnaps ?? 400)) snaps.push({ alpha: Array.from(alpha), b, i: i1, j: i2 });
      return true;
    }
    function examine(i2) {
      const y2 = y[i2], a2 = alpha[i2], E2 = E(i2), r2 = E2 * y2;
      if ((r2 < -tol && a2 < C) || (r2 > tol && a2 > 0)) {
        // 1) second-choice heuristic: maximize |E1 − E2| among free points
        let best = -1, bestGap = -1;
        for (let i = 0; i < n; i++) {
          if (alpha[i] > 0 && alpha[i] < C) {
            const g = Math.abs(E(i) - E2);
            if (g > bestGap) {
              bestGap = g;
              best = i;
            }
          }
        }
        if (best >= 0 && takeStep(best, i2)) return 1;
        // 2) all free points, random start; 3) everything
        const start = Math.floor(r() * n);
        for (let k = 0; k < n; k++) {
          const i = (start + k) % n;
          if (alpha[i] > 0 && alpha[i] < C && takeStep(i, i2)) return 1;
        }
        for (let k = 0; k < n; k++) {
          const i = (start + k) % n;
          if (takeStep(i, i2)) return 1;
        }
      }
      return 0;
    }
    let changed = 0, all = true, loops = 0;
    while ((changed > 0 || all) && loops < (opts.maxLoops ?? 5000)) {
      changed = 0;
      for (let i = 0; i < n; i++) if (all || (alpha[i] > 0 && alpha[i] < C)) changed += examine(i);
      if (all) all = false;
      else if (changed === 0) all = true;
      loops++;
    }
    // bias from the KKT conditions: average over margin support vectors (0 < α < C)
    const free = [];
    for (let i = 0; i < n; i++) if (alpha[i] > 1e-6 * C && alpha[i] < C * (1 - 1e-6)) free.push(i);
    if (free.length) b = free.reduce((s, i) => s + (y[i] - f[i]), 0) / free.length;
    else {
      // no point sits exactly on the margin: KKT only gives an interval for b; take its midpoint
      let lo = -Infinity, hi = Infinity;
      for (let i = 0; i < n; i++) {
        const atC = alpha[i] >= C * (1 - 1e-6);
        // α = 0 needs yᵢf(xᵢ) ≥ 1 ; α = C needs yᵢf(xᵢ) ≤ 1  (f = fᵢ + b)
        const bound = y[i] - f[i]; // value of b that puts the point exactly on its margin
        if ((y[i] > 0) !== atC) lo = Math.max(lo, bound);
        else hi = Math.min(hi, bound);
      }
      if (Number.isFinite(lo) && Number.isFinite(hi)) b = (lo + hi) / 2;
      else if (Number.isFinite(lo)) b = lo;
      else if (Number.isFinite(hi)) b = hi;
    }
    const dual = Array.from(alpha).reduce((s, a) => s + a, 0) - 0.5 * Array.from(alpha).reduce((s, a, i) => s + a * y[i] * f[i], 0);
    const kf = kernelFn(kspec);
    return {
      alpha: Array.from(alpha), b, K, snaps, free, dual,
      decision: (x) => {
        let s = b;
        for (let i = 0; i < n; i++) if (alpha[i] > 1e-9) s += alpha[i] * y[i] * kf(X[i], x);
        return s;
      },
      fTrain: Array.from(f).map((v) => v + b),
    };
  }

  /* ---------- SVR by dual coordinate descent ----------
     Standard dual: max −½ ββᵀK − ε‖β‖₁ + yᵀβ, |βᵢ| ≤ C, Σβᵢ = 0  (β = α − α*).
     We centre y and absorb the intercept into the kernel (K + 1), which removes the
     equality constraint and lets each βᵢ be updated in closed form:
       βᵢ ← clip( soft(yᵢ − Σ_{j≠i} K'ᵢⱼβⱼ, ε) / K'ᵢᵢ , −C, C ).           */
  function svr(X, y, C, eps, kspec, sweeps = 3000, bconst = 1) {
    const n = X.length, kf = kernelFn(kspec);
    const ybar = y.reduce((a, b) => a + b, 0) / n;
    const yc = y.map((v) => v - ybar);
    const K = gram(X, (a, b) => kf(a, b) + bconst);
    const beta = new Float64Array(n), f = new Float64Array(n);
    const soft = (z, t) => Math.sign(z) * Math.max(Math.abs(z) - t, 0);
    for (let s = 0; s < sweeps; s++) {
      let maxd = 0;
      for (let i = 0; i < n; i++) {
        const rest = f[i] - K[i][i] * beta[i];
        const nb = Math.min(C, Math.max(-C, soft(yc[i] - rest, eps) / K[i][i]));
        const d = nb - beta[i];
        if (d !== 0) {
          for (let j = 0; j < n; j++) f[j] += d * K[i][j];
          beta[i] = nb;
          maxd = Math.max(maxd, Math.abs(d));
        }
      }
      if (maxd < 1e-7) break;
    }
    return {
      beta: Array.from(beta),
      predict: (x) => {
        let s = ybar;
        for (let i = 0; i < n; i++) if (beta[i] !== 0) s += beta[i] * (kf(X[i], x) + bconst);
        return s;
      },
    };
  }

  /* ---------- datasets (all live in roughly [-3.5, 3.5]²) ---------- */
  function blobs(seed, n, sep, sd, separable) {
    const r = rng(seed), X = [], y = [];
    while (X.length < 2 * n) {
      const lab = X.length % 2 ? 1 : -1;
      const p = [lab * sep + sd * gauss(r), lab * sep * 0.8 + sd * gauss(r)];
      // for the separable set, keep a clear gap around the line x1 + 0.8 x2 = 0
      if (separable && lab * (p[0] + 0.8 * p[1]) < 0.9) continue;
      X.push(p);
      y.push(lab);
    }
    return { X, y };
  }
  function circles(seed, n) {
    const r = rng(seed), X = [], y = [];
    for (let i = 0; i < n; i++) {
      const lab = i % 2 ? 1 : -1;
      const rad = (lab < 0 ? 0.9 : 2.4) + 0.28 * gauss(r), th = 2 * Math.PI * r();
      X.push([rad * Math.cos(th), rad * Math.sin(th)]);
      y.push(lab);
    }
    return { X, y };
  }
  function xor(seed, n) {
    const r = rng(seed), X = [], y = [];
    for (let i = 0; i < n; i++) {
      const sx = r() < 0.5 ? -1 : 1, sy = r() < 0.5 ? -1 : 1;
      X.push([sx * 1.5 + 0.6 * gauss(r), sy * 1.5 + 0.6 * gauss(r)]);
      y.push(sx * sy);
    }
    return { X, y };
  }

  const api = { rng, gauss, kernelFn, gram, smo, svr, blobs, circles, xor };
  if (typeof module !== "undefined") module.exports = api;
  root.SVM = api;
})(typeof window !== "undefined" ? window : globalThis);
