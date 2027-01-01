/* =========================================================
   EDIT DISTANCE & SPELLING CORRECTION: interactive figures
   Needs js/theme.js and js/article.js
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const clearPills = (attr) => document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.remove("active"));
  function player(btn, ms, tick, onStart) {
    if (!btn) return { stop() {}, start() {} };
    const label = btn.textContent;
    let id = null, fresh = true;
    const halt = () => { if (id) clearTimeout(id); id = null; btn.textContent = label; btn.classList.remove("active"); };
    const stop = () => { halt(); fresh = true; };
    btn.addEventListener("click", () => {
      if (id) return halt();
      if (fresh && onStart) onStart();
      fresh = false;
      btn.textContent = "❚❚ Pause"; btn.classList.add("active");
      const loop = () => { id = setTimeout(() => { if (!id) return; if (tick() === false) return stop(); requestAnimationFrame(() => { if (id) loop(); }); }, ms); };
      id = -1; loop();
    });
    const box = btn.closest(".viz-box");
    if (box) {
      const interrupt = (e) => { if (!id || btn.contains(e.target)) return; if (e.target.closest && e.target.closest("input, select, button")) stop(); };
      box.addEventListener("pointerdown", interrupt, true);
      box.addEventListener("input", interrupt, true);
    }
    return { stop, start() { if (!id) btn.click(); } };
  }

  /* ---------- edit distance with back-pointers ----------
     op codes: "D" delete x_i (from above), "I" insert y_j (from the left),
     "M" match / "S" substitute (diagonal), "T" transpose (two back diagonally) */
  function editTable(x, y, subCost, transpose, costs) {
    const n = x.length, m = y.length;
    const c = costs || { del: () => 1, ins: () => 1, sub: () => subCost, tr: () => 1 };
    const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    const B = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
    const why = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(null));
    for (let i = 1; i <= n; i++) { D[i][0] = D[i - 1][0] + c.del(x[i - 1]); B[i][0] = "D"; }
    for (let j = 1; j <= m; j++) { D[0][j] = D[0][j - 1] + c.ins(y[j - 1], y[j - 2]); B[0][j] = "I"; }
    for (let i = 1; i <= n; i++)
      for (let j = 1; j <= m; j++) {
        const same = x[i - 1] === y[j - 1];
        const opts = [
          ["M", D[i - 1][j - 1] + (same ? 0 : c.sub(x[i - 1], y[j - 1]))],
          ["D", D[i - 1][j] + c.del(x[i - 1], x[i - 2])],
          ["I", D[i][j - 1] + c.ins(y[j - 1], y[j - 2])],
        ];
        if (transpose && i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1] && !same) opts.push(["T", D[i - 2][j - 2] + c.tr()]);
        let best = opts[0];
        for (const o of opts) if (o[1] < best[1] - 1e-12) best = o;
        D[i][j] = best[1];
        B[i][j] = best[0] === "M" && !same ? "S" : best[0];
        why[i][j] = opts;
      }
    return { D, B, why, n, m };
  }
  // follow the back-pointers from the corner; returns the path and the alignment columns
  function backtrace(T, x, y) {
    let i = T.n, j = T.m;
    const path = [[i, j]], cols = [];
    while (i > 0 || j > 0) {
      const b = T.B[i][j];
      if (b === "M" || b === "S") { cols.push([x[i - 1], y[j - 1], b === "M" ? " " : "s"]); i--; j--; }
      else if (b === "D") { cols.push([x[i - 1], "*", "d"]); i--; }
      else if (b === "I") { cols.push(["*", y[j - 1], "i"]); j--; }
      else if (b === "T") { cols.push([x[i - 2] + x[i - 1], y[j - 2] + y[j - 1], "t"]); i -= 2; j -= 2; }
      path.push([i, j]);
    }
    return { path, cols: cols.reverse() };
  }

  /* =========================================================
     1. THE DP TABLE, CELL BY CELL
  ========================================================= */
  (function () {
    if (!$("dpTable")) return;
    let sub = 1, tr = false, k = 0, T = null, X = "", Y = "", BT = null;
    const total = () => (T.n + 1) * (T.m + 1);
    function rebuild() {
      X = $("dpA").value.toLowerCase().replace(/[^a-z]/g, "");
      Y = $("dpB").value.toLowerCase().replace(/[^a-z]/g, "");
      T = editTable(X, Y, sub, tr);
      BT = backtrace(T, X, Y);
      k = Math.min(k, total());
      draw();
    }
    function draw() {
      const n = T.n, m = T.m, done = k >= total();
      const ci = k > 0 && !done ? Math.floor((k - 1) / (m + 1)) : -1, cj = k > 0 && !done ? (k - 1) % (m + 1) : -1;
      const nb = new Set(), onPath = new Set(done ? BT.path.map(([i, j]) => `${i},${j}`) : []);
      let winKey = null;
      if (ci > 0 && cj > 0) {
        nb.add(`${ci - 1},${cj - 1}`); nb.add(`${ci - 1},${cj}`); nb.add(`${ci},${cj - 1}`);
        if (tr && T.why[ci][cj].some((o) => o[0] === "T")) nb.add(`${ci - 2},${cj - 2}`);
        const b = T.B[ci][cj];
        winKey = b === "D" ? `${ci - 1},${cj}` : b === "I" ? `${ci},${cj - 1}` : b === "T" ? `${ci - 2},${cj - 2}` : `${ci - 1},${cj - 1}`;
      } else if (ci === 0 && cj > 0) { nb.add(`0,${cj - 1}`); winKey = `0,${cj - 1}`; }
      else if (ci > 0 && cj === 0) { nb.add(`${ci - 1},0`); winKey = `${ci - 1},0`; }
      let html = `<tr><th></th><th>#</th>${[...Y].map((ch) => `<th>${esc(ch)}</th>`).join("")}</tr>`;
      for (let i = 0; i <= n; i++) {
        html += `<tr><th>${i === 0 ? "#" : esc(X[i - 1])}</th>`;
        for (let j = 0; j <= m; j++) {
          const idx = i * (m + 1) + j, key = `${i},${j}`, filled = idx < k;
          const cls = [filled ? "" : "empty", i === ci && j === cj ? "cur" : "", nb.has(key) ? "nb" : "", key === winKey ? "win" : "", onPath.has(key) ? "path" : ""].filter(Boolean).join(" ");
          html += `<td class="${cls}">${filled ? +T.D[i][j].toFixed(2) : "·"}</td>`;
        }
        html += "</tr>";
      }
      $("dpTable").innerHTML = html;
      // explain the current step
      let s = "";
      if (k === 0) s = "Press Step or Play. First row and column: the cost of building a prefix from nothing (insertions) or erasing it (deletions).";
      else if (done) s = `Done. D(${n}, ${m}) = ${+T.D[n][m].toFixed(2)}. The green path is the backtrace from the corner.`;
      else if (ci === 0 || cj === 0) s = `D(${ci}, ${cj}) = ${T.D[ci][cj]}: ${ci === 0 ? `insert all ${cj} letters of “${Y.slice(0, cj)}”` : `delete all ${ci} letters of “${X.slice(0, ci)}”`}`;
      else {
        const o = Object.fromEntries(T.why[ci][cj]), same = X[ci - 1] === Y[cj - 1];
        s = `D(${ci}, ${cj}), “${X[ci - 1]}” vs “${Y[cj - 1]}”: min( diagonal ${T.D[ci - 1][cj - 1]} + ${same ? "0 (match)" : sub + " (substitute)"} = ${o.M}, up ${T.D[ci - 1][cj]} + 1 (delete) = ${o.D}, left ${T.D[ci][cj - 1]} + 1 (insert) = ${o.I}${o.T !== undefined ? `, two back ${T.D[ci - 2][cj - 2]} + 1 (transpose) = ${o.T}` : ""} ) = ${T.D[ci][cj]}`;
      }
      $("dpStep").textContent = s;
      if (done && (n || m)) {
        const w = BT.cols.map((c) => Math.max(c[0].length, c[1].length));
        const pad = (t, L) => t.padEnd(L, " ");
        const top = BT.cols.map((c, q) => pad(c[0].toUpperCase(), w[q])).join(" ");
        const bar = BT.cols.map((c, q) => pad("|", w[q])).join(" ");
        const bot = BT.cols.map((c, q) => pad(c[1].toUpperCase(), w[q])).join(" ");
        const ops = BT.cols.map((c, q) => pad(c[2], w[q])).join(" ");
        $("dpAlign").textContent = `${top}\n${bar}\n${bot}\n${ops}`;
        const cnt = (t) => BT.cols.filter((c) => c[2] === t).length;
        $("dpOut").textContent = `Distance ${+T.D[n][m].toFixed(2)}: ${cnt("s")} substitution${cnt("s") === 1 ? "" : "s"}, ${cnt("d")} deletion${cnt("d") === 1 ? "" : "s"}, ${cnt("i")} insertion${cnt("i") === 1 ? "" : "s"}${tr ? `, ${cnt("t")} transposition${cnt("t") === 1 ? "" : "s"}` : ""}. (d = delete, i = insert, s = substitute${tr ? ", t = transpose" : ""}, * = gap.) ${(n + 1) * (m + 1)} cells filled.`;
      } else { $("dpAlign").textContent = ""; $("dpOut").textContent = `${k} of ${total()} cells filled.`; }
    }
    const go = (d) => { k = Math.max(0, Math.min(total(), k + d)); draw(); };
    const pl = player($("dpPlay"), 260, () => { if (k >= total()) return false; go(1); if (k >= total()) return false; }, () => { if (k >= total()) { k = 0; draw(); } });
    $("dpNext").addEventListener("click", () => go(1));
    $("dpBack").addEventListener("click", () => go(-1));
    $("dpAll").addEventListener("click", () => { pl.stop(); k = total(); draw(); });
    $("dpReset").addEventListener("click", () => { pl.stop(); k = 0; draw(); });
    ["dpA", "dpB"].forEach((id) => $(id).addEventListener("input", () => { pl.stop(); k = 0; rebuild(); }));
    pillGroup("sc", (v) => { sub = +v; rebuild(); });
    pillGroup("tr", (v) => { tr = v === "1"; rebuild(); });
    rebuild();
  })();

  /* =========================================================
     2. A NOISY-CHANNEL SPELLING CORRECTOR
  ========================================================= */
  // a small word list in rough order of frequency; the prior is assigned by Zipf's law, P(rank r) ∝ 1/r
  const WORDS = ("the of and to a in is it you that he was for on are with as his they be at one have this from or had by not word but what some we can out other were all there when up use your how said an each she which do their time if will way about many then them write would like so these her long make thing see him two has look more day could go come did number sound no most people my over know water than call first who may down side been now find any new work part take get place made live where after back little only round man year came show every good me give our under name very through just form sentence great think say help low line differ turn cause much mean before move right boy old too same tell does set three want air well also play small end put home read hand port large spell add even land here must big high such follow act why ask men change went light kind off need house picture try us again animal point mother world near build self earth father head stand own page should country found answer school grow study still learn plant cover food sun four between state keep eye never last let thought city tree cross farm hard start might story saw far sea draw left late run while press close night real life few north open seem together next white children begin got walk example ease paper group always music those both mark often letter until mile river car feet care second book carry took science eat room friend began idea fish mountain stop once base hear horse cut sure watch color face wood main enough plain girl usual young ready above ever red list though feel talk bird soon body dog family direct pose leave song measure door product black short numeral class wind question happen complete ship area half rock order fire south problem piece told knew pass since top whole king space heard best hour better true during hundred five remember step early hold west ground interest reach fast verb sing listen six table travel less morning ten simple several vowel toward war lay against pattern slow center love person money serve appear road map rain rule govern pull cold notice voice unit power town fine certain fly fall lead cry dark machine note wait plan figure star box noun field rest correct able pound done beauty drive stood contain front teach week final gave green oh quick develop ocean warm free minute strong special mind behind clear tail produce fact street inch multiply nothing course stay wheel full force blue object decide surface deep moon island foot system busy test record boat common gold possible plane stead dry wonder laugh thousand ago ran check game shape equate hot miss brought heat snow tire bring yes distant fill east paint language among because across receive spelling access actress acres caress cress tea tier wrong rod wrap spewing spieling thief tie").split(" ");
  const RANK = new Map(WORDS.map((w, i) => [w, i + 1]));
  const Z = WORDS.reduce((s, _, i) => s + 1 / (i + 1), 0);
  const prior = (w) => 1 / RANK.get(w) / Z;
  // QWERTY neighbours, for the keyboard-aware error model
  const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
  const POS = {};
  ROWS.forEach((r, i) => [...r].forEach((ch, j) => (POS[ch] = [i, j + 0.5 * i])));
  const adjacent = (a, b) => a in POS && b in POS && Math.abs(POS[a][0] - POS[b][0]) <= 1 && Math.abs(POS[a][1] - POS[b][1]) <= 1.01;
  (function () {
    if (!$("ncTable")) return;
    let word = "acress", model = "kb";
    const pS = $("ncP");
    function edits(c, w, p) {
      // probability of each kind of edit under the chosen error model
      const kb = model === "kb";
      const costs = {
        sub: (a, b) => -Math.log(kb ? (adjacent(a, b) ? p : p * 0.15) : p),
        del: () => -Math.log(kb ? p * 0.6 : p),
        ins: (ch, prev) => -Math.log(kb ? (ch === prev || adjacent(ch, prev) ? p : p * 0.3) : p),
        tr: () => -Math.log(p),
      };
      // the cheapest alignment under these costs is the most probable way c became w
      const T = editTable(c, w, 0, true, costs);
      const bt = backtrace(T, c, w);
      return { logp: -T.D[T.n][T.m], ops: bt.cols.filter((x) => x[2] !== " ") };
    }
    const lev = (a, b) => editTable(a, b, 1, true).D[a.length][b.length];
    function describe(op) {
      const [a, b, t] = op;
      return t === "s" ? `${a}→${b}${adjacent(a, b) ? " (neighbor keys)" : ""}` : t === "d" ? `dropped ${a}` : t === "i" ? `extra ${b}` : `swapped ${a}→${b}`;
    }
    function draw() {
      const p = 10 ** +pS.value;
      $("ncPVal").textContent = p < 0.001 ? p.toExponential(1) : p.toFixed(3);
      const w = word.toLowerCase().replace(/[^a-z]/g, "");
      if (!w) { $("ncTable").innerHTML = '<tr><td colspan="5">Type a word.</td></tr>'; $("ncOut").textContent = ""; return; }
      // candidates: dictionary words within edit distance 2 (with transpositions), plus w itself if it is a word
      const cands = WORDS.filter((c) => Math.abs(c.length - w.length) <= 2 && lev(c, w) <= 2);
      const rows = cands.map((c) => {
        const e = c === w ? { logp: Math.log(0.95), ops: [] } : edits(c, w, p);
        return { c, e, d: lev(c, w), score: e.logp + Math.log(prior(c)) };
      });
      if (!rows.length) { $("ncTable").innerHTML = '<tr><td colspan="5">No dictionary word within two edits. (The built-in list is small.)</td></tr>'; $("ncOut").textContent = ""; return; }
      const mx = Math.max(...rows.map((r) => r.score)), Zs = rows.reduce((s, r) => s + Math.exp(r.score - mx), 0);
      rows.forEach((r) => (r.post = Math.exp(r.score - mx) / Zs));
      rows.sort((a, b) => b.post - a.post);
      const fmt = (v) => (v < 1e-3 ? v.toExponential(1) : v.toFixed(3));
      $("ncTable").innerHTML = rows.slice(0, 8).map((r, i) => `<tr class="${i === 0 ? "best" : ""}"><td class="mono">${esc(r.c)}</td><td>${r.c === w ? "none (typed correctly?)" : r.e.ops.map(describe).map(esc).join(", ")}</td><td class="mono">${fmt(Math.exp(r.e.logp))}</td><td class="mono">${fmt(prior(r.c))}</td><td class="mono">${(100 * r.post).toFixed(1)}%</td></tr>`).join("");
      const best = rows[0], closest = rows.reduce((a, b) => (b.d < a.d ? b : a));
      $("ncOut").textContent = `Best correction for “${w}”: “${best.c}” (${(100 * best.post).toFixed(0)}% of the posterior)` + (best.c !== closest.c && closest.d < best.d ? `, even though “${closest.c}” is fewer edits away: its prior is too small.` : ".") + ` ${rows.length} candidate${rows.length === 1 ? "" : "s"} within two edits.`;
    }
    pillGroup("nc", (v) => { word = v; $("ncIn").value = ""; draw(); });
    pillGroup("ne", (v) => { model = v; draw(); });
    $("ncIn").addEventListener("input", () => { clearPills("nc"); word = $("ncIn").value; draw(); });
    pS.addEventListener("input", draw);
    draw();
  })();
})();
