/* =========================================================
   BAG OF WORDS & TF-IDF: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 58, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6", amber: "#fbbf24" };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const clearPills = (attr) => document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.remove("active"));

  /* ---------- the collection ---------- */
  const DOCS = [
    ["fly", "The pilot checked the weather before the flight and asked air traffic control for a higher altitude to avoid the storm near the airport."],
    ["fly", "After landing on the runway, the pilot taxied the aircraft to the gate while the crew finished the checklist for the next flight."],
    ["fly", "The flight was delayed because fog at the airport forced the pilot to hold until the runway visibility improved."],
    ["cook", "Heat the oil in a pan, add the onions and garlic, and cook them slowly for ten minutes until they turn golden."],
    ["cook", "This recipe needs flour, butter and sugar: mix a dough, then bake it for thirty minutes until the crust is golden."],
    ["cook", "Add the rice to the pan with the stock and cook it gently, stirring often, until the rice is soft; the recipe serves four."],
    ["ball", "The striker scored in the final minute, and the team won the match after a long season."],
    ["ball", "The coach changed the team at half time, and the new midfield kept the ball and won the match."],
    ["ball", "The goalkeeper saved a penalty in the final, and the fans stayed in the stadium long after the match."],
    ["space", "The rocket launched at dawn and carried the satellite into orbit, where its solar panels opened to collect power."],
    ["space", "Astronauts on the space station grow plants in orbit to learn how food could be produced on a long mission to Mars."],
    ["space", "The space telescope in orbit measured the light from a distant star and found a planet passing in front of it."],
  ];
  const TOPIC = { fly: "flying", cook: "cooking", ball: "football", space: "space", you: "yours" };
  const STOP = new Set("a an the and or but of to in on at for from with by as is was are were be been it its this that these those they them their he she his her we you your i me my our so if then than there here when where while after before into out over up down about until because not no can could would should will do does did has have had how what which who also every few".split(" "));
  const tokens = (s) => (s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || []);
  function terms(s, dropStop, bigrams) {
    const w = tokens(s).filter((x) => !(dropStop && STOP.has(x)));
    const out = w.slice();
    if (bigrams) for (let i = 0; i + 1 < w.length; i++) out.push(w[i] + " " + w[i + 1]);
    return out;
  }
  const countMap = (list) => { const m = new Map(); for (const t of list) m.set(t, (m.get(t) || 0) + 1); return m; };
  // the collection, with the reader's document as number 13 when it has any words
  function collection() {
    const you = $("youDoc") ? $("youDoc").value.trim() : "";
    const docs = DOCS.map(([tp, text]) => ({ tp, text }));
    if (tokens(you).length) docs.push({ tp: "you", text: you });
    return docs;
  }
  function build(docs, dropStop = false, bigrams = false) {
    const tf = docs.map((d) => countMap(terms(d.text, dropStop, bigrams)));
    const df = new Map();
    tf.forEach((m) => m.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)));
    return { tf, df, N: docs.length };
  }
  const tfW = (c, mode) => (c <= 0 ? 0 : mode === "raw" ? c : mode === "bin" ? 1 : 1 + Math.log10(c));
  const idfW = (df, N, mode) => (mode === "none" ? 1 : mode === "smooth" ? Math.log((1 + N) / (1 + df)) + 1 : Math.log10(N / df));
  function weigh(m, M, tfMode, idfMode) {
    const out = new Map();
    m.forEach((c, t) => { const df = M.df.get(t); if (!df && idfMode !== "none") return; out.set(t, tfW(c, tfMode) * (idfMode === "none" ? 1 : idfW(df || 0, M.N, idfMode))); });
    return out;
  }
  function cosine(a, b) {
    let dot = 0, na = 0, nb = 0;
    a.forEach((v, t) => { na += v * v; const w = b.get(t); if (w) dot += v * w; });
    b.forEach((v) => (nb += v * v));
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
  }
  // the listing of the collection under the first section
  function listCorpus() {
    const docs = collection();
    $("corpusList").innerHTML = docs.map((d, i) => `<div><b class="topic-${d.tp}">${i + 1}</b><span class="topic-${d.tp}">${TOPIC[d.tp]}</span> · ${esc(d.text)}</div>`).join("");
  }
  const redraws = [];
  const redrawAll = () => { listCorpus(); redraws.forEach((f) => f()); };

  /* =========================================================
     1. THE TERM-DOCUMENT MATRIX
  ========================================================= */
  (function () {
    if (!$("tdm")) return;
    let bin = false, drop = false, bi = false;
    function draw() {
      const docs = collection(), M = build(docs, drop, bi);
      const vocab = [...M.df.keys()].sort((a, b) => M.df.get(b) - M.df.get(a) || a.localeCompare(b));
      let mx = 1;
      M.tf.forEach((m) => m.forEach((c) => (mx = Math.max(mx, c))));
      let html = `<tr><th class="term">term \\ doc</th>${docs.map((d, i) => `<th class="topic-${d.tp}" title="${esc(TOPIC[d.tp])}">${i + 1}</th>`).join("")}<th>df</th></tr>`;
      let nz = 0;
      for (const t of vocab) {
        html += `<tr><td class="term">${esc(t)}</td>`;
        M.tf.forEach((m) => {
          const c = m.get(t) || 0, v = bin ? (c ? 1 : 0) : c;
          if (c) nz++;
          const a = v ? 0.18 + (0.62 * v) / (bin ? 1 : mx) : 0;
          html += v ? `<td style="background: rgba(56, 189, 248, ${a.toFixed(2)})">${v}</td>` : `<td class="z">0</td>`;
        });
        html += `<td>${M.df.get(t)}</td></tr>`;
      }
      $("tdm").innerHTML = html;
      const cells = vocab.length * docs.length, nBi = vocab.filter((t) => t.includes(" ")).length;
      $("bowOut").textContent = `${vocab.length} terms${bi ? ` (${nBi} of them bigrams)` : ""} × ${docs.length} documents = ${cells.toLocaleString("en-US")} cells, of which ${nz} (${((100 * nz) / cells).toFixed(1)}%) are nonzero.` + (drop ? " Stop words removed." : ` The top rows (“${vocab.slice(0, 3).join("”, “")}”) are in almost every document.`) + " Real collections are far sparser: often well under 1% of cells are nonzero.";
    }
    pillGroup("bv", (v) => { bin = v === "binary"; draw(); });
    pillGroup("bs", (v) => { drop = v === "drop"; draw(); });
    pillGroup("bn", (v) => { bi = v === "2"; draw(); });
    redraws.push(draw);
    let tmr = null;
    $("youDoc").addEventListener("input", () => { clearTimeout(tmr); tmr = setTimeout(redrawAll, 200); });
  })();

  /* =========================================================
     2. COSINE IN TWO DIMENSIONS
  ========================================================= */
  (function () {
    if (!$("cosPlot")) return;
    const ids = ["ca1", "ca2", "cb1", "cb2"];
    const PRE = { twice: [2, 1, 4, 2], share: [4, 1, 2, 3], apart: [3, 0, 0, 4] };
    function draw() {
      const t = PT(), [a1, a2, b1, b2] = ids.map((id) => +$(id).value);
      ids.forEach((id) => ($(id + "v").textContent = $(id).value));
      const dot = a1 * b1 + a2 * b2, na = Math.hypot(a1, a2), nb = Math.hypot(b1, b2), dist = Math.hypot(a1 - b1, a2 - b2);
      const cos = na && nb ? dot / (na * nb) : NaN, ang = isNaN(cos) ? NaN : (Math.acos(Math.min(1, cos)) * 180) / Math.PI;
      const arrow = (x, y, col, name) => ({ x, y, ax: 0, ay: 0, xref: "x", yref: "y", axref: "x", ayref: "y", showarrow: true, arrowhead: 2, arrowsize: 1.3, arrowwidth: 3, arrowcolor: col, text: "" , name });
      const label = (x, y, col, txt) => ({ x, y, xref: "x", yref: "y", text: txt, showarrow: false, font: { color: col, size: 14 }, xshift: 14, yshift: 10 });
      const ann = [];
      if (na) { ann.push(arrow(a1, a2, C.blue)); ann.push(label(a1, a2, C.blue, `A (${a1}, ${a2})`)); }
      if (nb) { ann.push(arrow(b1, b2, C.pink)); ann.push(label(b1, b2, C.pink, `B (${b1}, ${b2})`)); }
      // the angle between them, as an arc
      const traces = [{ x: [0], y: [0], mode: "markers", marker: { size: 6, color: t.fg }, hoverinfo: "skip", showlegend: false }];
      if (na && nb) {
        const thA = Math.atan2(a2, a1), thB = Math.atan2(b2, b1), r = 0.28 * Math.min(na, nb, 4) + 0.5, n = 30;
        const xs = [], ys = [];
        for (let k = 0; k <= n; k++) { const th = thA + ((thB - thA) * k) / n; xs.push(r * Math.cos(th)); ys.push(r * Math.sin(th)); }
        traces.push({ x: xs, y: ys, mode: "lines", line: { color: t.amber, width: 2 }, hoverinfo: "skip", showlegend: false });
        traces.push({ x: [a1, b1], y: [a2, b2], mode: "lines", line: { color: t.fg, width: 1, dash: "dot" }, hoverinfo: "skip", showlegend: false });
      }
      Plotly.react("cosPlot", traces, lay(t, {
        annotations: ann,
        xaxis: { title: "count of “flight”", range: [-0.3, 8.6], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero, dtick: 1 },
        yaxis: { title: "count of “recipe”", range: [-0.3, 8.6], gridcolor: t.grid, zeroline: true, zerolinecolor: t.zero, dtick: 1, scaleanchor: "x" },
      }), cfg);
      $("cosOut").textContent = !na || !nb
        ? "One document has no words at all, so it has no direction and the cosine is undefined."
        : `A · B = ${a1}·${b1} + ${a2}·${b2} = ${dot}. ‖A‖ = ${na.toFixed(2)}, ‖B‖ = ${nb.toFixed(2)}, distance ‖A − B‖ = ${dist.toFixed(2)}. Cosine = ${dot} / (${na.toFixed(2)} × ${nb.toFixed(2)}) = ${cos.toFixed(3)}, an angle of ${ang.toFixed(1)}°.` + (Math.abs(cos - 1) < 1e-9 && dist > 0 ? " Same direction: cosine 1, although the distance is not zero and the dot product is large." : cos === 0 ? " No shared term: cosine 0." : "");
    }
    ids.forEach((id) => $(id).addEventListener("input", () => { clearPills("cp"); draw(); }));
    pillGroup("cp", (v) => { PRE[v].forEach((x, i) => ($(ids[i]).value = x)); draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. TF-IDF WEIGHTS OF ONE DOCUMENT
  ========================================================= */
  (function () {
    if (!$("tfPlot")) return;
    let doc = 0, tfMode = "log", idfMode = "log";
    function pills() {
      const docs = collection();
      if (doc >= docs.length) doc = 0;
      const box = $("tfDocs");
      box.querySelectorAll("button").forEach((b) => b.remove());
      docs.forEach((d, i) => {
        const b = document.createElement("button");
        b.className = "pill-btn" + (i === doc ? " active" : "");
        b.textContent = d.tp === "you" ? "13 (yours)" : String(i + 1);
        b.addEventListener("click", () => { doc = i; pills(); draw(); });
        box.appendChild(b);
      });
    }
    function draw() {
      const t = PT(), docs = collection(), M = build(docs), m = M.tf[doc];
      const rows = [...m.entries()].map(([term, c]) => {
        const df = M.df.get(term), idf = idfMode === "none" ? 1 : idfW(df, M.N, idfMode);
        return { term, c, df, idf, tf: tfW(c, tfMode), w: tfW(c, tfMode) * idf };
      }).sort((a, b) => b.w - a.w || a.term.localeCompare(b.term));
      const rev = rows.slice().reverse();
      Plotly.react("tfPlot", [{
        type: "bar", orientation: "h", y: rev.map((r) => r.term), x: rev.map((r) => r.w),
        marker: { color: rev.map((r) => (STOP.has(r.term) ? t.zero : C.blue)) },
        customdata: rev.map((r) => [r.c, r.df, r.idf.toFixed(3), r.tf.toFixed(3)]),
        hovertemplate: "“%{y}”: tf %{customdata[0]} → %{customdata[3]}, df %{customdata[1]}, idf %{customdata[2]}, weight %{x:.3f}<extra></extra>",
      }], lay(t, { height: Math.max(340, 22 * rows.length + 70), margin: { l: 96, r: 16, t: 10, b: 46 }, xaxis: { title: "weight w = tf′ × idf", gridcolor: t.grid, rangemode: "tozero" }, yaxis: { automargin: true, dtick: 1 } }), cfg);
      const zero = rows.filter((r) => r.w === 0).map((r) => r.term);
      const top = rows.slice(0, 3).map((r) => `“${r.term}” ${r.w.toFixed(2)} (df ${r.df})`).join(", ");
      $("tfOut").textContent = `Document ${doc + 1}: top weights ${top}. Gray bars are stop words.` + (idfMode === "none" ? " Without idf, frequent function words rank as high as the topic words." : zero.length ? ` Weight 0, because they occur in all ${M.N} documents: ${zero.map((z) => `“${z}”`).join(", ")}.` : "") + (idfMode === "smooth" ? " The smoothed idf never reaches 0, so even “the” keeps a small weight." : "");
    }
    pillGroup("tf", (v) => { tfMode = v; draw(); });
    pillGroup("idf", (v) => { idfMode = v; draw(); });
    redraws.push(() => { pills(); draw(); });
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     4. COSINE BETWEEN EVERY PAIR OF DOCUMENTS
  ========================================================= */
  (function () {
    if (!$("hmPlot")) return;
    let mode = "both";
    function draw() {
      const t = PT(), docs = collection();
      const M = build(docs, mode === "nostop" || mode === "both");
      const vecs = M.tf.map((m) => (mode === "tfidf" || mode === "both" ? weigh(m, M, "log", "log") : m));
      const Z = vecs.map((a) => vecs.map((b) => cosine(a, b)));
      const lbl = docs.map((d, i) => `${i + 1} ${TOPIC[d.tp]}`);
      Plotly.react("hmPlot", [{
        type: "heatmap", z: Z, x: lbl, y: lbl, zmin: 0, zmax: 1, colorscale: "Viridis",
        hovertemplate: "%{y} vs %{x}: cosine %{z:.2f}<extra></extra>", colorbar: { title: "cosine", thickness: 12 },
      }], lay(t, { height: 470, margin: { l: 96, r: 16, t: 10, b: 96 }, xaxis: { tickangle: -45, automargin: true }, yaxis: { autorange: "reversed", automargin: true } }), cfg);
      // within-topic vs between-topic similarity, over the twelve built-in documents
      let w = 0, nw = 0, bt = 0, nbt = 0;
      for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { if (DOCS[i][0] === DOCS[j][0]) { w += Z[i][j]; nw++; } else { bt += Z[i][j]; nbt++; } }
      w /= nw; bt /= nbt;
      $("hmOut").textContent = `Average cosine between documents on the same topic: ${w.toFixed(2)}; on different topics: ${bt.toFixed(2)}; ratio ${(w / Math.max(bt, 1e-9)).toFixed(1)}×.` + ({
        count: " Raw counts: every pair shares “the”, “and”, “a”, so documents on different topics look almost as similar as documents on the same topic.",
        nostop: " Removing stop words separates the topics: what is left is mostly topic words.",
        tfidf: " TF-IDF alone, with stop words kept: “the” gets weight 0, but words such as “a” and “and”, found in many documents but not all, keep a little weight and still add some similarity across topics.",
        both: " Both together: idf also tones down topic-neutral words that no stop list contains, such as “long”, and gives the rare shared topic words (“orbit”, “recipe”, “runway”) the most weight.",
      })[mode];
    }
    pillGroup("hm", (v) => { mode = v; draw(); });
    redraws.push(draw);
    window.onRetheme.push(draw);
  })();

  /* =========================================================
     5. SEARCHING
  ========================================================= */
  (function () {
    if (!$("sqTable")) return;
    let mode = "tfidf";
    function draw() {
      const docs = collection(), ti = mode === "tfidf", M = build(docs, ti), q = countMap(terms($("sqIn").value, ti, false));
      const qv = mode === "tfidf" ? weigh(q, M, "log", "log") : q;
      const dv = M.tf.map((m) => (mode === "tfidf" ? weigh(m, M, "log", "log") : m));
      const res = dv.map((v, i) => ({ i, s: cosine(qv, v) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 6);
      const mark = (text, i) => text.replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g, (w) => { const k = w.toLowerCase(), a = qv.get(k), b = dv[i].get(k); return a && b ? `<span class="hit">${esc(w)}</span>` : esc(w); });
      $("sqTable").innerHTML = res.length
        ? res.map((r, n) => `<tr><td>${n + 1}</td><td><b class="topic-${docs[r.i].tp}">${r.i + 1}</b> ${mark(docs[r.i].text, r.i)}</td><td class="mono">${r.s.toFixed(3)}</td></tr>`).join("")
        : `<tr><td colspan="3">No document shares a weighted term with the query, so every cosine is 0.</td></tr>`;
      const unknown = [...q.keys()].filter((k) => !M.df.has(k));
      const qw = [...q.keys()].filter((k) => M.df.has(k)).map((k) => `${k} ${(qv.get(k) || 0).toFixed(2)}`).join(", ");
      $("sqOut").textContent = (qw ? `Query weights: ${qw}.` : "The query has no words from the collection.") + (unknown.length ? ` Not in any document, so they cannot match: ${unknown.map((u) => `“${u}”`).join(", ")}.` : "") + (mode === "count" ? " With raw counts, “the” and “of” count as much as the topic words, so documents that merely share them climb the list." : " Stop words are dropped from the query and the documents, and idf weights what remains.");
    }
    pillGroup("sq", (v) => { $("sqIn").value = v; draw(); });
    pillGroup("sw", (v) => { mode = v; draw(); });
    $("sqIn").addEventListener("input", () => { clearPills("sq"); draw(); });
    redraws.push(draw);
  })();

  redrawAll();
})();
