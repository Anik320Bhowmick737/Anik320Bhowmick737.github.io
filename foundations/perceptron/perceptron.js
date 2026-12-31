/* =========================================================
   PERCEPTRON: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 46, r: 12, t: 10, b: 42 }, legend: { orientation: "h", y: -0.18 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171" };
  const isLight = () => PT().bg === "#ffffff";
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
  const arrow = (x0, y0, x1, y1, color, width = 3) => ({
    x: x1, y: y1, ax: x0, ay: y0, xref: "x", yref: "y", axref: "x", ayref: "y",
    showarrow: true, arrowhead: 2, arrowsize: 1, arrowwidth: width, arrowcolor: color, text: "",
  });
  const R = 3.2;
  // the line w0 + w1 x + w2 y = 0, clipped to the plot square
  // drawn well past the axis range: with equal axis scales, a wide chart shows more than ±R in x
  function lineXY(w, R0 = 6 * R) {
    const [b, a1, a2] = w;
    if (Math.abs(a2) > Math.abs(a1)) return { x: [-R0, R0], y: [-R0, R0].map((x) => -(b + a1 * x) / a2) };
    return { x: [-R0, R0].map((y) => -(b + a2 * y) / a1), y: [-R0, R0] };
  }
  const shade = (w, L) => {
    const G = linspace(-6 * R, 6 * R, 301);
    return { type: "heatmap", x: G, y: G, z: G.map((y) => G.map((x) => (w[0] + w[1] * x + w[2] * y > 0 ? 1 : 0))), zmin: 0, zmax: 1, showscale: false, hoverinfo: "skip", colorscale: [[0, L ? "rgba(2,132,199,0.12)" : "rgba(56,189,248,0.12)"], [1, L ? "rgba(217,119,6,0.12)" : "rgba(250,204,21,0.11)"]] };
  };
  // separable data with a chosen gap around a true line
  function makeData(n, gap, seed, flip = 0, offset = 0.2) {
    const r = rng(seed), X = [], y = [], u = [Math.cos(0.5), Math.sin(0.5)];
    while (X.length < n) {
      const p = [2.6 * (2 * r() - 1), 2.6 * (2 * r() - 1)], s = p[0] * u[0] + p[1] * u[1] - offset;
      if (Math.abs(s) < gap) continue;
      let lab = s > 0 ? 1 : -1;
      if (flip && r() < flip) lab = -lab;
      X.push(p); y.push(lab);
    }
    return { X, y };
  }
  const pred = (w, x) => (w[0] + w[1] * x[0] + w[2] * x[1] > 0 ? 1 : -1);
  const pts = (D, t, extra = {}) => [1, -1].map((c) => {
    const ix = D.y.map((v, i) => (v === c ? i : -1)).filter((i) => i >= 0);
    return Object.assign({ x: ix.map((i) => D.X[i][0]), y: ix.map((i) => D.X[i][1]), mode: "markers", name: c > 0 ? "delayed (+1)" : "on time (−1)", marker: { size: 8, color: c > 0 ? t.amber : C.blue, line: { color: t.bg, width: 1 } } }, extra);
  });

  /* =========================================================
     1. THE MODEL: a neuron that draws a line
  ========================================================= */
  (function () {
    if (!$("mdNeuron")) return;
    const S = { w1: $("mdW1"), w2: $("mdW2"), b: $("mdB"), x1: $("mdX1"), x2: $("mdX2") };
    function draw() {
      const t = PT(), L = isLight(), v = {};
      for (const k in S) { v[k] = +S[k].value; $(`md${k[0].toUpperCase()}${k.slice(1)}Val`).textContent = v[k].toFixed(2); }
      const z = v.w1 * v.x1 + v.w2 * v.x2 + v.b, out = z > 0 ? 1 : -1;
      const fg = L ? "#0f172a" : "#e2e8f0", bg = t.bg, muted = L ? "#94a3b8" : "#64748b", amber = t.amber;
      const wcol = (w) => (w >= 0 ? (L ? "#16a34a" : "#4ade80") : (L ? "#dc2626" : "#f87171"));
      const node = (x, y, r, label, sub, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" fill-opacity="0.15" stroke="${col}" stroke-width="2"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="15" font-weight="600" fill="${fg}">${label}</text>${sub ? `<text x="${x}" y="${y + r + 16}" text-anchor="middle" font-size="12" fill="${fg}">${sub}</text>` : ""}`;
      const edge = (x1, y1, x2, y2, w, lab) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${wcol(w)}" stroke-width="${1 + 2.5 * Math.min(2, Math.abs(w))}"/><text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 8}" text-anchor="middle" font-size="12" fill="${fg}" stroke="${bg}" stroke-width="4" paint-order="stroke">${lab}</text>`;
      let s = `<svg viewBox="0 0 560 260" width="100%" style="display:block;font-family:Inter,sans-serif" role="img" aria-label="A perceptron: inputs times weights, summed, then a sign">`;
      s += edge(80, 70, 280, 130, v.w1, `w₁ = ${v.w1.toFixed(2)}`) + edge(80, 190, 280, 130, v.w2, `w₂ = ${v.w2.toFixed(2)}`) + edge(170, 238, 280, 130, v.b, `b = ${v.b.toFixed(2)}`);
      s += `<line x1="318" y1="130" x2="402" y2="130" stroke="${muted}" stroke-width="2"/><line x1="458" y1="130" x2="520" y2="130" stroke="${out > 0 ? amber : C.blue}" stroke-width="3"/>`;
      s += node(60, 70, 24, "x₁", v.x1.toFixed(2), C.blue) + node(60, 190, 24, "x₂", v.x2.toFixed(2), C.blue) + node(160, 238, 14, "1", "", muted);
      s += node(295, 130, 26, "Σ", `z = ${z.toFixed(2)}`, C.purple) + node(430, 130, 26, "sign", "", C.purple);
      s += `<text x="530" y="135" font-size="18" font-weight="700" fill="${out > 0 ? amber : C.blue}">${out > 0 ? "+1" : "−1"}</text>`;
      s += `</svg>`;
      $("mdNeuron").innerHTML = s;
      const w = [v.b, v.w1, v.w2], ln = lineXY(w), nrm = Math.hypot(v.w1, v.w2) || 1, foot = [-v.b * v.w1 / nrm / nrm, -v.b * v.w2 / nrm / nrm];
      Plotly.react("mdPlane", [
        shade(w, L),
        { x: ln.x, y: ln.y, mode: "lines", name: "boundary wᵀx + b = 0", line: { color: C.purple, width: 3 } },
        { x: [v.x1], y: [v.x2], mode: "markers", name: `this input → ${out > 0 ? "+1" : "−1"}`, marker: { size: 15, symbol: "star", color: out > 0 ? amber : C.blue, line: { color: t.fg, width: 1.5 } } },
      ], lay(t, {
        xaxis: { title: "x₁", range: [-R, R], gridcolor: t.grid, zerolinecolor: t.zero }, yaxis: { title: "x₂", range: [-R, R], scaleanchor: "x", gridcolor: t.grid, zerolinecolor: t.zero },
        annotations: [arrow(foot[0], foot[1], foot[0] + v.w1 / nrm, foot[1] + v.w2 / nrm, C.green, 3), { x: foot[0] + 1.25 * v.w1 / nrm, y: foot[1] + 1.25 * v.w2 / nrm, text: "w", showarrow: false, font: { color: C.green, size: 14 } }],
      }), cfg);
      $("mdOut").textContent = `z = ${v.w1.toFixed(2)}·${v.x1.toFixed(2)} + ${v.w2.toFixed(2)}·${v.x2.toFixed(2)} + ${v.b.toFixed(2)} = ${z.toFixed(2)} → output ${out > 0 ? "+1" : "−1"}; the point is ${(Math.abs(z) / nrm).toFixed(2)} from the line`;
    }
    Object.values(S).forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. THE LEARNING RULE, animated
  ========================================================= */
  (function () {
    if (!$("lrPlot")) return;
    // Each update is shown in four phases:
    //   0 "find":     current boundary with its normal w; ring the next misclassified point
    //   1 "vector":   the point as a vector x from the origin (and y·x if y = −1)
    //   2 "add":      w moved to the origin, y·x added tip to tail, giving the new w
    //   3 "boundary": the new boundary, perpendicular to the new w (b also changes by y)
    let seed = 1, D, w, order, ptr, updates, history, cur, phase;
    function reset() {
      // b = 0 in this figure: the true boundary passes through the origin, and so does ours
      D = makeData(40, 0.12, 7, 0, 0);
      const r = rng(seed);
      // start facing roughly the wrong way (the true normal points at 0.5 rad), so there is something to learn
      const a = 0.5 + Math.PI + 1.6 * (r() - 0.5);
      w = [0, 1.6 * Math.cos(a), 1.6 * Math.sin(a)];
      order = D.X.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      ptr = 0; updates = 0; history = [w.slice()]; cur = null; phase = 0; view = R;
    }
    let view = R; // half-width of the view: grows (never shrinks within a run) so every arrow fits at true length
    const mistakes = (v = w) => D.X.reduce((s, x, i) => s + (pred(v, x) !== D.y[i]), 0);
    function findNext() {
      for (let k = 0; k < D.X.length; k++) {
        const i = order[ptr]; ptr = (ptr + 1) % D.X.length;
        if (pred(w, D.X[i]) !== D.y[i]) return i;
      }
      return -1;
    }
    // full update in one go (used by the convergence counter)
    function step() {
      if (mistakes() === 0) return false;
      const i = findNext();
      if (i < 0) return false;
      w = [0, w[1] + D.y[i] * D.X[i][0], w[2] + D.y[i] * D.X[i][1]];
      updates++; history.push(w.slice());
      return true;
    }
    // advance one phase of the animation; false when converged
    function advance() {
      if (phase === 0 || !cur) {
        if (mistakes() === 0) { cur = null; return false; }
        const i = findNext();
        if (i < 0) return false;
        const yv = D.y[i];
        cur = { i, old: w.slice(), nw: [0, w[1] + yv * D.X[i][0], w[2] + yv * D.X[i][1]] };
        phase = 1;
        return true;
      }
      if (phase === 1) { phase = 2; return true; }
      if (phase === 2) { phase = 3; return true; }
      if (phase === 3) { w = cur.nw; updates++; history.push(w.slice()); phase = 4; return true; }
      phase = 0; cur = null; // back to "find" on the next call
      return advance();
    }
    const footOf = (v) => { const n2 = v[1] * v[1] + v[2] * v[2] || 1; return [(-v[0] * v[1]) / n2, (-v[0] * v[2]) / n2]; };
    function draw() {
      const t = PT(), L = isLight();
      const showW = phase === 4 || !cur ? w : cur.old; // boundary shown in this phase
      const tr = [shade(showW, L)];
      history.slice(Math.max(0, history.length - 5), -1).forEach((h, k, arr) => { const ln = lineXY(h); tr.push({ x: ln.x, y: ln.y, mode: "lines", showlegend: false, line: { color: t.zero, width: 1, dash: "dot" }, opacity: 0.3 + (0.5 * k) / Math.max(1, arr.length), hoverinfo: "skip" }); });
      tr.push(...pts(D, t));
      const ln = lineXY(showW);
      tr.push({ x: ln.x, y: ln.y, mode: "lines", name: "current boundary", line: { color: C.purple, width: 3.5 } });
      const ann = [];
      const label = (x, y, text, color) => ({ x, y, text, showarrow: false, font: { color, size: 13 }, xanchor: "left", yanchor: "bottom", bgcolor: t.bg, opacity: 0.9 });
      if (cur) {
        const p = D.X[cur.i], yv = D.y[cur.i];
        tr.push({ x: [p[0]], y: [p[1]], mode: "markers", name: "misclassified point", marker: { size: 20, symbol: "circle-open", color: C.red, line: { width: 3 } } });
        if (phase >= 2) {
          ann.push(arrow(0, 0, p[0], p[1], t.fg, 2));
          ann.push(label(p[0] / 2, p[1] / 2, "x", t.fg));
          if (yv < 0) { ann.push(arrow(0, 0, -p[0], -p[1], C.red, 2)); ann.push(label(-p[0] / 2, -p[1] / 2, "−x", C.red)); }
        }
        if (phase === 3) {
          const s = 1; // true lengths: the added arrow is exactly x (or −x), slid to w's tip
          const f = footOf(cur.old); // = the origin, since b = 0
          const o = [f[0] + s * cur.old[1], f[1] + s * cur.old[2]], nw = [f[0] + s * cur.nw[1], f[1] + s * cur.nw[2]];
          ann.push(arrow(f[0], f[1], o[0], o[1], t.zero, 3), label(o[0], o[1], "old w", t.zero));
          ann.push(arrow(o[0], o[1], nw[0], nw[1], C.red, 3), label((o[0] + nw[0]) / 2, (o[1] + nw[1]) / 2, yv > 0 ? "+x" : "−x", C.red));
          ann.push(arrow(f[0], f[1], nw[0], nw[1], C.green, 3.5), label(nw[0], nw[1], "new w", C.green));
        }
      }
      const normal = (v) => { // w standing on its boundary, at the point closest to the origin (shortened if long)
        const f = footOf(v), k = 1;
        ann.push(arrow(f[0], f[1], f[0] + k * v[1], f[1] + k * v[2], C.green, 3.5), label(f[0] + k * v[1], f[1] + k * v[2], "w", C.green));
      };
      if (!cur || phase === 4 || phase === 0) normal(showW);
      else if (phase === 1 || phase === 2) normal(cur.old);
      ann.forEach((a) => { if (a.showarrow) view = Math.max(view, Math.abs(a.x) + 0.4, Math.abs(a.y) + 0.4, Math.abs(a.ax) + 0.4, Math.abs(a.ay) + 0.4); });
      Plotly.react("lrPlot", tr, lay(t, { xaxis: { range: [-view, view], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero }, yaxis: { range: [-view, view], scaleanchor: "x", gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero }, annotations: ann }), cfg);
      const m = mistakes();
      let txt;
      if (!cur && m === 0) txt = `converged after ${updates} update${updates === 1 ? "" : "s"}: every point is on the correct side.`;
      else if (!cur) txt = `${m} point${m === 1 ? "" : "s"} misclassified. The normal w stands on the boundary and points to the +1 side. Press "Next step".`;
      else {
        const yv = D.y[cur.i];
        const nm = yv > 0 ? "delayed (+1)" : "on time (−1)";
        txt = [
          "",
          `Step 1 of 4 (update ${updates + 1}): this ${nm} point is on the wrong side of the boundary.`,
          `Step 2 of 4: draw the point as a vector x from the origin${yv < 0 ? ". Its label is y = −1, so we will add −x (red)" : ". Its label is y = +1, so we will add x"}.`,
          `Step 3 of 4: add ${yv > 0 ? "x" : "−x"} to w, tip to tail. The new w (green) has turned ${yv > 0 ? "toward the point, so the point's score w·x goes up" : "away from the point, so the point's score w·x goes down"}.`,
          `Step 4 of 4: the new boundary is the line through the origin perpendicular to the new w. ${m} point${m === 1 ? "" : "s"} still misclassified.`,
        ][phase];
      }
      $("lrOut").textContent = txt;
      const v = cur && phase < 4 ? cur.old : w;
      $("lrW").textContent = `w = (${v[1].toFixed(2)}, ${v[2].toFixed(2)}), b = 0`;
    }
    const pl = player($("lrPlay"), 1100, () => { const ok = advance(); draw(); if (!ok) return false; });
    $("lrStep").addEventListener("click", () => { pl.stop(); advance(); draw(); });
    $("lrNew").addEventListener("click", () => { pl.stop(); seed++; reset(); draw(); });
    window.onRetheme.push(draw);
    reset();
    draw();
    window.__lr = () => { reset(); let k = 0; while (step() && k < 10000) k++; return { updates, mistakes: mistakes() }; };
    window.__lrPhases = (n) => { reset(); const out = []; for (let k = 0; k < n; k++) { advance(); draw(); out.push([phase, $("lrOut").textContent.slice(0, 50)]); } return out; };
    onVisible($("lrPlot"), () => { if (!reduceMotion) pl.start(); });
  })();

  /* =========================================================
     3. CONVERGENCE: mistakes vs the margin (Novikoff's bound)
  ========================================================= */
  (function () {
    if (!$("cvPlot")) return;
    const GAPS = [0.02, 0.03, 0.05, 0.08, 0.12, 0.18, 0.25, 0.35, 0.5, 0.7];
    let res = null;
    function trainCount(D, seed) {
      // perceptron through the origin on augmented inputs (1, x1, x2); count updates until no mistakes
      const r = rng(seed), order = D.X.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      let w = [0, 0, 0], k = 0;
      for (let ep = 0; ep < 5000; ep++) {
        let any = false;
        for (const i of order) { const x = D.X[i]; if (D.y[i] * (w[0] + w[1] * x[0] + w[2] * x[1]) <= 0) { w = [w[0] + D.y[i], w[1] + D.y[i] * x[0], w[2] + D.y[i] * x[1]]; k++; any = true; } }
        if (!any) break;
      }
      return k;
    }
    function compute() {
      res = GAPS.map((g) => {
        let counts = [], bound = 0;
        for (let d = 0; d < 3; d++) {
          const D = makeData(80, g, 100 + d);
          // geometric margin of the true separator in the augmented space, and the data radius
          const u = [-0.2, Math.cos(0.5), Math.sin(0.5)], nu = Math.hypot(...u);
          const gam = Math.min(...D.X.map((x, i) => D.y[i] * (u[0] + u[1] * x[0] + u[2] * x[1]) / nu));
          const Rr = Math.max(...D.X.map((x) => Math.hypot(1, x[0], x[1])));
          bound = Math.max(bound, (Rr / gam) ** 2);
          counts = counts.concat(Array.from({ length: 20 }, (_, s) => trainCount(D, 1 + s)));
        }
        return { g, mean: counts.reduce((a, b) => a + b, 0) / counts.length, max: Math.max(...counts), bound };
      });
      window.__cv = res;
    }
    function draw() {
      if (!res) return;
      const t = PT();
      Plotly.react("cvPlot", [
        { x: res.map((r) => r.g), y: res.map((r) => r.bound), mode: "lines+markers", name: "Novikoff bound (R/γ)²", line: { color: C.red, width: 2.5, dash: "dash" } },
        { x: res.map((r) => r.g), y: res.map((r) => r.max), mode: "lines+markers", name: "worst of 20 random orders", line: { color: t.amber, width: 2 } },
        { x: res.map((r) => r.g), y: res.map((r) => r.mean), mode: "lines+markers", name: "average updates to converge", line: { color: C.green, width: 3 } },
      ], lay(t, { xaxis: { title: "gap between the classes (half-width of the empty band)", type: "log", gridcolor: t.grid }, yaxis: { title: "number of updates (mistakes)", type: "log", gridcolor: t.grid } }), cfg);
      $("cvOut").textContent = `gap ${res[0].g}: about ${Math.round(res[0].mean)} updates (bound ${Math.round(res[0].bound).toLocaleString()}); gap ${res[res.length - 1].g}: about ${Math.round(res[res.length - 1].mean)} (bound ${Math.round(res[res.length - 1].bound)}). The bound is loose, but it always holds and it captures the trend.`;
    }
    window.onRetheme.push(draw);
    onVisible($("cvPlot"), () => { compute(); draw(); });
  })();

  /* =========================================================
     4a. MANY SOLUTIONS vs THE MAXIMUM-MARGIN LINE
  ========================================================= */
  (function () {
    if (!$("msPlot")) return;
    const D = makeData(30, 0.45, 21);
    let showMM = false;
    function run(seed) {
      const r = rng(seed), a = 2 * Math.PI * r();
      let w = [0.6 * (2 * r() - 1), 2 * Math.cos(a), 2 * Math.sin(a)];
      const order = D.X.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      for (let ep = 0; ep < 1000; ep++) { let any = false; for (const i of order) { const x = D.X[i]; if (pred(w, x) !== D.y[i]) { w = [w[0] + D.y[i], w[1] + D.y[i] * x[0], w[2] + D.y[i] * x[1]]; any = true; } } if (!any) break; }
      return w;
    }
    const sols = Array.from({ length: 8 }, (_, k) => run(50 + k));
    const margin = (w) => { const n = Math.hypot(w[1], w[2]); return Math.min(...D.X.map((x, i) => D.y[i] * (w[0] + w[1] * x[0] + w[2] * x[1]) / n)); };
    // maximum-margin line by a fine search over directions (exact enough in 2D)
    const mm = (function () {
      let best = null;
      for (let k = 0; k < 7200; k++) {
        const a = (2 * Math.PI * k) / 7200, u = [Math.cos(a), Math.sin(a)];
        const pp = D.X.filter((_, i) => D.y[i] > 0).map((x) => x[0] * u[0] + x[1] * u[1]), nn = D.X.filter((_, i) => D.y[i] < 0).map((x) => x[0] * u[0] + x[1] * u[1]);
        const gap = (Math.min(...pp) - Math.max(...nn)) / 2;
        if (!best || gap > best.gap) best = { gap, w: [-(Math.min(...pp) + Math.max(...nn)) / 2, u[0], u[1]] };
      }
      return best;
    })();
    window.__ms = { margins: sols.map(margin), mm: mm.gap };
    function draw() {
      const t = PT(), tr = [...pts(D, t)];
      sols.forEach((w, k) => { const ln = lineXY(w); tr.push({ x: ln.x, y: ln.y, mode: "lines", name: "perceptron solutions (8 random starts)", showlegend: k === 0, line: { color: C.purple, width: 1.8 }, opacity: 0.75 }); });
      if (showMM) {
        const ln = lineXY(mm.w); tr.push({ x: ln.x, y: ln.y, mode: "lines", name: "maximum-margin line (SVM)", line: { color: C.green, width: 4 } });
        [-1, 1].forEach((s) => { const w2 = [mm.w[0] - s * mm.gap, mm.w[1], mm.w[2]], l2 = lineXY(w2); tr.push({ x: l2.x, y: l2.y, mode: "lines", showlegend: false, line: { color: C.green, width: 1.5, dash: "dash" } }); });
      }
      Plotly.react("msPlot", tr, lay(t, { xaxis: { range: [-R, R], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-R, R], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      const ms = sols.map(margin);
      $("msOut").textContent = `all 8 perceptron lines separate the data, with margins from ${Math.min(...ms).toFixed(2)} to ${Math.max(...ms).toFixed(2)}; the maximum-margin line achieves ${mm.gap.toFixed(2)}`;
    }
    pillGroup("ms", (v) => { showMM = v === "on"; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4b. NOT SEPARABLE: cycling, the averaged perceptron, and XOR
  ========================================================= */
  (function () {
    if (!$("nsPlot")) return;
    let mode = "overlap", feat = false, ep = 0, w, wsum, D, hist;
    const XOR = { X: [[-1.5, -1.5], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5]], y: [-1, -1, 1, 1] };
    const phi = (x) => (feat && mode === "xor" ? [x[0], x[1], (x[0] * x[1]) / 1.5] : [x[0], x[1]]);
    function reset() {
      D = mode === "xor" ? XOR : makeData(80, 0, 33, 0.12);
      w = new Array(feat && mode === "xor" ? 4 : 3).fill(0); wsum = w.slice(); ep = 0; hist = [];
    }
    const f = (wv, x) => { const z = phi(x); return wv[0] + z.reduce((s, v, i) => s + wv[i + 1] * v, 0); };
    function epoch() {
      let m = 0;
      D.X.forEach((x, i) => {
        if (D.y[i] * f(w, x) <= 0) { const z = phi(x); w = w.map((v, k) => v + D.y[i] * (k === 0 ? 1 : z[k - 1])); m++; }
        wsum = wsum.map((v, k) => v + w[k]);
      });
      ep++;
      const errNow = D.X.reduce((s, x, i) => s + (D.y[i] * f(w, x) <= 0), 0), errAvg = D.X.reduce((s, x, i) => s + (D.y[i] * f(wsum, x) <= 0), 0);
      hist.push({ m, errNow, errAvg });
    }
    function draw() {
      const t = PT(), L = isLight(), G = linspace(-2.2 * R, 2.2 * R, 161);
      const useFeat = feat && mode === "xor";
      const z = G.map((yy) => G.map((xx) => (f(useFeat ? w : w, [xx, yy]) > 0 ? 1 : 0)));
      const tr = [{ type: "heatmap", x: G, y: G, z, zmin: 0, zmax: 1, showscale: false, hoverinfo: "skip", colorscale: [[0, L ? "rgba(2,132,199,0.14)" : "rgba(56,189,248,0.14)"], [1, L ? "rgba(217,119,6,0.14)" : "rgba(250,204,21,0.13)"]] }];
      tr.push(...pts(D, t, mode === "xor" ? { marker: { size: 20 } } : {}).map((p, k) => (mode === "xor" ? Object.assign(p, { marker: { size: 20, color: k ? C.blue : t.amber, line: { color: t.fg, width: 1.5 } } }) : p)));
      if (mode === "overlap" && ep > 0) { const ln = lineXY(wsum); tr.push({ x: ln.x, y: ln.y, mode: "lines", name: "averaged perceptron", line: { color: C.green, width: 3 } }); }
      if (!useFeat && ep > 0) { const ln = lineXY(w); tr.push({ x: ln.x, y: ln.y, mode: "lines", name: "current perceptron line", line: { color: C.purple, width: 2.5, dash: "dash" } }); }
      Plotly.react("nsPlot", tr, lay(t, { xaxis: { range: [-R, R], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-R, R], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      const es = hist.map((_, i) => i + 1);
      Plotly.react("nsHist", [
        { x: es, y: hist.map((h) => h.m), mode: "lines", name: "updates made in each epoch", line: { color: C.purple, width: 2 } },
        ...(mode === "overlap" ? [{ x: es, y: hist.map((h) => h.errAvg), mode: "lines", name: "errors of the averaged perceptron", line: { color: C.green, width: 2.5 } }] : []),
      ], lay(t, { xaxis: { title: "epoch (one pass over the data)", range: [0, Math.max(10, ep)], gridcolor: t.grid }, yaxis: { title: "count", rangemode: "tozero", gridcolor: t.grid } }), cfg);
      const h = hist[hist.length - 1];
      $("nsOut").textContent = !h ? "press run" : mode === "xor"
        ? (h.m === 0 ? `with the extra feature x₁x₂ the points become separable: solved after ${ep} epochs (the boundary is curved in the original plane)` : `epoch ${ep}: ${h.m} updates. No line separates XOR, so the weights cycle forever.`)
        : `epoch ${ep}: ${h.m} updates this epoch (it never reaches zero), current line misclassifies ${h.errNow}, the averaged perceptron ${h.errAvg} of ${D.X.length}`;
    }
    const pl = player($("nsPlay"), 160, () => { if (ep >= 60) return false; epoch(); draw(); if (mode === "xor" && hist[hist.length - 1].m === 0) return false; }, () => { reset(); draw(); });
    pillGroup("ns", (v) => { mode = v; pl.stop(); $("nsFeatWrap").style.display = v === "xor" ? "" : "none"; reset(); draw(); });
    pillGroup("nsf", (v) => { feat = v === "on"; pl.stop(); reset(); draw(); });
    window.onRetheme.push(draw);
    reset();
    draw();
    window.__ns = (m, ft) => { mode = m; feat = ft; reset(); for (let k = 0; k < 60; k++) { epoch(); if (mode === "xor" && hist[hist.length - 1].m === 0) break; } return { ep, last: hist[hist.length - 1] }; };
  })();

  /* =========================================================
     5. THREE LOSSES ON THE MARGIN
  ========================================================= */
  (function () {
    if (!$("lsPlot")) return;
    const M = linspace(-2.5, 2.5, 401);
    function draw() {
      const t = PT();
      Plotly.react("lsPlot", [
        { x: M, y: M.map((m) => Math.max(0, -m)), mode: "lines", name: "perceptron: max(0, −y f)", line: { color: C.purple, width: 3.5 } },
        { x: M, y: M.map((m) => Math.max(0, 1 - m)), mode: "lines", name: "hinge (SVM): max(0, 1 − y f)", line: { color: C.green, width: 3, dash: "dash" } },
        { x: M, y: M.map((m) => Math.log1p(Math.exp(-m))), mode: "lines", name: "logistic: log(1 + e^(−y f))", line: { color: t.amber, width: 3 } },
        { x: M, y: M.map((m) => +(m < 0)), mode: "lines", name: "misclassification", line: { color: t.zero, width: 1.5, shape: "hv" } },
      ], lay(t, { xaxis: { title: "margin y·f(x)  (negative = wrong side)", gridcolor: t.grid, zerolinecolor: t.zero }, yaxis: { title: "loss", range: [0, 3], gridcolor: t.grid }, legend: { orientation: "v", x: 0.55, y: 0.98, bgcolor: "rgba(0,0,0,0)" } }), cfg);
    }
    window.onRetheme.push(draw);
    draw();
  })();
  /* =========================================================
     SEPARABLE vs NOT: run pass after pass until no mistakes, or the pass limit
  ========================================================= */
  (function () {
    const host = $("ncPlot");
    if (!host) return;
    const MAXE = 40;
    const U = [Math.cos(0.5), Math.sin(0.5)]; // the true unit normal used to make the data (b = 0)
    let mode = "sep", D, w, ep, perEp, hist, done, totalUpd, order;
    function reset() {
      D = mode === "sep" ? makeData(60, 0.04, 61, 0, 0) : makeData(60, 0, 52, 0.1, 0);
      const r = rng(mode === "sep" ? 5 : 6);
      order = D.X.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      w = [0, 0, 0]; ep = 0; perEp = []; hist = []; done = false; totalUpd = 0;
    }
    function pass() {
      if (done) return false;
      let m = 0;
      for (const i of order) {
        const x = D.X[i], y = D.y[i];
        if (y * (w[1] * x[0] + w[2] * x[1]) <= 0) { w = [0, w[1] + y * x[0], w[2] + y * x[1]]; m++; }
      }
      ep++; perEp.push(m); totalUpd += m; hist.push(w.slice());
      if (m === 0 || ep >= MAXE) done = true;
      return !done;
    }
    function draw() {
      const t = PT(), L = isLight();
      const tr = [];
      if (ep > 0) tr.push(shade(w, L));
      hist.slice(Math.max(0, hist.length - 6), -1).forEach((h) => { const ln = lineXY(h); tr.push({ x: ln.x, y: ln.y, mode: "lines", showlegend: false, line: { color: t.zero, width: 1, dash: "dot" }, opacity: 0.6, hoverinfo: "skip" }); });
      tr.push(...pts(D, t));
      if (ep > 0) { const ln = lineXY(w); tr.push({ x: ln.x, y: ln.y, mode: "lines", name: "boundary after this pass", line: { color: C.purple, width: 3.5 } }); }
      Plotly.react(host, tr, lay(t, { height: 420, xaxis: { range: [-R, R], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-R, R], scaleanchor: "x", gridcolor: t.grid, zeroline: false }, legend: { orientation: "h", y: -0.12 } }), cfg);
      Plotly.react("ncHist", [{
        type: "bar", x: perEp.map((_, i) => i + 1), y: perEp, name: "mistakes in the pass",
        marker: { color: perEp.map((m) => (m === 0 ? C.green : C.red)) }, hovertemplate: "pass %{x}: %{y} mistakes<extra></extra>",
      }], lay(t, {
        height: 420, showlegend: false,
        xaxis: { title: "pass through the data (epoch)", range: [0.5, MAXE + 0.5], gridcolor: t.grid },
        yaxis: { title: "mistakes (= updates) in that pass", rangemode: "tozero", gridcolor: t.grid },
        shapes: [{ type: "line", x0: MAXE + 0.5, x1: MAXE + 0.5, y0: 0, y1: 1, yref: "paper", line: { color: t.fg, width: 1.5, dash: "dash" } }],
        annotations: [{ x: MAXE, y: 1, yref: "paper", text: "pass limit", showarrow: false, xanchor: "right", yanchor: "top", font: { size: 12 } }],
      }), cfg);
      let txt;
      if (ep === 0) txt = "w = 0. Press Run: each step is one full pass through the data.";
      else if (mode === "sep") {
        const Rr = Math.max(...D.X.map((x) => Math.hypot(x[0], x[1])));
        const gam = Math.min(...D.X.map((x, i) => D.y[i] * (U[0] * x[0] + U[1] * x[1])));
        const bound = (Rr / gam) ** 2;
        txt = done
          ? `Converged: pass ${ep} made no mistakes, so the perceptron stops. ${totalUpd} updates in total, well under the guarantee (R/γ)² = (${Rr.toFixed(2)}/${gam.toFixed(2)})² ≈ ${Math.round(bound)}.`
          : `Pass ${ep}: ${perEp[ep - 1]} mistakes. ${totalUpd} updates so far (the guarantee says at most ${Math.round(bound)}).`;
      } else {
        txt = done
          ? `Stopped only because it hit the ${MAXE}-pass limit: pass ${ep} still made ${perEp[ep - 1]} mistakes. No line puts every point on its correct side, so some point is always wrong, every pass triggers updates, and the line keeps jumping. It would never stop on its own.`
          : `Pass ${ep}: ${perEp[ep - 1]} mistakes. The count never reaches 0.`;
      }
      $("ncOut").textContent = txt;
    }
    const pl = player($("ncPlay"), 450, () => { const go = pass(); draw(); return go; }, () => { if (done) { reset(); draw(); } });
    pillGroup("nc", (v) => { pl.stop(); mode = v; reset(); draw(); });
    reset(); draw();
    onVisible(host, () => { if (!reduceMotion) pl.start(); });
    window.onRetheme.push(draw);
    window.__nc = (m) => { mode = m; reset(); while (pass()); draw(); return { ep, totalUpd, last: perEp[perEp.length - 1], txt: $("ncOut").textContent }; };
  })();
})();
