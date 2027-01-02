/* =========================================================
   DISCRIMINANT ANALYSIS: LDA worked by hand on 8 flights
   Needs js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(p, tag, a, txt) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; p.appendChild(e); return e; }
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  window.onRetheme = window.onRetheme || [];

  const X0 = [[2, 1], [3, 2], [4, 2], [3, 3]], X1 = [[3, 5], [4, 7], [5, 6], [4, 6]];
  const m0 = [3, 2], m1 = [4, 6], Q = [4, 4];
  const STEPS = [
    ["The data.", "Four on-time flights (blue) and four delayed ones (red), each described by two features: wind (in units of 10 km/h) and the number of aircraft queued ahead for departure. Equal priors, π₀ = π₁ = ½. A new flight (orange) has wind 4 and queue 4."],
    ["1. Class means.", "On-time: ((2+3+4+3)/4, (1+2+2+3)/4) = (3, 2). Delayed: ((3+4+5+4)/4, (5+7+6+6)/4) = (4, 6)."],
    ["2. Scatter inside each class.", "Subtract each class's mean and add up the outer products (x − μ)(x − μ)ᵀ. On-time deviations: (−1,−1), (0,0), (1,0), (0,1), giving [[1+0+1+0, 1+0+0+0], [1, 1+0+0+1]] = [[2, 1], [1, 2]]. The delayed deviations (−1,−1), (0,1), (1,0), (0,0) give the same [[2, 1], [1, 2]]."],
    ["3. Pooled covariance.", "Add the two scatters and divide by N − K = 8 − 2 = 6: Σ = [[4, 2], [2, 4]] / 6 = [[0.667, 0.333], [0.333, 0.667]]. Both features tend to rise together: windy hours also have long queues."],
    ["4. Invert it.", "For a 2 × 2 matrix [[a, b], [b, d]], the inverse is [[d, −b], [−b, a]] / (ad − b²). Here ad − b² = 0.444 − 0.111 = 0.333, so Σ⁻¹ = [[0.667, −0.333], [−0.333, 0.667]] / 0.333 = [[2, −1], [−1, 2]]."],
    ["5. The boundary.", "With equal priors, log-odds(delayed) = δ₁ − δ₀ = wᵀx + c with w = Σ⁻¹(μ₁ − μ₀) = [[2, −1], [−1, 2]](1, 4) = (2 − 4, −1 + 8) = (−2, 7) and c = −½(μ₁ᵀΣ⁻¹μ₁ − μ₀ᵀΣ⁻¹μ₀) = −½(56 − 14) = −21. The boundary is −2x₁ + 7x₂ = 21 (the purple line)."],
    ["6. Classify the new flight.", "At (4, 4): −2·4 + 7·4 − 21 = −1, so P(delayed) = 1/(1 + e¹) = 0.27: on time. Yet in plain distance it is nearer the delayed mean (2.00 vs 2.24). In Mahalanobis distance, (x − μ)ᵀΣ⁻¹(x − μ) = 6 to on-time and 8 to delayed. Half the difference, (8 − 6)/2 = 1, is exactly the log-odds against delayed: the queue of 4 is typical for on-time flights once you know windy hours have long queues too."],
  ];
  let k = 0;
  function draw() {
    const svg = $("ldhSvg"); svg.innerHTML = ""; const c = fg();
    const ox = 60, oy = 330, s = 38, P = (x, y) => [ox + x * s, oy - y * s];
    for (let i = 0; i <= 8; i++) { const [x] = P(i, 0); el(svg, "line", { x1: x, y1: oy, x2: x, y2: oy - 8 * s, stroke: c, "stroke-opacity": 0.08 }); el(svg, "text", { x, y: oy + 18, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.7 }, i); }
    for (let j = 0; j <= 8; j++) { const [, y] = P(0, j); el(svg, "line", { x1: ox, y1: y, x2: ox + 8 * s, y2: y, stroke: c, "stroke-opacity": 0.08 }); el(svg, "text", { x: ox - 10, y: y + 4, "text-anchor": "end", "font-size": 11, fill: c, opacity: 0.7 }, j); }
    el(svg, "text", { x: ox + 4 * s, y: oy + 40, "text-anchor": "middle", "font-size": 12, fill: c }, "wind (10 km/h)");
    el(svg, "text", { x: 16, y: oy - 4 * s, "font-size": 12, fill: c, transform: `rotate(-90 16 ${oy - 4 * s})`, "text-anchor": "middle" }, "aircraft queued ahead");
    if (k >= 5) { const [ax, ay] = P(0, 3), [bx, by] = P(8, 37 / 7); el(svg, "line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: "#a78bfa", "stroke-width": 3 }); el(svg, "text", { x: bx - 4, y: by - 8, "text-anchor": "end", "font-size": 12, fill: "#a78bfa" }, "−2x₁ + 7x₂ = 21"); }
    if (k >= 3) [m0, m1].forEach((m, i) => { const [x, y] = P(m[0], m[1]); el(svg, "ellipse", { cx: x, cy: y, rx: s * Math.sqrt(1) * 1.0, ry: s * Math.sqrt(1 / 3), transform: `rotate(-45 ${x} ${y})`, fill: "none", stroke: i ? "#f87171" : "#38bdf8", "stroke-dasharray": "4 3", "stroke-width": 1.5 }); });
    X0.forEach((p) => { const [x, y] = P(...p); el(svg, "circle", { cx: x, cy: y, r: 7, fill: "#38bdf8" }); });
    X1.forEach((p) => { const [x, y] = P(...p); el(svg, "circle", { cx: x, cy: y, r: 7, fill: "#f87171" }); });
    if (k >= 1) [m0, m1].forEach((m, i) => { const [x, y] = P(...m); el(svg, "path", { d: `M${x - 9},${y - 9} L${x + 9},${y + 9} M${x - 9},${y + 9} L${x + 9},${y - 9}`, stroke: i ? "#f87171" : "#38bdf8", "stroke-width": 3.5 }); el(svg, "text", { x: x - 18, y: y + 5, "text-anchor": "end", "font-size": 13, "font-weight": 700, fill: i ? "#f87171" : "#38bdf8" }, `μ${i ? "₁" : "₀"} = (${m.join(", ")})`); });
    { const [x, y] = P(...Q); el(svg, "rect", { x: x - 7, y: y - 7, width: 14, height: 14, fill: "#f59e0b", transform: `rotate(45 ${x} ${y})` }); }
    if (k >= 6) { const [qx, qy] = P(...Q); [m0, m1].forEach((m, i) => { const [x, y] = P(...m); el(svg, "line", { x1: qx, y1: qy, x2: x, y2: y, stroke: i ? "#f87171" : "#38bdf8", "stroke-dasharray": "3 3", "stroke-width": 1.6 }); }); }
    $("ldhTxt").innerHTML = `<b>${STEPS[k][0]}</b> ${STEPS[k][1]}`;
    $("ldhStep").textContent = k < STEPS.length - 1 ? "Next step ▶" : "↺ Start again";
  }
  window.addEventListener("DOMContentLoaded", () => {
    if (!$("ldhSvg")) return;
    $("ldhStep").addEventListener("click", () => { k = (k + 1) % STEPS.length; draw(); });
    window.onRetheme.push(draw); draw();
  });
})();
