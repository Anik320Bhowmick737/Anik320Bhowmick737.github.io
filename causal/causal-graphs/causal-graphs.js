/* =========================================================
   CAUSAL GRAPHS: building blocks, d-separation, do(), backdoor adjustment
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const cfg = { responsive: true, displayModeBar: false };
  const T = () => (window.PT ? PT() : { bg: "#111827", fg: "#ffffff", grid: "#1f2937" });
  const fg = () => T().fg;
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  function el(p, tag, a, txt) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; p.appendChild(e); return e; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
  const redraws = []; window.onRetheme = window.onRetheme || []; window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function pills(attr, cb) { const bs = [...document.querySelectorAll(`[${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { setActive(bs, b); cb(b.getAttribute(attr)); })); return bs; }
  const corr = (a, b) => { const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n; let c = 0, va = 0, vb = 0; for (let i = 0; i < n; i++) { c += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; } return c / Math.sqrt(va * vb); };
  function ols(X, y) { const p = X[0].length + 1, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
    X.forEach((x, i) => { const r = [1, ...x]; for (let j = 0; j < p; j++) { b[j] += r[j] * y[i]; for (let k = 0; k < p; k++) A[j][k] += r[j] * r[k]; } });
    for (let c = 0; c < p; c++) { let piv = c; for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r; [A[c], A[piv]] = [A[piv], A[c]]; [b[c], b[piv]] = [b[piv], b[c]]; for (let r = 0; r < p; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < p; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
    return b.map((v, i) => v / A[i][i]); }
  function drawEdge(svg, p, q, col, w, dash) { const [x1, y1] = p, [x2, y2] = q, d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, sx = x1 + ux * 21, sy = y1 + uy * 21, ex = x2 - ux * 23, ey = y2 - uy * 23;
    el(svg, "line", { x1: sx, y1: sy, x2: ex, y2: ey, stroke: col, "stroke-width": w || 2, "stroke-dasharray": dash || "" }); const a = Math.atan2(ey - sy, ex - sx); el(svg, "path", { d: `M${ex},${ey} L${ex - 10 * Math.cos(a - 0.4)},${ey - 10 * Math.sin(a - 0.4)} L${ex - 10 * Math.cos(a + 0.4)},${ey - 10 * Math.sin(a + 0.4)} Z`, fill: col }); }
  function drawNode(svg, p, label, col, ring, faded) { el(svg, "circle", { cx: p[0], cy: p[1], r: 20, fill: col, "fill-opacity": faded ? 0.08 : 0.3, stroke: col, "stroke-width": ring ? 3.5 : 1.5, "stroke-dasharray": faded ? "4 3" : "" }); if (ring) el(svg, "rect", { x: p[0] - 25, y: p[1] - 25, width: 50, height: 50, rx: 8, fill: "none", stroke: "#f59e0b", "stroke-width": 2.5 }); el(svg, "text", { x: p[0], y: p[1] + 5, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: fg() }, label); }

  /* ---------- 1. chains, forks and colliders ---------- */
  (function () {
    if (!$("bbPlot")) return;
    let kind = "chain", cond = false;
    function draw() {
      const t = T(), r = rng(9), A = [], B = [], C = [];
      for (let i = 0; i < 1500; i++) {
        let a, b, c;
        if (kind === "chain") { a = gauss(r); b = a + 0.7 * gauss(r); c = b + 0.7 * gauss(r); }
        else if (kind === "fork") { b = gauss(r); a = b + 0.7 * gauss(r); c = b + 0.7 * gauss(r); }
        else { a = gauss(r); c = gauss(r); b = a + c + 0.5 * gauss(r); }
        A.push(a); B.push(b); C.push(c);
      }
      const sel = B.map((b) => Math.abs(b - (kind === "collider" ? 1 : 0.5)) < 0.15);
      const As = A.filter((_, i) => sel[i]), Cs = C.filter((_, i) => sel[i]);
      Plotly.react("bbPlot", [
        { x: A, y: C, mode: "markers", marker: { size: 4, color: cond ? "#475569" : "#38bdf8", opacity: cond ? 0.35 : 0.6 }, name: "all data" },
        ...(cond ? [{ x: As, y: Cs, mode: "markers", marker: { size: 6, color: "#f59e0b" }, name: `only cases with B ≈ ${kind === "collider" ? 1 : 0.5}` }] : []),
      ], lay(t, { xaxis: { title: "A", gridcolor: t.grid, zeroline: false }, yaxis: { title: "C", gridcolor: t.grid, zeroline: false, scaleanchor: "x" } }), cfg);
      const svg = $("bbSvg"); svg.innerHTML = ""; const P = { A: [60, 50], B: [170, 50], C: [280, 50] };
      if (kind === "chain") { drawEdge(svg, P.A, P.B, "#94a3b8"); drawEdge(svg, P.B, P.C, "#94a3b8"); }
      else if (kind === "fork") { drawEdge(svg, P.B, P.A, "#94a3b8"); drawEdge(svg, P.B, P.C, "#94a3b8"); }
      else { drawEdge(svg, P.A, P.B, "#94a3b8"); drawEdge(svg, P.C, P.B, "#94a3b8"); }
      drawNode(svg, P.A, "A", "#38bdf8"); drawNode(svg, P.B, "B", "#a78bfa", cond); drawNode(svg, P.C, "C", "#f59e0b");
      const c0 = corr(A, C), c1 = corr(As, Cs);
      const msg = { chain: ["A → B → C: A affects C through B, so they are correlated.", "Holding B fixed cuts the only route: within the slice A and C are unrelated."], fork: ["A ← B → C: a common cause makes A and C correlated.", "Holding the common cause fixed removes the association: A and C are independent given B."], collider: ["A → B ← C: A and C both affect B but not each other: uncorrelated.", "Selecting cases with a given B links them: to reach B ≈ 1, a low A needs a high C."] }[kind];
      $("bbOut").innerHTML = `${msg[0]} Correlation of A and C: <b>${c0.toFixed(2)}</b>.` + (cond ? ` ${msg[1]} Among the ${As.length} cases in the slice: <b>${c1.toFixed(2)}</b>.` : "");
    }
    pills("data-bbk", (v) => { kind = v; draw(); });
    pills("data-bbc", (v) => { cond = v === "1"; draw(); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 2. the do-operator as graph surgery ---------- */
  (function () {
    const svg = $("doSvg"); if (!svg) return;
    let mode = "see";
    // severity Z (0 mild, 1 severe); doctors treat severe patients more; treatment helps; severity hurts
    const pZ = 0.4, pT = [0.2, 0.75], pY = { "00": 0.8, "01": 0.9, "10": 0.3, "11": 0.5 }; // key: z then t -> P(recover)
    function draw() {
      svg.innerHTML = ""; const P = { Z: [170, 40], T: [70, 140], Y: [270, 140] };
      if (mode === "see") drawEdge(svg, P.Z, P.T, "#94a3b8"); else { drawEdge(svg, P.Z, P.T, "#f43f5e", 1.5, "5 4"); el(svg, "text", { x: 102, y: 84, "font-size": 20, fill: "#f43f5e", "font-weight": 700 }, "✂"); }
      drawEdge(svg, P.Z, P.Y, "#94a3b8"); drawEdge(svg, P.T, P.Y, "#4ade80", 2.5);
      drawNode(svg, P.Z, "Z", "#a78bfa"); drawNode(svg, P.T, "T", "#38bdf8", mode === "do"); drawNode(svg, P.Y, "Y", "#f59e0b");
      el(svg, "text", { x: 170, y: 12, "text-anchor": "middle", "font-size": 12, fill: fg(), opacity: 0.8 }, "Z = severity");
      el(svg, "text", { x: 70, y: 185, "text-anchor": "middle", "font-size": 12, fill: fg(), opacity: 0.8 }, mode === "do" ? "T set to 1 for everyone" : "T = treatment");
      el(svg, "text", { x: 270, y: 185, "text-anchor": "middle", "font-size": 12, fill: fg(), opacity: 0.8 }, "Y = recovery");
      const pT1 = (1 - pZ) * pT[0] + pZ * pT[1], pZgT1 = (pZ * pT[1]) / pT1, pZgT0 = (pZ * (1 - pT[1])) / (1 - pT1);
      const see1 = (1 - pZgT1) * pY["01"] + pZgT1 * pY["11"], see0 = (1 - pZgT0) * pY["00"] + pZgT0 * pY["10"];
      const do1 = (1 - pZ) * pY["01"] + pZ * pY["11"], do0 = (1 - pZ) * pY["00"] + pZ * pY["10"];
      $("doOut").innerHTML = mode === "see" ? `<b>Seeing:</b> among patients who happened to be treated, ${(100 * pZgT1).toFixed(0)}% are severe, so P(recover | T = 1) = ${(100 * see1).toFixed(1)}%; among the untreated only ${(100 * pZgT0).toFixed(0)}% are severe, P(recover | T = 0) = ${(100 * see0).toFixed(1)}%. Difference <b>${(100 * (see1 - see0)).toFixed(1)}</b> points.`
        : `<b>Doing:</b> treating everyone cuts the arrow Z → T; severity keeps its population share of ${100 * pZ}%. P(recover | do(T = 1)) = 0.6 × 90% + 0.4 × 50% = ${(100 * do1).toFixed(1)}%, P(recover | do(T = 0)) = ${(100 * do0).toFixed(1)}%. Difference <b>+${(100 * (do1 - do0)).toFixed(1)}</b> points.`;
    }
    pills("data-dom", (v) => { mode = v; draw(); });
    draw(); redraws.push(draw);
  })();

  /* ---------- 3. the backdoor explorer on a bigger graph ---------- */
  (function () {
    const svg = $("bdSvg"); if (!svg) return;
    const N = { Z1: [70, 40], Z2: [330, 40], W: [200, 85], X: [200, 180], T: [70, 250], M: [200, 300], Y: [330, 250], C: [200, 380], D: [330, 380] };
    const E = [["Z1", "W", 0.8], ["Z2", "W", 0.8], ["Z1", "T", 0.8], ["Z2", "Y", 0.8], ["X", "T", 0.9], ["X", "Y", 0.9], ["T", "M", 0.8], ["M", "Y", 1.0], ["T", "Y", 0.5], ["T", "C", 0.8], ["Y", "C", 0.8], ["C", "D", 0.9]];
    const order = ["Z1", "Z2", "W", "X", "T", "M", "Y", "C", "D"], cond = new Set();
    const parents = (v) => E.filter((e) => e[1] === v).map((e) => e[0]), children = (v) => E.filter((e) => e[0] === v).map((e) => e[1]);
    const desc = (v) => { const s = new Set(), st = [v]; while (st.length) { const u = st.pop(); for (const c of children(u)) if (!s.has(c)) { s.add(c); st.push(c); } } return s; };
    function paths(a, b) { const out = []; (function go(u, path) { if (u === b) { out.push(path.slice()); return; } for (const e of E) { const nxt = e[0] === u ? e[1] : e[1] === u ? e[0] : null; if (nxt && !path.includes(nxt)) { path.push(nxt); go(nxt, path); path.pop(); } } })(a, [a]); return out; }
    const hasEdge = (p, q) => E.some((e) => e[0] === p && e[1] === q);
    function status(path) { // returns [open?, reason]
      for (let i = 1; i < path.length - 1; i++) { const a = path[i - 1], m = path[i], b = path[i + 1], collider = hasEdge(a, m) && hasEdge(b, m);
        if (collider) { const opened = cond.has(m) || [...desc(m)].some((d) => cond.has(d)); if (!opened) return [false, `blocked at collider ${m} (not conditioned on)`]; }
        else if (cond.has(m)) return [false, `blocked by conditioning on ${m}`]; }
      return [true, "open"];
    }
    // simulate the linear model once
    const r = rng(77), n = 4000, data = {}; order.forEach((v) => (data[v] = new Float64Array(n)));
    for (let i = 0; i < n; i++) for (const v of order) { let s = gauss(r); for (const [p, q, w] of E) if (q === v) s += w * data[p][i]; data[v][i] = s; }
    const truth = 0.5 + 0.8 * 1.0;
    function draw() {
      svg.innerHTML = "";
      const ps = paths("T", "Y"), st = ps.map(status), dT = desc("T");
      E.forEach(([p, q]) => { const onOpen = ps.some((path, k) => st[k][0] && path.some((v, i) => i < path.length - 1 && ((path[i] === p && path[i + 1] === q) || (path[i] === q && path[i + 1] === p)))); drawEdge(svg, N[p], N[q], onOpen ? "#f59e0b" : "#64748b", onOpen ? 2.6 : 1.6); });
      order.forEach((v) => drawNode(svg, N[v], v, v === "T" ? "#38bdf8" : v === "Y" ? "#f59e0b" : dT.has(v) ? "#f472b6" : "#a78bfa", cond.has(v)));
      const list = $("bdPaths"); list.innerHTML = ps.map((path, k) => { const causal = path.every((v, i) => i === path.length - 1 || hasEdge(v, path[i + 1])), back = hasEdge(path[1], "T");
        const txt = path.map((v, i) => (i === 0 ? v : (hasEdge(path[i - 1], v) ? " → " : " ← ") + v)).join("");
        return `<tr><td class="mono">${txt}</td><td>${causal ? "causal" : back ? "backdoor" : "non-causal"}</td><td style="color:${st[k][0] ? "#f59e0b" : "#94a3b8"}">${st[k][0] ? "open" : st[k][1]}</td></tr>`; }).join("");
      const S = [...cond].filter((v) => v !== "T" && v !== "Y"), X = Array.from({ length: n }, (_, i) => [data.T[i], ...S.map((v) => data[v][i])]), est = ols(X, Array.from(data.Y))[1];
      const backOpen = ps.some((p, k) => !p.every((v, i) => i === p.length - 1 || hasEdge(v, p[i + 1])) && st[k][0]), causalBlocked = ps.some((p, k) => p.every((v, i) => i === p.length - 1 || hasEdge(v, p[i + 1])) && !st[k][0]), descIn = S.some((v) => dT.has(v));
      const valid = !backOpen && !descIn;
      $("bdOut").innerHTML = `Adjusting for {${S.join(", ") || "nothing"}}: regression coefficient of T = <b>${est.toFixed(3)}</b>; the true total effect of T on Y is ${truth.toFixed(2)} (0.5 direct + 0.8 × 1.0 through M). ` +
        (valid ? `<span style="color:#4ade80">This set satisfies the backdoor criterion.</span>` : `<span style="color:#f43f5e">Not a valid adjustment set:</span> ` + [backOpen ? "a non-causal path is still open" : "", descIn ? `it contains ${S.filter((v) => dT.has(v)).join(", ")}, a descendant of T` + (causalBlocked ? " (which blocks part of the causal effect)" : "") : ""].filter(Boolean).join("; ") + ".");
    }
    svg.addEventListener("click", (ev) => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      for (const v of order) if (v !== "T" && v !== "Y" && Math.hypot(p.x - N[v][0], p.y - N[v][1]) < 26) { cond.has(v) ? cond.delete(v) : cond.add(v); draw(); return; } });
    document.querySelectorAll("[data-bds]").forEach((b) => b.addEventListener("click", () => { cond.clear(); (b.dataset.bds ? b.dataset.bds.split(",") : []).forEach((v) => cond.add(v)); draw(); }));
    draw(); redraws.push(draw);
  })();
})();
