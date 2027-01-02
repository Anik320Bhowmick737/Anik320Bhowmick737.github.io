/* =========================================================
   ATTENTION & TRANSFORMERS: the figures added from the books
   Needs js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function defsArrow(svg, id, color) {
    let d = svg.querySelector("defs"); if (!d) d = el(svg, "defs", {});
    const m = el(d, "marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    el(m, "path", { d: "M0,0 L10,5 L0,10 z", fill: color });
  }
  const C = { blue: "#38bdf8", grn: "#4ade80", amber: "#f59e0b", pink: "#f472b6", vio: "#a78bfa", yel: "#facc15" };
  const SRC = ["the", "black", "cat", "sleeps"], TGT = ["le", "chat", "noir", "dort"];

  /* 1. the bottleneck vs attention */
  (function () {
    if (!$("orSvg")) return;
    function draw() {
      const t = PT(), svg = $("orSvg"); svg.innerHTML = ""; defsArrow(svg, "orA", t.zero);
      const cell = (x, y, w, col, txt, sub) => { el(svg, "rect", { x, y, width: 64, height: 36, rx: 8, fill: col + "33", stroke: col }); el(svg, "text", { x: x + 32, y: y + 23, fill: t.fg, "font-size": 12, "text-anchor": "middle" }, txt); if (sub) el(svg, "text", { x: x + 32, y: y + 52, fill: t.zero, "font-size": 12, "text-anchor": "middle" }, sub); };
      const row = (y, attn) => {
        SRC.forEach((w, j) => { cell(20 + j * 78, y, 64, C.blue, `h${j + 1}`, w); if (j) el(svg, "line", { x1: 20 + (j - 1) * 78 + 64, y1: y + 18, x2: 20 + j * 78, y2: y + 18, stroke: t.zero, "stroke-width": 1.5, "marker-end": "url(#orA)" }); });
        TGT.forEach((w, k) => { cell(440 + k * 78, y, 64, C.vio, `s${k + 1}`, w); if (k) el(svg, "line", { x1: 440 + (k - 1) * 78 + 64, y1: y + 18, x2: 440 + k * 78, y2: y + 18, stroke: t.zero, "stroke-width": 1.5, "marker-end": "url(#orA)" }); });
        if (!attn) {
          el(svg, "circle", { cx: 385, cy: y + 18, r: 14, fill: C.amber, opacity: 0.8 });
          el(svg, "line", { x1: 20 + 3 * 78 + 64, y1: y + 18, x2: 369, y2: y + 18, stroke: C.amber, "stroke-width": 2.5, "marker-end": "url(#orA)" });
          el(svg, "line", { x1: 400, y1: y + 18, x2: 438, y2: y + 18, stroke: C.amber, "stroke-width": 2.5, "marker-end": "url(#orA)" });
          el(svg, "text", { x: 385, y: y - 6, fill: C.amber, "font-size": 12, "text-anchor": "middle" }, "one vector");
        } else {
          TGT.forEach((_, k) => SRC.forEach((_, j) => el(svg, "path", { d: `M${52 + j * 78},${y + 58} C${52 + j * 78},${y + 100} ${472 + k * 78},${y + 100} ${472 + k * 78},${y + 58}`, fill: "none", stroke: C.amber, "stroke-width": 1, opacity: 0.45 })));
          el(svg, "text", { x: 385, y: y + 112, fill: C.amber, "font-size": 12, "text-anchor": "middle" }, "every decoder step can look at every encoder state");
        }
      };
      el(svg, "text", { x: 20, y: 22, fill: t.fg, "font-size": 14, "font-weight": 700 }, "encoder–decoder (the bottleneck)");
      row(40, false);
      el(svg, "text", { x: 20, y: 178, fill: t.fg, "font-size": 14, "font-weight": 700 }, "with attention");
      row(196, true);
      el(svg, "text", { x: 20 + 1.5 * 78 + 32, y: 322, fill: C.blue, "font-size": 12, "text-anchor": "middle" }, "encoder (reads English)");
      el(svg, "text", { x: 440 + 1.5 * 78 + 32, y: 322, fill: C.vio, "font-size": 12, "text-anchor": "middle" }, "decoder (writes French)");
    }
    window.onRetheme.push(draw); draw();
  })();

  /* 2. the alignment grid, built step by step */
  (function () {
    if (!$("alTab")) return;
    const H = [[0.2, 0.9], [0.9, -0.3], [0.7, 0.6], [-0.5, 0.8]];
    const E = [[2.5, -0.5, 0.2, -1.0], [-0.8, 0.6, 2.4, -1.0], [-1.2, 2.6, 0.6, -1.2], [-1.4, -1.0, 0.0, 2.4]];
    const A = E.map((r) => { const ex = r.map(Math.exp), z = ex.reduce((a, b) => a + b); return ex.map((e) => e / z); });
    let k = 0, timer = null;
    function draw() {
      let h = `<table class="hm"><tr><th></th>${SRC.map((w) => `<th>${w}</th>`).join("")}</tr>`;
      TGT.forEach((w, t) => { h += `<tr><th class="rowh" style="${t === k - 1 ? "color:#f59e0b" : ""}">${w}</th>${A[t].map((a) => (t < k ? `<td style="background:rgba(245,158,11,${(0.08 + 0.85 * a).toFixed(2)})">${a.toFixed(2)}</td>` : `<td style="background:rgba(148,163,184,0.1)"></td>`)).join("")}</tr>`; });
      $("alTab").innerHTML = h + "</table>";
      if (k === 0) { $("alPanel").innerHTML = `<div class="mono">Encoder states (2 numbers each, for the picture): ${SRC.map((w, j) => `h(${w}) = (${H[j].join(", ")})`).join(", ")}. Press Play.</div>`; }
      else {
        const t = k - 1, c = [0, 1].map((d) => A[t].reduce((s, a, j) => s + a * H[j][d], 0)), ex = E[t].map(Math.exp), z = ex.reduce((a, b) => a + b);
        $("alPanel").innerHTML = `<h4>Writing “${TGT[t]}”</h4><div class="mono">scores e = (${E[t].join(", ")})<br>softmax: e^e = (${ex.map((v) => v.toFixed(2)).join(", ")}), sum ${z.toFixed(2)} → α = (${A[t].map((a) => a.toFixed(2)).join(", ")})<br>context c = ${A[t].map((a, j) => `${a.toFixed(2)}·(${H[j].join(", ")})`).join(" + ")} = (${c.map((v) => v.toFixed(2)).join(", ")})</div>` +
          `<div style="margin-top:6px">${t === 1 ? "“chat” (cat) draws on the third English word, not the second: the alignment bends." : t === 2 ? "“noir” (black) looks back at the second word. The crossing of these two rows is the adjective moving after the noun." : t === 3 ? "The finished grid is the alignment, learned from translation pairs alone." : "The context vector is mostly h(the): the decoder is told which word it is translating now."}</div>`;
      }
      $("alPrev").disabled = k === 0; $("alNext").disabled = k === 4;
    }
    const stop = () => { clearInterval(timer); timer = null; $("alPlay").textContent = "▶ Play"; };
    $("alNext").addEventListener("click", () => { stop(); k = Math.min(4, k + 1); draw(); });
    $("alPrev").addEventListener("click", () => { stop(); k = Math.max(0, k - 1); draw(); });
    $("alPlay").addEventListener("click", () => { if (timer) { stop(); return; } k = 0; draw(); $("alPlay").textContent = "❚❚ Pause"; timer = setInterval(() => { k++; draw(); if (k >= 4) stop(); }, 1500); });
    draw();
  })();

  /* 3. sinusoidal encodings with numbers */
  (function () {
    if (!$("peTab")) return;
    const P = [0, 1, 2, 3].map((p) => [Math.sin(p), Math.cos(p), Math.sin(0.01 * p), Math.cos(0.01 * p)]);
    $("peTab").innerHTML = P.map((r, p) => `<tr><td>${p}</td>${r.map((v) => `<td class="mono">${v.toFixed(3)}</td>`).join("")}</tr>`).join("");
    const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
    $("peTxt").innerHTML = `Dot products between positions: p₀·p₁ = ${dot(P[0], P[1]).toFixed(3)}, p₁·p₂ = ${dot(P[1], P[2]).toFixed(3)}, p₂·p₃ = ${dot(P[2], P[3]).toFixed(3)}: identical for every pair one step apart, because each equals cos(1) + cos(0.01). Two steps apart: p₀·p₂ = p₁·p₃ = ${dot(P[0], P[2]).toFixed(3)} = cos(2) + cos(0.02). Only the distance matters. The fast pair (frequency 1) changes a lot from one position to the next and tells neighbors apart; the slow pair (frequency 0.01) barely moves and keeps distant positions distinguishable.`;
  })();

  /* 4. post-norm vs pre-norm */
  (function () {
    if (!$("lnSvg")) return;
    function draw() {
      const t = PT(), svg = $("lnSvg"); svg.innerHTML = ""; defsArrow(svg, "lnA", t.zero); defsArrow(svg, "lnR", C.grn);
      const box = (x, y, txt, col) => { el(svg, "rect", { x: x - 70, y, width: 140, height: 34, rx: 8, fill: col + "33", stroke: col }); el(svg, "text", { x, y: y + 22, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, txt); };
      const plus = (x, y) => { el(svg, "circle", { cx: x, cy: y, r: 13, fill: t.bg, stroke: t.fg, "stroke-width": 1.5 }); el(svg, "text", { x, y: y + 5, fill: t.fg, "font-size": 16, "text-anchor": "middle" }, "+"); };
      const ar = (x1, y1, x2, y2, col, id) => el(svg, "line", { x1, y1, x2, y2, stroke: col || t.zero, "stroke-width": 2, "marker-end": `url(#${id || "lnA"})` });
      // post-norm (left): x → sublayer → + → LN → out
      let X = 200;
      el(svg, "text", { x: X, y: 22, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, "post-norm (original, 2017)");
      el(svg, "text", { x: X, y: 312, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, "x");
      ar(X, 298, X, 254); box(X, 220, "sublayer", C.blue); ar(X, 220, X, 178); plus(X, 164); ar(X, 151, X, 118); box(X, 84, "layer norm", C.amber); ar(X, 84, X, 46);
      el(svg, "text", { x: X, y: 40, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, "output");
      el(svg, "path", { d: `M${X},285 L${X - 110},285 L${X - 110},164 L${X - 15},164`, fill: "none", stroke: C.grn, "stroke-width": 2, "marker-end": "url(#lnR)" });
      el(svg, "text", { x: X - 116, y: 230, fill: C.grn, "font-size": 12, "text-anchor": "end" }, "residual");
      // pre-norm (right): x → LN → sublayer → + → out
      X = 560;
      el(svg, "text", { x: X, y: 22, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, "pre-norm (most models today)");
      el(svg, "text", { x: X, y: 312, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, "x");
      ar(X, 298, X, 260); box(X, 226, "layer norm", C.amber); ar(X, 226, X, 190); box(X, 156, "sublayer", C.blue); ar(X, 156, X, 114); plus(X, 100); ar(X, 87, X, 46);
      el(svg, "text", { x: X, y: 40, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, "output");
      el(svg, "path", { d: `M${X},285 L${X + 110},285 L${X + 110},100 L${X + 15},100`, fill: "none", stroke: C.grn, "stroke-width": 2, "marker-end": "url(#lnR)" });
      el(svg, "text", { x: X + 116, y: 200, fill: C.grn, "font-size": 12 }, "residual");
      el(svg, "text", { x: X + 116, y: 216, fill: C.grn, "font-size": 12 }, "(untouched)");
    }
    window.onRetheme.push(draw); draw();
  })();

  /* 5. teacher forcing: every position at once */
  (function () {
    if (!$("tfSvg")) return;
    const IN = ["<s>", "the", "plane", "landed", "safely"], OUT = ["the", "plane", "landed", "safely", "</s>"], P = [0.21, 0.08, 0.35, 0.62, 0.7];
    function draw() {
      const t = PT(), svg = $("tfSvg"); svg.innerHTML = "";
      const X = (i) => 150 + i * 122;
      el(svg, "text", { x: 10, y: 40, fill: t.zero, "font-size": 12 }, "visible input");
      el(svg, "text", { x: 10, y: 200, fill: t.zero, "font-size": 12 }, "target");
      el(svg, "text", { x: 10, y: 250, fill: t.zero, "font-size": 12 }, "P(target)");
      el(svg, "text", { x: 10, y: 280, fill: t.zero, "font-size": 12 }, "−ln P");
      OUT.forEach((o, c) => {
        IN.forEach((w, r) => {
          const vis = r <= c;
          el(svg, "rect", { x: X(c) - 50, y: 24 + r * 28, width: 100, height: 24, rx: 5, fill: vis ? "rgba(56,189,248,0.25)" : "rgba(148,163,184,0.06)", stroke: vis ? C.blue : "none" });
          el(svg, "text", { x: X(c), y: 41 + r * 28, fill: vis ? t.fg : t.zero, "font-size": 12, "text-anchor": "middle", opacity: vis ? 1 : 0.35 }, w);
        });
        el(svg, "rect", { x: X(c) - 50, y: 182, width: 100, height: 26, rx: 5, fill: "rgba(74,222,128,0.3)", stroke: C.grn });
        el(svg, "text", { x: X(c), y: 200, fill: t.fg, "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, o);
        el(svg, "text", { x: X(c), y: 250, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, P[c].toFixed(2));
        el(svg, "text", { x: X(c), y: 280, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, (-Math.log(P[c])).toFixed(3));
      });
      const L = P.reduce((s, p) => s - Math.log(p), 0) / P.length;
      $("tfOut").textContent = `Loss = average of the bottom row = ${L.toFixed(3)}. Column 3 predicts “landed” from “<s> the plane”, the true words, even if the model would have guessed “the” wrongly at column 1: that is teacher forcing. All five columns come out of one forward pass, because the mask (gray) hides each column's future.`;
    }
    window.onRetheme.push(draw); draw();
  })();

  /* 6. generation with a KV cache */
  (function () {
    if (!$("kvSvg")) return;
    const PROMPT = ["the", "pilot"], GEN = ["banked", "the", "plane", "left", "."];
    let k = 0, timer = null;
    function draw() {
      const t = PT(), svg = $("kvSvg"); svg.innerHTML = "";
      const toks = [...PROMPT, ...GEN.slice(0, k)], n = toks.length, rh = 30, y0 = 40;
      el(svg, "text", { x: 420, y: 24, fill: t.fg, "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, "cached keys K");
      el(svg, "text", { x: 250, y: 24, fill: t.fg, "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, "cached values V");
      toks.forEach((w, i) => {
        const fresh = k > 0 && i === n - 1, col = fresh ? C.grn : C.blue, y = y0 + i * rh;
        el(svg, "text", { x: 150, y: y + 17, fill: t.fg, "font-size": 12, "text-anchor": "end" }, w);
        [190, 360].forEach((x) => el(svg, "rect", { x, y, width: 120, height: rh - 6, rx: 4, fill: col + "44", stroke: col }));
        el(svg, "text", { x: 420, y: y + 16, fill: t.fg, "font-size": 11, "text-anchor": "middle" }, `k(${w})`);
        el(svg, "text", { x: 250, y: y + 16, fill: t.fg, "font-size": 11, "text-anchor": "middle" }, `v(${w})`);
      });
      if (k > 0) {
        const qy = y0 + (n - 1) * rh;
        el(svg, "rect", { x: 560, y: qy, width: 120, height: rh - 6, rx: 4, fill: C.yel + "55", stroke: C.yel });
        el(svg, "text", { x: 620, y: qy + 16, fill: t.fg, "font-size": 11, "text-anchor": "middle" }, `q(${toks[n - 1]})`);
        toks.forEach((_, i) => el(svg, "line", { x1: 560, y1: qy + 12, x2: 482, y2: y0 + i * rh + 12, stroke: C.yel, "stroke-width": 1, opacity: 0.6 }));
        el(svg, "text", { x: 620, y: qy + 44, fill: C.amber, "font-size": 12, "text-anchor": "middle" }, k < GEN.length ? `→ next: “${GEN[k]}”` : "→ done");
      } else el(svg, "text", { x: 620, y: y0 + 30, fill: t.zero, "font-size": 12, "text-anchor": "middle" }, "prompt processed: its K, V cached");
      const withC = PROMPT.length + k, without = PROMPT.length + Array.from({ length: k }, (_, i) => PROMPT.length + i + 1).reduce((a, b) => a + b, 0);
      $("kvOut").textContent = k === 0 ? "The prompt “the pilot” is processed in one parallel pass, and its keys and values go into the cache." :
        `Step ${k}: “${toks[n - 1]}” was just generated. Only its own k, v (green) and q are computed; its query attends over all ${n} cached keys. K/V computed so far: ${withC} with the cache, ${without} if every step recomputed the whole sequence.`;
    }
    const stop = () => { clearInterval(timer); timer = null; $("kvPlay").textContent = "▶ Generate"; };
    $("kvNext").addEventListener("click", () => { stop(); k = Math.min(GEN.length, k + 1); draw(); });
    $("kvReset").addEventListener("click", () => { stop(); k = 0; draw(); });
    $("kvPlay").addEventListener("click", () => { if (timer) { stop(); return; } if (k >= GEN.length) k = 0; $("kvPlay").textContent = "❚❚ Pause"; timer = setInterval(() => { k++; draw(); if (k >= GEN.length) stop(); }, 1100); });
    window.onRetheme.push(draw); draw();
  })();
})();
