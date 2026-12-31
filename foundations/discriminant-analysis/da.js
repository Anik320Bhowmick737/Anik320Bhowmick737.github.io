/* =========================================================
   DISCRIMINANT ANALYSIS: interactive figures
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
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171" };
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
  /* ---------- small linear algebra ---------- */
  const inv2 = (S) => { const d = S[0][0] * S[1][1] - S[0][1] * S[1][0]; return [[S[1][1] / d, -S[0][1] / d], [-S[1][0] / d, S[0][0] / d]]; };
  const det2 = (S) => S[0][0] * S[1][1] - S[0][1] * S[1][0];
  const quad2 = (Si, v) => v[0] * (Si[0][0] * v[0] + Si[0][1] * v[1]) + v[1] * (Si[1][0] * v[0] + Si[1][1] * v[1]);
  function chol2(S) { const l11 = Math.sqrt(S[0][0]), l21 = S[1][0] / l11; return [[l11, 0], [l21, Math.sqrt(S[1][1] - l21 * l21)]]; }
  function sampleMVN2(n, m, S, r) { const L = chol2(S), out = []; for (let i = 0; i < n; i++) { const z1 = gauss(r), z2 = gauss(r); out.push([m[0] + L[0][0] * z1, m[1] + L[1][0] * z1 + L[1][1] * z2]); } return out; }
  const mean2 = (P) => [0, 1].map((j) => P.reduce((s, p) => s + p[j], 0) / P.length);
  function cov2(P, m) { const S = [[0, 0], [0, 0]]; P.forEach((p) => { const d = [p[0] - m[0], p[1] - m[1]]; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) S[a][b] += d[a] * d[b]; }); return S.map((r) => r.map((v) => v / Math.max(1, P.length - 1))); }
  // Jacobi eigen-decomposition of a symmetric matrix: returns {vals, vecs (columns)}
  function jacobi(A0) {
    const n = A0.length, A = A0.map((r) => r.slice()), V = A.map((_, i) => A.map((__, j) => +(i === j)));
    for (let sweep = 0; sweep < 60; sweep++) {
      let off = 0;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
      if (off < 1e-20) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-15) continue;
        const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
        for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
        for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
      }
    }
    const idx = A.map((_, i) => i).sort((a, b) => A[b][b] - A[a][a]);
    return { vals: idx.map((i) => A[i][i]), vecs: idx.map((i) => V.map((row) => row[i])) };
  }
  const ellipse = (m, S, k) => { const L = chol2(S), th = linspace(0, 2 * Math.PI, 90); return { x: th.map((a) => m[0] + k * L[0][0] * Math.cos(a)), y: th.map((a) => m[1] + k * (L[1][0] * Math.cos(a) + L[1][1] * Math.sin(a))) }; };

  /* =========================================================
     1. ONE FEATURE: Bayes' rule with Gaussian classes
  ========================================================= */
  (function () {
    if (!$("g1Dens")) return;
    const S = { m1: $("g1M"), s0: $("g1S0"), s1: $("g1S1"), p: $("g1P") };
    let shared = true, s1Own = +S.s1.value; // the separate σ₁, remembered while the spreads are tied
    const npdf = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
    const XS = linspace(-6, 10, 400);
    function draw() {
      const t = PT(), m0 = 0, m1 = +S.m1.value, s0 = +S.s0.value, pi1 = +S.p.value, s1 = shared ? s0 : s1Own;
      S.s1.value = s1;
      $("g1MVal").textContent = m1.toFixed(1);
      $("g1S0Val").textContent = s0.toFixed(2);
      $("g1S1Val").textContent = s1.toFixed(2);
      $("g1PVal").textContent = pi1.toFixed(2);
      const pi0 = 1 - pi1, f0 = XS.map((x) => pi0 * npdf(x, m0, s0)), f1 = XS.map((x) => pi1 * npdf(x, m1, s1)), post = XS.map((x, i) => f1[i] / (f0[i] + f1[i]));
      // boundary: solve a x^2 + b x + c = 0
      const a = 1 / (2 * s0 * s0) - 1 / (2 * s1 * s1), b = m1 / (s1 * s1) - m0 / (s0 * s0), c = (m0 * m0) / (2 * s0 * s0) - (m1 * m1) / (2 * s1 * s1) + Math.log(pi1 / pi0) + Math.log(s0 / s1);
      let roots = [];
      if (Math.abs(a) < 1e-9) roots = [-c / b];
      else { const D = b * b - 4 * a * c; if (D >= 0) roots = [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)].sort((u, v) => u - v); }
      roots = roots.filter((x) => x > -6 && x < 10);
      const shapes = roots.map((x) => ({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color: C.purple, width: 2.5, dash: "dash" } }));
      Plotly.react("g1Dens", [
        { x: XS, y: f0, mode: "lines", fill: "tozeroy", fillcolor: "rgba(56,189,248,0.2)", name: "π₀ f₀(x): on time", line: { color: C.blue, width: 3 } },
        { x: XS, y: f1, mode: "lines", fill: "tozeroy", fillcolor: "rgba(250,204,21,0.2)", name: "π₁ f₁(x): delayed", line: { color: t.amber, width: 3 } },
      ], lay(t, { xaxis: { title: "x (e.g. inbound delay)", range: [-6, 10], gridcolor: t.grid }, yaxis: { title: "prior × density", rangemode: "tozero", gridcolor: t.grid }, shapes }), cfg);
      Plotly.react("g1Post", [{ x: XS, y: post, mode: "lines", name: "P(delayed | x)", line: { color: C.green, width: 3 } }], lay(t, {
        showlegend: false, xaxis: { title: "x", range: [-6, 10], gridcolor: t.grid }, yaxis: { title: "P(delayed | x)", range: [0, 1], gridcolor: t.grid }, shapes: shapes.concat([{ type: "line", x0: -6, x1: 10, y0: 0.5, y1: 0.5, line: { color: t.zero, width: 1, dash: "dot" } }]),
      }), cfg);
      $("g1Out").textContent = roots.length === 0 ? "one class wins everywhere in view: no boundary"
        : roots.length === 1 ? `one threshold at x = ${roots[0].toFixed(2)}: the log-odds is linear in x`
          : `two thresholds, at x = ${roots[0].toFixed(2)} and ${roots[1].toFixed(2)}: the wider class wins on both sides, because the log-odds is quadratic in x`;
    }
    pillGroup("g1v", (v) => { shared = v === "shared"; S.s1.disabled = shared; draw(); });
    S.s1.addEventListener("input", () => { if (!shared) s1Own = +S.s1.value; });
    Object.values(S).forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    S.s1.disabled = true;
    draw();
  })();

  /* =========================================================
     2. LDA with three classes: shared covariance, linear boundaries
  ========================================================= */
  (function () {
    if (!$("ldaPlot")) return;
    const rS = $("ldaR"), qx = $("ldaQx"), qy = $("ldaQy");
    const NAMES = ["on time", "short delay", "long delay"], MU = [[-1.8, -0.6], [0.6, 0.9], [2.4, -1.2]];
    const G = linspace(-5, 5, 81);
    function draw() {
      const t = PT(), rho = +rS.value, L = isLight();
      $("ldaRVal").textContent = rho.toFixed(2);
      $("ldaQxVal").textContent = (+qx.value).toFixed(2);
      $("ldaQyVal").textContent = (+qy.value).toFixed(2);
      const c = rho * 1.1 * 0.9, Strue = [[1.21, c], [c, 0.81]];
      const r = rng(9), P = MU.map((m) => sampleMVN2(70, m, Strue, r));
      const means = P.map(mean2), pi = P.map((p) => p.length / 210);
      // pooled within-class covariance
      const Sp = [[0, 0], [0, 0]];
      P.forEach((pts, k) => pts.forEach((p) => { const d = [p[0] - means[k][0], p[1] - means[k][1]]; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) Sp[a][b] += d[a] * d[b]; }));
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) Sp[a][b] /= 210 - 3;
      const Si = inv2(Sp);
      const delta = (x, k) => { const m = means[k], w = [Si[0][0] * m[0] + Si[0][1] * m[1], Si[1][0] * m[0] + Si[1][1] * m[1]]; return x[0] * w[0] + x[1] * w[1] - 0.5 * (m[0] * w[0] + m[1] * w[1]) + Math.log(pi[k]); };
      const Z = G.map((y) => G.map((x) => { const d = [0, 1, 2].map((k) => delta([x, y], k)); return d.indexOf(Math.max(...d)); }));
      const cols = [C.blue, t.amber, C.red];
      const fills = L ? ["rgba(2,132,199,0.16)", "rgba(217,119,6,0.16)", "rgba(220,38,38,0.14)"] : ["rgba(56,189,248,0.17)", "rgba(250,204,21,0.14)", "rgba(248,113,113,0.15)"];
      const tr = [{ type: "heatmap", x: G, y: G, z: Z, zmin: 0, zmax: 2, showscale: false, hoverinfo: "skip", colorscale: [[0, fills[0]], [0.5, fills[1]], [1, fills[2]]] }];
      P.forEach((pts, k) => {
        tr.push({ x: pts.map((p) => p[0]), y: pts.map((p) => p[1]), mode: "markers", name: NAMES[k], marker: { size: 6, color: cols[k], opacity: 0.8 } });
        const e = ellipse(means[k], Sp, 1), e2 = ellipse(means[k], Sp, 2);
        tr.push({ x: e.x, y: e.y, mode: "lines", showlegend: false, line: { color: cols[k], width: 2.5 }, hoverinfo: "skip" });
        tr.push({ x: e2.x, y: e2.y, mode: "lines", showlegend: false, line: { color: cols[k], width: 1, dash: "dot" }, hoverinfo: "skip" });
      });
      const q = [+qx.value, +qy.value];
      tr.push({ x: means.map((m) => m[0]), y: means.map((m) => m[1]), mode: "markers", name: "class means", marker: { size: 13, symbol: "x", color: t.fg, line: { width: 2 } } });
      tr.push({ x: [q[0]], y: [q[1]], mode: "markers", name: "query flight", marker: { size: 17, symbol: "star", color: C.green, line: { color: t.fg, width: 1.5 } } });
      Plotly.react("ldaPlot", tr, lay(t, { xaxis: { title: "feature 1", range: [-5, 5], gridcolor: t.grid, zeroline: false }, yaxis: { title: "feature 2", range: [-5, 5], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      const md = means.map((m) => Math.sqrt(quad2(Si, [q[0] - m[0], q[1] - m[1]]))), ed = means.map((m) => Math.hypot(q[0] - m[0], q[1] - m[1]));
      const ds = [0, 1, 2].map((k) => delta(q, k)), best = ds.indexOf(Math.max(...ds));
      $("ldaOut").innerHTML = NAMES.map((n, k) => `<span style="color:${cols[k]}">${n}</span>: Mahalanobis ${md[k].toFixed(2)} (Euclidean ${ed[k].toFixed(2)})`).join(" · ") + `<br>LDA predicts <b>${NAMES[best]}</b>: the nearest mean in Mahalanobis distance, adjusted by the priors.`;
    }
    [rS, qx, qy].forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. QDA and REGULARIZED DA: from LDA (α = 0) to QDA (α = 1)
  ========================================================= */
  (function () {
    if (!$("qdaPlot")) return;
    const aS = $("qdaA");
    let n = 30;
    const TRUE = [{ m: [-0.8, 0], S: [[0.35, 0], [0, 0.35]] }, { m: [0.8, 0.3], S: [[2.2, 1.3], [1.3, 1.6]] }];
    const G = linspace(-4, 4, 71);
    const TEST = (function () { const r = rng(500); return TRUE.map((c) => sampleMVN2(3000, c.m, c.S, r)); })();
    const logN = (x, m, S) => { const Si = inv2(S); return -0.5 * quad2(Si, [x[0] - m[0], x[1] - m[1]]) - 0.5 * Math.log(det2(S)); };
    const bayesErr = (function () { let e = 0; TEST.forEach((pts, k) => pts.forEach((x) => { const c = logN(x, TRUE[1].m, TRUE[1].S) > logN(x, TRUE[0].m, TRUE[0].S) ? 1 : 0; e += c !== k; })); return e / 6000; })();
    function fit(train) {
      const m = train.map(mean2), S = train.map((p, k) => cov2(p, m[k]));
      const Sp = [[0, 0], [0, 0]]; S.forEach((Sk, k) => { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) Sp[a][b] += Sk[a][b] * (train[k].length - 1); });
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) Sp[a][b] /= train[0].length + train[1].length - 2;
      return { m, S, Sp };
    }
    const Sal = (F, k, al) => F.S[k].map((row, a) => row.map((v, b) => al * v + (1 - al) * F.Sp[a][b]));
    const classify = (F, al, x) => (logN(x, F.m[1], Sal(F, 1, al)) > logN(x, F.m[0], Sal(F, 0, al)) ? 1 : 0);
    const AL = linspace(0, 1, 21);
    let F = null, curve = null;
    function refit() {
      // average the test error over 20 training sets of size n per class
      const fits = Array.from({ length: 20 }, (_, s) => { const r = rng(1000 + s * 13 + n); return fit(TRUE.map((c) => sampleMVN2(n, c.m, c.S, r))); });
      F = fits[0];
      curve = AL.map((al) => fits.reduce((acc, Fi) => { let e = 0; TEST.forEach((pts, k) => pts.forEach((x) => { e += classify(Fi, al, x) !== k; })); return acc + e / 6000; }, 0) / fits.length);
      window.__qda = { curve, bayesErr };
    }
    let train = null;
    function draw() {
      const t = PT(), al = +aS.value;
      $("qdaAVal").textContent = `${al.toFixed(2)}${al === 0 ? " (LDA)" : al === 1 ? " (QDA)" : ""}`;
      if (!train) { const r = rng(1000 + n); train = TRUE.map((c) => sampleMVN2(n, c.m, c.S, r)); }
      const Fi = fit(train);
      const Z = (a) => G.map((y) => G.map((x) => logN([x, y], Fi.m[1], Sal(Fi, 1, a)) - logN([x, y], Fi.m[0], Sal(Fi, 0, a))));
      const ZB = G.map((y) => G.map((x) => logN([x, y], TRUE[1].m, TRUE[1].S) - logN([x, y], TRUE[0].m, TRUE[0].S)));
      const line = (z, col, dash, nm, w = 3) => ({ type: "contour", x: G, y: G, z, showscale: false, contours: { start: 0, end: 0, size: 1, coloring: "none" }, line: { color: col, width: w, dash }, name: nm, showlegend: true, hoverinfo: "skip" });
      const pts = (k) => ({ x: train[k].map((p) => p[0]), y: train[k].map((p) => p[1]), mode: "markers", name: k ? "delayed (wide spread)" : "on time (tight)", marker: { size: 7, color: k ? t.amber : C.blue } });
      Plotly.react("qdaPlot", [
        pts(0), pts(1),
        line(ZB, C.purple, "dash", "Bayes boundary (true model)", 2),
        line(Z(al), C.green, "solid", `boundary at α = ${al.toFixed(2)}`),
      ], lay(t, { xaxis: { range: [-4, 4], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-4, 4], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      Plotly.react("qdaErr", [
        { x: AL, y: curve.map((v) => 100 * v), mode: "lines+markers", name: `test error, average of 20 training sets (${n} per class)`, line: { color: t.amber, width: 3 } },
        { x: [0, 1], y: [100 * bayesErr, 100 * bayesErr], mode: "lines", name: "Bayes error", line: { color: C.purple, width: 2, dash: "dash" } },
        { x: [al], y: [100 * curve[Math.round(al * 20)]], mode: "markers", showlegend: false, marker: { size: 14, color: C.green, line: { color: t.fg, width: 2 } } },
      ], lay(t, { xaxis: { title: "α: 0 = LDA (shared covariance) … 1 = QDA (one per class)", gridcolor: t.grid }, yaxis: { title: "test error (%)", gridcolor: t.grid } }), cfg);
      const bi = curve.indexOf(Math.min(...curve));
      $("qdaOut").textContent = `${n} flights per class: LDA ${(100 * curve[0]).toFixed(1)}%, QDA ${(100 * curve[20]).toFixed(1)}%, best α = ${AL[bi].toFixed(2)} with ${(100 * curve[bi]).toFixed(1)}% (Bayes ${(100 * bayesErr).toFixed(1)}%)`;
    }
    pillGroup("qdan", (v) => { n = +v; train = null; refit(); draw(); });
    aS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    onVisible($("qdaPlot"), () => { refit(); draw(); });
  })();

  /* =========================================================
     4. FISHER: the direction that best separates two classes
  ========================================================= */
  (function () {
    if (!$("fiPlot")) return;
    const thS = $("fiTh");
    const S = [[2.0, 1.5], [1.5, 1.4]], m0 = [-0.6, 0.6], m1 = [0.9, -0.1];
    const r = rng(77), P = [sampleMVN2(150, m0, S, r), sampleMVN2(150, m1, S, r)];
    const M = P.map(mean2), Sw = (function () { const A = cov2(P[0], M[0]), B = cov2(P[1], M[1]); return A.map((row, i) => row.map((v, j) => (v + B[i][j]) / 2)); })();
    const dm = [M[1][0] - M[0][0], M[1][1] - M[0][1]], Si = inv2(Sw);
    const fisher = [Si[0][0] * dm[0] + Si[0][1] * dm[1], Si[1][0] * dm[0] + Si[1][1] * dm[1]];
    const angDeg = (v) => ((Math.atan2(v[1], v[0]) * 180) / Math.PI + 180) % 180;
    const J = (u) => { const b = (u[0] * dm[0] + u[1] * dm[1]) ** 2, w = u[0] * (Sw[0][0] * u[0] + Sw[0][1] * u[1]) + u[1] * (Sw[1][0] * u[0] + Sw[1][1] * u[1]); return b / w; };
    const fa = angDeg(fisher), ma = angDeg(dm), Jmax = J([Math.cos((fa * Math.PI) / 180), Math.sin((fa * Math.PI) / 180)]);
    function draw() {
      const t = PT(), th = (+thS.value * Math.PI) / 180, u = [Math.cos(th), Math.sin(th)], R = 4.5;
      $("fiThVal").textContent = thS.value + "°";
      const proj = P.map((pts) => pts.map((p) => p[0] * u[0] + p[1] * u[1]));
      const tr = [];
      P.forEach((pts, k) => tr.push({ x: pts.map((p) => p[0]), y: pts.map((p) => p[1]), mode: "markers", name: k ? "delayed" : "on time", marker: { size: 5, color: k ? t.amber : C.blue, opacity: 0.6 } }));
      tr.push({ x: [-R * u[0], R * u[0]], y: [-R * u[1], R * u[1]], mode: "lines", name: "your projection direction", line: { color: C.green, width: 3 } });
      const dir = (a, col, nm, dash) => { const v = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]; return { x: [-R * v[0], R * v[0]], y: [-R * v[1], R * v[1]], mode: "lines", name: nm, line: { color: col, width: 1.5, dash } }; };
      tr.push(dir(fa, C.purple, "Fisher's direction S_W⁻¹(μ₁ − μ₀)", "dash"));
      tr.push(dir(ma, t.zero, "direction joining the means", "dot"));
      Plotly.react("fiPlot", tr, lay(t, { xaxis: { range: [-R, R], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-R, R], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      Plotly.react("fiHist", proj.map((v, k) => ({ type: "histogram", x: v, name: k ? "delayed" : "on time", opacity: 0.6, marker: { color: k ? t.amber : C.blue }, xbins: { start: -6, end: 6, size: 0.25 } })), lay(t, {
        barmode: "overlay", xaxis: { title: "projected value zᵀx", range: [-5, 5], gridcolor: t.grid }, yaxis: { title: "count", gridcolor: t.grid },
      }), cfg);
      const j = J(u);
      $("fiOut").textContent = `separation J = between-class / within-class variance = ${j.toFixed(2)} (${((100 * j) / Jmax).toFixed(0)}% of the best). Fisher's direction is at ${fa.toFixed(0)}°, while the line joining the means is at ${ma.toFixed(0)}° and only reaches ${((100 * J([Math.cos((ma * Math.PI) / 180), Math.sin((ma * Math.PI) / 180)])) / Jmax).toFixed(0)}%.`;
    }
    thS.addEventListener("input", draw);
    const pl = player($("fiPlay"), 45, () => { const v = +thS.value + 1; thS.value = v >= 180 ? 0 : v; draw(); if (v >= 180) return false; }, () => { thS.value = 0; });
    window.onRetheme.push(draw);
    draw();
    onVisible($("fiPlot"), () => { if (!reduceMotion) pl.start(); });
  })();

  /* =========================================================
     5. REDUCED-RANK LDA vs PCA in six dimensions
  ========================================================= */
  (function () {
    if (!$("rrPca")) return;
    const p = 6, K = 3, n = 120, r = rng(303);
    // within-class spread is large in features 1-2 (irrelevant) and small in 3-6; the classes differ only in 4-5
    const sd = [3, 2.5, 0.7, 0.7, 0.7, 0.7], MU = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 1.6, 0, 0], [0, 0, 0, 0.8, 1.5, 0]];
    const X = [], y = [];
    for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) { X.push(MU[k].map((m, j) => m + sd[j] * gauss(r))); y.push(k); }
    const mean = (rows) => Array.from({ length: p }, (_, j) => rows.reduce((s, x) => s + x[j], 0) / rows.length);
    const mu = mean(X), muk = [0, 1, 2].map((k) => mean(X.filter((_, i) => y[i] === k)));
    const T = Array.from({ length: p }, () => new Array(p).fill(0)), W = Array.from({ length: p }, () => new Array(p).fill(0)), B = Array.from({ length: p }, () => new Array(p).fill(0));
    X.forEach((x, i) => { for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) { T[a][b] += (x[a] - mu[a]) * (x[b] - mu[b]); W[a][b] += (x[a] - muk[y[i]][a]) * (x[b] - muk[y[i]][b]); } });
    muk.forEach((m) => { for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) B[a][b] += n * (m[a] - mu[a]) * (m[b] - mu[b]); });
    const pca = jacobi(T);
    // LDA: W^{-1/2} B W^{-1/2}
    const We = jacobi(W), Wmh = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (_, b) => We.vecs.reduce((s, v, k) => s + v[a] * v[b] / Math.sqrt(We.vals[k]), 0)));
    const mm = (P, Q) => P.map((row) => Q[0].map((_, j) => row.reduce((s, v, k) => s + v * Q[k][j], 0)));
    const Bs = mm(mm(Wmh, B), Wmh), Be = jacobi(Bs);
    const ldaDirs = Be.vecs.slice(0, 2).map((v) => Wmh.map((row) => row.reduce((s, w, k) => s + w * v[k], 0)));
    const proj = (dirs) => X.map((x) => dirs.map((d) => d.reduce((s, w, j) => s + w * (x[j] - mu[j]), 0)));
    const Zp = proj(pca.vecs.slice(0, 2)), Zl = proj(ldaDirs);
    function nearestAcc(Z) {
      const cen = [0, 1, 2].map((k) => { const pts = Z.filter((_, i) => y[i] === k); return [0, 1].map((j) => pts.reduce((s, z) => s + z[j], 0) / pts.length); });
      // standardize each axis by pooled within-class spread, then nearest centroid
      const sdv = [0, 1].map((j) => Math.sqrt(Z.reduce((s, z, i) => s + (z[j] - cen[y[i]][j]) ** 2, 0) / Z.length));
      return Z.reduce((s, z, i) => { const d = cen.map((c) => ((z[0] - c[0]) / sdv[0]) ** 2 + ((z[1] - c[1]) / sdv[1]) ** 2); return s + (d.indexOf(Math.min(...d)) === y[i]); }, 0) / Z.length;
    }
    const acc = { pca: nearestAcc(Zp), lda: nearestAcc(Zl) };
    window.__rr = { acc, pcaVals: pca.vals, ldaVals: Be.vals };
    function draw() {
      const t = PT(), cols = [C.blue, t.amber, C.red], NAMES = ["on time", "short delay", "long delay"];
      const sc = (Z) => [0, 1, 2].map((k) => ({ x: Z.filter((_, i) => y[i] === k).map((z) => z[0]), y: Z.filter((_, i) => y[i] === k).map((z) => z[1]), mode: "markers", name: NAMES[k], marker: { size: 5, color: cols[k], opacity: 0.75 } }));
      Plotly.react("rrPca", sc(Zp), lay(t, { xaxis: { title: "principal component 1", gridcolor: t.grid, zeroline: false }, yaxis: { title: "principal component 2", gridcolor: t.grid, zeroline: false } }), cfg);
      Plotly.react("rrLda", sc(Zl), lay(t, { xaxis: { title: "discriminant coordinate 1", gridcolor: t.grid, zeroline: false }, yaxis: { title: "discriminant coordinate 2", gridcolor: t.grid, zeroline: false } }), cfg);
      $("rrOut").textContent = `nearest-mean accuracy in the 2-D view: PCA ${(100 * acc.pca).toFixed(0)}%, LDA ${(100 * acc.lda).toFixed(0)}% (chance: 33%)`;
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. OUTLIERS: LDA vs logistic regression
  ========================================================= */
  (function () {
    if (!$("olPlot")) return;
    const nS = $("olN");
    const S = [[1, 0.3], [0.3, 1]], m0 = [-1, 0], m1 = [1, 0.4];
    const r = rng(41), base = [sampleMVN2(100, m0, S, r), sampleMVN2(100, m1, S, r)];
    const TE = (function () { const q = rng(42); return [sampleMVN2(2000, m0, S, q), sampleMVN2(2000, m1, S, q)]; })();
    const OUT = sampleMVN2(40, [7, 5.5], [[0.4, 0], [0, 0.4]], rng(43)); // far away, on the correct (delayed) side
    function lda(P) {
      const M = P.map(mean2), A = cov2(P[0], M[0]), B = cov2(P[1], M[1]);
      const n0 = P[0].length, n1 = P[1].length, Sp = A.map((row, i) => row.map((v, j) => (v * (n0 - 1) + B[i][j] * (n1 - 1)) / (n0 + n1 - 2)));
      const Si = inv2(Sp), dm = [M[1][0] - M[0][0], M[1][1] - M[0][1]], w = [Si[0][0] * dm[0] + Si[0][1] * dm[1], Si[1][0] * dm[0] + Si[1][1] * dm[1]];
      const mid = [(M[0][0] + M[1][0]) / 2, (M[0][1] + M[1][1]) / 2];
      return { w, b: -(w[0] * mid[0] + w[1] * mid[1]) + Math.log(n1 / n0) };
    }
    function logreg(P) {
      let w = [0, 0, 0];
      const rows = P[0].map((x) => [x, 0]).concat(P[1].map((x) => [x, 1]));
      for (let it = 0; it < 25; it++) {
        const g = [0, 0, 0], H = [[1e-6, 0, 0], [0, 1e-6, 0], [0, 0, 1e-6]];
        rows.forEach(([x, yv]) => { const z = [1, x[0], x[1]], pr = sig(w[0] + w[1] * x[0] + w[2] * x[1]), s = pr * (1 - pr); for (let a = 0; a < 3; a++) { g[a] += (pr - yv) * z[a]; for (let b = 0; b < 3; b++) H[a][b] += s * z[a] * z[b]; } });
        // solve the 3x3 system H d = g
        const A = H.map((row, i) => [...row, g[i]]);
        for (let c = 0; c < 3; c++) { let pv = c; for (let rr = c + 1; rr < 3; rr++) if (Math.abs(A[rr][c]) > Math.abs(A[pv][c])) pv = rr; [A[c], A[pv]] = [A[pv], A[c]]; for (let rr = c + 1; rr < 3; rr++) { const f = A[rr][c] / A[c][c]; for (let k = c; k < 4; k++) A[rr][k] -= f * A[c][k]; } }
        const d = [0, 0, 0]; for (let rr = 2; rr >= 0; rr--) { let v = A[rr][3]; for (let k = rr + 1; k < 3; k++) v -= A[rr][k] * d[k]; d[rr] = v / A[rr][rr]; }
        w = w.map((v, i) => v - d[i]);
      }
      return { w: [w[1], w[2]], b: w[0] };
    }
    const acc = (m) => TE.reduce((s, pts, k) => s + pts.reduce((a, x) => a + ((m.w[0] * x[0] + m.w[1] * x[1] + m.b > 0 ? 1 : 0) === k), 0), 0) / 4000;
    const lineOf = (m, nm, col, dash) => { const xs = [-5, 9]; return { x: xs, y: xs.map((x) => -(m.b + m.w[0] * x) / m.w[1]), mode: "lines", name: nm, line: { color: col, width: 3, dash } }; };
    const clean = { lda: lda(base), lr: logreg(base) };
    function draw() {
      const t = PT(), k = +nS.value;
      $("olNVal").textContent = k;
      const P = [base[0], base[1].concat(OUT.slice(0, k))], A = lda(P), Lr = logreg(P);
      Plotly.react("olPlot", [
        { x: P[0].map((p) => p[0]), y: P[0].map((p) => p[1]), mode: "markers", name: "on time", marker: { size: 6, color: C.blue } },
        { x: base[1].map((p) => p[0]), y: base[1].map((p) => p[1]), mode: "markers", name: "delayed", marker: { size: 6, color: t.amber } },
        { x: OUT.slice(0, k).map((p) => p[0]), y: OUT.slice(0, k).map((p) => p[1]), mode: "markers", name: "extreme delayed flights (correctly labeled)", marker: { size: 9, color: t.amber, symbol: "diamond", line: { color: t.fg, width: 1 } } },
        lineOf(A, "LDA boundary", C.purple, "solid"), lineOf(Lr, "logistic regression boundary", C.green, "dash"),
        lineOf(clean.lda, "LDA without the extreme points", t.zero, "dot"),
      ], lay(t, { xaxis: { range: [-5, 9], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-4.5, 7], gridcolor: t.grid, zeroline: false } }), cfg);
      $("olOut").textContent = `test accuracy on clean data: LDA ${(100 * acc(A)).toFixed(1)}% (was ${(100 * acc(clean.lda)).toFixed(1)}%), logistic ${(100 * acc(Lr)).toFixed(1)}% (was ${(100 * acc(clean.lr)).toFixed(1)}%)`;
    }
    nS.addEventListener("input", draw);
    player($("olPlay"), 120, () => { if (+nS.value >= 40) return false; nS.value = +nS.value + 1; draw(); }, () => { nS.value = 0; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();
})();
