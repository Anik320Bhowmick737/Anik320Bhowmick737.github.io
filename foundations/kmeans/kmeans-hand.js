/* =========================================================
   K-MEANS: Lloyd's algorithm by hand on 7 points
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(p, tag, a, txt) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; p.appendChild(e); return e; }
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  const svg = $("lhSvg"); if (!svg) return;
  const P = [[1, 1], [1.5, 2], [3, 3.9], [5, 7], [3.5, 5], [4.5, 5], [3.5, 4.5]], N = "ABCDEFG", COL = ["#38bdf8", "#f472b6"];
  const d2 = (p, m) => (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2;
  // precompute the sequence of states
  const S = []; let M = [[1, 1], [5, 7]], A = null;
  S.push({ M: M.map((m) => m.slice()), A: null, kind: "start" });
  for (let it = 0; it < 3; it++) {
    const nA = P.map((p) => (d2(p, M[0]) <= d2(p, M[1]) ? 0 : 1));
    const changed = A ? nA.filter((v, i) => v !== A[i]).length : 7;
    A = nA; S.push({ M: M.map((m) => m.slice()), A: A.slice(), kind: "assign", changed });
    if (it > 0 && changed === 0) break;
    const nM = [0, 1].map((k) => { const pts = P.filter((_, i) => A[i] === k); return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]; });
    S.push({ M: nM.map((m) => m.slice()), A: A.slice(), kind: "update", prev: M.map((m) => m.slice()) });
    M = nM;
  }
  const W = (st) => st.A ? P.reduce((s, p, i) => s + d2(p, st.M[st.A[i]]), 0) : null;
  let k = 0;
  const f3 = (v) => (+v.toFixed(3)).toString();
  function draw() {
    svg.innerHTML = ""; const c = fg(), st = S[k];
    const ox = 40, oy = 340, s = 46, T = (x, y) => [ox + x * s, oy - y * s];
    for (let i = 0; i <= 6; i++) { const [x] = T(i, 0); el(svg, "line", { x1: x, y1: oy, x2: x, y2: oy - 7 * s, stroke: c, "stroke-opacity": 0.08 }); el(svg, "text", { x, y: oy + 16, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.7 }, i); }
    for (let j = 0; j <= 7; j++) { const [, y] = T(0, j); el(svg, "line", { x1: ox, y1: y, x2: ox + 6 * s, y2: y, stroke: c, "stroke-opacity": 0.08 }); el(svg, "text", { x: ox - 8, y: y + 4, "text-anchor": "end", "font-size": 11, fill: c, opacity: 0.7 }, j); }
    if (st.A) { // boundary: perpendicular bisector of the two centroids
      const [m0, m1] = st.M, mx = (m0[0] + m1[0]) / 2, my = (m0[1] + m1[1]) / 2, dx = m1[0] - m0[0], dy = m1[1] - m0[1];
      const L = 12, [ax, ay] = T(mx - L * dy, my + L * dx), [bx, by] = T(mx + L * dy, my - L * dx);
      el(svg, "clipPath", { id: "lhClip" }); svg.lastChild.appendChild(document.createElementNS(NS, "rect")); const r = svg.lastChild.lastChild; r.setAttribute("x", ox); r.setAttribute("y", oy - 7 * s); r.setAttribute("width", 6 * s); r.setAttribute("height", 7 * s);
      el(svg, "line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: "#a78bfa", "stroke-width": 2, "stroke-dasharray": "6 4", "clip-path": "url(#lhClip)" });
    }
    P.forEach((p, i) => { const [x, y] = T(...p); el(svg, "circle", { cx: x, cy: y, r: 8, fill: st.A ? COL[st.A[i]] : "#94a3b8" }); el(svg, "text", { x: x + 10, y: y - 8, "font-size": 12, "font-weight": 700, fill: c }, N[i]); });
    if (st.prev) st.prev.forEach((m, j) => { const [x1, y1] = T(...m), [x2, y2] = T(...st.M[j]); el(svg, "line", { x1, y1, x2, y2, stroke: COL[j], "stroke-width": 2, "stroke-dasharray": "3 3" }); });
    st.M.forEach((m, j) => { const [x, y] = T(...m); el(svg, "path", { d: `M${x - 9},${y - 9} L${x + 9},${y + 9} M${x - 9},${y + 9} L${x + 9},${y - 9}`, stroke: COL[j], "stroke-width": 4 }); });
    let t = "";
    if (st.kind === "start") t = "<b>Start.</b> K = 2, with the centroids placed on points A (1, 1) and D (5, 7).";
    else if (st.kind === "assign") {
      const rows = P.map((p, i) => `${N[i]}: ${f3(d2(p, st.M[0]))} vs ${f3(d2(p, st.M[1]))} → ${st.A[i] + 1}`).join("; ");
      t = `<b>Assign.</b> Squared distance to centroid 1 vs centroid 2 — ${rows}. ${st.changed === 0 ? "No point changed cluster: <b>stop</b>." : k > 1 ? `${st.changed} point changed cluster (C moved to cluster 2).` : ""} W = <b>${f3(W(st))}</b>.`;
    } else {
      t = `<b>Update.</b> Each centroid moves to the mean of its points: cluster 1 → (${f3(st.M[0][0])}, ${f3(st.M[0][1])}), cluster 2 → (${f3(st.M[1][0])}, ${f3(st.M[1][1])}). W drops to <b>${f3(W(st))}</b>.`;
    }
    $("lhTxt").innerHTML = t;
    $("lhStep").textContent = k < S.length - 1 ? "Next step ▶" : "↺ Start again";
  }
  $("lhStep").addEventListener("click", () => { k = k < S.length - 1 ? k + 1 : 0; draw(); });
  (window.onRetheme = window.onRetheme || []).push(draw);
  draw();
})();
