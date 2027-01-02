/* =========================================================
   CLASSIC CNNS: the worked-by-hand figures
   Needs js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* =========================================================
     1. LENET: FILL IN THE TABLE
  ========================================================= */
  (function () {
    const T = $("leEx"); if (!T) return;
    const R = [
      ["input", "32 × 32 grayscale image", ["32 × 32 × 1", ""], ["0", ""]],
      ["C1", "6 filters 5×5, stride 1", ["28 × 28 × 6", "(32 − 5)/1 + 1 = 28"], ["156", "6 × (5·5·1 + 1)"]],
      ["S2", "2×2 pooling, stride 2", ["14 × 14 × 6", "(28 − 2)/2 + 1 = 14"], ["0", "pooling has no weights"]],
      ["C3", "16 filters 5×5", ["10 × 10 × 16", "(14 − 5)/1 + 1 = 10"], ["2,416", "16 × (5·5·6 + 1)"]],
      ["S4", "2×2 pooling, stride 2", ["5 × 5 × 16", "(10 − 2)/2 + 1 = 5"], ["0", "pooling has no weights"]],
      ["C5", "120 filters 5×5", ["1 × 1 × 120", "(5 − 5)/1 + 1 = 1"], ["48,120", "120 × (5·5·16 + 1)"]],
      ["F6", "dense, 84 units", ["84", ""], ["10,164", "84 × (120 + 1)"]],
      ["output", "dense, 10 units", ["10", ""], ["850", "10 × (84 + 1)"]],
    ];
    const open = new Set();
    function draw() {
      let h = `<thead><tr><th>layer</th><th>operation</th><th>output shape</th><th>parameters</th></tr></thead><tbody>`;
      R.forEach((r, i) => {
        const cell = (c, key) => (i === 0 ? `<td class="mono">${c[0]}</td>` : open.has(key) ? `<td class="mono a">${c[0]}${c[1] ? `<small>${c[1]}</small>` : ""}</td>` : `<td class="mono q" data-k="${key}">?</td>`);
        h += `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td>${cell(r[2], i + "s")}${cell(r[3], i + "p")}</tr>`;
      });
      const all = open.size === (R.length - 1) * 2;
      h += `<tr><td colspan="3"><b>total</b></td><td class="mono ${all ? "a" : "q"}" data-k="tot">${all ? "61,706 = 156 + 2,416 + 48,120 + 10,164 + 850" : "?"}</td></tr></tbody>`;
      T.innerHTML = h;
      T.querySelectorAll("td.q").forEach((td) => td.addEventListener("click", () => { if (td.dataset.k === "tot") R.forEach((_, i) => { if (i) { open.add(i + "s"); open.add(i + "p"); } }); else open.add(td.dataset.k); draw(); }));
    }
    draw();
  })();

  /* =========================================================
     2. ALEXNET: DATA AUGMENTATION AND DROPOUT
  ========================================================= */
  (function () {
    if (!$("axGrid")) return;
    const SRC = document.createElement("canvas"); SRC.width = SRC.height = 128;
    (function paint() {
      const c = SRC.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "#7dd3fc"); g.addColorStop(1, "#e0f2fe"); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      c.fillStyle = "#fde047"; c.beginPath(); c.arc(100, 24, 12, 0, 7); c.fill();
      c.fillStyle = "#65a30d"; c.fillRect(0, 92, 128, 36);
      c.fillStyle = "#b91c1c"; c.beginPath(); c.moveTo(30, 62); c.lineTo(58, 38); c.lineTo(86, 62); c.fill();
      c.fillStyle = "#f5f5f4"; c.fillRect(36, 62, 44, 34); c.fillStyle = "#78350f"; c.fillRect(52, 76, 12, 20);
      c.fillStyle = "#166534"; c.beginPath(); c.arc(104, 70, 14, 0, 7); c.fill(); c.fillStyle = "#713f12"; c.fillRect(101, 80, 6, 16);
    })();
    let seed = 1, dropSeed = 1, test = false;
    function augment() {
      const r = rng(seed++), items = [["original", { x: 0, y: 0, s: 128, flip: false, b: 1, tint: 0 }]];
      for (let k = 0; k < 6; k++) {
        const s = 88 + Math.floor(r() * 32), x = Math.floor(r() * (128 - s)), y = Math.floor(r() * (128 - s)), flip = r() < 0.5, b = 0.8 + 0.4 * r(), tint = (r() - 0.5) * 40;
        items.push([`crop ${s}px${flip ? ", flipped" : ""}`, { x, y, s, flip, b, tint }]);
      }
      $("axGrid").innerHTML = "";
      items.forEach(([lbl, a]) => {
        const f = document.createElement("figure"), cv = document.createElement("canvas"); cv.width = cv.height = 112;
        const c = cv.getContext("2d"); c.save(); if (a.flip) { c.translate(112, 0); c.scale(-1, 1); }
        c.filter = `brightness(${a.b}) hue-rotate(${a.tint}deg)`; c.drawImage(SRC, a.x, a.y, a.s, a.s, 0, 0, 112, 112); c.restore();
        const cap = document.createElement("figcaption"); cap.textContent = lbl; f.appendChild(cv); f.appendChild(cap); $("axGrid").appendChild(f);
      });
    }
    function drawNet() {
      const t = PT(), svg = $("axSvg"); svg.innerHTML = "";
      const L = [4, 6, 6, 2], X = [60, 210, 360, 500], r = rng(dropSeed);
      const drop = L.map((n, l) => Array.from({ length: n }, () => !test && (l === 1 || l === 2) && r() < 0.5));
      const Y = (n, i) => 130 + (i - (n - 1) / 2) * 38;
      for (let l = 0; l < 3; l++) for (let i = 0; i < L[l]; i++) for (let j = 0; j < L[l + 1]; j++) {
        const off = drop[l][i] || drop[l + 1][j];
        el(svg, "line", { x1: X[l], y1: Y(L[l], i), x2: X[l + 1], y2: Y(L[l + 1], j), stroke: off ? t.grid : "#38bdf8", "stroke-width": 1, opacity: off ? 0.35 : 0.6 });
      }
      L.forEach((n, l) => { for (let i = 0; i < n; i++) {
        const x = X[l], y = Y(n, i), off = drop[l][i];
        el(svg, "circle", { cx: x, cy: y, r: 13, fill: off ? t.bg : "rgba(56,189,248,0.3)", stroke: off ? t.zero : "#38bdf8", "stroke-width": 2 });
        if (off) { el(svg, "line", { x1: x - 8, y1: y - 8, x2: x + 8, y2: y + 8, stroke: "#f472b6", "stroke-width": 2 }); el(svg, "line", { x1: x + 8, y1: y - 8, x2: x - 8, y2: y + 8, stroke: "#f472b6", "stroke-width": 2 }); }
        else if (test && (l === 1 || l === 2)) el(svg, "text", { x, y: y + 4, fill: t.fg, "font-size": 10, "text-anchor": "middle" }, "×½");
      } });
      ["input", "dense 1", "dense 2", "output"].forEach((s, l) => el(svg, "text", { x: X[l], y: 250, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, s));
      const nOff = drop.flat().filter(Boolean).length;
      $("axOut").textContent = test ? "Test time: all 12 hidden units are on, and each one's output is multiplied by 0.5 (the keep probability), so a layer's total input matches what the next layer saw on average during training. (Libraries usually do the equivalent scaling by 2 during training instead.)" :
        `Training step ${dropSeed}: ${nOff} of the 12 hidden units are switched off for this step, a fresh random choice each time. The network is effectively a different thinned network at every step, and the trained network behaves like an average of all of them.`;
    }
    $("axAug").addEventListener("click", augment);
    $("axDrop").addEventListener("click", () => { test = false; dropSeed++; drawNet(); });
    $("axTest").addEventListener("click", () => { test = true; drawNet(); });
    window.onRetheme.push(drawNet);
    augment(); drawNet();
  })();

  /* =========================================================
     3. ZFNET: WHERE THE FIRST-LAYER KERNELS LAND
  ========================================================= */
  (function () {
    if (!$("zfSvg")) return;
    const N = 32;
    function draw() {
      const t = PT(), svg = $("zfSvg"); svg.innerHTML = "";
      const px = 21, x0 = 40, X = (i) => x0 + i * px;
      const rowsDef = [["AlexNet: 11 wide, stride 4", 11, 4, "#f472b6", 85], ["ZFNet: 7 wide, stride 2", 7, 2, "#4ade80", 205]];
      rowsDef.forEach(([lbl, k, s, col, y]) => {
        el(svg, "text", { x: x0, y: y - 50, fill: col, "font-size": 15, "font-weight": 700 }, lbl);
        for (let i = 0; i < N; i++) el(svg, "rect", { x: X(i), y, width: px - 2, height: 16, rx: 2, fill: "rgba(148,163,184,0.22)" });
        let n = 0;
        for (let p = 0; p + k <= N; p += s, n++) {
          const yy = y - 6 - (n % 4) * 9;
          el(svg, "line", { x1: X(p), y1: yy, x2: X(p + k) - 2, y2: yy, stroke: col, "stroke-width": 3 });
          el(svg, "line", { x1: X(p), y1: yy, x2: X(p), y2: yy + 4, stroke: col, "stroke-width": 2 });
          el(svg, "line", { x1: X(p + k) - 2, y1: yy, x2: X(p + k) - 2, y2: yy + 4, stroke: col, "stroke-width": 2 });
        }
        el(svg, "text", { x: X(N), y: y + 36, fill: t.fg, "font-size": 14, "text-anchor": "end" }, `${n} kernel positions across ${N} pixels`);
      });
    }
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     4. GLOBAL AVERAGE POOLING
  ========================================================= */
  (function () {
    if (!$("gapSvg")) return;
    const r = rng(9), M = Array.from({ length: 8 }, () => Array.from({ length: 49 }, () => Math.max(0, r() * 2 - 0.4)));
    let p = 0, raf = null;
    function draw() {
      const t = PT(), svg = $("gapSvg"); svg.innerHTML = "";
      M.forEach((m, k) => {
        const x0 = 20 + k * 92, y0 = 30, c = 11, avg = m.reduce((a, b) => a + b, 0) / 49, sh = 1 - p;
        m.forEach((v, i) => {
          const cx = x0 + (i % 7) * c, cy = y0 + Math.floor(i / 7) * c, tx = x0 + 3 * c, ty = y0 + 150;
          el(svg, "rect", { x: cx + (tx - cx) * p, y: cy + (ty - cy) * p, width: (c - 1) * (0.3 + 0.7 * sh) + 0.01, height: (c - 1) * (0.3 + 0.7 * sh) + 0.01, fill: `rgba(56,189,248,${0.1 + 0.45 * v})`, opacity: 0.2 + 0.8 * sh });
        });
        el(svg, "text", { x: x0 + 3.5 * c, y: 18, fill: t.zero, "font-size": 11, "text-anchor": "middle" }, `ch ${k + 1}`);
        if (p >= 1) {
          el(svg, "rect", { x: x0 + 3.5 * c - 22, y: y0 + 140, width: 44, height: 28, rx: 5, fill: `rgba(74,222,128,${0.2 + 0.4 * avg})`, stroke: "#4ade80" });
          el(svg, "text", { x: x0 + 3.5 * c, y: y0 + 159, fill: t.fg, "font-size": 12, "text-anchor": "middle" }, avg.toFixed(2));
        }
      });
      el(svg, "text", { x: 380, y: 232, fill: t.zero, "font-size": 12, "text-anchor": "middle" }, p >= 1 ? "1,024 numbers in all, one per channel → a single dense layer to 1,000 classes" : "7 × 7 map per channel (49 numbers each)");
      $("gapOut").textContent = p >= 1 ? "Each channel became the average of its 49 values. The dense layer now has 1,024 × 1,000 weights instead of 50,176 × 1,000, and the network no longer cares where in the image a feature appeared, only how strongly." : "Before pooling: 7 × 7 × 1,024 = 50,176 numbers.";
    }
    $("gapRun").addEventListener("click", () => { cancelAnimationFrame(raf); const t0 = performance.now(); const f = (now) => { p = Math.min(1, (now - t0) / 1200); draw(); if (p < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); });
    window.onRetheme.push(draw); draw();
  })();
})();
