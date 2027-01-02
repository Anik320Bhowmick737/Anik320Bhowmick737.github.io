/* =========================================================
   INITIALIZATION: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gaussFn(r) { return () => { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }; }

  /* =========================================================
     1. CHECK Var(z) = n σ² E[h²] BY SAMPLING
  ========================================================= */
  (function () {
    if (!$("smPlot")) return;
    let n = 100, inp = "gauss", mult = 1, Z = null, seed = 1;
    function sample() {
      const g = gaussFn(rng(seed++)), sd = Math.sqrt(mult / n); Z = [];
      for (let u = 0; u < 3000; u++) {
        let z = 0;
        for (let i = 0; i < n; i++) { const h0 = g(), h = inp === "relu" ? Math.max(0, h0) : h0; z += sd * g() * h; }
        Z.push(z);
      }
    }
    function draw() {
      const t = PT();
      const Eh2 = inp === "relu" ? 0.5 : 1, theory = n * (mult / n) * Eh2;
      const tr = [];
      if (Z) tr.push({ x: Z, type: "histogram", xbins: { start: -5, end: 5, size: 0.2 }, histnorm: "probability density", marker: { color: "#38bdf8" }, opacity: 0.75, name: "3,000 sampled z" });
      const xs = Array.from({ length: 201 }, (_, i) => -5 + i * 0.05);
      tr.push({ x: xs, y: xs.map((x) => Math.exp(-x * x / (2 * theory)) / Math.sqrt(2 * Math.PI * theory)), mode: "lines", line: { color: "#f59e0b", width: 3 }, name: `normal curve with the predicted variance ${theory}` });
      tr.push({ x: xs, y: xs.map((x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI)), mode: "lines", line: { color: t.zero, width: 1.5, dash: "dash" }, name: "variance 1 (the target)" });
      Plotly.react("smPlot", tr, { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 12, t: 60, b: 46 }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" }, xaxis: { title: "pre-activation z", range: [-5, 5], gridcolor: t.grid }, yaxis: { title: "density", range: [0, 0.65], gridcolor: t.grid } }, cfg);
      if (!Z) { $("smOut").textContent = `Prediction: Var(z) = n·σ²·E[h²] = ${n} × ${mult}/${n} × ${Eh2} = ${theory}. Press Draw to test it.`; return; }
      const m = Z.reduce((a, b) => a + b) / Z.length, v = Z.reduce((a, b) => a + (b - m) ** 2, 0) / (Z.length - 1);
      $("smOut").textContent = `Measured variance of the 3,000 z's: ${v.toFixed(3)}. Predicted: ${n} × ${mult}/${n} × ${Eh2} = ${theory}. ` +
        (inp === "relu" && mult === 1 ? "ReLU inputs halve the variance: this layer's output is half as spread as its input. Switch to 2/n." : inp === "relu" ? "He's factor 2 makes up for the half of the inputs that ReLU set to zero." : mult === 2 ? "Too much: with normal inputs, 2/n doubles the variance at every layer." : "The variance is passed on unchanged, whatever the fan-in n.");
    }
    $("smDraw").addEventListener("click", () => { sample(); draw(); });
    pillGroup("smn", (v) => { n = +v; Z = null; draw(); });
    pillGroup("smh", (v) => { inp = v; Z = null; draw(); });
    pillGroup("sms", (v) => { mult = +v; Z = null; draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. ACTIVATION HISTOGRAMS, LAYER BY LAYER
  ========================================================= */
  (function () {
    const cv = $("lhCan"); if (!cv) return;
    const LAY = 10, U = 200, NIN = 300;
    let act = "tanh", scale = "xavier", H = null;
    function simulate() {
      const g = gaussFn(rng(11)), sd = { small: 0.01, xavier: Math.sqrt(1 / U), he: Math.sqrt(2 / U), large: 1 }[scale];
      let X = Array.from({ length: NIN }, () => Float64Array.from({ length: U }, () => g()));
      H = [];
      for (let l = 0; l < LAY; l++) {
        const W = Array.from({ length: U }, () => Float64Array.from({ length: U }, () => sd * g()));
        X = X.map((x) => Float64Array.from(W, (row) => { let z = 0; for (let i = 0; i < U; i++) z += row[i] * x[i]; return act === "tanh" ? Math.tanh(z) : Math.max(0, z); }));
        const all = []; X.forEach((x) => x.forEach((v) => all.push(v))); H.push(all);
      }
    }
    function draw() {
      const t = PT(), ctx = cv.getContext("2d"), Wd = cv.width, Ht = cv.height; ctx.clearRect(0, 0, Wd, Ht);
      ctx.fillStyle = t.bg; ctx.fillRect(0, 0, Wd, Ht);
      const lo = act === "tanh" ? -1 : 0, hi = act === "tanh" ? 1 : Math.max(1, ...H.map((a) => { const s = a.slice().sort((p, q) => p - q); return s[Math.floor(s.length * 0.99)]; }));
      const pw = (Wd - 20) / 5, ph = (Ht - 10) / 2, B = 30;
      H.forEach((a, l) => {
        const col = l % 5, rowI = Math.floor(l / 5), x0 = 10 + col * pw + 8, y0 = 5 + rowI * ph + 22, w = pw - 16, h = ph - 50;
        const cnt = new Array(B).fill(0); let zero = 0;
        a.forEach((v) => { if (act === "relu" && v === 0) { zero++; return; } const b = Math.min(B - 1, Math.max(0, Math.floor(((v - lo) / (hi - lo)) * B))); cnt[b]++; });
        const mx = Math.max(...cnt, 1);
        ctx.strokeStyle = t.zero; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0 + h); ctx.lineTo(x0 + w, y0 + h); ctx.stroke();
        ctx.fillStyle = "#38bdf8";
        cnt.forEach((c, b) => { const bh = (c / mx) * h; ctx.fillRect(x0 + (b * w) / B, y0 + h - bh, w / B - 1, bh); });
        const m = a.reduce((s, v) => s + v, 0) / a.length, sd = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
        ctx.fillStyle = t.fg; ctx.font = "600 13px Inter, sans-serif"; ctx.textAlign = "left"; ctx.fillText(`layer ${l + 1}`, x0, y0 - 6);
        ctx.font = "12px Inter, sans-serif"; ctx.fillStyle = t.zero; ctx.textAlign = "right"; ctx.fillText(`std ${sd < 1e-3 ? sd.toExponential(1) : sd.toFixed(3)}`, x0 + w, y0 - 6);
        ctx.textAlign = "center"; ctx.fillText(lo.toFixed(0), x0, y0 + h + 14); ctx.fillText(hi.toFixed(hi < 10 ? 1 : 0), x0 + w, y0 + h + 14);
        if (act === "relu") { ctx.fillText(`${Math.round((100 * zero) / a.length)}% exactly 0`, x0 + w / 2, y0 + h + 28); }
      });
      const sds = H.map((a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); });
      const msg = {
        "tanh-small": "Every layer shrinks the signal by a factor of about 0.14: by layer 3 every activation is essentially 0, so the gradients of all weights above it (which are proportional to these activations) are 0 too.",
        "tanh-xavier": "The spread shrinks slowly, because tanh's slope is a little below 1, but the activations stay spread out over the whole range: a healthy start.",
        "tanh-he": "Slightly more spread than Xavier, with more values pushed toward ±1. Still trainable.",
        "tanh-large": "Almost every activation is at −1 or +1: the units are saturated, tanh's slope there is nearly 0, and the gradients vanish.",
        "relu-small": "The signal collapses toward 0 within a few layers.",
        "relu-xavier": "Each ReLU layer halves the variance (half the units output 0), so the spread drifts down layer after layer, by roughly a factor √2 each time.",
        "relu-he": "The factor 2 exactly makes up for the zeroed half: the spread stays roughly constant through all 10 layers.",
        "relu-large": "The signal grows by a factor of about 10 per layer: by layer 10 the values are astronomically large.",
      }[act + "-" + scale];
      $("lhOut").textContent = `Standard deviation by layer: ${sds.map((s) => (s < 1e-3 || s > 1e4 ? s.toExponential(0) : s.toFixed(2))).join(", ")}. ${msg}`;
    }
    const redo = () => { simulate(); draw(); };
    pillGroup("lha", (v) => { act = v; redo(); });
    pillGroup("lhs", (v) => { scale = v; redo(); });
    window.onRetheme.push(draw);
    redo();
  })();
})();
