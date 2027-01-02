/* =========================================================
   WORD EMBEDDINGS: the worked-by-hand figures
   Needs Plotly, js/theme.js (PT), js/article.js (onRetheme),
   and word-embeddings.js (window.WE, the generated corpus)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 56, r: 16, t: 36, b: 46 } }, extra);
  const NS = "http://www.w3.org/2000/svg";
  const f2 = (x) => (Math.abs(x) < 5e-4 ? "0.000" : x.toFixed(3));
  const sig = (x) => 1 / (1 + Math.exp(-x));
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const norm = (a) => Math.sqrt(dot(a, a));
  const fmt = (x) => x.toLocaleString("en-US");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const C = { yel: "#facc15", grn: "#4ade80", pink: "#f472b6", blue: "#38bdf8", vio: "#a78bfa", amber: "#f59e0b" };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  // tiny SVG builder: el(svg, "line", {x1:..}) returns the element
  function el(parent, tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e); return e;
  }
  function defsArrow(svg, id, color) {
    let d = svg.querySelector("defs"); if (!d) d = el(svg, "defs", {});
    const m = el(d, "marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    el(m, "path", { d: "M0,0 L10,5 L0,10 z", fill: color });
  }
  function arrow(svg, x1, y1, x2, y2, color, width, id, dash) {
    return el(svg, "line", { x1, y1, x2, y2, stroke: color, "stroke-width": width || 2.5, "marker-end": `url(#${id})`, "stroke-dasharray": dash || "" });
  }
  const deg = (r) => (r * 180) / Math.PI;

  /* =========================================================
     1. ONE-HOT VS DENSE
  ========================================================= */
  (function () {
    if (!$("ohA")) return;
    const names = ["car", "automobile", "banana"], cols = [C.blue, C.grn, C.pink];
    const dense = [[0.92, 0.3], [0.84, 0.46], [-0.48, 0.86]];
    let pair = [0, 1];
    function draw() {
      const t = PT();
      // --- one-hot: three perpendicular axes in a simple oblique projection
      const A = $("ohA"); A.innerHTML = ""; names.forEach((n, i) => defsArrow(A, "ohA" + i, cols[i])); defsArrow(A, "ohAg", t.zero);
      const O = [200, 205], ends = [[82, 282], [352, 205], [200, 45]];
      ends.forEach((e, i) => {
        const on = pair.includes(i);
        el(A, "line", { x1: O[0], y1: O[1], x2: O[0] + (e[0] - O[0]) * 1.15, y2: O[1] + (e[1] - O[1]) * 1.15, stroke: t.grid, "stroke-width": 1.2 });
        arrow(A, O[0], O[1], e[0], e[1], on ? cols[i] : t.zero, on ? 3.5 : 2, on ? "ohA" + i : "ohAg");
        el(A, "text", { x: e[0] + (i === 0 ? -8 : i === 1 ? 14 : 10), y: e[1] + (i === 0 ? 24 : i === 1 ? 30 : 2), fill: on ? cols[i] : t.fg, "font-size": 15, "font-weight": on ? 700 : 400, "text-anchor": i === 0 ? "middle" : i === 1 ? "end" : "start" }, `${names[i]} = (${[0, 1, 2].map((j) => (j === i ? 1 : 0)).join(", ")})`);
      });
      // right-angle mark between the selected pair
      const u = (i) => { const e = ends[i], L = Math.hypot(e[0] - O[0], e[1] - O[1]); return [(e[0] - O[0]) / L, (e[1] - O[1]) / L]; };
      const [p, q] = pair, a = u(p), b = u(q), s = 22;
      el(A, "path", { d: `M${O[0] + a[0] * s},${O[1] + a[1] * s} L${O[0] + (a[0] + b[0]) * s},${O[1] + (a[1] + b[1]) * s} L${O[0] + b[0] * s},${O[1] + b[1] * s}`, fill: "none", stroke: C.amber, "stroke-width": 2 });
      el(A, "text", { x: 20, y: 28, fill: C.amber, "font-size": 15, "font-weight": 700 }, "90° apart: cosine 0");
      // --- dense 2-D
      const B = $("ohB"); B.innerHTML = ""; names.forEach((n, i) => defsArrow(B, "ohB" + i, cols[i])); defsArrow(B, "ohBg", t.zero);
      const P = [200, 270], k = 160;
      el(B, "line", { x1: 20, y1: P[1], x2: 385, y2: P[1], stroke: t.grid }); el(B, "line", { x1: P[0], y1: 300, x2: P[0], y2: 40, stroke: t.grid });
      el(B, "text", { x: 24, y: P[1] - 6, fill: t.zero, "font-size": 12 }, "dimension 1");
      el(B, "text", { x: P[0] + 6, y: 48, fill: t.zero, "font-size": 12 }, "dimension 2");
      dense.forEach((v, i) => {
        const on = pair.includes(i), x = P[0] + v[0] * k, y = P[1] - v[1] * k;
        arrow(B, P[0], P[1], x, y, on ? cols[i] : t.zero, on ? 3.5 : 2, on ? "ohB" + i : "ohBg");
        el(B, "text", { x: i === 2 ? x : i === 0 ? 392 : x - 4, y: i === 0 ? P[1] + 22 : y - 12, fill: on ? cols[i] : t.fg, "font-size": 14, "font-weight": on ? 700 : 400, "text-anchor": i === 2 ? "middle" : "end" }, `${names[i]} (${v.join(", ")})`);
      });
      const a1 = Math.atan2(dense[p][1], dense[p][0]), a2 = Math.atan2(dense[q][1], dense[q][0]), r = 58, lo = Math.min(a1, a2), hi = Math.max(a1, a2);
      el(B, "path", { d: `M${P[0] + r * Math.cos(lo)},${P[1] - r * Math.sin(lo)} A${r},${r} 0 0 0 ${P[0] + r * Math.cos(hi)},${P[1] - r * Math.sin(hi)}`, fill: "none", stroke: C.amber, "stroke-width": 2.5 });
      const cs = dot(dense[p], dense[q]) / norm(dense[p]) / norm(dense[q]);
      el(B, "text", { x: 20, y: 28, fill: C.amber, "font-size": 15, "font-weight": 700 }, `${deg(hi - lo).toFixed(0)}° apart: cosine ${cs.toFixed(2)}`);
      $("ohOut").textContent = `${names[p]} · ${names[q]}: one-hot dot product = 0, always. With the 2-D vectors: ${dense[p][0]}×${dense[q][0]} + ${dense[p][1]}×${dense[q][1]} = ${dot(dense[p], dense[q]).toFixed(3)}, lengths ${norm(dense[p]).toFixed(3)} and ${norm(dense[q]).toFixed(3)}, cosine ${cs.toFixed(3)}. ` +
        (cs > 0.9 ? "Near-synonyms point almost the same way." : "Unrelated words point in different directions; dense entries can be negative, so the cosine can be too.");
    }
    pillGroup("oh", (v) => { pair = v.split(",").map(Number); draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     2. ONGCHOI: GUESS FROM THE COMPANY
  ========================================================= */
  (function () {
    if (!$("ocA")) return;
    const A = ["ongchoi is delicious sauteed with garlic", "ongchoi is superb over rice", "... ongchoi leaves with salty sauces ..."];
    const B = [["spinach", "spinach sauteed with garlic over rice"], ["chard", "chard stems and leaves are delicious"], ["collard greens", "collard greens and other salty leafy greens"]];
    const SH = ["sauteed", "garlic", "rice", "leaves", "delicious", "salty"];
    let shown = false;
    const mark = (s, tgt) => s.split(" ").map((w) => (w === tgt ? `<span class="tok tgt">${esc(w)}</span>` : shown && SH.includes(w) ? `<span class="tok hit">${esc(w)}</span>` : `<span class="tok">${esc(w)}</span>`)).join(" ");
    function draw() {
      $("ocA").innerHTML = A.map((s) => `<div>${mark(s, "ongchoi")}</div>`).join("");
      if (!shown) { $("ocTab").innerHTML = ""; $("ocOut").textContent = "What kind of thing do you think ongchoi is?"; return; }
      $("ocB").style.display = ""; $("ocB").innerHTML = B.map(([w, s]) => `<div>${mark(s, w.split(" ")[0]).replace('<span class="tok">greens</span>', w === "collard greens" ? '<span class="tok tgt">greens</span>' : '<span class="tok">greens</span>')}</div>`).join("");
      const rows = [["ongchoi", A.join(" ")], ...B];
      const cnt = (txt, c) => txt.split(" ").filter((w) => w === c).length;
      $("ocTab").innerHTML = `<table class="ct"><tr><th></th>${SH.map((c) => `<th>${c}</th>`).join("")}</tr>` +
        rows.map(([w, txt]) => `<tr><th class="rowh">${w}</th>${SH.map((c) => `<td style="${cnt(txt, c) ? "background:rgba(74,222,128,0.35)" : ""}">${cnt(txt, c)}</td>`).join("")}</tr>`).join("") + "</table>";
      $("ocOut").textContent = "Every context word that ongchoi shares with the three leafy greens is about cooking and eating greens. The table is the start of a co-occurrence matrix: rows are words, columns are context words.";
    }
    $("ocBtn").addEventListener("click", () => { shown = !shown; $("ocBtn").textContent = shown ? "Hide them again" : "Show sentences about other words"; if (!shown) $("ocB").style.display = "none"; draw(); });
    draw();
  })();

  /* =========================================================
     3. COUNTING CO-OCCURRENCES: WINDOW ANIMATION
  ========================================================= */
  (function () {
    if (!$("cnSents")) return;
    const S = ["is traditionally followed by cherry pie a traditional dessert", "often mixed such as strawberry rhubarb pie apple pie", "computer peripherals and personal digital assistants these devices usually", "a computer this includes information available on the internet"].map((s) => s.split(" "));
    const TG = 4, L = 4, ROWS = ["cherry", "strawberry", "digital", "information"], COLS = ["a", "computer", "pie"];
    const steps = []; S.forEach((s, si) => { for (let o = -L; o <= L; o++) if (o && TG + o >= 0 && TG + o < s.length) steps.push([si, TG + o]); });
    let k = 0, timer = null;
    function counts(upto) { const M = ROWS.map(() => [0, 0, 0]); for (let i = 0; i < upto; i++) { const [si, j] = steps[i], c = COLS.indexOf(S[si][j]); if (c >= 0) M[si][c]++; } return M; }
    function draw() {
      const cur = k > 0 ? steps[k - 1] : null;
      $("cnSents").innerHTML = S.map((s, si) => `<div>${s.map((w, j) => {
        let cl = "tok"; if (j === TG) cl += " tgt";
        const active = cur && cur[0] === si;
        if (active && j !== TG && Math.abs(j - TG) <= L) cl += " win";
        if (cur && cur[0] === si && cur[1] === j) cl += COLS.includes(w) ? " hit" : " cur";
        return `<span class="${cl}">${esc(w)}</span>`;
      }).join(" ")}</div>`).join("");
      const M = counts(k), hitCell = cur && COLS.includes(S[cur[0]][cur[1]]) ? [cur[0], COLS.indexOf(S[cur[0]][cur[1]])] : null;
      $("cnTab").innerHTML = `<table class="ct"><tr><th></th>${COLS.map((c) => `<th>${c}</th>`).join("")}</tr>` + ROWS.map((r, i) => `<tr><th class="rowh">${r}</th>${M[i].map((v, j) => `<td class="${hitCell && hitCell[0] === i && hitCell[1] === j ? "flash" : ""}">${v}</td>`).join("")}</tr>`).join("") + "</table>";
      if (!cur) $("cnOut").textContent = `Window ±${L} around each target word; ${steps.length} window words to visit. Press Play or step through.`;
      else if (k === steps.length) $("cnOut").textContent = `Done. cherry = (${M[0]}), strawberry = (${M[1]}), digital = (${M[2]}), information = (${M[3]}). Each row is that word's count vector.`;
      else { const w = S[cur[0]][cur[1]], off = cur[1] - TG; $("cnOut").textContent = `Target “${ROWS[cur[0]]}”, offset ${off > 0 ? "+" : ""}${off}: “${w}” ` + (COLS.includes(w) ? `is a context column, so #(${ROWS[cur[0]]}, ${w}) goes up by 1.` : "is not one of the three columns we kept, so nothing is counted."); }
    }
    const stop = () => { clearInterval(timer); timer = null; $("cnPlay").textContent = "▶ Play"; };
    $("cnStep").addEventListener("click", () => { stop(); if (k < steps.length) k++; draw(); });
    $("cnReset").addEventListener("click", () => { stop(); k = 0; draw(); });
    $("cnPlay").addEventListener("click", () => {
      if (timer) { stop(); return; }
      if (k >= steps.length) k = 0;
      $("cnPlay").textContent = "❚❚ Pause";
      timer = setInterval(() => { k++; draw(); if (k >= steps.length) stop(); }, 520);
    });
    draw();
  })();

  /* =========================================================
     4. COSINE: VECTORS ON TWO DIMENSIONS
  ========================================================= */
  (function () {
    if (!$("cosSvg")) return;
    // full vectors over (pie, data, computer); the picture uses (computer, pie)
    const V = { cherry: [442, 8, 2], digital: [5, 1683, 1670], information: [5, 3982, 3325] };
    const col = { cherry: C.pink, digital: C.blue, information: C.grn };
    function draw() {
      const t = PT(), sc = +$("cosS").value, svg = $("cosSvg"); svg.innerHTML = "";
      $("cosSv").textContent = sc.toFixed(1);
      Object.keys(col).forEach((n) => defsArrow(svg, "cs" + n, col[n]));
      const O = [60, 300], k = 0.15, vv = { cherry: V.cherry, digital: V.digital.map((x) => x * sc), information: V.information };
      el(svg, "line", { x1: O[0], y1: O[1], x2: 630, y2: O[1], stroke: t.zero }); el(svg, "line", { x1: O[0], y1: O[1], x2: O[0], y2: 20, stroke: t.zero });
      for (let g = 1000; g <= 3500; g += 1000) { const x = O[0] + g * k; el(svg, "line", { x1: x, y1: O[1], x2: x, y2: O[1] + 5, stroke: t.zero }); el(svg, "text", { x, y: O[1] + 20, fill: t.zero, "font-size": 12, "text-anchor": "middle" }, fmt(g)); }
      for (let g = 500; g <= 1500; g += 500) { const y = O[1] - g * k; el(svg, "line", { x1: O[0] - 5, y1: y, x2: O[0], y2: y, stroke: t.zero }); el(svg, "text", { x: O[0] - 8, y: y + 4, fill: t.zero, "font-size": 12, "text-anchor": "end" }, fmt(g)); }
      el(svg, "text", { x: 630, y: O[1] + 36, fill: t.fg, "font-size": 13, "text-anchor": "end" }, "count of “computer” nearby →");
      el(svg, "text", { x: O[0] + 8, y: 26, fill: t.fg, "font-size": 13 }, "↑ count of “pie” nearby");
      const tip = (v) => [O[0] + v[2] * k, O[1] - v[0] * k];
      for (const n of ["cherry", "information", "digital"]) {
        const [x, y] = tip(vv[n]); arrow(svg, O[0], O[1], x, y, col[n], 3, "cs" + n);
        el(svg, "text", { x: n === "cherry" ? x + 8 : x - 6, y: n === "cherry" ? y + 4 : y - (n === "digital" ? 30 : 12), fill: col[n], "font-size": 14, "font-weight": 700, "text-anchor": n === "cherry" ? "start" : "end" }, n);
      }
      const ang = (v) => Math.atan2(v[0], v[2]);
      const arc = (r, a1, a2, c, lbl, ly) => {
        el(svg, "path", { d: `M${O[0] + r * Math.cos(a1)},${O[1] - r * Math.sin(a1)} A${r},${r} 0 0 0 ${O[0] + r * Math.cos(a2)},${O[1] - r * Math.sin(a2)}`, fill: "none", stroke: c, "stroke-width": 2 });
        el(svg, "text", { x: 330, y: ly, fill: c, "font-size": 15, "font-weight": 600 }, lbl);
      };
      arc(110, ang(vv.information), ang(vv.cherry), C.pink, `cherry–information: ${deg(ang(vv.cherry) - ang(vv.information)).toFixed(1)}° in this picture`, O[1] - 170);
      arc(200, ang(vv.information), ang(vv.digital), C.blue, `digital–information: ${deg(Math.abs(ang(vv.digital) - ang(vv.information))).toFixed(1)}°`, O[1] - 145);
      const d3 = vv.digital, dp = dot(d3, V.information), cs = dp / norm(d3) / norm(V.information);
      $("cosOut").textContent = `With digital scaled by ${sc.toFixed(1)} (all three dimensions): dot product with information = ${fmt(Math.round(dp))}, cosine = ${cs.toFixed(3)}. ` +
        (sc === 1 ? "Move the slider: the dot product changes in proportion, the cosine does not." : "The dot product moved; the cosine did not, because scaling a vector does not change its direction.");
    }
    $("cosS").addEventListener("input", draw);
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     5. PMI AND PPMI, STAGE BY STAGE
  ========================================================= */
  const TOY = { rows: ["cherry", "strawberry", "digital", "information"], cols: ["the", "pie", "sugar", "computer", "data"],
    X: [[30, 12, 6, 0, 1], [28, 8, 9, 1, 0], [35, 0, 1, 14, 9], [40, 1, 0, 10, 15]] };
  TOY.N = TOY.X.flat().reduce((a, b) => a + b, 0);
  TOY.rs = TOY.X.map((r) => r.reduce((a, b) => a + b, 0));
  TOY.cs = TOY.cols.map((_, j) => TOY.X.reduce((s, r) => s + r[j], 0));
  TOY.pmi = TOY.X.map((r, i) => r.map((x, j) => (x ? Math.log2(x / TOY.N / ((TOY.rs[i] / TOY.N) * (TOY.cs[j] / TOY.N))) : -Infinity)));
  TOY.pp = TOY.pmi.map((r) => r.map((x) => Math.max(0, x)));
  (function () {
    if (!$("ppTab")) return;
    const { rows, cols, X, N, rs, cs, pmi, pp } = TOY;
    let stage = "count", sel = [0, 1];
    const val = (i, j) => {
      const pw = rs[i] / N, pc = cs[j] / N, pj = X[i][j] / N;
      return { count: X[i][j], joint: pj, indep: pw * pc, ratio: pj / (pw * pc), pmi: pmi[i][j], ppmi: pp[i][j] }[stage];
    };
    const show = (v) => (stage === "count" ? String(v) : v === -Infinity ? "−∞" : stage === "joint" || stage === "indep" ? v.toFixed(4) : v.toFixed(2));
    function table() {
      const heat = (i, j) => {
        if (stage !== "pmi" && stage !== "ppmi") return "";
        const v = val(i, j); if (v === -Infinity) return "background:rgba(244,114,182,0.35)";
        return v > 0 ? `background:rgba(74,222,128,${Math.min(0.7, 0.12 + v / 2.2)})` : v < 0 ? `background:rgba(244,114,182,${Math.min(0.5, 0.1 - v / 6)})` : "";
      };
      const margins = stage === "count" || stage === "indep";
      let h = `<table class="ct"><tr><th></th>${cols.map((c) => `<th>${c}</th>`).join("")}${margins ? `<th>${stage === "count" ? "row sum" : "P(w)"}</th>` : ""}</tr>`;
      rows.forEach((r, i) => {
        h += `<tr><th class="rowh">${r}</th>${cols.map((_, j) => `<td class="click ${sel[0] === i && sel[1] === j ? "sel" : ""}" data-i="${i}" data-j="${j}" style="${heat(i, j)}">${show(val(i, j))}</td>`).join("")}`;
        if (margins) h += `<td>${stage === "count" ? rs[i] : (rs[i] / N).toFixed(3)}</td>`;
        h += "</tr>";
      });
      if (margins) h += `<tr><th class="rowh">${stage === "count" ? "column sum" : "P(c)"}</th>${cs.map((c) => `<td>${stage === "count" ? c : (c / N).toFixed(3)}</td>`).join("")}<td>${stage === "count" ? "N = " + N : "1"}</td></tr>`;
      $("ppTab").innerHTML = h + "</table>";
      $("ppTab").querySelectorAll("td.click").forEach((td) => td.addEventListener("click", () => { sel = [+td.dataset.i, +td.dataset.j]; table(); cell(); }));
    }
    function cell() {
      const [i, j] = sel, w = rows[i], c = cols[j], x = X[i][j], pj = x / N, pw = rs[i] / N, pc = cs[j] / N, r = pj / (pw * pc);
      $("ppCell").innerHTML = `<h4>The cell (${w}, ${c}), start to finish</h4><div class="mono">` +
        `count #(${w}, ${c}) = ${x}; total of all counts N = ${N}<br>` +
        `P(${w}, ${c}) = ${x} / ${N} = ${pj.toFixed(4)}<br>` +
        `P(${w}) = row sum / N = ${rs[i]} / ${N} = ${pw.toFixed(4)};  P(${c}) = column sum / N = ${cs[j]} / ${N} = ${pc.toFixed(4)}<br>` +
        `if independent: P(${w}) × P(${c}) = ${pw.toFixed(4)} × ${pc.toFixed(4)} = ${(pw * pc).toFixed(4)}<br>` +
        `ratio = ${pj.toFixed(4)} / ${(pw * pc).toFixed(4)} = ${x ? r.toFixed(3) : "0"}<br>` +
        `PMI = log₂ ${x ? r.toFixed(3) : "0"} = ${x ? pmi[i][j].toFixed(3) : "−∞ (never seen together)"};  PPMI = max(0, PMI) = ${pp[i][j].toFixed(3)}</div>` +
        `<div style="margin-top:6px">${!x ? "A zero count gives log 0 = −∞: one reason negative PMI is clipped." : r > 1.5 ? `They meet ${r.toFixed(1)} times as often as chance: a real association.` : r < 0.67 ? "They meet less often than chance; PPMI sets this to 0." : `Close to what chance predicts, so PMI ≈ 0: “${c}” tells us nothing special about “${w}”.`}</div>`;
    }
    const cosM = (M) => M.map((a) => M.map((b) => dot(a, b) / norm(a) / norm(b)));
    function heat() {
      const t = PT();
      [["ppCosRaw", X, "cosine from raw counts"], ["ppCosPP", pp, "cosine from PPMI rows"]].forEach(([id, M, ttl]) => {
        const z = cosM(M);
        Plotly.react(id, [{ type: "heatmap", z, x: rows, y: rows, zmin: 0, zmax: 1, colorscale: [[0, t.bg], [1, "#38bdf8"]], showscale: false, text: z.map((r) => r.map((v) => v.toFixed(2))), texttemplate: "%{text}", textfont: { color: t.fg, size: 13 }, hovertemplate: "%{y} · %{x}: %{z:.3f}<extra></extra>" }],
          lay(t, { title: { text: ttl, font: { size: 14 } }, margin: { l: 92, r: 10, t: 40, b: 80 }, yaxis: { autorange: "reversed" }, xaxis: { tickangle: -30 } }), cfg);
      });
      const cr = cosM(X)[0][2], cp = cosM(pp)[0][2];
      $("ppOut").textContent = `cherry vs digital: raw-count cosine ${cr.toFixed(2)}, PPMI cosine ${cp.toFixed(2)}. Raw counts are dominated by the shared “the” column; PPMI removes it.`;
    }
    pillGroup("pp", (v) => { stage = v; table(); });
    window.onRetheme.push(heat);
    table(); cell(); heat();
  })();

  /* =========================================================
     6. SVD OF THE TOY PPMI MATRIX
  ========================================================= */
  (function () {
    if (!$("svdMap")) return;
    const M = TOY.pp, n = M.length;
    // eigen-decomposition of M M^T (4×4) by Jacobi rotations: M M^T = U Σ² U^T
    const A = M.map((a) => M.map((b) => dot(a, b))), Q = A.map((_, i) => A.map((_, j) => (i === j ? 1 : 0)));
    for (let sw = 0; sw < 50; sw++) for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-13) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), tt = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(tt * tt + 1), s = tt * c;
      for (let r = 0; r < n; r++) { const a1 = A[r][p], a2 = A[r][q]; A[r][p] = c * a1 - s * a2; A[r][q] = s * a1 + c * a2; }
      for (let r = 0; r < n; r++) { const a1 = A[p][r], a2 = A[q][r]; A[p][r] = c * a1 - s * a2; A[q][r] = s * a1 + c * a2; }
      for (let r = 0; r < n; r++) { const a1 = Q[r][p], a2 = Q[r][q]; Q[r][p] = c * a1 - s * a2; Q[r][q] = s * a1 + c * a2; }
    }
    const order = [0, 1, 2, 3].sort((a, b) => A[b][b] - A[a][a]), S = order.map((k) => Math.sqrt(Math.max(0, A[k][k])));
    const E = TOY.rows.map((_, i) => [0, 1].map((d) => Q[i][order[d]] * S[d]));
    [0, 1].forEach((d) => { const s = E.reduce((a, r) => a + r[d], 0); if (s < 0) E.forEach((r) => (r[d] = -r[d])); });
    const share = (S[0] ** 2 + S[1] ** 2) / S.reduce((a, x) => a + x * x, 0);
    function draw() {
      const t = PT(), cols = [C.pink, "#fb7185", C.blue, C.grn];
      Plotly.react("svdS", [{ type: "bar", x: ["σ₁", "σ₂", "σ₃", "σ₄"], y: S, marker: { color: S.map((_, i) => (i < 2 ? C.amber : t.zero)) }, text: S.map((x) => x.toFixed(2)), textposition: "outside", hovertemplate: "%{x} = %{y:.3f}<extra></extra>" }],
        lay(t, { title: { text: "singular values (kept ones in amber)", font: { size: 14 } }, yaxis: { gridcolor: t.grid, range: [0, S[0] * 1.2] } }), cfg);
      const m = Math.max(...E.flat()) * 1.35;
      Plotly.react("svdMap", [{ x: E.map((r) => r[0]), y: E.map((r) => r[1]), mode: "markers+text", text: TOY.rows, textposition: ["top center", "bottom center", "top right", "bottom right"], marker: { size: 12, color: cols }, textfont: { color: t.fg, size: 13 }, hovertemplate: "%{text}: (%{x:.2f}, %{y:.2f})<extra></extra>" }],
        lay(t, { title: { text: "each word as 2 numbers: its row of U₂Σ₂", font: { size: 14 } }, xaxis: { title: "dimension 1", range: [-0.3, m], gridcolor: t.grid, zerolinecolor: t.zero }, yaxis: { title: "dimension 2", range: [-0.3, m], gridcolor: t.grid, zerolinecolor: t.zero, scaleanchor: "x" } }), cfg);
      $("svdOut").textContent = `Singular values ${S.map((x) => x.toFixed(2)).join(", ")}. Keeping two carries ${(100 * share).toFixed(0)}% of the matrix (measured by the sum of squared singular values). ` +
        `2-D vectors: ${TOY.rows.map((w, i) => `${w} (${E[i].map((x) => x.toFixed(2)).join(", ")})`).join("; ")}. Five numbers per word became two.`;
    }
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     7. WHERE SKIP-GRAM'S TRAINING PAIRS COME FROM
  ========================================================= */
  (function () {
    if (!$("pgSent")) return;
    const S = "lemon a tablespoon of apricot jam a pinch".split(" "), L = 2, AP = 4;
    const NOISE = ["aardvark", "my", "where", "coaxial", "seven", "forever", "dear", "if"];
    let k = -1, timer = null;
    function draw() {
      $("pgSent").innerHTML = "<div>" + S.map((w, j) => `<span class="tok ${j === k ? "tgt" : k >= 0 && Math.abs(j - k) <= L ? "win" : ""}">${esc(w)}</span>`).join(" ") + "</div>";
      let h = "", np = 0, nn = 0;
      for (let p = 0; p <= k; p++) for (let j = Math.max(0, p - L); j <= Math.min(S.length - 1, p + L); j++) {
        if (j === p) continue; np++;
        h += `<span class="${p === k ? "new" : ""}" style="${p === k ? "" : "opacity:0.55"}">(${S[p]}, ${S[j]}) +</span>`;
        if (p === AP) { for (let q = 0; q < 2; q++) { h += `<span class="n ${p === k ? "new" : ""}" style="${p === k ? "" : "opacity:0.55"}">(${S[p]}, ${NOISE[nn]}) −</span>`; nn++; } }
      }
      $("pgPairs").innerHTML = h;
      if (k < 0) $("pgOut").textContent = "No pairs yet. Each position of the window is one target word.";
      else $("pgOut").textContent = `Target “${S[k]}” (position ${k + 1} of ${S.length}): ${Math.min(S.length - 1, k + L) - Math.max(0, k - L)} positive pairs. Running total: ${np} positive` + (nn ? `, ${nn} negative (k = 2 per positive pair, shown for apricot only).` : ".") +
        (k === AP ? " The negatives are random vocabulary words, drawn with the 0.75-smoothed frequencies; most have nothing to do with apricots, which is exactly the point." : "");
    }
    const stop = () => { clearInterval(timer); timer = null; $("pgPlay").textContent = "▶ Play"; };
    $("pgStep").addEventListener("click", () => { stop(); if (k < S.length - 1) k++; draw(); });
    $("pgReset").addEventListener("click", () => { stop(); k = -1; draw(); });
    $("pgPlay").addEventListener("click", () => {
      if (timer) { stop(); return; }
      if (k >= S.length - 1) k = -1;
      $("pgPlay").textContent = "❚❚ Pause";
      timer = setInterval(() => { k++; draw(); if (k >= S.length - 1) stop(); }, 1100);
    });
    draw();
  })();


  /* =========================================================
     7b. CBOW / SKIP-GRAM AS A TINY NETWORK, AND HIERARCHICAL SOFTMAX
  ========================================================= */
  const NNV = ["he", "sat", "on", "a", "chair"];
  const WC = { he: [1, 0, 2], sat: [0, 1, 1], on: [2, 1, 0], a: [1, 1, 1], chair: [0, 2, 1] };
  const WW = { he: [0.2, 0.1, 0.3], sat: [0.5, 0.2, 0.4], on: [0.6, 0.3, -0.1], a: [0.1, 0.4, 0.2], chair: [-0.2, 0.3, 0.1] };
  const H_CBOW = [0, 1, 2].map((d) => (WC.he[d] + WC.on[d]) / 2);
  (function () {
    if (!$("nnSvg")) return;
    let mode = "cbow", st = 0;
    const cfgM = () => (mode === "cbow" ? { ins: ["he", "on"], tgt: "sat" } : { ins: ["sat"], tgt: "on" });
    function calc() {
      const { ins, tgt } = cfgM(), h = [0, 1, 2].map((d) => ins.reduce((s, w) => s + WC[w][d], 0) / ins.length);
      const sc = NNV.map((w) => dot(WW[w], h)), ex = sc.map(Math.exp), Z = ex.reduce((a, b) => a + b, 0), p = ex.map((e) => e / Z);
      return { ins, tgt, h, sc, ex, Z, p };
    }
    function draw() {
      const t = PT(), svg = $("nnSvg"), c = calc(); svg.innerHTML = ""; defsArrow(svg, "nnA", t.zero);
      const rowY = (i) => 70 + i * 52, fmt1 = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(2));
      el(svg, "text", { x: 70, y: 30, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, "input x (one-hot)");
      NNV.forEach((w, i) => {
        const on = c.ins.includes(w);
        el(svg, "text", { x: 52, y: rowY(i) + 5, fill: on ? C.yel : t.fg, "font-size": 14, "font-weight": on ? 700 : 400, "text-anchor": "end" }, w);
        el(svg, "rect", { x: 62, y: rowY(i) - 14, width: 34, height: 28, rx: 5, fill: on ? "rgba(250,204,21,0.4)" : "rgba(148,163,184,0.16)" });
        el(svg, "text", { x: 79, y: rowY(i) + 5, fill: t.fg, "font-size": 14, "text-anchor": "middle" }, on ? "1" : "0");
      });
      // W_context: 3 rows × 5 columns
      const mx = 150, cw = 44;
      el(svg, "text", { x: mx + 2.5 * cw, y: 30, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, "W_context (one column per word)");
      NNV.forEach((w, j) => {
        const on = st >= 1 && c.ins.includes(w);
        el(svg, "text", { x: mx + j * cw + cw / 2, y: 52, fill: on ? C.yel : t.zero, "font-size": 11, "text-anchor": "middle" }, w);
        WC[w].forEach((v, d) => {
          el(svg, "rect", { x: mx + j * cw + 2, y: 60 + d * 34, width: cw - 4, height: 30, rx: 4, fill: on ? "rgba(250,204,21,0.4)" : "rgba(148,163,184,0.16)", stroke: on ? C.yel : "none" });
          el(svg, "text", { x: mx + j * cw + cw / 2, y: 80 + d * 34, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, v);
        });
      });
      // h
      const hx = 420;
      el(svg, "text", { x: hx + 30, y: 30, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, "h");
      if (st >= 2) {
        arrow(svg, mx + 5 * cw + 6, 110, hx - 6, 110, t.zero, 2, "nnA");
        c.h.forEach((v, d) => { el(svg, "rect", { x: hx, y: 60 + d * 34, width: 60, height: 30, rx: 4, fill: "rgba(56,189,248,0.3)", stroke: C.blue }); el(svg, "text", { x: hx + 30, y: 80 + d * 34, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, fmt1(v)); });
      }
      // scores and probabilities
      const sx = 540, px = 620;
      el(svg, "text", { x: sx + 20, y: 30, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, "score uᵢ·h");
      el(svg, "text", { x: px + 60, y: 30, fill: t.fg, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, "softmax P");
      if (st >= 3) {
        arrow(svg, hx + 64, 110, sx - 18, 110, t.zero, 2, "nnA");
        NNV.forEach((w, i) => {
          const tg = w === c.tgt;
          el(svg, "text", { x: sx - 8, y: rowY(i) + 5, fill: tg ? C.grn : t.fg, "font-size": 13, "font-weight": tg ? 700 : 400, "text-anchor": "end" }, w);
          el(svg, "text", { x: sx + 20, y: rowY(i) + 5, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, c.sc[i].toFixed(2));
          if (st >= 4) {
            el(svg, "rect", { x: px, y: rowY(i) - 11, width: Math.max(1, c.p[i] * 260), height: 22, rx: 4, fill: tg ? C.grn : C.blue, "fill-opacity": tg ? 0.85 : 0.45 });
            el(svg, "text", { x: px + c.p[i] * 260 + 6, y: rowY(i) + 5, fill: t.fg, "font-size": 12 }, c.p[i].toFixed(3));
          }
        });
      }
      const it = NNV.indexOf(c.tgt), v3 = (a) => `(${a.map(fmt1).join(", ")})`;
      const S = [
        ["Input", `${mode === "cbow" ? "CBOW: the two context words he and on arrive as one-hot vectors." : "Skip-gram: the center word sat arrives as a one-hot vector."} The correct output is “${c.tgt}”.`],
        ["1. One-hot × W_context picks columns", c.ins.map((w) => `W_context × onehot(${w}) = column ${NNV.indexOf(w) + 1} = ${v3(WC[w])}`).join("<br>")],
        ["2. The hidden vector h", mode === "cbow" ? `h = average of the context columns = (${v3(WC.he)} + ${v3(WC.on)}) / 2 = ${v3(c.h)}` : `h = the column of sat = ${v3(c.h)}. No averaging: one input word.`],
        ["3. Scores: one dot product per vocabulary word", NNV.map((w, i) => `u_${w}·h = ${WW[w].map((u, d) => `${u}×${fmt1(c.h[d])}`).join(" + ")} = ${c.sc[i].toFixed(2)}`).join("<br>")],
        ["4. Softmax", `exponentiate each score and divide by the sum: Σ exp = ${c.ex.map((e) => e.toFixed(3)).join(" + ")} = ${c.Z.toFixed(3)}<br>P(${c.tgt}) = exp(${c.sc[it].toFixed(2)}) / ${c.Z.toFixed(3)} = ${c.ex[it].toFixed(3)} / ${c.Z.toFixed(3)} = <b>${c.p[it].toFixed(3)}</b>`],
        ["5. Loss, and the cost", `loss = −log ${c.p[it].toFixed(3)} = <b>${(-Math.log(c.p[it])).toFixed(3)}</b>. ` + (c.p[it] === Math.max(...c.p) ? `${c.tgt} already gets the highest probability, but far from 1: training will push it up.` : `${c.tgt} is not yet the favorite: training will fix that.`) + `<br>Step 3 needed ${NNV.length} dot products and step 4 a sum over all ${NNV.length} words. With a real vocabulary of 100,000 words, that is 100,000 of each, for every training pair.`],
      ];
      $("nnPanel").innerHTML = `<h4>${S[st][0]}</h4><div class="mono">${S[st][1]}</div>`;
      $("nnPrev").disabled = st === 0; $("nnNext").disabled = st === S.length - 1;
    }
    $("nnNext").addEventListener("click", () => { st = Math.min(5, st + 1); draw(); });
    $("nnPrev").addEventListener("click", () => { st = Math.max(0, st - 1); draw(); });
    pillGroup("nnm", (v) => { mode = v; draw(); });
    window.onRetheme.push(draw); draw();
  })();
  (function () {
    if (!$("hsSvg")) return;
    // tree: n1 -> (n2, n3); n2 -> (he, sat); n3 -> (on, n4); n4 -> (a, chair)
    const U = { n1: [0.3, -0.2, 0.1], n2: [0.2, 0.1, -0.3], n3: [-0.1, 0.4, 0.2], n4: [0.1, -0.3, 0.2] };
    const POS = { n1: [350, 40], n2: [180, 130], n3: [520, 130], n4: [600, 200], he: [110, 210], sat: [250, 210], on: [430, 210], a: [530, 280], chair: [650, 280] };
    const KIDS = { n1: ["n2", "n3"], n2: ["he", "sat"], n3: ["on", "n4"], n4: ["a", "chair"] };
    const h = H_CBOW, pl = (n) => sig(dot(U[n], h));
    function path(w) { const out = []; let n = "n1"; while (KIDS[n]) { const [L, R] = KIDS[n], sub = (x) => x === w || (KIDS[x] && (KIDS[x].includes(w) || KIDS[x].some((y) => KIDS[y] && KIDS[y].includes(w)))); const left = sub(L); out.push([n, left]); n = left ? L : R; } return out; }
    const prob = (w) => path(w).reduce((p, [n, left]) => p * (left ? pl(n) : 1 - pl(n)), 1);
    let word = "sat";
    function draw() {
      const t = PT(), svg = $("hsSvg"); svg.innerHTML = "";
      const P = path(word), onPath = new Set(P.map(([n]) => n)); onPath.add(word);
      for (const n in KIDS) KIDS[n].forEach((k, i) => {
        const hot = onPath.has(n) && onPath.has(k), [x1, y1] = POS[n], [x2, y2] = POS[k], pr = i === 0 ? pl(n) : 1 - pl(n);
        el(svg, "line", { x1, y1, x2, y2, stroke: hot ? C.amber : t.zero, "stroke-width": hot ? 4 : 1.5 });
        el(svg, "text", { x: (x1 + x2) / 2 + (i === 0 ? -34 : 8), y: (y1 + y2) / 2, fill: hot ? C.amber : t.zero, "font-size": 13, "font-weight": hot ? 700 : 400 }, `${i === 0 ? "L" : "R"} ${pr.toFixed(3)}`);
      });
      for (const n in POS) {
        const [x, y] = POS[n], inner = !!KIDS[n], hot = onPath.has(n);
        if (inner) { el(svg, "circle", { cx: x, cy: y, r: 20, fill: hot ? "rgba(245,158,11,0.3)" : "rgba(148,163,184,0.18)", stroke: hot ? C.amber : t.zero }); el(svg, "text", { x, y: y + 5, fill: t.fg, "font-size": 13, "text-anchor": "middle" }, n); }
        else { el(svg, "rect", { x: x - 34, y: y - 15, width: 68, height: 30, rx: 6, fill: n === word ? "rgba(74,222,128,0.45)" : "rgba(148,163,184,0.16)", stroke: n === word ? C.grn : "none" }); el(svg, "text", { x, y: y + 5, fill: t.fg, "font-size": 14, "font-weight": n === word ? 700 : 400, "text-anchor": "middle" }, n); el(svg, "text", { x, y: y + 32, fill: t.zero, "font-size": 11, "text-anchor": "middle" }, prob(n).toFixed(3)); }
      }
      const parts = P.map(([n, left]) => `${left ? "σ" : "[1 − σ"}(u_${n}·h)${left ? "" : "]"} = ${(left ? pl(n) : 1 - pl(n)).toFixed(3)}`);
      const total = NNV.reduce((s, w) => s + prob(w), 0);
      $("hsOut").textContent = `P(${word}) = ${parts.join(", times ")}, product ${prob(word).toFixed(3)}: ${P.length} sigmoids instead of a sum over all ${NNV.length} words. Leaf probabilities (under each word) add up to ${total.toFixed(3)}. Here h = (${h.join(", ")}) and each inner node has its own vector, e.g. u_n1 = (${U.n1.join(", ")}).`;
    }
    pillGroup("hsw", (v) => { word = v; draw(); });
    window.onRetheme.push(draw); draw();
  })();
  /* =========================================================
     8. THE TWO EMBEDDING MATRICES W AND C
  ========================================================= */
  (function () {
    if (!$("wcSvg")) return;
    const WORDS = ["aardvark", "apricot", "jam", "tablespoon", "zebra"];
    const W = { aardvark: [0.2, 0.7, -0.4, 0.5], apricot: [0.9, -0.3, 0.6, 0.2], jam: [0.8, -0.1, 0.5, 0.3], tablespoon: [0.3, 0.2, 0.4, -0.1], zebra: [-0.1, 0.8, -0.5, 0.6] };
    const Cm = { aardvark: [-0.5, 0.8, -0.3, 0.4], apricot: [0.7, -0.2, 0.4, 0.1], jam: [1.0, -0.2, 0.7, 0.1], tablespoon: [0.6, 0.1, 0.3, -0.2], zebra: [-0.2, 0.9, -0.6, 0.5] };
    let ctx = "jam";
    function draw() {
      const t = PT(), svg = $("wcSvg"); svg.innerHTML = ""; defsArrow(svg, "wcA", t.zero);
      const cw = 44, ch = 34, y0 = 70;
      const block = (x0, M, title, hiRow, hiCol) => {
        el(svg, "text", { x: x0 + 90 + 2 * cw, y: 26, fill: t.fg, "font-size": 15, "font-weight": 700, "text-anchor": "middle" }, title);
        el(svg, "text", { x: x0 + 90 + 2 * cw, y: 46, fill: t.zero, "font-size": 12, "text-anchor": "middle" }, "one row per word, d = 4 numbers");
        WORDS.forEach((w, r) => {
          const y = y0 + r * (ch + 6), on = w === hiRow;
          el(svg, "text", { x: x0 + 84, y: y + ch / 2 + 5, fill: on ? hiCol : t.fg, "font-size": 13, "font-weight": on ? 700 : 400, "text-anchor": "end" }, w);
          M[w].forEach((v, d) => {
            el(svg, "rect", { x: x0 + 90 + d * cw, y, width: cw - 3, height: ch, rx: 5, fill: on ? hiCol : "rgba(148,163,184,0.16)", "fill-opacity": on ? 0.35 : 1, stroke: on ? hiCol : "none" });
            el(svg, "text", { x: x0 + 90 + d * cw + (cw - 3) / 2, y: y + ch / 2 + 5, fill: t.fg, "font-size": 12, "text-anchor": "middle" }, v.toFixed(1));
          });
        });
        return [x0 + 90 + 4 * cw, y0 + WORDS.indexOf(hiRow) * (ch + 6) + ch / 2];
      };
      const pW = block(0, W, "W: target embeddings", "apricot", C.yel), pC = block(300, Cm, "C: context embeddings", ctx, C.grn);
      const d = dot(W.apricot, Cm[ctx]), p = sig(d), nx = 660, ny = 160;
      el(svg, "path", { d: `M${pW[0]},${pW[1]} C${pW[0] + 40},${pW[1]} ${pW[0] + 10},312 ${pW[0] + 60},312 L${nx - 80},312 C${nx - 30},312 ${nx - 40},${ny + 40} ${nx - 18},${ny + 18}`, fill: "none", stroke: C.yel, "stroke-width": 2, "marker-end": "url(#wcA)" });
      el(svg, "path", { d: `M${pC[0]},${pC[1]} C${pC[0] + 20},${pC[1]} ${nx - 60},${ny - 30} ${nx - 26},${ny - 6}`, fill: "none", stroke: C.grn, "stroke-width": 2, "marker-end": "url(#wcA)" });
      el(svg, "circle", { cx: nx, cy: ny, r: 24, fill: "none", stroke: t.fg, "stroke-width": 2 });
      el(svg, "text", { x: nx, y: ny + 7, fill: t.fg, "font-size": 22, "text-anchor": "middle" }, "·");
      el(svg, "text", { x: nx, y: ny - 34, fill: t.fg, "font-size": 14, "font-weight": 600, "text-anchor": "middle" }, `c · w = ${d.toFixed(2)}`);
      arrow(svg, nx, ny + 30, nx, ny + 86, t.zero, 2, "wcA");
      el(svg, "text", { x: nx, y: ny + 106, fill: t.fg, "font-size": 14, "text-anchor": "middle" }, `σ(${d.toFixed(2)})`);
      el(svg, "text", { x: nx, y: ny + 130, fill: p > 0.5 ? C.grn : C.pink, "font-size": 16, "font-weight": 700, "text-anchor": "middle" }, `P(+) = ${p.toFixed(2)}`);
      $("wcOut").textContent = `apricot · ${ctx} = ${W.apricot.map((a, i) => `${a}×${Cm[ctx][i]}`).join(" + ")} = ${d.toFixed(2)}; σ(${d.toFixed(2)}) = ${p.toFixed(2)}. ` +
        (p > 0.6 ? `The classifier says ${ctx} is likely a real neighbor of apricot.` : p < 0.4 ? `The classifier says ${ctx} is probably a random word.` : "The classifier is unsure.") +
        " All 2|V|·d numbers are the parameters; these values are made up for the picture. Training sets them.";
    }
    pillGroup("wc", (v) => { ctx = v; draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     9. ONE SGD STEP BY HAND
  ========================================================= */
  (function () {
    if (!$("sgSvg")) return;
    const eta = 1;
    const V0 = { w: [0.5, 0.3], cp: [-0.2, 0.8], c1: [0.8, 0.1], c2: [0.5, 0.6] };
    const NM = { w: "apricot (w)", cp: "jam (c₊)", c1: "matrix (c₁)", c2: "Tolstoy (c₂)" }, COL = { w: C.yel, cp: C.grn, c1: C.pink, c2: "#fb7185" };
    const s0 = { p: dot(V0.cp, V0.w), n1: dot(V0.c1, V0.w), n2: dot(V0.c2, V0.w) };
    const e = { p: sig(s0.p) - 1, n1: sig(s0.n1), n2: sig(s0.n2) };
    const G = { cp: V0.w.map((x) => e.p * x), c1: V0.w.map((x) => e.n1 * x), c2: V0.w.map((x) => e.n2 * x), w: V0.w.map((_, j) => e.p * V0.cp[j] + e.n1 * V0.c1[j] + e.n2 * V0.c2[j]) };
    const V1 = {}; for (const k in V0) V1[k] = V0[k].map((x, j) => x - eta * G[k][j]);
    const s1 = { p: dot(V1.cp, V1.w), n1: dot(V1.c1, V1.w), n2: dot(V1.c2, V1.w) };
    const loss = (s) => -Math.log(sig(s.p)) - Math.log(sig(-s.n1)) - Math.log(sig(-s.n2));
    const L0 = loss(s0), L1 = loss(s1), v = (a) => `(${a.map(f2).join(", ")})`;
    const STAGES = [
      ["Start", `w = ${v(V0.w)}, c₊ = ${v(V0.cp)}, c₁ = ${v(V0.c1)}, c₂ = ${v(V0.c2)}, η = ${eta}.<br>Look at the picture: matrix and Tolstoy point closer to apricot than jam does. The model currently believes the wrong pairs.`],
      ["1. Dot products (scores)", `c₊·w = (−0.2)(0.5) + (0.8)(0.3) = −0.10 + 0.24 = <b>${f2(s0.p)}</b><br>c₁·w = (0.8)(0.5) + (0.1)(0.3) = 0.40 + 0.03 = <b>${f2(s0.n1)}</b><br>c₂·w = (0.5)(0.5) + (0.6)(0.3) = 0.25 + 0.18 = <b>${f2(s0.n2)}</b>`],
      ["2. Probabilities and loss", `σ(${f2(s0.p)}) = 1/(1 + e^−${f2(s0.p)}) = ${f2(sig(s0.p))}: P(jam is a real neighbor)<br>σ(${f2(s0.n1)}) = ${f2(sig(s0.n1))} and σ(${f2(s0.n2)}) = ${f2(sig(s0.n2))}: P(noise is real), so P(noise is noise) = ${f2(1 - sig(s0.n1))} each<br>L = −log ${f2(sig(s0.p))} − log ${f2(1 - sig(s0.n1))} − log ${f2(1 - sig(s0.n2))} = ${f2(-Math.log(sig(s0.p)))} + ${f2(-Math.log(sig(-s0.n1)))} + ${f2(-Math.log(sig(-s0.n2)))} = <b>${f2(L0)}</b>`],
      ["3. Errors (prediction − label)", `jam: σ(c₊·w) − 1 = ${f2(sig(s0.p))} − 1 = <b>${f2(e.p)}</b> (label 1)<br>matrix: σ(c₁·w) − 0 = <b>${f2(e.n1)}</b> (label 0)<br>Tolstoy: σ(c₂·w) − 0 = <b>${f2(e.n2)}</b> (label 0)`],
      ["4. Gradients (error × the other vector)", `∂L/∂c₊ = ${f2(e.p)} × ${v(V0.w)} = ${v(G.cp)}<br>∂L/∂c₁ = ${f2(e.n1)} × ${v(V0.w)} = ${v(G.c1)}<br>∂L/∂c₂ = ${f2(e.n2)} × ${v(V0.w)} = ${v(G.c2)}<br>∂L/∂w = ${f2(e.p)}·${v(V0.cp)} + ${f2(e.n1)}·${v(V0.c1)} + ${f2(e.n2)}·${v(V0.c2)} = ${v(G.w)}<br>The thin arrows in the picture show each move, −η × gradient.`],
      ["5. Update: subtract η × gradient", `w ← ${v(V0.w)} − ${v(G.w)} = <b>${v(V1.w)}</b><br>c₊ ← ${v(V0.cp)} − ${v(G.cp)} = <b>${v(V1.cp)}</b><br>c₁ ← ${v(V0.c1)} − ${v(G.c1)} = <b>${v(V1.c1)}</b><br>c₂ ← ${v(V0.c2)} − ${v(G.c2)} = <b>${v(V1.c2)}</b>`],
      ["6. Check: new scores and loss", `c₊·w: ${f2(s0.p)} → <b>${f2(s1.p)}</b> (up: jam is now more believed)<br>c₁·w: ${f2(s0.n1)} → <b>${f2(s1.n1)}</b>, c₂·w: ${f2(s0.n2)} → <b>${f2(s1.n2)}</b> (down)<br>L: ${f2(L0)} → <b>${f2(L1)}</b>`],
    ];
    let st = 0, anim = 1, raf = null;
    const O = [170, 300], k = 250, P = (a) => [O[0] + a[0] * k, O[1] - a[1] * k];
    function draw() {
      const t = PT(), svg = $("sgSvg"); svg.innerHTML = "";
      for (const n in COL) defsArrow(svg, "sg" + n, COL[n]);
      defsArrow(svg, "sgG", C.amber);
      for (let g = -0.5; g <= 1.001; g += 0.5) {
        const [x] = P([g, 0]), [, y] = P([0, g]);
        el(svg, "line", { x1: x, y1: 20, x2: x, y2: 350, stroke: t.grid }); if (g >= -0.3) el(svg, "line", { x1: -40, y1: y, x2: 430, y2: y, stroke: t.grid });
        el(svg, "text", { x: x + 3, y: O[1] + 16, fill: t.zero, "font-size": 14 }, g.toFixed(1)); if (g >= -0.3 && g) el(svg, "text", { x: O[0] + 4, y: y - 4, fill: t.zero, "font-size": 14 }, g.toFixed(1));
      }
      el(svg, "line", { x1: -40, y1: O[1], x2: 430, y2: O[1], stroke: t.zero }); el(svg, "line", { x1: O[0], y1: 20, x2: O[0], y2: 350, stroke: t.zero });
      const moved = st >= 5, a = st === 5 ? anim : moved ? 1 : 0;
      for (const n of ["c1", "c2", "cp", "w"]) {
        const cur = V0[n].map((x, j) => x + (V1[n][j] - x) * a);
        if (moved) { const [x0, y0] = P(V0[n]); el(svg, "line", { x1: O[0], y1: O[1], x2: x0, y2: y0, stroke: COL[n], "stroke-width": 1.5, "stroke-dasharray": "4 4", opacity: 0.6 }); }
        const [x, y] = P(cur); arrow(svg, O[0], O[1], x, y, COL[n], n === "w" ? 4 : 3, "sg" + n);
        el(svg, "text", { x: x + (cur[0] < 0 || x > 330 ? -6 : 6), y: y - 8, fill: COL[n], "font-size": 17, "font-weight": 700, "text-anchor": cur[0] < 0 || x > 330 ? "end" : "start" }, NM[n]);
        if (st === 4) { const [gx, gy] = P(V1[n]); arrow(svg, x, y, gx, gy, C.amber, 2, "sgG"); }
      }
      const [title, body] = STAGES[st];
      $("sgPanel").innerHTML = `<h4>${title}</h4><div class="mono">${body}</div>`;
      $("sgOut").textContent = `Stage ${st} of ${STAGES.length - 1}.` + (st === 6 ? " One step moved everything the right way." : "");
      $("sgPrev").disabled = st === 0; $("sgNext").disabled = st === STAGES.length - 1;
    }
    function go(n) {
      cancelAnimationFrame(raf); st = Math.max(0, Math.min(STAGES.length - 1, n));
      if (st === 5) { const t0 = performance.now(); const f = (now) => { anim = Math.min(1, (now - t0) / 1400); anim = anim * anim * (3 - 2 * anim); draw(); if (anim < 1) raf = requestAnimationFrame(f); }; anim = 0; raf = requestAnimationFrame(f); }
      else draw();
    }
    $("sgNext").addEventListener("click", () => go(st + 1));
    $("sgPrev").addEventListener("click", () => go(st - 1));
    $("sgReset").addEventListener("click", () => go(0));
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     10. THE PARALLELOGRAM
  ========================================================= */
  (function () {
    if (!$("plSvg")) return;
    const SETS = [
      { a: "man", b: "king", c: "woman", pts: { man: [1, 1], king: [1.4, 3], woman: [3.2, 1.3], queen: [3.5, 3.2], prince: [2.0, 3.7], girl: [2.7, 0.35], boy: [0.5, 0.3], palace: [2.5, 4.1] } },
      { a: "france", b: "paris", c: "italy", pts: { france: [1, 3.4], paris: [1.5, 1.4], italy: [3.5, 3.5], rome: [4.0, 1.6], spain: [2.3, 3.9], madrid: [2.8, 1.0], city: [2.6, 2.2], country: [2.3, 4.2] } },
    ];
    let si = 0, ph = 0, raf = null;
    const X = (x) => 40 + x * 100, Y = (y) => 310 - y * 64;
    function draw() {
      const t = PT(), svg = $("plSvg"), S = SETS[si], p = S.pts; svg.innerHTML = "";
      defsArrow(svg, "plA", C.amber); defsArrow(svg, "plB", C.vio);
      const tipv = [p[S.b][0] - p[S.a][0] + p[S.c][0], p[S.b][1] - p[S.a][1] + p[S.c][1]];
      const cand = Object.keys(p).filter((w) => ![S.a, S.b, S.c].includes(w)).map((w) => [w, Math.hypot(p[w][0] - tipv[0], p[w][1] - tipv[1])]).sort((u, v) => u[1] - v[1]);
      const ans = cand[0][0];
      for (const w in p) {
        const role = w === S.a || w === S.b || w === S.c, win = ph >= 3 && w === ans;
        el(svg, "circle", { cx: X(p[w][0]), cy: Y(p[w][1]), r: win ? 9 : 6, fill: win ? C.grn : role ? C.blue : t.zero });
        el(svg, "text", { x: X(p[w][0]) + 11, y: Y(p[w][1]) + 5, fill: win ? C.grn : t.fg, "font-size": 14, "font-weight": role || win ? 700 : 400 }, w);
      }
      const f = (u) => Math.max(0, Math.min(1, u));
      if (ph > 0) { const u = f(ph); arrow(svg, X(p[S.a][0]), Y(p[S.a][1]), X(p[S.a][0] + (p[S.b][0] - p[S.a][0]) * u), Y(p[S.a][1] + (p[S.b][1] - p[S.a][1]) * u), C.amber, 3, "plA"); }
      if (ph > 1) {
        const u = f(ph - 1), sx = p[S.a][0] + (p[S.c][0] - p[S.a][0]) * u, sy = p[S.a][1] + (p[S.c][1] - p[S.a][1]) * u;
        arrow(svg, X(sx), Y(sy), X(sx + p[S.b][0] - p[S.a][0]), Y(sy + p[S.b][1] - p[S.a][1]), C.vio, 3, "plB");
        if (u === 1) el(svg, "line", { x1: X(p[S.b][0]), y1: Y(p[S.b][1]), x2: X(tipv[0]), y2: Y(tipv[1]), stroke: t.zero, "stroke-dasharray": "5 5" });
      }
      if (ph >= 2) {
        el(svg, "text", { x: X(tipv[0]), y: Y(tipv[1]) + 7, fill: C.vio, "font-size": 20, "font-weight": 700, "text-anchor": "middle" }, "✕");
        el(svg, "text", { x: 540, y: 24, fill: C.vio, "font-size": 13, "text-anchor": "end" }, `${S.b} − ${S.a} + ${S.c} lands at ✕`);
      }
      if (ph >= 3) cand.slice(0, 3).forEach(([w]) => el(svg, "line", { x1: X(tipv[0]), y1: Y(tipv[1]), x2: X(p[w][0]), y2: Y(p[w][1]), stroke: w === ans ? C.grn : t.zero, "stroke-width": w === ans ? 2.5 : 1, "stroke-dasharray": w === ans ? "" : "3 4" }));
      $("plOut").textContent = ph < 1 ? `${S.a} : ${S.b} :: ${S.c} : ?  Press Play.` : ph < 2 ? `The arrow from ${S.a} to ${S.b} is the relation (${si ? "country → its capital" : "ordinary person → royal"}).` : ph < 3 ? `Copy the same arrow so it starts at ${S.c}. Its tip is the point ${S.b} − ${S.a} + ${S.c}.` :
        `Nearest word to the tip, skipping the three inputs: ${ans} (distance ${cand[0][1].toFixed(2)}; next ${cand[1][0]} at ${cand[1][1].toFixed(2)}). The four points form a parallelogram.`;
    }
    $("plPlay").addEventListener("click", () => {
      cancelAnimationFrame(raf); const t0 = performance.now();
      const f = (now) => { ph = Math.min(3, (now - t0) / 1100); draw(); if (ph < 3) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
    });
    pillGroup("pg", (v) => { cancelAnimationFrame(raf); si = +v; ph = 0; draw(); });
    window.onRetheme.push(draw); draw();
  })();

  /* =========================================================
     11. GLOVE: RATIOS OF CO-OCCURRENCE PROBABILITIES
  ========================================================= */
  (function () {
    if (!$("glTab") || !window.WE) return;
    // counts with a wide window (±6), so that "throne" in "the king sits on the throne" is inside it
    const { TOK } = window.WE, A = "king", B = "boy", PROBES = ["throne", "crown", "school", "toys", "his", "the"], WIN = 6;
    const cnt = { [A]: new Map(), [B]: new Map() }, tot = { [A]: 0, [B]: 0 };
    TOK.forEach((s) => s.forEach((w, i) => {
      if (!cnt[w]) return;
      for (let j = Math.max(0, i - WIN); j <= Math.min(s.length - 1, i + WIN); j++) if (j !== i) { cnt[w].set(s[j], (cnt[w].get(s[j]) || 0) + 1); tot[w]++; }
    }));
    const p = (w, k) => (cnt[w].get(k) || 0) / tot[w];
    let h = `<table class="data-table"><thead><tr><th>probe word k</th><th>P(k | ${A})</th><th>P(k | ${B})</th><th>ratio P(k | ${A}) / P(k | ${B})</th><th>reading</th></tr></thead><tbody>`;
    PROBES.forEach((k) => {
      const a = p(A, k), b = p(B, k), r = b ? a / b : Infinity;
      const read = r > 4 ? `related to ${A}, not ${B}` : r < 0.25 ? `related to ${B}, not ${A}` : "related to both (or neither)";
      h += `<tr><td><b>${k}</b></td><td class="mono">${a.toFixed(4)}</td><td class="mono">${b.toFixed(4)}</td><td class="mono">${r === Infinity ? "∞ (never near boy)" : a === 0 ? "0 (never near king)" : r.toFixed(2)}</td><td>${read}</td></tr>`;
    });
    $("glTab").innerHTML = h + "</tbody></table>";
  })();

  /* =========================================================
     12. FASTTEXT: CHARACTER N-GRAMS
  ========================================================= */
  (function () {
    if (!$("ftChars")) return;
    let n = 3, pos = -1, raf = null;
    const grams = (w, n) => { const s = "<" + w + ">", g = []; for (let i = 0; i + n <= s.length; i++) g.push(s.slice(i, i + n)); return g; };
    const clean = (id) => $(id).value.trim().toLowerCase().replace(/[^a-z\u00c0-\u024f]/g, "").slice(0, 16) || "where";
    function draw() {
      const a = clean("ftA"), b = clean("ftB"), ga = grams(a, n), gb = grams(b, n), sb = new Set(gb), sa = new Set(ga);
      const s = ("<" + a + ">").split(""), shownA = pos < 0 ? ga.length : pos + 1;
      $("ftChars").innerHTML = s.map((ch, i) => `<span class="${pos >= 0 && i >= pos && i < pos + n ? "on" : ""} ${i === 0 || i === s.length - 1 ? "bd" : ""}">${esc(ch)}</span>`).join("");
      const list = (g, other, upto, word) => g.slice(0, upto).map((x) => `<span class="${other.has(x) ? "shared" : ""}">${esc(x)}</span>`).join("") + (upto >= g.length ? `<span class="${word === "a" ? (a === b ? "shared" : "") : a === b ? "shared" : ""}">&lt;${esc(word === "a" ? a : b)}&gt;</span>` : "");
      $("ftA_n").innerHTML = `<b style="align-self:center">${esc(a)}:</b>` + list(ga, sb, shownA, "a");
      $("ftB_n").innerHTML = `<b style="align-self:center">${esc(b)}:</b>` + list(gb, sa, gb.length, "b");
      const shared = [...sa].filter((x) => sb.has(x));
      $("ftOut").textContent = `“${a}” has ${ga.length} ${n}-grams plus the whole word; “${b}” has ${gb.length} plus the whole word. Shared: ${shared.length ? shared.join(", ") : "none"}. ` +
        `If fastText had never seen “${b}”, its vector would still be the sum of ${gb.length} n-gram vectors, ${shared.length} of which it shares with “${a}”.`;
    }
    $("ftPlay").addEventListener("click", () => {
      cancelAnimationFrame(raf); const L = grams(clean("ftA"), n).length, t0 = performance.now();
      const f = (now) => { pos = Math.floor((now - t0) / 650); if (pos >= L) { pos = -1; draw(); return; } draw(); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
    });
    ["ftA", "ftB"].forEach((id) => $(id).addEventListener("input", () => { cancelAnimationFrame(raf); pos = -1; draw(); }));
    pillGroup("fn", (v) => { cancelAnimationFrame(raf); n = +v; pos = -1; draw(); });
    draw();
  })();
})();
