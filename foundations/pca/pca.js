/* =========================================================
   PCA: interactive figures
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
  
  const PAL = ["#38bdf8", "#f59e0b", "#4ade80", "#a78bfa", "#f87171", "#f472b6", "#2dd4bf", "#facc15"];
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
  const fmt = (x, d = 2) => (+x).toFixed(d);
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", orange: "#f59e0b" };

  /* ---------- small linear-algebra helpers ---------- */
  // symmetric eigendecomposition by cyclic Jacobi rotations; returns values (descending) and unit vectors
  function eigSym(M) {
    const n = M.length, A = M.map((r) => r.slice()), V = A.map((_, i) => A.map((_, j) => +(i === j)));
    for (let sweep = 0; sweep < 50; sweep++) {
      let off = 0;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
      if (off < 1e-18) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-15) continue;
        const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), s = Math.sin(th);
        for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
        for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
      }
    }
    const vals = A.map((r, i) => r[i]);
    const ord = vals.map((_, i) => i).sort((a, b) => vals[b] - vals[a]);
    return { vals: ord.map((i) => vals[i]), vecs: ord.map((i) => V.map((r) => r[i])) };
  }
  const meanOf = (X) => X[0].map((_, j) => X.reduce((s, x) => s + x[j], 0) / X.length);
  function covOf(X, m) {
    const d = m.length, S = Array.from({ length: d }, () => new Array(d).fill(0));
    X.forEach((x) => { for (let a = 0; a < d; a++) { const da = x[a] - m[a]; for (let b = a; b < d; b++) S[a][b] += da * (x[b] - m[b]); } });
    for (let a = 0; a < d; a++) for (let b = a; b < d; b++) { S[a][b] /= X.length - 1; S[b][a] = S[a][b]; }
    return S;
  }
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const arrow = (x0, y0, x1, y1, color, width = 3) => ({ x: x1, y: y1, ax: x0, ay: y0, xref: "x", yref: "y", axref: "x", ayref: "y", showarrow: true, arrowhead: 2, arrowwidth: width, arrowcolor: color, text: "" });

  /* =========================================================
     1. MAXIMUM VARIANCE: spin a direction, watch variance kept vs lost
  ========================================================= */
  (function () {
    const host = $("vrPlot");
    if (!host) return;
    // departure delay vs arrival delay (minutes) for 80 flights
    const r = rng(21), X = [];
    for (let i = 0; i < 80; i++) { const dep = 22 + 12 * gauss(r); X.push([dep, 0.85 * dep - 4 + 5 * gauss(r)]); }
    const m = meanOf(X), S = covOf(X, m), E = eigSym(S);
    let centered = true;
    const ang = $("vrAng");
    const stats = (deg) => {
      const u = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)], c = centered ? m : [0, 0];
      let kept = 0, lost = 0;
      X.forEach((x) => { const d = [x[0] - c[0], x[1] - c[1]], p = dot(u, d); kept += p * p; lost += dot(d, d) - p * p; });
      return { u, c, kept: kept / (X.length - 1), lost: lost / (X.length - 1) };
    };
    const bestDeg = () => {
      if (centered) { let a = (Math.atan2(E.vecs[0][1], E.vecs[0][0]) * 180) / Math.PI; return ((a % 180) + 180) % 180; }
      let a = (Math.atan2(m[1], m[0]) * 180) / Math.PI; // uncentered: the top direction of the raw second-moment matrix
      const M2 = [[0, 0], [0, 0]]; X.forEach((x) => { M2[0][0] += x[0] * x[0]; M2[0][1] += x[0] * x[1]; M2[1][1] += x[1] * x[1]; }); M2[1][0] = M2[0][1];
      const e = eigSym(M2); a = (Math.atan2(e.vecs[0][1], e.vecs[0][0]) * 180) / Math.PI; return ((a % 180) + 180) % 180;
    };
    function draw() {
      const t = PT(), deg = +ang.value, s = stats(deg);
      $("vrAngVal").textContent = `${deg.toFixed(0)}°`;
      const proj = X.map((x) => { const p = dot(s.u, [x[0] - s.c[0], x[1] - s.c[1]]); return [s.c[0] + p * s.u[0], s.c[1] + p * s.u[1]]; });
      const seg = { x: [], y: [] };
      X.forEach((x, i) => { seg.x.push(x[0], proj[i][0], null); seg.y.push(x[1], proj[i][1], null); });
      const L = 200;
      Plotly.react(host, [
        { type: "scatter", mode: "lines", x: seg.x, y: seg.y, name: "lost: distance to the line", line: { color: C.red, width: 1 }, opacity: 0.55, hoverinfo: "skip" },
        { type: "scatter", mode: "lines", x: [s.c[0] - L * s.u[0], s.c[0] + L * s.u[0]], y: [s.c[1] - L * s.u[1], s.c[1] + L * s.u[1]], name: "direction u", line: { color: C.purple, width: 3 }, hoverinfo: "skip" },
        { type: "scatter", mode: "markers", x: X.map((p) => p[0]), y: X.map((p) => p[1]), name: "flights", marker: { size: 7, color: C.blue, line: { color: t.bg, width: 1 } }, hovertemplate: "dep %{x:.0f} min, arr %{y:.0f} min<extra></extra>" },
        { type: "scatter", mode: "markers", x: proj.map((p) => p[0]), y: proj.map((p) => p[1]), name: "kept: position along u", marker: { size: 5, color: C.green }, hoverinfo: "skip" },
        { type: "scatter", mode: "markers", x: [s.c[0]], y: [s.c[1]], name: centered ? "mean (line passes here)" : "origin (line passes here)", marker: { size: 12, symbol: "x-thin", line: { width: 3, color: t.fg } }, hoverinfo: "skip" },
      ], lay(t, {
        height: 430, legend: { orientation: "h", y: -0.2 },
        xaxis: { title: "departure delay (min)", range: [-10, 60], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero },
        yaxis: { title: "arrival delay (min)", range: [-15, 50], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero, scaleanchor: "x" },
      }), cfg);
      const degs = linspace(0, 180, 181), K = degs.map((d) => stats(d)), tot = K[0].kept + K[0].lost;
      Plotly.react("vrCurve", [
        { type: "scatter", mode: "lines", x: degs, y: K.map((k) => k.kept), name: "kept (variance along u)", line: { color: C.green, width: 3 } },
        { type: "scatter", mode: "lines", x: degs, y: K.map((k) => k.lost), name: "lost (squared distance to the line)", line: { color: C.red, width: 3 } },
        { type: "scatter", mode: "lines", x: [0, 180], y: [tot, tot], name: "kept + lost (constant)", line: { color: t.fg, width: 1.5, dash: "dot" } },
        { type: "scatter", mode: "markers", x: [deg, deg], y: [s.kept, s.lost], marker: { size: 11, color: [C.green, C.red], line: { color: t.fg, width: 1 } }, showlegend: false, hoverinfo: "skip" },
      ], lay(t, {
        height: 430, legend: { orientation: "h", y: -0.2 },
        xaxis: { title: "angle of u (degrees)", range: [0, 180], dtick: 30, gridcolor: t.grid },
        yaxis: { title: centered ? "per flight, in min²" : "per flight, in min² (about the origin)", rangemode: "tozero", gridcolor: t.grid },
      }), cfg);
      const b = bestDeg();
      $("vrOut").textContent = centered
        ? `At ${deg.toFixed(0)}°: kept ${fmt(s.kept, 1)}, lost ${fmt(s.lost, 1)}, total ${fmt(s.kept + s.lost, 1)} min². The best direction is ${b.toFixed(0)}° (the top eigenvector of S), where the kept variance equals the top eigenvalue λ₁ = ${fmt(E.vals[0], 1)} and the lost part equals λ₂ = ${fmt(E.vals[1], 1)}.`
        : `Without centering, the line is forced through the origin. The best direction (${b.toFixed(0)}°) now mostly points from the origin to the middle of the cloud: it describes where the data sit, not how they spread.`;
    }
    ang.addEventListener("input", draw);
    $("vrBest").addEventListener("click", () => { ang.value = Math.round(bestDeg()); draw(); });
    pillGroup("vrc", (v) => { centered = v === "on"; draw(); });
    draw();
    window.onRetheme.push(draw);
    window.__vr = () => ({ lam: E.vals, best: bestDeg(), check: stats(bestDeg()).kept });
  })();

  /* =========================================================
     2. SVD VIEW IN 3-D: the best plane through a 3-D cloud, and the 2-D scores
  ========================================================= */
  (function () {
    const host = $("sv3d");
    if (!host) return;
    // departure delay, arrival delay, taxi-out time (min) for 150 flights
    const r = rng(33), X = [];
    for (let i = 0; i < 150; i++) {
      const a = 20 * gauss(r), b = 6 * gauss(r);
      X.push([25 + a, 18 + 0.9 * a + 0.6 * b + 3 * gauss(r), 15 + 0.15 * a + b + 1.5 * gauss(r)]);
    }
    const m = meanOf(X), S = covOf(X, m), E = eigSym(S);
    const tot = E.vals.reduce((a, b) => a + b, 0);
    const Z = X.map((x) => { const d = x.map((v, j) => v - m[j]); return [dot(E.vecs[0], d), dot(E.vecs[1], d)]; });
    function draw() {
      const t = PT();
      const s = linspace(-2.6, 2.6, 2), u1 = E.vecs[0], u2 = E.vecs[1], a1 = Math.sqrt(E.vals[0]), a2 = Math.sqrt(E.vals[1]);
      const P = (i, j) => m.map((v, k) => v + s[i] * a1 * u1[k] + s[j] * a2 * u2[k]);
      const plane = { type: "mesh3d", x: [P(0, 0)[0], P(1, 0)[0], P(1, 1)[0], P(0, 1)[0]], y: [P(0, 0)[1], P(1, 0)[1], P(1, 1)[1], P(0, 1)[1]], z: [P(0, 0)[2], P(1, 0)[2], P(1, 1)[2], P(0, 1)[2]], i: [0, 0], j: [1, 2], k: [2, 3], color: C.purple, opacity: 0.25, name: "plane of PC1 and PC2", showlegend: true, hoverinfo: "skip" };
      const axis = (u, len, col, name) => ({ type: "scatter3d", mode: "lines", x: [m[0], m[0] + len * u[0]], y: [m[1], m[1] + len * u[1]], z: [m[2], m[2] + len * u[2]], line: { color: col, width: 8 }, name, hoverinfo: "skip" });
      Plotly.react(host, [
        { type: "scatter3d", mode: "markers", x: X.map((p) => p[0]), y: X.map((p) => p[1]), z: X.map((p) => p[2]), marker: { size: 3, color: C.blue }, name: "flights", hoverinfo: "skip" },
        plane, axis(u1, 2.5 * a1, C.green, "PC1"), axis(u2, 2.5 * a2, C.orange, "PC2"), axis(E.vecs[2], 2.5 * Math.sqrt(E.vals[2]), C.red, "PC3 (dropped)"),
      ], lay(t, {
        height: 440, uirevision: "sv", margin: { l: 0, r: 0, t: 0, b: 0 }, legend: { orientation: "h", y: 0 },
        scene: {
          xaxis: { title: "dep. delay", gridcolor: t.grid, color: t.fg }, yaxis: { title: "arr. delay", gridcolor: t.grid, color: t.fg }, zaxis: { title: "taxi-out", gridcolor: t.grid, color: t.fg },
          aspectmode: "data", camera: { eye: { x: 1.6, y: -1.5, z: 0.8 } },
        },
      }), cfg);
      Plotly.react("sv2d", [{ type: "scatter", mode: "markers", x: Z.map((z) => z[0]), y: Z.map((z) => z[1]), marker: { size: 6, color: C.blue, line: { color: t.bg, width: 1 } }, hoverinfo: "skip" }], lay(t, {
        height: 440, showlegend: false,
        xaxis: { title: "score on PC1", gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero },
        yaxis: { title: "score on PC2", gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero, scaleanchor: "x" },
      }), cfg);
      $("svOut").textContent = `Eigenvalues (variances along PC1, PC2, PC3): ${E.vals.map((v) => fmt(v, 1)).join(", ")} min². PC1 and PC2 keep ${fmt((100 * (E.vals[0] + E.vals[1])) / tot, 1)}% of the total variance, so the flat 2-D picture on the right loses only ${fmt((100 * E.vals[2]) / tot, 1)}%.`;
    }
    onVisible(host, draw);
    window.onRetheme.push(draw);
    window.__sv = () => ({ vals: E.vals, pct: (E.vals[0] + E.vals[1]) / tot });
  })();

  /* =========================================================
     3. CHOOSING k: PCA on small digit images (12×12 = 144 pixels)
  ========================================================= */
  (function () {
    const host = $("dgScree");
    if (!host) return;
    const P = 12, D = P * P;
    // seven-segment strokes in a unit box: [x0, y0, x1, y1] (y down)
    const SEG = { a: [0.25, 0.15, 0.75, 0.15], b: [0.75, 0.15, 0.75, 0.5], c: [0.75, 0.5, 0.75, 0.85], d: [0.25, 0.85, 0.75, 0.85], e: [0.25, 0.5, 0.25, 0.85], f: [0.25, 0.15, 0.25, 0.5], g: [0.25, 0.5, 0.75, 0.5] };
    const DIG = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
    function segDist(px, py, s) {
      const [x0, y0, x1, y1] = s, vx = x1 - x0, vy = y1 - y0, l2 = vx * vx + vy * vy;
      const tt = Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / l2));
      return Math.hypot(px - x0 - tt * vx, py - y0 - tt * vy);
    }
    let data = null;
    function build() {
      const r = rng(8), X = [], lab = [];
      for (let k = 0; k < 400; k++) {
        const dgt = k % 10, th = 0.07 + 0.05 * r(), sh = 0.25 * (r() - 0.5), sc = 0.85 + 0.2 * r(), ox = 0.08 * (r() - 0.5), oy = 0.08 * (r() - 0.5);
        const img = new Array(D);
        for (let i = 0; i < P; i++) for (let j = 0; j < P; j++) {
          // undo the random shear/scale/shift to find the point in the unit box
          let y = ((i + 0.5) / P - 0.5 - oy) / sc + 0.5, x = ((j + 0.5) / P - 0.5 - ox) / sc + 0.5;
          x -= sh * (y - 0.5);
          let dmin = Infinity;
          for (const sgl of DIG[dgt]) dmin = Math.min(dmin, segDist(x, y, SEG[sgl]));
          img[i * P + j] = Math.max(0, Math.min(1, 1.3 - dmin / th)) + 0.06 * gauss(r);
        }
        X.push(img); lab.push(dgt);
      }
      const m = meanOf(X), S = covOf(X, m), E = eigSym(S);
      const tot = E.vals.reduce((a, b) => a + Math.max(0, b), 0);
      const Zall = X.map((x) => { const d = x.map((v, j) => v - m[j]); return E.vecs.slice(0, 60).map((u) => dot(u, d)); });
      data = { X, lab, m, E, tot, Zall };
    }
    function tile(ctx, img, x0, y0, s, diverging = false) {
      const mx = diverging ? Math.max(1e-9, ...img.map(Math.abs)) : 1;
      for (let i = 0; i < P; i++) for (let j = 0; j < P; j++) {
        const v = img[i * P + j];
        if (diverging) {
          const q = Math.max(-1, Math.min(1, v / mx));
          ctx.fillStyle = q >= 0 ? `rgb(${255},${Math.round(255 * (1 - q))},${Math.round(255 * (1 - q))})` : `rgb(${Math.round(255 * (1 + q))},${Math.round(255 * (1 + q))},255)`;
        } else {
          const g = Math.round(255 * Math.max(0, Math.min(1, v)));
          ctx.fillStyle = `rgb(${g},${g},${g})`;
        }
        ctx.fillRect(x0 + j * s, y0 + i * s, s, s);
      }
    }
    const SHOW = [3, 11, 25, 36, 47, 52, 64, 79];
    function draw() {
      if (!data) return;
      const t = PT(), k = +$("dgK").value, { E, tot, m, X, Zall } = data;
      $("dgKVal").textContent = k;
      const pct = E.vals.slice(0, 40).map((v) => (100 * Math.max(0, v)) / tot);
      let c = 0;
      const cum = E.vals.slice(0, 60).map((v) => (c += (100 * Math.max(0, v)) / tot));
      Plotly.react(host, [
        { type: "bar", x: pct.map((_, i) => i + 1), y: pct, name: "variance explained by each component", marker: { color: pct.map((_, i) => (i < k ? C.green : t.grid)) } },
        { type: "scatter", mode: "lines", x: cum.map((_, i) => i + 1), y: cum, name: "cumulative (right axis)", yaxis: "y2", line: { color: C.purple, width: 3 } },
      ], lay(t, {
        height: 360, legend: { orientation: "h", y: -0.25 }, margin: { l: 50, r: 50, t: 10, b: 42 },
        xaxis: { title: "component", range: [0.5, 40.5], gridcolor: t.grid },
        yaxis: { title: "% of variance", gridcolor: t.grid, rangemode: "tozero" },
        yaxis2: { title: "cumulative %", overlaying: "y", side: "right", range: [0, 100], showgrid: false },
        shapes: [{ type: "line", x0: k + 0.5, x1: k + 0.5, y0: 0, y1: 1, yref: "paper", line: { color: t.fg, dash: "dot", width: 1.5 } }],
      }), cfg);
      const cv = $("dgCanvas"), ctx = cv.getContext && cv.getContext("2d");
      if (ctx) {
        const s = 4, w = P * s, gap = 6, lab = 92;
        cv.width = lab + SHOW.length * (w + gap); cv.height = 2 * (w + gap) + 4;
        ctx.fillStyle = t.bg; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = t.fg; ctx.font = "12px Inter, sans-serif";
        ctx.fillText("original", 4, w / 2 + 4); ctx.fillText(`k = ${k}`, 4, w + gap + w / 2 + 4);
        SHOW.forEach((idx, n) => {
          tile(ctx, X[idx], lab + n * (w + gap), 0, s);
          const rec = m.map((v, j) => v + Zall[idx].slice(0, k).reduce((a, z, q) => a + z * E.vecs[q][j], 0));
          tile(ctx, rec, lab + n * (w + gap), w + gap, s);
        });
      }
      const cc = $("dgComps"), c2 = cc.getContext && cc.getContext("2d");
      if (c2) {
        const s = 4, w = P * s, gap = 6, lab = 92;
        cc.width = lab + 9 * (w + gap); cc.height = w + 18;
        c2.fillStyle = t.bg; c2.fillRect(0, 0, cc.width, cc.height);
        c2.fillStyle = t.fg; c2.font = "12px Inter, sans-serif";
        c2.fillText("mean, PC1…", 4, w / 2 + 4);
        tile(c2, m, lab, 0, s);
        for (let q = 0; q < 8; q++) tile(c2, E.vecs[q], lab + (q + 1) * (w + gap), 0, s, true);
      }
      $("dgOut").textContent = `k = ${k}: each 144-pixel image is stored as ${k} numbers (its scores), plus the shared mean and ${k} component images. That keeps ${fmt(cum[k - 1], 1)}% of the variance.`;
      window.__dg = { k, cum: cum[k - 1], top: pct.slice(0, 5) };
    }
    $("dgK").addEventListener("input", draw);
    onVisible(host, () => setTimeout(() => { build(); draw(); }, 30));
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     4. PITFALLS: units and outliers change the components
  ========================================================= */
  (function () {
    const host = $("scPlot");
    if (!host) return;
    // flight distance (km) and arrival delay (min): delay is barely related to distance
    const r = rng(44), RAW = [];
    for (let i = 0; i < 70; i++) { const dist = 900 + 500 * gauss(r), z = gauss(r); RAW.push([dist, 15 + 10 * z + 0.006 * (dist - 900)]); }
    const mR = meanOf(RAW), sd = [0, 1].map((j) => Math.sqrt(RAW.reduce((s, x) => s + (x[j] - mR[j]) ** 2, 0) / (RAW.length - 1)));
    const STD = RAW.map((x) => [(x[0] - mR[0]) / sd[0], (x[1] - mR[1]) / sd[1]]);
    let mode = "raw";
    function draw() {
      const t = PT();
      let X = mode === "raw" ? RAW : STD.slice();
      if (mode === "outlier") X = X.concat([[0.3, 9]]);
      const m = meanOf(X), E = eigSym(covOf(X, m));
      const u = E.vecs[0], v = E.vecs[1], a = 2 * Math.sqrt(E.vals[0]), b = 2 * Math.sqrt(Math.max(E.vals[1], 0));
      const raw = mode === "raw";
      Plotly.react(host, [
        { type: "scatter", mode: "markers", x: X.map((p) => p[0]), y: X.map((p) => p[1]), marker: { size: 7, color: X.map((_, i) => (mode === "outlier" && i === X.length - 1 ? C.red : C.blue)), line: { color: t.bg, width: 1 } }, hoverinfo: "skip", showlegend: false },
      ], lay(t, {
        height: 420, showlegend: false,
        xaxis: { title: raw ? "distance (km)" : "distance (standardized)", gridcolor: t.grid, zeroline: false },
        yaxis: { title: raw ? "arrival delay (min)" : "delay (standardized)", gridcolor: t.grid, zeroline: false, scaleanchor: "x" },
        annotations: [arrow(m[0], m[1], m[0] + a * u[0], m[1] + a * u[1], C.green, 4), arrow(m[0], m[1], m[0] + b * v[0], m[1] + b * v[1], C.orange, 3),
          { x: m[0] + a * u[0], y: m[1] + a * u[1], text: "PC1", showarrow: false, xanchor: "left", font: { color: C.green, size: 14 } },
          { x: m[0] + b * v[0], y: m[1] + b * v[1], text: "PC2", showarrow: false, xanchor: "left", font: { color: C.orange, size: 14 } }],
      }), cfg);
      const share = (100 * E.vals[0]) / (E.vals[0] + E.vals[1]);
      const w = u.map((q) => Math.abs(q)), sgn = u[0] * u[1] >= 0 ? "+" : "−";
      $("scOut").textContent = raw
        ? `Raw units: kilometers vary by hundreds while minutes vary by tens, so PC1 = ${fmt(w[0], 3)}·distance ${sgn} ${fmt(w[1], 3)}·delay is essentially "distance" alone, with ${fmt(share, 2)}% of the variance. The delay barely matters, only because of its units. (The plot looks flat for the same reason: both axes are drawn to the same scale.)`
        : mode === "std"
        ? `Standardized (each feature divided by its standard deviation): PC1 = ${fmt(w[0], 2)}·distance ${sgn} ${fmt(w[1], 2)}·delay now weighs both features, and keeps ${fmt(share, 1)}% of the variance. This is PCA on the correlation matrix.`
        : `One extreme delay (red) is enough to swing PC1 to ${fmt(w[0], 2)}·distance ${sgn} ${fmt(w[1], 2)}·delay: squared distances let a single far point dominate the variance.`;
    }
    pillGroup("sc", (v) => { mode = v; draw(); });
    draw();
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     5. KERNEL PCA: unfolding two rings
  ========================================================= */
  (function () {
    const host = $("kpPlot");
    if (!host) return;
    const r = rng(55), X = [], y = [];
    for (let i = 0; i < 160; i++) {
      const outer = i % 2, rad = (outer ? 2.6 : 0.9) + 0.18 * gauss(r), a = 2 * Math.PI * r();
      X.push([rad * Math.cos(a), rad * Math.sin(a)]); y.push(outer);
    }
    const n = X.length;
    let mode = "kernel";
    // top-k eigenvectors of a symmetric PSD matrix by power iteration with deflation
    function topEig(K, k) {
      const out = [], A = K.map((row) => row.slice()), q = rng(9);
      for (let c = 0; c < k; c++) {
        let v = A.map(() => q() - 0.5), lam = 0;
        for (let it = 0; it < 300; it++) {
          const w = A.map((row) => dot(row, v)), nw = Math.hypot(...w) || 1;
          v = w.map((z) => z / nw); lam = nw;
        }
        out.push({ lam, v });
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) A[i][j] -= lam * v[i] * v[j];
      }
      return out;
    }
    function scores() {
      if (mode === "linear") {
        const m = meanOf(X), E = eigSym(covOf(X, m));
        return X.map((x) => { const d = [x[0] - m[0], x[1] - m[1]]; return [dot(E.vecs[0], d), dot(E.vecs[1], d)]; });
      }
      const g = +$("kpG").value;
      const K = X.map((a) => X.map((b) => Math.exp(-g * ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2))));
      // center in feature space: K̃ = K − 1K − K1 + 1K1 (1 = matrix of 1/n)
      const rowM = K.map((row) => row.reduce((s, v) => s + v, 0) / n), allM = rowM.reduce((s, v) => s + v, 0) / n;
      const Kc = K.map((row, i) => row.map((v, j) => v - rowM[i] - rowM[j] + allM));
      const ev = topEig(Kc, 2);
      return X.map((_, i) => ev.map((e) => Math.sqrt(Math.max(e.lam, 0)) * e.v[i]));
    }
    function draw() {
      const t = PT();
      $("kpGVal").textContent = fmt(+$("kpG").value, 2);
      $("kpGWrap").style.display = mode === "kernel" ? "" : "none";
      const Z = scores(), col = y.map((k) => (k ? t.amber : C.blue));
      Plotly.react(host, [{ type: "scatter", mode: "markers", x: X.map((p) => p[0]), y: X.map((p) => p[1]), marker: { size: 6, color: col, line: { color: t.bg, width: 1 } }, hoverinfo: "skip" }], lay(t, {
        height: 380, showlegend: false,
        xaxis: { title: "x₁", gridcolor: t.grid, range: [-3.6, 3.6] }, yaxis: { title: "x₂", gridcolor: t.grid, scaleanchor: "x" },
      }), cfg);
      const jit = rng(3);
      Plotly.react("kpProj", [
        { type: "scatter", mode: "markers", x: Z.map((z) => z[0]), y: Z.map(() => 0.6 * (jit() - 0.5)), marker: { size: 6, color: col, line: { color: t.bg, width: 1 } }, hoverinfo: "skip" },
      ], lay(t, {
        height: 380, showlegend: false,
        xaxis: { title: mode === "kernel" ? "score on kernel PC1" : "score on PC1 (linear)", gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero },
        yaxis: { visible: false, range: [-1, 1] },
      }), cfg);
      // how well does a single threshold on PC1 separate the rings?
      const s1 = Z.map((z) => z[0]), ord = s1.map((_, i) => i).sort((a, b) => s1[a] - s1[b]);
      let best = 0;
      for (let c = 0; c <= n; c++) {
        let ok = 0;
        ord.forEach((i, rnk) => { ok += (rnk < c ? 1 - y[i] : y[i]); });
        best = Math.max(best, ok, n - ok);
      }
      $("kpOut").textContent = mode === "linear"
        ? `Linear PCA only rotates the plane: the inner ring sits in the middle of the outer one along every direction, so one threshold on PC1 gets at most ${fmt((100 * best) / n, 0)}% of the points to the right side.`
        : best / n > 0.95
        ? `Kernel PCA (γ = ${fmt(+$("kpG").value, 2)}): the first kernel component sorts points by ring, and one threshold on it gets ${fmt((100 * best) / n, 0)}% right.`
        : +$("kpG").value < 0.5
        ? `Kernel PCA with γ = ${fmt(+$("kpG").value, 2)}: the kernel is so wide that it behaves almost like linear PCA, and one threshold gets only ${fmt((100 * best) / n, 0)}% right. Increase γ.`
        : `Kernel PCA with γ = ${fmt(+$("kpG").value, 2)}: the kernel is so narrow that each point only "sees" its close neighbors, and the first component picks up a piece of one ring instead (${fmt((100 * best) / n, 0)}% right). γ has to be tuned.`;
      window.__kp = { mode, acc: best / n };
    }
    pillGroup("kp", (v) => { mode = v; draw(); });
    $("kpG").addEventListener("change", draw);
    $("kpG").addEventListener("input", () => { $("kpGVal").textContent = fmt(+$("kpG").value, 2); });
    onVisible(host, () => setTimeout(draw, 30));
    window.onRetheme.push(draw);
  })();
})();
