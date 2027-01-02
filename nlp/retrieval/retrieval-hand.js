/* =========================================================
   RETRIEVAL: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function defsArrow(svg, id, color) {
    let d = svg.querySelector("defs"); if (!d) d = el(svg, "defs", {});
    const m = el(d, "marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    el(m, "path", { d: "M0,0 L10,5 L0,10 z", fill: color });
  }

  /* =========================================================
     1. THE PIPELINE
  ========================================================= */
  (function () {
    if (!$("irPipe")) return;
    function draw() {
      const t = PT(), svg = $("irPipe"); svg.innerHTML = ""; defsArrow(svg, "ipA", t.zero);
      const box = (x, y, w, txt, col, sub) => {
        el(svg, "rect", { x, y, width: w, height: 48, rx: 10, fill: col + "33", stroke: col, "stroke-width": 1.5 });
        el(svg, "text", { x: x + w / 2, y: y + (sub ? 21 : 29), fill: t.fg, "font-size": 13, "font-weight": 600, "text-anchor": "middle" }, txt);
        if (sub) el(svg, "text", { x: x + w / 2, y: y + 38, fill: t.zero, "font-size": 11, "text-anchor": "middle" }, sub);
      };
      const ar = (x1, y1, x2, y2) => el(svg, "line", { x1, y1, x2, y2, stroke: t.zero, "stroke-width": 2, "marker-end": "url(#ipA)" });
      el(svg, "text", { x: 10, y: 22, fill: "#a78bfa", "font-size": 13, "font-weight": 700 }, "OFFLINE, once");
      box(10, 34, 130, "documents", "#a78bfa", "millions of them"); ar(140, 58, 180, 58);
      box(180, 34, 150, "tokenize", "#a78bfa", "lowercase, stem"); ar(330, 58, 370, 58);
      box(370, 34, 170, "inverted index", "#4ade80", "term → postings list");
      el(svg, "text", { x: 10, y: 142, fill: "#38bdf8", "font-size": 13, "font-weight": 700 }, "ONLINE, per query");
      box(10, 154, 110, "query", "#38bdf8", "“fog landing”"); ar(120, 178, 150, 178);
      box(150, 154, 110, "tokenize", "#38bdf8", "same rules"); ar(260, 178, 290, 178);
      box(290, 154, 140, "read postings", "#38bdf8", "only the query's terms"); ar(430, 178, 460, 178);
      box(460, 154, 130, "score", "#38bdf8", "BM25 per doc"); ar(590, 178, 620, 178);
      box(620, 154, 130, "top k", "#f59e0b", "ranked results");
      el(svg, "line", { x1: 455, y1: 82, x2: 360, y2: 150, stroke: "#4ade80", "stroke-width": 2, "stroke-dasharray": "5 4", "marker-end": "url(#ipA)" });
    }
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. INTERSECTING TWO POSTINGS LISTS
  ========================================================= */
  (function () {
    if (!$("mgSvg")) return;
    const A = [1, 2, 4, 11, 31, 45, 173, 174], B = [2, 31, 54, 101];
    const steps = []; (function () { let i = 0, j = 0; const out = []; while (i < A.length && j < B.length) { const s = { i, j, a: A[i], b: B[j] }; if (A[i] === B[j]) { out.push(A[i]); s.match = true; i++; j++; } else if (A[i] < B[j]) { s.adv = "A"; i++; } else { s.adv = "B"; j++; } s.out = out.slice(); steps.push(s); } })();
    let k = -1, timer = null;
    function draw() {
      const t = PT(), svg = $("mgSvg"); svg.innerHTML = "";
      const s = k >= 0 ? steps[k] : null, cw = 60;
      const row = (L, y, name, idx) => {
        el(svg, "text", { x: 10, y: y + 26, fill: t.fg, "font-size": 14, "font-weight": 700 }, name);
        L.forEach((v, q) => {
          const x = 120 + q * (cw + 6), cur = s && q === idx, hit = s && s.out.includes(v);
          el(svg, "rect", { x, y, width: cw, height: 40, rx: 6, fill: hit ? "rgba(74,222,128,0.4)" : cur ? "rgba(245,158,11,0.35)" : "rgba(148,163,184,0.15)", stroke: cur ? "#f59e0b" : "none", "stroke-width": 2 });
          el(svg, "text", { x: x + cw / 2, y: y + 26, fill: t.fg, "font-size": 15, "text-anchor": "middle" }, v);
        });
      };
      row(A, 20, "Brutus", s ? s.i : -1); row(B, 90, "Calpurnia", s ? s.j : -1);
      el(svg, "text", { x: 10, y: 180, fill: "#4ade80", "font-size": 14, "font-weight": 700 }, `result: ${s ? s.out.join(", ") || "(none yet)" : ""}`);
      $("mgOut").textContent = !s ? `Both pointers start at the first ID. ${steps.length} comparisons will be needed in all.` :
        s.match ? `Comparison ${k + 1}: ${s.a} = ${s.b}, a match. Output it and advance both pointers.` : `Comparison ${k + 1}: ${s.a} ${s.adv === "A" ? "<" : ">"} ${s.b}, so advance the ${s.adv === "A" ? "Brutus" : "Calpurnia"} pointer.` +
        (k === steps.length - 1 ? ` A list is exhausted: done after ${steps.length} comparisons, at most 8 + 4 = 12 in general, however many plays there are.` : "");
    }
    const stop = () => { clearInterval(timer); timer = null; $("mgPlay").textContent = "▶ Play"; };
    $("mgStep").addEventListener("click", () => { stop(); if (k < steps.length - 1) k++; draw(); });
    $("mgReset").addEventListener("click", () => { stop(); k = -1; draw(); });
    $("mgPlay").addEventListener("click", () => { if (timer) { stop(); return; } if (k >= steps.length - 1) k = -1; $("mgPlay").textContent = "❚❚ Pause"; timer = setInterval(() => { k++; draw(); if (k >= steps.length - 1) stop(); }, 900); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     3. BM25 BY HAND
  ========================================================= */
  (function () {
    if (!$("bhTab")) return;
    const N = 1000, AVG = 100, DF = { fog: 20, landing: 100 }, DOCS = [["A", 100, { fog: 2, landing: 1 }], ["B", 300, { fog: 6, landing: 0 }], ["C", 50, { fog: 1, landing: 2 }]];
    function draw() {
      const k1 = +$("bhK").value, b = +$("bhB").value; $("bhKv").textContent = k1.toFixed(1); $("bhBv").textContent = b.toFixed(2);
      const idf = (t) => Math.log(1 + (N - DF[t] + 0.5) / (DF[t] + 0.5));
      let h = `<p class="viz-caption" style="text-align:center">idf(fog) = ln(1 + ${N - DF.fog}.5 / ${DF.fog}.5) = <b>${idf("fog").toFixed(3)}</b> &nbsp;·&nbsp; idf(landing) = ln(1 + ${N - DF.landing}.5 / ${DF.landing}.5) = <b>${idf("landing").toFixed(3)}</b></p>`;
      h += `<table class="data-table"><thead><tr><th>doc</th><th>length factor K = k₁(1 − b + b·|d|/100)</th><th>fog: f → f(k₁+1)/(f+K) → × idf</th><th>landing: f → tf → × idf</th><th>BM25</th></tr></thead><tbody>`;
      const tot = {};
      DOCS.forEach(([d, L, F]) => {
        const K = k1 * (1 - b + (b * L) / AVG); tot[d] = 0;
        const cell = (t) => { const f = F[t], tf = f ? (f * (k1 + 1)) / (f + K) : 0, c = idf(t) * tf; tot[d] += c; return `${f} → ${tf.toFixed(3)} → <b>${c.toFixed(3)}</b>`; };
        const a = cell("fog"), bb = cell("landing");
        h += `<tr><td><b>${d}</b> (|d| = ${L})</td><td class="mono">${k1.toFixed(1)}(1 − ${b} + ${b}·${L / AVG}) = ${K.toFixed(3)}</td><td class="mono">${a}</td><td class="mono">${bb}</td><td class="mono"><b>${tot[d].toFixed(3)}</b></td></tr>`;
      });
      const rank = Object.entries(tot).sort((x, y) => y[1] - x[1]);
      h += `</tbody></table>`;
      $("bhTab").innerHTML = h;
      $("bhOut").textContent = `Ranking: ${rank.map((r) => r[0]).join(", ")}. ` + (rank[0][0] === "B" ? "B wins: with these settings repetition is rewarded and length barely penalized." :
        `B's six fogs earn only ${(tot.B).toFixed(2)}: saturation caps the reward for repetition, and its length (3× average) raises K so each occurrence counts for less. A and C, which contain both query words, come first. Set k₁ high and b = 0 to see raw-count behavior return.`);
    }
    ["bhK", "bhB"].forEach((id) => $(id).addEventListener("input", draw));
    draw();
  })();

  /* =========================================================
     4. PRECISION, RECALL AND AVERAGE PRECISION, RANK BY RANK
  ========================================================= */
  (function () {
    if (!$("evPlot")) return;
    const REL = [1, 0, 1, 1, 0, 0, 1, 0, 0, 1], R = 6;
    let k = 0, timer = null;
    const rows = []; (function () { let hits = 0; REL.forEach((r, i) => { hits += r; rows.push({ r, hits, p: hits / (i + 1), rc: hits / R }); }); })();
    function draw() {
      const t = PT();
      let h = `<table class="data-table"><thead><tr><th>rank</th><th>relevant?</th><th>precision</th><th>recall</th></tr></thead><tbody>`;
      rows.forEach((o, i) => { h += `<tr class="${i + 1 === k ? "now" : i + 1 > k ? "later" : ""}"><td>${i + 1}</td><td class="${o.r ? "rel" : ""}">${o.r ? "✓ yes" : "no"}</td><td class="mono">${i < k ? `${o.hits}/${i + 1} = ${o.p.toFixed(3)}` : ""}</td><td class="mono">${i < k ? `${o.hits}/6 = ${o.rc.toFixed(3)}` : ""}</td></tr>`; });
      $("evTab").innerHTML = h + "</tbody></table>";
      const sh = rows.slice(0, k);
      Plotly.react("evPlot", [
        { x: sh.map((o) => o.rc), y: sh.map((o) => o.p), mode: "lines+markers", line: { color: "#38bdf8", width: 2 }, marker: { size: sh.map((o) => (o.r ? 11 : 6)), color: sh.map((o) => (o.r ? "#4ade80" : "#94a3b8")) }, name: "after each rank" },
      ], { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 50, r: 12, t: 20, b: 46 }, showlegend: false, xaxis: { title: "recall", range: [0, 1.05], gridcolor: t.grid }, yaxis: { title: "precision", range: [0, 1.05], gridcolor: t.grid } }, cfg);
      const ps = rows.filter((o, i) => o.r && i < k).map((o) => o.p);
      $("evOut").textContent = k === 0 ? "Press Walk down. Green points on the curve are relevant documents." : k < 10 ? `Rank ${k}: ${rows[k - 1].r ? "relevant, so recall steps right and precision rises." : "not relevant, so precision drops and recall stays."}` :
        `Precision at the relevant ranks: ${ps.map((p) => p.toFixed(3)).join(", ")}, plus 0 for the relevant document never retrieved. AP = (${ps.map((p) => p.toFixed(3)).join(" + ")} + 0) / 6 = ${(ps.reduce((a, b) => a + b, 0) / 6).toFixed(3)}. Moving the relevant results to the top would push it to 1 (if all 6 were found).`;
    }
    const stop = () => { clearInterval(timer); timer = null; $("evPlay").textContent = "▶ Walk down"; };
    $("evStep").addEventListener("click", () => { stop(); if (k < 10) k++; draw(); });
    $("evReset").addEventListener("click", () => { stop(); k = 0; draw(); });
    $("evPlay").addEventListener("click", () => { if (timer) { stop(); return; } if (k >= 10) k = 0; $("evPlay").textContent = "❚❚ Pause"; timer = setInterval(() => { k++; draw(); if (k >= 10) stop(); }, 700); });
    window.onRetheme.push(draw); draw();
  })();
})();
