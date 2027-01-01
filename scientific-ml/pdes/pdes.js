/* =========================================================
   PDEs IN PICTURES: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 52, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6" };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const light = () => document.documentElement.getAttribute("data-theme") === "light";
  const fmt = (v, d = 4) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : Math.abs(v) >= 1e4 ? v.toExponential(2) : v.toFixed(d));
  // a play/pause loop: tick() advances and redraws, and returns false to stop
  function looper(btn, tick) {
    const label = btn.textContent;
    let on = false;
    const stop = () => { on = false; btn.textContent = label; btn.classList.remove("active"); };
    const loop = () => { if (!on) return; if (tick() === false) return stop(); requestAnimationFrame(loop); };
    const start = () => { if (on) return; on = true; btn.textContent = "❚❚ Pause"; btn.classList.add("active"); requestAnimationFrame(loop); };
    btn.addEventListener("click", () => (on ? stop() : start()));
    return { stop, start, get on() { return on; } };
  }

  // set up a scene canvas above a chart, and find where the chart's x axis sits, so the two line up
  function sceneCanvas(canvasId, plotId, rightPad = 28) {
    const cv = $(canvasId), W = cv.clientWidth || 800, H = cv.clientHeight || 120, dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const gd = $(plotId), xa = gd && gd._fullLayout && gd._fullLayout.xaxis;
    const x0 = xa && xa._offset !== undefined ? xa._offset : 52, len = xa && xa._length ? xa._length : W - 52 - rightPad;
    return { ctx, W, H, x0, len, small: W < 500, ink: light() ? "#334155" : "#cbd5e1" };
  }

  /* =========================================================
     1. LAPLACE AND POISSON ON A 65 × 65 GRID
  ========================================================= */
  (function () {
    const cv = $("lpCanvas");
    if (!cv) return;
    const SZ = 480, RES = 2;
    cv.width = SZ * RES; cv.height = SZ * RES;
    const ctx = cv.getContext("2d"); ctx.setTransform(RES, 0, 0, RES, 0, 0);
    const N = 65, h = 1 / (N - 1), id = (i, j) => j * N + i; // i: x index, j: y index (y up)
    let setup = "edge", solver = "sor", qSign = 1, arrows = true, sweeps = 0, lastChange = Infinity, lastQ = null;
    let state = "zero", solvedOnce = false; // "done": the finished answer; "zero": the starting guess; "run": a solver at work; "conv": converged after a run
    let runs = []; // convergence history of each run: { solver, y: [largest change per sweep] }
    let phi = new Float64Array(N * N), fixed = new Uint8Array(N * N), rho = new Float64Array(N * N), charges = [];
    const omega = 2 / (1 + Math.sin(Math.PI * h));
    function build(keepPhi = false) {
      if (!keepPhi) phi = new Float64Array(N * N);
      fixed = new Uint8Array(N * N); rho = new Float64Array(N * N);
      for (let k = 0; k < N; k++) { fixed[id(k, 0)] = fixed[id(k, N - 1)] = fixed[id(0, k)] = fixed[id(N - 1, k)] = 1; }
      if (setup === "edge") {
        for (let i = 0; i < N; i++) { phi[id(i, N - 1)] = 1; phi[id(i, 0)] = 0; }
        for (let j = 0; j < N - 1; j++) { phi[id(0, j)] = 0; phi[id(N - 1, j)] = 0; }
        phi[id(0, N - 1)] = phi[id(N - 1, N - 1)] = 0.5;
      } else {
        for (let k = 0; k < N; k++) phi[id(k, 0)] = phi[id(k, N - 1)] = phi[id(0, k)] = phi[id(N - 1, k)] = 0;
      }
      if (setup === "cap") {
        const a = Math.round(0.35 * (N - 1)), b = Math.round(0.65 * (N - 1));
        for (let j = Math.round(0.25 * (N - 1)); j <= Math.round(0.75 * (N - 1)); j++) { fixed[id(a, j)] = fixed[id(b, j)] = 1; phi[id(a, j)] = 1; phi[id(b, j)] = -1; }
      }
      if (setup === "charges") for (const c of charges) rho[id(c.i, c.j)] += c.q / (h * h);
    }
    function sweep() {
      let change = 0;
      if (solver === "jacobi") {
        const old = phi.slice();
        for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
          const k = id(i, j); if (fixed[k]) continue;
          const nv = 0.25 * (old[k + 1] + old[k - 1] + old[k + N] + old[k - N]) + 0.25 * h * h * rho[k];
          change = Math.max(change, Math.abs(nv - old[k])); phi[k] = nv;
        }
      } else {
        const w = solver === "sor" ? omega : 1;
        for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
          const k = id(i, j); if (fixed[k]) continue;
          const gs = 0.25 * (phi[k + 1] + phi[k - 1] + phi[k + N] + phi[k - N]) + 0.25 * h * h * rho[k];
          const nv = phi[k] + w * (gs - phi[k]);
          change = Math.max(change, Math.abs(nv - phi[k])); phi[k] = nv;
        }
      }
      sweeps++; lastChange = change;
      if (runs.length) runs[runs.length - 1].y.push(change);
      return change;
    }
    function residual() {
      let r = 0;
      for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
        const k = id(i, j); if (fixed[k]) continue;
        r = Math.max(r, Math.abs((phi[k + 1] + phi[k - 1] + phi[k + N] + phi[k - N] - 4 * phi[k]) / (h * h) + rho[k]) * h * h);
      }
      return r;
    }
    // exact solution for the hot top edge: a Fourier sine series
    function exactEdge(x, y) {
      let s = 0;
      for (let n = 1; n < 400; n += 2) s += ((4 / (n * Math.PI)) * Math.sin(n * Math.PI * x) * Math.exp(n * Math.PI * (y - 1)) * (1 - Math.exp(-2 * n * Math.PI * y))) / (1 - Math.exp(-2 * n * Math.PI));
      return s;
    }
    let EX = null;
    function check() {
      if (setup === "edge") {
        if (!EX) { EX = new Float64Array(N * N); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) EX[id(i, j)] = exactEdge(i * h, j * h); }
        let e = 0;
        for (let j = 1; j <= Math.round(0.85 * (N - 1)); j++) for (let i = 1; i < N - 1; i++) e = Math.max(e, Math.abs(phi[id(i, j)] - EX[id(i, j)]));
        return `Check against the exact Fourier-series solution: largest difference ${fmt(e)} (away from the two top corners, where the boundary value jumps). At the center: ${fmt(phi[id(32, 32)])} vs exact ${fmt(EX[id(32, 32)])} (exactly 0.25 by symmetry: four rotated copies of this problem add up to a box held at 1).`;
      }
      if (setup === "cap") {
        const c = id(32, 32), E = -(phi[c + 1] - phi[c - 1]) / (2 * h);
        return `Field at the center between the plates: E = ${fmt(E, 3)}. Ideal infinite plates give V / d = 2 / 0.3 = ${fmt(2 / 0.3, 3)}; these plates are short, so some field fringes out around their ends and the center value is a little lower.`;
      }
      if (!charges.length) return "Click inside the box to place a charge.";
      // discrete Gauss law: outflow of E = −∇φ through a square around the last charge equals the charge inside
      const c0 = lastQ || charges[0], R = 5, i0 = Math.max(1, c0.i - R), i1 = Math.min(N - 2, c0.i + R), j0 = Math.max(1, c0.j - R), j1 = Math.min(N - 2, c0.j + R);
      let flux = 0;
      for (let j = j0; j <= j1; j++) { flux += phi[id(i1, j)] - phi[id(i1 + 1, j)]; flux += phi[id(i0, j)] - phi[id(i0 - 1, j)]; }
      for (let i = i0; i <= i1; i++) { flux += phi[id(i, j1)] - phi[id(i, j1 + 1)]; flux += phi[id(i, j0)] - phi[id(i, j0 - 1)]; }
      const inside = charges.filter((c) => c.i >= i0 && c.i <= i1 && c.j >= j0 && c.j <= j1).reduce((s, c) => s + c.q, 0);
      return `Gauss's law check on the dashed square: outflow of E through it = ${fmt(flux, 3)}, charge inside = ${fmt(inside, 3)} (they match once the solver has converged).`;
    }
    function draw() {
      const cell = SZ / (N - 1);
      let mx = 1e-9;
      for (let k = 0; k < N * N; k++) mx = Math.max(mx, Math.abs(phi[k]));
      const bg = light() ? [248, 250, 252] : [11, 18, 36];
      // node values, drawn as colored squares centered on the nodes
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const t = Math.max(-1, Math.min(1, phi[id(i, j)] / mx)), c = t > 0 ? [239, 68, 68] : [59, 130, 246], a = Math.abs(t) * 0.85;
        ctx.fillStyle = `rgb(${c.map((u, q) => Math.round(u * a + bg[q] * (1 - a))).join(",")})`;
        ctx.fillRect((i - 0.5) * cell, SZ - (j + 0.5) * cell, cell + 0.6, cell + 0.6);
      }
      // equipotential lines
      ctx.strokeStyle = light() ? "rgba(15,23,42,0.4)" : "rgba(255,255,255,0.4)"; ctx.lineWidth = 1; ctx.beginPath();
      const levels = [];
      for (let L = -9; L <= 9; L++) if (L) levels.push((L / 10) * mx);
      for (const c of levels) for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
        const a = phi[id(i, j)], b = phi[id(i + 1, j)], d = phi[id(i, j + 1)], e = phi[id(i + 1, j + 1)];
        const P = [], x0 = i * cell, y0 = SZ - j * cell;
        if ((a - c) * (b - c) < 0) P.push([x0 + (cell * (c - a)) / (b - a), y0]);
        if ((b - c) * (e - c) < 0) P.push([x0 + cell, y0 - (cell * (c - b)) / (e - b)]);
        if ((d - c) * (e - c) < 0) P.push([x0 + (cell * (c - d)) / (e - d), y0 - cell]);
        if ((a - c) * (d - c) < 0) P.push([x0, y0 - (cell * (c - a)) / (d - a)]);
        if (P.length >= 2) { ctx.moveTo(...P[0]); ctx.lineTo(...P[1]); }
        if (P.length === 4) { ctx.moveTo(...P[2]); ctx.lineTo(...P[3]); }
      }
      ctx.stroke();
      // field arrows E = −∇φ on every 4th node
      if (arrows) {
        let em = 1e-9; const A = [];
        for (let j = 2; j < N - 2; j += 4) for (let i = 2; i < N - 2; i += 4) {
          const k = id(i, j), ex = -(phi[k + 1] - phi[k - 1]) / (2 * h), ey = -(phi[k + N] - phi[k - N]) / (2 * h);
          A.push([i, j, ex, ey]); em = Math.max(em, Math.hypot(ex, ey));
        }
        ctx.strokeStyle = ctx.fillStyle = light() ? "rgba(15,23,42,0.7)" : "rgba(226,232,240,0.75)"; ctx.lineWidth = 1.2;
        for (const [i, j, ex, ey] of A) {
          const m = Math.hypot(ex, ey); if (m < 0.03 * em) continue;
          const L = 4 + 12 * Math.sqrt(m / em), ux = ex / m, uy = ey / m, x = i * cell, y = SZ - j * cell;
          const x1 = x + (ux * L) / 2, y1 = y - (uy * L) / 2, x0 = x - (ux * L) / 2, y0 = y + (uy * L) / 2, an = Math.atan2(y1 - y0, x1 - x0);
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 4 * Math.cos(an - 0.5), y1 - 4 * Math.sin(an - 0.5)); ctx.lineTo(x1 - 4 * Math.cos(an + 0.5), y1 - 4 * Math.sin(an + 0.5)); ctx.closePath(); ctx.fill();
        }
      }
      // plates, charges, and the Gauss square
      if (setup === "cap") {
        const a = Math.round(0.35 * (N - 1)), b = Math.round(0.65 * (N - 1)), j0 = Math.round(0.25 * (N - 1)), j1 = Math.round(0.75 * (N - 1));
        ctx.lineWidth = 5; ctx.strokeStyle = "#b91c1c"; ctx.beginPath(); ctx.moveTo(a * cell, SZ - j0 * cell); ctx.lineTo(a * cell, SZ - j1 * cell); ctx.stroke();
        ctx.strokeStyle = "#1d4ed8"; ctx.beginPath(); ctx.moveTo(b * cell, SZ - j0 * cell); ctx.lineTo(b * cell, SZ - j1 * cell); ctx.stroke();
      }
      for (const c of charges) {
        if (setup !== "charges") break;
        ctx.fillStyle = c.q > 0 ? "#dc2626" : "#2563eb"; ctx.beginPath(); ctx.arc(c.i * cell, SZ - c.j * cell, 8, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "bold 13px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(c.q > 0 ? "+" : "−", c.i * cell, SZ - c.j * cell + 0.5);
      }
      if (setup === "charges" && charges.length) {
        const c0 = lastQ || charges[0], R = 5;
        ctx.setLineDash([4, 3]); ctx.strokeStyle = "#facc15"; ctx.lineWidth = 1.5;
        ctx.strokeRect((Math.max(1, c0.i - R) - 0.5) * cell, SZ - (Math.min(N - 2, c0.j + R) + 0.5) * cell, (Math.min(N - 2, c0.i + R) - Math.max(1, c0.i - R) + 1) * cell, (Math.min(N - 2, c0.j + R) - Math.max(1, c0.j - R) + 1) * cell);
        ctx.setLineDash([]);
      }
      // the box: each edge drawn in the color of the voltage it is held at
      const edgeCol = (v) => (v > 0.01 ? "#dc2626" : v < -0.01 ? "#2563eb" : light() ? "#64748b" : "#94a3b8");
      ctx.lineWidth = 4;
      for (const [x0, y0, x1, y1, v] of [[0, 2, SZ, 2, phi[id(32, N - 1)]], [0, SZ - 2, SZ, SZ - 2, phi[id(32, 0)]], [2, 0, 2, SZ, phi[id(0, 32)]], [SZ - 2, 0, SZ - 2, SZ, phi[id(N - 1, 32)]]]) {
        ctx.strokeStyle = edgeCol(v); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      // what the edges are held at, written on the box
      const tag = (txt, x, y, align = "center") => {
        ctx.font = "600 12px Inter, sans-serif"; ctx.textAlign = align; ctx.textBaseline = "middle";
        const w = ctx.measureText(txt).width + 12, bx = align === "center" ? x - w / 2 : align === "left" ? x - 6 : x - w + 6;
        ctx.fillStyle = light() ? "rgba(255,255,255,0.88)" : "rgba(15,23,42,0.85)"; ctx.fillRect(bx, y - 10, w, 20);
        ctx.fillStyle = light() ? "#0f172a" : "#e2e8f0"; ctx.fillText(txt, x, y);
      };
      if (setup === "edge") { tag("top edge held at 1 V", SZ / 2, 14); tag("other three edges at 0 V", SZ / 2, SZ - 14); }
      else if (setup === "cap") { tag("box edges at 0 V (grounded)", SZ / 2, SZ - 14); tag("+1 V", 0.35 * SZ - 22, 0.2 * SZ); tag("−1 V", 0.65 * SZ + 22, 0.2 * SZ); }
      else tag("box edges at 0 V (grounded) · click to add a charge", SZ / 2, SZ - 14);
      // a status badge: which picture is this?
      const names = { jacobi: "Jacobi", gs: "Gauss–Seidel", sor: `SOR (ω = ${omega.toFixed(3)})` };
      const badge = { done: "✓ Finished answer", zero: "Not solved yet: 0 everywhere inside", run: `${names[solver].split(" ")[0]} at work: sweep ${sweeps}…`, conv: `✓ ${names[solver].split(" ")[0]} converged after ${sweeps} sweeps` }[state];
      ctx.font = "700 13px Inter, sans-serif"; const bw = ctx.measureText(badge).width + 18;
      ctx.fillStyle = state === "zero" ? "#f59e0b" : state === "run" ? "#0ea5e9" : "#16a34a";
      const by = SZ - 56;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(12, by, bw, 24, 12); else ctx.rect(12, by, bw, 24); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(badge, 21, by + 12.5);
      const res = residual();
      const lead = {
        done: "This is the finished answer. Press Start from zero to erase it, then Watch it solve. ",
        zero: "Not solved yet: every point inside is 0, and only the edges" + (setup === "charges" ? " and the charges" : "") + " carry information. Press Watch it solve." + (setup === "charges" ? " (Click inside the box to add more charges first, if you like.)" : "") + " ",
        run: `${names[solver]}: sweep ${sweeps}, the largest change in the last sweep was ${lastChange.toExponential(1)}. `,
        conv: `${names[solver]} converged after ${sweeps} sweeps (the largest change per sweep fell below 10⁻⁹). Pick another solver and Watch it solve again to compare. `,
      }[state];
      $("lpOut").textContent = lead + (state === "zero" ? "" : check());
      drawConv();
    }
    function drawConv() {
      const tt = PT(), col = { jacobi: "#f87171", gs: "#fbbf24", sor: "#38bdf8" }, nm = { jacobi: "Jacobi", gs: "Gauss–Seidel", sor: "SOR" };
      const traces = runs.map((r, k) => ({ x: r.y.map((_, i) => i + 1), y: r.y.map((v) => Math.max(v, 1e-12)), mode: "lines", name: `${nm[r.solver]}${runs.filter((q, m) => q.solver === r.solver && m < k).length ? " (again)" : ""}`, line: { color: col[r.solver], width: 2.5 } }));
      if (!traces.length) traces.push({ x: [1], y: [1], mode: "markers", marker: { opacity: 0 }, showlegend: false, hoverinfo: "skip" });
      Plotly.react("lpConv", traces, lay(tt, {
        xaxis: { title: "sweeps", gridcolor: tt.grid, rangemode: "tozero" },
        yaxis: { title: "largest change per sweep", type: "log", gridcolor: tt.grid, exponentformat: "power", range: [-9.5, 0.5] },
        annotations: runs.length ? [] : [{ text: "Start from zero, then Watch it solve, to race the solvers here", showarrow: false, x: 0.5, y: 0.5, xref: "paper", yref: "paper", font: { color: tt.fg, size: 13 } }],
      }), cfg);
    }
    $("lpSolve").addEventListener("click", () => { if (state === "done" || state === "conv") { sweeps = 0; lastChange = Infinity; build(false); state = "zero"; } }, true);
    const loop = looper($("lpSolve"), () => {
      if (state !== "run") { state = "run"; runs.push({ solver, y: [] }); }
      let c = 0;
      // start slowly so the first sweeps can be watched, then speed up (the same schedule for every solver)
      const spf = 1 + Math.floor(sweeps / 30);
      for (let s = 0; s < spf; s++) { c = sweep(); if (c < 1e-9) break; }
      if (c < 1e-9) state = "conv";
      draw();
      if (state === "conv") return false;
    });
    function solveNow() { let c = 1; for (let s = 0; s < 4000 && c > 1e-10; s++) c = sweep(); }
    function reset(solveFirst) {
      loop.stop(); sweeps = 0; lastChange = Infinity; build(false);
      if (solveFirst) { const sv = solver, rr = runs; runs = []; solver = "sor"; solveNow(); solver = sv; runs = rr; sweeps = 0; lastChange = Infinity; }
      state = solveFirst ? "done" : "zero";
      solvedOnce = false;
      draw();
    }
    cv.addEventListener("pointerdown", (e) => {
      if (setup !== "charges") return;
      const r = cv.getBoundingClientRect(), i = Math.round(((e.clientX - r.left) / r.width) * (N - 1)), j = Math.round((1 - (e.clientY - r.top) / r.height) * (N - 1));
      if (i < 2 || i > N - 3 || j < 2 || j > N - 3) return;
      const c = { i, j, q: qSign }; charges.push(c); lastQ = c;
      // a new charge changes the problem: back to the starting guess, and wait for Watch it solve
      reset(false);
    });
    pillGroup("lp", (v) => {
      setup = v;
      if (v === "charges" && !charges.length) { charges = [{ i: 22, j: 32, q: 1 }, { i: 42, j: 32, q: -1 }]; lastQ = charges[0]; }
      runs = []; reset(false);
    });
    // a new solver starts from the same blank starting guess; earlier runs stay on the chart for comparison
    pillGroup("ls", (v) => { solver = v; reset(false); });
    pillGroup("lq", (v) => { qSign = +v; });
    pillGroup("la", (v) => { arrows = v === "1"; draw(); });
    $("lpReset").addEventListener("click", () => reset(false));
    $("lpClear").addEventListener("click", () => { charges = []; lastQ = null; if (setup === "charges") reset(false); });
    window.onRetheme.push(draw);
    reset(false);
  })();

  /* =========================================================
     2. THE HEAT EQUATION, EXPLICIT SCHEME
  ========================================================= */
  (function () {
    if (!$("hPlot")) return;
    const N = 101, h = 1 / (N - 1), X = Array.from({ length: N }, (_, i) => i * h);
    const s0 = 0.05, x0 = 0.5;
    const INIT = {
      gauss: (x) => Math.exp(-((x - x0) ** 2) / (2 * s0 * s0)),
      sine: (x) => Math.sin(Math.PI * x),
      step: (x) => (x < 0.5 ? 1 : 0),
      two: (x) => Math.exp(-((x - 0.3) ** 2) / 0.002) + 0.7 * Math.exp(-((x - 0.72) ** 2) / 0.004),
    };
    let kind = "gauss", u, u0, t = 0;
    function exact(x, t) {
      if (kind === "sine") return Math.sin(Math.PI * x) * Math.exp(-Math.PI * Math.PI * t);
      if (kind !== "gauss") return NaN;
      const st = Math.sqrt(s0 * s0 + 2 * t), g = (z) => (s0 / st) * Math.exp(-(z * z) / (2 * st * st));
      let s = 0;
      for (let k = -3; k <= 3; k++) s += g(x - x0 - 2 * k) - g(x + x0 - 2 * k); // mirror images keep both ends at 0
      return s;
    }
    function reset() { t = 0; u0 = X.map(INIT[kind]); u0[0] = u0[N - 1] = 0; u = u0.slice(); draw(); }
    // the rod itself: a bar colored by temperature, with ice blocks at both ends
    const HEAT = [[0, [28, 38, 84]], [0.25, [88, 36, 128]], [0.5, [196, 48, 68]], [0.75, [245, 138, 38]], [1, [255, 236, 150]]];
    function heatColor(v) {
      v = Math.max(0, Math.min(1, v));
      let k = 0; while (k < HEAT.length - 2 && v > HEAT[k + 1][0]) k++;
      const [a, ca] = HEAT[k], [b, cb] = HEAT[k + 1], f = (v - a) / (b - a);
      return ca.map((c, i) => Math.round(c + (cb[i] - c) * f));
    }
    function drawRod() {
      const cv = $("hRod"), W = cv.clientWidth || 800, H = cv.clientHeight || 120, dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const ink = light() ? "#334155" : "#cbd5e1";
      // line the rod up with the chart's x axis when Plotly has laid it out
      const gd = $("hPlot"), xa = gd && gd._fullLayout && gd._fullLayout.xaxis;
      const x0 = xa && xa._offset !== undefined ? xa._offset : 52, len = xa && xa._length ? xa._length : W - 52 - 28;
      const small = W < 500, rodH = small ? 24 : 32, cy = small ? 48 : 60, top = cy - rodH / 2;
      // one smooth horizontal gradient with a color stop at every grid point
      const temp = ctx.createLinearGradient(x0, 0, x0 + len, 0), glowG = ctx.createLinearGradient(x0, 0, x0 + len, 0);
      for (let i = 0; i < N; i++) {
        const v = Math.max(0, Math.min(1, u[i])), [r, g, b] = heatColor(v);
        temp.addColorStop(i / (N - 1), `rgb(${r},${g},${b})`);
        glowG.addColorStop(i / (N - 1), `rgba(${r},${g},${b},${((light() ? 0.35 : 0.6) * v).toFixed(3)})`);
      }
      // a soft glow where the rod is hot, then the rod, then shading so it reads as a cylinder
      // the glow: drawn on its own layer, then faded out above and below the rod
      const pad = small ? 14 : 20, gl = document.createElement("canvas");
      gl.width = cv.width; gl.height = cv.height;
      const g2 = gl.getContext("2d"); g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      g2.fillStyle = glowG; g2.fillRect(x0, top - pad, len, rodH + 2 * pad);
      const fade = g2.createLinearGradient(0, top - pad, 0, top + rodH + pad);
      fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(0.5, "rgba(0,0,0,1)"); fade.addColorStop(1, "rgba(0,0,0,0)");
      g2.globalCompositeOperation = "destination-in"; g2.fillStyle = fade; g2.fillRect(x0, top - pad, len, rodH + 2 * pad);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(gl, 0, 0); ctx.restore();
      ctx.fillStyle = temp; ctx.fillRect(x0, top, len, rodH);
      const shade = ctx.createLinearGradient(0, top, 0, top + rodH);
      shade.addColorStop(0, "rgba(255,255,255,0.35)"); shade.addColorStop(0.3, "rgba(255,255,255,0)"); shade.addColorStop(1, "rgba(0,0,0,0.4)");
      ctx.fillStyle = shade; ctx.fillRect(x0, top, len, rodH);
      // ice blocks pressed against both ends
      const bw = small ? 14 : 18, bh = rodH + 18;
      for (const x of [x0 - bw / 2, x0 + len + bw / 2]) {
        ctx.fillStyle = light() ? "rgba(186,230,253,0.95)" : "rgba(125,211,252,0.85)";
        ctx.strokeStyle = light() ? "#0284c7" : "#e0f2fe"; ctx.lineWidth = 1.2;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - bw / 2, cy - bh / 2, bw, bh, 4); else ctx.rect(x - bw / 2, cy - bh / 2, bw, bh); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = ink; ctx.font = `${small ? 11 : 12}px Inter, sans-serif`; ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left"; ctx.fillText("ice, held at 0", Math.max(2, x0 - bw), cy + bh / 2 + 15);
      ctx.textAlign = "right"; ctx.fillText("ice, held at 0", Math.min(W - 2, x0 + len + bw), cy + bh / 2 + 15);
      // the color key, centered above the rod
      const kw = small ? 110 : 180, kx = x0 + len / 2 - kw / 2, ky = small ? 10 : 12;
      const key = ctx.createLinearGradient(kx, 0, kx + kw, 0);
      HEAT.forEach(([p, c]) => key.addColorStop(p, `rgb(${c.join(",")})`));
      ctx.fillStyle = key; ctx.fillRect(kx, ky, kw, 7);
      ctx.fillStyle = ink; ctx.textBaseline = "middle";
      ctx.textAlign = "right"; ctx.fillText("cold 0", kx - 6, ky + 4);
      ctx.textAlign = "left"; ctx.fillText("hot 1", kx + kw + 6, ky + 4);
    }
    function step(r) {
      const n = u.slice();
      for (let i = 1; i < N - 1; i++) n[i] = u[i] + r * (u[i + 1] - 2 * u[i] + u[i - 1]);
      u = n; t += r * h * h;
    }
    function draw() {
      const tt = PT(), r = +$("hr").value, ex = X.map((x) => exact(x, t));
      $("hrVal").textContent = r.toFixed(2) + (r > 0.5 ? " (unstable)" : "");
      const traces = [
        { x: X, y: u0, mode: "lines", name: "start", line: { color: tt.zero, width: 1.5, dash: "dot" } },
        { x: X, y: u.map((v) => Math.max(-0.5, Math.min(1.5, v))), mode: "lines", name: "solver", line: { color: C.blue, width: 3 } },
      ];
      if (!isNaN(ex[1])) traces.push({ x: X, y: ex, mode: "lines", name: "exact", line: { color: tt.amber, width: 2, dash: "dash" } });
      const pr = Plotly.react("hPlot", traces, lay(tt, { margin: { l: 52, r: 28, t: 10, b: 46 }, xaxis: { title: "position x", gridcolor: tt.grid, range: [0, 1] }, yaxis: { title: "temperature u", gridcolor: tt.grid, range: [-0.3, 1.15] } }), cfg);
      drawRod(); if (pr && pr.then) pr.then(drawRod);
      let err = 0, mxu = 0, heat = 0, m2 = 0, heatE = 0, m2E = 0;
      for (let i = 0; i < N; i++) {
        if (!isNaN(ex[i])) { err = Math.max(err, Math.abs(u[i] - ex[i])); heatE += ex[i] * h; m2E += ex[i] * (X[i] - x0) ** 2 * h; }
        mxu = Math.max(mxu, Math.abs(u[i])); heat += u[i] * h; m2 += u[i] * (X[i] - x0) ** 2 * h;
      }
      let msg = `t = ${t.toFixed(4)}, Δt = r h² = ${(r * h * h).toExponential(1)}.`;
      if (!isFinite(mxu) || mxu > 50) msg += " The solution has blown up: r > 0.5 lets the fastest zigzag grow by a factor |1 − 4r| every step.";
      else {
        if (kind === "gauss") msg += ` Width of the bump: solver ${Math.sqrt(m2 / heat).toFixed(4)}, exact ${Math.sqrt(m2E / heatE).toFixed(4)}` + (t < 0.004 ? `, and the infinite-rod formula √(σ₀² + 2αt) gives ${Math.sqrt(s0 * s0 + 2 * t).toFixed(4)} while the bump is far from the ends.` : ` (the infinite-rod formula √(σ₀² + 2αt) = ${Math.sqrt(s0 * s0 + 2 * t).toFixed(4)} no longer applies once the cold ends drain heat).`) + ` Largest difference from the exact solution: ${fmt(err)}.`;
        if (kind === "sine") msg += ` The mode decays as e^(−π²t): largest difference from exact ${fmt(err)}.`;
        if (kind === "step" || kind === "two") msg += ` Total heat ${heat.toFixed(4)} (it leaks out only through the cold ends).`;
        if (r > 0.5) msg += " r > 0.5: a zigzag is growing from rounding errors; keep playing.";
      }
      $("hOut").textContent = msg;
    }
    const loop = looper($("hPlay"), () => {
      const r = +$("hr").value;
      for (let s = 0; s < 6; s++) step(r);
      draw();
      if (!u.every(Number.isFinite) || Math.max(...u.map(Math.abs)) > 1e6 || t > 0.6) return false;
    });
    $("hReset").addEventListener("click", () => { loop.stop(); reset(); });
    window.addEventListener("resize", () => drawRod());
    $("hr").addEventListener("input", draw);
    pillGroup("hi", (v) => { kind = v; loop.stop(); reset(); });
    window.onRetheme.push(draw);
    reset();
  })();

  /* =========================================================
     3. THE WAVE EQUATION, LEAPFROG SCHEME
  ========================================================= */
  (function () {
    if (!$("wPlot")) return;
    const N = 201, h = 1 / (N - 1), X = Array.from({ length: N }, (_, i) => i * h), c = 1;
    let kind = "pluck", bc = "fixed", u, uPrev, t = 0, Cn = 0.8;
    const f = (x) => (kind === "tri" ? (x < 0.25 ? x / 0.25 : (1 - x) / 0.75) : Math.exp(-((x - 0.3) ** 2) / (2 * 0.03 * 0.03)));
    // continue the initial shape past the ends: upside-down mirror for fixed ends, upright for free ends
    function ext(z) {
      z = ((z % 2) + 2) % 2;
      if (z <= 1) return f(z);
      return bc === "fixed" ? -f(2 - z) : f(2 - z);
    }
    // a pulse moving right: unfold the string into a loop of length 2; a point x is reached directly (z = x)
    // or after a reflection (z = 2 − x), upside down at a fixed end and upright at a free end
    const loopShape = (z) => { const d = ((((z - 0.3) % 2) + 3) % 2) - 1; return Math.exp(-(d * d) / (2 * 0.03 * 0.03)); };
    const exact = (x, t) => (kind === "travel" ? loopShape(x - c * t) + (bc === "fixed" ? -1 : 1) * loopShape(2 - x - c * t) : 0.5 * (ext(x - c * t) + ext(x + c * t)));
    function reset() { Cn = +$("wc").value; const dt = (Cn * h) / c; t = dt; uPrev = X.map((x) => exact(x, 0)); u = X.map((x) => exact(x, dt)); if (bc === "fixed") { u[0] = u[N - 1] = uPrev[0] = uPrev[N - 1] = 0; } draw(); }
    // the string itself: tied to pegs (fixed ends) or to rings sliding on poles (free ends)
    function drawScene() {
      const { ctx, W, H, x0, len, small, ink } = sceneCanvas("wScene", "wPlot");
      const cy = H * 0.5, amp = small ? 30 : 40, X2 = (x) => x0 + x * len, Y2 = (v) => cy - Math.max(-1.35, Math.min(1.35, v)) * amp;
      const wood = light() ? "#92400e" : "#d97706", metal = light() ? "#475569" : "#cbd5e1";
      // faint rest line
      ctx.setLineDash([3, 4]); ctx.strokeStyle = light() ? "rgba(15,23,42,0.2)" : "rgba(255,255,255,0.2)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X2(0), cy); ctx.lineTo(X2(1), cy); ctx.stroke(); ctx.setLineDash([]);
      // ends
      for (const [x, v] of [[0, u[0]], [1, u[N - 1]]]) {
        const px = X2(x);
        if (bc === "fixed") {
          ctx.fillStyle = wood; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(px - 6, cy - 4, 12, 34, 3); else ctx.rect(px - 6, cy - 4, 12, 34); ctx.fill();
          ctx.fillStyle = metal; ctx.beginPath(); ctx.arc(px, cy, 5, 0, 2 * Math.PI); ctx.fill();
        } else {
          ctx.strokeStyle = metal; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, 8); ctx.lineTo(px, H - 8); ctx.stroke();
          ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(px, Y2(v), 7, 4, 0, 0, 2 * Math.PI); ctx.stroke();
        }
      }
      // the string, drawn twice for a thin highlight
      const path = () => { ctx.beginPath(); for (let i = 0; i < N; i++) { const px = X2(X[i]), py = Y2(u[i]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } };
      ctx.strokeStyle = light() ? "#0369a1" : "#7dd3fc"; ctx.lineWidth = 3.5; path(); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1; path(); ctx.stroke();
      ctx.fillStyle = ink; ctx.font = `${small ? 11 : 12}px Inter, sans-serif`; ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left"; ctx.fillText(bc === "fixed" ? "tied to a peg" : "ring slides freely", X2(0) + 12, H - 6);
      ctx.textAlign = "right"; ctx.fillText(bc === "fixed" ? "tied to a peg" : "ring slides freely", X2(1) - 12, H - 6);
    }
    function step() {
      const C2 = Cn * Cn, n = new Array(N);
      for (let i = 1; i < N - 1; i++) n[i] = 2 * u[i] - uPrev[i] + C2 * (u[i + 1] - 2 * u[i] + u[i - 1]);
      if (bc === "fixed") { n[0] = 0; n[N - 1] = 0; }
      else { n[0] = 2 * u[0] - uPrev[0] + C2 * (2 * u[1] - 2 * u[0]); n[N - 1] = 2 * u[N - 1] - uPrev[N - 1] + C2 * (2 * u[N - 2] - 2 * u[N - 1]); }
      uPrev = u; u = n; t += (Cn * h) / c;
    }
    function draw() {
      const tt = PT(), ex = X.map((x) => exact(x, t));
      $("wcVal").textContent = (+$("wc").value).toFixed(2) + (+$("wc").value > 1 ? " (violates CFL)" : "");
      const prW = Plotly.react("wPlot", [
        { x: X, y: u.map((v) => Math.max(-1.6, Math.min(1.6, v))), mode: "lines", name: "solver", line: { color: C.blue, width: 3 } },
        { x: X, y: ex, mode: "lines", name: "exact (d'Alembert)", line: { color: tt.amber, width: 2, dash: "dash" } },
      ], lay(tt, { margin: { l: 52, r: 28, t: 10, b: 46 }, xaxis: { title: "position x", gridcolor: tt.grid, range: [0, 1] }, yaxis: { title: "displacement u", gridcolor: tt.grid, range: [-1.25, 1.25] } }), cfg);
      drawScene(); if (prW && prW.then) prW.then(drawScene);
      let err = 0, mx = 0;
      for (let i = 0; i < N; i++) { err = Math.max(err, Math.abs(u[i] - ex[i])); mx = Math.max(mx, Math.abs(u[i])); }
      let msg = `t = ${t.toFixed(3)} (a signal crosses the string in time 1), C = ${Cn.toFixed(2)}.`;
      if (!isFinite(mx) || mx > 20) msg += " Blown up: with C > 1 the scheme steps farther than the information it can see.";
      else msg += ` Largest difference from d'Alembert's solution: ${fmt(err, 3)}.` + (Math.abs(Cn - 1) < 0.005 ? " At C = 1 the scheme is exact on the grid, apart from rounding." : "") + (Cn > 1 ? " C > 1: an error is growing; keep playing." : "");
      if (kind === "travel" && mx < 20) { let im = 0; for (let i = 0; i < N; i++) if (Math.abs(u[i]) > Math.abs(u[im])) im = i; msg += ` Peak at x = ${X[im].toFixed(3)}${u[im] < 0 ? " (inverted after a fixed-end reflection)" : ""}.`; }
      $("wOut").textContent = msg;
    }
    const loop = looper($("wPlay"), () => {
      for (let s = 0; s < 2; s++) step();
      draw();
      if (!u.every(Number.isFinite) || Math.max(...u.map(Math.abs)) > 1e6 || t > 6) return false;
    });
    $("wReset").addEventListener("click", () => { loop.stop(); reset(); });
    window.addEventListener("resize", () => drawScene());
    $("wc").addEventListener("input", () => { loop.stop(); reset(); });
    pillGroup("wi", (v) => { kind = v; loop.stop(); reset(); });
    pillGroup("wb", (v) => { bc = v; loop.stop(); reset(); });
    window.onRetheme.push(draw);
    reset();
  })();

  /* =========================================================
     4. BURGERS' EQUATION, GODUNOV'S METHOD
  ========================================================= */
  (function () {
    if (!$("bPlot")) return;
    const L = 2 * Math.PI, N = 400, h = L / N, X = Array.from({ length: N }, (_, i) => (i + 0.5) * h), TMAX = 3;
    let kind = "sine", nu = 0, u, t = 0;
    const a = Math.PI / 2, b = (3 * Math.PI) / 2;
    const init = (x) => (kind === "sine" ? Math.sin(x) : x >= a && x <= b ? 1 : 0);
    const fl = (v) => 0.5 * v * v;
    // Godunov flux: the flux of the exact solution of the jump between two cells
    function godunov(uL, uR) {
      if (uL <= uR) return uL > 0 ? fl(uL) : uR < 0 ? fl(uR) : 0;
      return (uL + uR) / 2 > 0 ? fl(uL) : fl(uR);
    }
    // exact inviscid solutions
    function exact(x, t) {
      if (kind === "step") {
        const xs = b + t / 2; // the shock moves at (1 + 0) / 2
        if (x >= a && x <= a + t) return (x - a) / t;
        if (x > a + t && x < xs) return 1;
        return 0;
      }
      if (t === 0) return Math.sin(x);
      // follow characteristics back: x = ξ + t sin ξ on the branch that has not yet hit the shock at π
      if (x > Math.PI) return -exact(L - x, t);
      if (x === Math.PI) return 0;
      let hi = t > 1 ? Math.acos(-1 / t) : Math.PI, lo = 0;
      for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (m + t * Math.sin(m) < x) lo = m; else hi = m; }
      return Math.sin((lo + hi) / 2);
    }
    // floats carried by the stream: each moves at the local speed u
    let floats = [];
    const speedAt = (x) => { const q = (((x / h - 0.5) % N) + N) % N, i = Math.floor(q), f = q - i; return u[i] * (1 - f) + u[(i + 1) % N] * f; };
    function drawScene() {
      const { ctx, W, H, x0, len, small, ink } = sceneCanvas("bScene", "bPlot");
      const top = small ? 22 : 26, bot = H - (small ? 22 : 26), X2 = (x) => x0 + (x / L) * len;
      const water = ctx.createLinearGradient(0, top, 0, bot);
      water.addColorStop(0, light() ? "#bae6fd" : "#0c4a6e"); water.addColorStop(1, light() ? "#7dd3fc" : "#075985");
      ctx.fillStyle = water; ctx.fillRect(x0, top, len, bot - top);
      ctx.fillStyle = light() ? "#a16207" : "#78350f"; ctx.fillRect(x0, top - 5, len, 5); ctx.fillRect(x0, bot, len, 5); // banks
      for (const f of floats) {
        const px = X2(f.x), v = speedAt(f.x), py = top + (bot - top) * f.lane;
        // a short wake behind each float shows its speed and direction
        ctx.strokeStyle = light() ? "rgba(255,255,255,0.9)" : "rgba(224,242,254,0.6)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - v * 14, py); ctx.stroke();
        ctx.fillStyle = v > 0.05 ? "#f97316" : v < -0.05 ? "#a78bfa" : "#facc15";
        ctx.beginPath(); ctx.arc(px, py, small ? 2.6 : 3.2, 0, 2 * Math.PI); ctx.fill();
      }
      ctx.fillStyle = ink; ctx.font = `${small ? 11 : 12}px Inter, sans-serif`; ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left"; ctx.fillText(small ? "orange → right · purple ← left" : "orange: moving right · purple: moving left · yellow: nearly still", x0, top - 9);
      ctx.textAlign = "right"; ctx.fillText(small ? "2π joins 0" : "the loop wraps around: 2π joins 0", x0 + len, H - 3);
    }
    function reset() {
      t = 0; u = X.map(init);
      const r = (k) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1; // fixed pseudo-random lanes
      floats = Array.from({ length: 90 }, (_, k) => ({ x: ((k + 0.5) / 90) * L, lane: 0.15 + 0.7 * r(k + 1) }));
      draw();
    }
    function moveFloats(dt) { for (const f of floats) { const k1 = speedAt(f.x), k2 = speedAt(f.x + 0.5 * dt * k1); f.x = (((f.x + dt * k2) % L) + L) % L; } }
    function advance(T) {
      let done = 0;
      while (done < T - 1e-12) {
        let um = 1e-9; for (const v of u) um = Math.max(um, Math.abs(v));
        let dt = Math.min((0.45 * h) / um, T - done);
        if (nu > 0) dt = Math.min(dt, (0.24 * h * h) / nu);
        const F = new Array(N);
        for (let i = 0; i < N; i++) F[i] = godunov(u[i], u[(i + 1) % N]); // flux through the right face of cell i
        const n = new Array(N);
        for (let i = 0; i < N; i++) {
          const im = (i - 1 + N) % N, ip = (i + 1) % N;
          n[i] = u[i] - (dt / h) * (F[i] - F[im]) + (nu * dt / (h * h)) * (u[ip] - 2 * u[i] + u[im]);
        }
        moveFloats(dt); u = n; done += dt;
      }
      t += T;
    }
    function draw() {
      const tt = PT(), ex = X.map((x) => exact(x, t));
      const prB = Plotly.react("bPlot", [
        { x: X, y: u, mode: "lines", name: "solver", line: { color: C.blue, width: 3 } },
        { x: X, y: ex, mode: "lines", name: nu > 0 ? "exact for ν = 0" : "exact", line: { color: tt.amber, width: 2, dash: "dash" } },
      ], lay(tt, { xaxis: { title: "position x", gridcolor: tt.grid, range: [0, L], tickvals: [0, Math.PI / 2, Math.PI, 1.5 * Math.PI, L], ticktext: ["0", "π/2", "π", "3π/2", "2π"] }, yaxis: { title: "velocity u", gridcolor: tt.grid, range: [-1.25, 1.25] }, margin: { l: 52, r: 28, t: 10, b: 46 } }), cfg);
      drawScene(); if (prB && prB.then) prB.then(drawScene);
      let l1 = 0, slope = 0;
      // steepest downward slope, measured over 8 cells so a single cell pair at the sonic point does not dominate
      for (let i = 0; i < N; i++) { l1 += Math.abs(u[i] - ex[i]) * h; slope = Math.max(slope, (u[(i - 4 + N) % N] - u[(i + 4) % N]) / (8 * h)); }
      let msg = `t = ${t.toFixed(2)}, ν = ${nu}.`;
      if (kind === "sine") msg += ` Steepest downward slope ${slope.toFixed(2)}` + (t < 1 ? ` (exact: 1/(1 − t) = ${(1 / (1 - t)).toFixed(2)} until the break at t = 1).` : ". The wave has broken: a shock sits at x = π, where the values on either side are equal and opposite, so by Rankine–Hugoniot it does not move.");
      else {
        let xs = NaN;
        for (let i = 0; i < N; i++) if (u[i] >= 0.5 && u[(i + 1) % N] < 0.5 && X[i] > Math.PI) xs = X[i] + (h * (u[i] - 0.5)) / (u[i] - u[(i + 1) % N]);
        msg += ` Shock measured at x = ${isNaN(xs) ? "–" : xs.toFixed(3)}; Rankine–Hugoniot predicts 3π/2 + t/2 = ${(b + t / 2).toFixed(3)} (speed (1 + 0)/2). Behind it, the step up has spread into a straight fan of slope 1/t.`;
      }
      msg += ` Average difference from the exact inviscid solution: ${fmt(l1 / L, 4)}` + (nu > 0 ? " (part of it is the viscosity, which the exact curve leaves out)." : ".");
      $("bOut").textContent = msg;
    }
    const loop = looper($("bPlay"), () => { advance(0.01); draw(); if (t >= TMAX - 1e-9) return false; });
    $("bReset").addEventListener("click", () => { loop.stop(); reset(); });
    window.addEventListener("resize", () => drawScene());
    pillGroup("bi", (v) => { kind = v; loop.stop(); reset(); });
    pillGroup("bv", (v) => { nu = +v; loop.stop(); reset(); });
    window.onRetheme.push(draw);
    reset();
  })();
})();
