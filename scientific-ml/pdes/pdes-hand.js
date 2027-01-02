/* =========================================================
   PDEs IN PICTURES: worked-by-hand figures
   Needs js/theme.js (PT), js/article.js (onRetheme), Plotly
   Nothing runs until the reader clicks.
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 52, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.22 } }, extra);
  const cfg = { displayModeBar: false, responsive: true };
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6", amber: "#f59e0b" };
  const redraws = [];
  window.onRetheme = window.onRetheme || [];
  window.onRetheme.push(() => redraws.forEach((f) => f()));
  function pills(attr, fn) { const bs = [...document.querySelectorAll(`[data-${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { bs.forEach((x) => x.classList.toggle("active", x === b)); fn(b.dataset[attr]); })); }
  const typeset = (n) => { if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise(n ? [n] : undefined).catch(() => {}); };
  const sci = (v) => { if (v === 0) return "0"; const e = Math.floor(Math.log10(Math.abs(v))); const m = v / 10 ** e; return `${m < 0 ? "−" : ""}${Math.abs(m).toFixed(2)}×10<sup>${e}</sup>`; };
  const f = (v, d) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);

  /* =========================================================
     1. DIFFERENCE QUOTIENTS ON sin x AT x = 1
  ========================================================= */
  (function () {
    const host = $("fdPlot"); if (!host || !window.Plotly) return;
    const sl = $("fdH"), x0 = 1, d1 = Math.cos(1), d2 = -Math.sin(1);
    function draw() {
      const h = +sl.value, t = PT();
      $("fdHv").textContent = h.toFixed(2);
      const xs = [], ys = [];
      for (let i = 0; i <= 200; i++) { const x = -0.2 + (2.6 * i) / 200; xs.push(x); ys.push(Math.sin(x)); }
      const line = (s, x1, y1, name, col, dash) => ({ x: [x1 - 1.1, x1 + 1.1], y: [y1 - 1.1 * s, y1 + 1.1 * s], mode: "lines", name, line: { color: col, width: 2, dash } });
      const Dp = (Math.sin(x0 + h) - Math.sin(x0)) / h, Dm = (Math.sin(x0) - Math.sin(x0 - h)) / h, D0 = (Math.sin(x0 + h) - Math.sin(x0 - h)) / (2 * h);
      const D2 = (Math.sin(x0 + h) - 2 * Math.sin(x0) + Math.sin(x0 - h)) / (h * h);
      Plotly.react(host, [
        { x: xs, y: ys, mode: "lines", name: "u = sin x", line: { color: t.fg, width: 2.5 } },
        line(d1, x0, Math.sin(x0), "true slope cos 1", C.green),
        line(Dp, x0, Math.sin(x0), "forward D₊", C.red, "dot"),
        line(D0, x0, Math.sin(x0), "central D₀", C.blue, "dash"),
        { x: [x0 - h, x0, x0 + h], y: [Math.sin(x0 - h), Math.sin(x0), Math.sin(x0 + h)], mode: "markers+text", text: ["x − h", "x", "x + h"], textposition: "bottom right", marker: { size: 10, color: C.amber }, showlegend: false },
      ], lay(t, { xaxis: { range: [-0.2, 2.4], gridcolor: t.grid, title: "x" }, yaxis: { range: [-0.1, 1.5], gridcolor: t.grid } }), cfg);
      $("fdOut").innerHTML = `h = ${h.toFixed(2)}: forward D₊ = ${Dp.toFixed(5)} (error ${f(Dp - d1, 5)}), central D₀ = ${D0.toFixed(5)} (error ${f(D0 - d1, 5)}), true cos 1 = ${d1.toFixed(5)}. Second difference = ${f(D2, 5)} vs true −sin 1 = ${f(d2, 5)}.`;
    }
    sl.addEventListener("input", draw);
    redraws.push(draw); draw();
    // the error table
    const H = [0.1, 0.05, 0.01, 0.001];
    let rows = "", prev = null;
    H.forEach((h) => {
      const Dp = (Math.sin(x0 + h) - Math.sin(x0)) / h - d1, D0 = (Math.sin(x0 + h) - Math.sin(x0 - h)) / (2 * h) - d1;
      const D2 = (Math.sin(x0 + h) - 2 * Math.sin(x0) + Math.sin(x0 - h)) / (h * h) - d2;
      rows += `<tr><td class="mono">${h}</td><td class="mono">${sci(Dp)}</td><td class="mono">${prev ? (prev[0] / Dp).toFixed(1) : ""}</td><td class="mono">${sci(D0)}</td><td class="mono">${sci((-h * h / 6) * Math.cos(1))}</td><td class="mono">${prev ? (prev[1] / D0).toFixed(1) : ""}</td><td class="mono">${sci(D2)}</td></tr>`;
      prev = [Dp, D0];
    });
    $("fdTab").innerHTML = rows;
  })();

  /* =========================================================
     2. JACOBI AND GAUSS–SEIDEL BY HAND ON A 5×5 GRID
  ========================================================= */
  (function () {
    const host = $("jbGrid"); if (!host) return;
    let method = "jacobi", U, k, hist;
    function reset() { U = Array.from({ length: 5 }, (_, i) => Array.from({ length: 5 }, (_, j) => (i === 0 && j > 0 && j < 4 ? 100 : 0))); k = 0; hist = []; draw(null); }
    function sweep() {
      const O = U.map((r) => r.slice()); let note = null;
      for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) {
        const S = method === "gs" ? U : O;
        const a = S[i - 1][j], b = S[i + 1][j], c = S[i][j - 1], d = S[i][j + 1];
        U[i][j] = (a + b + c + d) / 4;
        if (i === 2 && j === 2) note = [a, b, c, d, U[i][j]];
      }
      let ch = 0; for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) ch = Math.max(ch, Math.abs(U[i][j] - O[i][j]));
      k++; hist.push(U[2][2]); draw(note, ch); return ch;
    }
    let timer = null;
    function stop() { if (timer) clearInterval(timer); timer = null; $("jbRun").textContent = "▶ Run to the end"; }
    function draw(note, ch) {
      let h = `<table class="wg big">`;
      for (let i = 0; i < 5; i++) { h += "<tr>"; for (let j = 0; j < 5; j++) { const edge = i === 0 || i === 4 || j === 0 || j === 4, v = U[i][j]; const a = edge ? 0 : Math.min(1, v / 60); h += `<td class="${edge ? "edge" : ""} ${i === 2 && j === 2 ? "ctr" : ""}" style="${edge ? "" : `background: rgba(248,113,113,${0.1 + 0.75 * a})`}">${edge ? v : v.toFixed(2)}</td>`; } h += "</tr>"; }
      host.innerHTML = h + "</table>";
      let txt = `sweep ${k}`;
      if (note) txt += `: center = (${note.map((v) => v.toFixed(2)).slice(0, 4).join(" + ")}) / 4 = ${note[4].toFixed(2)}; largest change this sweep ${ch.toFixed(2)}${ch < 0.01 ? " — settled (below 0.01)" : ""}`;
      else txt += ": every interior point starts at 0; only the top edge (100 V) knows its value";
      $("jbOut").textContent = txt;
      $("jbHist").textContent = hist.length ? "center after each sweep: " + hist.map((v) => v.toFixed(2)).join(", ") : "";
    }
    $("jbStep").addEventListener("click", () => { stop(); sweep(); });
    $("jbRun").addEventListener("click", () => {
      if (timer) { stop(); return; }
      $("jbRun").textContent = "❚❚ Pause";
      timer = setInterval(() => { if (sweep() < 0.01 || k > 80) stop(); }, 350);
    });
    $("jbReset").addEventListener("click", () => { stop(); reset(); });
    pills("jbm", (m) => { stop(); method = m; reset(); });
    reset();
  })();

  /* =========================================================
     3. HEAT UPDATE BY HAND, STABLE AND UNSTABLE
  ========================================================= */
  (function () {
    const host = $("htTab"); if (!host) return;
    let r = 0.25;
    function draw() {
      let u = [0, 0, 0, 100, 0, 0, 0], h = `<thead><tr><th>step n</th>${u.map((_, i) => `<th>u${String.fromCharCode(8320 + i)}</th>`).join("")}<th>sum</th></tr></thead><tbody>`;
      for (let n = 0; n <= 6; n++) {
        h += `<tr><td class="mono">${n}</td>${u.map((v, i) => `<td class="mono" style="${v < -0.005 ? "color:#f87171;font-weight:700" : ""}">${i === 0 || i === 6 ? "0" : f(v, 2)}</td>`).join("")}<td class="mono">${f(u.reduce((a, b) => a + b, 0), 2)}</td></tr>`;
        const nu = u.slice(); for (let i = 1; i < 6; i++) nu[i] = u[i] + r * (u[i + 1] - 2 * u[i] + u[i - 1]); u = nu;
      }
      host.innerHTML = h + "</tbody></table>";
      const c1 = 100 + r * (0 - 200 + 0), s1 = 0 + r * (100 - 0 + 0);
      $("htOut").innerHTML = `first step, middle point: \\(100 + ${r}\\,(0 - 2\\cdot 100 + 0) = ${f(c1, 2)}\\); its neighbors: \\(0 + ${r}\\,(100 - 0 + 0) = ${f(s1, 2)}\\). ` +
        (r <= 0.5 ? (r === 0.5 ? "At r = 0.5 each point becomes the plain average of its two neighbors: the middle drops to 0 and the heat hops outward, still bounded." : "Every value stays between 0 and 100: the bump spreads and sinks.") : "The middle overshoots below zero: a sign-flipping zigzag that grows every step, the instability predicted by |G| > 1.");
      typeset($("htOut"));
    }
    pills("htr", (v) => { r = +v; draw(); });
    draw();
  })();

  /* =========================================================
     4. WAVE: DOMAIN OF DEPENDENCE (CFL) SVG
  ========================================================= */
  (function () {
    const svg = $("cflSvg"); if (!svg) return;
    const sl = $("cflC");
    function draw() {
      const Cn = +sl.value; $("cflCv").textContent = Cn.toFixed(2);
      svg.innerHTML = ""; const c = fg();
      const X0 = 380, dx = 48, Y0 = 40, dy = 62, N = 4; // rows n+1 down to n-3
      // numerical cone
      el(svg, "path", { d: `M${X0},${Y0} L${X0 - N * dx},${Y0 + N * dy} L${X0 + N * dx},${Y0 + N * dy} Z`, fill: "#38bdf8", "fill-opacity": 0.15, stroke: "#38bdf8", "stroke-opacity": 0.6 });
      for (let r = 0; r <= N; r++) for (let i = -6; i <= 6; i++) {
        const x = X0 + i * dx, y = Y0 + r * dy, inside = Math.abs(i) <= r;
        el(svg, "circle", { cx: x, cy: y, r: r === 0 && i === 0 ? 7 : 4.5, fill: r === 0 && i === 0 ? "#f59e0b" : inside ? "#38bdf8" : "#94a3b8", "fill-opacity": inside || (r === 0 && i === 0) ? 0.95 : 0.35 });
      }
      for (let r = 0; r <= N; r++) el(svg, "text", { x: 20, y: Y0 + r * dy + 5, "font-size": 14, fill: c }, r === 0 ? "step n + 1" : r === 1 ? "step n" : `step n − ${r - 1}`);
      // physical characteristics: move C cells per step
      const ok = Cn <= 1.0001;
      [-1, 1].forEach((s) => el(svg, "line", { x1: X0, y1: Y0, x2: X0 + s * Cn * N * dx, y2: Y0 + N * dy, stroke: ok ? "#4ade80" : "#f87171", "stroke-width": 3 }));
      el(svg, "text", { x: 380, y: Y0 + N * dy + 38, "text-anchor": "middle", "font-size": 13, fill: c },
        ok ? `C = ${Cn.toFixed(2)}: the true signal (green) comes from inside the points the scheme uses (blue): stable`
           : `C = ${Cn.toFixed(2)}: the true signal (red) comes from outside the blue cone; the scheme cannot see it and blows up`);
    }
    sl.addEventListener("input", draw); redraws.push(draw); draw();
  })();

  /* =========================================================
     5. WAVE AT C = 1 BY HAND: THE SCHEME IS EXACT
  ========================================================= */
  (function () {
    const host = $("w1Tab"); if (!host) return;
    const u0 = [0, 0, 1, 2, 1, 0, 0, 0, 0], u1 = [0, 0, 0, 1, 2, 1, 0, 0, 0];
    const u2 = u0.map((_, i) => (i === 0 || i === 8 ? 0 : u1[i + 1] + u1[i - 1] - u0[i]));
    const row = (n, u, hl) => `<tr><td>${n}</td>${u.map((v, i) => `<td class="mono" style="${hl === i ? "outline:2px solid #f59e0b" : ""}">${v}</td>`).join("")}</tr>`;
    host.innerHTML = `<table class="data-table"><thead><tr><th>step</th>${u0.map((_, i) => `<th>i = ${i}</th>`).join("")}</tr></thead><tbody>${row("n − 1", u0)}${row("n", u1)}${row("n + 1 (computed)", u2, 4)}</tbody></table>`;
  })();

  /* =========================================================
     6. BURGERS: CHARACTERISTICS CROSS AT t = 1
  ========================================================= */
  (function () {
    const host = $("chPlot"); if (!host || !window.Plotly) return;
    const sl = $("chT");
    function draw() {
      const T = +sl.value, t = PT(); $("chTv").textContent = T.toFixed(2);
      const tr = [];
      for (let k = 0; k <= 24; k++) {
        const x0 = (2 * Math.PI * k) / 24, u = Math.sin(x0), near = Math.abs(x0 - Math.PI) < 0.6;
        tr.push({ x: [x0, x0 + u * 1.6], y: [0, 1.6], mode: "lines", line: { color: near ? C.red : C.blue, width: near ? 2.4 : 1.4 }, showlegend: false, hoverinfo: "skip" });
      }
      tr.push({ x: [0, 2 * Math.PI], y: [T, T], mode: "lines", line: { color: C.amber, width: 2, dash: "dash" }, name: "time slider", hoverinfo: "skip" });
      tr.push({ x: [Math.PI], y: [1], mode: "markers", marker: { size: 11, color: C.amber, symbol: "x" }, name: "first crossing (x = π, t = 1)" });
      Plotly.react(host, tr, lay(t, { xaxis: { title: "position x", range: [0, 2 * Math.PI], gridcolor: t.grid }, yaxis: { title: "time t", range: [0, 1.6], gridcolor: t.grid } }), cfg);
      $("chOut").textContent = T < 1 ? `t = ${T.toFixed(2)}: no two lines have met yet, so every point still has one value of u` : `t = ${T.toFixed(2)}: lines from both sides of x = π have crossed: without a shock, u would have several values at one point`;
    }
    sl.addEventListener("input", draw); redraws.push(draw); draw();
    const D = [1, 0.5, 0.1, 0.01];
    $("chTab").innerHTML = D.map((d) => {
      const a = Math.PI - d / 2, b = Math.PI + d / 2, ua = Math.sin(a), ub = Math.sin(b);
      return `<tr><td class="mono">${d}</td><td class="mono">${ua.toFixed(4)}</td><td class="mono">${f(ub, 4)}</td><td class="mono">${(ua - ub).toFixed(4)}</td><td class="mono">${d} / ${(ua - ub).toFixed(4)} = <b>${(d / (ua - ub)).toFixed(4)}</b></td></tr>`;
    }).join("");
  })();
})();
