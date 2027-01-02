/* =========================================================
   CLASSIC CNNS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(2) + " billion" : x >= 1e6 ? (x / 1e6).toFixed(1) + " million" : x.toLocaleString("en-US"));
  // layer specs: conv {t:'conv', c: out channels, k, s, p, g (groups)}, pool {t:'pool', k, s, p, avg}, fc {t:'fc', c}, inc {t:'inc', b: [1x1, 3red, 3, 5red, 5, proj]}, gap: global average pool, flat
  const MODELS = {
    lenet: { name: "LeNet-5 (1998)", input: [32, 32, 1], layers: [
      { t: "conv", n: "C1", c: 6, k: 5 }, { t: "pool", n: "S2", k: 2, s: 2, avg: 1 }, { t: "conv", n: "C3", c: 16, k: 5 }, { t: "pool", n: "S4", k: 2, s: 2, avg: 1 },
      { t: "conv", n: "C5", c: 120, k: 5 }, { t: "flat" }, { t: "fc", n: "F6", c: 84 }, { t: "fc", n: "output", c: 10 }] },
    alexnet: { name: "AlexNet (2012)", input: [227, 227, 3], layers: [
      { t: "conv", n: "conv1", c: 96, k: 11, s: 4 }, { t: "pool", n: "pool1", k: 3, s: 2 }, { t: "conv", n: "conv2", c: 256, k: 5, p: 2, g: 2 }, { t: "pool", n: "pool2", k: 3, s: 2 },
      { t: "conv", n: "conv3", c: 384, k: 3, p: 1 }, { t: "conv", n: "conv4", c: 384, k: 3, p: 1, g: 2 }, { t: "conv", n: "conv5", c: 256, k: 3, p: 1, g: 2 }, { t: "pool", n: "pool5", k: 3, s: 2 },
      { t: "flat" }, { t: "fc", n: "fc6", c: 4096 }, { t: "fc", n: "fc7", c: 4096 }, { t: "fc", n: "fc8", c: 1000 }] },
    zfnet: { name: "ZFNet (2013)", input: [224, 224, 3], layers: [
      { t: "conv", n: "conv1", c: 96, k: 7, s: 2, p: 1 }, { t: "pool", n: "pool1", k: 3, s: 2, p: 1 }, { t: "conv", n: "conv2", c: 256, k: 5, s: 2 }, { t: "pool", n: "pool2", k: 3, s: 2, p: 1 },
      { t: "conv", n: "conv3", c: 384, k: 3, p: 1 }, { t: "conv", n: "conv4", c: 384, k: 3, p: 1 }, { t: "conv", n: "conv5", c: 256, k: 3, p: 1 }, { t: "pool", n: "pool5", k: 3, s: 2 },
      { t: "flat" }, { t: "fc", n: "fc6", c: 4096 }, { t: "fc", n: "fc7", c: 4096 }, { t: "fc", n: "fc8", c: 1000 }] },
    vgg16: { name: "VGG-16 (2014)", input: [224, 224, 3], layers: [].concat(
      ...[[64, 2], [128, 2], [256, 3], [512, 3], [512, 3]].map(([c, r], b) => [...Array.from({ length: r }, (_, i) => ({ t: "conv", n: `conv${b + 1}_${i + 1}`, c, k: 3, p: 1 })), { t: "pool", n: `pool${b + 1}`, k: 2, s: 2 }]),
      [{ t: "flat" }, { t: "fc", n: "fc6", c: 4096 }, { t: "fc", n: "fc7", c: 4096 }, { t: "fc", n: "fc8", c: 1000 }]) },
    googlenet: { name: "GoogLeNet (2014)", input: [224, 224, 3], layers: [
      { t: "conv", n: "conv1", c: 64, k: 7, s: 2, p: 3 }, { t: "pool", n: "pool1", k: 3, s: 2, p: 1 }, { t: "conv", n: "conv2 reduce", c: 64, k: 1 }, { t: "conv", n: "conv2", c: 192, k: 3, p: 1 }, { t: "pool", n: "pool2", k: 3, s: 2, p: 1 },
      { t: "inc", n: "3a", b: [64, 96, 128, 16, 32, 32] }, { t: "inc", n: "3b", b: [128, 128, 192, 32, 96, 64] }, { t: "pool", n: "pool3", k: 3, s: 2, p: 1 },
      { t: "inc", n: "4a", b: [192, 96, 208, 16, 48, 64] }, { t: "inc", n: "4b", b: [160, 112, 224, 24, 64, 64] }, { t: "inc", n: "4c", b: [128, 128, 256, 24, 64, 64] }, { t: "inc", n: "4d", b: [112, 144, 288, 32, 64, 64] }, { t: "inc", n: "4e", b: [256, 160, 320, 32, 128, 128] }, { t: "pool", n: "pool4", k: 3, s: 2, p: 1 },
      { t: "inc", n: "5a", b: [256, 160, 320, 32, 128, 128] }, { t: "inc", n: "5b", b: [384, 192, 384, 48, 128, 128] }, { t: "gap", n: "avg pool" }, { t: "fc", n: "fc", c: 1000 }] },
  };
  function analyze(m) {
    let [h, w, c] = m.input; const rows = [];
    const out = (n, k, s, p) => Math.floor((n + 2 * p - k) / s) + 1;
    for (const L of m.layers) {
      if (L.t === "conv") { const s = L.s || 1, p = L.p || 0, g = L.g || 1; h = out(h, L.k, s, p); w = out(w, L.k, s, p); const params = L.c * ((L.k * L.k * c) / g + 1); rows.push({ n: L.n, kind: "conv", desc: `${L.k}×${L.k} conv${s > 1 ? `, stride ${s}` : ""}${g > 1 ? `, ${g} groups` : ""}`, shape: [h, w, L.c], params, macs: h * w * L.c * (L.k * L.k * c) / g }); c = L.c; }
      else if (L.t === "pool") { const s = L.s, p = L.p || 0; h = out(h, L.k, s, p); w = h; rows.push({ n: L.n, kind: "pool", desc: `${L.k}×${L.k} ${L.avg ? "average" : "max"} pool, stride ${s}`, shape: [h, w, c], params: 0, macs: 0 }); }
      else if (L.t === "inc") { const [a, r3, b3, r5, b5, pp] = L.b, C = a + b3 + b5 + pp, hw = h * w;
        const params = a * (c + 1) + r3 * (c + 1) + b3 * (9 * r3 + 1) + r5 * (c + 1) + b5 * (25 * r5 + 1) + pp * (c + 1);
        const macs = hw * (a * c + r3 * c + b3 * 9 * r3 + r5 * c + b5 * 25 * r5 + pp * c);
        rows.push({ n: `inception ${L.n}`, kind: "inc", desc: `1×1: ${a} | 1×1 ${r3} → 3×3: ${b3} | 1×1 ${r5} → 5×5: ${b5} | pool → 1×1: ${pp}`, shape: [h, w, C], params, macs }); c = C; }
      else if (L.t === "gap") { h = w = 1; rows.push({ n: L.n, kind: "pool", desc: "global average pool", shape: [1, 1, c], params: 0, macs: 0 }); }
      else if (L.t === "flat") { c = h * w * c; h = w = 1; }
      else if (L.t === "fc") { rows.push({ n: L.n, kind: "fc", desc: "fully connected", shape: [1, 1, L.c], params: L.c * (c + 1), macs: L.c * c }); c = L.c; }
    }
    return rows;
  }

  /* =========================================================
     1. THE IMAGENET TIMELINE
  ========================================================= */
  (function () {
    if (!$("iPlot")) return;
    const D = [["2010", 28.2, "features"], ["2011", 25.8, "features"], ["2012", 16.4, "AlexNet"], ["2013", 11.7, "ZFNet"], ["2014", 7.3, "VGG (2nd)"], ["2014", 6.7, "GoogLeNet"], ["2015", 3.57, "ResNet"], ["2016", 3.0, "ensembles"], ["2017", 2.25, "SENet"]];
    const X = D.map((_, i) => i);
    function draw() {
      const t = PT();
      Plotly.react("iPlot", [
        { x: X, y: D.map((d) => d[1]), type: "bar", marker: { color: D.map((d, i) => (i < 2 ? "#94a3b8" : ["AlexNet", "VGG (2nd)", "GoogLeNet"].includes(d[2]) ? "#f59e0b" : "#38bdf8")) }, text: D.map((d) => `${d[1]}%`), textposition: "outside", cliponaxis: false, hovertemplate: "%{customdata}: %{y}% top-5 error<extra></extra>", customdata: D.map((d) => `${d[0]} ${d[2]}`) },
        { x: [-0.5, D.length - 0.5], y: [5.1, 5.1], mode: "lines", line: { color: "#4ade80", dash: "dash", width: 2 }, hoverinfo: "skip" },
      ], lay(t, { showlegend: false, margin: { l: 58, r: 12, t: 20, b: 64 }, yaxis: { title: "top-5 error (%)", range: [0, 32], gridcolor: t.grid },
        xaxis: { tickvals: X, ticktext: D.map((d) => `${d[0]}<br>${d[2]}`), range: [-0.6, D.length - 0.4], showgrid: false },

      }), cfg);
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. EACH NETWORK, DRAWN AND COUNTED
  ========================================================= */
  const COL = { conv: "#38bdf8", pool: "#94a3b8", inc: "#a78bfa", fc: "#f59e0b" };
  function drawVolumes(cv, rows, m) {
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height, dark = document.documentElement.getAttribute("data-theme") !== "light";
    ctx.clearRect(0, 0, W, H);
    const items = [{ n: "input", kind: "input", shape: m.input }].concat(rows.filter((r) => r.kind !== "pool" || r.shape[0] > 1));
    const maxS = m.input[0], LAB = 62, top = 16, avail = H - LAB - top;
    const wOf = (c) => 4 + 7 * Math.log2(1 + c / 8), hOf = (s) => (s > 1 ? 16 + (avail - 26) * Math.sqrt(s / maxS) : 16);
    const gap = 10, total = items.reduce((a, it) => a + wOf(it.shape[2]) + gap, 0) - gap, sc = Math.min(2.4, (W - 70) / total);
    let x = 55 + (W - 65 - total * sc) / 2; ctx.font = "11px Inter, sans-serif"; ctx.textAlign = "right";
    const midY = top + 10 + (avail - 10) / 2;
    items.forEach((it) => {
      const w = wOf(it.shape[2]) * sc, h = hOf(it.shape[0]), d = Math.min(8, h * 0.12), y = midY - h / 2;
      const c = it.kind === "input" ? "#4ade80" : COL[it.kind];
      ctx.fillStyle = c + "55"; ctx.strokeStyle = c; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d, y - d); ctx.lineTo(x + d + w, y - d); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + d, y - d); ctx.lineTo(x + w + d, y - d + h); ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c + "99"; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = dark ? "#cbd5e1" : "#334155"; ctx.save(); ctx.translate(x + w / 2 + 4, H - LAB + 8); ctx.rotate(-Math.PI / 3);
      ctx.fillText(it.shape[0] > 1 ? `${it.shape[0]}×${it.shape[1]}×${it.shape[2]}` : `${it.shape[2]}`, 0, 0); ctx.restore();
      x += w + gap * sc;
    });
  }
  const SUMMARY = {};
  ["lenet", "alexnet", "zfnet", "vgg16", "googlenet"].forEach((key) => {
    const m = MODELS[key], rows = analyze(m);
    const P = rows.reduce((a, b) => a + b.params, 0), Mc = rows.reduce((a, b) => a + b.macs, 0);
    const F = rows.filter((r) => r.kind === "fc").reduce((a, b) => a + b.params, 0), FM = rows.filter((r) => r.kind === "fc").reduce((a, b) => a + b.macs, 0);
    SUMMARY[key] = { m, P, Mc, F, layers: rows.filter((r) => r.kind !== "pool").reduce((a, r) => a + (r.kind === "inc" ? 2 : 1), 0) };
    if (!$("arch-" + key)) return;
    function draw() {
      const t = PT();
      drawVolumes($("arch-" + key), rows, m);
      const wr = rows.filter((r) => r.params > 0);
      Plotly.react("bars-" + key, [
        { x: wr.map((r) => r.n), y: wr.map((r) => r.params), type: "bar", name: "parameters", marker: { color: wr.map((r) => COL[r.kind]) } },
        { x: wr.map((r) => r.n), y: wr.map((r) => r.macs), type: "scatter", mode: "lines+markers", name: "multiply-adds", yaxis: "y2", line: { color: "#f43f5e", width: 2 }, marker: { size: 6 } },
      ], lay(t, { margin: { l: 64, r: 64, t: 40, b: 86 }, xaxis: { tickangle: -50, type: "category" }, yaxis: { title: "parameters (bars)", type: "log", dtick: 1, gridcolor: t.grid }, yaxis2: { title: "multiply-adds (line)", type: "log", dtick: 1, overlaying: "y", side: "right", showgrid: false }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }), cfg);
    }
    $("tab-" + key).innerHTML = rows.map((r) => `<tr><td>${r.n}</td><td>${r.desc}</td><td class="mono">${r.shape.join(" × ")}</td><td class="mono">${r.params.toLocaleString("en-US")}</td><td class="mono">${(r.macs / 1e6).toFixed(r.macs < 1e7 ? 2 : 0)}M</td></tr>`).join("") + `<tr><td><b>total</b></td><td></td><td></td><td class="mono"><b>${P.toLocaleString("en-US")}</b></td><td class="mono"><b>${(Mc / 1e6).toFixed(0)}M</b></td></tr>`;
    $("out-" + key).textContent = `${big(P)} parameters and ${big(Mc)} multiply-adds for one ${m.input[0]}×${m.input[1]} image. Dense layers: ${((100 * F) / P).toFixed(0)}% of the parameters, ${((100 * FM) / Mc).toFixed(1)}% of the computation.`;
    window.onRetheme.push(draw);
    draw();
  });
  (function () {
    if (!$("cmpTable")) return;
    const top5 = { lenet: "—", alexnet: "16.4%", vgg16: "7.3%", googlenet: "6.7%" };
    $("cmpTable").innerHTML = Object.entries(SUMMARY).map(([k, S]) => `<tr><td>${S.m.name}</td><td class="mono">${S.m.input[0]}×${S.m.input[1]}×${S.m.input[2]}</td><td class="mono">${S.layers}</td><td class="mono">${big(S.P)}</td><td class="mono">${big(S.Mc)}</td><td class="mono">${((100 * S.F) / S.P).toFixed(0)}%</td><td class="mono">${top5[k]}</td></tr>`).join("");
  })();

  /* =========================================================
     3. STACKS OF 3×3 VERSUS ONE LARGE KERNEL
  ========================================================= */
  (function () {
    if (!$("vPlot")) return;
    function draw() {
      const t = PT(), C = 256, ns = [1, 2, 3, 4], small = ns.map((n) => n * 9 * C * C), large = ns.map((n) => (2 * n + 1) ** 2 * C * C), lab = ns.map((n) => `${2 * n + 1}×${2 * n + 1} field`);
      Plotly.react("vPlot", [
        { x: lab, y: small, type: "bar", name: "stack of 3×3 layers", marker: { color: "#38bdf8" }, text: ns.map((n) => `${n} layer${n > 1 ? "s" : ""}`), textposition: "inside" },
        { x: lab, y: large, type: "bar", name: "one large kernel", marker: { color: "#f87171" } },
      ], lay(t, { barmode: "group", margin: { l: 64, r: 12, t: 40, b: 46 }, yaxis: { title: "weights (256 channels in and out)", gridcolor: t.grid }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }), cfg);
      $("vOut").textContent = `For the same receptive field, n stacked 3×3 layers need 9n·C² weights against (2n + 1)²·C² for one kernel: ${ns.map((n) => `${((100 * small[n - 1]) / large[n - 1]).toFixed(0)}%`).join(", ")} of the weights for 3×3, 5×5, 7×7 and 9×9 fields. The stack also applies a ReLU after every layer, so it can represent more than one large linear filter.`;
    }
    window.onRetheme.push(draw);
    draw();
  })();
})();
