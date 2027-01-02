/* =========================================================
   LOSSES: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 36, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }, extra);

  /* =========================================================
     1. THE LIKELIHOOD OF REGRESSION DATA UNDER A LINE + BELL CURVES
  ========================================================= */
  (function () {
    if (!$("lkPlot")) return;
    const X = [0.3, 0.8, 1.4, 1.9, 2.5, 3.0, 3.6, 4.1], Y = [1.1, 1.9, 2.0, 2.7, 2.9, 3.6, 3.7, 4.5], N = X.length, W = 0.3;
    const mx = X.reduce((a, b) => a + b) / N, my = Y.reduce((a, b) => a + b) / N;
    const AF = X.reduce((s, x, i) => s + (x - mx) * (Y[i] - my), 0) / X.reduce((s, x) => s + (x - mx) ** 2, 0), BF = my - AF * mx;
    const pdf = (y, m, s) => Math.exp(-((y - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
    function draw() {
      const t = PT(), a = +$("lkA").value, b = +$("lkB").value, s = +$("lkS").value;
      $("lkAv").textContent = a.toFixed(2); $("lkBv").textContent = b.toFixed(2); $("lkSv").textContent = s.toFixed(2);
      const tr = [{ x: [-0.2, 4.8], y: [a * -0.2 + b, a * 4.8 + b], mode: "lines", line: { color: "#4ade80", width: 3 }, name: "prediction μ(x) = ax + b" }];
      const bx = [], by = [], tx = [], ty = [];
      X.forEach((x, i) => {
        const m = a * x + b;
        for (let k = 0; k <= 60; k++) { const yy = m - 3 * s + (6 * s * k) / 60; bx.push(x + W * pdf(yy, m, s)); by.push(yy); }
        bx.push(null); by.push(null);
        tx.push(x, x + W * pdf(Y[i], m, s), null); ty.push(Y[i], Y[i], null);
      });
      tr.push({ x: bx, y: by, mode: "lines", line: { color: "#38bdf8", width: 1.5 }, name: "bell curve p(y | x)", hoverinfo: "skip" });
      tr.push({ x: tx, y: ty, mode: "lines", line: { color: "#f59e0b", width: 4 }, name: "likelihood of the real y", hoverinfo: "skip" });
      tr.push({ x: X, y: Y, mode: "markers", marker: { size: 9, color: t.fg }, name: "training points" });
      Plotly.react("lkPlot", tr, lay(t, { margin: { l: 50, r: 12, t: 60, b: 46 }, xaxis: { title: "x", range: [-0.2, 4.9], gridcolor: t.grid }, yaxis: { title: "y", range: [-0.5, 6.5], gridcolor: t.grid } }), cfg);
      const res = X.map((x, i) => Y[i] - (a * x + b)), sse = res.reduce((q, r) => q + r * r, 0);
      const like = X.map((x, i) => pdf(Y[i], a * x + b, s)), nll = like.reduce((q, l) => q - Math.log(l), 0), cst = (N / 2) * Math.log(2 * Math.PI * s * s);
      $("lkOut").textContent = `Likelihoods of the 8 points: ${like.map((l) => l.toFixed(2)).join(", ")}. NLL = −Σ ln(likelihood) = ${nll.toFixed(3)}. ` +
        `Sum of squared errors = ${sse.toFixed(3)}, and indeed NLL = SSE/(2σ²) + (N/2)·ln(2πσ²) = ${(sse / (2 * s * s)).toFixed(3)} + ${cst.toFixed(3)}. ` +
        `For any fixed σ, the line with the lowest NLL is the line with the lowest squared error` + (Math.abs(a - AF) < 0.03 && Math.abs(b - BF) < 0.03 ? `, which is this one. The best σ for it is √(SSE/N) = ${Math.sqrt(sse / N).toFixed(2)}.` : `: slope ${AF.toFixed(2)}, intercept ${BF.toFixed(2)}.`);
    }
    ["lkA", "lkB", "lkS"].forEach((id) => $(id).addEventListener("input", draw));
    $("lkFit").addEventListener("click", () => { $("lkA").value = AF.toFixed(2); $("lkB").value = BF.toFixed(2); draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. BCE VS MSE GRADIENTS, BY HAND
  ========================================================= */
  (function () {
    if (!$("bcTab")) return;
    const sig = (z) => 1 / (1 + Math.exp(-z));
    $("bcTab").innerHTML = [2.2, 0, -2.2, -6].map((z) => {
      const p = sig(z);
      return `<tr><td class="mono">${z}</td><td class="mono">${p.toFixed(4)}</td><td class="mono">${(-Math.log(p)).toFixed(3)}</td><td class="mono">${(p - 1).toFixed(4)}</td><td class="mono">${((p - 1) * p * (1 - p)).toFixed(4)}</td></tr>`;
    }).join("");
  })();

  /* =========================================================
     3. ENTROPY, CROSS-ENTROPY AND KL
  ========================================================= */
  (function () {
    if (!$("kePlot")) return;
    const P = [0.7, 0.2, 0.1], L = ["sunny", "cloudy", "rainy"];
    function draw() {
      const t = PT(), raw = ["keQ1", "keQ2", "keQ3"].map((id) => +$(id).value), z = raw.reduce((a, b) => a + b), Q = raw.map((v) => v / z);
      ["keQ1v", "keQ2v", "keQ3v"].forEach((id, i) => ($(id).textContent = Q[i].toFixed(2)));
      const H = -P.reduce((s, p) => s + p * Math.log(p), 0), CE = -P.reduce((s, p, i) => s + p * Math.log(Q[i]), 0);
      Plotly.react("kePlot", [
        { type: "bar", x: L, y: P, name: "true p", marker: { color: t.zero }, text: P.map((v) => v.toFixed(2)), textposition: "outside" },
        { type: "bar", x: L, y: Q, name: "forecast q", marker: { color: "#38bdf8" }, text: Q.map((v) => v.toFixed(2)), textposition: "outside" },
      ], lay(t, { barmode: "group", yaxis: { title: "probability", range: [0, 1.1], gridcolor: t.grid } }), cfg);
      $("keOut").textContent = `Cross-entropy H(p, q) = −(0.7 ln ${Q[0].toFixed(2)} + 0.2 ln ${Q[1].toFixed(2)} + 0.1 ln ${Q[2].toFixed(2)}) = ${CE.toFixed(3)} = entropy ${H.toFixed(3)} + KL ${(CE - H).toFixed(3)}. ` +
        (CE - H < 0.002 ? "The forecast matches the truth: KL is 0 and the cross-entropy is as small as it can be." : "Move the sliders toward (0.70, 0.20, 0.10) to make the KL part vanish.");
    }
    ["keQ1", "keQ2", "keQ3"].forEach((id) => $(id).addEventListener("input", draw));
    window.onRetheme.push(draw); draw();
  })();
})();
