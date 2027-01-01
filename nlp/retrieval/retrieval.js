/* =========================================================
   INFORMATION RETRIEVAL & BM25: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 56, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  const clearPills = (attr) => document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.remove("active"));

  /* ---------- the collection, with relevance judgments for five test queries ---------- */
  const DOCS = [
   // aviation
   ["Landing in thick fog", "The pilot flew a low visibility approach and landed in thick fog using the instrument landing system, with the autopilot flying the aircraft until the last moment."],
   ["Airport closed by fog", "Dense fog closed the airport for three hours. Flights were delayed and several aircraft diverted to another runway in a nearby city."],
   ["How an autopilot works", "An autopilot holds the heading, altitude and speed of an aircraft. It reads the instruments many times a second and moves the controls to correct small errors."],
   ["A pilot's life story", "The pilot grew up near the coast. As a young pilot she flew crop dusters, then became an airline pilot, a training pilot and finally a chief pilot. Colleagues remember the pilot as patient and kind. The pilot retired last year after forty years, and the pilot now teaches children to build model planes."],
   ["Crosswind landings", "In a strong crosswind the pilot points the nose into the wind and straightens the aircraft just before the wheels touch the runway."],
   ["Jet engines explained", "A jet engine sucks in air, compresses it, burns fuel in it and pushes the hot gas out of the back, which drives the aircraft forward."],
   // cooking
   ["Baking bread at home", "Mix flour, water, salt and yeast into a dough, knead it until smooth, let it rise, then bake the bread in a hot oven until the crust is brown."],
   ["Why dough rises", "Yeast eats the sugar in the flour and releases gas, which is trapped by the gluten in the dough and makes it rise before baking."],
   ["A quick tomato soup", "Cook onions and garlic in oil, add chopped tomatoes and stock, simmer for twenty minutes and blend until smooth."],
   ["The bakery that never sleeps", "The bakery opens at four in the morning. The bakers shape dough, fill the ovens and bake hundreds of loaves, rolls and cakes. The bakery smells of bread all day, and the bakery shop sells out of bread by noon. The owner says the bakery has baked bread on this street for ninety years and hopes the bakery will bake for ninety more."],
   ["Frying the perfect egg", "Heat butter in a pan over low heat, crack the egg in gently and cook until the white is set but the yolk is still soft."],
   ["Sourdough starter", "A sourdough starter is flour and water left to ferment with wild yeast. Feed it daily and use it to make the dough rise instead of dry yeast."],
   // football
   ["Saved in the final minute", "The goalkeeper saved a penalty in the final minute and the team won the cup after a long season."],
   ["How to take a penalty", "A penalty taker picks a corner, keeps the goalkeeper guessing and strikes the ball firmly low into the net."],
   ["The coach's new tactics", "The coach moved to three defenders and a busy midfield, and the team kept the ball for most of the match."],
   ["A season to forget", "The club lost nine games in a row, changed coach twice and finished at the bottom of the league, and the fans stayed away from the stadium."],
   ["Goalkeeper training", "Goalkeepers train their reflexes with fast shots from close range, practice diving to both sides and learn to read the striker's body."],
   ["Transfer window news", "The club signed a striker and a young goalkeeper before the transfer window closed, spending more than last season."],
   // space
   ["Launching a satellite", "The rocket launched at dawn and carried the satellite into orbit, where its solar panels opened to collect power."],
   ["Life on the space station", "Astronauts on the space station grow plants in orbit, exercise every day and study how the body changes without gravity."],
   ["Finding new planets", "The telescope measured the light from a distant star and found a planet passing in front of it every few days."],
   ["Why satellites stay up", "A satellite in orbit is always falling toward the Earth, but it moves sideways so fast that the ground curves away beneath it."],
   ["Rocket engines", "A rocket engine carries its own oxygen, so unlike a jet engine it works in the vacuum of space."],
   ["Mission to Mars", "The mission will send a lander to Mars to drill into the soil and look for signs of ancient water and life."],
  ];
  // relevance judgments: 2 = highly relevant, 1 = partly relevant (doc index → grade)
  const QRELS = [
    { q: "pilot landing in fog", rel: { 0: 2, 1: 1, 4: 1 } },
    { q: "bake bread dough", rel: { 6: 2, 7: 1, 11: 1, 9: 1 } },
    { q: "goalkeeper penalty save", rel: { 12: 2, 13: 1, 16: 1 } },
    { q: "satellite orbit", rel: { 18: 2, 21: 2, 19: 1 } },
    { q: "jet engine", rel: { 5: 2, 22: 1 } },
  ];

  /* ---------- text processing and the index ---------- */
  const STOP = new Set("a an the and or but of to in on at for from with by as is was are were be been it its this that these those they them their he she his her we you your i me my our so if then than there here when where while after before into out over up down about until because not no can could would should will do does did has have had how what which who also every few many more most some very just".split(" "));
  const stem = (w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
  const terms = (s) => (s.toLowerCase().match(/[a-z]+/g) || []).filter((w) => !STOP.has(w)).map(stem);
  const D = DOCS.map(([t, b]) => terms(t + " " + b));
  const N = D.length, avgdl = D.reduce((s, d) => s + d.length, 0) / N;
  const TF = D.map((d) => { const m = new Map(); d.forEach((w) => m.set(w, (m.get(w) || 0) + 1)); return m; });
  const DF = new Map(); TF.forEach((m) => m.forEach((_, w) => DF.set(w, (DF.get(w) || 0) + 1)));
  const POST = new Map(); TF.forEach((m, i) => m.forEach((c, w) => { if (!POST.has(w)) POST.set(w, []); POST.get(w).push([i, c]); }));

  /* ---------- three rankers; each returns per-document scores and per-term parts ---------- */
  const idfRSJ = (t) => Math.log(1 + (N - DF.get(t) + 0.5) / (DF.get(t) + 0.5));
  function bm25(q, k1, b) {
    const qt = [...new Set(terms(q))].filter((t) => DF.has(t));
    return D.map((d, i) => { const parts = qt.map((t) => { const f = TF[i].get(t) || 0; return f ? idfRSJ(t) * (f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.length) / avgdl)) : 0; }); return { s: parts.reduce((a, c) => a + c, 0), parts, qt }; });
  }
  function rawTf(q) {
    const qt = [...new Set(terms(q))].filter((t) => DF.has(t));
    return D.map((d, i) => { const parts = qt.map((t) => (TF[i].get(t) || 0) * Math.log10(N / DF.get(t))); return { s: parts.reduce((a, c) => a + c, 0), parts, qt }; });
  }
  function tfidfCos(q) {
    const w = (c, t) => (1 + Math.log10(c)) * Math.log10(N / DF.get(t));
    const qm = new Map(); terms(q).forEach((t) => { if (DF.has(t)) qm.set(t, (qm.get(t) || 0) + 1); });
    const qt = [...qm.keys()], qv = qt.map((t) => w(qm.get(t), t)), qn = Math.hypot(...qv);
    return TF.map((m) => {
      let dn = 0; m.forEach((c, t) => (dn += w(c, t) ** 2)); dn = Math.sqrt(dn);
      const parts = qt.map((t, k) => (m.get(t) && qn && dn ? (qv[k] * w(m.get(t), t)) / (qn * dn) : 0));
      return { s: parts.reduce((a, c) => a + c, 0), parts, qt };
    });
  }
  const rank = (res) => res.map((r, i) => ({ ...r, i })).filter((r) => r.s > 1e-12).sort((a, b) => b.s - a.s);
  function metrics(order, rel) {
    const R = Object.keys(rel).length; let hits = 0, ap = 0;
    order.forEach((d, k) => { if (rel[d]) { hits++; ap += hits / (k + 1); } });
    const p3 = order.slice(0, 3).filter((d) => rel[d]).length / 3;
    const dcg = order.slice(0, 5).reduce((s, d, k) => s + (2 ** (rel[d] || 0) - 1) / Math.log2(k + 2), 0);
    const ideal = Object.values(rel).sort((a, b) => b - a).slice(0, 5).reduce((s, g, k) => s + (2 ** g - 1) / Math.log2(k + 2), 0);
    return { p3, ap: ap / R, ndcg: dcg / ideal };
  }
  const CONTRIB = ["#38bdf8", "#f472b6", "#4ade80", "#fbbf24", "#a78bfa", "#f87171"];

  /* =========================================================
     1. THE INVERTED INDEX
  ========================================================= */
  (function () {
    if (!$("ixList")) return;
    function draw() {
      const qt = [...new Set(terms($("ixQ").value))];
      const vocab = [...POST.keys()].sort((a, b) => (qt.includes(b) - qt.includes(a)) || DF.get(b) - DF.get(a) || a.localeCompare(b));
      // intersect the query's postings lists by merging
      const lists = qt.filter((t) => POST.has(t)).map((t) => POST.get(t).map((p) => p[0]));
      let inter = lists.length ? lists[0].slice() : [], steps = 0;
      for (let k = 1; k < lists.length; k++) {
        const a = inter, b = lists[k], out = []; let i = 0, j = 0;
        while (i < a.length && j < b.length) { steps++; if (a[i] === b[j]) { out.push(a[i]); i++; j++; } else if (a[i] < b[j]) i++; else j++; }
        inter = out;
      }
      const both = new Set(inter);
      $("ixList").innerHTML = vocab.map((t) => {
        const hot = qt.includes(t);
        return `<div class="${hot ? "hot" : ""}"><span class="term">${esc(t)}</span> df ${DF.get(t)} → ${POST.get(t).map(([d, c]) => `<span class="post${hot && both.has(d) && lists.length > 1 ? " match" : ""}">${d + 1}:${c}</span>`).join("")}</div>`;
      }).join("");
      const missing = qt.filter((t) => !POST.has(t)), touched = lists.reduce((s, l) => s + l.length, 0);
      $("ixOut").textContent = `${POST.size} distinct terms in ${N} documents. ` + (qt.length ? `Query terms: ${qt.map((t) => `“${t}”`).join(", ")}` + (missing.length ? ` (not in the index: ${missing.map((t) => `“${t}”`).join(", ")})` : "") + `. ` + (lists.length > 1 ? `AND: ${inter.length === 0 ? "no document contains" : inter.length === 1 ? `document ${inter[0] + 1} contains` : `documents ${inter.map((d) => d + 1).join(", ")} contain`} every term, found by merging the lists in ${steps} comparisons, touching ${touched} postings instead of reading all ${N} documents.` : lists.length === 1 ? `One list: ${lists[0].length} documents contain it.` : "") : "Type a query.");
    }
    $("ixQ").addEventListener("input", draw);
    draw();
  })();

  /* =========================================================
     2. SATURATION AND LENGTH NORMALIZATION
  ========================================================= */
  (function () {
    if (!$("satPlot")) return;
    function draw() {
      const t = PT(), k1 = +$("sk").value, b = +$("sb").value;
      $("skVal").textContent = k1.toFixed(1); $("sbVal").textContent = b.toFixed(2);
      const fs = Array.from({ length: 21 }, (_, i) => i), sat = (f, k, L = 1) => (f ? (f * (k + 1)) / (f + k * (1 - b + b * L)) : 0);
      Plotly.react("satPlot", [
        { x: fs, y: fs.map((f) => sat(f, k1)), mode: "lines+markers", name: `BM25, k₁ = ${k1.toFixed(1)}`, line: { color: "#38bdf8", width: 3 }, marker: { size: 5 } },
        { x: fs, y: fs.map((f) => sat(f, 0.5)), mode: "lines", name: "k₁ = 0.5", line: { color: "#a78bfa", width: 1.5, dash: "dot" } },
        { x: fs, y: fs.map((f) => sat(f, 3)), mode: "lines", name: "k₁ = 3", line: { color: "#f472b6", width: 1.5, dash: "dot" } },
        { x: fs, y: fs, mode: "lines", name: "raw count", line: { color: t.zero, width: 1.5, dash: "dash" } },
        { x: [0, 20], y: [k1 + 1, k1 + 1], mode: "lines", name: "ceiling k₁ + 1", line: { color: t.amber, width: 1, dash: "dash" } },
      ], lay(t, { xaxis: { title: "occurrences of the term, f", gridcolor: t.grid }, yaxis: { title: "term-frequency weight", gridcolor: t.grid, range: [0, Math.max(6.5, k1 + 1.5)] } }), cfg);
      const Ls = Array.from({ length: 41 }, (_, i) => 0.25 + (i * 2.75) / 40);
      const lw = (L, bb) => (3 * (k1 + 1)) / (3 + k1 * (1 - bb + bb * L));
      Plotly.react("lenPlot", [
        { x: Ls, y: Ls.map((L) => lw(L, b)), mode: "lines", name: `b = ${b.toFixed(2)}`, line: { color: "#38bdf8", width: 3 } },
        { x: Ls, y: Ls.map((L) => lw(L, 0)), mode: "lines", name: "b = 0 (length ignored)", line: { color: t.zero, width: 1.5, dash: "dot" } },
        { x: Ls, y: Ls.map((L) => lw(L, 1)), mode: "lines", name: "b = 1 (full)", line: { color: "#f472b6", width: 1.5, dash: "dot" } },
      ], lay(t, { xaxis: { title: "document length |d| / avgdl", gridcolor: t.grid }, yaxis: { title: "weight of f = 3", gridcolor: t.grid, rangemode: "tozero" } }), cfg);
      $("satOut").textContent = `With k₁ = ${k1.toFixed(1)}, one occurrence gives weight 1, two give ${sat(2, k1).toFixed(2)}, ten give ${sat(10, k1).toFixed(2)}, and no number of repetitions can exceed ${(k1 + 1).toFixed(1)}. With b = ${b.toFixed(2)}, a term used 3 times in a document twice the average length weighs ${lw(2, b).toFixed(2)}, against ${lw(1, b).toFixed(2)} in an average one.`;
    }
    ["sk", "sb"].forEach((id) => $(id).addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. SEARCH RESULT PAGES
  ========================================================= */
  let qIdx = 0;
  const bmParams = () => [+$("qk").value, +$("qb").value];
  (function () {
    if (!$("serp")) return;
    function snippet(i, qt) {
      const text = DOCS[i][1];
      return esc(text).replace(/[A-Za-z]+/g, (w) => (qt.includes(stem(w.toLowerCase())) ? `<mark>${w}</mark>` : w));
    }
    function column(title, res, rel) {
      const top = rank(res).slice(0, 5);
      if (!top.length) return `<div><h4>${title}</h4><p class="lead" style="font-size: 0.9rem">No document contains any query term.</p></div>`;
      const mx = top[0].s;
      return `<div><h4>${title}</h4>` + top.map((r, k) => {
        const g = rel ? rel[r.i] || 0 : 0, bars = r.parts.map((p, j) => (p > 0 ? `<span style="flex: ${p / mx}; background: ${CONTRIB[j % CONTRIB.length]}"></span>` : "")).join("");
        return `<div class="hit rel${g}"><div class="ttl">${k + 1}. ${esc(DOCS[r.i][0])}</div><div class="meta">doc ${r.i + 1} · ${D[r.i].length} terms · score ${r.s.toFixed(3)}${rel ? (g === 2 ? " · relevant" : g === 1 ? " · partly relevant" : "") : ""}</div>${snippet(r.i, r.qt)}<div class="bars">${bars}</div></div>`;
      }).join("") + `</div>`;
    }
    function draw() {
      const [k1, b] = bmParams(); $("qkVal").textContent = k1.toFixed(1); $("qbVal").textContent = b.toFixed(2);
      const q = $("sqIn").value, rel = qIdx >= 0 ? QRELS[qIdx].rel : null, qt = [...new Set(terms(q))].filter((t) => DF.has(t));
      $("serp").innerHTML = column("Raw counts × idf", rawTf(q), rel) + column("TF-IDF cosine", tfidfCos(q), rel) + column(`BM25 (k₁ = ${k1.toFixed(1)}, b = ${b.toFixed(2)})`, bm25(q, k1, b), rel);
      const bio = 3, pos = (res) => rank(res).findIndex((r) => r.i === bio) + 1;
      $("sqOut").innerHTML = (qt.length ? `Bar colors under each result: ${qt.map((t, j) => `<span style="color: ${CONTRIB[j % CONTRIB.length]}">■</span> ${esc(t)}`).join("  ")}. ` : "") +
        (qIdx === 0 ? `“A pilot's life story” (irrelevant, “pilot” seven times, twice the average length) is ranked #${pos(rawTf(q)) || "–"} by raw counts, #${pos(tfidfCos(q)) || "–"} by TF-IDF cosine and #${pos(bm25(q, k1, b)) || "–"} by BM25.` : "");
      if (window.__irEval) window.__irEval();
    }
    pillGroup("sq", (v) => { qIdx = +v; $("sqIn").value = QRELS[qIdx].q; draw(); });
    $("sqIn").addEventListener("input", () => { clearPills("sq"); qIdx = QRELS.findIndex((x) => x.q === $("sqIn").value.trim().toLowerCase()); draw(); });
    ["qk", "qb"].forEach((id) => $(id).addEventListener("input", draw));
    draw();
  })();

  /* =========================================================
     4. EVALUATION
  ========================================================= */
  (function () {
    if (!$("evTable")) return;
    function draw() {
      const [k1, b] = bmParams(); let html = "";
      const sums = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      QRELS.forEach(({ q, rel }) => {
        const M = [rawTf(q), tfidfCos(q), bm25(q, k1, b)].map((r) => metrics(rank(r).map((x) => x.i), rel));
        [["P@3", "p3"], ["AP", "ap"], ["nDCG@5", "ndcg"]].forEach(([name, key], row) => {
          const vals = M.map((m) => m[key]), best = Math.max(...vals);
          vals.forEach((v, c) => (sums[c][row] += v));
          html += `<tr><td>${row === 0 ? esc(q) : ""}</td><td>${name}</td>${vals.map((v) => `<td class="mono${Math.abs(v - best) < 1e-9 ? " win" : ""}">${v.toFixed(2)}</td>`).join("")}</tr>`;
        });
      });
      const Q = QRELS.length;
      [["mean P@3", 0], ["MAP", 1], ["mean nDCG@5", 2]].forEach(([name, row]) => {
        const vals = sums.map((s) => s[row] / Q), best = Math.max(...vals);
        html += `<tr><td>${row === 0 ? "<b>all five</b>" : ""}</td><td><b>${name}</b></td>${vals.map((v) => `<td class="mono${Math.abs(v - best) < 1e-9 ? " win" : ""}"><b>${v.toFixed(3)}</b></td>`).join("")}</tr>`;
      });
      $("evTable").innerHTML = html;
      const map = sums.map((s) => s[1] / Q);
      $("evOut").textContent = `MAP: raw counts ${map[0].toFixed(3)}, TF-IDF cosine ${map[1].toFixed(3)}, BM25 ${map[2].toFixed(3)} (k₁ = ${k1.toFixed(1)}, b = ${b.toFixed(2)}). Raw counts lose because repetition and length win them points; the two corrected scores are close on this small collection. Change k₁ and b in the search figure and this table follows.`;
    }
    window.__irEval = draw;
    draw();
  })();
})();
