/* =========================================================
   VISION TRANSFORMERS: figures and worked examples
   Needs js/theme.js (PT) and js/article.js (onRetheme)
   Nothing animates until the reader presses a button.
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const fmt = (n) => n.toLocaleString("en-US");
  const fg = () => (window.PT ? PT().fg : "#1e293b");
  const redraws = [];
  window.onRetheme = window.onRetheme || [];
  window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function arrow(svg, x1, y1, x2, y2, col) {
    el(svg, "line", { x1, y1, x2, y2, stroke: col, "stroke-width": 1.6 });
    const a = Math.atan2(y2 - y1, x2 - x1), s = 7;
    el(svg, "path", { d: `M${x2},${y2} L${x2 - s * Math.cos(a - 0.45)},${y2 - s * Math.sin(a - 0.45)} L${x2 - s * Math.cos(a + 0.45)},${y2 - s * Math.sin(a + 0.45)} Z`, fill: col });
  }
  function box(svg, x, y, w, h, fill, label, sub, col) {
    el(svg, "rect", { x, y, width: w, height: h, rx: 8, fill, stroke: col, "stroke-opacity": 0.5 });
    el(svg, "text", { x: x + w / 2, y: y + h / 2 + (sub ? -3 : 5), "text-anchor": "middle", "font-size": 13, "font-weight": 600, fill: col }, label);
    if (sub) el(svg, "text", { x: x + w / 2, y: y + h / 2 + 14, "text-anchor": "middle", "font-size": 11, fill: col, opacity: 0.8 }, sub);
  }

  /* =========================================================
     THE SCENE: a small landscape drawn in 224 × 224 units
  ========================================================= */
  const hillY = (x) => 158 + 8 * Math.sin(x / 28);
  function drawScene(ctx, s) {
    ctx.save(); ctx.scale(s, s);
    const g = ctx.createLinearGradient(0, 0, 0, 165); g.addColorStop(0, "#60a5fa"); g.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 224, 224);
    ctx.fillStyle = "#fbbf24"; ctx.beginPath(); ctx.arc(175, 45, 20, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffffff";
    [[55, 38, 22, 9], [70, 32, 14, 9], [42, 34, 12, 8]].forEach((e) => { ctx.beginPath(); ctx.ellipse(e[0], e[1], e[2], e[3], 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = "#22a34a"; ctx.beginPath(); ctx.moveTo(0, 224);
    for (let x = 0; x <= 224; x += 2) ctx.lineTo(x, hillY(x));
    ctx.lineTo(224, 224); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7c4a1e"; ctx.fillRect(155, 128, 8, 48);
    ctx.fillStyle = "#166534"; ctx.beginPath(); ctx.arc(159, 116, 22, 0, 7); ctx.fill();
    ctx.fillStyle = "#f5d0a9"; ctx.fillRect(40, 100, 80, 70);
    ctx.fillStyle = "#b91c1c"; ctx.beginPath(); ctx.moveTo(35, 100); ctx.lineTo(80, 65); ctx.lineTo(125, 100); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#bfdbfe"; ctx.fillRect(55, 112, 25, 25);
    ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 2; ctx.strokeRect(55, 112, 25, 25);
    ctx.beginPath(); ctx.moveTo(67.5, 112); ctx.lineTo(67.5, 137); ctx.moveTo(55, 124.5); ctx.lineTo(80, 124.5); ctx.stroke();
    ctx.fillStyle = "#78350f"; ctx.fillRect(92, 132, 18, 38);
    ctx.restore();
  }
  const off = document.createElement("canvas"); off.width = 224; off.height = 224;
  const offCtx = off.getContext("2d"); drawScene(offCtx, 1);
  const PIX = offCtx.getImageData(0, 0, 224, 224).data;
  const px = (x, y) => { const i = (y * 224 + x) * 4; return [PIX[i], PIX[i + 1], PIX[i + 2]]; };
  function sceneTo(cv) { const c = cv.getContext("2d"); c.imageSmoothingEnabled = false; c.clearRect(0, 0, cv.width, cv.height); c.drawImage(off, 0, 0, cv.width, cv.height); return c; }

  /* =========================================================
     1. PATCH GRID AND TOKEN COUNT
  ========================================================= */
  (function () {
    const cv = $("pgCan"); if (!cv) return;
    const btns = [...document.querySelectorAll("[data-pgp]")];
    let p = 16;
    function draw() {
      const c = sceneTo(cv), s = cv.width / 224;
      if (p > 1) {
        c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 1.2; c.beginPath();
        for (let k = 0; k <= 224; k += p) { c.moveTo(k * s, 0); c.lineTo(k * s, cv.height); c.moveTo(0, k * s); c.lineTo(cv.width, k * s); }
        c.stroke();
        c.strokeStyle = "#f43f5e"; c.lineWidth = 3; c.strokeRect(0, 0, p * s, p * s);
      }
      const n = (224 / p) ** 2, side = 224 / p;
      $("pgCap").textContent = p === 1 ? "every pixel is a token" : `${side} × ${side} patches of ${p} × ${p} pixels (first patch in red)`;
      $("pgOut").innerHTML = `patch size ${p}: tokens \\(N = (224/${p})^2 = ${fmt(n)}\\); each holds ${fmt(p * p * 3)} numbers; attention scores per head per layer \\(N^2 = ${fmt(n * n)}\\)` +
        (p === 16 ? "" : ` (${n * n > 38416 ? fmt(Math.round((n * n) / 38416)) + " times more" : fmt(Math.round(38416 / (n * n))) + " times fewer"} than with 16×16 patches)`);
      if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([$("pgOut")]).catch(() => {});
    }
    btns.forEach((b) => b.addEventListener("click", () => { p = +b.dataset.pgp; setActive(btns, b); draw(); }));
    draw();
  })();

  /* =========================================================
     2. PATCH EMBEDDING ANIMATION
  ========================================================= */
  (function () {
    const img = $("peImg"); if (!img) return;
    const strip = $("peStrip"), seq = $("peSeq");
    const P = 16, G = 14, DT = 24; // tokens drawn: first 24 of 768 numbers
    const r = rng(7), E = [];
    for (let i = 0; i < 768; i++) { const row = []; for (let j = 0; j < DT; j++) row.push((r() * 2 - 1) / 12); E.push(row); }
    const patches = [];
    for (let k = 0; k < G * G; k++) {
      const pr = Math.floor(k / G), pc = k % G, v = [], avg = [0, 0, 0];
      for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const q = px(pc * P + x, pr * P + y); v.push(q[0] / 255, q[1] / 255, q[2] / 255); avg[0] += q[0]; avg[1] += q[1]; avg[2] += q[2]; }
      const t = []; for (let j = 0; j < DT; j++) { let s = 0; for (let i = 0; i < 768; i++) s += v[i] * E[i][j]; t.push(s); }
      patches.push({ pr, pc, v, t, avg: avg.map((a) => Math.round(a / 256)) });
    }
    const tmax = Math.max(...patches.flatMap((p) => p.t.map(Math.abs)));
    let k = -1, timer = null;
    function drawImg() {
      const c = sceneTo(img), s = img.width / 224;
      c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = 1; c.beginPath();
      for (let i = 0; i <= 224; i += P) { c.moveTo(i * s, 0); c.lineTo(i * s, img.height); c.moveTo(0, i * s); c.lineTo(img.width, i * s); }
      c.stroke();
      if (k >= 0) {
        c.fillStyle = "rgba(15,23,42,0.45)";
        for (let j = 0; j < k; j++) c.fillRect(patches[j].pc * P * s, patches[j].pr * P * s, P * s, P * s);
        c.strokeStyle = "#f43f5e"; c.lineWidth = 4; c.strokeRect(patches[k].pc * P * s, patches[k].pr * P * s, P * s, P * s);
      }
    }
    function drawStrip() {
      const c = strip.getContext("2d"); c.clearRect(0, 0, strip.width, strip.height);
      c.fillStyle = fg(); c.font = "13px Inter, sans-serif";
      if (k < 0) { c.fillText("Press Play or Next patch.", 20, 40); return; }
      const p = patches[k];
      for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const q = px(p.pc * P + x, p.pr * P + y); c.fillStyle = `rgb(${q[0]},${q[1]},${q[2]})`; c.fillRect(20 + x * 7, 12 + y * 7, 7, 7); }
      c.fillStyle = fg();
      c.fillText(`patch ${k + 1} of 196`, 150, 30);
      c.fillText(`row ${p.pr + 1}, column ${p.pc + 1}`, 150, 50);
      c.fillText("16 × 16 pixels × 3 colors", 150, 70);
      c.fillText("flatten: R, G, B of pixel 1, then", 150, 100);
      c.fillText("pixel 2, … (64 numbers per row)", 150, 118);
      const y0 = 138;
      for (let i = 0; i < 768; i++) { const col = i % 64, row = Math.floor(i / 64), ch = i % 3, val = Math.round(p.v[i] * 255); c.fillStyle = ch === 0 ? `rgb(${val},0,0)` : ch === 1 ? `rgb(0,${val},0)` : `rgb(0,0,${val})`; c.fillRect(20 + col * 6, y0 + row * 7, 6, 7); }
      c.fillStyle = fg();
      c.fillText("× E  (768 × 768, learned) →  token (first 24 of 768 numbers)", 20, 244 + 12);
      for (let j = 0; j < DT; j++) { const a = p.t[j] / tmax; c.fillStyle = a >= 0 ? `rgba(56,189,248,${0.15 + 0.85 * a})` : `rgba(244,114,182,${0.15 - 0.85 * a})`; c.fillRect(20 + j * 16, 270, 15, 28); }
      c.fillStyle = fg(); c.font = "11px Inter, sans-serif";
      c.fillText("blue: positive, pink: negative (illustrative random E)", 20, 318);
    }
    function drawSeq() {
      const c = seq.getContext("2d"); c.clearRect(0, 0, seq.width, seq.height);
      const w = seq.width / 197;
      c.fillStyle = "#f59e0b"; c.fillRect(0, 4, w, 42);
      for (let j = 0; j <= k; j++) { const a = patches[j].avg; c.fillStyle = `rgb(${a[0]},${a[1]},${a[2]})`; c.fillRect((j + 1) * w, 4, w - 0.6, 42); }
      c.strokeStyle = fg(); c.globalAlpha = 0.35; c.strokeRect(0.5, 3.5, seq.width - 1, 43); c.globalAlpha = 1;
      c.fillStyle = fg(); c.font = "17px Inter, sans-serif";
      c.fillText("cls token first", 0, 68); c.textAlign = "right"; c.fillText(`${k + 1} of 196 patch tokens`, seq.width, 68); c.textAlign = "left";
    }
    function draw() {
      drawImg(); drawStrip(); drawSeq();
      $("peOut").textContent = k < 0 ? "sequence so far: the class token only" : k === 195 ? "all 196 patches embedded: with the class token, 197 tokens of 768 numbers, ready for position embeddings and the encoder" : `token ${k + 2} of 197 added (patch ${k + 1}: row ${patches[k].pr + 1}, column ${patches[k].pc + 1})`;
    }
    function stop() { if (timer) clearInterval(timer); timer = null; $("peRun").textContent = "▶ Play"; }
    $("peRun").addEventListener("click", () => {
      if (timer) { stop(); return; }
      if (k >= 195) k = -1;
      $("peRun").textContent = "❚❚ Pause";
      timer = setInterval(() => { k++; draw(); if (k >= 195) stop(); }, 70);
    });
    $("peStep").addEventListener("click", () => { stop(); if (k < 195) k++; draw(); });
    $("peReset").addEventListener("click", () => { stop(); k = -1; draw(); });
    redraws.push(draw); draw();
  })();

  /* =========================================================
     3. TOY PATCH EMBEDDING BY HAND
  ========================================================= */
  (function () {
    const host = $("tyPatch"); if (!host) return;
    const IMG = [[1, 0, 2, 1], [0, 1, 1, 0], [3, 1, 0, 2], [1, 2, 1, 1]];
    const E = [[1, 0], [0, 1], [0.5, 0.5], [-1, 1]];
    const pid = (r, c) => 1 + 2 * Math.floor(r / 2) + Math.floor(c / 2);
    let h = `<figure><table class="wg">${IMG.map((row, r) => `<tr>${row.map((v, c) => `<td class="p${pid(r, c)}">${v}</td>`).join("")}</tr>`).join("")}</table><figcaption>4×4 image, four 2×2 patches</figcaption></figure>`;
    h += `<figure><table class="wg">${E.map((row) => `<tr>${row.map((v) => `<td>${v < 0 ? "−" + Math.abs(v) : v}</td>`).join("")}</tr>`).join("")}</table><figcaption>\\(E\\), 4 × 2 (learned; numbers chosen for the example)</figcaption></figure>`;
    host.innerHTML = h;
    let t = `<table class="data-table"><thead><tr><th>patch</th><th>flattened \\(\\mathbf{x}_p\\)</th><th>\\(\\mathbf{x}_p \\cdot\\) column 1 of \\(E\\)</th><th>\\(\\mathbf{x}_p \\cdot\\) column 2</th><th>token</th></tr></thead><tbody>`;
    for (let q = 0; q < 4; q++) {
      const r0 = 2 * Math.floor(q / 2), c0 = 2 * (q % 2);
      const x = [IMG[r0][c0], IMG[r0][c0 + 1], IMG[r0 + 1][c0], IMG[r0 + 1][c0 + 1]];
      const m = (v) => (v < 0 ? "−" + Math.abs(v) : "" + v);
      const term = (j) => x.map((v, i) => `${v}·${E[i][j] < 0 ? "(" + m(E[i][j]) + ")" : E[i][j]}`).join(" + ");
      const val = (j) => x.reduce((s, v, i) => s + v * E[i][j], 0);
      t += `<tr><td><span class="wg-dot p${q + 1}"></span>${q + 1}</td><td class="mono">(${x.join(", ")})</td><td class="mono sm">${term(0)}<br>= ${m(val(0))}</td><td class="mono sm">${term(1)}<br>= ${m(val(1))}</td><td class="mono" style="white-space:nowrap"><b>(${m(val(0))}, ${m(val(1))})</b></td></tr>`;
    }
    $("tyTab").innerHTML = t + "</tbody></table>";
    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([host, $("tyTab")]).catch(() => {});
    const st = document.createElement("style");
    st.textContent = ".wg-dot{display:inline-block;width:.8em;height:.8em;border-radius:3px;margin-right:6px;vertical-align:-1px}.wg-dot.p1{background:rgba(56,189,248,.6)}.wg-dot.p2{background:rgba(244,114,182,.6)}.wg-dot.p3{background:rgba(74,222,128,.6)}.wg-dot.p4{background:rgba(245,158,11,.6)}td.mono.sm{font-size:.82rem}";
    document.head.appendChild(st);
  })();

  /* =========================================================
     4. THE WHOLE VIT (diagram + parameter count)
  ========================================================= */
  (function () {
    const svg = $("vtSvg"); if (!svg) return;
    function draw() {
      svg.innerHTML = ""; const c = fg();
      const cols = ["#38bdf8", "#f472b6", "#4ade80", "#f59e0b", "#a78bfa", "#fb7185", "#2dd4bf", "#facc15", "#60a5fa"];
      // image 3x3
      for (let i = 0; i < 9; i++) el(svg, "rect", { x: 20 + (i % 3) * 30, y: 40 + Math.floor(i / 3) * 30, width: 28, height: 28, rx: 3, fill: cols[i], "fill-opacity": 0.75 });
      el(svg, "text", { x: 64, y: 28, "text-anchor": "middle", "font-size": 12, fill: c }, "image");
      el(svg, "text", { x: 64, y: 148, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.8 }, "224 × 224 × 3");
      arrow(svg, 115, 85, 145, 85, c);
      // flattened strips
      for (let i = 0; i < 9; i++) el(svg, "rect", { x: 150, y: 30 + i * 12, width: 70, height: 9, rx: 2, fill: cols[i], "fill-opacity": 0.75 });
      el(svg, "text", { x: 185, y: 152, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.8 }, "196 × 768 (flattened)");
      arrow(svg, 225, 85, 250, 85, c);
      box(svg, 252, 60, 78, 50, "rgba(167,139,250,0.2)", "× E", "768 → 768", c);
      arrow(svg, 330, 85, 352, 85, c);
      // tokens column: cls + 9
      el(svg, "rect", { x: 356, y: 22, width: 60, height: 10, rx: 2, fill: "#f59e0b" });
      el(svg, "text", { x: 422, y: 31, "font-size": 11, fill: c }, "cls");
      for (let i = 0; i < 9; i++) el(svg, "rect", { x: 356, y: 36 + i * 12, width: 60, height: 9, rx: 2, fill: cols[i], "fill-opacity": 0.45, stroke: cols[i] });
      el(svg, "text", { x: 386, y: 160, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.8 }, "197 × 768");
      el(svg, "text", { x: 445, y: 90, "font-size": 20, fill: c }, "+");
      for (let i = 0; i < 10; i++) el(svg, "rect", { x: 466, y: 22 + i * 12, width: 40, height: 9, rx: 2, fill: "#94a3b8", "fill-opacity": 0.5 });
      el(svg, "text", { x: 486, y: 160, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.8 }, "E_pos, 197 × 768");
      arrow(svg, 486, 170, 486, 200, c);
      // encoder
      el(svg, "rect", { x: 346, y: 205, width: 280, height: 110, rx: 10, fill: "rgba(56,189,248,0.12)", stroke: c, "stroke-opacity": 0.5 });
      el(svg, "text", { x: 486, y: 228, "text-anchor": "middle", "font-size": 13, "font-weight": 600, fill: c }, "transformer encoder block");
      el(svg, "text", { x: 486, y: 250, "text-anchor": "middle", "font-size": 11, fill: c }, "LayerNorm → multi-head attention, + residual");
      el(svg, "text", { x: 486, y: 268, "text-anchor": "middle", "font-size": 11, fill: c }, "LayerNorm → MLP (768 → 3072 → 768), + residual");
      el(svg, "text", { x: 486, y: 300, "text-anchor": "middle", "font-size": 12, "font-weight": 600, fill: c }, "× 12 blocks (ViT-Base)");
      arrow(svg, 346, 260, 322, 260, c);
      el(svg, "rect", { x: 258, y: 254, width: 60, height: 12, rx: 2, fill: "#f59e0b" });
      el(svg, "text", { x: 288, y: 285, "text-anchor": "middle", "font-size": 11, fill: c }, "cls output (768)");
      arrow(svg, 256, 260, 250, 260, c);
      box(svg, 148, 235, 100, 50, "rgba(244,114,182,0.18)", "LN + linear", "768 → 1000", c);
      arrow(svg, 148, 260, 118, 260, c);
      box(svg, 18, 235, 98, 50, "rgba(74,222,128,0.18)", "softmax", "P(class)", c);
      el(svg, "text", { x: 67, y: 310, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.8 }, "e.g. airplane 0.91");
      el(svg, "text", { x: 600, y: 44, "font-size": 11, fill: c, opacity: 0.85 }, "patch tokens keep their");
      el(svg, "text", { x: 600, y: 60, "font-size": 11, fill: c, opacity: 0.85 }, "outputs too; a classifier");
      el(svg, "text", { x: 600, y: 76, "font-size": 11, fill: c, opacity: 0.85 }, "ignores them, but detection");
      el(svg, "text", { x: 600, y: 92, "font-size": 11, fill: c, opacity: 0.85 }, "and segmentation models");
      el(svg, "text", { x: 600, y: 108, "font-size": 11, fill: c, opacity: 0.85 }, "(like SAM) use them all");
      el(svg, "text", { x: 20, y: 360, "font-size": 11, fill: c, opacity: 0.7 }, "Drawn with 9 patches; the real ViT-B/16 on 224×224 has 196.");
    }
    redraws.push(draw); draw();
    const D = 768, L = 12, C = 1000, N = 196;
    const rows = [
      ["patch embedding E and its bias", `${D}·${D} + ${D}`, D * D + D],
      ["class token", `${D}`, D],
      ["position embeddings", `${N + 1} · ${D}`, (N + 1) * D],
      ["12 encoder blocks", `12 · (12·${D}² + 13·${D})`, L * (12 * D * D + 13 * D)],
      ["final layer norm", `2 · ${D}`, 2 * D],
      ["classification head", `${D}·${C} + ${C}`, D * C + C],
    ];
    const tot = rows.reduce((s, r) => s + r[2], 0);
    $("vtTab").innerHTML = rows.map((r) => `<tr><td>${r[0]}</td><td class="mono">${r[1]}</td><td class="mono">${fmt(r[2])}</td></tr>`).join("") + `<tr class="best"><td>total</td><td></td><td class="mono">${fmt(tot)} ≈ 86.6M</td></tr>`;
  })();

  /* =========================================================
     5. RECEPTIVE FIELD: CNN vs ViT
  ========================================================= */
  (function () {
    const svg = $("rfSvg"); if (!svg) return;
    let L = 0; const n = 9, cs = 28, mid = 4;
    function grid(x0, title, reach) {
      const c = fg();
      el(svg, "text", { x: x0 + (n * cs) / 2, y: 22, "text-anchor": "middle", "font-size": 14, "font-weight": 600, fill: c }, title);
      let cnt = 0;
      for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
        const on = reach(r, q); if (on) cnt++;
        el(svg, "rect", { x: x0 + q * cs, y: 36 + r * cs, width: cs - 2, height: cs - 2, rx: 3, fill: r === mid && q === mid ? "#f43f5e" : on ? "#38bdf8" : "#94a3b8", "fill-opacity": r === mid && q === mid ? 0.9 : on ? 0.55 : 0.15 });
      }
      return cnt;
    }
    function draw() {
      svg.innerHTML = ""; const c = fg();
      const a = grid(60, "CNN with 3×3 kernels", (r, q) => Math.abs(r - mid) <= L && Math.abs(q - mid) <= L);
      const b = grid(450, "ViT (self-attention)", (r, q) => L >= 1 || (r === mid && q === mid));
      el(svg, "text", { x: 60 + (n * cs) / 2, y: 310, "text-anchor": "middle", "font-size": 13, fill: c }, `after ${L} layer${L === 1 ? "" : "s"}: ${a} of 81 patches`);
      el(svg, "text", { x: 450 + (n * cs) / 2, y: 310, "text-anchor": "middle", "font-size": 13, fill: c }, `after ${L} layer${L === 1 ? "" : "s"}: ${b} of 81 patches`);
    }
    $("rfPrev").addEventListener("click", () => { L = Math.max(0, L - 1); draw(); });
    $("rfNext").addEventListener("click", () => { L = Math.min(4, L + 1); draw(); });
    redraws.push(draw); draw();
  })();

  /* =========================================================
     6. SWIN WINDOWS
  ========================================================= */
  (function () {
    const svg = $("swSvg"); if (!svg) return;
    const btns = [...document.querySelectorAll("[data-swl]")];
    const n = 8, M = 4, cs = 38, X0 = 30, Y0 = 34;
    const PAL = ["#38bdf8", "#f472b6", "#4ade80", "#f59e0b", "#a78bfa", "#fb7185", "#2dd4bf", "#facc15", "#60a5fa"];
    let mode = 0, sel = [3, 3];
    const regW = (r, c) => Math.floor(r / M) * 2 + Math.floor(c / M);
    const band = (v) => (v < 2 ? 0 : v < 6 ? 1 : 2);
    const shW = (r, c) => band(r) * 3 + band(c);
    function reach(r, c) {
      if (mode === 0) return regW(r, c) === regW(sel[0], sel[1]);
      if (mode === 1) return shW(r, c) === shW(sel[0], sel[1]);
      const ws = new Set();
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (regW(i, j) === regW(sel[0], sel[1])) ws.add(shW(i, j));
      return ws.has(shW(r, c));
    }
    function draw() {
      svg.innerHTML = ""; const col = fg();
      const wid = mode === 1 ? shW : regW;
      el(svg, "text", { x: X0 + (n * cs) / 2, y: 22, "text-anchor": "middle", "font-size": 13, "font-weight": 600, fill: col }, mode === 0 ? "layer l: 4 windows of 4×4" : mode === 1 ? "layer l + 1: grid shifted by 2 (9 windows)" : "reach of the red patch after l and l + 1");
      let cnt = 0;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const on = reach(r, c); if (on) cnt++;
        const isSel = r === sel[0] && c === sel[1];
        const rc = el(svg, "rect", { x: X0 + c * cs, y: Y0 + r * cs, width: cs - 3, height: cs - 3, rx: 4, fill: isSel ? "#f43f5e" : PAL[wid(r, c)], "fill-opacity": isSel ? 0.95 : on ? 0.75 : 0.16, stroke: on ? col : "none", "stroke-opacity": 0.4, style: "cursor:pointer" });
        rc.addEventListener("click", () => { sel = [r, c]; draw(); });
      }
      // window borders
      const lines = mode === 1 ? [2, 6] : [4];
      lines.forEach((v) => {
        el(svg, "line", { x1: X0 + v * cs - 1.5, y1: Y0 - 4, x2: X0 + v * cs - 1.5, y2: Y0 + n * cs + 1, stroke: col, "stroke-width": 2.5 });
        el(svg, "line", { x1: X0 - 4, y1: Y0 + v * cs - 1.5, x2: X0 + n * cs + 1, y2: Y0 + v * cs - 1.5, stroke: col, "stroke-width": 2.5 });
      });
      // right panel
      const RX = 400;
      if (mode === 1) {
        el(svg, "text", { x: RX + 160, y: 22, "text-anchor": "middle", "font-size": 13, "font-weight": 600, fill: col }, "what Swin computes: cyclic shift");
        const s = 26, RY = 40;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const or = (r + 2) % n, oc = (c + 2) % n; // content that lands at (r,c) after rolling up-left by 2
          el(svg, "rect", { x: RX + 50 + c * s, y: RY + r * s, width: s - 2, height: s - 2, rx: 3, fill: or === sel[0] && oc === sel[1] ? "#f43f5e" : PAL[shW(or, oc)], "fill-opacity": 0.7 });
        }
        [4].forEach((v) => {
          el(svg, "line", { x1: RX + 50 + v * s - 1, y1: RY - 3, x2: RX + 50 + v * s - 1, y2: RY + n * s, stroke: col, "stroke-width": 2.5 });
          el(svg, "line", { x1: RX + 47, y1: RY + v * s - 1, x2: RX + 50 + n * s, y2: RY + v * s - 1, stroke: col, "stroke-width": 2.5 });
        });
        el(svg, "text", { x: RX + 20, y: RY + n * s + 24, "font-size": 11, fill: col }, "roll the map 2 up and 2 left: the 9 ragged windows");
        el(svg, "text", { x: RX + 20, y: RY + n * s + 40, "font-size": 11, fill: col }, "pack into 4 full 4×4 windows. A mask blocks attention");
        el(svg, "text", { x: RX + 20, y: RY + n * s + 56, "font-size": 11, fill: col }, "between different colors inside one window.");
      } else {
        el(svg, "text", { x: RX + 165, y: 22, "text-anchor": "middle", "font-size": 13, "font-weight": 600, fill: col }, "between stages: patch merging");
        const stg = [[8, 12, "8 × 8 × C"], [4, 24, "4 × 4 × 2C"], [2, 48, "2 × 2 × 4C"]];
        let x = RX + 10;
        stg.forEach((st, i) => {
          for (let r = 0; r < st[0]; r++) for (let c = 0; c < st[0]; c++) el(svg, "rect", { x: x + c * st[1], y: 60 + r * st[1], width: st[1] - 2, height: st[1] - 2, rx: 2, fill: "#38bdf8", "fill-opacity": 0.25 + 0.2 * i });
          el(svg, "text", { x: x + 48, y: 180, "text-anchor": "middle", "font-size": 12, fill: col }, st[2]);
          if (i < 2) arrow(svg, x + 102, 108, x + 118, 108, col);
          x += 124;
        });
        el(svg, "text", { x: RX + 10, y: 226, "font-size": 12, fill: col }, "each 2×2 group (4C numbers) → linear → 2C:");
        el(svg, "text", { x: RX + 10, y: 244, "font-size": 12, fill: col }, "half the resolution, double the channels,");
        el(svg, "text", { x: RX + 10, y: 262, "font-size": 12, fill: col }, "like a stride-2 stage of a CNN");
      }
      const txt = mode === 0 ? `regular windows: the red patch attends to the ${cnt} patches of its own window only` : mode === 1 ? `shifted windows: the red patch's window now has ${cnt} patches, some from other regular windows` : `after one regular and one shifted layer, information from ${cnt} of 64 patches can reach the red patch`;
      $("swOut").textContent = txt + " (click any patch)";
    }
    btns.forEach((b) => b.addEventListener("click", () => { mode = +b.dataset.swl; setActive(btns, b); draw(); }));
    redraws.push(draw); draw();
  })();

  /* =========================================================
     7. DETR PIPELINE
  ========================================================= */
  (function () {
    const svg = $("dtSvg"); if (!svg) return;
    function draw() {
      svg.innerHTML = ""; const c = fg();
      box(svg, 6, 80, 80, 60, "rgba(148,163,184,0.18)", "image", "H × W × 3", c);
      arrow(svg, 86, 110, 104, 110, c);
      box(svg, 106, 80, 100, 60, "rgba(245,158,11,0.18)", "CNN backbone", "ResNet-50", c);
      arrow(svg, 206, 110, 224, 110, c);
      box(svg, 226, 80, 108, 60, "rgba(167,139,250,0.18)", "1×1 conv", "2048 → 256", c);
      el(svg, "text", { x: 280, y: 158, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.85 }, "H/32 · W/32 vectors");
      el(svg, "text", { x: 280, y: 172, "text-anchor": "middle", "font-size": 11, fill: c, opacity: 0.85 }, "+ position encodings");
      arrow(svg, 334, 110, 352, 110, c);
      box(svg, 354, 80, 110, 60, "rgba(56,189,248,0.18)", "encoder", "self-attention", c);
      arrow(svg, 464, 110, 482, 110, c);
      box(svg, 484, 80, 110, 60, "rgba(56,189,248,0.28)", "decoder", "cross-attention", c);
      for (let i = 0; i < 6; i++) el(svg, "rect", { x: 492 + i * 16, y: 14, width: 12, height: 22, rx: 3, fill: "#f472b6", "fill-opacity": 0.6 });
      el(svg, "text", { x: 539, y: 52, "text-anchor": "middle", "font-size": 11, fill: c }, "100 object queries");
      arrow(svg, 539, 56, 539, 78, c);
      arrow(svg, 594, 110, 612, 110, c);
      const outs = [["cat", "box"], ["∅", ""], ["dog", "box"], ["∅", ""], ["…", ""]];
      outs.forEach((o, i) => {
        el(svg, "rect", { x: 616, y: 40 + i * 30, width: 136, height: 24, rx: 5, fill: o[0] === "∅" || o[0] === "…" ? "rgba(148,163,184,0.15)" : "rgba(74,222,128,0.25)" });
        el(svg, "text", { x: 684, y: 57 + i * 30, "text-anchor": "middle", "font-size": 12, fill: c }, o[1] ? `(${o[0]}, ${o[1]})` : o[0] === "∅" ? "∅ (no object)" : "… 100 in all");
      });
      el(svg, "text", { x: 603, y: 210, "font-size": 11, fill: c, opacity: 0.85 }, "shared FFN per query");
      el(svg, "text", { x: 6, y: 210, "font-size": 11, fill: c, opacity: 0.85 }, "No anchor boxes, no duplicate-removal step:");
      el(svg, "text", { x: 6, y: 226, "font-size": 11, fill: c, opacity: 0.85 }, "each query outputs one object or ∅.");
    }
    redraws.push(draw); draw();
  })();

  /* =========================================================
     8. HUNGARIAN MATCHING BY HAND
  ========================================================= */
  (function () {
    const host = $("hgCost"); if (!host) return;
    const OBJ = ["cat", "dog"];
    const PR = [
      { P: [0.1, 0.7], d: [0.9, 0.2] },
      { P: [0.8, 0.1], d: [0.15, 0.8] },
      { P: [0.5, 0.3], d: [0.3, 0.6] },
      { P: [0.05, 0.05], d: [0.7, 0.7] },
    ];
    const cost = (o, p) => -PR[p].P[o] + PR[p].d[o];
    const f2 = (v) => (Math.abs(v) < 0.005 ? "0.00" : (v < 0 ? "−" : "") + Math.abs(v).toFixed(2));
    const sum2 = (a, b) => `${f2(a)} ${b < 0 ? "−" : "+"} ${f2(Math.abs(b))}`;
    let h = `<table class="data-table"><thead><tr><th>cost</th>${PR.map((_, i) => `<th>prediction ${i + 1}</th>`).join("")}</tr></thead><tbody>`;
    OBJ.forEach((o, oi) => { h += `<tr><td><b>${o}</b></td>${PR.map((p, pi) => `<td class="mono">−${p.P[oi]} + ${p.d[oi]}<br>= <b>${f2(cost(oi, pi))}</b></td>`).join("")}</tr>`; });
    host.innerHTML = h + "</tbody></table>";
    const A = [];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) A.push([a, b, cost(0, a) + cost(1, b)]);
    let timer = null;
    function show(n) {
      let best = -1;
      for (let i = 0; i < n; i++) if (best < 0 || A[i][2] < A[best][2]) best = i;
      let t = `<table class="data-table"><thead><tr><th>#</th><th>cat →</th><th>dog →</th><th>total cost</th></tr></thead><tbody>`;
      for (let i = 0; i < n; i++) t += `<tr class="${i === best ? "best" : ""}"><td>${i + 1}</td><td>prediction ${A[i][0] + 1}</td><td>prediction ${A[i][1] + 1}</td><td class="mono">${sum2(cost(0, A[i][0]), cost(1, A[i][1]))} = ${f2(A[i][2])}</td></tr>`;
      $("hgList").innerHTML = n ? t + "</tbody></table>" : "";
      if (n === A.length) {
        const w = A[best], rest = [0, 1, 2, 3].filter((i) => i !== w[0] && i !== w[1]).map((i) => i + 1);
        $("hgOut").textContent = `best of all 12: cat ↔ prediction ${w[0] + 1}, dog ↔ prediction ${w[1] + 1}, total ${f2(w[2])}. Predictions ${rest.join(" and ")} are trained toward ∅. Prediction 3 was a weaker duplicate of the cat; because the cat is already claimed, the loss now pushes it to say "no object", which is how DETR learns not to repeat itself.`;
      } else $("hgOut").textContent = n ? `checked ${n} of 12 assignments; cheapest so far highlighted` : "";
    }
    $("hgRun").addEventListener("click", () => {
      if (timer) clearInterval(timer);
      let n = 0; show(0);
      timer = setInterval(() => { n++; show(n); if (n >= A.length) { clearInterval(timer); timer = null; } }, 350);
    });
  })();

  /* =========================================================
     9. SAM: NESTED MASKS FROM A CLICK
  ========================================================= */
  (function () {
    const cv = $("samCan"); if (!cv) return;
    const T = {
      sun: (x, y) => (x - 175) ** 2 + (y - 45) ** 2 < 400,
      cloud: (x, y) => [[55, 38, 22, 9], [70, 32, 14, 9], [42, 34, 12, 8]].some((e) => ((x - e[0]) / e[2]) ** 2 + ((y - e[1]) / e[3]) ** 2 < 1),
      ground: (x, y) => y > hillY(x),
      trunk: (x, y) => x >= 155 && x <= 163 && y >= 128 && y <= 176,
      crown: (x, y) => (x - 159) ** 2 + (y - 116) ** 2 < 484,
      body: (x, y) => x >= 40 && x <= 120 && y >= 100 && y <= 170,
      roof: (x, y) => y >= 65 && y <= 100 && Math.abs(x - 80) <= ((y - 65) * 45) / 35,
      window: (x, y) => x >= 55 && x <= 80 && y >= 112 && y <= 137,
      door: (x, y) => x >= 92 && x <= 110 && y >= 132 && y <= 170,
    };
    const house = (x, y) => T.body(x, y) || T.roof(x, y);
    const tree = (x, y) => (T.trunk(x, y) || T.crown(x, y)) && !house(x, y);
    const grass = (x, y) => T.ground(x, y) && !house(x, y) && !tree(x, y);
    const sky = (x, y) => !T.ground(x, y) && !house(x, y) && !tree(x, y) && !T.sun(x, y) && !T.cloud(x, y);
    function regions(x, y) {
      if (T.door(x, y)) return [["door", T.door], ["front wall", T.body], ["whole house", house]];
      if (T.window(x, y)) {
        const qx = x < 67.5, qy = y < 124.5;
        return [["one pane", (a, b) => T.window(a, b) && a < 67.5 === qx && b < 124.5 === qy], ["window", T.window], ["whole house", house]];
      }
      if (T.roof(x, y)) return [["roof", T.roof], ["whole house", house]];
      if (T.body(x, y)) return [["front wall", T.body], ["whole house", house]];
      if (T.crown(x, y)) return [["leaves", (a, b) => T.crown(a, b) && !house(a, b)], ["whole tree", tree]];
      if (T.trunk(x, y)) return [["trunk", (a, b) => T.trunk(a, b) && !T.crown(a, b)], ["whole tree", tree]];
      if (T.ground(x, y)) return [["grass", grass]];
      if (T.sun(x, y)) return [["sun", T.sun]];
      if (T.cloud(x, y)) return [["cloud", T.cloud]];
      return [["sky", sky]];
    }
    function drawMain(pt) {
      const c = sceneTo(cv);
      if (pt) { const s = cv.width / 224; c.fillStyle = "#22c55e"; c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(pt[0] * s, pt[1] * s, 9, 0, 7); c.fill(); c.stroke(); }
    }
    function maskCanvas(test) {
      const m = document.createElement("canvas"); m.width = 224; m.height = 224;
      const mc = m.getContext("2d"), im = mc.createImageData(224, 224); let area = 0;
      for (let y = 0; y < 224; y++) for (let x = 0; x < 224; x++) {
        const i = (y * 224 + x) * 4, inside = test(x + 0.5, y + 0.5);
        if (inside) { area++; im.data[i] = PIX[i] * 0.55 + 59 * 0.45; im.data[i + 1] = PIX[i + 1] * 0.55 + 130 * 0.45; im.data[i + 2] = PIX[i + 2] * 0.55 + 246 * 0.45; }
        else { im.data[i] = PIX[i] * 0.28; im.data[i + 1] = PIX[i + 1] * 0.28; im.data[i + 2] = PIX[i + 2] * 0.28; }
        im.data[i + 3] = 255;
      }
      mc.putImageData(im, 0, 0); return [m, area];
    }
    const host = $("samMasks");
    host.innerHTML = `<p class="viz-caption" style="margin:0">Masks appear here after a click.</p>`;
    cv.addEventListener("click", (ev) => {
      const r = cv.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width) * 224, y = ((ev.clientY - r.top) / r.height) * 224;
      drawMain([x, y]);
      const R = regions(x, y);
      host.innerHTML = "";
      const names = [];
      R.forEach((reg, i) => {
        const [m, area] = maskCanvas(reg[1]);
        const f = document.createElement("figure"), c2 = document.createElement("canvas");
        c2.width = 224; c2.height = 224; c2.getContext("2d").drawImage(m, 0, 0);
        const cap = document.createElement("figcaption");
        cap.textContent = `mask ${i + 1}: ${reg[0]} (${((100 * area) / (224 * 224)).toFixed(1)}% of image)`;
        f.appendChild(c2); f.appendChild(cap); host.appendChild(f); names.push(reg[0]);
      });
      $("samOut").textContent = R.length > 1 ? `one click, ${R.length} sensible answers: ${names.join(" ⊂ ")}. SAM returns up to three such masks with a quality score each, instead of guessing one.` : `here the click is unambiguous: only "${names[0]}" makes sense, so the nested masks would coincide.`;
    });
    drawMain(null);
  })();

  if (window.lucide) lucide.createIcons();
})();
