/* =========================================================
   TOPIC MODELS: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const C1 = "#38bdf8", C2 = "#f59e0b";

  /* =========================================================
     1. LSA ON SIX TINY DOCUMENTS
  ========================================================= */
  (function () {
    if (!$("lsMap")) return;
    const T = ["ship", "boat", "ocean", "voyage", "trip"], D = ["d1", "d2", "d3", "d4", "d5", "d6"];
    const X = [[1, 0, 1, 0, 0, 0], [0, 1, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0], [1, 0, 0, 1, 1, 0], [0, 0, 0, 1, 0, 1]];
    // SVD of X (computed once with numpy; signs chosen so the first direction is positive)
    const S = [2.162501, 1.594382];
    const U = [[0.440347, -0.296174], [0.129346, -0.331451], [0.47553, -0.511115], [0.70302, 0.350572], [0.262673, 0.646747]];
    const V = [[0.748623, -0.286454], [0.279712, -0.528459], [0.203629, -0.185761], [0.446563, 0.625521], [0.325096, 0.21988], [0.121467, 0.405641]];
    const X2 = T.map((_, i) => D.map((_, j) => U[i][0] * S[0] * V[j][0] + U[i][1] * S[1] * V[j][1]));
    const Dc = V.map((v) => [v[0] * S[0], v[1] * S[1]]), Tc = U.map((u) => [u[0] * S[0], u[1] * S[1]]);
    const cos = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0) / Math.hypot(...a) / Math.hypot(...b);
    let mat = "X", pair = [1, 2];
    function draw() {
      const t = PT(), M = mat === "X" ? X : X2;
      let h = `<table class="ct"><tr><th></th>${D.map((d, j) => `<th style="${pair.includes(j) ? "color:#f59e0b" : ""}">${d}</th>`).join("")}</tr>`;
      T.forEach((w, i) => { h += `<tr><th class="rowh">${w}</th>${M[i].map((v, j) => `<td style="background:rgba(56,189,248,${Math.max(0.06, Math.min(0.75, v * 0.7))});${pair.includes(j) ? "outline:2px solid #f59e0b" : ""}">${mat === "X" ? v : v.toFixed(2)}</td>`).join("")}</tr>`; });
      $("lsTab").innerHTML = h + "</table>";
      Plotly.react("lsMap", [
        { x: Dc.map((p) => p[0]), y: Dc.map((p) => p[1]), mode: "markers+text", text: D, textposition: "top center", marker: { size: 12, color: D.map((_, j) => (pair.includes(j) ? "#f59e0b" : C1)) }, name: "documents", textfont: { color: t.fg } },
        { x: Tc.map((p) => p[0]), y: Tc.map((p) => p[1]), mode: "text", text: T, textfont: { color: "#4ade80", size: 14 }, name: "words" },
        ...pair.map((j) => ({ x: [0, Dc[j][0]], y: [0, Dc[j][1]], mode: "lines", line: { color: "#f59e0b", width: 2 }, showlegend: false, hoverinfo: "skip" })),
      ], { paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 44, r: 10, t: 30, b: 40 }, showlegend: false,
        xaxis: { title: "LSA dimension 1", range: [-0.2, 1.9], gridcolor: t.grid, zerolinecolor: t.zero }, yaxis: { title: "dimension 2", range: [-1.1, 1.2], gridcolor: t.grid, zerolinecolor: t.zero, scaleanchor: "x" } }, cfg);
      const [a, b] = pair, raw = cos(X.map((r) => r[a]), X.map((r) => r[b])), lsa = cos(Dc[a], Dc[b]);
      $("lsOut").textContent = `${D[a]} · ${D[b]}: cosine ${raw.toFixed(2)} in the original word space, ${lsa.toFixed(2)} in the 2-dimensional LSA space. ` +
        (a === 1 && b === 2 ? "No shared word, yet LSA puts them together: both are 'sea' documents." : a === 3 && b === 5 ? "They share 'trip', and LSA keeps them close." : "One sea document, one travel document: LSA pushes them apart (a negative cosine).");
    }
    pillGroup("lsm", (v) => { mat = v; draw(); });
    pillGroup("lsp", (v) => { pair = v.split(",").map(Number); draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. LDA'S STORY, RUN FORWARD
  ========================================================= */
  (function () {
    if (!$("gnRun")) return;
    const W = ["runway", "pilot", "landing", "plane", "dough", "oven", "yeast", "bread"];
    const PHI = [[0.25, 0.25, 0.2, 0.2, 0.03, 0.03, 0.02, 0.02], [0.02, 0.02, 0.03, 0.03, 0.25, 0.25, 0.2, 0.2]];
    const NAMES = ["topic 1 (flights)", "topic 2 (baking)"], COLS = [C1, C2];
    let theta = [0.5, 0.5], words = [], cur = null, timer = null, seed = 1;
    const pick = (p, u) => { let s = 0; for (let i = 0; i < p.length; i++) { s += p[i]; if (u < s) return i; } return p.length - 1; };
    function draw() {
      $("gnTheta").innerHTML = theta.map((v, k) => `<div style="width:${(100 * v).toFixed(1)}%;background:${COLS[k]}">${v > 0.08 ? `${NAMES[k].split(" ")[0]} ${k + 1}: ${(100 * v).toFixed(0)}%` : ""}</div>`).join("");
      [0, 1].forEach((k) => {
        const box = $("gnT" + k); box.classList.toggle("on", cur && cur.z === k);
        box.innerHTML = `<h5 style="color:${COLS[k]}">${NAMES[k]}: φ${k + 1}</h5>` + W.map((w, i) => `<div class="wbar ${cur && cur.z === k && cur.w === i ? "on" : ""}"><span class="w">${w}</span><span class="b" style="width:${PHI[k][i] * 300}px;background:${COLS[k]}"></span><span>${PHI[k][i].toFixed(2)}</span></div>`).join("");
      });
      $("gnDoc").innerHTML = words.length ? words.map(({ z, w }) => `<span style="background:${COLS[z]}55">${W[w]}</span>`).join(" ") : `<span style="opacity:0.6">(the document will appear here)</span>`;
      const n1 = words.filter((x) => x.z === 0).length;
      $("gnOut").textContent = !words.length ? `θ = (${theta.map((v) => v.toFixed(2)).join(", ")}). Press Write.` : cur ? `Word ${words.length}: a θ-weighted coin chose topic ${cur.z + 1}, then topic ${cur.z + 1}'s word distribution chose “${W[cur.w]}”.` :
        `Done: ${n1} words came from topic 1 and ${words.length - n1} from topic 2, close to θ = (${theta.map((v) => v.toFixed(2)).join(", ")}) but not exactly, since each word is a random draw. An occasional off-topic word (like “oven” from the flights topic) is possible because every topic gives every word some small probability.`;
    }
    $("gnRun").addEventListener("click", () => {
      clearInterval(timer); words = []; cur = null; const r = rng(seed++); draw();
      timer = setInterval(() => {
        const z = pick(theta, r()), w = pick(PHI[z], r()); cur = { z, w }; words.push(cur); draw();
        if (words.length >= 14) { clearInterval(timer); setTimeout(() => { cur = null; draw(); }, 700); }
      }, 700);
    });
    pillGroup("gnt", (v) => {
      clearInterval(timer); words = []; cur = null;
      if (v === "draw") { const r = rng(seed++ * 7), g = () => { // gamma(0.3) by Ahrens–Dieter via Marsaglia–Tsang with boost
        const a = 1.3, d = a - 1 / 3, c = 1 / Math.sqrt(9 * d); let x, v3; for (;;) { do { const u1 = Math.max(r(), 1e-12), u2 = r(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v3 = 1 + c * x; } while (v3 <= 0); v3 = v3 ** 3; if (Math.log(Math.max(r(), 1e-12)) < 0.5 * x * x + d - d * v3 + d * Math.log(v3)) break; }
        return d * v3 * Math.max(r(), 1e-12) ** (1 / 0.3); }; const a = g(), b = g(); theta = [a / (a + b), b / (a + b)]; }
      else theta = [+v, 1 - +v];
      draw();
    });
    draw();
  })();

  /* =========================================================
     3. ONE COLLAPSED GIBBS UPDATE, BY HAND
  ========================================================= */
  (function () {
    if (!$("gsDocs")) return;
    const A = 0.5, B = 0.1, V = 6, K = 2;
    const DOCS = [["runway", "pilot", "landing", "pilot", "runway"], ["dough", "oven", "yeast", "dough"], ["pilot", "landing", "oven", "dough"]];
    const Z0 = [[0, 0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 1, 0]], TD = 2, TI = 3, WORD = "dough";
    let st = 0;
    const counts = (Z, skip) => {
      const ndk = DOCS.map(() => [0, 0]), nkw = [{}, {}], nk = [0, 0];
      DOCS.forEach((d, di) => d.forEach((w, i) => { if (skip && di === TD && i === TI) return; const k = Z[di][i]; ndk[di][k]++; nkw[k][w] = (nkw[k][w] || 0) + 1; nk[k]++; }));
      return { ndk, nkw, nk };
    };
    const c = counts(Z0, true), fa = [0, 1].map((k) => c.ndk[TD][k] + A), fb = [0, 1].map((k) => ((c.nkw[k][WORD] || 0) + B) / (c.nk[k] + V * B));
    const pr = fa.map((a, k) => a * fb[k]), Zs = pr[0] + pr[1], P = pr.map((p) => p / Zs), U = 0.62, NEW = U < P[0] ? 0 : 1;
    function draw() {
      const Z = Z0.map((r) => r.slice()); if (st >= 5) Z[TD][TI] = NEW;
      $("gsDocs").innerHTML = DOCS.map((d, di) => `<div><b>d${di + 1}:</b> ${d.map((w, i) => {
        const tgt = di === TD && i === TI, removed = tgt && st >= 1 && st < 5;
        return `<span style="background:${removed ? "transparent" : [C1, C2][Z[di][i]] + "55"};${tgt ? "outline:2px solid #f472b6;" : ""}${removed ? "opacity:0.5;" : ""}">${w}</span>`;
      }).join("")}</div>`).join("");
      const cc = st >= 1 && st < 5 ? c : counts(Z, false);
      $("gsTab").innerHTML = `<table class="ct"><tr><th></th><th>n(d3, topic)</th><th>n(topic, “dough”)</th><th>n(topic) total</th></tr>` +
        [0, 1].map((k) => `<tr><th class="rowh" style="color:${[C1, C2][k]}">topic ${k + 1}</th><td>${cc.ndk[TD][k]}</td><td>${cc.nkw[k][WORD] || 0}</td><td>${cc.nk[k]}</td></tr>`).join("") + "</table>" +
        (st >= 1 && st < 5 ? `<p class="viz-caption" style="text-align:center">counts with this “dough” left out (the −i superscript)</p>` : "");
      const f = (x) => x.toFixed(4);
      const S = [
        ["Current state", "d1 is all topic 1 (flights) and d2 all topic 2 (baking). In d3, pilot and landing are topic 1, oven is topic 2, and dough is, for now, topic 1. Is that right?"],
        ["1. Take the word out", `Remove this dough's assignment from every count. d3 now has 2 words in topic 1 and 1 in topic 2. Across the collection, “dough” appears 0 times in topic 1 and 2 times in topic 2 (both in d2), and the topics hold ${c.nk[0]} and ${c.nk[1]} words.`],
        ["2. How much does d3 like each topic?", `(n(d3, k) + α): topic 1: ${c.ndk[TD][0]} + 0.5 = ${fa[0]}; topic 2: ${c.ndk[TD][1]} + 0.5 = ${fa[1]}. The document leans toward topic 1.`],
        ["3. How much does each topic like “dough”?", `(n(k, dough) + β) / (n(k) + Vβ): topic 1: (0 + 0.1) / (${c.nk[0]} + 0.6) = ${f(fb[0])}; topic 2: (2 + 0.1) / (${c.nk[1]} + 0.6) = ${f(fb[1])}. Topic 2 likes this word about ${Math.round(fb[1] / fb[0])} times more.`],
        ["4. Multiply and normalize", `topic 1: ${fa[0]} × ${f(fb[0])} = ${f(pr[0])}; topic 2: ${fa[1]} × ${f(fb[1])} = ${f(pr[1])}. Sum ${f(Zs)}, so P(topic 1) = ${P[0].toFixed(3)} and P(topic 2) = ${P[1].toFixed(3)}. The word's strong preference outweighs the document's mild one.`],
        ["5. Sample and put it back", `Draw a uniform random number, say u = ${U}. Since u ≥ ${P[0].toFixed(3)}, the new topic is ${NEW + 1}. Add the word back to the counts under topic ${NEW + 1}. d3 is now half flights, half baking, as it should be. A sweep does this for every word in turn, and many sweeps make the counts settle.`],
      ];
      $("gsPanel").innerHTML = `<h4>${S[st][0]}</h4><div class="mono">${S[st][1]}</div>`;
      $("gsPrev").disabled = st === 0; $("gsNext").disabled = st === 5;
    }
    $("gsNext").addEventListener("click", () => { st = Math.min(5, st + 1); draw(); });
    $("gsPrev").addEventListener("click", () => { st = Math.max(0, st - 1); draw(); });
    draw();
  })();
})();
