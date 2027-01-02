/* =========================================================
   GRAD, DIV & CURL: worked-by-hand figures
   Needs js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  const redraws = [];
  window.onRetheme = window.onRetheme || [];
  window.onRetheme.push(() => redraws.forEach((f) => f()));
  function pills(attr, fn) { const bs = [...document.querySelectorAll(`[data-${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { bs.forEach((x) => x.classList.toggle("active", x === b)); fn(b.dataset[attr]); })); }
  const f = (v, d) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : (v < 0 ? "−" : "") + Math.abs(v).toFixed(d));
  function arrow(svg, x1, y1, x2, y2, col, w) {
    el(svg, "line", { x1, y1, x2, y2, stroke: col, "stroke-width": w || 2.5 });
    const a = Math.atan2(y2 - y1, x2 - x1), s = 10;
    el(svg, "path", { d: `M${x2},${y2} L${x2 - s * Math.cos(a - 0.4)},${y2 - s * Math.sin(a - 0.4)} L${x2 - s * Math.cos(a + 0.4)},${y2 - s * Math.sin(a + 0.4)} Z`, fill: col });
  }

  /* =========================================================
     1. DIRECTIONAL DERIVATIVE COMPASS: f = x²y at (1, 2)
  ========================================================= */
  (function () {
    const svg = $("ddSvg"); if (!svg) return;
    const sl = $("ddAng"), g = [4, 1], gn = Math.hypot(4, 1);
    function draw() {
      const th = (+sl.value * Math.PI) / 180, u = [Math.cos(th), Math.sin(th)], c = fg();
      $("ddAngV").textContent = `${sl.value}°`;
      svg.innerHTML = "";
      const cx = 170, cy = 170, S = 30;
      el(svg, "circle", { cx, cy, r: S * gn, fill: "none", stroke: c, "stroke-opacity": 0.2, "stroke-dasharray": "4 4" });
      // contour tangent direction (1, -4) normalized
      const tl = Math.hypot(1, 4), tx = 1 / tl, ty = -4 / tl;
      el(svg, "line", { x1: cx - 130 * tx, y1: cy + 130 * ty, x2: cx + 130 * tx, y2: cy - 130 * ty, stroke: "#a78bfa", "stroke-width": 2, "stroke-dasharray": "6 4" });
      el(svg, "text", { x: cx + 118 * tx + 6, y: cy - 118 * ty + 16, "font-size": 12, fill: "#a78bfa" }, "contour x²y = 2");
      arrow(svg, cx, cy, cx + S * g[0], cy - S * g[1], "#f59e0b", 3);
      el(svg, "text", { x: cx + S * g[0] + 6, y: cy - S * g[1] - 6, "font-size": 13, fill: "#f59e0b", "font-weight": 700 }, "∇f = (4, 1)");
      arrow(svg, cx, cy, cx + 80 * u[0], cy - 80 * u[1], "#38bdf8", 3);
      el(svg, "text", { x: cx + 88 * u[0] - 8, y: cy - 88 * u[1] + 4, "font-size": 13, fill: "#38bdf8", "font-weight": 700 }, "u");
      el(svg, "circle", { cx, cy, r: 5, fill: c });
      // right: D_u f vs angle
      const X0 = 380, W = 350, Y0 = 170, H = 30;
      el(svg, "line", { x1: X0, y1: Y0, x2: X0 + W, y2: Y0, stroke: c, "stroke-opacity": 0.4 });
      let d = "";
      for (let k = 0; k <= 360; k += 3) { const a = (k * Math.PI) / 180, v = 4 * Math.cos(a) + Math.sin(a); d += `${k ? "L" : "M"}${X0 + (k / 360) * W},${Y0 - H * v}`; }
      el(svg, "path", { d, fill: "none", stroke: "#38bdf8", "stroke-width": 2 });
      const Du = g[0] * u[0] + g[1] * u[1];
      el(svg, "circle", { cx: X0 + (+sl.value / 360) * W, cy: Y0 - H * Du, r: 6, fill: "#f59e0b" });
      [0, 90, 180, 270, 360].forEach((k) => el(svg, "text", { x: X0 + (k / 360) * W, y: Y0 + H * gn + 24, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.8 }, `${k}°`));
      el(svg, "text", { x: X0, y: 26, "font-size": 13, fill: c }, "rate of change D_u f as u turns");
      el(svg, "text", { x: X0 + W, y: Y0 - H * gn - 4, "text-anchor": "end", "font-size": 11, fill: c, opacity: 0.8 }, `max √17 ≈ 4.12 at 14°`);
      const h = 0.001, fd = ((1 + h * u[0]) ** 2 * (2 + h * u[1]) - 2) / h;
      $("ddOut").innerHTML = `u = (${f(u[0], 3)}, ${f(u[1], 3)}): ∇f · u = 4·${f(u[0], 3)} + 1·${f(u[1], 3)} = <b>${f(Du, 3)}</b>; measured by stepping h = 0.001: (f(1 + h u<sub>x</sub>, 2 + h u<sub>y</sub>) − f(1, 2)) / h = ${f(fd, 3)}`;
    }
    sl.addEventListener("input", draw); redraws.push(draw); draw();
  })();

  /* =========================================================
     2. FLUX AND CIRCULATION AROUND A SMALL SQUARE, SIDE BY SIDE
     v = (x², xy), square [0.9, 1.1] × [0.9, 1.1]
  ========================================================= */
  (function () {
    const svg = $("bxSvg"); if (!svg) return;
    let mode = "div", k = 0;
    const a = 0.9, b = 1.1, L = 0.2;
    const ix2 = (b ** 3 - a ** 3) / 3; // ∫ x² dx over [a, b]
    const SIDES = {
      div: [
        ["right side, x = 1.1", "v_x = x² = 1.21 along the whole side; out = 1.21 × 0.2", 1.21 * L],
        ["left side, x = 0.9", "v_x = 0.81; this much flows in, so out = −0.81 × 0.2", -0.81 * L],
        ["top side, y = 1.1", "v_y = xy = 1.1x; out = ∫ 1.1x dx over [0.9, 1.1] = 1.1 × 0.2", 1.1 * L],
        ["bottom side, y = 0.9", "v_y = 0.9x; in, so out = −0.9 × 0.2", -0.9 * L],
      ],
      curl: [
        ["right side, going up", "v_y = 1.1y; ∫ 1.1y dy over [0.9, 1.1] = 1.1 × 0.2", 1.1 * L],
        ["top side, going left", "v_x = x²; against the direction: −∫ x² dx = −(1.1³ − 0.9³)/3", -ix2],
        ["left side, going down", "v_y = 0.9y; against: −∫ 0.9y dy = −0.9 × 0.2", -0.9 * L],
        ["bottom side, going right", "v_x = x²; along: +∫ x² dx = (1.1³ − 0.9³)/3", ix2],
      ],
    };
    function draw() {
      svg.innerHTML = ""; const c = fg();
      const X0 = 80, Y0 = 56, S = 210, sc = S / 0.2;
      const P = (x, y) => [X0 + (x - a) * sc, Y0 + (b - y) * sc];
      // field arrows
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
        const x = 0.9 + 0.05 * i, y = 0.9 + 0.05 * j, vx = x * x, vy = x * y, [px, py] = P(x, y), m = 26;
        const n = Math.hypot(vx, vy);
        el(svg, "line", { x1: px, y1: py, x2: px + (m * vx) / n, y2: py - (m * vy) / n, stroke: c, "stroke-opacity": 0.25, "stroke-width": 1.5 });
      }
      el(svg, "rect", { x: X0, y: Y0, width: S, height: S, fill: "rgba(56,189,248,0.08)", stroke: c, "stroke-opacity": 0.5, "stroke-width": 1.5 });
      const side = [
        [P(b, a), P(b, b)], mode === "div" ? [P(a, a), P(a, b)] : [P(b, b), P(a, b)],
        mode === "div" ? [P(a, b), P(b, b)] : [P(a, b), P(a, a)], [P(a, a), P(b, a)],
      ];
      const S4 = SIDES[mode];
      let tot = 0;
      for (let i = 0; i < k; i++) tot += S4[i][2];
      side.forEach((sd, i) => {
        const on = i < k, cur = i === k - 1;
        el(svg, "line", { x1: sd[0][0], y1: sd[0][1], x2: sd[1][0], y2: sd[1][1], stroke: on ? (S4[i][2] >= 0 ? "#4ade80" : "#f87171") : c, "stroke-width": cur ? 7 : on ? 5 : 2, "stroke-opacity": on ? 0.9 : 0.35 });
        if (mode === "curl") { const mx = (sd[0][0] + sd[1][0]) / 2, my = (sd[0][1] + sd[1][1]) / 2; arrow(svg, mx - (sd[1][0] - sd[0][0]) * 0.08, my - (sd[1][1] - sd[0][1]) * 0.08, mx + (sd[1][0] - sd[0][0]) * 0.08, my + (sd[1][1] - sd[0][1]) * 0.08, on ? "#f59e0b" : c, 2); }
        if (on) { const mx = (sd[0][0] + sd[1][0]) / 2, my = (sd[0][1] + sd[1][1]) / 2; const off = [[40, 0], [mode === "div" ? -40 : 0, mode === "div" ? 0 : -14], mode === "div" ? [0, -14] : [-40, 0], [0, 24]][i]; el(svg, "text", { x: mx + off[0], y: my + off[1] + 4, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: S4[i][2] >= 0 ? "#4ade80" : "#f87171" }, f(S4[i][2], 4)); }
      });
      el(svg, "text", { x: 20, y: 22, "font-size": 12, fill: c, opacity: 0.8 }, "square (0.9, 0.9) to (1.1, 1.1); gray arrows: v = (x², xy)");
      // right panel
      const RX = 390; let y = 60;
      el(svg, "text", { x: RX, y: 34, "font-size": 14, "font-weight": 700, fill: c }, mode === "div" ? "net outflow, side by side" : "circulation, counterclockwise");
      for (let i = 0; i < k; i++) {
        el(svg, "text", { x: RX, y, "font-size": 13, "font-weight": 600, fill: c }, `${i + 1}. ${S4[i][0]}: ${f(S4[i][2], 4)}`);
        el(svg, "text", { x: RX + 14, y: y + 17, "font-size": 11, fill: c, opacity: 0.8 }, S4[i][1]);
        y += 44;
      }
      if (k === 4) {
        const exact = mode === "div" ? 3 : 1;
        el(svg, "text", { x: RX, y: y + 4, "font-size": 13, fill: c }, `total ${f(tot, 4)}; divided by the area 0.2² = 0.04:`);
        el(svg, "text", { x: RX, y: y + 28, "font-size": 16, "font-weight": 700, fill: "#f59e0b" }, `${f(tot, 4)} / 0.04 = ${f(tot / 0.04, 3)}`);
        el(svg, "text", { x: RX, y: y + 52, "font-size": 12, fill: c }, mode === "div" ? "formula at (1, 1): ∂(x²)/∂x + ∂(xy)/∂y = 2x + x = 3" : "formula at (1, 1): ∂(xy)/∂x − ∂(x²)/∂y = y − 0 = 1");
        el(svg, "text", { x: RX, y: y + 70, "font-size": 12, fill: c }, `box answer vs formula: ${f(tot / 0.04, 3)} vs ${exact}`);
      } else if (k === 0) el(svg, "text", { x: RX, y: 64, "font-size": 13, fill: c }, "Press Next side to add up the four sides.");
    }
    $("bxStep").addEventListener("click", () => { k = (k + 1) % 5; draw(); });
    pills("bxm", (m) => { mode = m; k = 0; draw(); });
    redraws.push(draw); draw();
  })();

  /* =========================================================
     3. LAPLACIAN ON A 3×3 STENCIL
  ========================================================= */
  (function () {
    const host = $("lsGrid"); if (!host) return;
    const P = {
      bowl: { name: "bowl f = x² + y²", g: (x, y) => x * x + y * y, exact: 4 },
      hill: { name: "hill f = −(x² + y²)", g: (x, y) => -(x * x + y * y), exact: -4 },
      saddle: { name: "saddle f = x² − y²", g: (x, y) => x * x - y * y, exact: 0 },
      hot: { name: "a hot spot on a plate (°C)", grid: [[20, 20, 20], [20, 60, 20], [20, 20, 20]] },
    };
    let key = "bowl";
    function draw() {
      const p = P[key], G = p.grid || [1, 0, -1].map((y) => [-1, 0, 1].map((x) => p.g(x, y)));
      let h = `<table class="wg">`;
      G.forEach((row, i) => { h += "<tr>"; row.forEach((v, j) => { const cls = i === 1 && j === 1 ? "ctr" : (i + j) % 2 === 1 ? "nb" : "cn"; h += `<td class="${cls}">${f(v, 0)}</td>`; }); h += "</tr>"; });
      host.innerHTML = h + "</table>";
      const nb = [G[0][1], G[2][1], G[1][0], G[1][2]], avg = nb.reduce((s, v) => s + v, 0) / 4, c = G[1][1], lap = 4 * (avg - c);
      $("lsOut").innerHTML = `${p.name}, spacing h = 1. Four neighbors (blue): ${nb.map((v) => f(v, 0)).join(", ")}; their average ${f(avg, 2)}; center ${f(c, 0)}.<br>∇²f ≈ (4/h²)(average − center) = 4 × (${f(avg, 2)} − ${f(c, 0)}) = <b>${f(lap, 2)}</b>` +
        (p.exact !== undefined ? ` (exact: ${p.exact})` : ". Negative: the spot is hotter than its surroundings, so the heat equation ∂T/∂t = α∇²T makes it cool.");
    }
    pills("ls", (k) => { key = k; draw(); });
    draw();
  })();
})();
