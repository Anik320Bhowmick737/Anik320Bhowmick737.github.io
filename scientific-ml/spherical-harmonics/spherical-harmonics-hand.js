/* =========================================================
   SPHERICAL HARMONICS: worked-by-hand figures
   Needs js/theme.js (PT), js/article.js (onRetheme), Plotly
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 52, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.22 } }, extra);
  const cfg = { displayModeBar: false, responsive: true };
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6", amber: "#f59e0b" };
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  const redraws = [];
  window.onRetheme = window.onRetheme || [];
  window.onRetheme.push(() => redraws.forEach((f) => f()));
  function pills(attr, fn) { const bs = [...document.querySelectorAll(`[data-${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { bs.forEach((x) => x.classList.toggle("active", x === b)); fn(b.dataset[attr]); })); }
  const f = (v, d) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : (v < 0 ? "−" : "") + Math.abs(v).toFixed(d));

  /* =========================================================
     1. LEGENDRE SERIES: TERMINATES ONLY FOR WHOLE l
  ========================================================= */
  (function () {
    const sl = $("lgL"); if (!sl) return;
    let par = 0; // 0: even series (a0 = 1), 1: odd series (a1 = 1)
    function coeffs(l, K) {
      const lam = l * (l + 1), a = new Array(K + 2).fill(0);
      a[par] = 1;
      for (let k = par; k + 2 <= K; k += 2) a[k + 2] = ((k * (k + 1) - lam) / ((k + 1) * (k + 2))) * a[k];
      return a;
    }
    function solve(l) { // integrate the Legendre equation from x = 0 toward the pole, in u = −ln(1 − x)
      const lam = l * (l + 1), du = 0.01, U = 16.2;
      let y = par ? 0 : 1, yp = par ? 1 : 0, u = 0;
      const rhs = (u, y, yp) => { const x = 1 - Math.exp(-u), w = 1 - x; return [w * yp, (w * (2 * x * yp - lam * y)) / (1 - x * x)]; };
      const X = [], Y = [];
      for (let n = 0; u < U; n++) {
        if (n % 5 === 0) { X.push(Math.exp(-u)); Y.push(y); }
        const k1 = rhs(u, y, yp), k2 = rhs(u + du / 2, y + (du / 2) * k1[0], yp + (du / 2) * k1[1]), k3 = rhs(u + du / 2, y + (du / 2) * k2[0], yp + (du / 2) * k2[1]), k4 = rhs(u + du, y + du * k3[0], yp + du * k3[1]);
        y += (du / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); yp += (du / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); u += du;
      }
      return [X, Y];
    }
    function draw() {
      const l = +sl.value, t = PT(); $("lgLv").textContent = l.toFixed(2);
      const a = coeffs(l, 12);
      const [X, Y] = solve(l);
      const tr = [];
      const lo = Math.floor(l), wholes = [];
      for (let w = Math.max(0, lo - 1); w <= lo + 2; w++) if (w % 2 === par && Math.abs(w - l) > 1e-6) wholes.push(w);
      wholes.slice(0, 2).forEach((w) => { const [Xw, Yw] = solve(w); tr.push({ x: Xw, y: Yw, mode: "lines", line: { color: C.green, width: 1.5, dash: "dash" }, name: `l = ${w} (whole number)` }); });
      tr.push({ x: X, y: Y, mode: "lines", line: { color: C.blue, width: 3 }, name: `l = ${l.toFixed(2)}` });
      Plotly.react("lgPlot", tr, lay(t, { xaxis: { title: "distance to the north pole, 1 − x   (log scale)", type: "log", autorange: "reversed", gridcolor: t.grid, exponentformat: "power" }, yaxis: { title: "y", gridcolor: t.grid, range: [-8, 8] } }), cfg);
      let nz = []; for (let k = 0; k <= 12; k++) if (Math.abs(a[k]) > 1e-12) nz.push(`${f(a[k], 4)}${k ? (k === 1 ? "x" : `x<sup>${k}</sup>`) : ""}`);
      const stops = Math.abs(l - Math.round(l)) < 1e-6 && Math.round(l) % 2 === par;
      const yEnd = Y[Y.length - 1];
      $("lgOut").innerHTML = `l = ${l.toFixed(2)}, l(l+1) = ${(l * (l + 1)).toFixed(3)}. Series: y = ${nz.slice(0, 4).join(" + ").replace(/\+ −/g, "− ")}${nz.length > 4 ? " + …" : ""}. ` +
        (stops ? `<b>The series stops</b>: y is a polynomial and settles to ${f(yEnd, 3)} at the pole.` : `The terms never stop, and y keeps growing as the pole gets closer (${f(yEnd, 2)} at 1 − x = 10<sup>−7</sup>, and without limit beyond): a straight line on this log axis, like log(1 − x).`);
    }
    sl.addEventListener("input", draw);
    pills("lgp", (v) => { par = +v; draw(); });
    redraws.push(draw); draw();
  })();

  /* =========================================================
     2. ROTATING AN l = 1 FEATURE VECTOR
  ========================================================= */
  (function () {
    const svg = $("r1Svg"); if (!svg) return;
    const sl = $("r1A");
    function draw() {
      const deg = +sl.value, a = (deg * Math.PI) / 180, c = fg();
      $("r1Av").textContent = `${deg}°`;
      // rotate p_z about y by angle a: z axis tilts toward x: (x, y, z) = (sin a, 0, cos a)
      const v = [Math.sin(a), 0, Math.cos(a)];
      svg.innerHTML = "";
      const cx = 160, cy = 170, R = 120;
      el(svg, "circle", { cx, cy, r: R, fill: "none", stroke: c, "stroke-opacity": 0.25 });
      el(svg, "line", { x1: cx - R - 10, y1: cy, x2: cx + R + 10, y2: cy, stroke: c, "stroke-opacity": 0.4 });
      el(svg, "line", { x1: cx, y1: cy + R + 10, x2: cx, y2: cy - R - 10, stroke: c, "stroke-opacity": 0.4 });
      el(svg, "text", { x: cx + R + 14, y: cy + 4, "font-size": 13, fill: c }, "x");
      el(svg, "text", { x: cx - 4, y: cy - R - 16, "font-size": 13, fill: c }, "z");
      // lobes of the rotated p orbital
      const lobe = (s, col) => { const ex = cx + s * 80 * v[0], ey = cy - s * 80 * v[2]; el(svg, "ellipse", { cx: (cx + ex) / 2 + s * 4 * v[0], cy: (cy + ey) / 2 - s * 4 * v[2], rx: 46, ry: 26, fill: col, "fill-opacity": 0.55, transform: `rotate(${-90 + deg} ${(cx + ex) / 2 + s * 4 * v[0]} ${(cy + ey) / 2 - s * 4 * v[2]})` }); };
      lobe(1, "#f87171"); lobe(-1, "#38bdf8");
      el(svg, "text", { x: 20, y: 24, "font-size": 13, fill: c }, "the p orbital, viewed along y");
      // bars
      const X0 = 400, names = ["p_x (∝ x)", "p_y (∝ y)", "p_z (∝ z)"];
      el(svg, "text", { x: X0, y: 40, "font-size": 13, "font-weight": 700, fill: c }, "its three l = 1 coefficients");
      v.forEach((val, i) => {
        const y = 70 + i * 62;
        el(svg, "text", { x: X0, y: y + 18, "font-size": 13, fill: c }, names[i]);
        el(svg, "line", { x1: X0 + 170, y1: y + 4, x2: X0 + 170, y2: y + 30, stroke: c, "stroke-opacity": 0.4 });
        el(svg, "rect", { x: val >= 0 ? X0 + 170 : X0 + 170 + 150 * val, y: y + 6, width: Math.abs(150 * val), height: 22, rx: 4, fill: val >= 0 ? "#f87171" : "#38bdf8", "fill-opacity": 0.75 });
        el(svg, "text", { x: X0 + 330, y: y + 22, "font-size": 13, "text-anchor": "end", fill: c }, f(val, 3));
      });
      el(svg, "text", { x: X0, y: 270, "font-size": 13, fill: c }, `sum of squares: ${f(v[0] ** 2, 3)} + 0 + ${f(v[2] ** 2, 3)} = ${(v[0] ** 2 + v[2] ** 2).toFixed(3)}`);
      el(svg, "text", { x: X0, y: 292, "font-size": 12, fill: c, opacity: 0.8 }, `(sin ${deg}°, 0, cos ${deg}°): the rotation matrix applied to (0, 0, 1)`);
    }
    sl.addEventListener("input", draw); redraws.push(draw); draw();
  })();

  /* =========================================================
     3. HYDROGEN SPECTRAL LINES
  ========================================================= */
  (function () {
    if (!$("hsOut")) return;
    let lo = 2, hi = 3;
    function wl2rgb(w) {
      let r = 0, g = 0, b = 0;
      if (w >= 380 && w < 440) { r = (440 - w) / 60; b = 1; } else if (w < 490) { g = (w - 440) / 50; b = 1; } else if (w < 510) { g = 1; b = (510 - w) / 20; } else if (w < 580) { r = (w - 510) / 70; g = 1; } else if (w < 645) { r = 1; g = (645 - w) / 65; } else if (w <= 750) { r = 1; }
      return `rgb(${Math.round(255 * r)},${Math.round(255 * g)},${Math.round(255 * b)})`;
    }
    function draw() {
      const sw = $("hsSw"), out = $("hsOut");
      if (hi <= lo) { out.innerHTML = `The upper level must be above the lower one (pick n<sub>upper</sub> > ${lo}).`; sw.style.background = "transparent"; sw.textContent = ""; return; }
      const dE = 13.6057 * (1 / (lo * lo) - 1 / (hi * hi)), lam = 1239.84 / dE, vis = lam >= 380 && lam <= 750;
      out.innerHTML = `n = ${hi} → n = ${lo}: ΔE = 13.6 × (1/${lo * lo} − 1/${hi * hi}) = <b>${dE.toFixed(3)} eV</b>; wavelength 1240 / ${dE.toFixed(3)} = <b>${lam.toFixed(1)} nm</b> ` + (vis ? "(visible)" : lam < 380 ? "(ultraviolet)" : "(infrared)") +
        `. ${lo === 1 ? "Lines ending on n = 1 form the Lyman series." : lo === 2 ? "Lines ending on n = 2 form the Balmer series, the visible ones." : lo === 3 ? "Lines ending on n = 3 form the Paschen series." : ""}`;
      sw.style.background = vis ? wl2rgb(lam) : "repeating-linear-gradient(45deg, rgba(148,163,184,.25) 0 8px, transparent 8px 16px)";
      sw.textContent = vis ? "" : lam < 380 ? "UV" : "IR";
    }
    pills("hsl", (v) => { lo = +v; draw(); });
    pills("hsh", (v) => { hi = +v; draw(); });
    draw();
  })();
})();
