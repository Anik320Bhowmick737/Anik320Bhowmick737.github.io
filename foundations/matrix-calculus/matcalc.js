/* =========================================================
   MATRIX CALCULUS: interactive figures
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
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171" };
  const isLight = () => PT().bg === "#ffffff";
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const f3 = (v) => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);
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
  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function onVisible(el, fn) {
    if (typeof IntersectionObserver === "undefined" || !el) return fn();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.35 });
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
  const arrow = (x0, y0, x1, y1, color, width = 3) => ({
    x: x1, y: y1, ax: x0, ay: y0, xref: "x", yref: "y", axref: "x", ayref: "y",
    showarrow: true, arrowhead: 2, arrowsize: 1, arrowwidth: width, arrowcolor: color, text: "",
  });

  /* =========================================================
     1. ZOOM IN: every smooth map looks linear up close
  ========================================================= */
  (function () {
    if (!$("zoomIn")) return;
    const pxS = $("zmX"), pyS = $("zmY"), rS = $("zmR");
    const f = (x, y) => [x + 0.5 * Math.sin(1.5 * y), y + 0.35 * x * x];
    const J = (x, y) => [[1, 0.75 * Math.cos(1.5 * y)], [0.7 * x, 1]];
    function draw() {
      const t = PT(), px = +pxS.value, py = +pyS.value, r = 10 ** +rS.value;
      $("zmXVal").textContent = px.toFixed(2);
      $("zmYVal").textContent = py.toFixed(2);
      $("zmRVal").textContent = r < 0.01 ? r.toExponential(1) : r.toFixed(3);
      const Jp = J(px, py), fp = f(px, py), N = 6, S = 30;
      const inX = [], inY = [], outX = [], outY = [], linX = [], linY = [];
      for (let k = 0; k <= N; k++) {
        const s = -1 + (2 * k) / N;
        for (const dir of [0, 1]) {
          for (let i = 0; i <= S; i++) {
            const u = -1 + (2 * i) / S, dx = r * (dir ? s : u), dy = r * (dir ? u : s);
            inX.push(px + dx); inY.push(py + dy);
            const q = f(px + dx, py + dy);
            outX.push(q[0]); outY.push(q[1]);
            linX.push(fp[0] + Jp[0][0] * dx + Jp[0][1] * dy); linY.push(fp[1] + Jp[1][0] * dx + Jp[1][1] * dy);
          }
          inX.push(null); inY.push(null); outX.push(null); outY.push(null); linX.push(null); linY.push(null);
        }
      }
      // worst mismatch between the true image and the linear prediction, relative to the patch size
      let err = 0;
      for (let i = 0; i < outX.length; i++) if (outX[i] !== null) err = Math.max(err, Math.hypot(outX[i] - linX[i], outY[i] - linY[i]));
      const box = (cx, cy, half) => ({ range: [cx - half, cx + half], gridcolor: t.grid, zeroline: false, showticklabels: false });
      const half = 1.6 * r * Math.max(1, Math.hypot(...Jp[0]), Math.hypot(...Jp[1]));
      Plotly.react("zoomIn", [
        { x: inX, y: inY, mode: "lines", name: "a small square grid around x", line: { color: C.blue, width: 1.5 }, hoverinfo: "skip" },
        { x: [px], y: [py], mode: "markers", showlegend: false, marker: { size: 9, color: t.amber } },
      ], lay(t, { xaxis: box(px, py, 1.4 * r), yaxis: Object.assign(box(px, py, 1.4 * r), { scaleanchor: "x" }) }), cfg);
      Plotly.react("zoomOut", [
        { x: linX, y: linY, mode: "lines", name: "linear prediction f(x) + J dx", line: { color: C.green, width: 3, dash: "dot" }, hoverinfo: "skip" },
        { x: outX, y: outY, mode: "lines", name: "true image f(x + dx)", line: { color: C.purple, width: 1.6 }, hoverinfo: "skip" },
        { x: [fp[0]], y: [fp[1]], mode: "markers", showlegend: false, marker: { size: 9, color: t.amber } },
      ], lay(t, { xaxis: box(fp[0], fp[1], half), yaxis: Object.assign(box(fp[0], fp[1], half), { scaleanchor: "x" }) }), cfg);
      $("zmJ").textContent = `J = [[${f3(Jp[0][0])}, ${f3(Jp[0][1])}], [${f3(Jp[1][0])}, ${f3(Jp[1][1])}]]`;
      $("zmErr").textContent = `${(100 * err / r).toFixed(2)}% of the patch size`;
    }
    [pxS, pyS, rS].forEach((s) => s.addEventListener("input", draw));
    const zp = player($("zmPlay"), 40, () => {
      const v = +rS.value - 0.025;
      rS.value = Math.max(-2.5, v);
      draw();
      if (v <= -2.5) return false;
    }, () => { rS.value = 0.2; });
    window.onRetheme.push(draw);
    draw();
    onVisible($("zoomIn"), () => { if (!reduceMotion) zp.start(); });
  })();

  /* =========================================================
     2. GRADIENT: steepest ascent, directional derivatives, Taylor
  ========================================================= */
  (function () {
    if (!$("gradPlot")) return;
    const xS = $("grX"), yS = $("grY"), aS = $("grAng");
    let taylor = false;
    const f = (x, y) => 0.3 * x * x + 0.6 * y * y + Math.sin(x + 0.5 * y);
    const g = (x, y) => { const c = Math.cos(x + 0.5 * y); return [0.6 * x + c, 1.2 * y + 0.5 * c]; };
    const H = (x, y) => { const s = Math.sin(x + 0.5 * y); return [[0.6 - s, -0.5 * s], [-0.5 * s, 1.2 - 0.25 * s]]; };
    const G = linspace(-3, 3, 81), Z = G.map((y) => G.map((x) => f(x, y)));
    function draw() {
      const t = PT(), x = +xS.value, y = +yS.value, ang = (+aS.value * Math.PI) / 180;
      $("grXVal").textContent = x.toFixed(2);
      $("grYVal").textContent = y.toFixed(2);
      $("grAngVal").textContent = aS.value + "°";
      const gr = g(x, y), gn = Math.hypot(...gr), u = [Math.cos(ang), Math.sin(ang)], du = gr[0] * u[0] + gr[1] * u[1];
      const tr = [{ type: "contour", x: G, y: G, z: Z, showscale: false, ncontours: 24, contours: { coloring: "lines" }, line: { width: 1.2 }, colorscale: [[0, C.blue], [1, t.amber]], hoverinfo: "skip", name: "level sets of f" }];
      if (taylor) {
        const Hm = H(x, y), f0 = f(x, y);
        const q = G.map((yy) => G.map((xx) => { const d = [xx - x, yy - y]; return f0 + gr[0] * d[0] + gr[1] * d[1] + 0.5 * (d[0] * (Hm[0][0] * d[0] + Hm[0][1] * d[1]) + d[1] * (Hm[1][0] * d[0] + Hm[1][1] * d[1])); }));
        tr.push({ type: "contour", x: G, y: G, z: q, showscale: false, ncontours: 24, contours: { coloring: "none" }, line: { width: 1.6, color: C.green, dash: "dash" }, hoverinfo: "skip", name: "quadratic (Taylor) model", showlegend: true });
      }
      tr.push({ x: [x], y: [y], mode: "markers", showlegend: false, marker: { size: 10, color: t.fg } });
      const sc = 0.9 / Math.max(gn, 0.9);
      Plotly.react("gradPlot", tr, lay(t, {
        showlegend: taylor,
        xaxis: { title: "x₁", range: [-3, 3], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "x₂", range: [-3, 3], scaleanchor: "x", gridcolor: t.grid, zeroline: false },
        annotations: [arrow(x, y, x + sc * gr[0], y + sc * gr[1], C.green, 3.5), arrow(x, y, x + 0.9 * u[0], y + 0.9 * u[1], t.amber, 3)],
      }), cfg);
      const angs = linspace(0, 360, 181), gAng = ((Math.atan2(gr[1], gr[0]) * 180) / Math.PI + 360) % 360;
      Plotly.react("dirPlot", [
        { x: angs, y: angs.map((a) => gr[0] * Math.cos((a * Math.PI) / 180) + gr[1] * Math.sin((a * Math.PI) / 180)), mode: "lines", name: "∇f · u as u turns", line: { color: C.purple, width: 3 } },
        { x: [+aS.value], y: [du], mode: "markers", name: "your direction u", marker: { size: 12, color: t.amber } },
        { x: [gAng], y: [gn], mode: "markers", name: "u along ∇f: the maximum, ‖∇f‖", marker: { size: 12, color: C.green, symbol: "star" } },
      ], lay(t, { xaxis: { title: "direction of u (degrees)", range: [0, 360], dtick: 90, gridcolor: t.grid }, yaxis: { title: "rate of change of f", gridcolor: t.grid, zerolinecolor: t.zero } }), cfg);
      $("grOut").textContent = `∇f = (${f3(gr[0])}, ${f3(gr[1])}), ‖∇f‖ = ${gn.toFixed(3)}; along u: ∇f · u = ${du.toFixed(3)}${Math.abs(du) < 0.02 * Math.max(gn, 0.1) ? " (u runs along a contour)" : ""}`;
      const Hm = H(x, y), tr2 = Hm[0][0] + Hm[1][1], det = Hm[0][0] * Hm[1][1] - Hm[0][1] * Hm[1][0];
      const disc = Math.sqrt(Math.max(0, (tr2 * tr2) / 4 - det)), l1 = tr2 / 2 + disc, l2 = tr2 / 2 - disc;
      $("grHess").textContent = `Hessian eigenvalues ${l1.toFixed(2)}, ${l2.toFixed(2)}: ${l2 > 0 ? "curving up in every direction (locally a bowl)" : l1 < 0 ? "curving down in every direction" : "a saddle here"}`;
    }
    [xS, yS, aS].forEach((s) => s.addEventListener("input", draw));
    pillGroup("tay", (v) => { taylor = v === "on"; draw(); });
    player($("grSpin"), 30, () => {
      const v = +aS.value + 2;
      aS.value = v >= 360 ? 0 : v;
      draw();
      if (v >= 360) return false;
    }, () => { aS.value = 0; });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. GRADIENT CHECK: finite differences vs the exact formula
  ========================================================= */
  (function () {
    if (!$("fdPlot")) return;
    const r = rng(42), R = () => 2 * r() - 1;
    const M3 = () => Array.from({ length: 3 }, () => Array.from({ length: 3 }, R));
    const A = M3(), B = M3(), V = M3(), b = [R(), R(), R()], v = [R(), R(), R()], x0 = [R(), R(), R()];
    const mv = (M, x) => M.map((row) => row[0] * x[0] + row[1] * x[1] + row[2] * x[2]);
    const mm = (P, Q) => P.map((row) => [0, 1, 2].map((j) => row[0] * Q[0][j] + row[1] * Q[1][j] + row[2] * Q[2][j]));
    const T = (P) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => P[j][i]));
    const add = (P, Q, s = 1) => P.map((row, i) => row.map((x, j) => x + s * Q[i][j]));
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const fro = (P, Q) => P.reduce((s, row, i) => s + dot(row, Q[i]), 0);
    const det = (P) => P[0][0] * (P[1][1] * P[2][2] - P[1][2] * P[2][1]) - P[0][1] * (P[1][0] * P[2][2] - P[1][2] * P[2][0]) + P[0][2] * (P[1][0] * P[2][1] - P[1][1] * P[2][0]);
    const inv = (P) => {
      const d = det(P), c = (i, j) => { const rr = [0, 1, 2].filter((k) => k !== i), cc = [0, 1, 2].filter((k) => k !== j); return (P[rr[0]][cc[0]] * P[rr[1]][cc[1]] - P[rr[0]][cc[1]] * P[rr[1]][cc[0]]) * ((i + j) % 2 ? -1 : 1); };
      return [0, 1, 2].map((i) => [0, 1, 2].map((j) => c(j, i) / d));
    };
    const X0 = add(mm(A, T(A)), [[1, 0, 0], [0, 1, 0], [0, 0, 1]]); // positive definite, so log det is defined
    const FUN = {
      quad: { label: "f(x) = xᵀAx, gradient (A + Aᵀ)x", f: (h) => { const x = x0.map((xi, i) => xi + h * v[i]); return dot(x, mv(A, x)); }, exact: () => dot(add(A, T(A)).map((row) => dot(row, x0)), v) },
      ls: { label: "f(x) = ‖Ax − b‖², gradient 2Aᵀ(Ax − b)", f: (h) => { const x = x0.map((xi, i) => xi + h * v[i]), e = mv(A, x).map((z, i) => z - b[i]); return dot(e, e); }, exact: () => { const e = mv(A, x0).map((z, i) => z - b[i]); return dot(mv(T(A), e).map((z) => 2 * z), v); } },
      logdet: { label: "f(X) = log det X, gradient X⁻ᵀ", f: (h) => Math.log(det(add(X0, V, h))), exact: () => fro(T(inv(X0)), V) },
      inv: { label: "f(X) = tr(B X⁻¹), from d(X⁻¹) = −X⁻¹ dX X⁻¹", f: (h) => { const Xi = inv(add(X0, V, h)); return fro(T(B), Xi); }, exact: () => { const Xi = inv(X0); return -fro(T(B), mm(mm(Xi, V), Xi)); } },
    };
    let key = "quad";
    function draw() {
      const t = PT(), F = FUN[key], ex = F.exact(), f0 = F.f(0);
      const hs = linspace(-14, -0.5, 60).map((e) => 10 ** e);
      const fwd = hs.map((h) => Math.max(1e-17, Math.abs((F.f(h) - f0) / h - ex) / Math.abs(ex)));
      const cen = hs.map((h) => Math.max(1e-17, Math.abs((F.f(h) - F.f(-h)) / (2 * h) - ex) / Math.abs(ex)));
      const best = (arr) => { let k = 0; arr.forEach((e, i) => { if (e < arr[k]) k = i; }); return k; };
      const bf = best(fwd), bc = best(cen);
      Plotly.react("fdPlot", [
        { x: hs, y: fwd, mode: "lines+markers", name: "forward difference [f(x + hv) − f(x)] / h", line: { color: C.blue, width: 2.5 }, marker: { size: 4 } },
        { x: hs, y: cen, mode: "lines+markers", name: "central difference [f(x + hv) − f(x − hv)] / 2h", line: { color: C.green, width: 2.5 }, marker: { size: 4 } },
      ], lay(t, {
        xaxis: { title: "step size h", type: "log", autorange: "reversed", gridcolor: t.grid, exponentformat: "power" },
        yaxis: { title: "relative error vs the exact formula", type: "log", range: [-17, 1], gridcolor: t.grid, exponentformat: "power" },
        annotations: [
          { x: Math.log10(0.1), y: Math.log10(fwd[hs.findIndex((h) => h >= 0.09)] || 1e-2), xref: "x", yref: "y", text: "truncation error<br>(h too big)", showarrow: false, font: { color: t.fg, size: 11 }, yshift: 26 },
          { x: -12.5, y: -2.5, xref: "x", yref: "y", text: "roundoff error<br>(h too small)", showarrow: false, font: { color: t.fg, size: 11 } },
        ],
      }), cfg);
      $("fdLabel").textContent = F.label;
      $("fdExact").textContent = ex.toFixed(10);
      $("fdBest").textContent = `forward: ${fwd[bf].toExponential(1)} at h ≈ ${hs[bf].toExponential(0)}; central: ${cen[bc].toExponential(1)} at h ≈ ${hs[bc].toExponential(0)}`;
    }
    pillGroup("fd", (k) => { key = k; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. SOFTMAX + CROSS-ENTROPY: the gradient is p − y
  ========================================================= */
  (function () {
    if (!$("smPlot")) return;
    const Z = ["smZ1", "smZ2", "smZ3", "smZ4"].map($);
    const NAMES = ["on time", "short delay", "long delay", "cancelled"];
    let cls = 1, hist = [];
    const soft = (z) => { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };
    function draw() {
      const t = PT(), z = Z.map((s) => +s.value), p = soft(z), y = NAMES.map((_, i) => +(i === cls)), g = p.map((v, i) => v - y[i]);
      Z.forEach((s) => ($(s.id + "Val").textContent = (+s.value).toFixed(2)));
      const loss = -Math.log(p[cls]);
      Plotly.react("smPlot", [
        { type: "bar", x: NAMES, y: p, name: "softmax probability p", marker: { color: C.blue } },
        { type: "bar", x: NAMES, y: y, name: "true label y (one-hot)", marker: { color: "rgba(148,163,184,0.5)" } },
        { type: "bar", x: NAMES, y: g, name: "gradient ∂L/∂z = p − y", marker: { color: g.map((v) => (v < 0 ? C.green : C.red)) } },
      ], lay(t, { barmode: "group", bargap: 0.25, yaxis: { range: [-1.05, 1.05], gridcolor: t.grid, zerolinecolor: t.zero }, xaxis: { gridcolor: t.grid } }), cfg);
      $("smLoss").textContent = `${loss.toFixed(3)} (p of the true class = ${p[cls].toFixed(3)})`;
      if (hist.length) {
        Plotly.react("smLossPlot", [{ x: hist.map((_, i) => i), y: hist, mode: "lines+markers", name: "loss", line: { color: t.amber, width: 2.5 }, marker: { size: 5 } }], lay(t, { showlegend: false, xaxis: { title: "gradient step", gridcolor: t.grid }, yaxis: { title: "cross-entropy loss", rangemode: "tozero", gridcolor: t.grid } }), cfg);
      } else {
        Plotly.react("smLossPlot", [], lay(t, { xaxis: { title: "gradient step", gridcolor: t.grid }, yaxis: { title: "cross-entropy loss", gridcolor: t.grid }, annotations: [{ text: "press ▶ to train the logits", showarrow: false, xref: "paper", yref: "paper", x: 0.5, y: 0.5, font: { color: t.fg } }] }), cfg);
      }
    }
    pillGroup("sm", (v) => { cls = +v; hist = []; draw(); });
    Z.forEach((s) => s.addEventListener("input", () => { hist = []; draw(); }));
    player($("smPlay"), 160, () => {
      const z = Z.map((s) => +s.value), p = soft(z);
      if (!hist.length) hist.push(-Math.log(p[cls]));
      if (hist.length > 40) return false;
      z.forEach((v, i) => { Z[i].value = Math.max(-6, Math.min(6, v - 1.0 * (p[i] - +(i === cls)))).toFixed(3); });
      hist.push(-Math.log(soft(Z.map((s) => +s.value))[cls]));
      draw();
    }, () => { hist = []; });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. CHAIN RULE COST: forward (right-to-left) vs reverse (left-to-right)
  ========================================================= */
  (function () {
    if (!$("chainPlot")) return;
    const nS = $("chN"), wS = $("chW"), lS = $("chL");
    let step = -1;
    function dims() {
      const n = Math.round(10 ** +nS.value), w = Math.round(10 ** +wS.value), L = +lS.value;
      // widths: input n, L - 1 hidden layers of width w, scalar loss
      return [n].concat(Array(L - 1).fill(w), [1]);
    }
    function costs(d) {
      const L = d.length - 1, fwd = [], rev = [];
      let cf = 0, cr = 0;
      // forward: P = J_1 (d1 x d0), then J_k P costs d_k d_{k-1} d_0
      for (let k = 2; k <= L; k++) { cf += d[k] * d[k - 1] * d[0]; fwd.push(cf); }
      // reverse: v = J_L (1 x d_{L-1}), then v J_k costs d_k d_{k-1} (times 1 row)
      for (let k = L - 1; k >= 1; k--) { cr += d[k] * d[k - 1]; rev.push(cr); }
      return { fwd, rev };
    }
    function drawStrip(d) {
      const L = isLight(), fg = L ? "#0f172a" : "#e2e8f0", col = L ? "#0284c7" : "#38bdf8", hi = PT().amber;
      const n = d.length - 1, W = 900, gap = 18, unit = (W - gap * (n + 1)) / n;
      const sz = (v) => 14 + 16 * Math.log10(v + 1);
      let s = `<svg viewBox="0 0 ${W} 120" width="100%" style="display:block;font-family:Inter,sans-serif">`;
      for (let k = n; k >= 1; k--) {
        const i = n - k, cx = gap + unit / 2 + i * (unit + gap), h = Math.min(90, sz(d[k])), w = Math.min(unit, sz(d[k - 1]) * 1.6);
        const on = step >= 0 && (n - k) <= step;
        s += `<rect x="${cx - w / 2}" y="${55 - h / 2}" width="${w}" height="${h}" rx="4" fill="${col}" fill-opacity="${on ? 0.45 : 0.15}" stroke="${on ? hi : col}" stroke-width="${on ? 2.5 : 1.2}"/>`;
        s += `<text x="${cx}" y="${55 + 4}" text-anchor="middle" font-size="12" fill="${fg}">J${k}</text>`;
        s += `<text x="${cx}" y="112" text-anchor="middle" font-size="11" fill="${fg}">${d[k]} × ${d[k - 1]}</text>`;
      }
      s += `</svg>`;
      $("chStrip").innerHTML = s;
    }
    function draw() {
      const t = PT(), d = dims(), c = costs(d);
      $("chNVal").textContent = d[0].toLocaleString();
      $("chWVal").textContent = (d[1] === 1 ? d[0] : d[1]).toLocaleString();
      $("chLVal").textContent = d.length - 1;
      drawStrip(d);
      const steps = c.fwd.map((_, i) => i + 1), upto = step < 0 ? steps.length : Math.min(step + 1, steps.length);
      Plotly.react("chainPlot", [
        { x: steps.slice(0, upto), y: c.fwd.slice(0, upto), mode: "lines+markers", name: "forward mode (right-to-left)", line: { color: C.purple, width: 3 }, marker: { size: 8 } },
        { x: steps.slice(0, upto), y: c.rev.slice(0, upto), mode: "lines+markers", name: "reverse mode = backprop (left-to-right)", line: { color: C.green, width: 3 }, marker: { size: 8 } },
      ], lay(t, { xaxis: { title: "matrix multiplications done", dtick: 1, range: [0.5, Math.max(steps.length, 1) + 0.5], gridcolor: t.grid }, yaxis: { title: "scalar multiplications so far (log)", type: "log", gridcolor: t.grid, exponentformat: "power" } }), cfg);
      const F = c.fwd[c.fwd.length - 1] || 0, Rv = c.rev[c.rev.length - 1] || 0;
      $("chOut").textContent = steps.length
        ? `forward: ${F.toLocaleString()} · reverse: ${Rv.toLocaleString()} → reverse mode is ${(F / Rv).toFixed(0)}× cheaper`
        : "add a layer to see a chain";
    }
    [nS, wS, lS].forEach((s) => s.addEventListener("input", () => { step = -1; draw(); }));
    player($("chPlay"), 700, () => {
      const n = dims().length - 2;
      if (step >= n - 1) { step = -1; draw(); return false; }
      step++;
      draw();
    }, () => { step = -1; });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. BACKPROP ON A COMPUTATIONAL GRAPH (one neuron, squared loss)
  ========================================================= */
  (function () {
    if (!$("bpGraph")) return;
    const S = { x1: $("bpX1"), w1: $("bpW1"), x2: $("bpX2"), w2: $("bpW2"), b: $("bpB"), y: $("bpY") };
    const sig = (z) => 1 / (1 + Math.exp(-z));
    const NODES = {
      x1: { x: 70, y: 50, lab: "x₁", leaf: true }, w1: { x: 70, y: 140, lab: "w₁", leaf: true, param: true },
      x2: { x: 70, y: 235, lab: "x₂", leaf: true }, w2: { x: 70, y: 325, lab: "w₂", leaf: true, param: true },
      b: { x: 300, y: 365, lab: "b", leaf: true, param: true },
      m1: { x: 260, y: 95, lab: "×" }, m2: { x: 260, y: 270, lab: "×" },
      z: { x: 445, y: 210, lab: "+" }, a: { x: 620, y: 210, lab: "σ" },
      y: { x: 620, y: 345, lab: "y", leaf: true }, L: { x: 800, y: 260, lab: "½(a−y)²" },
    };
    const EDGES = [["x1", "m1"], ["w1", "m1"], ["x2", "m2"], ["w2", "m2"], ["m1", "z"], ["m2", "z"], ["b", "z"], ["z", "a"], ["a", "L"], ["y", "L"]];
    const FWD = ["m1", "m2", "z", "a", "L"], BWD = ["L", "a", "z", "m1", "m2", "b", "w1", "x1", "w2", "x2"];
    let fwdShown = FWD.length, bwdShown = 0, history = [];
    function compute() {
      const v = {};
      for (const k in S) v[k] = +S[k].value;
      v.m1 = v.w1 * v.x1; v.m2 = v.w2 * v.x2; v.z = v.m1 + v.m2 + v.b; v.a = sig(v.z); v.L = 0.5 * (v.a - v.y) ** 2;
      const g = { L: 1 };
      g.a = g.L * (v.a - v.y);
      g.z = g.a * v.a * (1 - v.a);
      g.m1 = g.z; g.m2 = g.z; g.b = g.z;
      g.w1 = g.m1 * v.x1; g.x1 = g.m1 * v.w1; g.w2 = g.m2 * v.x2; g.x2 = g.m2 * v.w2;
      // local derivative on each edge (child value's partial w.r.t. the parent)
      const local = { "x1>m1": v.w1, "w1>m1": v.x1, "x2>m2": v.w2, "w2>m2": v.x2, "m1>z": 1, "m2>z": 1, "b>z": 1, "z>a": v.a * (1 - v.a), "a>L": v.a - v.y };
      return { v, g, local };
    }
    function lossAt(over) {
      const v = {};
      for (const k in S) v[k] = +S[k].value;
      Object.assign(v, over);
      return 0.5 * (sig(v.w1 * v.x1 + v.w2 * v.x2 + v.b) - v.y) ** 2;
    }
    function draw() {
      const L = isLight(), bg = PT().bg, fg = L ? "#0f172a" : "#e2e8f0", amber = PT().amber;
      const blue = L ? "#0284c7" : "#38bdf8", green = L ? "#16a34a" : "#4ade80", muted = L ? "#94a3b8" : "#475569";
      for (const k in S) $(`bp${k[0].toUpperCase()}${k.slice(1)}Val`).textContent = (+S[k].value).toFixed(2);
      const { v, g, local } = compute();
      const fwdDone = new Set(FWD.slice(0, fwdShown)), bwdDone = new Set(BWD.slice(0, bwdShown));
      const known = (k) => NODES[k].leaf || fwdDone.has(k);
      let s = `<svg viewBox="0 0 900 420" width="100%" style="display:block;font-family:Inter,sans-serif" role="img" aria-label="Computational graph of one neuron with squared loss">`;
      s += `<defs><marker id="bpA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${muted}"/></marker>
        <marker id="bpF" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${blue}"/></marker></defs>`;
      for (const [p, c] of EDGES) {
        const A = NODES[p], B = NODES[c], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy), rA = 30, rB = c === "L" ? 44 : 30;
        const x1 = A.x + (dx * rA) / len, y1 = A.y + (dy * rA) / len, x2 = B.x - (dx * (rB + 4)) / len, y2 = B.y - (dy * (rB + 4)) / len;
        const lit = fwdDone.has(c), back = bwdDone.has(p) && p !== "y";
        s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${back ? amber : lit ? blue : muted}" stroke-width="${back || lit ? 2.6 : 1.4}" marker-end="url(#${lit ? "bpF" : "bpA"})"/>`;
        const key = `${p}>${c}`;
        if (back && local[key] !== undefined) {
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 7;
          s += `<text x="${mx}" y="${my}" text-anchor="middle" font-size="11" fill="${amber}" stroke="${bg}" stroke-width="4" paint-order="stroke">×${local[key].toFixed(2)}</text>`;
        }
      }
      for (const k in NODES) {
        const n = NODES[k], r = k === "L" ? 44 : 30, has = known(k), col = n.param ? green : k === "L" ? amber : blue;
        s += `<circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${col}" fill-opacity="${has ? 0.2 : 0.06}" stroke="${col}" stroke-width="${bwdDone.has(k) ? 3 : 1.6}"/>`;
        s += `<text x="${n.x}" y="${n.y - 3}" text-anchor="middle" font-size="${k === "L" ? 12 : 14}" font-weight="600" fill="${fg}">${n.lab}</text>`;
        if (has) s += `<text x="${n.x}" y="${n.y + 14}" text-anchor="middle" font-size="11" fill="${fg}">${v[k].toFixed(3)}</text>`;
        if (bwdDone.has(k)) s += `<text x="${n.x}" y="${n.y + r + 15}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${amber}" stroke="${bg}" stroke-width="4" paint-order="stroke">∂L/∂${n.lab === "×" || n.lab === "+" || n.lab === "σ" ? { m1: "m₁", m2: "m₂", z: "z", a: "a" }[k] : k === "L" ? "L" : n.lab} = ${g[k].toFixed(3)}</text>`;
      }
      s += `<text x="260" y="55" text-anchor="middle" font-size="11" fill="${muted}">m₁ = w₁x₁</text><text x="260" y="230" text-anchor="middle" font-size="11" fill="${muted}">m₂ = w₂x₂</text>`;
      s += `<text x="445" y="170" text-anchor="middle" font-size="11" fill="${muted}">z = m₁ + m₂ + b</text><text x="620" y="170" text-anchor="middle" font-size="11" fill="${muted}">a = σ(z)</text>`;
      s += `</svg>`;
      $("bpGraph").innerHTML = s;
      $("bpLoss").textContent = fwdShown >= FWD.length ? v.L.toFixed(4) : "run the forward pass";
      const h = 1e-6, fd = (lossAt({ w1: v.w1 + h }) - lossAt({ w1: v.w1 - h })) / (2 * h);
      $("bpCheck").textContent = bwdShown >= BWD.length ? `backprop ∂L/∂w₁ = ${g.w1.toFixed(6)}, finite difference = ${fd.toFixed(6)}` : "finish the backward pass to compare";
      $("bpHist").textContent = history.length ? history.map((x) => x.toFixed(4)).join(" → ") : "";
    }
    Object.values(S).forEach((s) => s.addEventListener("input", () => { fwdShown = FWD.length; bwdShown = 0; draw(); }));
    const fwdP = player($("bpFwd"), 550, () => { if (fwdShown >= FWD.length) return false; fwdShown++; draw(); }, () => { fwdShown = 0; bwdShown = 0; draw(); });
    const bwdP = player($("bpBwd"), 550, () => { if (bwdShown >= BWD.length) return false; bwdShown++; draw(); }, () => { fwdShown = FWD.length; bwdShown = 0; draw(); });
    $("bpStep").addEventListener("click", () => {
      fwdP.stop(); bwdP.stop();
      const { v, g } = compute(), eta = 2.0;
      if (!history.length) history.push(v.L);
      S.w1.value = (v.w1 - eta * g.w1).toFixed(3);
      S.w2.value = (v.w2 - eta * g.w2).toFixed(3);
      S.b.value = (v.b - eta * g.b).toFixed(3);
      fwdShown = FWD.length; bwdShown = BWD.length;
      history.push(compute().v.L);
      if (history.length > 8) history = history.slice(-8);
      draw();
    });
    window.onRetheme.push(draw);
    fwdShown = 0;
    draw();
    onVisible($("bpGraph"), () => { if (!reduceMotion) fwdP.start(); else { fwdShown = FWD.length; draw(); } });
  })();
  /* =========================================================
     7. THE LAPLACIAN: trace of the Hessian, "average minus center"
  ========================================================= */
  (function () {
    const host = $("lpPlot");
    if (!host) return;
    const FN = {
      peaks: { f: (x, y) => Math.exp(-((x - 1) ** 2 + y * y)) - 0.8 * Math.exp(-((x + 1) ** 2 + (y - 0.6) ** 2) / 0.6), name: "a peak and a dip" },
      bowl: { f: (x, y) => 0.25 * (x * x + 2 * y * y), name: "a bowl" },
      saddle: { f: (x, y) => 0.25 * (x * x - y * y), name: "a saddle" },
    };
    let key = "peaks";
    const lapNum = (f, x, y, h = 1e-3) => (f(x + h, y) + f(x - h, y) + f(x, y + h) + f(x, y - h) - 4 * f(x, y)) / (h * h);
    function circleAvg(f, x, y, r, n = 360) {
      let s = 0;
      for (let k = 0; k < n; k++) { const a = (2 * Math.PI * k) / n; s += f(x + r * Math.cos(a), y + r * Math.sin(a)); }
      return s / n;
    }
    function draw() {
      const t = PT(), F = FN[key].f;
      const x0 = +$("lpX").value, y0 = +$("lpY").value, r = +$("lpH").value;
      $("lpXVal").textContent = x0.toFixed(2); $("lpYVal").textContent = y0.toFixed(2); $("lpHVal").textContent = r.toFixed(2);
      const g = linspace(-2.5, 2.5, 81);
      const Z = g.map((y) => g.map((x) => F(x, y)));
      const L = g.map((y) => g.map((x) => lapNum(F, x, y)));
      const Lmax = Math.max(1e-9, ...L.flat().map(Math.abs));
      const circ = linspace(0, 2 * Math.PI, 73);
      const ring = (ax) => ({ type: "scatter", mode: "lines", x: circ.map((a) => x0 + r * Math.cos(a)), y: circ.map((a) => y0 + r * Math.sin(a)), xaxis: ax, yaxis: ax === "x" ? "y" : "y2", line: { color: t.fg, width: 2 }, hoverinfo: "skip", showlegend: false });
      const dot = (ax) => ({ type: "scatter", mode: "markers", x: [x0], y: [y0], xaxis: ax, yaxis: ax === "x" ? "y" : "y2", marker: { size: 9, color: t.amber, line: { color: t.fg, width: 1 } }, hoverinfo: "skip", showlegend: false });
      Plotly.react(host, [
        { type: "contour", x: g, y: g, z: Z, colorscale: "Viridis", contours: { coloring: "heatmap", showlines: true }, line: { width: 0.5 }, showscale: false, xaxis: "x", yaxis: "y", hovertemplate: "f = %{z:.3f}<extra></extra>" },
        { type: "heatmap", x: g, y: g, z: L, zmin: -Lmax, zmax: Lmax, colorscale: [[0, "#2563eb"], [0.5, t.bg], [1, "#dc2626"]], showscale: true, xaxis: "x2", yaxis: "y2",
          colorbar: { title: { text: "Δf", side: "right" }, thickness: 12, x: 1.0 }, hovertemplate: "Δf = %{z:.3f}<extra></extra>" },
        ring("x"), dot("x"), ring("x2"), dot("x2"),
      ], lay(t, {
        height: 430, showlegend: false, margin: { l: 40, r: 50, t: 30, b: 40 },
        grid: { rows: 1, columns: 2, pattern: "independent" },
        xaxis: { domain: [0, 0.46], gridcolor: t.grid, title: "x₁", range: [-2.5, 2.5] },
        yaxis: { gridcolor: t.grid, title: "x₂", range: [-2.5, 2.5], scaleanchor: "x" },
        xaxis2: { domain: [0.54, 0.95], gridcolor: t.grid, title: "x₁", range: [-2.5, 2.5] },
        yaxis2: { gridcolor: t.grid, range: [-2.5, 2.5], scaleanchor: "x2" },
        annotations: [
          { text: `f: ${FN[key].name}`, xref: "paper", yref: "paper", x: 0.23, y: 1.07, showarrow: false, font: { size: 13 } },
          { text: "Laplacian Δf (red > 0, blue < 0)", xref: "paper", yref: "paper", x: 0.75, y: 1.07, showarrow: false, font: { size: 13 } },
        ],
      }), cfg);
      const fc = F(x0, y0), avg = circleAvg(F, x0, y0, r), est = (4 / (r * r)) * (avg - fc), ex = lapNum(F, x0, y0);
      $("lpOut").textContent = `At the dot: f = ${f3(fc)}, average of f on the circle = ${f3(avg)}. (4/h²)·(average − center) = ${f3(est)}; the exact Laplacian is ${f3(ex)}.` +
        (Math.abs(ex) < 1e-6 ? " The saddle bends up one way and down the other by the same amount, so Δf = 0 everywhere: the circle average always equals the center value." : ex < 0 ? " Δf < 0: the center sits above its surroundings (a hill)." : " Δf > 0: the center sits below its surroundings (a valley).");
    }
    ["lpX", "lpY", "lpH"].forEach((id) => $(id).addEventListener("input", draw));
    pillGroup("lpf", (v) => { key = v; draw(); });
    draw();
    window.onRetheme.push(draw);
    window.__lp = (k, x, y, r) => { key = k; $("lpX").value = x; $("lpY").value = y; $("lpH").value = r; draw(); return $("lpOut").textContent; };
  })();

  /* =========================================================
     8. GRAPH LAPLACIAN: L = D − A, eigenvectors find the clusters
  ========================================================= */
  (function () {
    const host = $("glPlot");
    if (!host) return;
    // two groups of six airports, densely connected inside, plus optional bridge routes
    const pos = [];
    for (let i = 0; i < 6; i++) { const a = (2 * Math.PI * i) / 6; pos.push([-2.2 + Math.cos(a), Math.sin(a)]); }
    for (let i = 0; i < 6; i++) { const a = (2 * Math.PI * i) / 6 + Math.PI; pos.push([2.2 + Math.cos(a), Math.sin(a)]); }
    const inner = [];
    [0, 6].forEach((o) => { for (let i = 0; i < 6; i++) { inner.push([o + i, o + ((i + 1) % 6)]); if (i < 3) inner.push([o + i, o + i + 3]); } });
    const BRIDGES = { 0: [], 1: [[0, 6]], 2: [[0, 6], [1, 11]] };
    let nb = "1";
    function jacobiEig(M) {
      const n = M.length, A = M.map((r) => r.slice()), V = A.map((_, i) => A.map((_, j) => +(i === j)));
      for (let sweep = 0; sweep < 60; sweep++) {
        let off = 0;
        for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] ** 2;
        if (off < 1e-20) break;
        for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
          if (Math.abs(A[p][q]) < 1e-14) continue;
          const th = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(th), s = Math.sin(th);
          for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
          for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
          for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
        }
      }
      const vals = A.map((r, i) => r[i]);
      const order = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]);
      return { vals: order.map((i) => vals[i]), vecs: order.map((i) => V.map((r) => r[i])) };
    }
    function build() {
      const n = 12, E = inner.concat(BRIDGES[nb]);
      const A = Array.from({ length: n }, () => new Array(n).fill(0));
      E.forEach(([a, b]) => { A[a][b] = A[b][a] = 1; });
      const L = A.map((r, i) => r.map((v, j) => (i === j ? r.reduce((s, x) => s + x, 0) : -v)));
      return { E, L, eig: jacobiEig(L) };
    }
    function draw() {
      const t = PT(), G = build();
      const v2 = G.eig.vecs[1];
      const vmax = Math.max(...v2.map(Math.abs));
      const ex = [], ey = [];
      G.E.forEach(([a, b]) => { ex.push(pos[a][0], pos[b][0], null); ey.push(pos[a][1], pos[b][1], null); });
      Plotly.react(host, [
        { type: "scatter", mode: "lines", x: ex, y: ey, line: { color: t.zero, width: 1.5 }, hoverinfo: "skip", showlegend: false },
        { type: "scatter", mode: "markers+text", x: pos.map((p) => p[0]), y: pos.map((p) => p[1]), text: pos.map((_, i) => String(i + 1)), textfont: { color: "#0f172a", size: 11 },
          marker: { size: 26, color: v2, cmin: -vmax, cmax: vmax, colorscale: [[0, "#38bdf8"], [0.5, "#e2e8f0"], [1, "#f59e0b"]], line: { color: t.fg, width: 1 },
            colorbar: { title: { text: "2nd eigen-<br>vector", side: "right" }, thickness: 12 } },
          hovertemplate: "node %{text}: %{marker.color:.3f}<extra></extra>", showlegend: false },
      ], lay(t, {
        height: 360, showlegend: false,
        xaxis: { visible: false, range: [-3.6, 3.6] }, yaxis: { visible: false, range: [-1.5, 1.5], scaleanchor: "x" },
      }), cfg);
      Plotly.react($("glMat"), [{
        type: "heatmap", z: G.L, x: G.L.map((_, i) => i + 1), y: G.L.map((_, i) => i + 1), colorscale: [[0, "#2563eb"], [0.5, t.bg], [1, "#dc2626"]], zmin: -5, zmax: 5,
        text: G.L.map((r) => r.map((v) => (v === 0 ? "" : String(v)))), texttemplate: "%{text}", showscale: false, hovertemplate: "L[%{y},%{x}] = %{z}<extra></extra>",
      }], lay(t, {
        height: 360, margin: { l: 30, r: 10, t: 10, b: 30 },
        xaxis: { dtick: 1, side: "top", gridcolor: t.grid }, yaxis: { dtick: 1, autorange: "reversed", gridcolor: t.grid, scaleanchor: "x" },
      }), cfg);
      const vals = G.eig.vals.map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
      const zeros = vals.filter((v) => v === 0).length;
      $("glOut").textContent = `Smallest eigenvalues of L: ${vals.slice(0, 4).map((v) => v.toFixed(3)).join(", ")}, … ` +
        (zeros === 2
          ? `Two eigenvalues are exactly 0 because the graph falls apart into two disconnected pieces; the second eigenvector is constant on each piece.`
          : `One zero eigenvalue (the graph is connected). The next, ${vals[1].toFixed(3)}, is small because only ${nb === "1" ? "one route links" : "two routes link"} the groups, and its eigenvector's sign (blue vs orange) splits the nodes into exactly those two groups.`);
      window.__gl = { vals, v2 };
    }
    pillGroup("glb", (v) => { nb = v; draw(); });
    onVisible(host, draw);
    window.onRetheme.push(draw);
  })();
})();
