/* =========================================================
   ATTENTION & TRANSFORMERS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.22 } }, extra);
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function softmax(s) { const m = Math.max(...s.filter(Number.isFinite)); const e = s.map((v) => (Number.isFinite(v) ? Math.exp(v - m) : 0)); const z = e.reduce((a, b) => a + b, 0); return e.map((v) => v / z); }
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

  /* =========================================================
     1. WHY DIVIDE BY √d
  ========================================================= */
  (function () {
    if (!$("sPlot")) return;
    let d = 64, scaled = false, seed = 1;
    const NK = 10;
    function draw() {
      const t = PT(), r = rng(seed * 7919 + d);
      const q = Array.from({ length: d }, () => gauss(r)), K = Array.from({ length: NK }, () => Array.from({ length: d }, () => gauss(r)));
      const raw = K.map((k) => dot(q, k)), s = raw.map((v) => (scaled ? v / Math.sqrt(d) : v)), w = softmax(s);
      const mean = s.reduce((a, b) => a + b, 0) / NK, sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / NK);
      const top = Math.max(...w), grad = Math.max(...w.map((p) => p * (1 - p)));
      Plotly.react("sPlot", [{ x: K.map((_, i) => `key ${i + 1}`), y: w, type: "bar", marker: { color: w.map((v) => (v === top ? "#f59e0b" : "#38bdf8")) }, text: s.map((v) => `${v.toFixed(1)}`), textposition: "outside", textangle: 0, cliponaxis: false, hovertemplate: "%{x}: weight %{y:.3f}<br>score %{text}<extra></extra>" }],
        lay(t, { xaxis: { gridcolor: t.grid }, yaxis: { title: "attention weight", range: [0, 1.08], gridcolor: t.grid }, showlegend: false, margin: { l: 58, r: 12, t: 24, b: 46 } }), cfg);
      $("sOut").textContent = `d = ${d}, ${scaled ? "scores divided by √d" : "raw dot products"}. The ten scores have a spread (standard deviation) of ${sd.toFixed(1)}` + (scaled ? "" : `, close to √d = ${Math.sqrt(d).toFixed(1)}`) + `. The largest weight is ${top.toFixed(3)}. ` +
        (top > 0.97 ? `Softmax has saturated into a hard choice: its largest slope p(1 − p) is only ${grad.toExponential(1)}, so almost no gradient flows back to change which key wins.` : `The weights stay spread out and softmax keeps a healthy slope (largest p(1 − p) = ${grad.toFixed(3)}), so training can still adjust them.`);
    }
    pillGroup("sd", (v) => { d = +v; draw(); });
    pillGroup("ss", (v) => { scaled = v === "1"; draw(); });
    $("sNew").addEventListener("click", () => { seed++; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. SELF-ATTENTION ON A SENTENCE (HAND-BUILT HEADS)
  ========================================================= */
  (function () {
    if (!$("aArcs")) return;
    const TOK = ["The", "animal", "didn't", "cross", "the", "street", "because", "it", "was", "too", "tired"];
    const n = TOK.length, IT = 7;
    const ANIMATE = [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], PLACE = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0];
    const SUBJ = [0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0], VERB = [0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0];
    const onehot = (i) => Array.from({ length: n }, (_, j) => (j === i ? 1 : 0));
    let head = "coref", adj = "tired", causal = false, qi = IT;
    // each head: query and key vectors built from a few readable features, score = q · k (already scaled)
    function scores() {
      const S = [];
      for (let i = 0; i < n; i++) {
        const row = [];
        for (let j = 0; j < n; j++) {
          let s;
          if (head === "coref") {
            // features: [animate, place, position one-hot...]; "it" asks for whatever its adjective fits
            let q;
            if (i === IT) {
              const seesAdj = !causal; // with a causal mask "it" cannot have seen the word after it
              const cA = seesAdj ? (adj === "tired" ? 1 : 0) : 0.5, cP = seesAdj ? 1 - cA : 0.5;
              q = [5 * cA, 5 * cP, ...onehot(i).map((v) => 0.5 * v)];
            } else q = [0, 0, ...onehot(i).map((v) => 4 * v)];
            s = dot(q, [ANIMATE[j], PLACE[j], ...onehot(j)]);
          } else if (head === "prev") {
            s = dot(onehot(Math.max(0, i - 1)).map((v) => 5 * v), onehot(j));
          } else {
            // verbs look for their subject: a content feature plus a relative-position bias favoring nearby words
            s = VERB[i] ? 5 * SUBJ[j] - 0.45 * Math.abs(i - j) : 4 * (i === j ? 1 : 0);
          }
          row.push(causal && j > i ? -Infinity : s);
        }
        S.push(row);
      }
      return S;
    }
    function draw() {
      const t = PT(), TOKS = TOK.slice(0, n - 1).concat(adj), W = scores().map(softmax), w = W[qi];
      // arcs from the chosen query word
      const X = (i) => 45 + i * 91, Y = 150;
      let svg = "";
      w.forEach((v, j) => {
        if (v < 0.01 || j === qi) return;
        const x1 = X(qi), x2 = X(j), h = Math.min(150, 24 + Math.abs(x1 - x2) * 0.22);
        svg += `<path d="M${x1},${Y - 18} C${x1},${Y - 18 - h} ${x2},${Y - 18 - h} ${x2},${Y - 18}" fill="none" stroke="#f59e0b" stroke-opacity="${0.25 + 0.75 * v}" stroke-width="${1 + 11 * v}" stroke-linecap="round"/>`;
      });
      TOKS.forEach((tk, j) => {
        const sel = j === qi, masked = causal && j > qi;
        svg += `<g style="cursor: pointer" data-q="${j}"><rect x="${X(j) - 42}" y="${Y - 16}" width="84" height="34" rx="8" fill="${sel ? "#f59e0b" : `rgba(56, 189, 248, ${0.12 + 0.8 * w[j]})`}" stroke="${sel ? "#f59e0b" : "#38bdf8"}" stroke-opacity="${masked ? 0.2 : 0.7}"/>` +
          `<text x="${X(j)}" y="${Y + 6}" text-anchor="middle" font-size="17" fill="${masked ? "#94a3b8" : t.fg}" font-family="Inter, sans-serif" opacity="${masked ? 0.5 : 1}">${tk}</text>` +
          `<text x="${X(j)}" y="${Y + 40}" text-anchor="middle" font-size="13" fill="${t.fg}" opacity="0.75" font-family="Inter, sans-serif">${j === qi && w[j] < 0.01 ? "" : (100 * w[j]).toFixed(0) + "%"}</text></g>`;
      });
      $("aArcs").innerHTML = svg;
      $("aArcs").querySelectorAll("[data-q]").forEach((g) => g.addEventListener("click", () => { qi = +g.dataset.q; draw(); }));
      // the same weights as a list, for narrow screens
      $("aList").innerHTML = TOKS.map((tk, j) => `<div class="wl${j === qi ? " sel" : ""}" data-q="${j}"><span>${tk}</span><i style="width: ${(100 * w[j]).toFixed(1)}%"></i><b>${(100 * w[j]).toFixed(0)}%</b></div>`).join("");
      $("aList").querySelectorAll("[data-q]").forEach((g) => g.addEventListener("click", () => { qi = +g.dataset.q; draw(); }));
      Plotly.react("aMap", [{ z: W, x: TOKS.map((s, j) => `${j + 1}. ${s}`), y: TOKS.map((s, j) => `${j + 1}. ${s}`), type: "heatmap", zmin: 0, zmax: 1, colorscale: [[0, t.bg], [1, "#f59e0b"]], colorbar: { thickness: 10, len: 0.8 }, hovertemplate: "%{y} → %{x}: %{z:.2f}<extra></extra>" }],
        lay(t, { margin: { l: 86, r: 10, t: 10, b: 86 }, xaxis: { title: "key (attended to)", tickangle: -45 }, yaxis: { title: "", autorange: "reversed" } }), cfg);
      const best = w.indexOf(Math.max(...w));
      let msg = `Query “${TOKS[qi]}” (${head === "coref" ? "the coreference head" : head === "prev" ? "the previous-word head" : "the subject head"}): ${(100 * w[best]).toFixed(0)}% of its attention goes to “${TOKS[best]}”. `;
      if (head === "coref" && qi === IT) msg += causal ? `With the causal mask, “it” cannot see “${adj}”, which comes later, so it cannot tell the animal from the street and splits its attention.` : adj === "tired" ? `Streets do not get tired, so “it” looks for an animate noun. Switch the last word to “wide”.` : `Animals are not wide, so “it” now looks for the place. Switch back to “tired”.`;
      else if (head === "prev") msg += `This head only uses positions: every word attends to the word before it.`;
      else if (head === "subj") msg += VERB[qi] ? `Verbs look for the nearest word that can be a subject.` : `Words that are not verbs mostly attend to themselves in this head; click a verb (didn't, cross, was).`;
      else msg += `Click “it” to see the interesting row.`;
      $("aOut").textContent = msg;
    }
    pillGroup("ah", (v) => { head = v; draw(); });
    pillGroup("aa", (v) => { adj = v; draw(); });
    pillGroup("am", (v) => { causal = v === "1"; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. SINUSOIDAL POSITIONAL ENCODINGS
  ========================================================= */
  (function () {
    if (!$("pMap")) return;
    let d = 64;
    const NP = 100;
    const pe = (p, d) => Array.from({ length: d }, (_, i) => { const w = 1 / 10000 ** ((2 * Math.floor(i / 2)) / d); return i % 2 ? Math.cos(p * w) : Math.sin(p * w); });
    function draw() {
      const t = PT(), P = Array.from({ length: NP }, (_, p) => pe(p, d));
      Plotly.react("pMap", [{ z: P, type: "heatmap", zmin: -1, zmax: 1, colorscale: "RdBu", reversescale: true, showscale: false, hovertemplate: "position %{y}, dimension %{x}: %{z:.2f}<extra></extra>" }],
        lay(t, { margin: { l: 56, r: 10, t: 10, b: 46 }, xaxis: { title: "dimension i" }, yaxis: { title: "position p", autorange: "reversed" } }), cfg);
      const p0 = 40, ks = Array.from({ length: 81 }, (_, i) => i - 40), sim = ks.map((k) => dot(P[p0], pe(p0 + k, d)) / (d / 2));
      Plotly.react("pSim", [{ x: ks, y: sim, mode: "lines", line: { color: "#38bdf8", width: 3 }, name: "similarity" }],
        lay(t, { xaxis: { title: "offset k (positions apart)", gridcolor: t.grid, zeroline: false }, yaxis: { title: "PE(p) · PE(p + k) ÷ (d/2)", range: [-0.3, 1.05], gridcolor: t.grid }, showlegend: false }), cfg);
      const at = (k) => sim[k + 40];
      $("pOut").textContent = `d = ${d}. Each pair of columns is a sine and a cosine at one frequency, from one full turn every 2π ≈ 6 positions (left) down to one every ${(2 * Math.PI * 10000 ** ((d - 2) / d)).toFixed(0)} positions (right), like the hands of a clock running at different speeds. The similarity between two positions depends only on their offset k, not on where they are, and falls from 1 at k = 0 to ${at(1).toFixed(2)} at k = 1, ${at(5).toFixed(2)} at k = 5 and ${at(20).toFixed(2)} at k = 20.`;
    }
    pillGroup("pd", (v) => { d = +v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. COUNTING PARAMETERS AND COMPUTE
  ========================================================= */
  (function () {
    if (!$("cBars")) return;
    const V = 50257, CTX = 1024;
    const PRE = { s: ["GPT-2 small", 768, 12], m: ["GPT-2 medium", 1024, 24], l: ["GPT-2 large", 1280, 36], xl: ["GPT-2 XL", 1600, 48] };
    let pick = "s";
    const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(2) + "B" : (x / 1e6).toFixed(1) + "M");
    function draw() {
      const t = PT(), [name, d, L] = PRE[pick];
      const emb = V * d + CTX * d, attn = L * (4 * d * d + 4 * d), mlp = L * (8 * d * d + 5 * d), norm = L * 4 * d + 2 * d, N = emb + attn + mlp + norm;
      Plotly.react("cBars", [{ y: ["token + position embeddings", "attention (Q, K, V, output)", "feed-forward (MLP)", "layer norms"], x: [emb, attn, mlp, norm], type: "bar", orientation: "h", marker: { color: ["#a78bfa", "#f59e0b", "#38bdf8", "#4ade80"] }, text: [emb, attn, mlp, norm].map(big), textposition: "auto", hovertemplate: "%{y}: %{x:,}<extra></extra>" }],
        lay(t, { margin: { l: 190, r: 14, t: 10, b: 46 }, xaxis: { title: "parameters", gridcolor: t.grid }, yaxis: { autorange: "reversed" }, showlegend: false }), cfg);
      const Nne = attn + mlp + norm, n = Array.from({ length: 41 }, (_, i) => 2 ** (7 + i * 0.25)), share = n.map((c) => (2 * L * c * d) / (2 * Nne + 2 * L * c * d));
      Plotly.react("cShare", [{ x: n, y: share.map((v) => 100 * v), mode: "lines", line: { color: "#f59e0b", width: 3 } }],
        lay(t, { xaxis: { title: "context length (tokens)", type: "log", dtick: 1, gridcolor: t.grid }, yaxis: { title: "% of compute per token in attention scores", range: [0, 100], gridcolor: t.grid }, showlegend: false }), cfg);
      const at = (c) => (100 * 2 * L * c * d) / (2 * Nne + 2 * L * c * d);
      $("cOut").textContent = `${name}: d = ${d}, ${L} layers, vocabulary ${V.toLocaleString("en-US")}, context ${CTX}. Total ${N.toLocaleString("en-US")} parameters (${big(N)}); ${((100 * mlp) / N).toFixed(0)}% sit in the feed-forward layers and ${((100 * attn) / N).toFixed(0)}% in attention. Comparing query and key vectors costs ${at(1024).toFixed(0)}% of the work per token at 1,024 tokens of context but ${at(32768).toFixed(0)}% at 32,768, because it grows with the context while everything else does not.`;
    }
    pillGroup("cp", (v) => { pick = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();
  /* =========================================================
     5. "BANK": THE SAME WORD, TWO MEANINGS
  ========================================================= */
  (function () {
    if (!$("bkA")) return;
    const SENT = {
      A: { w: ["The", "pilot", "had", "to", "bank", "left", "near", "the", "runway"], a: { 1: 0.3, 5: 0.25, 8: 0.3, 2: 0.05 } },
      B: { w: ["She", "paid", "the", "cash", "into", "the", "bank", "this", "morning"], a: { 3: 0.55, 1: 0.25, 4: 0.08 } },
    };
    function draw() {
      const t = PT();
      for (const key of ["A", "B"]) {
        const S = SENT[key], q = S.w.indexOf("bank"), n = S.w.length, X = (i) => 40 + i * (920 / (n - 1)), Y = 118;
        let svg = "";
        for (const [j, v] of Object.entries(S.a)) { const x1 = X(q), x2 = X(+j), h = Math.min(95, 20 + Math.abs(x1 - x2) * 0.2); svg += `<path d="M${x1},${Y - 16} C${x1},${Y - 16 - h} ${x2},${Y - 16 - h} ${x2},${Y - 16}" fill="none" stroke="#f59e0b" stroke-width="${1 + 14 * v}" stroke-opacity="${0.35 + v}" stroke-linecap="round"/>`; }
        S.w.forEach((w, j) => { const on = j === q || S.a[j] > 0.1; svg += `<text x="${X(j)}" y="${Y + 6}" text-anchor="middle" font-size="19" font-family="Inter, sans-serif" font-weight="${j === q ? 700 : 400}" fill="${j === q ? "#f59e0b" : t.fg}" opacity="${on ? 1 : 0.6}">${w}</text>`; });
        $("bk" + key).innerHTML = svg;
      }
    }
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. THE ARCHITECTURE, ZOOMING IN
  ========================================================= */
  (function () {
    if (!$("zSvg")) return;
    let level = 1;
    const box = (x, y, w, h, c, label, sub = "", fs = 15) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.6"/><text x="${x + w / 2}" y="${y + h / 2 + (sub ? -2 : 5)}" text-anchor="middle" font-size="${fs}" fill="currentColor">${label}</text>` + (sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 16}" text-anchor="middle" font-size="11.5" fill="currentColor" opacity="0.8">${sub}</text>` : "");
    const arr = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#94a3b8" stroke-width="2" marker-end="url(#zar)"/>`;
    function draw() {
      let s = `<defs><marker id="zar" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#94a3b8"/></marker></defs><g font-family="Inter, sans-serif">`;
      const inTxt = `<text x="80" y="400" text-anchor="middle" font-size="15" fill="currentColor">the plane is ready</text><text x="80" y="420" text-anchor="middle" font-size="11" opacity="0.7" fill="currentColor">(English input)</text>`;
      const outTxt = `<text x="860" y="60" text-anchor="middle" font-size="15" fill="currentColor">l'avion est prêt</text><text x="860" y="80" text-anchor="middle" font-size="11" opacity="0.7" fill="currentColor">(French output)</text>`;
      if (level === 1) {
        s += inTxt + outTxt + box(330, 170, 300, 120, "#a78bfa", "Transformer", "a trained translation model", 22) + arr(80, 380, 325, 260) + arr(635, 200, 855, 90);
      } else if (level === 2) {
        s += inTxt + outTxt;
        for (let i = 0; i < 6; i++) { s += box(200, 380 - i * 58, 200, 44, "#38bdf8", `encoder ${i + 1}`, "", 14); s += box(560, 380 - i * 58, 200, 44, "#f59e0b", `decoder ${i + 1}`, "", 14); if (i) { s += arr(300, 380 - (i - 1) * 58, 300, 380 - i * 58 + 46); s += arr(660, 380 - (i - 1) * 58, 660, 380 - i * 58 + 46); } }
        s += arr(115, 400, 195, 402) + `<path d="M400,112 H480 V${402 - 5 * 58 + 20}" fill="none" stroke="#a78bfa" stroke-width="2"/>`;
        for (let i = 0; i < 6; i++) s += `<path d="M480,${112} V${402 - i * 58} H555" fill="none" stroke="#a78bfa" stroke-width="1.6" marker-end="url(#zar)" opacity="0.85"/>`;
        s += `<text x="466" y="255" text-anchor="middle" font-size="12" fill="#a78bfa" transform="rotate(90 466 255)">encoder output goes to every decoder</text>` + arr(760, 112, 850, 90);
        s += `<text x="300" y="445" text-anchor="middle" font-size="12.5" fill="currentColor" opacity="0.85">reads the whole input at once</text><text x="660" y="445" text-anchor="middle" font-size="12.5" fill="currentColor" opacity="0.85">writes the output one token at a time</text>`;
      } else {
        // one encoder block and one decoder block, opened up
        s += `<rect x="90" y="40" width="330" height="380" rx="14" fill="none" stroke="#38bdf8" stroke-dasharray="6 5"/><text x="105" y="64" font-size="15" font-weight="600" fill="#38bdf8">encoder block</text>`;
        s += box(140, 340, 230, 44, "#f59e0b", "multi-head self-attention", "", 14) + box(140, 285, 230, 34, "#4ade80", "add & layer norm", "", 13) + box(140, 205, 230, 44, "#38bdf8", "feed-forward network", "(same for every token)", 14) + box(140, 150, 230, 34, "#4ade80", "add & layer norm", "", 13);
        s += arr(255, 440, 255, 386) + arr(255, 340, 255, 321) + arr(255, 285, 255, 251) + arr(255, 205, 255, 186) + arr(255, 150, 255, 100);
        s += `<path d="M255,420 H395 V302 H372" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#zar)"/><path d="M255,270 H395 V167 H372" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="4 3" marker-end="url(#zar)"/><text x="402" y="240" font-size="11" fill="currentColor" opacity="0.8" transform="rotate(90 402 240)">residual</text>`;
        s += `<text x="255" y="458" text-anchor="middle" font-size="13" fill="currentColor">input vectors (one per token)</text><text x="255" y="92" text-anchor="middle" font-size="13" fill="currentColor">output vectors (one per token)</text>`;
        s += `<rect x="540" y="15" width="360" height="430" rx="14" fill="none" stroke="#f59e0b" stroke-dasharray="6 5"/><text x="555" y="39" font-size="15" font-weight="600" fill="#f59e0b">decoder block</text>`;
        s += box(590, 360, 260, 40, "#f59e0b", "masked multi-head self-attention", "", 13) + box(590, 315, 260, 28, "#4ade80", "add & layer norm", "", 12.5) + box(590, 245, 260, 50, "#a78bfa", "cross-attention", "queries: decoder · keys, values: encoder", 13) + box(590, 200, 260, 28, "#4ade80", "add & layer norm", "", 12.5) + box(590, 130, 260, 44, "#38bdf8", "feed-forward network", "", 13) + box(590, 85, 260, 28, "#4ade80", "add & layer norm", "", 12.5);
        s += arr(720, 430, 720, 402) + arr(720, 360, 720, 345) + arr(720, 315, 720, 297) + arr(720, 245, 720, 230) + arr(720, 200, 720, 176) + arr(720, 130, 720, 115) + arr(720, 85, 720, 55);
        s += `<path d="M420,120 H500 V270 H585" fill="none" stroke="#a78bfa" stroke-width="2" marker-end="url(#zar)"/><text x="505" y="200" font-size="11.5" fill="#a78bfa" transform="rotate(90 505 200)">encoder output</text>`;
        s += `<text x="720" y="448" text-anchor="middle" font-size="13" fill="currentColor">output so far (shifted right)</text>`;
        s += `<path d="M720,422 H878 V329 H852" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#zar)"/><path d="M720,306 H878 V214 H852" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#zar)"/><path d="M720,190 H878 V99 H852" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#zar)"/>`;
      }
      $("zSvg").innerHTML = s + "</g>";
      $("zOut").textContent = level === 1 ? "From outside, a translation transformer is a function from one sentence to another." :
        level === 2 ? "Inside: a stack of identical encoder blocks (6 in the original paper) reads the input, and a stack of decoder blocks produces the output, each decoder block also looking at the encoder's final output. BERT keeps only the encoder stack; GPT keeps only the decoder stack (without the cross-attention)." :
        "Opened up: an encoder block is self-attention followed by a feed-forward network, each wrapped in a residual connection and a layer normalization. A decoder block adds a masked self-attention (it may not look at later output tokens) and a cross-attention that reads the encoder. The rest of this chapter builds each of these boxes.";
    }
    pillGroup("zl", (v) => { level = +v; draw(); });
    draw();
  })();

  /* =========================================================
     7. FOLLOW THE VECTORS THROUGH ONE ENCODER BLOCK
  ========================================================= */
  (function () {
    if (!$("fSvg")) return;
    const DIMS = ["aviation", "money", "action", "object", "grammar", "other"], D = 6;
    const EMB = { pilots: [1, 0, 0, 1, 0, 0], bank: [0.5, 0.5, 0.5, 0.5, 0, 0], the: [0, 0, 0, 0, 1, 0], plane: [0.9, 0, 0, 1, 0, 0.1], cash: [0, 1, 0, 1, 0, 0], at: [0, 0, 0, 0, 1, 0] };
    const SENTS = { A: ["pilots", "bank", "the", "plane"], B: ["cash", "at", "the", "bank"] };
    const Z6 = () => Array.from({ length: D }, () => Array(D).fill(0));
    const WQ = Z6(), WK = Z6(), WV = Z6();
    WQ[2][0] = 2; WQ[3][0] = 2; WQ[2][1] = 2; WQ[3][1] = 2; // action or object words ask: "which domain are we in?"
    WK[0][0] = 2; WK[1][1] = 2; // keys advertise each word's domain
    WV[0][0] = 1; WV[1][1] = 1; // values carry the domain information
    const r = rng(31), W1 = Array.from({ length: D }, () => Array.from({ length: 12 }, () => 0.3 * gauss(r))), W2 = Array.from({ length: 12 }, () => Array.from({ length: D }, () => 0.3 * gauss(r)));
    const vm = (x, W) => W[0].map((_, j) => x.reduce((s, xi, i) => s + xi * W[i][j], 0));
    const ln = (x) => { const m = x.reduce((a, b) => a + b, 0) / D, v = x.reduce((a, b) => a + (b - m) ** 2, 0) / D; return x.map((e) => (e - m) / Math.sqrt(v + 1e-5)); };
    const pe = (p) => Array.from({ length: D }, (_, i) => { const w = 1 / 10000 ** ((2 * Math.floor(i / 2)) / D); return 0.15 * (i % 2 ? Math.cos(p * w) : Math.sin(p * w)); });
    function run(words) {
      const emb = words.map((w) => EMB[w]), P = words.map((_, p) => pe(p)), X = emb.map((e, i) => e.map((v, k) => v + P[i][k]));
      const Q = X.map((x) => vm(x, WQ)), K = X.map((x) => vm(x, WK)), V = X.map((x) => vm(x, WV));
      const S = Q.map((q) => K.map((k) => dot(q, k) / Math.sqrt(D))), A = S.map(softmax);
      const Z = A.map((a) => V[0].map((_, k) => a.reduce((s, aj, j) => s + aj * V[j][k], 0)));
      const R1 = X.map((x, i) => x.map((v, k) => v + Z[i][k])), H = R1.map(ln);
      const F = H.map((h) => vm(vm(h, W1).map((v) => Math.max(0, v)), W2)), R2 = H.map((h, i) => h.map((v, k) => v + F[i][k])), O = R2.map(ln);
      return { words, emb, P, X, Q, K, V, S, A, Z, R1, H, F, R2, O };
    }
    const RUNS = { A: run(SENTS.A), B: run(SENTS.B) };
    let sent = "A", step = 0, sel = 1;
    const CX = [130, 290, 450, 610], CW = 17;
    const col = (v, s = 1.2) => { const t = Math.max(-1, Math.min(1, v / s)); return t >= 0 ? `rgba(244, 114, 94, ${0.12 + 0.8 * t})` : `rgba(56, 189, 248, ${0.12 + 0.8 * -t})`; };
    const vec = (cx, y, v, cls = "", s = 1.2) => `<g class="vec ${cls}">${v.map((e, k) => `<rect x="${cx - (D * CW) / 2 + k * CW}" y="${y}" width="${CW - 2}" height="${CW - 2}" rx="3" fill="${col(e, s)}" stroke="#94a3b8" stroke-width="0.6"><title>${DIMS[k]}: ${e.toFixed(2)}</title></rect>`).join("")}</g>`;
    const STEPS = ["words", "embedding lookup", "+ position = input x", "queries, keys, values", "scores and softmax", "weighted sum of values", "residual + layer norm", "feed-forward network", "residual + layer norm → outputs", "what changed: “bank”"];
    const f2 = (v) => (Math.abs(v) < 0.005 ? "0" : v.toFixed(2));
    const vtab = (v, label) => `<div class="pv"><b>${label}</b>${v.map((e) => `<span class="pc" style="background: ${col(e)}">${f2(e)}</span>`).join("")}</div>`;
    const mtab = (W, rl, cl) => `<table class="pm"><tr><th></th>${cl.map((c) => `<th>${c}</th>`).join("")}</tr>${W.map((row, i) => `<tr><th>${rl[i]}</th>${row.map((e) => `<td class="${e ? "nz" : ""}">${e ? e : "·"}</td>`).join("")}</tr>`).join("")}</table>`;
    function draw() {
      const R = RUNS[sent], t = PT(), W = R.words, i = sel;
      const on = (k) => step >= k, cur = (k) => (step === k ? "#f59e0b" : "#94a3b8");
      let s = `<defs><marker id="far" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#94a3b8"/></marker></defs><g font-family="Inter, sans-serif">`;
      // the block outline and its boxes
      s += `<rect x="35" y="140" width="690" height="440" rx="14" fill="none" stroke="#38bdf8" stroke-dasharray="6 5" opacity="0.8"/><text x="50" y="162" font-size="14" font-weight="600" fill="#38bdf8">encoder block (the model stacks N of these)</text>`;
      const bx = (y, h, c, label, k, x = 50, w = 660) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${c}" fill-opacity="${step >= k[0] && step <= k[1] ? 0.28 : 0.1}" stroke="${step >= k[0] && step <= k[1] ? "#f59e0b" : c}" stroke-width="${step >= k[0] && step <= k[1] ? 2.5 : 1.2}"/>` + (label ? `<text x="${x + 12}" y="${y + 17}" font-size="12.5" fill="currentColor" opacity="0.9">${label}</text>` : "");
      s += bx(455, 80, "#f59e0b", "multi-head self-attention (mixes information between tokens)", [3, 5]);
      s += bx(372, 24, "#4ade80", "add & layer norm", [6, 6]);
      for (let c = 0; c < 4; c++) s += bx(268, 48, "#38bdf8", c === 0 ? "feed-forward" : "", [7, 7], CX[c] - 66, 132);
      s += `<text x="375" y="332" text-anchor="middle" font-size="11.5" fill="currentColor" opacity="0.8">the same feed-forward network, applied to each token separately</text>`;
      s += bx(200, 24, "#4ade80", "add & layer norm", [8, 8]);
      // residual paths (dashed, to the left of each column)
      for (let c = 0; c < 4; c++) { const x = CX[c] - 62; s += `<path d="M${x},598 V384" fill="none" stroke="${on(6) ? cur(6) : "#94a3b8"}" stroke-width="1.4" stroke-dasharray="4 3" opacity="${on(6) ? 0.9 : 0.3}"/><path d="M${x},350 V212" fill="none" stroke="${on(8) ? cur(8) : "#94a3b8"}" stroke-width="1.4" stroke-dasharray="4 3" opacity="${on(8) ? 0.9 : 0.3}"/>`; }
      // the tokens and their vectors, stage by stage
      W.forEach((w, c) => {
        const x = CX[c], hl = c === i && step >= 3 && step <= 9;
        s += `<g class="col" data-c="${c}" style="cursor: pointer"><rect x="${x - 64}" y="690" width="128" height="30" rx="8" fill="${hl ? "rgba(245, 158, 11, 0.3)" : "rgba(56, 189, 248, 0.15)"}" stroke="${hl ? "#f59e0b" : "#38bdf8"}"/><text x="${x}" y="711" text-anchor="middle" font-size="15" font-weight="${hl ? 700 : 500}" fill="currentColor">${w}</text></g>`;
        if (on(1)) s += vec(x, 655, R.emb[c], step === 1 ? "rise" : "");
        if (on(2)) s += `<text x="${x - 62}" y="637" font-size="11" fill="currentColor" opacity="0.8">+pos</text>` + vec(x, 622, R.P[c], step === 2 ? "rise" : "", 0.3) + vec(x, 586, R.X[c], step === 2 ? "rise" : "");
        if (on(5)) s += vec(x, 420, R.Z[c], step === 5 ? "rise" : "");
        if (on(6)) s += vec(x, 340, R.H[c], step === 6 ? "rise" : "");
        if (on(7)) s += vec(x, 236, R.F[c], step === 7 ? "rise" : "");
        if (on(8)) s += vec(x, 105, R.O[c], step === 8 ? "rise" : "") + `<line x1="${x}" y1="198" x2="${x}" y2="126" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#far)"/>`;
        if (on(2)) s += `<line x1="${x}" y1="584" x2="${x}" y2="540" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#far)"/>`;
      });
      if (on(8)) s += `<text x="375" y="92" text-anchor="middle" font-size="13" fill="currentColor">output: one new vector per token, same size, now aware of its context</text>`;
      // attention arcs inside the attention box
      if (step >= 4 && step <= 5) R.A[i].forEach((a, j) => { const x1 = CX[i], x2 = CX[j]; if (j === i) { s += `<circle cx="${x1}" cy="508" r="${6 + 20 * a}" fill="none" stroke="#f59e0b" stroke-width="${1 + 8 * a}" opacity="0.8"/>`; return; } s += `<path d="M${x1},525 C${x1},${470} ${x2},${470} ${x2},525" fill="none" stroke="#f59e0b" stroke-width="${1 + 14 * a}" stroke-opacity="${0.3 + 0.7 * a}" stroke-linecap="round"/><text x="${x2}" y="545" text-anchor="middle" font-size="12" fill="#f59e0b" font-weight="700">${a.toFixed(2)}</text>`; });
      if (step >= 4 && step <= 5) s += `<text x="${CX[i]}" y="545" text-anchor="middle" font-size="12" fill="#f59e0b" font-weight="700">${R.A[i][i].toFixed(2)}</text>`;
      $("fSvg").innerHTML = s + "</g>";
      $("fSvg").querySelectorAll(".col").forEach((g) => g.addEventListener("click", () => { sel = +g.dataset.c; draw(); }));
      // the explanation panel
      const w = W[i], dl = DIMS.map((d) => d.slice(0, 4));
      let p = `<h4>Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}</h4>`;
      if (step === 0) p += `<p>Four words enter. A transformer works on vectors, so each word must first become a list of numbers. Click any word to follow it; “${w}” is selected.</p>`;
      if (step === 1) p += `<p>Each word looks up its row in an <b>embedding table</b>. Real models learn vectors of 768 to 12,288 numbers; here 6, and we chose what each number means so you can read them:</p><p class="muted">${DIMS.join(" · ")}</p>${vtab(R.emb[i], `“${w}”`)}<p>“bank” is deliberately half aviation, half money: from its embedding alone, the model cannot tell which bank is meant. Every “bank” in every sentence gets this same vector.</p>`;
      if (step === 2) p += `<p>A small <b>position vector</b> is added, so that the model can tell the first word from the last (the Positional Encodings section explains them). The sum x is the block's input.</p>${vtab(R.emb[i], "embedding")}${vtab(R.P[i], "+ position")}${vtab(R.X[i], "= x")}`;
      if (step === 3) p += `<p>Every token multiplies its x by three learned matrices to get a <b>query</b> (what it is looking for), a <b>key</b> (what it offers) and a <b>value</b> (what it passes on): q = xW<sub>Q</sub>, k = xW<sub>K</sub>, v = xW<sub>V</sub>. We set the matrices by hand (dots are zeros):</p><div class="pms"><div><h5>W<sub>Q</sub></h5>${mtab(WQ, dl, dl)}</div><div><h5>W<sub>K</sub></h5>${mtab(WK, dl, dl)}</div><div><h5>W<sub>V</sub></h5>${mtab(WV, dl, dl)}</div></div><p>W<sub>Q</sub>: content words ask “which domain?”; W<sub>K</sub>: each word answers with its domain; W<sub>V</sub>: only domain information is passed on. For “${w}”:</p>${vtab(R.Q[i], "query q")}${vtab(R.K[i], "key k")}${vtab(R.V[i], "value v")}`;
      if (step === 4) p += `<p>“${w}” compares its query with every token's key (dot product), divides by √6, and a softmax turns the scores into weights that sum to 1:</p><table class="pt"><tr><th>token</th><th>q · k</th><th>÷ √6</th><th>weight</th></tr>${W.map((x, j) => `<tr><td>${x}</td><td>${f2(R.S[i][j] * Math.sqrt(D))}</td><td>${f2(R.S[i][j])}</td><td><b>${R.A[i][j].toFixed(2)}</b></td></tr>`).join("")}</table><p>The arcs in the diagram have these thicknesses. Function words (“the”, “at”) offer no domain, so they get little weight.</p>`;
      if (step === 5) p += `<p>The output z for “${w}” is the weighted sum of all the value vectors:</p>${W.map((x, j) => vtab(R.V[j].map((e) => e * R.A[i][j]), `${R.A[i][j].toFixed(2)} × v(${x})`)).join("")}${vtab(R.Z[i], "= z")}<p>Every token gets its own z at the same time (the row above the attention box): this is where information moves <i>between</i> tokens.</p>`;
      if (step === 6) p += `<p>The attention output is <b>added</b> to the input (the dashed residual path), then <b>layer normalization</b> rescales the 6 numbers to mean 0 and variance 1:</p>${vtab(R.X[i], "x")}${vtab(R.Z[i], "+ z")}${vtab(R.R1[i], "= x + z")}${vtab(R.H[i], "layer norm")}`;
      if (step === 7) p += `<p>Each token now goes, <i>on its own</i>, through the same small neural network: 6 → 12 numbers, ReLU, 12 → 6 (random small weights here). Attention moved information between tokens; this step processes what each token has gathered.</p>${vtab(R.H[i], "input h")}${vtab(R.F[i], "FFN(h)")}`;
      if (step === 8) p += `<p>Another residual and layer norm give the block's output: one vector per token, the same size as the input, so blocks can be stacked.</p>${vtab(R.H[i], "h")}${vtab(R.F[i], "+ FFN(h)")}${vtab(R.O[i], "output")}`;
      if (step === 9) p += `<p>Both sentences contain “bank”, and both times it entered with the same embedding (the two gray points differ only through their small position vectors). Here are its aviation and money numbers at the block's input and after attention and the residual (x + z), in each sentence:</p><div id="fScatter" class="fsc"></div><p>After one block, the “bank” in “pilots bank the plane” has moved toward aviation and the one in “cash at the bank” toward money. This is the whole point of attention: the output vector of a word depends on the words around it.</p>`;
      $("fPanel").innerHTML = p;
      if (step === 9) {
        const pts = ["A", "B"].map((k) => { const Rk = RUNS[k], b = Rk.words.indexOf("bank"); return { k, inp: Rk.X[b], out: Rk.R1[b] }; });
        Plotly.react("fScatter", [
          { x: pts.map((pt) => pt.inp[0]), y: pts.map((pt) => pt.inp[1]), mode: "markers+text", text: ["bank in, A", "bank in, B"], textposition: "bottom center", marker: { size: 12, color: "#94a3b8" }, name: "input" },
          { x: [pts[0].out[0]], y: [pts[0].out[1]], mode: "markers+text", text: ["pilots bank the plane"], textposition: "top left", marker: { size: 13, color: "#38bdf8" }, name: "A" },
          { x: [pts[1].out[0]], y: [pts[1].out[1]], mode: "markers+text", text: ["cash at the bank"], textposition: "top center", marker: { size: 13, color: "#f59e0b" }, name: "B" },
          ...pts.map((pt) => ({ x: [pt.inp[0], pt.out[0]], y: [pt.inp[1], pt.out[1]], mode: "lines", line: { color: "#94a3b8", dash: "dot" }, hoverinfo: "skip" })),
        ], lay(t, { showlegend: false, margin: { l: 56, r: 14, t: 14, b: 46 }, xaxis: { title: "aviation number", range: [0.2, 1.5], gridcolor: t.grid }, yaxis: { title: "money number", range: [0.2, 1.5], gridcolor: t.grid, scaleanchor: "x" } }), cfg);
      }
      $("fPrev").disabled = $("fPrev2").disabled = step === 0; $("fNext").disabled = $("fNext2").disabled = step === STEPS.length - 1;
      $("fSteps").innerHTML = STEPS.map((n, k) => `<button class="ps${k === step ? " on" : k < step ? " done" : ""}" data-fs="${k}">${k + 1}. ${n}</button>`).join("");
      $("fSteps").querySelectorAll("[data-fs]").forEach((b) => b.addEventListener("click", () => { step = +b.dataset.fs; draw(); }));
    }
    for (const id of ["fPrev", "fPrev2"]) $(id).addEventListener("click", () => { if (step > 0) { step--; draw(); } });
    for (const id of ["fNext", "fNext2"]) $(id).addEventListener("click", () => { if (step < STEPS.length - 1) { step++; draw(); } });
    pillGroup("fsent", (v) => { sent = v; sel = RUNS[v].words.indexOf("bank"); draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     8. GENERATION: A DECODER WRITES ONE TOKEN AT A TIME
  ========================================================= */
  (function () {
    if (!$("gSvg")) return;
    const TOK = ["pilots", "bank", "the", "plane", "toward", "the", "runway", "."], PROMPT = 2;
    let n = PROMPT, timer = null;
    function draw() {
      const t = PT(), X = (i) => 60 + i * 86;
      let s = `<defs><marker id="gar" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#94a3b8"/></marker></defs><g font-family="Inter, sans-serif">`;
      s += `<rect x="25" y="120" width="${X(n - 1) + 70}" height="70" rx="12" fill="#f59e0b" fill-opacity="0.15" stroke="#f59e0b"/><text x="40" y="160" font-size="15" fill="currentColor">decoder stack (masked self-attention + feed-forward, × N)</text>`;
      for (let i = 0; i < n; i++) s += `<rect x="${X(i) - 38}" y="232" width="76" height="32" rx="7" fill="${i < PROMPT ? "rgba(56, 189, 248, 0.2)" : "rgba(74, 222, 128, 0.22)"}" stroke="${i < PROMPT ? "#38bdf8" : "#4ade80"}"/><text x="${X(i)}" y="253" text-anchor="middle" font-size="14" fill="currentColor">${TOK[i]}</text><line x1="${X(i)}" y1="230" x2="${X(i)}" y2="194" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#gar)"/>`;
      if (n < TOK.length) s += `<line x1="${X(n - 1)}" y1="118" x2="${X(n - 1)}" y2="70" stroke="#f59e0b" stroke-width="2" marker-end="url(#gar)"/><rect x="${X(n - 1) - 42}" y="30" width="84" height="32" rx="7" fill="rgba(245, 158, 11, 0.3)" stroke="#f59e0b" stroke-dasharray="4 3"/><text x="${X(n - 1)}" y="51" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">${TOK[n]}</text><path d="M${X(n - 1) + 44},46 C${X(n) + 20},46 ${X(n) + 20},248 ${X(n) + 40},248" fill="none" stroke="#4ade80" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#gar)"/><text x="${X(n - 1) + 52}" y="30" font-size="11.5" fill="#4ade80">append and run again</text>`;
      // the causal mask for the tokens so far
      const gx = 740, cs = Math.min(22, 180 / n);
      s += `<text x="${gx}" y="30" font-size="12.5" fill="currentColor">who may attend to whom</text>`;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) s += `<rect x="${gx + b * cs}" y="${40 + a * cs}" width="${cs - 2}" height="${cs - 2}" rx="2" fill="${b <= a ? "rgba(245, 158, 11, 0.7)" : "rgba(148, 163, 184, 0.15)"}"/>`;
      $("gSvg").innerHTML = s + "</g>";
      $("gOut").textContent = n >= TOK.length ? `Done: “${TOK.join(" ")}”. Each pass ran the whole stack on the text so far and kept only the prediction at the last position.` : `Pass ${n - PROMPT + 1}: the decoder reads the ${n} tokens so far, and the vector at the last position is turned into probabilities for the next token (here “${TOK[n]}”). The causal mask lets each position see only itself and earlier positions, so training can predict every next token of a sentence at once without cheating.`;
    }
    function stop() { if (timer) clearInterval(timer); timer = null; $("gPlay").textContent = "▶ Generate"; }
    $("gPlay").addEventListener("click", () => { if (timer) return stop(); if (n >= TOK.length) n = PROMPT; draw(); $("gPlay").textContent = "❚❚ Pause"; timer = setInterval(() => { if (n >= TOK.length) return stop(); n++; draw(); }, 1400); });
    $("gReset").addEventListener("click", () => { stop(); n = PROMPT; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();
})();
