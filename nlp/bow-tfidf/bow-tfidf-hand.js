/* =========================================================
   BAG OF WORDS & TF-IDF: the worked-by-hand figures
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

  /* =========================================================
     1. POURING A SENTENCE INTO THE BAG
  ========================================================= */
  (function () {
    if (!$("bgSvg")) return;
    const SENT = ["the dog bit the man", "the man bit the dog"].map((s) => s.split(" "));
    const VOC = ["the", "dog", "bit", "man"], COL = { the: "#94a3b8", dog: "#38bdf8", bit: "#f472b6", man: "#4ade80" };
    let si = 0, prog = 0, raf = null;
    function draw() {
      const t = PT(), svg = $("bgSvg"); svg.innerHTML = "";
      const S = SENT[si], wx = (i) => 140 + i * 100, px = (v) => 200 + VOC.indexOf(v) * 110, base = 250;
      el(svg, "text", { x: 20, y: 44, fill: t.zero, "font-size": 13 }, "sentence");
      S.forEach((w, i) => el(svg, "text", { x: wx(i), y: 44, fill: t.zero, "font-size": 14, "text-anchor": "middle", opacity: 0.45 }, w));
      el(svg, "path", { d: "M150,110 Q140,270 380,272 Q620,270 610,110", fill: "rgba(148,163,184,0.08)", stroke: t.zero, "stroke-width": 2 });
      el(svg, "text", { x: 620, y: 120, fill: t.zero, "font-size": 13 }, "the bag");
      const count = {}; VOC.forEach((v) => (count[v] = 0));
      S.forEach((w, i) => {
        const p = Math.max(0, Math.min(1, prog * S.length - i)), h = count[w];
        if (p >= 1) count[w]++;
        const x0 = wx(i), y0 = 40, x1 = px(w), y1 = base - 26 - h * 30;
        const x = x0 + (x1 - x0) * p, y = y0 + (y1 - y0) * p * p;
        el(svg, "rect", { x: x - 34, y: y - 18, width: 68, height: 26, rx: 6, fill: COL[w] + "55", stroke: COL[w] });
        el(svg, "text", { x, y: y, fill: t.fg, "font-size": 14, "text-anchor": "middle" }, w);
      });
      VOC.forEach((v) => {
        el(svg, "text", { x: px(v), y: base + 18, fill: COL[v], "font-size": 13, "font-weight": 700, "text-anchor": "middle" }, `${v}: ${prog >= 1 ? count[v] : "?"}`);
      });
      $("bgOut").textContent = prog < 1 ? `“${S.join(" ")}”: press Pour.` : `Vector over (the, dog, bit, man) = (${VOC.map((v) => count[v]).join(", ")}). ` + `Both sentences give exactly this vector: who bit whom is lost. Bigrams (“dog bit” vs “man bit”) would tell them apart.`;
    }
    $("bgRun").addEventListener("click", () => { cancelAnimationFrame(raf); const t0 = performance.now(); const f = (now) => { prog = Math.min(1, (now - t0) / 2600); draw(); if (prog < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); });
    pillGroup("bgs", (v) => { cancelAnimationFrame(raf); si = +v; prog = 0; draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. TF-IDF AND COSINE BY HAND
  ========================================================= */
  (function () {
    if (!$("twTab")) return;
    const DOCS = ["pilot lands plane in fog fog", "pilot bakes bread", "fog delays plane at airport", "bread and cake in oven"].map((s) => s.split(" "));
    const Q = ["pilot", "fog"], N = DOCS.length;
    const VOC = [...new Set(DOCS.flat())].sort();
    const tf = DOCS.map((d) => Object.fromEntries(VOC.map((v) => [v, d.filter((w) => w === v).length])));
    const df = Object.fromEntries(VOC.map((v) => [v, tf.filter((x) => x[v] > 0).length]));
    const idf = Object.fromEntries(VOC.map((v) => [v, Math.log10(N / df[v])]));
    const wt = (c, v) => (c > 0 ? (1 + Math.log10(c)) * idf[v] : 0);
    const W = tf.map((x) => Object.fromEntries(VOC.map((v) => [v, wt(x[v], v)])));
    const WQ = Object.fromEntries(VOC.map((v) => [v, wt(Q.filter((q) => q === v).length, v)]));
    const norm = (o) => Math.sqrt(VOC.reduce((s, v) => s + o[v] ** 2, 0));
    const cos = W.map((w) => VOC.reduce((s, v) => s + w[v] * WQ[v], 0) / (norm(w) * norm(WQ) || 1));
    let stage = 0;
    const f3 = (x) => (x === 0 ? "0" : x.toFixed(3));
    function draw() {
      let h = `<table class="data-table"><thead><tr><th>term</th>${DOCS.map((_, j) => `<th>d${j + 1}</th>`).join("")}${stage >= 1 ? "<th>df</th><th>idf = log(4/df)</th>" : ""}${stage >= 2 ? "<th>query</th>" : ""}</tr></thead><tbody>`;
      VOC.forEach((v) => {
        const qt = Q.includes(v);
        h += `<tr><td class="${qt ? "hi" : ""}">${v}</td>${DOCS.map((_, j) => `<td class="mono">${stage >= 2 ? f3(W[j][v]) : tf[j][v]}</td>`).join("")}`;
        if (stage >= 1) h += `<td class="mono">${df[v]}</td><td class="mono">${f3(idf[v])}</td>`;
        if (stage >= 2) h += `<td class="mono ${qt ? "hi" : ""}">${f3(WQ[v])}</td>`;
        h += "</tr>";
      });
      if (stage >= 3) {
        h += `<tr><td><b>length ‖w‖</b></td>${W.map((w) => `<td class="mono">${f3(norm(w))}</td>`).join("")}<td></td><td></td><td class="mono">${f3(norm(WQ))}</td></tr>`;
        h += `<tr><td><b>cosine with query</b></td>${cos.map((c) => `<td class="mono hi">${c.toFixed(3)}</td>`).join("")}<td></td><td></td><td></td></tr>`;
      }
      $("twTab").innerHTML = h + "</tbody></table>";
      const rank = cos.map((c, j) => [j + 1, c]).sort((a, b) => b[1] - a[1]);
      $("twOut").textContent = [
        "Stage 1: the bag of words. Each cell is how many times the term occurs in the document; d1 says fog twice.",
        `Stage 2: df counts documents, not occurrences. “in” is in 2 of 4 documents: idf = log(4/2) = ${f3(idf.in)}. “pilot” and “fog” are in 2 each too, so they get the same ${f3(idf.pilot)}; a term in one document only gets log 4 = ${f3(Math.log10(4))}.`,
        `Stage 3: weight = (1 + log tf) × idf. d1's “fog” (tf = 2): (1 + log 2) × ${f3(idf.fog)} = ${f3(W[0].fog)}. The query vector gets weights on pilot and fog only.`,
        `Stage 4: cosine = (w_d · w_q) / (‖w_d‖ ‖w_q‖). Ranking: ${rank.map(([d, c]) => `d${d} ${c.toFixed(3)}`).join(", ")}. d1 matches both query terms; d2 and d3 one each (d2 ranks ${cos[1] > cos[2] ? "above" : "below"} d3 because it is shorter, so “pilot” is a larger share of its vector); d4 shares nothing and scores 0.`,
      ][stage];
    }
    pillGroup("twk", (v) => { stage = +v; draw(); });
    draw();
  })();
})();
