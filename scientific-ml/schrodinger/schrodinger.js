/* =========================================================
   THE SCHRÖDINGER EQUATION: interactive figures
   Units: ħ = m = 1. Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 56, r: 56, t: 10, b: 46 }, legend: { orientation: "h", y: -0.22 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", purple: "#a78bfa", pink: "#f472b6", green: "#4ade80", red: "#f87171" };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const light = () => document.documentElement.getAttribute("data-theme") === "light";
  const minus = (s) => String(s).replace(/^-/, "−");
  function looper(btn, tick, onStart) {
    const label = btn.textContent; let on = false;
    const stop = () => { on = false; btn.textContent = label; btn.classList.remove("active"); };
    const loop = () => { if (!on) return; if (tick() === false) return stop(); requestAnimationFrame(loop); };
    btn.addEventListener("click", () => { if (on) return stop(); if (onStart) onStart(); on = true; btn.textContent = "❚❚ Pause"; btn.classList.add("active"); requestAnimationFrame(loop); });
    return { stop, get on() { return on; } };
  }

  /* ---------- Crank–Nicolson: (1 + i dt/2 H) ψ_new = (1 − i dt/2 H) ψ_old, ψ = 0 at both ends ---------- */
  function makeCN(N, dx, dt, V) {
    const a = -1 / (2 * dx * dx), oi = (dt / 2) * a;
    const br = new Float64Array(N).fill(1), bi = Float64Array.from(V, (v) => (dt / 2) * (1 / (dx * dx) + v));
    const cr = new Float64Array(N), ci = new Float64Array(N), dr = new Float64Array(N), di = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      let mr = br[i], mi = bi[i];
      if (i > 0) { mr -= -oi * ci[i - 1]; mi -= oi * cr[i - 1]; }
      dr[i] = mr; di[i] = mi;
      const den = mr * mr + mi * mi; cr[i] = (oi * mi) / den; ci[i] = (oi * mr) / den;
    }
    const rr = new Float64Array(N), ri = new Float64Array(N);
    return function step(re, im) {
      for (let i = 0; i < N; i++) {
        const l = i > 0, r = i < N - 1, d = 1 / (dx * dx) + V[i];
        const hr = d * re[i] + a * ((l ? re[i - 1] : 0) + (r ? re[i + 1] : 0)), hi = d * im[i] + a * ((l ? im[i - 1] : 0) + (r ? im[i + 1] : 0));
        rr[i] = re[i] + (dt / 2) * hi; ri[i] = im[i] - (dt / 2) * hr;
      }
      for (let i = 0; i < N; i++) {
        let xr = rr[i], xi = ri[i];
        if (i > 0) { xr -= -oi * ri[i - 1]; xi -= oi * rr[i - 1]; }
        const den = dr[i] * dr[i] + di[i] * di[i];
        rr[i] = (xr * dr[i] + xi * di[i]) / den; ri[i] = (xi * dr[i] - xr * di[i]) / den;
      }
      re[N - 1] = rr[N - 1]; im[N - 1] = ri[N - 1];
      for (let i = N - 2; i >= 0; i--) { re[i] = rr[i] - (cr[i] * re[i + 1] - ci[i] * im[i + 1]); im[i] = ri[i] - (cr[i] * im[i + 1] + ci[i] * re[i + 1]); }
    };
  }
  /* ---------- lowest eigenpairs of the grid Hamiltonian (Sturm bisection + inverse iteration) ---------- */
  function eigLow(d, e, K) {
    const count = (x) => { let c = 0, q = d[0] - x; if (q < 0) c++; for (let i = 1; i < d.length; i++) { q = d[i] - x - (e * e) / (q === 0 ? 1e-300 : q); if (q < 0) c++; } return c; };
    let lo = Infinity, hi = -Infinity; for (const v of d) { lo = Math.min(lo, v - 2 * Math.abs(e)); hi = Math.max(hi, v + 2 * Math.abs(e)); }
    const vals = [], vecs = [], N = d.length;
    for (let k = 0; k < K; k++) { let a = lo, b = hi; for (let it = 0; it < 100; it++) { const m = (a + b) / 2; if (count(m) > k) b = m; else a = m; } vals.push((a + b) / 2); }
    for (const lam of vals) {
      const s = lam + 1e-10 * Math.max(1, Math.abs(lam)); const x = new Float64Array(N).fill(1);
      for (let it = 0; it < 3; it++) {
        const c = new Float64Array(N), y = new Float64Array(N); let m = d[0] - s; c[0] = e / m; y[0] = x[0] / m;
        for (let i = 1; i < N; i++) { m = d[i] - s - e * c[i - 1]; c[i] = e / m; y[i] = (x[i] - e * y[i - 1]) / m; }
        for (let i = N - 2; i >= 0; i--) y[i] -= c[i] * y[i + 1];
        let nrm = 0; for (const v of y) nrm += v * v; nrm = Math.sqrt(nrm); for (let i = 0; i < N; i++) x[i] = y[i] / nrm;
      }
      vecs.push(x);
    }
    return { vals, vecs };
  }
  // a glowing cloud strip for |ψ|², reused by the scenes
  function cloudScene(canvasId, plotId, X, P, pmax, extras) {
    const cv = $(canvasId), W = cv.clientWidth || 800, H = cv.clientHeight || 110, dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const gd = $(plotId), xa = gd && gd._fullLayout && gd._fullLayout.xaxis;
    const x0 = xa && xa._offset !== undefined ? xa._offset : 56, len = xa && xa._length ? xa._length : W - 112;
    const X0 = X[0], X1 = X[X.length - 1], px = (x) => x0 + ((x - X0) / (X1 - X0)) * len, cy = H * 0.5, band = H * 0.5;
    // a dark track, then the cloud as a horizontal gradient
    ctx.fillStyle = light() ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.04)"; ctx.fillRect(x0, cy - band / 2, len, band);
    const g = ctx.createLinearGradient(x0, 0, x0 + len, 0), step = Math.max(1, Math.floor(X.length / 400));
    for (let i = 0; i < X.length; i += step) {
      const v = Math.min(1, P[i] / pmax);
      g.addColorStop((X[i] - X0) / (X1 - X0), light() ? `rgba(2,132,199,${(0.9 * v).toFixed(3)})` : `rgba(125,211,252,${(0.95 * v).toFixed(3)})`);
    }
    ctx.fillStyle = g; ctx.fillRect(x0, cy - band / 2, len, band);
    if (extras) extras(ctx, px, cy, band, W, H);
  }
  const ink = () => (light() ? "#334155" : "#cbd5e1");

  /* =========================================================
     1. A FREE WAVE PACKET
  ========================================================= */
  (function () {
    if (!$("fPlot")) return;
    const L = 200, dx = 0.05, N = Math.round(L / dx), dt = 0.02, X = Float64Array.from({ length: N }, (_, i) => (i + 1) * dx);
    const V = new Float64Array(N), step = makeCN(N, dx, dt, V);
    let s0 = 4, k0 = 2, x0 = 50, t = 0, re, im, p0max = 1;
    function reset() {
      x0 = k0 === 0 ? 100 : 45; t = 0; re = new Float64Array(N); im = new Float64Array(N);
      const A = Math.pow(2 * Math.PI * s0 * s0, -0.25);
      for (let i = 0; i < N; i++) { const a = A * Math.exp(-((X[i] - x0) ** 2) / (4 * s0 * s0)); re[i] = a * Math.cos(k0 * X[i]); im[i] = a * Math.sin(k0 * X[i]); }
      p0max = 1 / Math.sqrt(2 * Math.PI * s0 * s0);
      draw();
    }
    function draw() {
      const tt = PT(), sig = s0 * Math.sqrt(1 + (t / (2 * s0 * s0)) ** 2), xc = x0 + k0 * t;
      const P = new Float64Array(N); let nrm = 0, mx = 0;
      for (let i = 0; i < N; i++) { P[i] = re[i] ** 2 + im[i] ** 2; nrm += P[i] * dx; mx += X[i] * P[i] * dx; }
      let v2 = 0; for (let i = 0; i < N; i++) v2 += (X[i] - mx / nrm) ** 2 * P[i] * dx;
      // plot only the part of the domain where something happens
      const lo = Math.max(0, Math.floor((Math.min(x0, xc) - 5 * Math.max(s0, sig) - 5) / dx)), hi = Math.min(N - 1, Math.ceil((Math.max(x0, xc) + 5 * Math.max(s0, sig) + 5) / dx));
      const xs = [], pr = [], pe = [], rp = [], sk = Math.max(1, Math.floor((hi - lo) / 1500));
      for (let i = lo; i <= hi; i += sk) { xs.push(X[i]); pr.push(P[i]); pe.push(Math.exp(-((X[i] - xc) ** 2) / (2 * sig * sig)) / Math.sqrt(2 * Math.PI * sig * sig)); rp.push(re[i]); }
      const amp = Math.pow(2 * Math.PI * s0 * s0, -0.25) * 1.1;
      const pr0 = Plotly.react("fPlot", [
        { x: xs, y: rp, mode: "lines", name: "Re ψ (the wiggles)", yaxis: "y2", line: { color: C.purple, width: 1 }, opacity: 0.7 },
        { x: xs, y: pr, mode: "lines", name: "|ψ|² (solver)", line: { color: C.blue, width: 3 } },
        { x: xs, y: pe, mode: "lines", name: "|ψ|² exact", line: { color: tt.amber, width: 2, dash: "dash" } },
      ], lay(tt, { xaxis: { title: "position x", gridcolor: tt.grid, range: [X[lo], X[hi]] }, yaxis: { title: "|ψ|², probability density", gridcolor: tt.grid, range: [0, p0max * 1.15] }, yaxis2: { title: "Re ψ", overlaying: "y", side: "right", range: [-amp, amp], showgrid: false } }), cfg);
      const scene = () => cloudScene("fScene", "fPlot", xs, pr, p0max, (ctx, px, cy, band, W) => {
        // a classical particle moving at the group velocity, for comparison
        ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(px(Math.max(xs[0], Math.min(xs[xs.length - 1], xc))), cy, 5, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = ink(); ctx.font = "12px Inter, sans-serif"; ctx.textAlign = "left"; ctx.fillText(W < 500 ? "glow: the electron · dot: a classical particle" : "glow: where the electron may be found · yellow dot: a classical particle at speed k₀", px(xs[0]), cy - band / 2 - 8);
      });
      scene(); if (pr0 && pr0.then) pr0.then(scene);
      $("fOut").textContent = `t = ${t.toFixed(1)}. Total probability ∫|ψ|² dx = ${nrm.toFixed(6)}. Center ⟨x⟩ = ${(mx / nrm).toFixed(2)} (classical x₀ + k₀t = ${xc.toFixed(2)}); width ${Math.sqrt(v2 / nrm).toFixed(3)} (exact σ₀√(1 + (t/2σ₀²)²) = ${sig.toFixed(3)}). Position spread × momentum spread = ${(Math.sqrt(v2 / nrm) / (2 * s0)).toFixed(3)} ≥ ½, with equality only at t = 0.`;
    }
    const loop = looper($("fPlay"), () => { for (let s = 0; s < 25; s++) step(re, im); t += 25 * dt; draw(); if (t >= 60) return false; });
    $("fReset").addEventListener("click", () => { loop.stop(); reset(); });
    pillGroup("fw", (v) => { s0 = +v; loop.stop(); reset(); });
    pillGroup("fk", (v) => { k0 = +v; loop.stop(); reset(); });
    window.onRetheme.push(draw); window.addEventListener("resize", draw);
    reset();
  })();

  /* =========================================================
     2. TUNNELING THROUGH A WALL
  ========================================================= */
  (function () {
    if (!$("tPlot")) return;
    const L = 200, dx = 0.05, N = Math.round(L / dx), dt = 0.02, X = Float64Array.from({ length: N }, (_, i) => (i + 1) * dx);
    const xb = 100, x0 = 55, s0 = 6, k0 = 2, E = k0 * k0 / 2, TMAX = 50;
    let V0 = 2.5, a = 1, t = 0, re, im, V, step, ball, p0max;
    function Tex(En) {
      if (V0 === 0) return 1;
      if (Math.abs(En - V0) < 1e-9) return 1 / (1 + (V0 * a * a) / 2);
      if (En < V0) { const k = Math.sqrt(2 * (V0 - En)); return 1 / (1 + (V0 * V0 * Math.sinh(k * a) ** 2) / (4 * En * (V0 - En))); }
      const k = Math.sqrt(2 * (En - V0)); return 1 / (1 + (V0 * V0 * Math.sin(k * a) ** 2) / (4 * En * (En - V0)));
    }
    function predicted() { // T averaged over the packet's momenta, |φ(k)|² ∝ exp(−2σ₀²(k − k₀)²)
      let num = 0, den = 0;
      for (let k = k0 - 6 / s0; k <= k0 + 6 / s0; k += 0.001) { const w = Math.exp(-2 * s0 * s0 * (k - k0) ** 2); num += w * Tex(k * k / 2); den += w; }
      return num / den;
    }
    function reset() {
      V0 = +$("tV").value; a = +$("tA").value; t = 0;
      $("tVVal").textContent = `${V0.toFixed(1)} (E = 2)`; $("tAVal").textContent = a.toFixed(1);
      V = Float64Array.from(X, (x) => (x >= xb && x < xb + a ? V0 : 0)); step = makeCN(N, dx, dt, V);
      re = new Float64Array(N); im = new Float64Array(N);
      const A = Math.pow(2 * Math.PI * s0 * s0, -0.25);
      for (let i = 0; i < N; i++) { const g = A * Math.exp(-((X[i] - x0) ** 2) / (4 * s0 * s0)); re[i] = g * Math.cos(k0 * X[i]); im[i] = g * Math.sin(k0 * X[i]); }
      ball = { x: x0, v: k0 }; p0max = 1 / Math.sqrt(2 * Math.PI * s0 * s0);
      draw();
    }
    function moveBall(T) {
      // a classical ball with energy E: passes over the wall (slower on top) if E > V₀, bounces if E < V₀
      let left = T;
      while (left > 1e-9) {
        const h = Math.min(left, 0.02); left -= h;
        const onWall = ball.x >= xb && ball.x < xb + a;
        if (!onWall && ball.v > 0 && ball.x < xb && ball.x + ball.v * h >= xb && E < V0) { ball.v = -ball.v; continue; }
        const speed = onWall ? Math.sqrt(Math.max(0, 2 * (E - V0))) : k0;
        ball.x += Math.sign(ball.v) * speed * h;
      }
    }
    function draw() {
      const tt = PT(), P = new Float64Array(N); let nrm = 0, pt = 0, pr = 0;
      for (let i = 0; i < N; i++) { P[i] = re[i] ** 2 + im[i] ** 2; nrm += P[i] * dx; if (X[i] >= xb + a) pt += P[i] * dx; else if (X[i] < xb) pr += P[i] * dx; }
      const lo = Math.floor(10 / dx), hi = Math.floor(190 / dx), sk = 3, xs = [], ps = [];
      for (let i = lo; i <= hi; i += sk) { xs.push(X[i]); ps.push(P[i]); }
      const Vmax = 4.5, scaleV = (p0max * 1.1) / Vmax;
      const pr0 = Plotly.react("tPlot", [
        { x: [xb, xb, xb + a, xb + a], y: [0, V0, V0, 0], mode: "lines", name: "wall V(x)", yaxis: "y2", fill: "toself", line: { color: tt.zero, width: 1 }, fillcolor: light() ? "rgba(100,116,139,0.35)" : "rgba(148,163,184,0.3)" },
        { x: [10, 190], y: [E, E], mode: "lines", name: "energy E = 2", yaxis: "y2", line: { color: tt.amber, width: 1.5, dash: "dot" } },
        { x: xs, y: ps, mode: "lines", name: "|ψ|²", line: { color: C.blue, width: 2.5 } },
      ], lay(tt, { xaxis: { title: "position x", gridcolor: tt.grid, range: [10, 190] }, yaxis: { title: "|ψ|²", gridcolor: tt.grid, range: [0, p0max * 1.1] }, yaxis2: { title: "potential V", overlaying: "y", side: "right", range: [0, Vmax], showgrid: false } }), cfg);
      const scene = () => cloudScene("tScene", "tPlot", xs, ps, p0max, (ctx, px, cy, band, W, H) => {
        // the wall, as bricks whose height shows V₀
        const wx = px(xb), ww = Math.max(4, px(xb + a) - px(xb)), wh = (V0 / 4) * (H - 24);
        ctx.fillStyle = light() ? "#b45309" : "#d97706";
        for (let y = H - 4; y > H - 4 - wh; y -= 8) ctx.fillRect(wx, Math.max(H - 4 - wh, y - 7), ww, Math.min(7, y - (H - 4 - wh)));
        // the classical ball, with the same energy
        ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(px(Math.max(10, Math.min(190, ball.x))), cy + band / 2 + 8, 5, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = ink(); ctx.font = "12px Inter, sans-serif"; ctx.textAlign = "left";
        ctx.fillText(W < 500 ? `glow: electron · yellow: ball · V₀ = ${V0.toFixed(1)}` : `glow: the electron (a wave) · yellow: a ball with the same energy · wall height V₀ = ${V0.toFixed(1)}`, px(10), 12);
      });
      scene(); if (pr0 && pr0.then) pr0.then(scene);
      const T = predicted(), done = t >= TMAX - 1e-9;
      $("tOut").textContent = `t = ${t.toFixed(1)}, total probability ${nrm.toFixed(6)}. Probability beyond the wall: ${(100 * pt).toFixed(2)}%, in front of it: ${(100 * pr).toFixed(2)}%.` +
        (done ? ` Final transmission ${(100 * pt).toFixed(2)}% vs the exact formula averaged over the packet's momenta: ${(100 * T).toFixed(2)}% (at exactly E = 2: ${(100 * Tex(E)).toFixed(2)}%).` : ` The exact formula predicts ${(100 * T).toFixed(2)}% once the packet has split.`) +
        (V0 > E ? " The ball, with E < V₀, always bounces back." : V0 > 0 ? " The ball rolls over the wall, yet part of the wave still reflects." : "");
    }
    const loop = looper($("tPlay"), () => { for (let s = 0; s < 25; s++) step(re, im); t += 25 * dt; moveBall(25 * dt); draw(); if (t >= TMAX - 1e-9) return false; }, () => { if (t >= TMAX - 1e-9) reset(); });
    $("tReset").addEventListener("click", () => { loop.stop(); reset(); });
    ["tV", "tA"].forEach((id) => $(id).addEventListener("input", () => { loop.stop(); reset(); }));
    window.onRetheme.push(draw); window.addEventListener("resize", draw);
    reset();
  })();

  /* =========================================================
     3. STATIONARY STATES
  ========================================================= */
  (function () {
    if (!$("sPlot")) return;
    const SETUPS = {
      box: { a: 0, b: 1, N: 600, V: () => 0, exact: (n) => ((n + 1) ** 2 * Math.PI ** 2) / 2, exactText: "n²π²/2" },
      ho: { a: -7, b: 7, N: 800, V: (x) => (x * x) / 2, exact: (n) => n + 0.5, exactText: "n + ½" },
      finite: { a: -6, b: 6, N: 1200, V: (x) => (Math.abs(x) < 1 ? -10 : 0), exact: null, exactText: "the transcendental matching conditions" },
      double: { a: -4, b: 4, N: 800, V: (x) => 0.5 * (x * x - 2.25) ** 2, exact: null },
    };
    let which = "box", sol = null, tMix = 0;
    // exact finite-well levels: k tan(k) = κ (even) and −k cot(k) = κ (odd), half-width 1, depth 10
    function finiteExact() {
      const V0 = 10, f = (E, odd) => { const k = Math.sqrt(2 * (E + V0)), q = Math.sqrt(-2 * E); return odd ? -k / Math.tan(k) - q : k * Math.tan(k) - q; }, out = [];
      for (let E = -V0 + 1e-6; E < -1e-3; E += 0.0005) for (const odd of [0, 1]) { const E2 = Math.min(E + 0.0005, -1e-6), f1 = f(E, odd), f2 = f(E2, odd); if (f1 * f2 < 0 && Math.abs(f1 - f2) < 5) { let lo = E, hi = E2; for (let it = 0; it < 60; it++) { const m = (lo + hi) / 2; if (f(lo, odd) * f(m, odd) <= 0) hi = m; else lo = m; } out.push((lo + hi) / 2); } }
      return out.sort((p, q) => p - q);
    }
    function solve() {
      const S = SETUPS[which], dx = (S.b - S.a) / (S.N + 1), X = [], d = new Float64Array(S.N);
      for (let i = 0; i < S.N; i++) { const x = S.a + (i + 1) * dx; X.push(x); d[i] = 1 / (dx * dx) + S.V(x); }
      const r = eigLow(d, -1 / (2 * dx * dx), 6);
      const keep = which === "finite" ? r.vals.filter((v) => v < 0).length : 5;
      const vecs = r.vecs.slice(0, keep).map((v) => { const s = Array.from(v, (u) => u / Math.sqrt(dx)); const mid = s.reduce((acc, u, i) => (Math.abs(u) > Math.abs(acc.u) ? { u, i } : acc), { u: 0, i: 0 }); return mid.u < 0 ? s.map((u) => -u) : s; });
      sol = { X, vals: r.vals.slice(0, keep), vecs, dx, S };
      tMix = 0; draw();
    }
    function draw() {
      const tt = PT(), { X, vals, vecs, S } = sol, n = vals.length;
      const Vx = X.map(S.V), spacing = n > 1 ? Math.min(...vals.slice(1).map((v, i) => v - vals[i])) : 1;
      const ymin = which === "finite" ? -10.8 : which === "box" ? -2 : 0, ymax = vals[n - 1] + spacing * (which === "finite" ? 1.2 : 0.9);
      const traces = [];
      if (which === "box") { traces.push({ x: [S.a, S.a, S.b, S.b], y: [ymax, ymin, ymin, ymax], mode: "lines", name: "V(x): walls", line: { color: tt.zero, width: 4 } }); }
      else traces.push({ x: X, y: Vx.map((v) => Math.min(v, ymax * 1.05)), mode: "lines", name: "potential V(x)", line: { color: tt.zero, width: 3 } });
      const cols = [C.blue, C.pink, C.green, "#fbbf24", C.purple, C.red];
      vecs.forEach((v, k) => {
        const mx = Math.max(...v.map(Math.abs)), sc = (0.42 * spacing) / mx;
        traces.push({ x: [S.a, S.b], y: [vals[k], vals[k]], mode: "lines", line: { color: cols[k], width: 1, dash: "dash" }, showlegend: false, hoverinfo: "skip" });
        traces.push({ x: X, y: v.map((u) => vals[k] + sc * u), mode: "lines", name: `state ${k}: E = ${minus(vals[k].toFixed(3))}`, line: { color: cols[k], width: 2 }, fill: "tonexty", fillcolor: cols[k] + "22" });
      });
      if (loop.on && n >= 2) {
        // equal mix of the two lowest states: |Ψ|² = (φ₀² + φ₁² + 2φ₀φ₁ cos((E₁ − E₀)t)) / 2
        const w = vals[1] - vals[0], cs = Math.cos(w * tMix), P = X.map((_, i) => 0.5 * (vecs[0][i] ** 2 + vecs[1][i] ** 2 + 2 * vecs[0][i] * vecs[1][i] * cs));
        const pm = Math.max(...vecs[0].map((u) => u * u), ...vecs[1].map((u) => u * u)), base = ymax - 0.02 * (ymax - ymin), sc = (0.55 * spacing) / pm;
        traces.push({ x: X, y: P.map((p) => base - sc * pm + sc * p), mode: "lines", name: "|Ψ|² of the mix", line: { color: "#facc15", width: 3 } });
      }
      Plotly.react("sPlot", traces, lay(tt, { margin: { l: 56, r: 16, t: 10, b: 46 }, xaxis: { title: "position x", gridcolor: tt.grid, range: [S.a, S.b] }, yaxis: { title: "energy", gridcolor: tt.grid, range: [ymin, ymax] } }), cfg);
      let check = "";
      if (S.exact) check = ` Exact ${S.exactText}: ` + vals.map((v, k) => `${v.toFixed(4)} vs ${S.exact(k).toFixed(4)}`).join(", ") + ".";
      if (which === "finite") { const ex = finiteExact(); check = ` Bound states (E < 0): ${vals.map((v) => minus(v.toFixed(3))).join(", ")}; exact from the matching conditions: ${ex.map((v) => minus(v.toFixed(3))).join(", ")}. Above E = 0 the particle is free, and the energies form a continuum.`; }
      if (which === "double") check = ` The two lowest levels are split by only ${(vals[1] - vals[0]).toFixed(4)}: the even and odd combinations of "left well" and "right well". A particle started in one well tunnels to the other in half a period, π / ΔE = ${(Math.PI / (vals[1] - vals[0])).toFixed(1)}.`;
      if (which === "box") check += " The energies grow as n²: levels spread out as you go up.";
      if (which === "ho") check += " The levels are evenly spaced, and the lowest is ½, not 0.";
      const mix = loop.on ? ` Mixing the lowest two: |Ψ|² sloshes with period 2π / (E₁ − E₀) = ${((2 * Math.PI) / (vals[1] - vals[0])).toFixed(3)} (t = ${tMix.toFixed(2)}).` : "";
      $("sOut").textContent = `Numerical energies on a ${S.N}-point grid.` + check + mix;
    }
    const loop = looper($("sPlay"), () => { const w = sol.vals[1] - sol.vals[0]; tMix += (2 * Math.PI / w) / 180; draw(); }, () => { tMix = 0; });
    pillGroup("sp", (v) => { which = v; loop.stop(); solve(); });
    window.onRetheme.push(draw);
    solve();
  })();

  /* =========================================================
     4. THE VARIATIONAL PRINCIPLE
  ========================================================= */
  (function () {
    if (!$("vPlotE")) return;
    const POT = { ho: (x) => (x * x) / 2, quartic: (x) => x ** 4, double: (x) => 0.5 * (x * x - 2.25) ** 2 };
    const a0 = -6, b0 = 6, N = 900, dx = (b0 - a0) / (N + 1), X = Array.from({ length: N }, (_, i) => a0 + (i + 1) * dx);
    let which = "ho", E0 = 0, g0 = null, curve = null;
    // energy of a trial function on the same grid as the eigen-solver, so the bound E ≥ E₀ holds exactly
    function energy(psi, V) {
      let num = 0, den = 0;
      for (let i = 0; i < N; i++) {
        const l = i > 0 ? psi[i - 1] : 0, r = i < N - 1 ? psi[i + 1] : 0;
        num += psi[i] * (-(l - 2 * psi[i] + r) / (2 * dx * dx) + V[i] * psi[i]); den += psi[i] * psi[i];
      }
      return num / den;
    }
    function setup() {
      const V = X.map(POT[which]), d = Float64Array.from(V, (v) => 1 / (dx * dx) + v), r = eigLow(d, -1 / (2 * dx * dx), 1);
      E0 = r.vals[0]; g0 = Array.from(r.vecs[0], (u) => Math.abs(u) / Math.sqrt(dx));
      const as = [], es = [];
      for (let al = 0.05; al <= 3.0001; al += 0.02) { as.push(al); es.push(energy(X.map((x) => Math.exp(-al * x * x)), V)); }
      curve = { as, es, V }; draw();
    }
    function draw() {
      const tt = PT(), al = +$("vA").value, psi = X.map((x) => Math.exp(-al * x * x)), E = energy(psi, curve.V);
      $("vAVal").textContent = al.toFixed(2);
      let nrm = 0; for (const u of psi) nrm += u * u * dx; const pn = psi.map((u) => u / Math.sqrt(nrm));
      const ib = curve.es.indexOf(Math.min(...curve.es));
      Plotly.react("vPlotE", [
        { x: curve.as, y: curve.es, mode: "lines", name: "E(α) of the guess", line: { color: C.blue, width: 3 } },
        { x: [0.05, 3], y: [E0, E0], mode: "lines", name: "true ground state E₀", line: { color: tt.amber, width: 2, dash: "dash" } },
        { x: [al], y: [E], mode: "markers", name: "your α", marker: { color: "#facc15", size: 12, line: { color: tt.fg, width: 1 } } },
      ], lay(tt, { margin: { l: 56, r: 16, t: 10, b: 46 }, xaxis: { title: "width parameter α", gridcolor: tt.grid }, yaxis: { title: "energy", gridcolor: tt.grid, range: [E0 - 0.08 * (Math.min(Math.max(...curve.es), E0 + 3) - E0), Math.min(Math.max(...curve.es), E0 + 3)] } }), cfg);
      Plotly.react("vPlotPsi", [
        { x: X, y: g0, mode: "lines", name: "true ground state", line: { color: tt.amber, width: 2, dash: "dash" } },
        { x: X, y: pn, mode: "lines", name: "Gaussian guess", line: { color: C.blue, width: 3 } },
        { x: X, y: curve.V.map((v) => Math.min(v, 6) / 6 * Math.max(...g0, ...pn)), mode: "lines", name: "potential (scaled)", line: { color: tt.zero, width: 1 } },
      ], lay(tt, { margin: { l: 56, r: 16, t: 10, b: 46 }, xaxis: { title: "position x", gridcolor: tt.grid, range: [-4, 4] }, yaxis: { title: "wavefunction", gridcolor: tt.grid } }), cfg);
      let note = "";
      if (which === "ho") note = " For the harmonic oscillator the true ground state is itself a Gaussian (α = ½), so the guess can be exact.";
      if (which === "quartic") note = " For x⁴ the true ground state is flatter-topped than a Gaussian, so even the best α stays a little above E₀.";
      if (which === "double") note = " The true ground state has two humps; a single Gaussian cannot follow it, and the best it can do stays well above E₀. A richer trial function (a neural network, for instance) fixes that: the family of guesses matters.";
      $("vOut").textContent = `Guess with α = ${al.toFixed(2)}: E = ${E.toFixed(4)} ≥ E₀ = ${E0.toFixed(4)} (gap ${(E - E0).toFixed(4)}). Best Gaussian: α ≈ ${curve.as[ib].toFixed(2)}, E = ${curve.es[ib].toFixed(4)}.` + note;
    }
    $("vA").addEventListener("input", draw);
    pillGroup("vp", (v) => { which = v; setup(); });
    window.onRetheme.push(draw);
    setup();
  })();
})();
