/* =========================================================
   LOSSES & OUTPUT LAYERS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 54, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6" };
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const sig = (z) => 1 / (1 + Math.exp(-z));
  const vline = (x, col, dash) => ({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color: col, width: 2.5, dash: dash || "solid" } });

  /* =========================================================
     1. REGRESSION: MSE, MAE, Huber, and an outlier
  ========================================================= */
  (function () {
    if (!$("rgLoss")) return;
    const oS = $("rgO"), dS = $("rgD");
    const base = [1.4, 1.7, 1.8, 2.0, 2.0, 2.1, 2.3, 2.5, 2.7];
    const huber = (r, d) => (Math.abs(r) <= d ? 0.5 * r * r : d * (Math.abs(r) - 0.5 * d));
    // best constant under Huber: the loss is convex in c, so a golden-section search finds it
    function huberFit(y, d) {
      let a = Math.min(...y), b = Math.max(...y);
      const f = (c) => y.reduce((s, v) => s + huber(c - v, d), 0), g = (Math.sqrt(5) - 1) / 2;
      for (let k = 0; k < 120; k++) {
        const c1 = b - g * (b - a), c2 = a + g * (b - a);
        if (f(c1) < f(c2)) b = c2; else a = c1;
      }
      return (a + b) / 2;
    }
    const median = (y) => { const s = [...y].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    function draw() {
      const t = PT(), o = +oS.value, d = +dS.value;
      $("rgOVal").textContent = o.toFixed(1);
      $("rgDVal").textContent = d.toFixed(1);
      const rs = linspace(-5, 5, 301);
      Plotly.react("rgLoss", [
        { x: rs, y: rs.map((r) => 0.5 * r * r), mode: "lines", name: "squared ½r²", line: { color: C.red, width: 3 } },
        { x: rs, y: rs.map((r) => Math.abs(r)), mode: "lines", name: "absolute |r|", line: { color: C.blue, width: 3 } },
        { x: rs, y: rs.map((r) => huber(r, d)), mode: "lines", name: `Huber, δ = ${d.toFixed(1)}`, line: { color: t.amber, width: 3, dash: "dash" } },
      ], lay(t, { xaxis: { title: "residual r = prediction − target", gridcolor: t.grid }, yaxis: { title: "loss", range: [0, 6], gridcolor: t.grid } }), cfg);
      const y = [...base, o], mean = y.reduce((a, b) => a + b, 0) / y.length, med = median(y), hub = huberFit(y, d);
      Plotly.react("rgFit", [
        { x: base, y: base.map((_, i) => 0.3 + 0.12 * (i % 3)), mode: "markers", name: "targets", marker: { size: 11, color: t.fg, opacity: 0.85 }, hoverinfo: "x" },
        { x: [o], y: [0.42], mode: "markers", name: "outlier", marker: { size: 14, color: C.pink, symbol: "diamond" }, hoverinfo: "x" },
        { x: [mean], y: [0.9], mode: "text", text: [`mean ${mean.toFixed(2)}`], textfont: { color: C.red }, showlegend: false, hoverinfo: "skip" },
        { x: [med], y: [0.78], mode: "text", text: [`median ${med.toFixed(2)}`], textfont: { color: C.blue }, showlegend: false, hoverinfo: "skip" },
        { x: [hub], y: [0.66], mode: "text", text: [`Huber ${hub.toFixed(2)}`], textfont: { color: t.amber }, showlegend: false, hoverinfo: "skip" },
      ], lay(t, {
        showlegend: false, shapes: [vline(mean, C.red), vline(med, C.blue), vline(hub, t.amber, "dash")],
        xaxis: { title: "value", range: [0, Math.max(10, o + 2)], gridcolor: t.grid }, yaxis: { range: [0, 1], visible: false },
      }), cfg);
      $("rgOut").textContent = `Without the outlier all three sit near 2. With it at ${o.toFixed(1)}: the mean moves to ${mean.toFixed(2)}, the median to ${med.toFixed(2)}, the Huber estimate to ${hub.toFixed(2)}.`;
    }
    oS.addEventListener("input", draw);
    dS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. BINARY: BCE vs squared error on a sigmoid, true label 1
  ========================================================= */
  (function () {
    if (!$("bLoss")) return;
    const zS = $("bz"), zs = linspace(-8, 8, 321);
    const bce = (z) => Math.log1p(Math.exp(-z)); // −ln σ(z), for y = 1
    const mse = (z) => 0.5 * (sig(z) - 1) ** 2;
    const gB = (z) => 1 - sig(z); // |σ(z) − 1|
    const gM = (z) => (1 - sig(z)) * sig(z) * (1 - sig(z)); // |(σ − 1) σ (1 − σ)|
    function draw() {
      const t = PT(), z = +zS.value;
      $("bzVal").textContent = z.toFixed(1);
      const mk = (f, col) => ({ x: [z], y: [f(z)], mode: "markers", marker: { size: 11, color: col, line: { color: t.bg, width: 2 } }, showlegend: false, hoverinfo: "skip" });
      const shade = { type: "rect", x0: -8, x1: -2, yref: "paper", y0: 0, y1: 1, fillcolor: C.red, opacity: 0.07, line: { width: 0 } };
      Plotly.react("bLoss", [
        { x: zs, y: zs.map(bce), mode: "lines", name: "cross-entropy −ln ŷ", line: { color: t.amber, width: 3 } },
        { x: zs, y: zs.map(mse), mode: "lines", name: "squared ½(ŷ − 1)²", line: { color: C.purple, width: 3 } },
        mk(bce, t.amber), mk(mse, C.purple),
      ], lay(t, { shapes: [shade], xaxis: { title: "logit z (true label is 1)", gridcolor: t.grid }, yaxis: { title: "loss", range: [0, 6], gridcolor: t.grid } }), cfg);
      Plotly.react("bGrad", [
        { x: zs, y: zs.map(gB), mode: "lines", name: "cross-entropy: |ŷ − 1|", line: { color: t.amber, width: 3 } },
        { x: zs, y: zs.map(gM), mode: "lines", name: "squared: |ŷ − 1|·ŷ(1 − ŷ)", line: { color: C.purple, width: 3 } },
        mk(gB, t.amber), mk(gM, C.purple),
      ], lay(t, { shapes: [shade], xaxis: { title: "logit z", gridcolor: t.grid }, yaxis: { title: "gradient size |∂ℒ/∂z|", range: [0, 1.05], gridcolor: t.grid } }), cfg);
      const p = sig(z);
      $("bOut").textContent = `z = ${z.toFixed(1)}: the network says ŷ = ${p < 0.001 ? p.toExponential(1) : p.toFixed(3)} for a true "yes". Cross-entropy gradient ${gB(z).toFixed(3)}, squared-error gradient ${gM(z) < 0.001 ? gM(z).toExponential(1) : gM(z).toFixed(3)}` +
        (z < -2 ? ` (${Math.round(gB(z) / gM(z))}× weaker, so the worst mistake is barely corrected).` : ".");
    }
    zS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. SOFTMAX: probabilities, temperature and the gradient p − y
  ========================================================= */
  (function () {
    if (!$("sProb")) return;
    const S = [$("sz1"), $("sz2"), $("sz3")], tS = $("sT");
    let c = 0;
    function draw() {
      const t = PT(), z = S.map((s) => +s.value), T = +tS.value;
      S.forEach((s, k) => ($(`sz${k + 1}Val`).textContent = (+s.value).toFixed(1)));
      $("sTVal").textContent = T.toFixed(2);
      const u = z.map((v) => v / T), m = Math.max(...u), e = u.map((v) => Math.exp(v - m)), Z = e.reduce((a, b) => a + b, 0), p = e.map((v) => v / Z);
      const g = p.map((v, k) => v - (k === c ? 1 : 0));
      const names = ["class 1", "class 2", "class 3"];
      const col = names.map((_, k) => (k === c ? t.amber : C.blue));
      Plotly.react("sProb", [{ type: "bar", x: names, y: p, marker: { color: col }, text: p.map((v) => v.toFixed(3)), textposition: "outside", cliponaxis: false, hoverinfo: "skip" }], lay(t, {
        showlegend: false, margin: { l: 54, r: 12, t: 26, b: 46 }, yaxis: { title: "probability pₖ", range: [0, 1.12], gridcolor: t.grid }, xaxis: { gridcolor: t.grid },
      }), cfg);
      Plotly.react("sGrad", [{ type: "bar", x: names, y: g, marker: { color: g.map((v) => (v < 0 ? C.green : C.red)) }, text: g.map((v) => (v >= 0 ? "+" : "") + v.toFixed(3)), textposition: "outside", cliponaxis: false, hoverinfo: "skip" }], lay(t, {
        showlegend: false, margin: { l: 54, r: 12, t: 26, b: 46 }, yaxis: { title: "gradient pₖ − yₖ", range: [-1.15, 1.15], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero }, xaxis: { gridcolor: t.grid },
      }), cfg);
      $("sOut").textContent = `loss −ln p${["₁", "₂", "₃"][c]} = ${(-Math.log(p[c])).toFixed(3)} · probabilities sum to ${p.reduce((a, b) => a + b, 0).toFixed(3)} · the gradients sum to ${Math.abs(g.reduce((a, b) => a + b, 0)).toFixed(3)} (always 0: raising one probability lowers the others)`;
    }
    S.forEach((s) => s.addEventListener("input", draw));
    tS.addEventListener("input", draw);
    pillGroup("sc", (v) => { c = +v; draw(); });
    $("sShift").addEventListener("click", () => {
      // shift all three by +1, but keep them inside the slider range
      const z = S.map((s) => +s.value), up = Math.min(1, 5 - Math.max(...z));
      const d = up > 0.05 ? up : -Math.min(1, Math.min(...z) + 5);
      S.forEach((s, k) => (s.value = (z[k] + d).toFixed(1)));
      $("sShift").textContent = d > 0 ? "+1 to every logit" : "−1 to every logit";
      draw();
    });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. NUMERICS: naive vs log-sum-exp softmax
  ========================================================= */
  (function () {
    if (!$("nsTable")) return;
    const sS = $("ns");
    let bits = 32;
    const fmt = (v) => (Number.isNaN(v) ? "NaN ✗" : !Number.isFinite(v) ? (v > 0 ? "∞ ✗" : "−∞ ✗") : Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(3) : v.toFixed(4));
    function draw() {
      const s = +sS.value, R = bits === 32 ? Math.fround : (x) => x;
      $("nsVal").textContent = s;
      const z = [s, 0, -s];
      // naive: exponentiate, sum, divide, then take logs (rounding every step to the chosen precision)
      const e = z.map((v) => R(Math.exp(R(v)))), Z = R(e[0] + e[1] + e[2]);
      const pN = e.map((v) => R(v / Z)), lpN = pN.map((v) => R(Math.log(v)));
      // stable: shift by the max first
      const m = Math.max(...z), es = z.map((v) => R(Math.exp(R(v - m)))), Zs = R(es[0] + es[1] + es[2]), lse = R(m + R(Math.log(Zs)));
      const pS = es.map((v) => R(v / Zs)), lpS = z.map((v) => R(v - lse));
      const rows = [
        ["e^z for the largest logit", fmt(e[0]), `e^(z − max) = ${fmt(es[0])}`],
        ["sum of exponentials", fmt(Z), `log-sum-exp = ${fmt(lse)}`],
        ["p₁ (largest logit)", fmt(pN[0]), fmt(pS[0])],
        ["ln p₃ (smallest logit)", fmt(lpN[2]), fmt(lpS[2])],
        ["loss if the true class is 3", fmt(-lpN[2]), fmt(-lpS[2])],
      ];
      $("nsTable").innerHTML = rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("");
      const lim = bits === 32 ? 88.7 : 709.8;
      const broken = rows.some((r) => r[1].includes("✗"));
      $("nsOut").textContent = broken
        ? `Naive breaks: in float${bits}, e^z overflows past z ≈ ${lim} and underflows to 0 below z ≈ −${bits === 32 ? 103 : 745}, so its log is −∞. The stable version is exact.`
        : `Both agree at this size. Push s past about ${bits === 32 ? 88 : 709} to break the naive version.`;
    }
    sS.addEventListener("input", draw);
    pillGroup("np", (v) => { bits = +v; draw(); });
    draw();
  })();

  /* =========================================================
     5. FOCAL LOSS vs CROSS-ENTROPY
  ========================================================= */
  (function () {
    if (!$("fPlot")) return;
    const gS = $("fg"), ps = linspace(0.005, 1, 300);
    function draw() {
      const t = PT(), g = +gS.value;
      $("fgVal").textContent = g.toFixed(1);
      const fl = (p) => -((1 - p) ** g) * Math.log(p);
      Plotly.react("fPlot", [
        { x: ps, y: ps.map((p) => -Math.log(p)), mode: "lines", name: "cross-entropy (γ = 0)", line: { color: C.blue, width: 3 } },
        { x: ps, y: ps.map(fl), mode: "lines", name: `focal, γ = ${g.toFixed(1)}`, line: { color: t.amber, width: 3 } },
      ], lay(t, {
        xaxis: { title: "probability given to the true class, p_t", range: [0, 1], gridcolor: t.grid },
        yaxis: { title: "loss", range: [0, 5], gridcolor: t.grid },
        shapes: [{ type: "rect", x0: 0.5, x1: 1, yref: "paper", y0: 0, y1: 1, fillcolor: C.green, opacity: 0.06, line: { width: 0 } }],
      }), cfg);
      const r = (p) => fl(p) / -Math.log(p);
      $("fOut").textContent = `An easy example (p_t = 0.9) keeps ${(100 * r(0.9)).toPrecision(2)}% of its cross-entropy; a hard one (p_t = 0.1) keeps ${(100 * r(0.1)).toPrecision(2)}%.`;
    }
    gS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();
})();
