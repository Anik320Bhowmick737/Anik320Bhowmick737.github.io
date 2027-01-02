/* =========================================================
   CONVOLUTION VARIANTS: the worked-by-hand figures
   Needs js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  const heat = (v, m) => (v >= 0 ? `rgba(56,189,248,${Math.min(0.9, 0.12 + (0.78 * v) / m)})` : `rgba(244,114,182,${Math.min(0.9, 0.12 + (0.78 * -v) / m)})`);

  /* =========================================================
     1. A 3×3×3 KERNEL SLIDING THROUGH A VIDEO CLIP
  ========================================================= */
  (function () {
    if (!$("v3Svg")) return;
    const F = 6, S = 6, K = 3, O = F - K + 1;
    const V = Array.from({ length: F }, (_, f) => Array.from({ length: S }, (_, i) => Array.from({ length: S }, (_, j) => (i >= 2 && i <= 3 && j >= f && j <= f + 1 ? 1 : 0))));
    // kernel: (later frame) − (earlier frame), each 3×3 of ones; middle frame 0  → responds to change over time
    const out = Array.from({ length: O }, (_, t) => Array.from({ length: S - K + 1 }, (_, i) => Array.from({ length: S - K + 1 }, (_, j) => {
      let s = 0; for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) s += V[t + 2][i + a][j + b] - V[t][i + a][j + b]; return s;
    })));
    let step = -1, timer = null;
    const pos = (k) => [Math.floor(k / 16), Math.floor((k % 16) / 4), k % 4];
    function draw() {
      const t = PT(), svg = $("v3Svg"); svg.innerHTML = "";
      const c = 15, fx = (f) => 20 + f * 122, fy = () => 48;
      const cur = step >= 0 ? pos(step) : null;
      for (let f = 0; f < F; f++) {
        for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) el(svg, "rect", { x: fx(f) + j * c, y: fy(f) + i * c, width: c - 1, height: c - 1, fill: V[f][i][j] ? "#facc15" : t.bg, stroke: t.grid });
        el(svg, "text", { x: fx(f) + 3 * c, y: fy(f) + S * c + 14, fill: t.zero, "font-size": 11, "text-anchor": "middle" }, `frame ${f + 1}`);
        if (cur && f >= cur[0] && f < cur[0] + K) el(svg, "rect", { x: fx(f) + cur[2] * c - 1, y: fy(f) + cur[1] * c - 1, width: K * c + 1, height: K * c + 1, fill: "none", stroke: "#f59e0b", "stroke-width": 2.5 });
      }
      el(svg, "text", { x: 20, y: 28, fill: t.fg, "font-size": 14, "font-weight": 700 }, "input: 6 frames of 6 × 6 (time runs left to right); the kernel covers 3 consecutive frames");
      const oc = 15, ox = (f) => 80 + f * 160, oy = () => 212;
      for (let f = O - 1; f >= 0; f--) {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
          const k = f * 16 + i * 4 + j, done = k <= step;
          el(svg, "rect", { x: ox(f) + j * oc, y: oy(f) + i * oc, width: oc - 1, height: oc - 1, fill: done ? heat(out[f][i][j], 6) : t.bg, stroke: cur && cur[0] === f && cur[1] === i && cur[2] === j ? "#f59e0b" : t.grid, "stroke-width": cur && cur[0] === f && cur[1] === i && cur[2] === j ? 2.5 : 1 });
        }
        el(svg, "text", { x: ox(f) + 2 * oc, y: oy(f) + 4 * oc + 14, fill: t.zero, "font-size": 11, "text-anchor": "middle" }, `t = ${f + 1}`);
      }
      el(svg, "text", { x: 20, y: 196, fill: t.fg, "font-size": 14, "font-weight": 700 }, "output: 4 time steps of 4 × 4");
      if (!cur) { $("v3Out").textContent = "The kernel used here subtracts the earliest of its three frames from the latest (middle frame weight 0), so it responds where something changed over time: 27 weights, 3 per pixel position and frame."; return; }
      const v = out[cur[0]][cur[1]][cur[2]];
      $("v3Out").textContent = `Kernel over frames ${cur[0] + 1}–${cur[0] + 3}, rows ${cur[1] + 1}–${cur[1] + 3}, columns ${cur[2] + 1}–${cur[2] + 3}: (bright pixels in frame ${cur[0] + 3}) − (bright pixels in frame ${cur[0] + 1}) = ${v}. ` +
        (v > 0 ? "Blue: the square moved into this window." : v < 0 ? "Pink: the square moved out of this window." : "Nothing changed here.");
    }
    $("v3Play").addEventListener("click", () => { clearInterval(timer); step = -1; timer = setInterval(() => { step++; draw(); if (step >= 63) clearInterval(timer); }, 110); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. TRANSPOSED CONVOLUTION IN 1D, BY HAND
  ========================================================= */
  (function () {
    if (!$("tcTab")) return;
    const X = [1, 2, 3], S = 2, N = 7;
    let kern = "interp", k = 0;
    function draw() {
      const W = kern === "interp" ? [0.5, 1, 0.5] : [1, 1, 1];
      const f = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
      const stamp = (r) => Array.from({ length: N }, (_, p) => (p >= r * S && p < r * S + 3 ? X[r] * W[p - r * S] : null));
      const sum = Array.from({ length: N }, (_, p) => X.reduce((s, _, r) => s + (r < k ? stamp(r)[p] || 0 : 0), 0));
      const cover = Array.from({ length: N }, (_, p) => X.filter((_, r) => p >= r * S && p < r * S + 3).length);
      let h = `<table class="ct"><tr><th></th>${Array.from({ length: N }, (_, p) => `<th>out ${p}</th>`).join("")}</tr>`;
      X.forEach((x, r) => { const st = stamp(r); h += `<tr><th>${x} × w</th>${st.map((v) => (r < k && v !== null ? `<td class="${r === k - 1 ? "hot" : ""}">${f(v)}</td>` : `<td class="zero">${v === null ? "" : "·"}</td>`)).join("")}</tr>`; });
      h += `<tr><th>sum</th>${sum.map((v) => `<td><b>${k ? f(v) : ""}</b></td>`).join("")}</tr>`;
      h += `<tr><th>stamps</th>${cover.map((c) => `<td>${c}</td>`).join("")}</tr></table>`;
      $("tcTab").innerHTML = h;
      // matrix view: C is 3×7 (ordinary conv, stride 2), C^T x = y
      const C = X.map((_, r) => Array.from({ length: N }, (_, p) => (p >= r * S && p < r * S + 3 ? W[p - r * S] : 0)));
      let m = `<table class="ct"><tr><th colspan="3">Cᵀ (7×3)</th><th></th><th>x</th><th></th><th>Cᵀx</th></tr>`;
      for (let p = 0; p < N; p++) {
        const y = X.reduce((s, x, r) => s + C[r][p] * x, 0);
        m += `<tr>${X.map((_, r) => `<td class="${C[r][p] ? "" : "zero"}">${f(C[r][p])}</td>`).join("")}<td style="background:none">${p === 3 ? "×" : ""}</td><td style="background:none">${p < 3 ? X[p] : ""}</td><td style="background:none">${p === 3 ? "=" : ""}</td><td><b>${f(y)}</b></td></tr>`;
      }
      $("tcMat").innerHTML = m + "</table>";
      const full = Array.from({ length: N }, (_, p) => X.reduce((s, x, r) => s + C[r][p] * x, 0));
      $("tcOut").textContent = k < 3 ? `Stamp ${k} of 3.` + (k ? ` Input ${X[k - 1]} adds ${X[k - 1]} × (${W.join(", ")}) at outputs ${(k - 1) * S}–${(k - 1) * S + 2}.` : " Press Next stamp.") :
        kern === "interp" ? `Result (${full.map(f).join(", ")}). Positions 1, 3 and 5 (where each stamp is centered) reproduce the inputs 1, 2, 3; positions 2 and 4 receive two stamps, half of each neighbor, giving their average 1.5 and 2.5. This kernel performs linear interpolation (the two ends get only half a stamp, a border effect usually trimmed by padding).` :
        `Result (${full.map(f).join(", ")}). With a flat kernel the positions hit by two stamps (2 and 4) get two inputs' worth, the others one: a regular bright-dark pattern even though the input rises smoothly. In 2D that is the checkerboard. A learned kernel can cancel it (like the interpolating one), but nothing forces it to.`;
      $("tcPrev").disabled = k === 0; $("tcNext").disabled = k === 3;
    }
    $("tcNext").addEventListener("click", () => { k = Math.min(3, k + 1); draw(); });
    $("tcPrev").addEventListener("click", () => { k = Math.max(0, k - 1); draw(); });
    pillGroup("tck", (v) => { kern = v; draw(); });
    draw();
  })();

  /* =========================================================
     3. A 1×1 CONVOLUTION: A DENSE LAYER AT EVERY PIXEL
  ========================================================= */
  (function () {
    if (!$("pwSvg")) return;
    const CIN = 4, S = 5;
    let seed = 3; const r = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const IMG = Array.from({ length: CIN }, () => Array.from({ length: S }, () => Array.from({ length: S }, () => Math.floor(r() * 4))));
    const F = [[0.5, 0.5, 0, 0], [1, 0, -1, 0.5]], B = [0, 0];
    const OUT = F.map((w, o) => Array.from({ length: S }, (_, i) => Array.from({ length: S }, (_, j) => w.reduce((s, wc, c) => s + wc * IMG[c][i][j], B[o]))));
    let pix = 12, timer = null;
    function draw() {
      const t = PT(), svg = $("pwSvg"); svg.innerHTML = "";
      const c = 18, i0 = Math.floor(pix / S), j0 = pix % S;
      const cx = (ch) => 20 + (ch % 2) * 112, cy = (ch) => 60 + Math.floor(ch / 2) * 128;
      for (let ch = 0; ch < CIN; ch++) {
        for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
          const hot = i === i0 && j === j0;
          el(svg, "rect", { x: cx(ch) + j * c, y: cy(ch) + i * c, width: c - 1, height: c - 1, fill: hot ? "rgba(245,158,11,0.75)" : `rgba(56,189,248,${0.1 + 0.2 * IMG[ch][i][j]})`, stroke: t.grid });
          el(svg, "text", { x: cx(ch) + j * c + c / 2, y: cy(ch) + i * c + 13, fill: t.fg, "font-size": 10, "text-anchor": "middle" }, IMG[ch][i][j]);
        }
        el(svg, "text", { x: cx(ch) + (S * c) / 2, y: cy(ch) - 6, fill: t.zero, "font-size": 11, "text-anchor": "middle" }, `channel ${ch + 1}`);
      }
      el(svg, "text", { x: 20, y: 24, fill: t.fg, "font-size": 14, "font-weight": 700 }, "input: 5 × 5 × 4 channels");
      const col = IMG.map((m) => m[i0][j0]);
      // the weight boxes
      F.forEach((w, o) => {
        const y = 120 + o * 100;
        el(svg, "text", { x: 250, y: y - 8, fill: ["#4ade80", "#a78bfa"][o], "font-size": 13, "font-weight": 700 }, `filter ${o + 1}: (${w.join(", ")})`);
        el(svg, "text", { x: 250, y: y + 14, fill: t.fg, "font-size": 12 }, `${w.map((wc, ch) => `${wc}·${col[ch]}`).join(" + ")} = ${OUT[o][i0][j0]}`);
      });
      F.forEach((_, o) => {
        const ox = 540 + o * 112, oy = 110;
        el(svg, "text", { x: ox + (S * c) / 2, y: oy - 10, fill: ["#4ade80", "#a78bfa"][o], "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, `output ch ${o + 1}`);
        for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
          const k = i * S + j, done = k <= pix, v = OUT[o][i][j];
          el(svg, "rect", { x: ox + j * c, y: oy + i * c, width: c - 1, height: c - 1, fill: done ? heat(v, 3) : t.bg, stroke: k === pix ? "#f59e0b" : t.grid, "stroke-width": k === pix ? 2.5 : 1 });
          if (done) el(svg, "text", { x: ox + j * c + c / 2, y: oy + i * c + 14, fill: t.fg, "font-size": 9, "text-anchor": "middle" }, Number.isInteger(v) ? v : v.toFixed(1));
        }
      });
      $("pwOut").textContent = `Pixel (row ${i0 + 1}, column ${j0 + 1}): the channel column (${col.join(", ")}) is mixed into 2 outputs with 4 + 4 weights. The same 8 weights are used at all 25 pixels; neighbors are never looked at. 4 → 2 channels costs 4 × 2 = 8 weights (plus 2 biases), whatever the image size.`;
    }
    $("pwPlay").addEventListener("click", () => { clearInterval(timer); pix = -1; timer = setInterval(() => { pix++; draw(); if (pix >= S * S - 1) clearInterval(timer); }, 260); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     4. GROUPED CONVOLUTION: WHO SEES WHOM
  ========================================================= */
  (function () {
    if (!$("grSvg")) return;
    const C = 8, COLS = ["#38bdf8", "#f472b6", "#4ade80", "#facc15", "#a78bfa", "#fb923c", "#2dd4bf", "#f87171"];
    let g = 1;
    function draw() {
      const t = PT(), svg = $("grSvg"); svg.innerHTML = "";
      const y = (i) => 40 + i * 32, gs = C / g;
      for (let o = 0; o < C; o++) for (let i = 0; i < C; i++) {
        const go = Math.floor(o / gs), gi = Math.floor(i / gs);
        if (go === gi) el(svg, "line", { x1: 200, y1: y(i), x2: 560, y2: y(o), stroke: COLS[go], "stroke-width": 1.6, opacity: 0.75 });
      }
      for (let i = 0; i < C; i++) {
        const gi = Math.floor(i / gs);
        el(svg, "circle", { cx: 200, cy: y(i), r: 11, fill: COLS[gi], "fill-opacity": 0.35, stroke: COLS[gi] });
        el(svg, "circle", { cx: 560, cy: y(i), r: 11, fill: COLS[gi], "fill-opacity": 0.35, stroke: COLS[gi] });
        el(svg, "text", { x: 180, y: y(i) + 4, fill: t.fg, "font-size": 12, "text-anchor": "end" }, `in ${i + 1}`);
        el(svg, "text", { x: 580, y: y(i) + 4, fill: t.fg, "font-size": 12 }, `out ${i + 1}`);
      }
      el(svg, "text", { x: 200, y: 20, fill: t.fg, "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, "input channels");
      el(svg, "text", { x: 560, y: 20, fill: t.fg, "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, "output channels");
      const links = (C * C) / g;
      $("grOut").textContent = `g = ${g}: ${g} group${g > 1 ? "s" : ""} of ${gs} channel${gs > 1 ? "s" : ""}. ${links} lines, each a 3×3 slice: 3 × 3 × ${gs} × ${C} = ${9 * links} weights, ${g > 1 ? `1/${g} of` : "the same as"} the ordinary layer's 576. ` +
        (g === 8 ? "Each output sees one input channel only: spatial filtering with no channel mixing. A 1×1 convolution afterwards supplies the mixing." : g > 1 ? "Outputs in one group never see another group's inputs; networks shuffle or mix channels between layers so information can cross." : "Every output channel sees every input channel.");
    }
    pillGroup("grg", (v) => { g = +v; draw(); });
    window.onRetheme.push(draw); draw();
  })();
})();
