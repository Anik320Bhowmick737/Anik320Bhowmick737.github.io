/* =========================================================
   GRAD, DIV & CURL: interactive figures (canvas)
   Needs js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const light = () => document.documentElement.getAttribute("data-theme") === "light";
  const D = 2; // the plotted square is [-D, D] × [-D, D]
  const RES = 2; // canvas pixels per CSS pixel, for sharp lines
  const SZ = 480; // drawing size in CSS pixels
  const X = (x) => ((x + D) / (2 * D)) * SZ, Y = (y) => ((D - y) / (2 * D)) * SZ;
  const WX = (px) => (px / SZ) * 2 * D - D, WY = (py) => D - (py / SZ) * 2 * D;
  function setup(cv) {
    cv.width = SZ * RES; cv.height = SZ * RES;
    const ctx = cv.getContext("2d");
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    return ctx;
  }
  const eventPoint = (cv, e) => { const r = cv.getBoundingClientRect(); return [WX(((e.clientX - r.left) / r.width) * SZ), WY(((e.clientY - r.top) / r.height) * SZ)]; };
  function arrow(ctx, x0, y0, x1, y1, col, w = 1.5, head = 5) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - head * Math.cos(a - 0.45), y1 - head * Math.sin(a - 0.45));
    ctx.lineTo(x1 - head * Math.cos(a + 0.45), y1 - head * Math.sin(a + 0.45));
    ctx.closePath(); ctx.fill();
  }
  // a diverging color: blue for negative, red for positive, transparent near zero
  function divColor(t, alpha) {
    t = Math.max(-1, Math.min(1, t));
    const c = t > 0 ? [239, 68, 68] : [59, 130, 246];
    return `rgba(${c[0]},${c[1]},${c[2]},${(alpha * Math.abs(t)).toFixed(3)})`;
  }
  // a sequential color for scalar fields (dark blue → teal → yellow)
  const STOPS = [[30, 41, 99], [35, 104, 150], [45, 160, 150], [140, 200, 110], [250, 225, 90]];
  function seqColor(t) {
    t = Math.max(0, Math.min(1, t)) * (STOPS.length - 1);
    const i = Math.min(STOPS.length - 2, Math.floor(t)), f = t - i, a = STOPS[i], b = STOPS[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  const fg = () => (light() ? "#0f172a" : "#e2e8f0");
  const bgc = () => (light() ? "#f8fafc" : "#0b1224");
  const fmt = (v, d = 3) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : v.toFixed(d));
  const onVisible = (el, start, stop) => {
    if (!("IntersectionObserver" in window)) return start();
    new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? start() : stop())), { threshold: 0.05 }).observe(el);
  };

  /* =========================================================
     1. SCALAR FIELDS AND THE GRADIENT
  ========================================================= */
  const SF = {
    hills: (x, y) => Math.exp(-((x - 0.7) ** 2 + (y + 0.3) ** 2) / 0.5) + 0.7 * Math.exp(-((x + 0.8) ** 2 + (y - 0.6) ** 2) / 0.35),
    saddle: (x, y) => (x * x - y * y) / 4,
    bowl: (x, y) => (x * x + y * y) / 4,
    ripple: (x, y) => 0.6 * Math.sin(1.6 * x) * Math.cos(1.6 * y),
  };
  (function () {
    const cv = $("sfCanvas");
    if (!cv) return;
    const ctx = setup(cv);
    let name = "hills", show = "grad", P = [0.2, 0.5];
    const N = 120;
    function grad(f, x, y, h = 1e-4) { return [(f(x + h, y) - f(x - h, y)) / (2 * h), (f(x, y + h) - f(x, y - h)) / (2 * h)]; }
    function lap(f, x, y, h = 1e-3) { return (f(x + h, y) + f(x - h, y) + f(x, y + h) + f(x, y - h) - 4 * f(x, y)) / (h * h); }
    function draw() {
      const f = SF[name], cell = SZ / N;
      // sample the field on an N × N grid of cell centers
      const V = new Float64Array(N * N), Lp = new Float64Array(N * N);
      let lo = Infinity, hi = -Infinity, lmax = 1e-9;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = WX((j + 0.5) * cell), y = WY((i + 0.5) * cell), v = f(x, y);
        V[i * N + j] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
        if (show === "lap") { const l = lap(f, x, y); Lp[i * N + j] = l; lmax = Math.max(lmax, Math.abs(l)); }
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const t = (V[i * N + j] - lo) / (hi - lo || 1);
        const c = seqColor(t), k = show === "lap" ? 0.35 : 1;
        ctx.fillStyle = `rgb(${c.map((u) => Math.round(u * k + (light() ? 255 : 11) * (1 - k))).join(",")})`;
        ctx.fillRect(j * cell, i * cell, cell + 0.6, cell + 0.6);
        if (show === "lap") { ctx.fillStyle = divColor(Lp[i * N + j] / lmax, 0.85); ctx.fillRect(j * cell, i * cell, cell + 0.6, cell + 0.6); }
      }
      // contour lines by marching squares on the grid
      ctx.strokeStyle = light() ? "rgba(15,23,42,0.45)" : "rgba(255,255,255,0.45)"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let L = 1; L < 12; L++) {
        const c = lo + ((hi - lo) * L) / 12;
        for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
          const a = V[i * N + j], b = V[i * N + j + 1], d = V[(i + 1) * N + j], e = V[(i + 1) * N + j + 1];
          const pts = [];
          const cx = (j + 0.5) * cell, cy = (i + 0.5) * cell;
          if ((a - c) * (b - c) < 0) pts.push([cx + (cell * (c - a)) / (b - a), cy]);
          if ((b - c) * (e - c) < 0) pts.push([cx + cell, cy + (cell * (c - b)) / (e - b)]);
          if ((d - c) * (e - c) < 0) pts.push([cx + (cell * (c - d)) / (e - d), cy + cell]);
          if ((a - c) * (d - c) < 0) pts.push([cx, cy + (cell * (c - a)) / (d - a)]);
          if (pts.length >= 2) { ctx.moveTo(...pts[0]); ctx.lineTo(...pts[1]); }
          if (pts.length === 4) { ctx.moveTo(...pts[2]); ctx.lineTo(...pts[3]); }
        }
      }
      ctx.stroke();
      // gradient arrows on a coarse grid
      if (show === "grad") {
        let gm = 1e-9; const G = [];
        for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) {
          const x = -D + (4 * (j + 0.5)) / 13, y = -D + (4 * (i + 0.5)) / 13, g = grad(f, x, y);
          G.push([x, y, g]); gm = Math.max(gm, Math.hypot(...g));
        }
        for (const [x, y, g] of G) {
          const m = Math.hypot(...g); if (m < 1e-6) continue;
          const L = 6 + 14 * (m / gm), ux = g[0] / m, uy = g[1] / m;
          arrow(ctx, X(x) - (ux * L) / 2, Y(y) + (uy * L) / 2, X(x) + (ux * L) / 2, Y(y) - (uy * L) / 2, light() ? "rgba(15,23,42,0.75)" : "rgba(255,255,255,0.8)", 1.3, 4);
        }
      }
      // the chosen point: gradient (yellow) and direction u (blue)
      const [px, py] = P, g = grad(f, px, py), m = Math.hypot(...g);
      const ang = (+$("sfAng").value * Math.PI) / 180, u = [Math.cos(ang), Math.sin(ang)];
      $("sfAngVal").textContent = `${$("sfAng").value}°`;
      const scale = 60 / Math.max(m, 0.15);
      if (m > 1e-9) arrow(ctx, X(px), Y(py), X(px) + g[0] * scale * 0.9, Y(py) - g[1] * scale * 0.9, "#facc15", 3, 9);
      arrow(ctx, X(px), Y(py), X(px) + u[0] * 50, Y(py) - u[1] * 50, "#38bdf8", 3, 9);
      ctx.fillStyle = fg(); ctx.beginPath(); ctx.arc(X(px), Y(py), 4, 0, 2 * Math.PI); ctx.fill();
      const Du = g[0] * u[0] + g[1] * u[1], eps = 1e-5, meas = (f(px + eps * u[0], py + eps * u[1]) - f(px - eps * u[0], py - eps * u[1])) / (2 * eps);
      const th = m > 1e-9 ? (Math.acos(Math.max(-1, Math.min(1, Du / m))) * 180) / Math.PI : NaN;
      $("sfOut").textContent = `At (${fmt(px, 2)}, ${fmt(py, 2)}): ∇f = (${fmt(g[0])}, ${fmt(g[1])}), steepest slope ‖∇f‖ = ${fmt(m)}. In direction u: ∇f · u = ${fmt(Du)}, measured directly ${fmt(meas)}` + (isNaN(th) ? "." : ` (angle to ∇f: ${th.toFixed(0)}°; the rate is largest at 0° and zero at 90°, along the contour).`) + ` Laplacian here: ${fmt(lap(f, px, py))}.`;
      $("sfLegend").innerHTML = show === "lap"
        ? `<span>∇²f &lt; 0 (hill)</span><span class="bar" style="background: linear-gradient(90deg, rgb(59,130,246), transparent, rgb(239,68,68))"></span><span>∇²f &gt; 0 (valley)</span>`
        : `<span>low f</span><span class="bar" style="background: linear-gradient(90deg, ${STOPS.map((c) => `rgb(${c.join(",")})`).join(",")})"></span><span>high f</span>`;
    }
    let drag = false;
    const pick = (e) => { P = eventPoint(cv, e).map((v) => Math.max(-D, Math.min(D, v))); draw(); };
    cv.addEventListener("pointerdown", (e) => { drag = true; cv.setPointerCapture(e.pointerId); pick(e); });
    cv.addEventListener("pointermove", (e) => drag && pick(e));
    cv.addEventListener("pointerup", () => (drag = false));
    $("sfAng").addEventListener("input", draw);
    pillGroup("sf", (v) => { name = v; draw(); });
    pillGroup("so", (v) => { show = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     VECTOR FIELDS: a smooth part plus point sources / vortices
     A point with source strength q sends out total flux q;
     one with circulation g turns the flow with total circulation g.
  ========================================================= */
  const TAU = 2 * Math.PI;
  const FIELDS = {
    uniform: { smooth: () => [0.8, 0.25], points: [] },
    expand: { smooth: (x, y) => [0.5 * x, 0.5 * y], points: [] },
    source: { smooth: () => [0, 0], points: [{ x: 0, y: 0, q: 2.5, g: 0 }] },
    rigid: { smooth: (x, y) => [-0.5 * y, 0.5 * x], points: [] },
    vortex: { smooth: () => [0, 0], points: [{ x: 0, y: 0, q: 0, g: 3 }] },
    shear: { smooth: (x, y) => [0.5 * y, 0], points: [] },
    spiral: { smooth: () => [0, 0], points: [{ x: 0, y: 0, q: 1.5, g: 3 }] },
    cylinder: { smooth: (x, y) => { const R2 = 0.36, r2 = x * x + y * y, r4 = r2 * r2; return [1 - (R2 * (x * x - y * y)) / r4, (-2 * R2 * x * y) / r4]; }, points: [], body: 0.6 },
    blob: { smooth: (x, y) => { const e = Math.exp(-(x * x + y * y) / 1.2); return [e * (-y + 0.4 * x), e * (x + 0.4 * y)]; }, points: [] },
  };
  // velocity; near a point singularity the display uses a small core so arrows stay finite
  function vel(F, x, y, core = 0) {
    const s = F.smooth(x, y); let vx = s[0], vy = s[1];
    for (const p of F.points) {
      const dx = x - p.x, dy = y - p.y, r2 = Math.max(dx * dx + dy * dy, core * core);
      vx += (p.q * dx - p.g * dy) / (TAU * r2); vy += (p.q * dy + p.g * dx) / (TAU * r2);
    }
    return [vx, vy];
  }
  function divCurl(F, x, y, smoothOnly = false, h = 1e-4) {
    const f = smoothOnly ? F.smooth : (a, b) => vel(F, a, b);
    const px = f(x + h, y), mx = f(x - h, y), py = f(x, y + h), my = f(x, y - h);
    return [(px[0] - mx[0]) / (2 * h) + (py[1] - my[1]) / (2 * h), (px[1] - mx[1]) / (2 * h) - (py[0] - my[0]) / (2 * h)];
  }
  function drawArrows(ctx, F, n = 17) {
    let vm = 1e-9; const A = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = -D + (2 * D * (j + 0.5)) / n, y = -D + (2 * D * (i + 0.5)) / n;
      if (F.body && x * x + y * y < F.body ** 2) continue;
      const v = vel(F, x, y, 0.25); A.push([x, y, v]); vm = Math.max(vm, Math.min(Math.hypot(...v), 2.5));
    }
    const cell = SZ / n, col = light() ? "rgba(15,23,42,0.7)" : "rgba(226,232,240,0.8)";
    for (const [x, y, v] of A) {
      const m = Math.hypot(...v); if (m < 1e-6) continue;
      const L = cell * 0.85 * Math.min(1, Math.min(m, 2.5) / vm) + 3, ux = v[0] / m, uy = v[1] / m;
      arrow(ctx, X(x) - (ux * L) / 2, Y(y) + (uy * L) / 2, X(x) + (ux * L) / 2, Y(y) - (uy * L) / 2, col, 1.3, 4);
    }
    if (F.body) { ctx.fillStyle = light() ? "#cbd5e1" : "#334155"; ctx.beginPath(); ctx.arc(X(0), Y(0), (F.body / (2 * D)) * SZ, 0, TAU); ctx.fill(); }
  }

  /* =========================================================
     2. DIVERGENCE AND CURL, WITH A PADDLEWHEEL PROBE
  ========================================================= */
  (function () {
    const cv = $("vfCanvas");
    if (!cv) return;
    const ctx = setup(cv);
    let name = "vortex", color = "curl", home = [0.9, 0], P = [0.9, 0], spin = 0, running = false, last = 0, tRead = 0;
    let bgImg = null;
    function background() {
      // the colored div/curl map and the arrows, cached until the field or theme changes
      const F = FIELDS[name], off = document.createElement("canvas");
      off.width = SZ * RES; off.height = SZ * RES;
      const c = off.getContext("2d"); c.setTransform(RES, 0, 0, RES, 0, 0);
      c.fillStyle = bgc(); c.fillRect(0, 0, SZ, SZ);
      if (color !== "none") {
        const N = 96, cell = SZ / N;
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
          const x = WX((j + 0.5) * cell), y = WY((i + 0.5) * cell);
          if (F.body && x * x + y * y < F.body ** 2) continue;
          // points are drawn with a small core, so their concentrated div/curl shows as a bright spot
          let [dv, cu] = divCurl(F, x, y, true);
          for (const p of F.points) {
            const r = Math.hypot(x - p.x, y - p.y), core = 0.12;
            if (r < core) { dv += p.q / (Math.PI * core * core); cu += p.g / (Math.PI * core * core); }
          }
          c.fillStyle = divColor((color === "div" ? dv : cu) / 1.2, 0.75);
          c.fillRect(j * cell, i * cell, cell + 0.6, cell + 0.6);
        }
      }
      drawArrows(c, F);
      bgImg = off;
    }
    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      const F = FIELDS[name], [x, y] = P;
      const v = vel(F, x, y, 0.05), [dv, cu] = divCurl(F, x, y);
      // the probe drifts with the flow (midpoint step) and its paddlewheel turns at half the curl
      const k = 0.35, mid = vel(F, x + 0.5 * k * dt * v[0], y + 0.5 * k * dt * v[1], 0.05);
      P = [x + k * dt * mid[0], y + k * dt * mid[1]];
      spin += 0.5 * cu * dt * k * 2.5;
      const out = Math.abs(P[0]) > D - 0.05 || Math.abs(P[1]) > D - 0.05 || (F.body && Math.hypot(...P) < F.body + 0.02) || F.points.some((p) => Math.hypot(P[0] - p.x, P[1] - p.y) < 0.08);
      if (out) P = home.slice();
      ctx.clearRect(0, 0, SZ, SZ);
      ctx.drawImage(bgImg, 0, 0, SZ, SZ);
      // the paddlewheel: four arms, one marked yellow so its turning is visible
      const cx = X(P[0]), cy = Y(P[1]);
      ctx.fillStyle = light() ? "rgba(255,255,255,0.85)" : "rgba(15,23,42,0.85)";
      ctx.beginPath(); ctx.arc(cx, cy, 17, 0, TAU); ctx.fill();
      for (let a = 0; a < 4; a++) {
        const th = spin + (a * Math.PI) / 2;
        ctx.strokeStyle = a === 0 ? "#facc15" : fg(); ctx.lineWidth = a === 0 ? 3.5 : 2.5;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 14 * Math.cos(th), cy - 14 * Math.sin(th)); ctx.stroke();
      }
      if (now - tRead > 150) {
        tRead = now;
        const near = F.points.length ? Math.hypot(P[0] - F.points[0].x, P[1] - F.points[0].y) : Infinity;
        $("vfOut").textContent = `Probe at (${fmt(P[0], 2)}, ${fmt(P[1], 2)}): v = (${fmt(v[0], 2)}, ${fmt(v[1], 2)}), divergence ${fmt(dv)}, curl ${fmt(cu)}, so the paddlewheel turns at ${fmt(cu / 2)} rad per unit time (${cu > 1e-3 ? "counterclockwise" : cu < -1e-3 ? "clockwise" : "not at all"}). ` + NOTES[name] + (near < Infinity && near > 0.15 ? ` Distance from the center: ${near.toFixed(2)}.` : "");
      }
      requestAnimationFrame(frame);
    }
    const NOTES = {
      uniform: "Uniform flow: no divergence, no curl anywhere.",
      expand: "Expansion v = (x, y)/2: divergence 1 everywhere, no curl. The fluid spreads out evenly.",
      source: "Point source: the arrows spread out, but away from the center the divergence is 0, because the speed falls as 1/r exactly as fast as the circle grows. All the divergence is concentrated at the center.",
      rigid: "Rigid rotation v = (−y, x)/2: curl 1 everywhere, so the paddlewheel turns at the same rate wherever it is, like a turntable.",
      vortex: "Free vortex: the probe circles the center but its paddlewheel does not turn. The curl is 0 everywhere except at the center, where it is concentrated.",
      shear: "Shear v = (y/2, 0): straight streamlines, yet curl −0.5. The top of the paddlewheel is pushed harder than the bottom, so it turns clockwise.",
      spiral: "Spiral: a point source plus a free vortex. Away from the center both divergence and curl are 0.",
      cylinder: "Potential flow past a cylinder: zero divergence and zero curl everywhere in the fluid, although the streamlines bend.",
    };
    let drag = false;
    const place = (e) => { home = eventPoint(cv, e); P = home.slice(); };
    cv.addEventListener("pointerdown", (e) => { drag = true; cv.setPointerCapture(e.pointerId); place(e); });
    cv.addEventListener("pointermove", (e) => drag && place(e));
    cv.addEventListener("pointerup", () => (drag = false));
    const HOMES = { uniform: [-1.5, 0.3], expand: [0.3, 0.2], source: [0.35, 0.2], rigid: [0.8, 0.3], vortex: [0.9, 0], shear: [-1.6, 0.8], spiral: [0.4, 0.1], cylinder: [-1.8, 0.3] };
    pillGroup("vf", (v) => { name = v; home = HOMES[v].slice(); P = home.slice(); background(); });
    pillGroup("vc", (v) => { color = v; background(); });
    window.onRetheme.push(background);
    background();
    onVisible(cv, () => { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } }, () => (running = false));
  })();

  /* =========================================================
     3. GAUSS'S AND GREEN'S THEOREMS, CHECKED NUMERICALLY
  ========================================================= */
  (function () {
    const cv = $("tfCanvas");
    if (!cv) return;
    const ctx = setup(cv);
    let name = "spiral";
    function draw() {
      const F = FIELDS[name], cx = +$("tcx").value, cy = +$("tcy").value, r = +$("tr").value;
      $("tcxv").textContent = cx.toFixed(2); $("tcyv").textContent = cy.toFixed(2); $("trv").textContent = r.toFixed(2);
      ctx.fillStyle = bgc(); ctx.fillRect(0, 0, SZ, SZ);
      drawArrows(ctx, F);
      // boundary: 2,000 midpoints around the circle
      const M = 2000; let flux = 0, circ = 0;
      for (let k = 0; k < M; k++) {
        const t = (TAU * (k + 0.5)) / M, nx = Math.cos(t), ny = Math.sin(t), x = cx + r * nx, y = cy + r * ny;
        const v = vel(F, x, y), ds = (TAU * r) / M;
        flux += (v[0] * nx + v[1] * ny) * ds; circ += (-v[0] * ny + v[1] * nx) * ds;
      }
      // inside: the smooth part's div and curl summed over a fine grid, plus enclosed points
      const n = 260, h = (2 * r) / n; let sd = 0, sc = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = cx - r + (j + 0.5) * h, y = cy - r + (i + 0.5) * h;
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        const [d, c] = divCurl(F, x, y, true, 1e-5); sd += d * h * h; sc += c * h * h;
      }
      let pq = 0, pg = 0, onEdge = false;
      for (const p of F.points) { const dd = Math.hypot(p.x - cx, p.y - cy); if (Math.abs(dd - r) < 0.03) onEdge = true; if (dd < r) { pq += p.q; pg += p.g; } }
      // draw the circle, with outward normals and the counterclockwise direction
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X(cx), Y(cy), (r / (2 * D)) * SZ, 0, TAU); ctx.stroke();
      for (let k = 0; k < 12; k++) { const t = (TAU * k) / 12, x = cx + r * Math.cos(t), y = cy + r * Math.sin(t); arrow(ctx, X(x), Y(y), X(x) + 14 * Math.cos(t), Y(y) - 14 * Math.sin(t), "#facc15", 1.6, 5); }
      for (const p of F.points) { ctx.fillStyle = "#f472b6"; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 5, 0, TAU); ctx.fill(); }
      const row = (name, a, b, c) => `<tr><td>${name}</td><td class="mono">${fmt(a, 4)}</td><td class="mono">${fmt(b, 4)}</td><td class="mono">${fmt(c, 4)}</td><td class="mono">${fmt(a - b - c, 4)}</td></tr>`;
      $("tfTable").innerHTML = row("Gauss: outflow ∮ v·n ds", flux, sd, pq) + row("Green: circulation ∮ v·dl", circ, sc, pg);
      $("tfOut").textContent = onEdge
        ? "The circle passes through the point source or vortex, where the field is infinite: the theorems need the field to be finite on the boundary. Move the circle a little."
        : `Both sides agree to within the numerical error of the two sums.` + (F.points.length ? (pq || pg ? " The circle encloses the pink point: its whole source strength and circulation count inside, however small the circle, while the smooth part is zero." : " The pink point is outside the circle: nothing flows out and nothing circulates, although the arrows cross the circle.") : "") + (name === "expand" ? ` Here div v = 1, so the outflow equals the circle's area πr² = ${fmt(Math.PI * r * r, 4)}.` : name === "rigid" ? ` Here the curl is 1, so the circulation equals the area πr² = ${fmt(Math.PI * r * r, 4)}.` : "");
    }
    ["tcx", "tcy", "tr"].forEach((id) => $(id).addEventListener("input", draw));
    pillGroup("tf", (v) => { name = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();
})();
