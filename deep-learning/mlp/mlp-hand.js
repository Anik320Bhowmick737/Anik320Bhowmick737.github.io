/* =========================================================
   MLP: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 12, t: 40, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }, extra);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }

  /* =========================================================
     1. A FORWARD PASS, ANIMATED: 3 → 4 (ReLU) → 2 (softmax)
  ========================================================= */
  (function () {
    if (!$("fpSvg")) return;
    const x = [1.0, 2.0, 0.5];
    const W1 = [[0.2, -0.5, 0.1], [0.6, 0.3, -0.4], [-0.3, 0.8, 0.5], [0.4, 0.1, 0.9]], b1 = [0.1, -0.2, 0.0, 0.3];
    const W2 = [[0.5, -0.6, 0.3, 0.2], [-0.4, 0.7, 0.1, 0.5]], b2 = [0.0, 0.1];
    const z1 = W1.map((r, j) => r.reduce((s, w, i) => s + w * x[i], b1[j])), h1 = z1.map((z) => Math.max(0, z));
    const z2 = W2.map((r, k) => r.reduce((s, w, j) => s + w * h1[j], b2[k])), ex = z2.map(Math.exp), Z = ex[0] + ex[1], p = ex.map((e) => e / Z);
    const LX = [110, 380, 650], Y0 = [110, 180, 250], Y1 = [75, 145, 215, 285], Y2 = [145, 215];
    const f = (v) => (Math.abs(v) < 0.005 ? "0" : v.toFixed(2));
    let st = 0, prog = 1, raf = null, playing = false;
    function draw() {
      const t = PT(), svg = $("fpSvg"); svg.innerHTML = "";
      const edge = (xa, ya, xb, yb, w, hot) => el(svg, "line", { x1: xa + 26, y1: ya, x2: xb - 26, y2: yb, stroke: w > 0 ? "#38bdf8" : "#f472b6", "stroke-width": 0.8 + 3 * Math.abs(w), opacity: hot ? 0.85 : 0.3 });
      W1.forEach((r, j) => r.forEach((w, i) => edge(LX[0], Y0[i], LX[1], Y1[j], w, st === 1)));
      W2.forEach((r, k) => r.forEach((w, j) => edge(LX[1], Y1[j], LX[2], Y2[k], w, st === 3)));
      // moving dots
      const dots = (ys, yd, W, src, L) => { if (prog >= 1) return; W.forEach((r, j) => r.forEach((w, i) => { if (Math.abs(src[i]) < 1e-9) return; const xa = LX[L] + 26, xb = LX[L + 1] - 26; el(svg, "circle", { cx: xa + (xb - xa) * prog, cy: ys[i] + (yd[j] - ys[i]) * prog, r: 4.5, fill: "#facc15" }); })); };
      if (st === 1) dots(Y0, Y1, W1, x, 0);
      if (st === 3) dots(Y1, Y2, W2, h1, 1);
      const node = (cx, cy, top, bottom, fill, stroke) => {
        el(svg, "circle", { cx, cy, r: 26, fill, stroke, "stroke-width": 2 });
        el(svg, "text", { x: cx, y: cy + (bottom ? -2 : 5), fill: t.fg, "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, top);
        if (bottom) el(svg, "text", { x: cx, y: cy + 13, fill: t.zero, "font-size": 10, "text-anchor": "middle" }, bottom);
      };
      x.forEach((v, i) => { node(LX[0], Y0[i], f(v), "", "rgba(250,204,21,0.25)", "#facc15"); el(svg, "text", { x: LX[0] - 38, y: Y0[i] + 5, fill: t.fg, "font-size": 14, "text-anchor": "end" }, `x${"₁₂₃"[i]}`); });
      Y1.forEach((y, j) => {
        const done1 = st >= 2 || (st === 1 && prog >= 1), dead = st >= 2 && h1[j] === 0;
        node(LX[1], y, st >= 2 ? f(h1[j]) : done1 ? f(z1[j]) : "", st >= 2 ? `z = ${f(z1[j])}` : done1 ? "z" : "", dead ? "rgba(148,163,184,0.15)" : "rgba(56,189,248,0.2)", dead ? t.zero : "#38bdf8");
        el(svg, "text", { x: LX[1], y: y - 32, fill: t.zero, "font-size": 11, "text-anchor": "middle" }, `h${"₁₂₃₄"[j]}`);
      });
      Y2.forEach((y, k) => {
        const done2 = st >= 4 || (st === 3 && prog >= 1);
        node(LX[2], y, st >= 4 ? p[k].toFixed(3) : done2 ? f(z2[k]) : "", st >= 4 ? `z = ${f(z2[k])}` : done2 ? "z" : "", st >= 4 ? `rgba(74,222,128,${0.15 + 0.6 * p[k]})` : "rgba(167,139,250,0.2)", st >= 4 ? "#4ade80" : "#a78bfa");
        el(svg, "text", { x: LX[2] + 38, y: y + 5, fill: t.fg, "font-size": 14 }, `class ${k + 1}`);
      });
      [["input x", LX[0]], ["hidden layer (ReLU)", LX[1]], ["output (softmax)", LX[2]]].forEach(([s, cx]) => el(svg, "text", { x: cx, y: 340, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, s));
      el(svg, "text", { x: (LX[0] + LX[1]) / 2, y: 22, fill: t.zero, "font-size": 13, "text-anchor": "middle" }, "W⁽¹⁾: 4×3, b⁽¹⁾: 4");
      el(svg, "text", { x: (LX[1] + LX[2]) / 2, y: 22, fill: t.zero, "font-size": 13, "text-anchor": "middle" }, "W⁽²⁾: 2×4, b⁽²⁾: 2");
      const row = (r, v, b, name) => `${name} = ${r.map((w, i) => `(${w})(${f(v[i])})`).join(" + ")} + (${b}) = ${f(r.reduce((s, w, i) => s + w * v[i], b))}`;
      const S = [
        ["The input", `x = (${x.join(", ")}): three numbers describing one example. Nothing computed yet.`],
        ["1. Weighted sums into the hidden layer: z⁽¹⁾ = W⁽¹⁾x + b⁽¹⁾", W1.map((r, j) => row(r, x, b1[j], `z${"₁₂₃₄"[j]}`)).join("<br>")],
        ["2. ReLU: keep positives, zero out negatives", z1.map((z, j) => `h${"₁₂₃₄"[j]} = max(0, ${f(z)}) = ${f(h1[j])}`).join("<br>") + `<br>Unit 1 is switched off for this input: its value and all its outgoing edges contribute nothing.`],
        ["3. Weighted sums into the output: z⁽²⁾ = W⁽²⁾h + b⁽²⁾", W2.map((r, k) => row(r, h1, b2[k], `z${"₁₂"[k]}`)).join("<br>") + `<br>(These are the logits.)`],
        ["4. Softmax: logits to probabilities", `e^${f(z2[0])} = ${ex[0].toFixed(3)}, e^${f(z2[1])} = ${ex[1].toFixed(3)}, sum ${Z.toFixed(3)}<br>P(class 1) = ${ex[0].toFixed(3)} / ${Z.toFixed(3)} = <b>${p[0].toFixed(3)}</b>, P(class 2) = <b>${p[1].toFixed(3)}</b>.<br>The whole network: 3 → 4 → 2, with 4×3 + 4 + 2×4 + 2 = 26 parameters, and one forward pass = two matrix–vector products and two element-wise functions.`],
      ];
      $("fpPanel").innerHTML = `<h4>${S[st][0]}</h4><div class="mono">${S[st][1]}</div>`;
      $("fpPrev").disabled = st === 0; $("fpNext").disabled = st === 4;
    }
    function go(n, then) {
      cancelAnimationFrame(raf); st = Math.max(0, Math.min(4, n));
      if (st === 1 || st === 3) { const t0 = performance.now(); prog = 0; const fr = (now) => { prog = Math.min(1, (now - t0) / 1300); draw(); if (prog < 1) raf = requestAnimationFrame(fr); else if (then) then(); }; raf = requestAnimationFrame(fr); }
      else { prog = 1; draw(); if (then) then(); }
    }
    function play() {
      if (playing) return; playing = true; $("fpPlay").textContent = "playing…";
      const chain = (n) => go(n, () => { if (n < 4) setTimeout(() => chain(n + 1), 900); else { playing = false; $("fpPlay").textContent = "↺ Play again"; } });
      chain(0);
    }
    $("fpPlay").addEventListener("click", play);
    $("fpNext").addEventListener("click", () => { if (!playing) go(st + 1); });
    $("fpPrev").addEventListener("click", () => { if (!playing) go(st - 1); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. A SHALLOW RELU NETWORK = A SUM OF HINGES
  ========================================================= */
  (function () {
    if (!$("hgSum")) return;
    const XS = Array.from({ length: 201 }, (_, i) => i / 100), K = [0.3, 1.0, 1.6];
    const H = [(x) => Math.max(0, x - 0.3), (x) => Math.max(0, x - 1), (x) => Math.max(0, 1.6 - x)], COL = ["#38bdf8", "#f472b6", "#a78bfa"];
    function draw() {
      const t = PT(), P = [0, 1, 2, 3].map((i) => +$("hgP" + i).value);
      [0, 1, 2, 3].forEach((i) => ($("hgP" + i + "v").textContent = P[i].toFixed(1)));
      const y = XS.map((x) => P[0] + H.reduce((s, h, i) => s + P[i + 1] * h(x), 0));
      const tr = [];
      H.forEach((h, i) => {
        tr.push({ x: XS, y: XS.map(h), mode: "lines", line: { color: COL[i], width: 2.5 }, name: `h${"₁₂₃"[i]}` });
        tr.push({ x: XS, y: XS.map((x) => P[i + 1] * h(x)), mode: "lines", line: { color: COL[i], width: 2, dash: "dash" }, name: `φ${"₁₂₃"[i]}·h${"₁₂₃"[i]}`, showlegend: true });
      });
      Plotly.react("hgUnits", tr, lay(t, { margin: { l: 44, r: 10, t: 70, b: 44 }, xaxis: { title: "input x", gridcolor: t.grid }, yaxis: { range: [-3.5, 3.5], gridcolor: t.grid }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom", font: { size: 11 } } }), cfg);
      const ky = K.map((k) => P[0] + H.reduce((s, h, i) => s + P[i + 1] * h(k), 0));
      Plotly.react("hgSum", [
        { x: XS, y, mode: "lines", line: { color: "#4ade80", width: 4 }, name: "output y" },
        { x: K, y: ky, mode: "markers", marker: { size: 11, color: "#f59e0b", symbol: "diamond" }, name: "corners (hinges)" },
      ], lay(t, { margin: { l: 44, r: 10, t: 70, b: 44 }, xaxis: { title: "input x", gridcolor: t.grid }, yaxis: { range: [-3.5, 3.5], gridcolor: t.grid } }), cfg);
      const slope = (x) => H.reduce((s, h, i) => s + P[i + 1] * ((h(x + 1e-6) - h(x)) / 1e-6), 0);
      const mids = [0.15, 0.65, 1.3, 1.8];
      $("hgOut").textContent = `Slopes of the four pieces, left to right: ${mids.map((m) => slope(m).toFixed(1)).join(", ")}. ` +
        `Each slope is the sum of the output weights of the units that are "on" in that piece: e.g. between 0.3 and 1, units 1 and 3 are on, so the slope is φ₁·1 + φ₃·(−1) = ${P[1].toFixed(1)} − ${P[3].toFixed(1)} = ${(P[1] - P[3]).toFixed(1)}.`;
    }
    [0, 1, 2, 3].forEach((i) => $("hgP" + i).addEventListener("input", draw));
    window.onRetheme.push(draw); draw();
  })();
})();
