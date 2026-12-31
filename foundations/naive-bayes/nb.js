/* =========================================================
   NAIVE BAYES: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 52, r: 12, t: 10, b: 42 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171" };
  const isLight = () => PT().bg === "#ffffff";
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const sig = (z) => 1 / (1 + Math.exp(-z));
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) {
    const u = Math.max(r(), 1e-12), v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const pick = (r, probs) => { let u = r(), i = 0; while (i < probs.length - 1 && u > probs[i]) { u -= probs[i]; i++; } return i; };
  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function onVisible(el, fn) {
    if (typeof IntersectionObserver === "undefined" || !el) return fn();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.3 });
    io.observe(el);
  }
  function player(btn, ms, tick, onStart) {
    if (!btn) return { stop() {}, start() {} };
    const label = btn.textContent;
    let id = null;
    // Pause keeps the place; finishing, or a setting changing (which calls
    // stop() from outside), means the next Play starts from the beginning
    let fresh = true;
    const halt = () => { if (id) clearTimeout(id); id = null; btn.textContent = label; btn.classList.remove("active"); };
    const stop = () => { halt(); fresh = true; };
    btn.addEventListener("click", () => {
      if (id) return halt(); // pause
      if (fresh && onStart) onStart();
      fresh = false;
      btn.textContent = "❚❚ Pause";
      btn.classList.add("active");
      // next frame only after this one has drawn, so frames never pile up
      // and a busy phone still has time to respond to the Pause tap
      const loop = () => { id = setTimeout(() => { if (!id) return; if (tick() === false) return stop(); requestAnimationFrame(() => { if (id) loop(); }); }, ms); };
      id = -1;
      loop();
    });
    // touching any other control in this figure while it plays stops the
    // animation (so it never fights a slider you are dragging); the next
    // Play then starts over, since a setting changed
    const box = btn.closest(".viz-box");
    if (box) {
      const interrupt = (e) => {
        if (!id || btn.contains(e.target)) return;
        if (e.target.closest && e.target.closest("input, select, button")) stop();
      };
      box.addEventListener("pointerdown", interrupt, true);
      box.addEventListener("input", interrupt, true);
    }
    return { stop, start() { if (!id) btn.click(); } };
  }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }

  /* ---------- shared flight table: 2,000 past flights with categorical features ---------- */
  const FEATS = [
    { key: "weather", label: "weather", vals: ["clear", "rain", "storm"] },
    { key: "time", label: "departure time", vals: ["morning", "afternoon", "evening"] },
    { key: "route", label: "route", vals: ["short domestic", "long domestic", "international"] },
    { key: "day", label: "day", vals: ["weekday", "weekend"] },
  ];
  const FLIGHTS = (function () {
    const r = rng(404), rows = [];
    const P = {
      0: { weather: [0.7, 0.25, 0.05], time: [0.45, 0.35, 0.2], route: [0.5, 0.35, 0.15], day: [0.72, 0.28] },
      1: { weather: [0.4, 0.35, 0.25], time: [0.2, 0.4, 0.4], route: [0.35, 0.35, 0.3], day: [0.7, 0.3] },
    };
    for (let i = 0; i < 2000; i++) {
      const y = +(r() < 0.3), row = { y };
      FEATS.forEach((f) => (row[f.key] = pick(r, P[y][f.key])));
      if (row.weather === 2 && r() < 0.5) row.time = 1; // storms cluster in the afternoon: features are not truly independent
      rows.push(row);
    }
    return rows;
  })();
  function nbModel(alpha = 1) {
    const n = [0, 0], cnt = {};
    FLIGHTS.forEach((r) => n[r.y]++);
    FEATS.forEach((f) => {
      cnt[f.key] = [0, 1].map((c) => f.vals.map((_, v) => FLIGHTS.filter((r) => r.y === c && r[f.key] === v).length));
    });
    const prob = (f, c, v) => (cnt[f.key][c][v] + alpha) / (n[c] + alpha * f.vals.length);
    return { n, cnt, prob, prior: n.map((x) => x / FLIGHTS.length) };
  }
  const NB = nbModel(1);

  /* =========================================================
     1. EVIDENCE WATERFALL: the log-odds, one feature at a time
  ========================================================= */
  (function () {
    if (!$("wfPlot")) return;
    const sel = { weather: 2, time: 1, route: 2, day: 0 };
    let shown = FEATS.length + 2;
    FEATS.forEach((f) => pillGroup(`wf${f.key}`, (v) => { sel[f.key] = +v; shown = FEATS.length + 2; draw(); }));
    function draw() {
      const t = PT(), priorLO = Math.log(NB.prior[1] / NB.prior[0]);
      const steps = FEATS.map((f) => Math.log(NB.prob(f, 1, sel[f.key]) / NB.prob(f, 0, sel[f.key])));
      const total = priorLO + steps.reduce((a, b) => a + b, 0), post = sig(total);
      const xs = ["prior", ...FEATS.map((f) => `${f.label}:<br>${f.vals[sel[f.key]]}`), "total"];
      const ys = [priorLO, ...steps, 0], measure = ["absolute", ...steps.map(() => "relative"), "total"];
      const n = Math.min(shown, xs.length);
      Plotly.react("wfPlot", [{
        type: "waterfall", x: xs.slice(0, n), y: ys.slice(0, n), measure: measure.slice(0, n),
        text: ys.slice(0, n).map((v, i) => (i === xs.length - 1 ? total : v)).map((v) => (v >= 0 ? "+" : "") + v.toFixed(2)), textposition: "outside",
        increasing: { marker: { color: PT().amber } }, decreasing: { marker: { color: C.blue } }, totals: { marker: { color: post > 0.5 ? t.amber : C.blue } },
        connector: { line: { color: t.zero, width: 1, dash: "dot" } }, hoverinfo: "skip",
      }], lay(t, {
        showlegend: false, xaxis: { categoryorder: "array", categoryarray: xs, range: [-0.5, xs.length - 0.5], gridcolor: t.grid },
        yaxis: { title: "log-odds of delay (up = more likely delayed)", range: [-4.5, 4.5], gridcolor: t.grid, zerolinecolor: t.fg, zerolinewidth: 2 },
        margin: { l: 56, r: 12, t: 20, b: 70 },
      }), cfg);
      $("wfPost").textContent = n === xs.length ? `${(100 * post).toFixed(1)}%` : "…";
      // the same flights counted exactly, for comparison
      const match = FLIGHTS.filter((r) => FEATS.every((f) => r[f.key] === sel[f.key]));
      const md = match.filter((r) => r.y === 1).length;
      $("wfExact").textContent = match.length >= 5
        ? `${match.length} past flights match all four features; ${md} of them were delayed (${((100 * md) / match.length).toFixed(1)}%)`
        : `only ${match.length} past flight${match.length === 1 ? "" : "s"} match all four features: too few to count directly, which is exactly why we need the naive assumption`;
      const rows = FEATS.map((f) => `${f.vals[sel[f.key]]}: ${(100 * NB.prob(f, 1, sel[f.key])).toFixed(1)}% of delayed vs ${(100 * NB.prob(f, 0, sel[f.key])).toFixed(1)}% of on-time flights`);
      $("wfTable").innerHTML = rows.join("<br>");
    }
    const pl = player($("wfPlay"), 700, () => { if (shown >= FEATS.length + 2) return false; shown++; draw(); }, () => { shown = 1; draw(); });
    window.onRetheme.push(draw);
    draw();
    onVisible($("wfPlot"), () => { if (!reduceMotion) pl.start(); });
  })();

  /* =========================================================
     2. DOUBLE COUNTING + PARAMETER COUNTS
  ========================================================= */
  (function () {
    if (!$("dupPlot")) return;
    const mS = $("dupM"), dS = $("dupD");
    function draw() {
      const t = PT(), m = +mS.value, d = +dS.value;
      $("dupMVal").textContent = m;
      $("dupDVal").textContent = d;
      // a storm, afternoon, short domestic, weekday flight; the weather column copied m times
      const base = { weather: 2, time: 1, route: 0, day: 0 };
      const lo = (copies) => Math.log(NB.prior[1] / NB.prior[0]) + FEATS.reduce((s, f) => s + (f.key === "weather" ? copies : 1) * Math.log(NB.prob(f, 1, base[f.key]) / NB.prob(f, 0, base[f.key])), 0);
      const ms = Array.from({ length: 10 }, (_, i) => i + 1);
      const match = FLIGHTS.filter((r) => FEATS.every((f) => r[f.key] === base[f.key])), exact = match.filter((r) => r.y).length / match.length;
      Plotly.react("dupPlot", [
        { x: ms, y: ms.map((c) => sig(lo(c))), mode: "lines+markers", name: "naive Bayes P(delayed)", line: { color: t.amber, width: 3 }, marker: { size: 7 } },
        { x: [1, 10], y: [exact, exact], mode: "lines", name: `counted directly from ${match.length} matching flights`, line: { color: C.green, width: 2, dash: "dash" } },
        { x: [m], y: [sig(lo(m))], mode: "markers", showlegend: false, marker: { size: 15, color: t.amber, line: { color: t.fg, width: 2 } } },
      ], lay(t, { xaxis: { title: "copies of the weather column", dtick: 1, range: [0.6, 10.4], gridcolor: t.grid }, yaxis: { title: "P(delayed)", range: [0, 1.02], gridcolor: t.grid } }), cfg);
      $("dupOut").textContent = `with ${m} cop${m === 1 ? "y" : "ies"}: naive Bayes says ${(100 * sig(lo(m))).toFixed(1)}%; the decision stays "${sig(lo(m)) > 0.5 ? "delayed" : "on time"}"${m > 1 ? ", but the confidence is fake: the copies add no new information" : ""}`;
      const ds = Array.from({ length: 30 }, (_, i) => i + 1);
      Plotly.react("parPlot", [
        { x: ds, y: ds.map((k) => 2 ** k - 1), mode: "lines", name: "full joint table: 2ᵈ − 1 per class", line: { color: C.red, width: 3 } },
        { x: ds, y: ds, mode: "lines", name: "naive Bayes: d per class", line: { color: C.green, width: 3 } },
        { x: [d, d], y: [d, 2 ** d - 1], mode: "markers", showlegend: false, marker: { size: 12, color: [C.green, C.red], line: { color: t.fg, width: 1.5 } } },
      ], lay(t, { xaxis: { title: "number of yes/no features d", gridcolor: t.grid }, yaxis: { title: "probabilities to estimate (log)", type: "log", gridcolor: t.grid, exponentformat: "power" } }), cfg);
      $("parOut").textContent = `d = ${d}: the full table needs ${(2 ** d - 1).toLocaleString()} probabilities per class; naive Bayes needs ${d}`;
    }
    [mS, dS].forEach((s) => s.addEventListener("input", draw));
    player($("dupPlay"), 450, () => { if (+mS.value >= 10) return false; mS.value = +mS.value + 1; draw(); }, () => { mS.value = 1; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. GAUSSIAN NAIVE BAYES in 2D
  ========================================================= */
  (function () {
    if (!$("gnbPlot")) return;
    let shared = false, data = "indep";
    const TRUTH = {
      indep: [{ m: [-1, 0.3], S: [[0.6, 0], [0, 1.6]] }, { m: [1.2, -0.2], S: [[1.4, 0], [0, 0.5]] }],
      corr: [{ m: [0, 0], S: [[1.6, 1.35], [1.35, 1.6]] }, { m: [0.2, 0], S: [[1.6, -1.35], [-1.35, 1.6]] }],
    };
    const mvn = (x, P) => { const [a, b] = P.S[0], c = P.S[1][1], det = a * c - b * b, dx = x[0] - P.m[0], dy = x[1] - P.m[1]; return Math.exp(-0.5 * (c * dx * dx - 2 * b * dx * dy + a * dy * dy) / det) / (2 * Math.PI * Math.sqrt(det)); };
    function sample(T, n, seed) {
      const r = rng(seed), X = [], y = [];
      T.forEach((P, c) => {
        const [a, b] = P.S[0], d = P.S[1][1], l11 = Math.sqrt(a), l21 = b / l11, l22 = Math.sqrt(d - l21 * l21);
        for (let i = 0; i < n; i++) { const z1 = gauss(r), z2 = gauss(r); X.push([P.m[0] + l11 * z1, P.m[1] + l21 * z1 + l22 * z2]); y.push(c); }
      });
      return { X, y };
    }
    const G = linspace(-4, 4, 81);
    function fit(D) {
      const st = [0, 1].map((c) => {
        const pts = D.X.filter((_, i) => D.y[i] === c), n = pts.length;
        const m = [0, 1].map((j) => pts.reduce((s, p) => s + p[j], 0) / n);
        const v = [0, 1].map((j) => pts.reduce((s, p) => s + (p[j] - m[j]) ** 2, 0) / n);
        return { m, v, n };
      });
      if (shared) { const pv = [0, 1].map((j) => (st[0].v[j] * st[0].n + st[1].v[j] * st[1].n) / (st[0].n + st[1].n)); st.forEach((s) => (s.v = pv.slice())); }
      return st;
    }
    const logp = (x, s) => [0, 1].reduce((a, j) => a - 0.5 * Math.log(2 * Math.PI * s.v[j]) - (x[j] - s.m[j]) ** 2 / (2 * s.v[j]), 0);
    function draw() {
      const t = PT(), T = TRUTH[data], D = sample(T, 150, data === "indep" ? 3 : 4), TE = sample(T, 2000, 77), st = fit(D);
      const post = (x) => sig(logp(x, st[1]) - logp(x, st[0]));
      const Z = G.map((yy) => G.map((xx) => post([xx, yy])));
      const B = G.map((yy) => G.map((xx) => Math.log(mvn([xx, yy], T[1]) / mvn([xx, yy], T[0]))));
      const acc = (f) => TE.X.reduce((s, x, i) => s + (+(f(x)) === TE.y[i]), 0) / TE.y.length;
      const nbAcc = acc((x) => post(x) > 0.5), bayesAcc = acc((x) => mvn(x, T[1]) > mvn(x, T[0]));
      const L = isLight(), c0 = L ? "#0284c7" : "#38bdf8", c1 = t.amber;
      const ell = (s, k, col, nm) => { const th = linspace(0, 2 * Math.PI, 90); return { x: th.map((a) => s.m[0] + k * Math.sqrt(s.v[0]) * Math.cos(a)), y: th.map((a) => s.m[1] + k * Math.sqrt(s.v[1]) * Math.sin(a)), mode: "lines", name: nm, showlegend: !!nm, line: { color: col, width: k === 1 ? 2.5 : 1.2, dash: k === 1 ? "solid" : "dot" }, hoverinfo: "skip" }; };
      const pts = (c) => ({ x: D.X.filter((_, i) => D.y[i] === c).map((p) => p[0]), y: D.X.filter((_, i) => D.y[i] === c).map((p) => p[1]), mode: "markers", name: c ? "delayed" : "on time", marker: { size: 5, color: c ? c1 : c0, opacity: 0.7 } });
      Plotly.react("gnbPlot", [
        { type: "heatmap", x: G, y: G, z: Z, zmin: 0, zmax: 1, showscale: false, colorscale: [[0, L ? "rgba(2,132,199,0.25)" : "rgba(56,189,248,0.25)"], [0.5, "rgba(0,0,0,0)"], [1, L ? "rgba(217,119,6,0.25)" : "rgba(250,204,21,0.22)"]], hoverinfo: "skip" },
        pts(0), pts(1),
        ell(st[0], 1, c0, "naive Bayes: one bell curve per feature (1σ, 2σ)"), ell(st[0], 2, c0), ell(st[1], 1, c1), ell(st[1], 2, c1),
        { type: "contour", x: G, y: G, z: Z, showscale: false, contours: { start: 0.5, end: 0.5, size: 1, coloring: "none" }, line: { color: t.fg, width: 3 }, name: "naive Bayes boundary", showlegend: true, hoverinfo: "skip" },
        { type: "contour", x: G, y: G, z: B, showscale: false, contours: { start: 0, end: 0, size: 1, coloring: "none" }, line: { color: C.purple, width: 2.5, dash: "dash" }, name: "Bayes boundary (true model)", showlegend: true, hoverinfo: "skip" },
      ], lay(t, { xaxis: { title: "feature 1 (e.g. inbound delay, standardized)", range: [-4, 4], gridcolor: t.grid, zeroline: false }, yaxis: { title: "feature 2 (e.g. wind, standardized)", range: [-4, 4], scaleanchor: "x", gridcolor: t.grid, zeroline: false } }), cfg);
      $("gnbOut").textContent = `test accuracy: naive Bayes ${(100 * nbAcc).toFixed(1)}%, best possible (Bayes) ${(100 * bayesAcc).toFixed(1)}%`;
      $("gnbVar").textContent = st.map((s, c) => `${c ? "delayed" : "on time"}: mean (${s.m.map((v) => v.toFixed(2)).join(", ")}), variances (${s.v.map((v) => v.toFixed(2)).join(", ")})`).join("; ");
    }
    pillGroup("gnbd", (v) => { data = v; draw(); });
    pillGroup("gnbv", (v) => { shared = v === "shared"; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     4. TEXT: multinomial naive Bayes on pilot and maintenance reports
  ========================================================= */
  (function () {
    if (!$("txIn")) return;
    const CORPUS = {
      maintenance: [
        "hydraulic pressure low on system b during climb", "engine oil leak found on walkaround", "replaced faulty fuel pump before departure",
        "brake temperature high after landing inspection required", "avionics fault message cleared after reset", "cabin pressure controller fault during cruise",
        "landing gear indicator light failed on approach", "engine vibration high on number two engine", "bird strike damage inspection on left wing",
        "hydraulic leak detected near main gear", "apu failed to start replaced starter", "fuel quantity indication fault on left tank",
      ],
      weather: [
        "heavy rain and low visibility at destination", "thunderstorm near the airport delayed approach", "strong crosswind exceeded limits diverted to alternate",
        "icing conditions during descent anti ice on", "fog reduced visibility below minimums", "severe turbulence during climb seatbelt sign on",
        "snow on runway braking action poor", "wind shear reported on final approach go around", "heavy rain caused standing water on runway",
        "low cloud ceiling at destination holding", "thunderstorm cells along route deviated", "gusty winds at departure delayed takeoff",
      ],
    };
    const STOP = new Set(["the", "and", "on", "at", "to", "of", "a", "an", "in", "was", "is", "for", "with", "near", "after", "before", "below", "along", "b"]);
    const tok = (s) => s.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
    const CL = ["maintenance", "weather"], counts = {}, totals = {}, vocab = new Set();
    CL.forEach((c) => { counts[c] = {}; totals[c] = 0; CORPUS[c].forEach((d) => tok(d).forEach((w) => { counts[c][w] = (counts[c][w] || 0) + 1; totals[c]++; vocab.add(w); })); });
    const V = vocab.size, AS = [0, 0.1, 0.5, 1, 2], aS = $("txA");
    function draw() {
      const t = PT(), alpha = AS[+aS.value], words = tok($("txIn").value);
      $("txAVal").textContent = alpha + (alpha === 1 ? " (Laplace)" : alpha === 0 ? " (no smoothing)" : "");
      const p = (w, c) => ((counts[c][w] || 0) + alpha) / (totals[c] + alpha * V);
      const known = words.filter((w) => vocab.has(w)), unknown = words.filter((w) => !vocab.has(w));
      let lo = 0, veto = null; // log-odds of weather vs maintenance; equal priors
      const contrib = known.map((w) => {
        const pm = p(w, "maintenance"), pw = p(w, "weather");
        if (pm === 0 || pw === 0) { veto = veto || { w, c: pm === 0 ? "weather" : "maintenance" }; return { w, v: pm === 0 ? Infinity : -Infinity }; }
        const v = Math.log(pw / pm); lo += v; return { w, v };
      });
      const chips = words.map((w) => {
        if (!vocab.has(w)) return `<span style="opacity:.45" title="never seen in training: ignored">${w}</span>`;
        const c = contrib.find((x) => x.w === w), v = c.v, col = v > 0 ? t.amber : C.blue, a = Number.isFinite(v) ? Math.min(1, Math.abs(v) / 2.5) : 1;
        return `<span style="background:${col};background:color-mix(in srgb, ${col} ${Math.round(15 + 55 * a)}%, transparent);padding:1px 6px;border-radius:5px;margin:2px;display:inline-block" title="log ratio ${Number.isFinite(v) ? v.toFixed(2) : v}">${w}</span>`;
      });
      $("txChips").innerHTML = chips.join(" ") || "&nbsp;";
      const shownC = contrib.map((c) => ({ w: c.w, v: Number.isFinite(c.v) ? c.v : Math.sign(c.v) * 6 }));
      Plotly.react("txPlot", [{ type: "bar", orientation: "h", y: shownC.map((c, i) => `${i + 1}. ${c.w}`), x: shownC.map((c) => c.v), marker: { color: shownC.map((c) => (c.v > 0 ? t.amber : C.blue)) }, hovertemplate: "%{y}: %{x:.2f}<extra></extra>" }], lay(t, {
        showlegend: false, margin: { l: 120, r: 12, t: 10, b: 42 },
        xaxis: { title: "← maintenance   log P(word | weather) / P(word | maintenance)   weather →", range: [-6.5, 6.5], gridcolor: t.grid, zerolinecolor: t.fg, zerolinewidth: 2 },
        yaxis: { autorange: "reversed", gridcolor: t.grid },
      }), cfg);
      let verdict;
      if (veto) verdict = `with α = 0, "${veto.w}" never appeared in ${veto.c === "weather" ? "maintenance" : "weather"} reports, so P(report | ${veto.c === "weather" ? "maintenance" : "weather"}) = 0. One word vetoes everything: the answer is "${veto.c}" with 100% certainty, whatever else the report says.`;
      else { const pw = sig(lo); verdict = `${pw > 0.5 ? "weather" : "maintenance"} report, P(weather) = ${(100 * pw).toFixed(1)}%`; }
      $("txOut").textContent = verdict;
      $("txUnk").textContent = unknown.length ? `ignored (never seen in training): ${unknown.join(", ")}` : "every word was seen in training";
      // why logs: the raw product of word probabilities
      const raw = known.reduce((s, w) => s * p(w, "weather"), 1), per = known.length ? raw ** (1 / known.length) : 1;
      $("txRaw").textContent = known.length && raw > 0 ? `P(words | weather) multiplied directly = ${raw.toExponential(2)}; a 300-word report would be about ${(per ** 300).toExponential(1)}${per ** 300 === 0 ? " (it underflows to exactly 0 in floating point)" : ""}, so we add logs instead` : "";
    }
    $("txIn").addEventListener("input", draw);
    aS.addEventListener("input", draw);
    document.querySelectorAll("[data-tx]").forEach((b) => b.addEventListener("click", () => { $("txIn").value = b.dataset.tx; draw(); }));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. NAIVE BAYES vs LOGISTIC REGRESSION: learning curves
  ========================================================= */
  (function () {
    if (!$("lcPlot")) return;
    const d = 20, rho = 0.3;
    // shared covariance with correlation rho between all features; class means differ along a few features
    const mu = [new Array(d).fill(0), Array.from({ length: d }, (_, i) => (i < 10 ? 0.6 : 0))];
    const L = (function () { // Cholesky of the equicorrelation matrix
      const S = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j ? 1 : rho))), Lm = S.map((r) => r.map(() => 0));
      for (let i = 0; i < d; i++) for (let j = 0; j <= i; j++) { let s = S[i][j]; for (let k = 0; k < j; k++) s -= Lm[i][k] * Lm[j][k]; Lm[i][j] = i === j ? Math.sqrt(s) : s / Lm[j][j]; }
      return Lm;
    })();
    function sample(n, seed) {
      const r = rng(seed), X = [], y = [];
      for (let i = 0; i < n; i++) {
        const c = i % 2, z = Array.from({ length: d }, () => gauss(r));
        X.push(mu[c].map((m, a) => m + L[a].reduce((s, l, b) => s + l * z[b], 0))); y.push(c);
      }
      return { X, y };
    }
    function gnb(D) {
      const st = [0, 1].map((c) => {
        const P = D.X.filter((_, i) => D.y[i] === c), n = P.length;
        const m = Array.from({ length: d }, (_, j) => P.reduce((s, p) => s + p[j], 0) / n);
        const v = Array.from({ length: d }, (_, j) => Math.max(1e-3, P.reduce((s, p) => s + (p[j] - m[j]) ** 2, 0) / n));
        return { m, v };
      });
      // shared variance per feature, so naive Bayes also draws a straight boundary
      for (let j = 0; j < d; j++) { const pv = (st[0].v[j] + st[1].v[j]) / 2; st[0].v[j] = pv; st[1].v[j] = pv; }
      return (x) => { let s = 0; for (let j = 0; j < d; j++) s += -0.5 * Math.log(st[1].v[j] / st[0].v[j]) - (x[j] - st[1].m[j]) ** 2 / (2 * st[1].v[j]) + (x[j] - st[0].m[j]) ** 2 / (2 * st[0].v[j]); return s > 0; };
    }
    function logreg(D, lam = 1e-4) {
      const n = D.X.length, p = d + 1, w = new Array(p).fill(0);
      for (let it = 0; it < 12; it++) {
        const g = new Array(p).fill(0), H = Array.from({ length: p }, () => new Array(p).fill(0));
        for (let i = 0; i < n; i++) {
          const x = [1, ...D.X[i]], z = x.reduce((s, xi, j) => s + xi * w[j], 0), pr = sig(z), wt = pr * (1 - pr);
          for (let a = 0; a < p; a++) { g[a] += (pr - D.y[i]) * x[a]; for (let b = 0; b <= a; b++) H[a][b] += wt * x[a] * x[b]; }
        }
        for (let a = 0; a < p; a++) { g[a] += lam * w[a]; H[a][a] += lam; for (let b = 0; b < a; b++) H[b][a] = H[a][b]; }
        // solve H s = g by Gaussian elimination
        const A = H.map((r, i) => [...r, g[i]]);
        for (let c = 0; c < p; c++) {
          let piv = c; for (let r = c + 1; r < p; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
          [A[c], A[piv]] = [A[piv], A[c]];
          for (let r = c + 1; r < p; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k <= p; k++) A[r][k] -= f * A[c][k]; }
        }
        const s = new Array(p).fill(0);
        for (let r = p - 1; r >= 0; r--) { let v = A[r][p]; for (let k = r + 1; k < p; k++) v -= A[r][k] * s[k]; s[r] = v / A[r][r]; }
        for (let a = 0; a < p; a++) w[a] -= s[a];
      }
      return (x) => w[0] + x.reduce((s, xi, j) => s + xi * w[j + 1], 0) > 0;
    }
    const SIZES = [8, 12, 20, 30, 50, 80, 130, 200, 320, 500, 800], REPS = 16;
    let curve = null, shownN = 0;
    function compute(done) {
      const TE = sample(3000, 999);
      const err = (f) => TE.X.reduce((s, x, i) => s + (+f(x) !== TE.y[i]), 0) / TE.y.length;
      curve = [];
      const next = (k) => {
        const n = SIZES[k];
        let a = 0, b = 0;
        for (let r = 0; r < REPS; r++) { const D = sample(n, 1000 + 37 * r + n); a += err(gnb(D)); b += err(logreg(D)); }
        curve.push({ n, nb: a / REPS, lr: b / REPS });
        shownN = curve.length;
        draw();
        if (k + 1 < SIZES.length) setTimeout(() => next(k + 1), 30); else { window.__lc = curve; if (done) done(); }
      };
      next(0);
    }
    function draw() {
      if (!curve || !curve.length) return;
      const t = PT(), c = curve.slice(0, Math.max(1, shownN));
      Plotly.react("lcPlot", [
        { x: c.map((p) => p.n), y: c.map((p) => 100 * p.nb), mode: "lines+markers", name: "Gaussian naive Bayes (generative)", line: { color: t.amber, width: 3 }, marker: { size: 8 } },
        { x: c.map((p) => p.n), y: c.map((p) => 100 * p.lr), mode: "lines+markers", name: "logistic regression (discriminative)", line: { color: C.blue, width: 3 }, marker: { size: 8 } },
      ], lay(t, { xaxis: { title: "training examples", type: "log", range: [Math.log10(6), Math.log10(1000)], tickvals: SIZES, ticktext: SIZES.map(String), gridcolor: t.grid }, yaxis: { title: "test error (%), average of 20 runs", gridcolor: t.grid } }), cfg);
      if (curve.length < SIZES.length) { $("lcOut").textContent = `computing… ${curve.length} of ${SIZES.length} training-set sizes`; return; }
      const nbWins = curve.filter((p) => p.nb < p.lr).map((p) => p.n), last = curve[curve.length - 1];
      const lead = curve.findIndex((p, i) => curve.slice(i).every((q) => q.lr < q.nb));
      $("lcOut").textContent = `naive Bayes is ahead at ${nbWins.length ? nbWins.join(", ") : "no"} examples; logistic regression leads for good from ${lead >= 0 ? curve[lead].n : "—"} examples. With 800: naive Bayes ${(100 * last.nb).toFixed(1)}% (stuck at its bias) vs logistic ${(100 * last.lr).toFixed(1)}%.`;
    }
    player($("lcPlay"), 450, () => { if (!curve || curve.length < SIZES.length || shownN >= SIZES.length) return false; shownN++; draw(); }, () => { shownN = 1; draw(); });
    window.onRetheme.push(draw);
    onVisible($("lcPlot"), () => compute());
  })();
})();
