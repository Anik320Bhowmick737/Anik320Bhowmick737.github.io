/* =========================================================
   kNN: classification by hand on 7 flights
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(p, tag, a, txt) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; p.appendChild(e); return e; }
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  const svg = $("khSvg"); if (!svg) return;
  const P = [["A", 0.5, 1.0, 1], ["B", 1.5, 0.5, 1], ["C", -0.4, 0.2, 0], ["D", 1.2, -0.9, 0], ["E", 2.0, 2.0, 1], ["F", -1.0, 1.5, 0], ["G", 0.1, -0.6, 0]];
  const Q = [0.6, 0.1];
  const D = P.map((p) => ({ n: p[0], x: p[1], y: p[2], c: p[3], d: Math.hypot(p[1] - Q[0], p[2] - Q[1]) })).sort((a, b) => a.d - b.d);
  let k = 3;
  function draw() {
    svg.innerHTML = ""; const c = fg();
    const ox = 170, oy = 200, s = 70, T = (x, y) => [ox + x * s, oy - y * s];
    for (let i = -2; i <= 3; i++) { const [x] = T(i, 0); el(svg, "line", { x1: x, y1: 20, x2: x, y2: 380, stroke: c, "stroke-opacity": 0.07 }); }
    for (let j = -2; j <= 2; j++) { const [, y] = T(0, j); el(svg, "line", { x1: 20, y1: y, x2: 380, y2: y, stroke: c, "stroke-opacity": 0.07 }); }
    const [qx, qy] = T(...Q), R = D[k - 1].d * s;
    el(svg, "circle", { cx: qx, cy: qy, r: R, fill: "rgba(245,158,11,0.08)", stroke: "#f59e0b", "stroke-dasharray": "5 4" });
    D.forEach((p, i) => { const [x, y] = T(p.x, p.y); if (i < k) el(svg, "line", { x1: qx, y1: qy, x2: x, y2: y, stroke: "#f59e0b", "stroke-width": 1.5 }); });
    D.forEach((p) => { const [x, y] = T(p.x, p.y); el(svg, "circle", { cx: x, cy: y, r: 9, fill: p.c ? "#f87171" : "#38bdf8" }); el(svg, "text", { x: x + 12, y: y - 8, "font-size": 13, "font-weight": 700, fill: c }, p.n); });
    el(svg, "path", { d: `M${qx},${qy - 11} L${qx + 3},${qy - 3} L${qx + 11},${qy - 3} L${qx + 4},${qy + 2} L${qx + 7},${qy + 10} L${qx},${qy + 5} L${qx - 7},${qy + 10} L${qx - 4},${qy + 2} L${qx - 11},${qy - 3} L${qx - 3},${qy - 3} Z`, fill: "#f59e0b" });
    el(svg, "text", { x: 20, y: 396, "font-size": 11, fill: c, opacity: 0.8 }, "congestion (standardized) →   red: delayed, blue: on time");
    let h = `<table class="data-table"><thead><tr><th>rank</th><th>flight</th><th>(congestion, wind)</th><th>distance to the star</th><th>label</th></tr></thead><tbody>`;
    D.forEach((p, i) => { h += `<tr class="${i < k ? "best" : ""}"><td>${i + 1}</td><td>${p.n}</td><td class="mono">(${p.x}, ${p.y})</td><td class="mono">√((${p.x} − 0.6)² + (${p.y} − 0.1)²) = ${p.d.toFixed(3)}</td><td>${p.c ? "delayed" : "on time"}</td></tr>`; });
    $("khTab").innerHTML = h + "</tbody></table>";
    const nd = D.slice(0, k).filter((p) => p.c).length;
    $("khOut").innerHTML = `k = ${k}: ${nd} of the ${k} nearest were delayed, so \\(\\hat P(\\text{delayed}) = ${nd}/${k} = ${(nd / k).toFixed(2)}\\) and the vote says <b>${nd / k > 0.5 ? "delayed" : "on time"}</b>.`;
    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([$("khOut")]).catch(() => {});
  }
  const bs = [...document.querySelectorAll("[data-khk]")];
  bs.forEach((b) => b.addEventListener("click", () => { bs.forEach((x) => x.classList.toggle("active", x === b)); k = +b.dataset.khk; draw(); }));
  (window.onRetheme = window.onRetheme || []).push(draw);
  draw();
})();
