/* =========================================================
   PROBABILITY: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const isLight = () => PT().bg === "#ffffff";
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 50, r: 12, t: 10, b: 44 }, legend: { orientation: "h", y: -0.22 },
      },
      extra,
    );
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
  // standard normal CDF (Abramowitz–Stegun 7.1.26 erf approximation, error < 1.5e-7)
  function Phi(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
  }
  const phi = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const choose = (n, k) => {
    let c = 1;
    for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
    return c;
  };
  const frac = (k, n) => {
    const g = (a, b) => (b ? g(b, a % b) : a);
    if (k === 0) return "0";
    const d = g(k, n);
    return `${k / d}/${n / d}`;
  };
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }

  /* =========================================================
     1. TWO DICE: events, conditioning, independence
  ========================================================= */
  (function () {
    if (!$("diceGrid")) return;
    const EV_A = {
      sum7: { label: "sum = 7", f: (i, j) => i + j === 7 },
      sum10: { label: "sum ≥ 10", f: (i, j) => i + j >= 10 },
      dbl: { label: "doubles", f: (i, j) => i === j },
    };
    const EV_B = {
      first6: { label: "first die = 6", f: (i) => i === 6 },
      firstEven: { label: "first die even", f: (i) => i % 2 === 0 },
      odd: { label: "sum is odd", f: (i, j) => (i + j) % 2 === 1 },
    };
    let a = "sum7", b = "first6";
    function draw() {
      const light = isLight();
      const fg = light ? "#0f172a" : "#e2e8f0", muted = light ? "#64748b" : "#94a3b8";
      const cA = "rgba(56,189,248,0.55)", cB = "rgba(251,191,36,0.55)", cAB = "rgba(74,222,128,0.85)";
      const S = 46, pad = 40;
      let cells = "", nA = 0, nB = 0, nAB = 0;
      for (let i = 1; i <= 6; i++)
        for (let j = 1; j <= 6; j++) {
          const inA = EV_A[a].f(i, j), inB = EV_B[b].f(i, j);
          nA += inA; nB += inB; nAB += inA && inB;
          const fill = inA && inB ? cAB : inA ? cA : inB ? cB : light ? "#f1f5f9" : "#1e293b";
          const x = pad + (j - 1) * S, y = pad + (i - 1) * S;
          cells += `<rect x="${x + 2}" y="${y + 2}" width="${S - 4}" height="${S - 4}" rx="7" fill="${fill}" stroke="${light ? "#cbd5e1" : "#334155"}"/>
            <text x="${x + S / 2}" y="${y + S / 2 + 4}" font-size="12" fill="${fg}" text-anchor="middle">${i},${j}</text>`;
        }
      let axes = "";
      for (let k = 1; k <= 6; k++) {
        axes += `<text x="${pad + (k - 0.5) * S}" y="${pad - 10}" font-size="12" fill="${muted}" text-anchor="middle">${k}</text>`;
        axes += `<text x="${pad - 12}" y="${pad + (k - 0.5) * S + 4}" font-size="12" fill="${muted}" text-anchor="middle">${k}</text>`;
      }
      axes += `<text x="${pad + 3 * S}" y="14" font-size="12" fill="${muted}" text-anchor="middle">second die →</text>`;
      axes += `<text x="12" y="${pad + 3 * S}" font-size="12" fill="${muted}" text-anchor="middle" transform="rotate(-90 12 ${pad + 3 * S})">first die →</text>`;
      $("diceGrid").innerHTML = `<svg viewBox="0 0 ${pad + 6 * S + 10} ${pad + 6 * S + 10}" width="100%" style="max-width:340px" font-family="Inter, system-ui, sans-serif" role="img" aria-label="Sample space of two dice">${axes}${cells}</svg>`;
      $("diceLegend").innerHTML =
        `<span style="color:#38bdf8">■</span> A only &nbsp; <span style="color:#fbbf24">■</span> B only &nbsp; <span style="color:#4ade80">■</span> A and B`;
      $("dPA").textContent = `${frac(nA, 36)} = ${(nA / 36).toFixed(3)}`;
      $("dPB").textContent = `${frac(nB, 36)} = ${(nB / 36).toFixed(3)}`;
      $("dPAB").textContent = `${frac(nAB, 36)} = ${(nAB / 36).toFixed(3)}`;
      $("dPAgB").textContent = `${frac(nAB, nB)} = ${(nAB / nB).toFixed(3)}`;
      $("dPAPB").textContent = ((nA / 36) * (nB / 36)).toFixed(3);
      const indep = Math.abs(nAB / 36 - (nA / 36) * (nB / 36)) < 1e-12;
      $("dIndep").textContent = indep
        ? "✓ independent: P(A ∩ B) = P(A)·P(B), so learning B does not change the chance of A"
        : nAB === 0
          ? "✗ not independent: A and B are disjoint, so B happening rules A out completely"
          : "✗ not independent: learning B changes the chance of A";
    }
    pillGroup("deva", (v) => { a = v; draw(); });
    pillGroup("devb", (v) => { b = v; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     2. BAYES: the engine warning light, as 1,000 flights
  ========================================================= */
  (function () {
    if (!$("bayesGrid")) return;
    const pS = $("byPrior"), sS = $("bySens"), fS = $("byFalse");
    function draw() {
      const prior = 10 ** +pS.value, sens = +sS.value, fa = +fS.value;
      $("byPriorVal").textContent = prior < 0.01 ? `1 in ${Math.round(1 / prior).toLocaleString()}` : `${(100 * prior).toFixed(1)}%`;
      $("bySensVal").textContent = `${(100 * sens).toFixed(0)}%`;
      $("byFalseVal").textContent = `${(100 * fa).toFixed(1)}%`;
      const post = (prior * sens) / (prior * sens + (1 - prior) * fa);
      $("byPost").textContent = `${(100 * post).toFixed(1)}%`;
      // expected counts in 10,000 flights (shown as 1,000 dots, each = 10 flights)
      const N = 10000;
      const fail = prior * N, tp = fail * sens, fn = fail - tp, fp = (N - fail) * fa, tn = N - fail - fp;
      $("byCounts").textContent = `Out of 10,000 flights: ${Math.round(fail)} real failures, of which ${Math.round(tp)} light up; ${Math.round(fp)} false alarms. So of the ${Math.round(tp + fp)} warnings, only ${Math.round(tp)} are real.`;
      const light = isLight();
      const dots = 1000, per = N / dots;
      const nTP = Math.round(tp / per), nFN = Math.round(fn / per), nFP = Math.round(fp / per);
      const cols = 50, R = 6, G = 15;
      let svg = "";
      for (let k = 0; k < dots; k++) {
        const col = k < nTP ? "#f43f5e" : k < nTP + nFN ? "rgba(244,63,94,0.35)" : k < nTP + nFN + nFP ? "#fbbf24" : light ? "#cbd5e1" : "#334155";
        const x = 10 + (k % cols) * G, y = 10 + Math.floor(k / cols) * G;
        svg += `<circle cx="${x}" cy="${y}" r="${R}" fill="${col}"/>`;
      }
      $("bayesGrid").innerHTML = `<svg viewBox="0 0 ${20 + cols * G - G + 2 * R} ${20 + (dots / cols) * G - G + 2 * R}" width="100%" role="img" aria-label="1,000 dots, each representing 10 flights">${svg}</svg>`;
      $("bayesKey").innerHTML =
        `<span style="color:#f43f5e">●</span> real failure, light on &nbsp; <span style="color:rgba(244,63,94,0.5)">●</span> real failure, missed &nbsp; <span style="color:#fbbf24">●</span> false alarm &nbsp; <span style="opacity:.6">●</span> healthy, no light &nbsp; (each dot = 10 flights)`;
    }
    [pS, sS, fS].forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. PMF / PDF / CDF: probability of an interval
  ========================================================= */
  (function () {
    if (!$("rvPdf")) return;
    let dist = "normal";
    const aS = $("rvA"), bS = $("rvB"), p1 = $("rvP1"), p2 = $("rvP2");
    const D = {
      binomial: {
        label: () => `Binomial(n = 10, p = ${(+p1.value).toFixed(2)})`, discrete: true, range: [-0.5, 10.5],
        params: { p1: ["success probability p", 0.05, 0.95, 0.01, 0.3], p2: null },
        pmf: (k) => { const p = +p1.value; return k < 0 || k > 10 ? 0 : choose(10, k) * p ** k * (1 - p) ** (10 - k); },
        mean: () => 10 * +p1.value, vr: () => 10 * +p1.value * (1 - +p1.value),
      },
      exponential: {
        label: () => `Exponential(λ = ${(+p1.value).toFixed(2)})`, discrete: false, range: [0, 6],
        params: { p1: ["rate λ", 0.2, 3, 0.05, 1], p2: null },
        pdf: (x) => (x < 0 ? 0 : +p1.value * Math.exp(-+p1.value * x)),
        cdf: (x) => (x < 0 ? 0 : 1 - Math.exp(-+p1.value * x)),
        mean: () => 1 / +p1.value, vr: () => 1 / (+p1.value) ** 2,
      },
      normal: {
        label: () => `Normal(μ = ${(+p1.value).toFixed(1)}, σ = ${(+p2.value).toFixed(2)})`, discrete: false, range: [-4, 4],
        params: { p1: ["mean μ", -2, 2, 0.1, 0], p2: ["standard deviation σ", 0.2, 2, 0.05, 1] },
        pdf: (x) => phi((x - +p1.value) / +p2.value) / +p2.value,
        cdf: (x) => Phi((x - +p1.value) / +p2.value),
        mean: () => +p1.value, vr: () => (+p2.value) ** 2,
      },
    };
    function setup() {
      const d = D[dist];
      [["p1", p1], ["p2", p2]].forEach(([k, el]) => {
        const spec = d.params[k], wrap = $(`rv${k.toUpperCase()}Wrap`);
        wrap.style.display = spec ? "" : "none";
        if (spec) {
          $(`rv${k.toUpperCase()}Name`).textContent = spec[0];
          [el.min, el.max, el.step, el.value] = [spec[1], spec[2], spec[3], spec[4]];
        }
      });
      [aS, bS].forEach((s) => {
        s.min = d.range[0];
        s.max = d.range[1];
        s.step = d.discrete ? 1 : 0.05;
      });
      if (dist === "binomial") { aS.value = 2; bS.value = 4; }
      else if (dist === "exponential") { aS.value = 0.5; bS.value = 2; }
      else { aS.value = -1; bS.value = 1; }
      draw();
    }
    function draw() {
      const t = PT(), d = D[dist];
      let a = +aS.value, b = +bS.value;
      if (a > b) [a, b] = [b, a];
      $("rvAVal").textContent = d.discrete ? a : a.toFixed(2);
      $("rvBVal").textContent = d.discrete ? b : b.toFixed(2);
      if (d.params.p1) $("rvP1Val").textContent = (+p1.value).toFixed(2);
      if (d.params.p2) $("rvP2Val").textContent = (+p2.value).toFixed(2);
      $("rvMean").textContent = d.mean().toFixed(3);
      $("rvVar").textContent = d.vr().toFixed(3);
      let prob, trL, trR;
      if (d.discrete) {
        const ks = Array.from({ length: 11 }, (_, k) => k), pm = ks.map(d.pmf);
        prob = ks.filter((k) => k >= a && k <= b).reduce((s, k) => s + pm[k], 0);
        const F = [];
        pm.reduce((s, v, k) => ((F[k] = s + v), s + v), 0);
        trL = [{ type: "bar", x: ks, y: pm, name: `PMF p_X(k) of ${d.label()}`, marker: { color: ks.map((k) => (k >= a && k <= b ? "#a78bfa" : "rgba(148,163,184,0.45)")) } }];
        const xs = [], ys = [];
        ks.forEach((k) => { xs.push(k, k + 1); ys.push(F[k], F[k]); });
        trR = [
          { x: [-0.5, 0].concat(xs), y: [0, 0].concat(ys), mode: "lines", name: "CDF F_X(x) (a staircase)", line: { color: "#4ade80", width: 2.5, shape: "hv" } },
        ];
        const Fa = a - 1 >= 0 ? F[a - 1] : 0, Fb = F[b];
        trR.push({ x: [b + 0.5, b + 0.5], y: [Fa, Fb], mode: "lines+markers", name: "jump = P(a ≤ X ≤ b)", line: { color: t.amber, width: 4 }, marker: { size: 8 } });
      } else {
        const xs = Array.from({ length: 301 }, (_, i) => d.range[0] + ((d.range[1] - d.range[0]) * i) / 300);
        const inside = xs.filter((x) => x >= a && x <= b);
        prob = d.cdf(b) - d.cdf(a);
        trL = [
          { x: xs, y: xs.map(d.pdf), mode: "lines", name: `PDF f_X(x) of ${d.label()}`, line: { color: "#a78bfa", width: 3 } },
          { x: [a].concat(inside, [b]), y: [0].concat(inside.map(d.pdf), [0]), fill: "toself", fillcolor: "rgba(167,139,250,0.35)", mode: "lines", line: { width: 0 }, name: "area = P(a ≤ X ≤ b)", hoverinfo: "skip" },
        ];
        trR = [
          { x: xs, y: xs.map(d.cdf), mode: "lines", name: "CDF F_X(x)", line: { color: "#4ade80", width: 3 } },
          { x: [b, b], y: [d.cdf(a), d.cdf(b)], mode: "lines+markers", name: "F(b) − F(a) = P(a ≤ X ≤ b)", line: { color: t.amber, width: 4 }, marker: { size: 8 } },
          { x: [a, b], y: [d.cdf(a), d.cdf(a)], mode: "lines", showlegend: false, hoverinfo: "skip", line: { color: t.amber, width: 1, dash: "dot" } },
        ];
      }
      $("rvProb").textContent = prob.toFixed(4);
      Plotly.react("rvPdf", trL, lay(t, { xaxis: { title: "x", range: d.range, gridcolor: t.grid }, yaxis: { title: d.discrete ? "P(X = k)" : "density", rangemode: "tozero", gridcolor: t.grid }, bargap: 0.25 }), cfg);
      Plotly.react("rvCdf", trR, lay(t, { xaxis: { title: "x", range: d.range, gridcolor: t.grid }, yaxis: { title: "F_X(x) = P(X ≤ x)", range: [-0.02, 1.05], gridcolor: t.grid } }), cfg);
    }
    pillGroup("rv", (v) => { dist = v; setup(); });
    [aS, bS, p1, p2].forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    setup();
  })();

  /* =========================================================
     4. JOINT: correlation, conditional slices, uncorrelated ≠ independent
  ========================================================= */
  (function () {
    if (!$("jointPlot")) return;
    const r = rng(17), N = 3000, Z1 = [], Z2 = [];
    for (let i = 0; i < N; i++) { Z1.push(gauss(r)); Z2.push(gauss(r)); }
    let mode = "normal";
    const rS = $("jtRho"), xS = $("jtX");
    function sample() {
      const rho = +rS.value;
      if (mode === "normal") return { X: Z1, Y: Z1.map((z, i) => rho * z + Math.sqrt(1 - rho * rho) * Z2[i]) };
      return { X: Z1, Y: Z1.map((z, i) => z * z - 1 + 0.15 * Z2[i]) };
    }
    const corr = (a, b) => {
      const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
      let ab = 0, aa = 0, bb = 0;
      a.forEach((v, i) => { ab += (v - ma) * (b[i] - mb); aa += (v - ma) ** 2; bb += (b[i] - mb) ** 2; });
      return ab / Math.sqrt(aa * bb);
    };
    function draw() {
      const t = PT(), rho = +rS.value, x0 = +xS.value, { X, Y } = sample();
      $("jtRhoVal").textContent = rho.toFixed(2);
      $("jtXVal").textContent = x0.toFixed(2);
      $("jtRhoWrap").hidden = mode !== "normal"; // ρ only applies to the normal case
      const near = X.map((x, i) => i).filter((i) => Math.abs(X[i] - x0) < 0.12);
      const xs = Array.from({ length: 81 }, (_, i) => -3.5 + (7 * i) / 80);
      const condMean = mode === "normal" ? (x) => rho * x : (x) => x * x - 1;
      Plotly.react("jointPlot", [
        { x: X, y: Y, mode: "markers", name: "samples of (X, Y)", marker: { size: 3, color: "rgba(56,189,248,0.3)" } },
        { x: near.map((i) => X[i]), y: near.map((i) => Y[i]), mode: "markers", name: `points with X ≈ ${x0.toFixed(1)}`, marker: { size: 6, color: "#fbbf24" } },
        { x: xs, y: xs.map(condMean), mode: "lines", name: "E[Y | X = x]", line: { color: "#4ade80", width: 3 } },
        { x: [x0, x0], y: [-4, 8], mode: "lines", showlegend: false, hoverinfo: "skip", line: { color: t.amber, width: 1, dash: "dot" } },
      ], lay(t, {
        xaxis: { title: "X", range: [-3.5, 3.5], gridcolor: t.grid, zeroline: false },
        yaxis: { title: "Y", range: mode === "normal" ? [-3.5, 3.5] : [-2, 8], gridcolor: t.grid, zeroline: false },
      }), cfg);
      const ys = near.map((i) => Y[i]);
      const m = ys.reduce((s, v) => s + v, 0) / Math.max(ys.length, 1);
      const v = ys.reduce((s, y) => s + (y - m) ** 2, 0) / Math.max(ys.length - 1, 1);
      Plotly.react("jointSlice", [
        { type: "histogram", x: ys, name: `Y given X ≈ ${x0.toFixed(1)}`, marker: { color: "#fbbf24" }, xbins: { size: mode === "normal" ? 0.25 : 0.2 } },
        { type: "histogram", x: Y, name: "Y overall (marginal)", marker: { color: "rgba(56,189,248,0.35)" }, xbins: { size: mode === "normal" ? 0.25 : 0.2 } },
      ], lay(t, {
        barmode: "overlay",
        xaxis: { title: "Y", range: mode === "normal" ? [-3.5, 3.5] : [-2, 8], gridcolor: t.grid },
        yaxis: { title: "count", gridcolor: t.grid },
      }), cfg);
      $("jtCorr").textContent = corr(X, Y).toFixed(3);
      $("jtCond").textContent = `mean ${m.toFixed(2)}, variance ${v.toFixed(2)}`;
      $("jtTheory").textContent = mode === "normal"
        ? `theory: E[Y|X] = ρx = ${(rho * x0).toFixed(2)}, Var(Y|X) = 1 − ρ² = ${(1 - rho * rho).toFixed(2)}`
        : `theory: E[Y|X] = x² − 1 = ${(x0 * x0 - 1).toFixed(2)}, though the correlation is about 0`;
    }
    pillGroup("jt", (v) => { mode = v; draw(); });
    [rS, xS].forEach((s) => s.addEventListener("input", draw));
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. LIMIT THEOREMS: running mean (LLN) and sample means (CLT)
  ========================================================= */
  (function () {
    if (!$("llnPlot")) return;
    const SRC = {
      die: { label: "a fair die (1–6)", mu: 3.5, sd: Math.sqrt(35 / 12), draw: (r) => 1 + Math.floor(6 * r()) },
      exp: { label: "an exponential (very skewed)", mu: 1, sd: 1, draw: (r) => -Math.log(Math.max(r(), 1e-12)) },
      bern: { label: "a rare event, Bernoulli(0.1)", mu: 0.1, sd: Math.sqrt(0.09), draw: (r) => (r() < 0.1 ? 1 : 0) },
    };
    let src = "exp", seed = 1;
    const nS = $("cltN");
    function draw() {
      const t = PT(), S = SRC[src], r = rng(seed), n = +nS.value;
      $("cltNVal").textContent = n;
      // LLN: one long sequence of 2,000 draws and its running mean
      const L = 2000, run = [];
      let s = 0;
      for (let k = 1; k <= L; k++) { s += S.draw(r); run.push(s / k); }
      const ks = run.map((_, k) => k + 1);
      Plotly.react("llnPlot", [
        { x: ks, y: run, mode: "lines", name: "running average of the draws", line: { color: "#a78bfa", width: 2.5 } },
        { x: ks, y: ks.map(() => S.mu), mode: "lines", name: "true mean μ", line: { color: t.fg, width: 1.5, dash: "dash" } },
        { x: ks, y: ks.map((k) => S.mu + 2 * S.sd / Math.sqrt(k)), mode: "lines", name: "μ ± 2σ/√n", line: { color: t.amber, width: 1, dash: "dot" } },
        { x: ks, y: ks.map((k) => S.mu - 2 * S.sd / Math.sqrt(k)), mode: "lines", showlegend: false, line: { color: t.amber, width: 1, dash: "dot" } },
      ], lay(t, {
        xaxis: { title: "number of draws n (log scale)", type: "log", gridcolor: t.grid },
        yaxis: { title: "average so far", range: [S.mu - 3 * S.sd, S.mu + 3 * S.sd], gridcolor: t.grid },
      }), cfg);
      // CLT: 3,000 standardized sample means of size n
      const M = 3000, zs = [];
      for (let m = 0; m < M; m++) {
        let sum = 0;
        for (let k = 0; k < n; k++) sum += S.draw(r);
        zs.push((sum - n * S.mu) / (S.sd * Math.sqrt(n)));
      }
      const g = Array.from({ length: 161 }, (_, i) => -4 + i / 20);
      const bw = 0.25;
      Plotly.react("cltPlot", [
        { type: "histogram", x: zs, name: `standardized sums of n = ${n}`, histnorm: "probability density", xbins: { start: -4.125, end: 4.125, size: bw }, marker: { color: "rgba(167,139,250,0.7)" } },
        { x: g, y: g.map(phi), mode: "lines", name: "standard normal", line: { color: "#4ade80", width: 3 } },
      ], lay(t, {
        bargap: 0.04,
        xaxis: { title: "Zₙ = (X₁ + ⋯ + Xₙ − nμ) / (σ√n)", range: [-4, 4], gridcolor: t.grid },
        yaxis: { title: "density", range: [0, 0.75], gridcolor: t.grid },
      }), cfg);
      $("cltSrc").textContent = S.label;
    }
    pillGroup("src", (v) => { src = v; draw(); });
    nS.addEventListener("input", draw);
    $("cltNew").onclick = () => { seed++; draw(); };
    window.onRetheme.push(draw);
    draw();
  })();
})();
