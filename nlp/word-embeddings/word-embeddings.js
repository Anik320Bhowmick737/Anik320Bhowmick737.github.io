/* =========================================================
   WORD EMBEDDINGS: interactive figures, with embeddings trained live
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 56, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.18 } }, extra);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  const clearPills = (attr) => document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.remove("active"));
  function makeRng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  /* ---------- the generated world: 4,000 sentences ---------- */
  const PEOPLE = { man: ["m", "adult"], woman: ["f", "adult"], boy: ["m", "child"], girl: ["f", "child"], king: ["m", "royal"], queen: ["f", "royal"], prince: ["m", "royalchild"], princess: ["f", "royalchild"] };
  const PAIRS = [["paris", "france", "french"], ["rome", "italy", "italian"], ["tokyo", "japan", "japanese"], ["delhi", "india", "hindi"], ["madrid", "spain", "spanish"], ["cairo", "egypt", "arabic"], ["berlin", "germany", "german"]];
  function makeCorpus(nSent, seed) {
    const r = makeRng(seed), pick = (a) => a[Math.floor(r() * a.length)], out = [];
    const pro = { m: ["he", "his"], f: ["she", "her"] };
    const role = {
      adult: ["works in the office", "drives to work", "reads the newspaper", "pays the bills"],
      child: ["goes to school", "plays with toys", "reads a picture book", "runs in the playground"],
      royal: ["sits on the throne", "rules the kingdom", "wears the crown", "lives in the palace"],
      royalchild: ["plays in the palace", "will inherit the throne", "goes to school in the palace", "wears a small crown"],
    };
    for (let k = 0; k < nSent; k++) {
      if (r() < 0.55) {
        const p = pick(Object.keys(PEOPLE)), [g, ro] = PEOPLE[p], [he, his] = pro[g], t = Math.floor(r() * 4);
        // the pronoun sits within two words of the person, so gender shows up in the window
        if (t === 0) out.push(`the ${p} and ${his} friend ${pick(role[ro])}`);
        else if (t === 1) out.push(`the ${p} said ${he} ${pick(role[ro])}`);
        else if (t === 2) out.push(`the ${p} and ${his} family ${pick(role[ro])}`);
        else out.push(`the ${p} ${pick(role[ro])} and ${he} smiles`);
      } else {
        const [city, country, lang] = pick(PAIRS), t = Math.floor(r() * 5);
        if (t === 0) out.push(`${city} is the capital city of ${country}`);
        else if (t === 1) out.push(`people in ${city} speak ${lang} because ${city} is in ${country}`);
        else if (t === 2) out.push(`the streets of ${city} are busy and the mayor of ${city} is proud`);
        else if (t === 3) out.push(`${country} is a large country and the nation of ${country} has a border`);
        else out.push(`the people of ${country} speak ${lang} and the government of ${country} meets in ${city}`);
      }
    }
    return out;
  }
  const SENT = makeCorpus(4000, 1), TOK = SENT.map((s) => s.split(" ")), WIN = 2;
  const CNT = new Map(); TOK.flat().forEach((w) => CNT.set(w, (CNT.get(w) || 0) + 1));
  const VOCAB = [...CNT.keys()].sort((a, b) => CNT.get(b) - CNT.get(a)), ID = new Map(VOCAB.map((w, i) => [w, i])), V = VOCAB.length;
  // co-occurrence counts within the window, and PPMI with the context distribution smoothed by ^0.75
  const X = Array.from({ length: V }, () => new Float64Array(V));
  TOK.forEach((s) => s.forEach((w, i) => { for (let j = Math.max(0, i - WIN); j <= Math.min(s.length - 1, i + WIN); j++) if (j !== i) X[ID.get(w)][ID.get(s[j])]++; }));
  const TOT = X.reduce((s, r) => s + r.reduce((a, b) => a + b, 0), 0), RS = X.map((r) => r.reduce((a, b) => a + b, 0));
  const CS = RS.map((x) => x ** 0.75), CZ = CS.reduce((a, b) => a + b, 0);
  const PPMI = X.map((r, i) => Float64Array.from(r, (x, j) => (x ? Math.max(0, Math.log(x / TOT / ((RS[i] / TOT) * (CS[j] / CZ)))) : 0)));
  window.WE = { SENT, TOK, X, RS, ID, VOCAB, CNT, PPMI };

  /* =========================================================
     1. THE COMPANY WORDS KEEP
  ========================================================= */
  (function () {
    if (!$("cPlot")) return;
    let word = "king", meas = "ppmi";
    function draw() {
      const t = PT(), i = ID.get(word);
      // the book: sentences containing the word first, then a few others
      const withW = SENT.filter((s) => s.split(" ").includes(word)).slice(0, 14), others = SENT.filter((s) => !s.split(" ").includes(word)).slice(0, 6);
      const show = [...withW, ...others].sort(() => 0).slice(0, 20);
      $("cBook").innerHTML = show.map((s) => {
        const w = s.split(" "), idx = w.map((x, k) => (x === word ? k : -1)).filter((k) => k >= 0);
        return w.map((x, k) => (x === word ? `<mark>${esc(x)}</mark>` : idx.some((j) => Math.abs(j - k) <= WIN) ? `<span class="ctx">${esc(x)}</span>` : esc(x))).join(" ") + ".";
      }).join(" ");
      const row = meas === "ppmi" ? PPMI[i] : X[i], top = VOCAB.map((w, j) => [w, row[j]]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 14).reverse();
      Plotly.react("cPlot", [{ type: "bar", orientation: "h", y: top.map((x) => x[0]), x: top.map((x) => x[1]), marker: { color: "#38bdf8" }, hovertemplate: "%{y}: %{x:.2f}<extra></extra>" }],
        lay(t, { margin: { l: 96, r: 16, t: 10, b: 46 }, xaxis: { title: meas === "ppmi" ? `PPMI(${word}, context)` : `co-occurrences with “${word}” (window ±${WIN})`, gridcolor: t.grid }, yaxis: { automargin: true } }), cfg);
      const th = ID.get("the"), pt = PPMI[i][th];
      $("cOut").textContent = `“${word}” occurs ${CNT.get(word)} times in ${TOK.flat().length.toLocaleString("en-US")} words.` + (meas === "count" ? ` By raw count, frequent words like “the” and “is” dominate its company.` : ` PPMI puts the telling words first; “the” drops to ${pt.toFixed(2)}, because it appears next to everything.`);
    }
    pillGroup("cw", (v) => { word = v; draw(); });
    pillGroup("cm", (v) => { meas = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. TRAINING: word2vec (SGNS) or PPMI + SVD
  ========================================================= */
  (function () {
    if (!$("tMap")) return;
    const DIM = 24, NEG = 5, EPOCHS = 4, LR0 = 0.05, PER_FRAME = 2500;
    let method = "sgns", svdDim = 40, E = null, trained = false, running = false, lossHist = [];
    // SGNS state
    let W, Cx, pairs, table, rnd, ep = 0, k = 0, chunkLoss = 0, chunkN = 0;
    function initSGNS() {
      rnd = makeRng(3);
      W = Array.from({ length: V }, () => Float64Array.from({ length: DIM }, () => (rnd() - 0.5) / DIM));
      Cx = Array.from({ length: V }, () => new Float64Array(DIM));
      table = []; const z = VOCAB.reduce((s, w) => s + CNT.get(w) ** 0.75, 0);
      VOCAB.forEach((w, i) => { const n = Math.round((CNT.get(w) ** 0.75 / z) * 20000); for (let q = 0; q < n; q++) table.push(i); });
      pairs = []; TOK.forEach((s) => s.forEach((w, i) => { for (let j = Math.max(0, i - WIN); j <= Math.min(s.length - 1, i + WIN); j++) if (j !== i) pairs.push([ID.get(w), ID.get(s[j])]); }));
      shuffle(); ep = 0; k = 0; lossHist = []; chunkLoss = 0; chunkN = 0;
      E = W;
    }
    function shuffle() { for (let p = pairs.length - 1; p > 0; p--) { const q = Math.floor(rnd() * (p + 1)); const t = pairs[p]; pairs[p] = pairs[q]; pairs[q] = t; } }
    const sig = (x) => 1 / (1 + Math.exp(-x));
    function sgnsChunk() {
      const total = EPOCHS * pairs.length, grad = new Float64Array(DIM);
      for (let s = 0; s < PER_FRAME; s++) {
        if (k >= pairs.length) { ep++; k = 0; if (ep >= EPOCHS) return true; shuffle(); }
        const [w, c] = pairs[k], lr = LR0 * Math.max(1e-4, 1 - (ep * pairs.length + k) / total), vw = W[w]; k++;
        grad.fill(0);
        for (let n = 0; n <= NEG; n++) {
          const tg = n === 0 ? c : table[Math.floor(rnd() * table.length)]; if (n && tg === c) continue;
          const uc = Cx[tg]; let dot = 0; for (let d = 0; d < DIM; d++) dot += vw[d] * uc[d];
          const sg = sig(dot), g = lr * ((n === 0 ? 1 : 0) - sg);
          chunkLoss += n === 0 ? -Math.log(sg + 1e-12) : -Math.log(1 - sg + 1e-12);
          for (let d = 0; d < DIM; d++) { grad[d] += g * uc[d]; uc[d] += g * vw[d]; }
        }
        chunkN++;
        for (let d = 0; d < DIM; d++) vw[d] += grad[d];
      }
      lossHist.push([ep * pairs.length + k, chunkLoss / chunkN]); chunkLoss = 0; chunkN = 0;
      return false;
    }
    // PPMI + SVD: symmetric eigen-decomposition by cyclic Jacobi rotations
    function svdVectors(dim) {
      const A = PPMI.map((r) => Float64Array.from(r)), Q = Array.from({ length: V }, (_, i) => Float64Array.from({ length: V }, (_, j) => (i === j ? 1 : 0)));
      for (let i = 0; i < V; i++) for (let j = i + 1; j < V; j++) { const m = (A[i][j] + A[j][i]) / 2; A[i][j] = A[j][i] = m; }
      for (let sw = 0; sw < 12; sw++) {
        let off = 0; for (let i = 0; i < V; i++) for (let j = i + 1; j < V; j++) off += A[i][j] ** 2; if (off < 1e-18) break;
        for (let p = 0; p < V; p++) for (let q = p + 1; q < V; q++) {
          if (Math.abs(A[p][q]) < 1e-14) continue;
          const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), tt = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(tt * tt + 1), s = tt * c;
          for (let r = 0; r < V; r++) { const a1 = A[r][p], a2 = A[r][q]; A[r][p] = c * a1 - s * a2; A[r][q] = s * a1 + c * a2; }
          for (let r = 0; r < V; r++) { const a1 = A[p][r], a2 = A[q][r]; A[p][r] = c * a1 - s * a2; A[q][r] = s * a1 + c * a2; }
          for (let r = 0; r < V; r++) { const a1 = Q[r][p], a2 = Q[r][q]; Q[r][p] = c * a1 - s * a2; Q[r][q] = s * a1 + c * a2; }
        }
      }
      const ev = A.map((r, i) => r[i]), order = ev.map((e, i) => [Math.abs(e), i]).sort((a, b) => b[0] - a[0]).slice(0, dim).map((x) => x[1]);
      return VOCAB.map((_, i) => Float64Array.from(order, (kk) => Q[i][kk] * Math.sqrt(Math.abs(ev[kk]))));
    }
    const unit = (v) => { const n = Math.hypot(...v) || 1; return Array.from(v, (x) => x / n); };
    const vec = (w) => unit(E[ID.get(w)]);
    function nearest(q, n, excl) { const u = unit(q); return VOCAB.map((w, i) => [w, unit(E[i]).reduce((s, x, d) => s + x * u[d], 0)]).filter(([w]) => !excl.includes(w)).sort((a, b) => b[1] - a[1]).slice(0, n); }
    const GENDER = [["man", "woman"], ["boy", "girl"], ["king", "queen"], ["prince", "princess"]], CAP = PAIRS.map(([c, n]) => [n, c]);
    const SHOW = [...GENDER.flat(), ...CAP.flat(), "he", "she", "his", "her"];
    function pca2(words) {
      const M = words.map(vec), d = M[0].length, mu = new Array(d).fill(0);
      M.forEach((r) => r.forEach((x, j) => (mu[j] += x / M.length)));
      const Z = M.map((r) => r.map((x, j) => x - mu[j])), comps = [];
      for (let c = 0; c < 2; c++) {
        let v = Array.from({ length: d }, (_, j) => Math.sin(j * 1.7 + c + 1));
        for (let it = 0; it < 200; it++) {
          const w = new Array(d).fill(0);
          Z.forEach((r) => { const s = r.reduce((a, x, j) => a + x * v[j], 0); r.forEach((x, j) => (w[j] += s * x)); });
          comps.forEach((p) => { const s = w.reduce((a, x, j) => a + x * p[j], 0); for (let j = 0; j < d; j++) w[j] -= s * p[j]; });
          const n = Math.hypot(...w) || 1; v = w.map((x) => x / n);
        }
        comps.push(v);
      }
      return Z.map((r) => comps.map((p) => r.reduce((a, x, j) => a + x * p[j], 0)));
    }
    function parallel(pairsList) { // mean cosine between the offset vectors of a set of pairs
      const off = pairsList.map(([a, b]) => unit(vec(b).map((x, j) => x - vec(a)[j]))); let s = 0, n = 0;
      for (let i = 0; i < off.length; i++) for (let j = i + 1; j < off.length; j++) { s += off[i].reduce((a, x, d) => a + x * off[j][d], 0); n++; }
      return s / n;
    }
    function draw() {
      const t = PT(), P = pca2(SHOW), pos = new Map(SHOW.map((w, i) => [w, P[i]]));
      const col = (w) => (["man", "boy", "king", "prince", "he", "his"].includes(w) ? "#38bdf8" : ["woman", "girl", "queen", "princess", "she", "her"].includes(w) ? "#f472b6" : CAP.some(([n]) => n === w) ? "#4ade80" : "#fbbf24");
      const lines = [];
      for (const [a, b] of [...GENDER, ...CAP]) { const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b); lines.push({ x: [x1, x2], y: [y1, y2], mode: "lines", line: { color: GENDER.some((g) => g[0] === a) ? "rgba(244,114,182,0.55)" : "rgba(74,222,128,0.55)", width: 2 }, hoverinfo: "skip", showlegend: false }); }
      Plotly.react("tMap", [...lines, { x: P.map((p) => p[0]), y: P.map((p) => p[1]), mode: "markers+text", text: SHOW, textposition: "top center", marker: { size: 9, color: SHOW.map(col) }, textfont: { color: t.fg, size: 12 }, hoverinfo: "text", showlegend: false }],
        lay(t, { xaxis: { title: "first principal component", gridcolor: t.grid, zeroline: false }, yaxis: { title: "second principal component", gridcolor: t.grid, zeroline: false }, annotations: [{ text: trained ? (method === "sgns" ? "word2vec, trained" : `PPMI + SVD, ${svdDim} dimensions`) : running ? `training: pass ${ep + 1} of ${EPOCHS}` : "untrained: random vectors", showarrow: false, xref: "paper", yref: "paper", x: 0.01, y: 0.99, xanchor: "left", yanchor: "top", font: { color: t.fg } }] }), cfg);
      Plotly.react("tLoss", [{ x: lossHist.map((p) => p[0]), y: lossHist.map((p) => p[1]), mode: "lines", line: { color: "#38bdf8", width: 2 }, name: "loss" }],
        lay(t, { xaxis: { title: "training pairs processed", gridcolor: t.grid }, yaxis: { title: "average loss per pair", gridcolor: t.grid }, annotations: method === "svd" ? [{ text: "PPMI + SVD has no training loop: it is computed in one step", showarrow: false, xref: "paper", yref: "paper", x: 0.5, y: 0.5, font: { color: t.fg } }] : [] }), cfg);
      analog();
      $("tOut").textContent = (trained ? "" : running ? "Training… " : "Not trained yet: the vectors are random, so the lines point every which way and the analogies are guesses. Press Train. ") +
        `How parallel are the arrows (mean cosine between the offset vectors): man→woman family ${parallel(GENDER).toFixed(2)}, country→capital ${parallel(CAP).toFixed(2)} (1 = perfectly parallel, 0 = unrelated).` +
        (() => { const [ok, n] = accuracy(); return ` Analogy accuracy on all ${n} gender and capital questions: ${ok} correct (${Math.round((100 * ok) / n)}%).`; })() +
        (method === "svd" && trained && svdDim < 24 ? " With so few dimensions, the capitals blur together: there is no room to keep each country's city apart." : "");
    }
    function accuracy() { // every a : b :: c : d within the gender pairs and within the country-capital pairs
      let ok = 0, n = 0;
      for (const set of [GENDER, CAP]) for (const [a, b] of set) for (const [c, d] of set) {
        if (a === c) continue; n++;
        const q = vec(b).map((x, j) => x - vec(a)[j] + vec(c)[j]);
        if (nearest(q, 1, [a, b, c])[0][0] === d) ok++;
      }
      return [ok, n];
    }
    function analog() {
      const a = $("aA").value.trim().toLowerCase(), b = $("aB").value.trim().toLowerCase(), c = $("aC").value.trim().toLowerCase();
      const miss = [a, b, c].filter((w) => !ID.has(w));
      if (miss.length) { $("tTable").innerHTML = `<tr><td colspan="2">Not in the vocabulary: ${miss.map(esc).join(", ")}. The vocabulary has ${V} words, such as king, queen, paris, france, school, crown.</td></tr>`; return; }
      const q = vec(b).map((x, j) => x - vec(a)[j] + vec(c)[j]), ans = nearest(q, 5, [a, b, c]), nb = nearest(vec(c), 5, [c]);
      $("tTable").innerHTML = ans.map((x, i) => `<tr><td class="mono">${i === 0 ? "<b>" : ""}${esc(x[0])} (${x[1].toFixed(2)})${i === 0 ? "</b>" : ""}</td><td class="mono">${esc(nb[i][0])} (${nb[i][1].toFixed(2)})</td></tr>`).join("");
    }
    function reset() {
      running = false; trained = false; $("tTrain").textContent = "▶ Train"; $("tTrain").classList.remove("active");
      $("tDims").style.display = method === "svd" ? "" : "none";
      initSGNS(); draw();
    }
    function frame() {
      if (!running) return;
      const done = sgnsChunk(); E = W;
      if (done) { running = false; trained = true; $("tTrain").textContent = "✓ Trained"; $("tTrain").classList.remove("active"); }
      draw();
      if (running) requestAnimationFrame(frame);
    }
    $("tTrain").addEventListener("click", () => {
      if (method === "svd") { E = svdVectors(svdDim); trained = true; $("tTrain").textContent = "✓ Computed"; draw(); return; }
      if (running) { running = false; $("tTrain").textContent = "▶ Resume"; $("tTrain").classList.remove("active"); return; }
      if (trained) initSGNS(), (trained = false);
      running = true; $("tTrain").textContent = "❚❚ Pause"; $("tTrain").classList.add("active"); requestAnimationFrame(frame);
    });
    pillGroup("tm", (v) => { method = v; reset(); });
    pillGroup("td", (v) => { svdDim = +v; reset(); });
    pillGroup("ta", (v) => { const [a, b, c] = v.split(","); $("aA").value = a; $("aB").value = b; $("aC").value = c; analog(); });
    ["aA", "aB", "aC"].forEach((id) => $(id).addEventListener("input", () => { clearPills("ta"); analog(); }));
    window.onRetheme.push(draw);
    reset();
  })();
})();
