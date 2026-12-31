/* =========================================================
   BACKPROPAGATION: interactive figures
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
  const f3 = (v) => (Math.abs(v) < 5e-4 && v !== 0 ? v.toExponential(1) : v.toFixed(3));
  const sig = (z) => 1 / (1 + Math.exp(-z));

  /* ---------- tiny SVG helper ---------- */
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  // light mode: the theme's fg is dark, so derive panel colours from it
  const isLight = () => document.documentElement.getAttribute("data-theme") === "light";
  const panel = () => (isLight() ? "#f1f5f9" : "#0f172a");
  const edgeCol = () => (isLight() ? "#94a3b8" : "#475569");
  const fwdCol = () => (isLight() ? "#0284c7" : C.blue);
  const bwdCol = () => (isLight() ? "#dc2626" : C.red);
  function arrowDefs(svg) {
    const defs = el("defs", {});
    [["ah", edgeCol()], ["ahF", fwdCol()], ["ahB", bwdCol()]].forEach(([id, col]) => {
      const m = el("marker", { id: svg.id + id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
      m.appendChild(el("path", { d: "M0,0 L10,5 L0,10 z", fill: col }));
      defs.appendChild(m);
    });
    svg.appendChild(defs);
  }
  // labels get a halo in the background colour so lines never run through them
  // the colour actually seen behind an element: blend translucent backgrounds
  // of its ancestors over the first opaque one
  function seenBg(node) {
    const layers = [];
    for (let e = node; e && e.nodeType === 1; e = e.parentElement) {
      const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
      if (!m) continue;
      const c = m.map(Number), alpha = c.length > 3 ? c[3] : 1;
      if (alpha > 0) layers.push([c[0], c[1], c[2], alpha]);
      if (alpha >= 1) break;
    }
    let col = isLight() ? [255, 255, 255] : [2, 6, 23];
    for (let i = layers.length - 1; i >= 0; i--) { const [r, g, bb, al] = layers[i]; col = [r * al + col[0] * (1 - al), g * al + col[1] * (1 - al), bb * al + col[2] * (1 - al)]; }
    return `rgb(${col.map(Math.round).join(",")})`;
  }
  let haloCol = "#000";
  const halo = (attrs) => Object.assign({ stroke: haloCol, "stroke-width": 9, "paint-order": "stroke", "stroke-linejoin": "round" }, attrs);
  const narrow = (box) => box.clientWidth > 0 && box.clientWidth < 560;
  function onWidthChange(box, fn) {
    if (typeof ResizeObserver === "undefined") return;
    let last = narrow(box);
    new ResizeObserver(() => { const n = narrow(box); if (n !== last) { last = n; fn(); } }).observe(box);
  }
  // line between two boxes, trimmed to their edges
  function edgeLine(a, b, hw, hh) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const tA = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
    const tB = Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
    return [a[0] + dx * tA, a[1] + dy * tA, b[0] - dx * tB, b[1] - dy * tB];
  }

  /* =========================================================
     1. THE CHAIN RULE ON A COMPUTATIONAL GRAPH
     f(x1, x2) = x1 x2 + exp(x1 x2) − sin x2
  ========================================================= */
  (function () {
    if (!$("gSvg")) return;
    const x1S = $("gx1"), x2S = $("gx2");
    let mode = "rev", step = 0;
    const N = 7, LAST = 2 * N;
    // node: label, formula, position; parents
    const nodes = [
      { lab: "v₁ = x₁", wide: [80, 95], tall: [100, 55], par: [] },
      { lab: "v₂ = x₂", wide: [80, 255], tall: [290, 55], par: [] },
      { lab: "v₃ = v₁·v₂", wide: [280, 95], tall: [100, 195], par: [0, 1] },
      { lab: "v₄ = sin v₂", wide: [280, 255], tall: [290, 195], par: [1] },
      { lab: "v₅ = exp v₃", wide: [480, 60], tall: [100, 335], par: [2] },
      { lab: "v₆ = v₃ − v₄", wide: [480, 215], tall: [290, 335], par: [2, 3] },
      { lab: "v₇ = v₅ + v₆ = f", wide: [680, 140], tall: [195, 475], par: [4, 5] },
    ];
    const children = nodes.map((_, i) => nodes.map((n, k) => (n.par.includes(i) ? k : -1)).filter((k) => k >= 0));
    function compute() {
      const x1 = +x1S.value, x2 = +x2S.value, v = [];
      v[0] = x1; v[1] = x2; v[2] = v[0] * v[1]; v[3] = Math.sin(v[1]); v[4] = Math.exp(v[2]); v[5] = v[2] - v[3]; v[6] = v[4] + v[5];
      // local partial derivatives d v_k / d v_i, keyed "k,i"
      const P = { "2,0": v[1], "2,1": v[0], "3,1": Math.cos(v[1]), "4,2": v[4], "5,2": 1, "5,3": -1, "6,4": 1, "6,5": 1 };
      // tangents for both seeds, adjoints
      const tan = (seed) => {
        const d = [seed === 0 ? 1 : 0, seed === 1 ? 1 : 0];
        for (let k = 2; k < N; k++) d[k] = nodes[k].par.reduce((s, i) => s + P[k + "," + i] * d[i], 0);
        return d;
      };
      const adj = Array(N).fill(0);
      adj[6] = 1;
      for (let i = 5; i >= 0; i--) adj[i] = children[i].reduce((s, k) => s + adj[k] * P[k + "," + i], 0);
      return { v, P, t1: tan(0), t2: tan(1), adj };
    }
    // text for forward-value, tangent and adjoint steps
    function valueText(i, v) {
      return [
        `v₁ = x₁ = ${f3(v[0])}`, `v₂ = x₂ = ${f3(v[1])}`,
        `v₃ = v₁·v₂ = ${f3(v[0])} × ${f3(v[1])} = ${f3(v[2])}`,
        `v₄ = sin v₂ = sin(${f3(v[1])}) = ${f3(v[3])}`,
        `v₅ = exp v₃ = exp(${f3(v[2])}) = ${f3(v[4])}`,
        `v₆ = v₃ − v₄ = ${f3(v[2])} − ${f3(v[3])} = ${f3(v[5])}`,
        `v₇ = v₅ + v₆ = ${f3(v[4])} + ${f3(v[5])} = ${f3(v[6])}   ← f, forward pass done`,
      ][i];
    }
    function tanText(i, v, d, seed) {
      const s = seed === 0 ? "x₁" : "x₂";
      return [
        `v̇₁ = ∂x₁/∂${s} = ${d[0]}   (seed)`, `v̇₂ = ∂x₂/∂${s} = ${d[1]}   (seed)`,
        `v̇₃ = v̇₁·v₂ + v₁·v̇₂ = ${f3(d[0])}×${f3(v[1])} + ${f3(v[0])}×${f3(d[1])} = ${f3(d[2])}`,
        `v̇₄ = cos(v₂)·v̇₂ = ${f3(Math.cos(v[1]))} × ${f3(d[1])} = ${f3(d[3])}`,
        `v̇₅ = exp(v₃)·v̇₃ = ${f3(v[4])} × ${f3(d[2])} = ${f3(d[4])}`,
        `v̇₆ = v̇₃ − v̇₄ = ${f3(d[2])} − ${f3(d[3])} = ${f3(d[5])}`,
        `v̇₇ = v̇₅ + v̇₆ = ${f3(d[6])}  = ∂f/∂${s}.  For ∂f/∂${seed === 0 ? "x₂" : "x₁"} we would need another whole sweep.`,
      ][i];
    }
    function adjText(i, v, a) {
      return [
        `v̄₁ = v̄₃·v₂ = ${f3(a[2])} × ${f3(v[1])} = ${f3(a[0])}  = ∂f/∂x₁.  Both derivatives from one backward sweep.`,
        `v̄₂ = v̄₃·v₁ + v̄₄·cos v₂ = ${f3(a[2])}×${f3(v[0])} + ${f3(a[3])}×${f3(Math.cos(v[1]))} = ${f3(a[1])}  = ∂f/∂x₂`,
        `v̄₃ = v̄₅·exp(v₃) + v̄₆·1 = ${f3(a[4])}×${f3(v[4])} + ${f3(a[5])} = ${f3(a[2])}   (v₃ feeds two nodes: add both paths)`,
        `v̄₄ = v̄₆·(−1) = ${f3(a[5])} × (−1) = ${f3(a[3])}`,
        `v̄₅ = v̄₇·1 = ${f3(a[4])}`,
        `v̄₆ = v̄₇·1 = ${f3(a[5])}`,
        `v̄₇ = ∂f/∂f = 1   (seed the output)`,
      ][i];
    }
    function draw() {
      const R = compute(), { v } = R;
      $("gx1Val").textContent = (+x1S.value).toFixed(1);
      $("gx2Val").textContent = (+x2S.value).toFixed(1);
      const tall = narrow($("gSvg"));
      nodes.forEach((n) => (n.pos = tall ? n.tall : n.wide));
      const svg = el("svg", { viewBox: tall ? "0 0 390 520" : "0 0 780 320", class: "bp-svg", id: "gsv", role: "img", "aria-label": "Computational graph of f" });
      arrowDefs(svg);
      const t = PT();
      const valDone = (i) => step > i; // values: steps 1..7
      const dStep = step - N; // derivative steps 1..7
      const dIdx = (i) => (mode === "rev" ? N - 1 - i : i); // order in which node i gets its derivative
      const dDone = (i) => dStep > dIdx(i);
      const cur = step === 0 ? -1 : step <= N ? step - 1 : mode === "rev" ? N - dStep : dStep - 1;
      const hw = 68, hh = 34;
      // edges
      nodes.forEach((n, k) =>
        n.par.forEach((i) => {
          const [ax, ay, bx, by] = edgeLine(nodes[i].pos, n.pos, hw, hh);
          let col = edgeCol(), m = "ah", w = 1.6;
          if (step <= N && cur === k) { col = fwdCol(); m = "ahF"; w = 3; }
          if (step > N && mode !== "rev" && cur === k) { col = fwdCol(); m = "ahF"; w = 3; }
          if (step > N && mode === "rev" && cur === i) { col = bwdCol(); w = 3; }
          const line = mode === "rev" && step > N && cur === i
            ? el("line", { x1: bx, y1: by, x2: ax, y2: ay, stroke: col, "stroke-width": w, "marker-end": `url(#gsvahB)` })
            : el("line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: col, "stroke-width": w, "marker-end": `url(#gsv${m})` });
          svg.appendChild(line);
        }),
      );
      // nodes
      const dname = mode === "rev" ? "v̄" : "v̇";
      const dvals = mode === "rev" ? R.adj : mode === "fwd1" ? R.t1 : R.t2;
      nodes.forEach((n, i) => {
        const [x, y] = n.pos, active = i === cur;
        svg.appendChild(el("rect", { x: x - hw, y: y - hh, width: 2 * hw, height: 2 * hh, rx: 10, fill: panel(), stroke: active ? t.amber : edgeCol(), "stroke-width": active ? 3 : 1.4 }));
        svg.appendChild(el("text", { x, y: y - 13, "text-anchor": "middle", "font-size": 13, fill: t.fg, "font-weight": 600 }, n.lab));
        svg.appendChild(el("text", { x, y: y + 6, "text-anchor": "middle", "font-size": 13, fill: fwdCol() }, valDone(i) ? `value ${f3(v[i])}` : "value ·"));
        svg.appendChild(el("text", { x, y: y + 24, "text-anchor": "middle", "font-size": 13, fill: mode === "rev" ? bwdCol() : C.green }, step > N && dDone(i) ? `${dname} = ${f3(dvals[i])}` : `${dname} ·`));
      });
      const box = $("gSvg");
      box.replaceChildren(svg);
      let txt;
      if (step === 0) txt = "Press Step or Play. First the forward pass computes every value.";
      else if (step <= N) txt = valueText(step - 1, v);
      else if (mode === "rev") txt = adjText(N - dStep, v, R.adj);
      else txt = tanText(dStep - 1, v, mode === "fwd1" ? R.t1 : R.t2, mode === "fwd1" ? 0 : 1);
      if (step === LAST) {
        const e = Math.exp(v[0] * v[1]);
        txt += `\nCheck by hand: ∂f/∂x₁ = x₂(1 + e^{x₁x₂}) = ${f3(v[1] * (1 + e))},  ∂f/∂x₂ = x₁(1 + e^{x₁x₂}) − cos x₂ = ${f3(v[0] * (1 + e) - Math.cos(v[1]))}`;
      }
      $("gOut").innerText = txt;
    }
    const go = (d) => { step = Math.max(0, Math.min(LAST, step + d)); draw(); };
    const pl = player($("gPlay"), 950, () => { if (step >= LAST) return false; go(1); if (step >= LAST) return false; }, () => { if (step >= LAST) step = 0; draw(); });
    $("gNext").addEventListener("click", () => go(1));
    $("gBack").addEventListener("click", () => go(-1));
    $("gReset").addEventListener("click", () => { pl.stop(); step = 0; draw(); });
    x1S.addEventListener("input", draw);
    x2S.addEventListener("input", draw);
    pillGroup("gm", (m) => { mode = m; if (step > N) step = N; draw(); });
    window.onRetheme.push(draw);
    onWidthChange($("gSvg"), draw);
    draw();
  })();

  /* =========================================================
     2. A 2-2-1 NETWORK, FORWARD AND BACKWARD
     tanh hidden units, sigmoid output, cross-entropy loss
  ========================================================= */
  const NET = { W1: [[1.2, -0.7], [-0.4, 0.9]], b1: [0.1, -0.2], W2: [1.5, -1.1], b2: 0.3 };
  function netForward(p, x) {
    const z1 = [0, 1].map((j) => p.W1[j][0] * x[0] + p.W1[j][1] * x[1] + p.b1[j]);
    const h = z1.map(Math.tanh);
    const z2 = p.W2[0] * h[0] + p.W2[1] * h[1] + p.b2;
    return { z1, h, z2, yh: sig(z2) };
  }
  const ce = (yh, y) => -(y * Math.log(yh) + (1 - y) * Math.log(1 - yh));
  function netBackward(p, x, y) {
    const F = netForward(p, x), dOut = F.yh - y;
    const dH = [0, 1].map((j) => (1 - F.h[j] * F.h[j]) * p.W2[j] * dOut);
    return {
      F, dOut, dH,
      gW2: F.h.map((hj) => dOut * hj), gb2: dOut,
      gW1: dH.map((dj) => [dj * x[0], dj * x[1]]), gb1: dH.slice(),
    };
  }
  (function () {
    if (!$("nSvg")) return;
    const x1S = $("nx1"), x2S = $("nx2");
    let y = 1, step = 0;
    const LAST = 10;
    const WIDE = { x: [[70, 90], [70, 250]], h: [[350, 90], [350, 250]], o: [590, 170], L: [745, 170], vb: "0 0 800 345" };
    const TALL = { x: [[120, 62], [320, 62]], h: [[120, 262], [320, 262]], o: [220, 452], L: [220, 600], vb: "0 0 440 650" };
    let P = WIDE;
    function draw() {
      const t = PT(), x = [+x1S.value, +x2S.value];
      $("nx1Val").textContent = x[0].toFixed(1);
      $("nx2Val").textContent = x[1].toFixed(1);
      const B = netBackward(NET, x, y), F = B.F, L = ce(F.yh, y);
      const tall = narrow($("nSvg"));
      haloCol = seenBg($("nSvg"));
      P = tall ? TALL : WIDE;
      const svg = el("svg", { viewBox: P.vb, class: "bp-svg", id: "nsv", role: "img", "aria-label": "A two-two-one neural network" });
      arrowDefs(svg);
      const R = 52;
      const fwdOn = (k) => step >= k, bwd = step >= 5;
      // edges input -> hidden, hidden -> output
      const edge = (a, b, w, g, hot, gradShown, labelAt) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy);
        const ax = a[0] + (dx / d) * R, ay = a[1] + (dy / d) * R, bx = b[0] - (dx / d) * R, by = b[1] - (dy / d) * R;
        svg.appendChild(el("line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: hot === "b" ? bwdCol() : hot === "f" ? fwdCol() : edgeCol(), "stroke-width": hot ? 3 : 1.6, "marker-end": hot === "b" ? "" : `url(#nsv${hot === "f" ? "ahF" : "ah"})` }));
        const lx = ax + (bx - ax) * labelAt, ly = ay + (by - ay) * labelAt;
        svg.appendChild(el("text", halo({ x: lx, y: ly - 4, "text-anchor": "middle", "font-size": 12.5, fill: t.fg }), `w = ${w.toFixed(1)}`));
        if (gradShown) svg.appendChild(el("text", halo({ x: lx, y: ly + 12, "text-anchor": "middle", "font-size": 12.5, fill: bwdCol(), "font-weight": 600 }), `∂ = ${f3(g)}`));
      };
      [0, 1].forEach((j) => [0, 1].forEach((i) => {
        const hot = step === j + 1 ? "f" : step === 9 ? "b" : null;
        edge(P.x[i], P.h[j], NET.W1[j][i], B.gW1[j][i], hot, step >= 9, i === j ? 0.5 : 0.2);
      }));
      [0, 1].forEach((j) => edge(P.h[j], P.o, NET.W2[j], B.gW2[j], step === 3 ? "f" : step === 6 ? "b" : null, step >= 6, 0.5));
      const circle = (c, active, lines) => {
        svg.appendChild(el("circle", { cx: c[0], cy: c[1], r: R, fill: panel(), stroke: active ? t.amber : edgeCol(), "stroke-width": active ? 3 : 1.4 }));
        lines.forEach(([s, col, bold], k) => svg.appendChild(el("text", { x: c[0], y: c[1] - (lines.length - 1) * 7.5 + 4 + k * 15, "text-anchor": "middle", "font-size": 12.5, fill: col, "font-weight": bold ? 600 : 400 }, s)));
      };
      [0, 1].forEach((i) => circle(P.x[i], false, [[`x${i ? "₂" : "₁"}`, t.fg, true], [`${x[i].toFixed(2)}`, fwdCol()]]));
      [0, 1].forEach((j) => circle(P.h[j], step === j + 1 || step === j + 7, [
        [`tanh${j ? " ₂" : " ₁"}`, t.fg, true],
        [fwdOn(j + 1) ? `z = ${f3(F.z1[j])}` : "z ·", fwdCol()],
        [fwdOn(j + 1) ? `h = ${f3(F.h[j])}` : "h ·", fwdCol()],
        [step >= j + 7 ? `δ = ${f3(B.dH[j])}` : "δ ·", bwdCol(), true],
      ]));
      circle(P.o, step === 3 || step === 5, [["σ out", t.fg, true], [fwdOn(3) ? `z = ${f3(F.z2)}` : "z ·", fwdCol()], [fwdOn(3) ? `ŷ = ${f3(F.yh)}` : "ŷ ·", fwdCol()], [bwd ? `δ = ${f3(B.dOut)}` : "δ ·", bwdCol(), true]]);
      // loss box
      svg.appendChild(el("rect", { x: P.L[0] - 42, y: P.L[1] - 34, width: 84, height: 68, rx: 10, fill: panel(), stroke: step === 4 ? t.amber : edgeCol(), "stroke-width": step === 4 ? 3 : 1.4 }));
      svg.appendChild(el("text", { x: P.L[0], y: P.L[1] - 8, "text-anchor": "middle", "font-size": 12.5, fill: t.fg, "font-weight": 600 }, `loss (y=${y})`));
      svg.appendChild(el("text", { x: P.L[0], y: P.L[1] + 14, "text-anchor": "middle", "font-size": 12.5, fill: fwdCol() }, fwdOn(4) ? f3(L) : "·"));
      const toL = tall ? [P.o[0], P.o[1] + R, P.L[0], P.L[1] - 36] : [P.o[0] + R, P.o[1], P.L[0] - 44, P.L[1]];
      svg.appendChild(el("line", { x1: toL[0], y1: toL[1], x2: toL[2], y2: toL[3], stroke: step === 4 ? fwdCol() : edgeCol(), "stroke-width": step === 4 ? 3 : 1.6, "marker-end": `url(#nsv${step === 4 ? "ahF" : "ah"})` }));
      // biases, shown under each unit once known
      const bLab = (c, v, side) => svg.appendChild(el("text", halo(tall
        ? { x: c[0] + side * (R + 6), y: c[1] + 4, "text-anchor": side < 0 ? "end" : "start", "font-size": 12, fill: bwdCol() }
        : { x: c[0], y: c[1] + R + 16, "text-anchor": "middle", "font-size": 12, fill: bwdCol() }), `∂ℒ/∂b = ${f3(v)}`));
      if (step >= 6) bLab(P.o, B.gb2, 1);
      if (step >= 9) [0, 1].forEach((j) => bLab(P.h[j], B.gb1[j], j ? 1 : -1));
      $("nSvg").replaceChildren(svg);

      const w = NET.W1, d = (j) => (1 - F.h[j] ** 2);
      const T = [
        "Press Step or Play. The forward pass goes first, left to right.",
        `Hidden unit 1:  z₁ = ${w[0][0]}·${x[0].toFixed(1)} + (${w[0][1]})·${x[1].toFixed(1)} + ${NET.b1[0]} = ${f3(F.z1[0])},   h₁ = tanh(z₁) = ${f3(F.h[0])}`,
        `Hidden unit 2:  z₂ = (${w[1][0]})·${x[0].toFixed(1)} + ${w[1][1]}·${x[1].toFixed(1)} + (${NET.b1[1]}) = ${f3(F.z1[1])},   h₂ = tanh(z₂) = ${f3(F.h[1])}`,
        `Output:  z = ${NET.W2[0]}·${f3(F.h[0])} + (${NET.W2[1]})·${f3(F.h[1])} + ${NET.b2} = ${f3(F.z2)},   ŷ = σ(z) = ${f3(F.yh)}`,
        `Loss:  ℒ = −[y ln ŷ + (1−y) ln(1−ŷ)] = ${f3(L)}.   Forward pass done; every value is stored.`,
        `Output error:  δ = ŷ − y = ${f3(F.yh)} − ${y} = ${f3(B.dOut)}`,
        `Output weights:  ∂ℒ/∂wⱼ = δ·hⱼ = ${f3(B.dOut)}×${f3(F.h[0])} = ${f3(B.gW2[0])}  and  ${f3(B.dOut)}×${f3(F.h[1])} = ${f3(B.gW2[1])};   bias: δ = ${f3(B.gb2)}`,
        `Hidden error 1:  δ₁ = tanh′(z₁)·w·δ = (1 − h₁²)·${NET.W2[0]}·${f3(B.dOut)} = ${f3(d(0))}×${NET.W2[0]}×${f3(B.dOut)} = ${f3(B.dH[0])}`,
        `Hidden error 2:  δ₂ = (1 − h₂²)·(${NET.W2[1]})·${f3(B.dOut)} = ${f3(d(1))}×(${NET.W2[1]})×${f3(B.dOut)} = ${f3(B.dH[1])}`,
        `Input weights:  ∂ℒ/∂wⱼᵢ = δⱼ·xᵢ, e.g. δ₁·x₁ = ${f3(B.dH[0])}×${x[0].toFixed(1)} = ${f3(B.gW1[0][0])}.   All 9 gradients from one backward pass.`,
        "Check: each gradient against the central difference [ℒ(w+ε) − ℒ(w−ε)] / 2ε with ε = 10⁻⁵, which needed 18 extra forward passes.",
      ];
      $("nOut").innerText = T[step];
      $("nCheckWrap").hidden = step < LAST;
      if (step === LAST) {
        const rows = [];
        const eps = 1e-5;
        const fd = (mut) => {
          const p = JSON.parse(JSON.stringify(NET));
          mut(p, +eps); const Lp = ce(netForward(p, x).yh, y);
          mut(p, -2 * eps); const Lm = ce(netForward(p, x).yh, y);
          return (Lp - Lm) / (2 * eps);
        };
        [0, 1].forEach((j) => [0, 1].forEach((i) => rows.push([`w hidden ${j + 1} ← x${i + 1}`, B.gW1[j][i], fd((p, e) => (p.W1[j][i] += e))])));
        [0, 1].forEach((j) => rows.push([`b hidden ${j + 1}`, B.gb1[j], fd((p, e) => (p.b1[j] += e))]));
        [0, 1].forEach((j) => rows.push([`w out ← hidden ${j + 1}`, B.gW2[j], fd((p, e) => (p.W2[j] += e))]));
        rows.push(["b out", B.gb2, fd((p, e) => (p.b2 += e))]);
        $("nCheck").innerHTML = rows.map(([n, a, b]) => `<tr><td>${n}</td><td>${a.toFixed(6)}</td><td>${b.toFixed(6)}</td><td>${Math.abs(a - b).toExponential(1)}</td></tr>`).join("");
      }
    }
    const go = (dd) => { step = Math.max(0, Math.min(LAST, step + dd)); draw(); };
    const pl = player($("nPlay"), 1300, () => { if (step >= LAST) return false; go(1); if (step >= LAST) return false; }, () => { if (step >= LAST) step = 0; draw(); });
    $("nNext").addEventListener("click", () => go(1));
    $("nBack").addEventListener("click", () => go(-1));
    $("nReset").addEventListener("click", () => { pl.stop(); step = 0; draw(); });
    x1S.addEventListener("input", draw);
    x2S.addEventListener("input", draw);
    pillGroup("nt", (v) => { y = +v; draw(); });
    window.onRetheme.push(draw);
    onWidthChange($("nSvg"), draw);
    draw();
  })();

  /* =========================================================
     A FLAT MLP for timing: parameters in one array
     tanh hidden layers, sigmoid output, mean cross-entropy
  ========================================================= */
  function flatNet(sizes, seed) {
    const r = rng(seed), offs = [];
    let n = 0;
    for (let l = 1; l < sizes.length; l++) { offs.push(n); n += sizes[l] * (sizes[l - 1] + 1); }
    const p = new Float64Array(n);
    for (let l = 1; l < sizes.length; l++) {
      const m = sizes[l - 1], s = 1 / Math.sqrt(m);
      for (let j = 0; j < sizes[l]; j++) for (let i = 0; i < m; i++) p[offs[l - 1] + j * (m + 1) + i] = gauss(r) * s;
    }
    return { sizes, offs, p, n };
  }
  function flatLoss(net, p, X, Y) {
    const { sizes, offs } = net, L = sizes.length - 1;
    let loss = 0;
    for (let s = 0; s < X.length; s++) {
      let h = X[s];
      for (let l = 1; l <= L; l++) {
        const m = sizes[l - 1], out = new Float64Array(sizes[l]), o = offs[l - 1];
        for (let j = 0; j < sizes[l]; j++) {
          const base = o + j * (m + 1);
          let z = p[base + m];
          for (let i = 0; i < m; i++) z += p[base + i] * h[i];
          out[j] = l === L ? sig(z) : Math.tanh(z);
        }
        h = out;
      }
      const yh = Math.min(Math.max(h[0], 1e-12), 1 - 1e-12);
      loss -= Y[s] * Math.log(yh) + (1 - Y[s]) * Math.log(1 - yh);
    }
    return loss / X.length;
  }
  function flatGrad(net, p, X, Y) {
    const { sizes, offs } = net, L = sizes.length - 1, g = new Float64Array(net.n);
    for (let s = 0; s < X.length; s++) {
      const hs = [X[s]];
      for (let l = 1; l <= L; l++) {
        const m = sizes[l - 1], out = new Float64Array(sizes[l]), o = offs[l - 1], h = hs[l - 1];
        for (let j = 0; j < sizes[l]; j++) {
          const base = o + j * (m + 1);
          let z = p[base + m];
          for (let i = 0; i < m; i++) z += p[base + i] * h[i];
          out[j] = l === L ? sig(z) : Math.tanh(z);
        }
        hs.push(out);
      }
      let delta = new Float64Array([(hs[L][0] - Y[s]) / X.length]);
      for (let l = L; l >= 1; l--) {
        const m = sizes[l - 1], o = offs[l - 1], h = hs[l - 1];
        const prev = l > 1 ? new Float64Array(m) : null;
        for (let j = 0; j < sizes[l]; j++) {
          const base = o + j * (m + 1), dj = delta[j];
          for (let i = 0; i < m; i++) { g[base + i] += dj * h[i]; if (prev) prev[i] += p[base + i] * dj; }
          g[base + m] += dj;
        }
        if (prev) for (let i = 0; i < m; i++) prev[i] *= 1 - h[i] * h[i];
        delta = prev;
      }
    }
    return g;
  }
  function timingData(n, seed) {
    const r = rng(seed), X = [], Y = [];
    for (let i = 0; i < n; i++) { const x = [gauss(r), gauss(r)]; X.push(x); Y.push(x[0] * x[1] > 0 ? 1 : 0); }
    return { X, Y };
  }

  /* =========================================================
     3. COST: backprop vs finite differences, measured
  ========================================================= */
  (function () {
    if (!$("cPlot")) return;
    const D = timingData(30, 4);
    let res = [], running = false;
    function draw() {
      const t = PT();
      const W = res.map((r) => r.W);
      Plotly.react("cPlot", [
        { x: W, y: res.map((r) => r.fd), mode: "lines+markers", name: "finite differences (2W forward passes)", line: { color: C.red, width: 3 }, marker: { size: 8 } },
        { x: W, y: res.map((r) => r.bp), mode: "lines+markers", name: "backpropagation (1 forward + 1 backward)", line: { color: t.amber, width: 3 }, marker: { size: 8 } },
      ], lay(t, {
        xaxis: { title: "number of weights and biases W", type: "log", gridcolor: t.grid },
        yaxis: { title: "milliseconds for the full gradient", type: "log", gridcolor: t.grid, exponentformat: "power" },
      }), cfg);
      if (res.length >= 3) {
        const a = res[res.length - 3], b = res[res.length - 1];
        const slope = (k) => Math.log(b[k] / a[k]) / Math.log(b.W / a.W);
        $("cOut").textContent = `largest network: W = ${b.W.toLocaleString("en-US")}, backprop ${b.bp.toFixed(2)} ms, finite differences ${b.fd.toFixed(0)} ms (${Math.round(b.fd / b.bp).toLocaleString("en-US")}× slower). Fitted slopes: backprop ${slope("bp").toFixed(1)}, finite differences ${slope("fd").toFixed(1)}${running ? " · measuring…" : ""}`;
      } else $("cOut").textContent = running ? "measuring…" : "";
    }
    function measure(width) {
      const net = flatNet([2, width, width, 1], 7), p = net.p;
      // backprop: repeat until at least 25 ms has passed, for a stable average
      let k = 0, t0 = performance.now(), t1 = t0;
      while (t1 - t0 < 25) { flatGrad(net, p, D.X, D.Y); k++; t1 = performance.now(); }
      const bp = (t1 - t0) / k;
      // finite differences: once through every parameter
      t0 = performance.now();
      const g = new Float64Array(net.n), eps = 1e-5;
      for (let i = 0; i < net.n; i++) {
        const w = p[i];
        p[i] = w + eps; const a = flatLoss(net, p, D.X, D.Y);
        p[i] = w - eps; const b = flatLoss(net, p, D.X, D.Y);
        p[i] = w; g[i] = (a - b) / (2 * eps);
      }
      return { W: net.n, bp, fd: performance.now() - t0 };
    }
    function run(widths) {
      if (running) return;
      running = true; res = [];
      $("cRun").disabled = true;
      const next = (k) => {
        if (k >= widths.length) { running = false; $("cRun").disabled = false; draw(); return; }
        res.push(measure(widths[k]));
        draw();
        setTimeout(() => next(k + 1), 30);
      };
      draw();
      setTimeout(() => next(0), 30);
    }
    $("cRun").addEventListener("click", () => run([2, 4, 8, 12, 16, 24, 32, 48, 64]));
    window.onRetheme.push(draw);
    onVisible($("cPlot"), () => run([2, 4, 8, 12, 16, 24, 32]));
  })();

  /* =========================================================
     4. GRADIENT CHECK: error against ε
  ========================================================= */
  (function () {
    if (!$("ePlot")) return;
    const D = timingData(30, 4), net = flatNet([2, 8, 8, 1], 11), p = net.p;
    const idx = 5; // one weight in the first layer
    const exact = flatGrad(net, p, D.X, D.Y)[idx];
    const L = (w) => { const s = p[idx]; p[idx] = w; const v = flatLoss(net, p, D.X, D.Y); p[idx] = s; return v; };
    const w0 = p[idx], L0 = L(w0);
    const eps = [], cen = [], fwd = [];
    for (let e = -1; e >= -15; e -= 0.25) {
      const h = 10 ** e;
      eps.push(h);
      cen.push(Math.max(Math.abs((L(w0 + h) - L(w0 - h)) / (2 * h) - exact) / Math.abs(exact), 1e-17));
      fwd.push(Math.max(Math.abs((L(w0 + h) - L0) / h - exact) / Math.abs(exact), 1e-17));
    }
    function draw() {
      const t = PT();
      Plotly.react("ePlot", [
        { x: eps, y: fwd, mode: "lines+markers", name: "forward difference", line: { color: C.purple, width: 2.5 }, marker: { size: 5 } },
        { x: eps, y: cen, mode: "lines+markers", name: "central difference", line: { color: t.amber, width: 3 }, marker: { size: 5 } },
      ], lay(t, {
        xaxis: { title: "step size ε", type: "log", gridcolor: t.grid, exponentformat: "power", dtick: 2 },
        yaxis: { title: "relative error vs backprop", type: "log", gridcolor: t.grid, exponentformat: "power", range: [-13, 1], dtick: 2 },
      }), cfg);
      const best = (a) => { let k = 0; a.forEach((v, i) => { if (v < a[k]) k = i; }); return k; };
      const bc = best(cen), bf = best(fwd);
      $("eOut").textContent = `best central ε ≈ 10^${Math.log10(eps[bc]).toFixed(1)} (relative error ${cen[bc].toExponential(0)}); best forward ε ≈ 10^${Math.log10(eps[bf]).toFixed(1)} (error ${fwd[bf].toExponential(0)}). Smaller ε makes both worse again.`;
    }
    window.onRetheme.push(draw);
    onVisible($("ePlot"), draw);
  })();

  /* =========================================================
     5. FORWARD vs REVERSE MODE: sweeps for a full Jacobian
  ========================================================= */
  (function () {
    if (!$("mPlot")) return;
    const nS = $("mn"), mS = $("mm");
    const fmt = (e) => (e < 4 ? String(10 ** e) : e < 6 ? `${10 ** (e - 3)} thousand` : e < 9 ? `${10 ** (e - 6)} million` : "1 billion");
    function draw() {
      const t = PT(), n = +nS.value, m = +mS.value;
      $("mnVal").textContent = fmt(n);
      $("mmVal").textContent = fmt(m);
      Plotly.react("mPlot", [{ type: "bar", x: ["forward mode (one sweep per input)", "reverse mode (one sweep per output)"], y: [10 ** n, 10 ** m], marker: { color: [C.green, t.amber] }, text: [fmt(n), fmt(m)], textposition: "outside", cliponaxis: false, hoverinfo: "skip" }], lay(t, {
        showlegend: false, margin: { l: 58, r: 12, t: 30, b: 46 },
        yaxis: { title: "sweeps needed", type: "log", range: [-0.3, 10.3], gridcolor: t.grid, exponentformat: "power" },
        xaxis: { gridcolor: t.grid },
      }), cfg);
      $("mOut").textContent = n === m ? "Same count either way." : n > m
        ? `Reverse mode needs ${fmt(n - m)}× fewer sweeps.${m === 0 ? " This is training: a single loss, many parameters." : ""}`
        : `Forward mode needs ${fmt(m - n)}× fewer sweeps: few inputs, many outputs.`;
    }
    nS.addEventListener("input", draw);
    mS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    onVisible($("mPlot"), draw);
  })();
})();
