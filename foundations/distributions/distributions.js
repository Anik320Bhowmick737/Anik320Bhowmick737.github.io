/* =========================================================
   DISTRIBUTIONS: interactive figures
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
        margin: { l: 52, r: 12, t: 10, b: 44 }, legend: { orientation: "h", y: -0.22 },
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
  // log Gamma function (Lanczos, g = 7)
  const LC = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    x -= 1;
    let a = LC[0];
    const t = x + 7.5;
    for (let i = 1; i < 9; i++) a += LC[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  // regularized incomplete beta I_x(a, b) (continued fraction)
  function betacf(a, b, x) {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - (qab * x) / qap;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= 300; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d; h *= d * c;
      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30;
      c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 3e-14) break;
    }
    return h;
  }
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
  }
  function Phi(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
  }
  const npdf = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  const lchoose = (n, k) => lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);
  const binom = (k, n, p) => (k < 0 || k > n ? 0 : p <= 0 ? +(k === 0) : p >= 1 ? +(k === n) : Math.exp(lchoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p)));
  const pois = (k, l) => (k < 0 ? 0 : Math.exp(-l + k * Math.log(l) - lgamma(k + 1)));
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  const reduceMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // run fn once, the first time el scrolls into view
  function onVisible(el, fn) {
    if (typeof IntersectionObserver === "undefined" || !el) return fn();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.35 });
    io.observe(el);
  }
  // a ▶ Play / ❚❚ Pause button: tick() runs every ms milliseconds until it returns false
  function player(btn, ms, tick, onStart) {
    if (!btn) return { stop() {} };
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
    return { stop };
  }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }

  /* =========================================================
     1. FAMILY MAP: how the distributions are built from each other
  ========================================================= */
  (function () {
    const host = $("famMap");
    if (!host) return;
    const COL = [80, 290, 500, 710, 920], ROW = [45, 160, 275];
    const N = {
      beta: { c: 0, r: 0, label: "Beta", kind: "prior", sec: "conjugate", d: "A distribution over a probability p between 0 and 1. The prior for Bernoulli and binomial data: its two parameters act like counts of past successes and failures." },
      bern: { c: 1, r: 0, label: "Bernoulli", kind: "disc", sec: "discrete", d: "One yes/no trial with success probability p: is this flight delayed? Every count distribution is built from it." },
      binom: { c: 2, r: 0, label: "Binomial", kind: "disc", sec: "discrete", d: "The number of successes in n independent Bernoulli trials: how many of today's 40 flights are delayed." },
      pois: { c: 3, r: 0, label: "Poisson", kind: "disc", sec: "discrete", d: "The count of rare, independent events in a fixed window: go-arounds per day, requests per second. Its mean and variance are both λ." },
      expo: { c: 4, r: 0, label: "Exponential", kind: "cont", sec: "waiting", d: "The waiting time until the next event of a Poisson process. The only continuous distribution with no memory." },
      dir: { c: 0, r: 1, label: "Dirichlet", kind: "prior", sec: "conjugate", d: "A distribution over probability vectors (p₁, …, p_K) that sum to 1. The prior for categorical data, and the heart of LDA topic models." },
      cat: { c: 1, r: 1, label: "Categorical", kind: "disc", sec: "discrete", d: "One draw from K categories, like rolling a K-sided die. It is what a softmax output layer models." },
      norm: { c: 2, r: 1, label: "Normal", kind: "cont", sec: "gaussian", d: "The bell curve. It appears whenever many small independent effects add up (the CLT), and it is the default noise model in regression." },
      gamma: { c: 4, r: 1, label: "Gamma", kind: "cont", sec: "waiting", d: "The waiting time until the k-th event of a Poisson process. Also the conjugate prior for Poisson and exponential rates." },
      multi: { c: 1, r: 2, label: "Multinomial", kind: "disc", sec: "discrete", d: "The counts in each of K categories after n draws: a bag of words." },
      mvn: { c: 2, r: 2, label: "Multivariate normal", kind: "cont", sec: "mvn", d: "A vector of correlated Gaussians. Behind PCA, Gaussian processes, Kalman filters, discriminant analysis and Gaussian mixtures." },
      t: { c: 3, r: 2, label: "Student-t", kind: "cont", sec: "gaussian", d: "A normal whose variance is uncertain and averaged out (a Gamma prior on the precision). Its heavier tails make it robust to outliers." },
      chi: { c: 4, r: 2, label: "Chi-square", kind: "cont", sec: "gaussian", d: "The sum of k squared standard normals, which is a Gamma with shape k/2 and rate 1/2. It shows up in variance estimates and goodness-of-fit tests." },
    };
    const E = [
      ["bern", "binom", "sum of n", "b"],
      ["binom", "pois", "n → ∞,\nnp = λ", "b"],
      ["pois", "expo", "time between\nevents", "b"],
      ["expo", "gamma", "sum of k", "b"],
      ["gamma", "chi", "shape k/2,\nrate 1/2", "b"],
      ["binom", "norm", "large n\n(CLT)", "b"],
      ["pois", "norm", "large λ", "b"],
      ["norm", "mvn", "d dimensions", "b"],
      ["norm", "t", "unknown\nvariance", "b"],
      ["norm", "chi", "sum of k squares", "b"],
      ["bern", "cat", "K outcomes", "b"],
      ["cat", "multi", "counts\nof n draws", "b"],
      ["beta", "dir", "K categories", "b"],
      ["beta", "bern", "prior for p", "c"],
      ["dir", "cat", "prior", "c"],
      ["gamma", "pois", "prior for λ", "c"],
    ];
    let mode = "build", sel = null, animate = !reduceMotion;
    const pos = (k) => ({ x: COL[N[k].c], y: ROW[N[k].r], w: Math.max(104, N[k].label.length * 7.4 + 24), h: 36 });
    function info() {
      const el = $("famInfo");
      if (!el) return;
      el.innerHTML = sel
        ? `<b>${N[sel].label}.</b> ${N[sel].d} <a href="#${N[sel].sec}">Read more ↓</a>`
        : mode === "build"
          ? "Arrows show how each distribution is built from another, or what it becomes in a limit. Click any box to see what it models."
          : "Dashed arrows point from a prior to the likelihood it is <b>conjugate</b> to: the posterior stays in the same family. Click any box for details.";
    }
    const delayOf = (k) => 0.15 + 0.45 * N[k].r + 0.13 * N[k].c;
    function draw() {
      const L = isLight(), bg = PT().bg;
      const C = { disc: L ? "#0284c7" : "#38bdf8", cont: L ? "#7c3aed" : "#a78bfa", prior: L ? "#b45309" : "#fbbf24" };
      const fg = L ? "#0f172a" : "#e2e8f0", edge = L ? "#475569" : "#94a3b8";
      let s = `<svg viewBox="0 0 1000 345" width="100%" style="max-width:1000px;font-family:Inter,sans-serif;display:block;margin:auto" role="img" aria-label="Map of how common probability distributions relate">`;
      if (animate)
        s += `<style>
          #famMap .fa-n { opacity: 0; transform-box: fill-box; transform-origin: center; animation: famPop .5s cubic-bezier(.2,1.4,.4,1) forwards; animation-play-state: paused; }
          #famMap .fa-e { opacity: 0; animation: famFade .5s ease-in forwards; animation-play-state: paused; }
          #famMap .fa-e line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: famDraw .5s ease-out forwards; animation-delay: inherit; animation-play-state: paused; }
          #famMap.go .fa-n, #famMap.go .fa-e, #famMap.go .fa-e line { animation-play-state: running; }
          @keyframes famPop { from { opacity: 0; transform: scale(.6); } to { opacity: 1; transform: scale(1); } }
          @keyframes famFade { to { opacity: 1; } }
          @keyframes famDraw { to { stroke-dashoffset: 0; } }
        </style>`;
      s += `<defs>
        <marker id="famA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${edge}"/></marker>
        <marker id="famC" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.prior}"/></marker></defs>`;
      const touches = (e) => sel && (e[0] === sel || e[1] === sel);
      for (const e of E) {
        const conj = e[3] === "c";
        if (conj && mode === "build") continue;
        const a = pos(e[0]), b = pos(e[1]);
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
        const ta = Math.min(a.w / 2 / Math.abs(dx || 1e-9), a.h / 2 / Math.abs(dy || 1e-9));
        const tb = Math.min(b.w / 2 / Math.abs(dx || 1e-9), b.h / 2 / Math.abs(dy || 1e-9));
        const x1 = a.x + dx * (ta + 3 / len), y1 = a.y + dy * (ta + 3 / len);
        const x2 = b.x - dx * (tb + 4 / len), y2 = b.y - dy * (tb + 4 / len);
        let op = conj || mode === "build" ? 1 : 0.15;
        if (sel) op = touches(e) ? 1 : 0.12;
        const col = conj ? C.prior : edge;
        const ed = Math.max(delayOf(e[0]), delayOf(e[1])) + 0.25;
        s += `<g opacity="${op}"><g ${animate ? `class="fa-e" style="animation-delay:${ed}s"` : ""}><line ${animate ? 'pathLength="1"' : ""} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${touches(e) ? 2.4 : 1.6}" ${conj ? 'stroke-dasharray="6 4"' : ""} marker-end="url(#${conj ? "famC" : "famA"})"/>`;
        const lines = e[2].split("\n"), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        let tx = mx, ty = my + 4 - (lines.length - 1) * 6, anchor = "middle";
        if (dy === 0) ty = my - 7 - (lines.length - 1) * 12;
        else if (dx === 0) { tx = mx + 7; anchor = "start"; }
        s += `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="11" fill="${conj ? C.prior : fg}" stroke="${bg}" stroke-width="4" paint-order="stroke" stroke-linejoin="round">`;
        lines.forEach((ln, i) => (s += `<tspan x="${tx}" dy="${i ? 12 : 0}">${ln}</tspan>`));
        s += `</text></g></g>`;
      }
      const near = new Set(sel ? [sel] : []);
      if (sel) E.forEach((e) => { if ((e[3] === "b" || mode === "conj") && touches(e)) { near.add(e[0]); near.add(e[1]); } });
      for (const k in N) {
        const p = pos(k), c = C[N[k].kind];
        let op = 1;
        if (sel && !near.has(k)) op = 0.3;
        else if (!sel && mode === "conj" && !E.some((e) => e[3] === "c" && (e[0] === k || e[1] === k))) op = 0.35;
        s += `<g data-node="${k}" tabindex="0" style="cursor:pointer;outline:none" opacity="${op}"><g ${animate ? `class="fa-n" style="animation-delay:${delayOf(k)}s"` : ""}>
          <rect x="${p.x - p.w / 2}" y="${p.y - p.h / 2}" width="${p.w}" height="${p.h}" rx="9" fill="${c}" fill-opacity="${sel === k ? 0.32 : 0.13}" stroke="${c}" stroke-width="${sel === k ? 2.5 : 1.5}"/>
          <text x="${p.x}" y="${p.y + 4.5}" text-anchor="middle" font-size="13" font-weight="600" fill="${fg}">${N[k].label}</text></g></g>`;
      }
      const lg = [["disc", "discrete (counts)"], ["cont", "continuous"], ["prior", "distributions over parameters"]];
      let lx = 250;
      lg.forEach(([k, t]) => {
        s += `<rect x="${lx}" y="322" width="14" height="14" rx="3" fill="${C[k]}" fill-opacity="0.25" stroke="${C[k]}"/><text x="${lx + 20}" y="333" font-size="12" fill="${fg}">${t}</text>`;
        lx += 30 + t.length * 6.6;
      });
      s += `</svg>`;
      host.innerHTML = s;
      document.querySelectorAll("#famMap [data-node]").forEach((g) => {
        const pick = () => { animate = false; sel = sel === g.dataset.node ? null : g.dataset.node; draw(); };
        g.addEventListener("click", pick);
        g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); } });
      });
      info();
    }
    pillGroup("fam", (v) => { animate = false; mode = v; draw(); });
    window.onRetheme.push(() => { animate = false; draw(); });
    draw();
    onVisible(host, () => host.classList.add("go"));
  })();

  /* =========================================================
     2. BINOMIAL → POISSON: many trials, rare successes
  ========================================================= */
  (function () {
    if (!$("bpPlot")) return;
    const NS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 500, 1000];
    const nS = $("bpN"), lS = $("bpLam");
    let smooth = false;
    function draw() {
      const t = PT(), n = NS[+nS.value], lam = +lS.value, p = Math.min(1, lam / n);
      $("bpNVal").textContent = n;
      $("bpLamVal").textContent = lam.toFixed(1);
      $("bpP").textContent = p.toFixed(4) + (lam > n ? " (capped at 1: n must be at least λ)" : "");
      const K = Math.max(8, Math.ceil(lam + 4 * Math.sqrt(lam) + 3));
      const ks = Array.from({ length: K + 1 }, (_, k) => k);
      const bv = ks.map((k) => binom(k, n, p)), pv = ks.map((k) => pois(k, lam));
      let tv = 0;
      for (let k = 0; k <= Math.max(n, K) + 60 && k <= 5000; k++) tv += Math.abs(binom(k, n, p) - pois(k, lam));
      tv /= 2;
      $("bpTV").textContent = tv.toFixed(4);
      $("bpVar").textContent = `${(n * p * (1 - p)).toFixed(3)} vs ${lam.toFixed(3)}`;
      Plotly.react("bpPlot", [
        { type: "bar", x: ks, y: bv, name: `Binomial(n = ${n}, p = λ/n)`, marker: { color: "#38bdf8" } },
        { type: "bar", x: ks, y: pv, name: `Poisson(λ = ${lam.toFixed(1)})`, marker: { color: t.amber } },
      ], lay(t, { transition: smooth ? { duration: 450, easing: "cubic-in-out" } : undefined, barmode: "group", bargap: 0.2, xaxis: { title: "k = number of events", dtick: K > 20 ? 2 : 1, gridcolor: t.grid }, yaxis: { title: "P(X = k)", rangemode: "tozero", gridcolor: t.grid } }), cfg);
    }
    [nS, lS].forEach((s) => s.addEventListener("input", draw));
    player($("bpPlay"), 750, () => {
      if (+nS.value >= NS.length - 1) { smooth = false; return false; }
      smooth = true; nS.value = +nS.value + 1; draw();
    }, () => { nS.value = 0; smooth = false; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. POISSON PROCESS: counts, gaps, and the k-th arrival
  ========================================================= */
  (function () {
    if (!$("ppTimeline")) return;
    const H = 500;
    const rS = $("ppRate"), kS = $("ppK");
    let seed = 11, times = [], gaps = [];
    function simulate() {
      const r = rng(seed), lam = +rS.value;
      times = []; gaps = [];
      let tt = 0;
      for (;;) {
        const g = -Math.log(1 - r()) / lam;
        tt += g;
        if (tt > H) break;
        times.push(tt); gaps.push(g);
      }
    }
    // the clock: how far along the 8-hour timeline the live animation is (8 = finished)
    let clock = 8, raf = null;
    function drawTimeline() {
      const t = PT();
      const first = times.filter((x) => x < Math.min(8, clock));
      const done = Math.floor(Math.min(8, clock));
      const perHour = Array.from({ length: done }, (_, h) => first.filter((x) => x >= h && x < h + 1).length);
      const fresh = first.filter((x) => clock - x < 0.25);
      const tr = [
        { x: first, y: first.map(() => 0), mode: "markers", name: "arrival", marker: { symbol: "line-ns-open", size: 26, color: "#38bdf8", line: { width: 2.5, color: "#38bdf8" } }, hovertemplate: "t = %{x:.2f} h<extra></extra>" },
        { x: fresh, y: fresh.map(() => 0), mode: "markers", hoverinfo: "skip", marker: { size: fresh.map((x) => 34 - 90 * (clock - x)), color: "rgba(56,189,248,0.25)" } },
        { x: perHour.map((_, h) => h + 0.5), y: perHour.map(() => 0.75), mode: "text", text: perHour.map(String), textfont: { color: t.amber, size: 15 }, hoverinfo: "skip" },
      ];
      const shapes = [];
      if (clock < 8) {
        tr.push({ x: [clock], y: [-0.5], mode: "text", text: ["✈"], textfont: { size: 20, color: t.fg }, hoverinfo: "skip" });
        shapes.push({ type: "line", x0: clock, x1: clock, y0: -0.8, y1: 1.1, line: { color: t.amber, width: 1.5, dash: "dot" } });
      }
      Plotly.react("ppTimeline", tr, lay(t, { height: 150, margin: { l: 20, r: 12, t: 6, b: 36 }, showlegend: false, shapes, xaxis: { title: "hours (numbers: arrivals in each hour)", range: [0, 8], dtick: 1, gridcolor: t.grid, zeroline: false }, yaxis: { range: [-0.8, 1.1], visible: false } }), cfg);
    }
    function live() {
      if (reduceMotion) { clock = 8; return drawTimeline(); }
      if (raf) cancelAnimationFrame(raf);
      clock = 0;
      let last = null;
      const step = (now) => {
        if (last !== null) clock += Math.min(0.1, (now - last) / 1000); // one simulated hour per second
        last = now;
        drawTimeline();
        raf = clock < 8 ? requestAnimationFrame(step) : null;
      };
      raf = requestAnimationFrame(step);
    }
    function draw() {
      const t = PT(), lam = +rS.value, k = +kS.value;
      $("ppRateVal").textContent = lam.toFixed(1);
      $("ppKVal").textContent = k;
      drawTimeline();
      // counts per hour
      const counts = new Array(H).fill(0);
      times.forEach((x) => counts[Math.min(H - 1, Math.floor(x))]++);
      const K = Math.max(...counts, Math.ceil(lam + 4 * Math.sqrt(lam)));
      const ks = Array.from({ length: K + 1 }, (_, i) => i);
      const emp = ks.map((i) => counts.filter((c) => c === i).length / H);
      const m = counts.reduce((a, b) => a + b, 0) / H, v = counts.reduce((a, b) => a + (b - m) ** 2, 0) / (H - 1);
      $("ppCountStats").textContent = `mean ${m.toFixed(2)}, variance ${v.toFixed(2)} (Poisson: both equal λ = ${lam.toFixed(1)})`;
      Plotly.react("ppCounts", [
        { type: "bar", x: ks, y: emp, name: `arrivals per hour (${H} simulated hours)`, marker: { color: "rgba(56,189,248,0.55)" } },
        { x: ks, y: ks.map((i) => pois(i, lam)), mode: "markers+lines", name: `Poisson(${lam.toFixed(1)})`, line: { color: t.amber, width: 2 }, marker: { size: 7, color: t.amber } },
      ], lay(t, { bargap: 0.15, xaxis: { title: "arrivals in one hour", gridcolor: t.grid }, yaxis: { title: "fraction of hours", rangemode: "tozero", gridcolor: t.grid } }), cfg);
      // waiting time until the k-th arrival (non-overlapping blocks of k gaps)
      const w = [];
      for (let i = 0; i + k <= gaps.length; i += k) { let s = 0; for (let j = 0; j < k; j++) s += gaps[i + j]; w.push(s); }
      const top = (k + 4 * Math.sqrt(k) + 1) / lam, nb = 40, bw = top / nb;
      const hist = new Array(nb).fill(0);
      w.forEach((x) => { if (x < top) hist[Math.floor(x / bw)]++; });
      const xs = linspace(0, top, 200);
      const dens = (x) => (x <= 0 ? (k === 1 ? lam : 0) : Math.exp(k * Math.log(lam) + (k - 1) * Math.log(x) - lam * x - lgamma(k)));
      Plotly.react("ppWait", [
        { type: "bar", x: hist.map((_, i) => (i + 0.5) * bw), y: hist.map((c) => c / (w.length * bw)), width: bw * 0.92, name: k === 1 ? "simulated gaps" : `simulated time to ${k}th arrival`, marker: { color: "rgba(167,139,250,0.55)" } },
        { x: xs, y: xs.map(dens), mode: "lines", name: k === 1 ? `Exponential(λ = ${lam.toFixed(1)})` : `Gamma(k = ${k}, λ = ${lam.toFixed(1)})`, line: { color: "#4ade80", width: 3 } },
      ], lay(t, { xaxis: { title: k === 1 ? "hours until the next arrival" : `hours until the ${k}th arrival`, range: [0, top], gridcolor: t.grid }, yaxis: { title: "density", rangemode: "tozero", gridcolor: t.grid } }), cfg);
      // memorylessness, using s = t = mean gap 1/λ
      const s1 = 1 / lam, n1 = gaps.filter((g) => g > s1).length, n2 = gaps.filter((g) => g > 2 * s1).length;
      $("ppMem").textContent = `P(T > ${s1.toFixed(2)} h) = ${(n1 / gaps.length).toFixed(3)}, and P(T > ${(2 * s1).toFixed(2)} h | T > ${s1.toFixed(2)} h) = ${(n2 / n1).toFixed(3)}. Theory: both e⁻¹ = 0.368.`;
    }
    rS.addEventListener("input", () => { simulate(); draw(); });
    kS.addEventListener("input", draw);
    $("ppNew").addEventListener("click", () => { seed++; simulate(); draw(); live(); });
    $("ppLive").addEventListener("click", live);
    window.onRetheme.push(draw);
    simulate();
    if (!reduceMotion) clock = 0;
    draw();
    onVisible($("ppTimeline"), live);
  })();

  /* =========================================================
     4. STUDENT-t vs NORMAL: heavy tails
  ========================================================= */
  (function () {
    if (!$("tPlot")) return;
    const nS = $("tNu");
    let scale = "linear";
    const tpdf = (x, nu) => Math.exp(lgamma((nu + 1) / 2) - lgamma(nu / 2) - 0.5 * Math.log(nu * Math.PI) - ((nu + 1) / 2) * Math.log(1 + (x * x) / nu));
    const ttail = (x, nu) => betai(nu / 2, 0.5, nu / (nu + x * x)); // P(|T| > x)
    function draw() {
      const t = PT(), nu = +nS.value;
      $("tNuVal").textContent = nu;
      const xs = linspace(-7, 7, 401);
      $("tTail").textContent = `${ttail(3, nu).toFixed(4)} for Student-t vs ${(2 * (1 - Phi(3))).toFixed(4)} for the normal (${(ttail(3, nu) / (2 * (1 - Phi(3)))).toFixed(1)}× as likely)`;
      $("tVarOut").textContent = nu > 2 ? (nu / (nu - 2)).toFixed(3) : nu === 2 ? "infinite" : "undefined (even the mean is undefined at ν = 1)";
      Plotly.react("tPlot", [
        { x: xs, y: xs.map((x) => npdf(x, 0, 1)), mode: "lines", name: "Normal(0, 1)", line: { color: "#38bdf8", width: 3 } },
        { x: xs, y: xs.map((x) => tpdf(x, nu)), mode: "lines", name: `Student-t, ν = ${nu}`, line: { color: t.amber, width: 3 } },
      ], lay(t, {
        xaxis: { title: "x", gridcolor: t.grid },
        yaxis: scale === "log" ? { title: "density (log scale)", type: "log", range: [-12, 0], gridcolor: t.grid, exponentformat: "power" } : { title: "density", rangemode: "tozero", gridcolor: t.grid },
        shapes: [3, -3].map((x) => ({ type: "line", x0: x, x1: x, yref: "paper", y0: 0, y1: 1, line: { color: t.zero, dash: "dot", width: 1 } })),
      }), cfg);
    }
    pillGroup("tscale", (v) => { scale = v; draw(); });
    nS.addEventListener("input", draw);
    player($("tPlay"), 260, () => {
      if (+nS.value >= 30) return false;
      nS.value = +nS.value + 1; draw();
    }, () => { nS.value = 1; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     5. MULTIVARIATE GAUSSIAN: ellipses, eigenvectors, conditioning
  ========================================================= */
  (function () {
    if (!$("mvnPlot")) return;
    const s1S = $("mvS1"), s2S = $("mvS2"), rS = $("mvRho"), cS = $("mvC");
    const r = rng(7), Z = Array.from({ length: 600 }, () => [gauss(r), gauss(r)]);
    function eig(a, b, c) {
      const m = (a + c) / 2, d = Math.sqrt(((a - c) / 2) ** 2 + b * b);
      const l1 = m + d, l2 = m - d;
      let u = Math.abs(b) < 1e-12 ? (a >= c ? [1, 0] : [0, 1]) : [b, l1 - a];
      const nu = Math.hypot(u[0], u[1]);
      u = [u[0] / nu, u[1] / nu];
      return { l1, l2, u1: u, u2: [-u[1], u[0]] };
    }
    function draw() {
      const t = PT(), s1 = +s1S.value, s2 = +s2S.value, rho = +rS.value, c = +cS.value;
      $("mvS1Val").textContent = s1.toFixed(2);
      $("mvS2Val").textContent = s2.toFixed(2);
      $("mvRhoVal").textContent = rho.toFixed(2);
      $("mvCVal").textContent = c.toFixed(2);
      const a = s1 * s1, b = rho * s1 * s2, cc = s2 * s2, E = eig(a, b, cc);
      const X = Z.map(([z1, z2]) => [s1 * z1, s2 * (rho * z1 + Math.sqrt(1 - rho * rho) * z2)]);
      const ell = (rad) => {
        const th = linspace(0, 2 * Math.PI, 121);
        return {
          x: th.map((q) => rad * (Math.sqrt(E.l1) * Math.cos(q) * E.u1[0] + Math.sqrt(E.l2) * Math.sin(q) * E.u2[0])),
          y: th.map((q) => rad * (Math.sqrt(E.l1) * Math.cos(q) * E.u1[1] + Math.sqrt(E.l2) * Math.sin(q) * E.u2[1])),
        };
      };
      const e1 = ell(1), e2 = ell(2);
      const slope = (rho * s2) / s1, cm = slope * c, cv = s2 * s2 * (1 - rho * rho);
      const R = 5.5;
      const arrow = (u, l, name) => ({ x: Math.sqrt(l) * u[0], y: Math.sqrt(l) * u[1], ax: 0, ay: 0, axref: "x", ayref: "y", showarrow: true, arrowhead: 2, arrowwidth: 2.5, arrowcolor: t.amber, text: "", hovertext: name });
      Plotly.react("mvnPlot", [
        { x: X.map((p) => p[0]), y: X.map((p) => p[1]), mode: "markers", name: "samples", marker: { size: 4, color: "rgba(56,189,248,0.35)" }, hoverinfo: "skip" },
        { x: e1.x, y: e1.y, mode: "lines", name: "Mahalanobis distance 1 (39% of mass)", line: { color: "#a78bfa", width: 2.5 } },
        { x: e2.x, y: e2.y, mode: "lines", name: "distance 2 (86%)", line: { color: "#a78bfa", width: 1.5, dash: "dash" } },
        { x: [-R, R], y: [-slope * R, slope * R], mode: "lines", name: "E[x₂ | x₁] (a straight line)", line: { color: "#4ade80", width: 2.5 } },
        { x: [c], y: [cm], mode: "markers", showlegend: false, marker: { size: 11, color: "#4ade80", line: { color: t.bg, width: 2 } }, hovertemplate: "E[x₂ | x₁ = %{x:.2f}] = %{y:.2f}<extra></extra>" },
      ], lay(t, {
        margin: { l: 44, r: 12, t: 10, b: 44 },
        xaxis: { title: "x₁", range: [-R, R], gridcolor: t.grid, zerolinecolor: t.zero },
        yaxis: { title: "x₂", range: [-R, R], scaleanchor: "x", gridcolor: t.grid, zerolinecolor: t.zero },
        shapes: [{ type: "line", x0: c, x1: c, y0: -R, y1: R, line: { color: t.amber, width: 2, dash: "dot" } }],
        annotations: [arrow(E.u1, E.l1, "eigenvector 1"), arrow(E.u2, E.l2, "eigenvector 2")],
      }), cfg);
      const ys = linspace(-R, R, 301);
      Plotly.react("mvnCond", [
        { x: ys, y: ys.map((y) => npdf(y, 0, s2)), mode: "lines", name: "marginal p(x₂)", line: { color: "#38bdf8", width: 2.5, dash: "dash" } },
        { x: ys, y: ys.map((y) => npdf(y, cm, Math.sqrt(cv))), mode: "lines", fill: "tozeroy", fillcolor: "rgba(74,222,128,0.25)", name: `conditional p(x₂ | x₁ = ${c.toFixed(2)})`, line: { color: "#4ade80", width: 3 } },
      ], lay(t, { xaxis: { title: "x₂", range: [-R, R], gridcolor: t.grid }, yaxis: { title: "density", rangemode: "tozero", gridcolor: t.grid } }), cfg);
      $("mvSigma").textContent = `Σ = [[${a.toFixed(2)}, ${b.toFixed(2)}], [${b.toFixed(2)}, ${cc.toFixed(2)}]]`;
      $("mvEig").textContent = `eigenvalues λ₁ = ${E.l1.toFixed(2)}, λ₂ = ${E.l2.toFixed(2)} (arrows have length √λ)`;
      $("mvCondTxt").textContent = `E[x₂ | x₁ = ${c.toFixed(2)}] = ${cm.toFixed(2)}, Var = ${cv.toFixed(2)} (marginal variance ${(s2 * s2).toFixed(2)})`;
    }
    [s1S, s2S, rS, cS].forEach((s) => s.addEventListener("input", draw));
    let dir = 1, legs = 0;
    player($("mvPlay"), 40, () => {
      let c = +cS.value + dir * 0.05;
      if (c > 3 || c < -3) { dir = -dir; legs++; c = Math.max(-3, Math.min(3, c)); if (legs >= 2) { cS.value = c; draw(); return false; } }
      cS.value = c.toFixed(2); draw();
    }, () => { legs = 0; dir = 1; cS.value = -3; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     6. BETA–BERNOULLI: updating a belief one flight at a time
  ========================================================= */
  (function () {
    if (!$("betaPlot")) return;
    const aS = $("btA"), bS = $("btB"), pS = $("btTrue");
    let data = [], r = rng(5);
    const P = linspace(0.002, 0.998, 499);
    const lbeta = (a, b) => lgamma(a) + lgamma(b) - lgamma(a + b);
    const bdens = (p, a, b) => Math.exp((a - 1) * Math.log(p) + (b - 1) * Math.log(1 - p) - lbeta(a, b));
    function add(n) {
      const p = +pS.value;
      for (let i = 0; i < n; i++) data.push(r() < p ? 1 : 0);
      draw();
    }
    function draw() {
      const t = PT(), a = +aS.value, b = +bS.value, truth = +pS.value;
      $("btAVal").textContent = a.toFixed(1);
      $("btBVal").textContent = b.toFixed(1);
      $("btTrueVal").textContent = truth.toFixed(2);
      const n = data.length, k = data.reduce((s, x) => s + x, 0);
      const A = a + k, B = b + n - k;
      const prior = P.map((p) => bdens(p, a, b)), post = P.map((p) => bdens(p, A, B));
      const tr = [
        { x: P, y: prior, mode: "lines", name: `prior Beta(${a.toFixed(1)}, ${b.toFixed(1)})`, line: { color: t.zero, width: 2, dash: "dash" } },
        { x: P, y: post, mode: "lines", fill: "tozeroy", fillcolor: "rgba(74,222,128,0.22)", name: `posterior Beta(${A.toFixed(1)}, ${B.toFixed(1)})`, line: { color: "#4ade80", width: 3 } },
      ];
      if (n > 0) {
        const ll = P.map((p) => k * Math.log(p) + (n - k) * Math.log(1 - p)), mx = Math.max(...ll), pm = Math.max(...post);
        tr.splice(1, 0, { x: P, y: ll.map((v) => Math.exp(v - mx) * pm), mode: "lines", name: "likelihood (rescaled)", line: { color: "#38bdf8", width: 1.5 } });
      }
      const ymax = Math.max(...prior, ...post) * 1.08;
      Plotly.react("betaPlot", tr, lay(t, {
        margin: { l: 52, r: 12, t: 30, b: 44 }, xaxis: { title: "p = on-time rate of the new route", range: [0, 1], gridcolor: t.grid },
        yaxis: { title: "density", range: [0, ymax], gridcolor: t.grid },
        shapes: [{ type: "line", x0: truth, x1: truth, yref: "paper", y0: 0, y1: 1, line: { color: t.amber, width: 2, dash: "dot" } }],
        annotations: [{ x: truth, y: 1, yref: "paper", text: "true rate", showarrow: false, yanchor: "bottom", font: { color: t.amber, size: 12 } }],
      }), cfg);
      // exact credible interval: invert the regularized incomplete beta by bisection
      const q = (u) => { let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (betai(A, B, m) < u) lo = m; else hi = m; } return (lo + hi) / 2; };
      $("btData").textContent = n ? `${k} on time out of ${n}` : "no flights observed yet";
      $("btMLE").textContent = n ? (k / n).toFixed(3) : "undefined (0/0)";
      $("btMean").textContent = (A / (A + B)).toFixed(3);
      $("btMAP").textContent = A > 1 && B > 1 ? ((A - 1) / (A + B - 2)).toFixed(3) : "at the boundary";
      $("btCI").textContent = `[${q(0.025).toFixed(3)}, ${q(0.975).toFixed(3)}]`;
      $("btShrink").textContent = `${((a + b) / (a + b + n) * 100).toFixed(0)}% prior mean + ${((n / (a + b + n)) * 100).toFixed(0)}% data`;
      const last = data.slice(-40);
      $("btSeq").innerHTML = last.length
        ? (n > 40 ? "… " : "") + last.map((x) => `<span style="color:${x ? "#4ade80" : "#f87171"}" title="${x ? "on time" : "delayed"}">●</span>`).join("")
        : "&nbsp;";
    }
    $("btOne").addEventListener("click", () => add(1));
    $("bt10").addEventListener("click", () => add(10));
    $("btReset").addEventListener("click", () => { fly.stop(); data = []; draw(); });
    let target = 0;
    const fly = player($("btPlay"), 110, () => {
      if (data.length >= target) return false;
      add(1);
    }, () => { target = data.length + 100; });
    [aS, bS].forEach((s) => s.addEventListener("input", draw));
    pS.addEventListener("input", () => { data = []; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     7. EXPONENTIAL FAMILY: the log-partition function A(η)
  ========================================================= */
  (function () {
    if (!$("efA")) return;
    const eS = $("efEta");
    let fam = "bern";
    const sig = (z) => 1 / (1 + Math.exp(-z));
    const F = {
      bern: { range: [-5, 5], def: 1, A: (e) => Math.log1p(Math.exp(e)), dA: sig, d2A: (e) => sig(e) * (1 - sig(e)), map: (e) => `p = σ(η) = ${sig(e).toFixed(3)}` },
      pois: { range: [-2.5, 2.5], def: 1, A: Math.exp, dA: Math.exp, d2A: Math.exp, map: (e) => `λ = e^η = ${Math.exp(e).toFixed(3)}` },
      gauss: { range: [-3, 3], def: 1, A: (e) => (e * e) / 2, dA: (e) => e, d2A: () => 1, map: (e) => `μ = η = ${e.toFixed(3)} (σ² fixed at 1)` },
    };
    function setup() {
      const f = F[fam];
      [eS.min, eS.max, eS.step, eS.value] = [f.range[0], f.range[1], 0.05, f.def];
      draw();
    }
    function draw() {
      const t = PT(), f = F[fam], e = +eS.value;
      $("efEtaVal").textContent = e.toFixed(2);
      const m = f.dA(e), v = f.d2A(e);
      $("efMap").textContent = f.map(e);
      $("efMean").textContent = m.toFixed(3);
      $("efVar").textContent = v.toFixed(3);
      const es = linspace(f.range[0], f.range[1], 201), w = (f.range[1] - f.range[0]) * 0.18;
      Plotly.react("efA", [
        { x: es, y: es.map(f.A), mode: "lines", name: "log-partition A(η)", line: { color: "#a78bfa", width: 3 } },
        { x: [e - w, e + w], y: [f.A(e) - w * m, f.A(e) + w * m], mode: "lines", name: `tangent: slope A′(η) = mean = ${m.toFixed(3)}`, line: { color: "#4ade80", width: 3 } },
        { x: [e], y: [f.A(e)], mode: "markers", showlegend: false, marker: { size: 11, color: "#4ade80", line: { color: t.bg, width: 2 } } },
      ], lay(t, { xaxis: { title: "natural parameter η", gridcolor: t.grid }, yaxis: { title: "A(η)", gridcolor: t.grid } }), cfg);
      let tr, xa;
      if (fam === "bern") {
        tr = [{ type: "bar", x: [0, 1], y: [1 - m, m], name: "Bernoulli PMF", marker: { color: ["rgba(148,163,184,0.6)", "#38bdf8"] } }];
        xa = { title: "x", tickvals: [0, 1], range: [-0.7, 1.7], gridcolor: t.grid };
      } else if (fam === "pois") {
        const K = Math.max(10, Math.ceil(m + 4 * Math.sqrt(m))), ks = Array.from({ length: K + 1 }, (_, i) => i);
        tr = [{ type: "bar", x: ks, y: ks.map((k) => pois(k, m)), name: "Poisson PMF", marker: { color: "#38bdf8" } }];
        xa = { title: "x", gridcolor: t.grid };
      } else {
        const xs = linspace(-6, 6, 241);
        tr = [{ x: xs, y: xs.map((x) => npdf(x, m, 1)), mode: "lines", fill: "tozeroy", fillcolor: "rgba(56,189,248,0.25)", name: "Normal density", line: { color: "#38bdf8", width: 3 } }];
        xa = { title: "x", range: [-6, 6], gridcolor: t.grid };
      }
      Plotly.react("efDist", tr, lay(t, {
        bargap: 0.3, margin: { l: 52, r: 12, t: 30, b: 44 }, xaxis: xa, yaxis: { title: "probability / density", rangemode: "tozero", gridcolor: t.grid },
        shapes: [{ type: "line", x0: m, x1: m, yref: "paper", y0: 0, y1: 1, line: { color: "#4ade80", width: 2.5, dash: "dot" } }],
        annotations: [{ x: m, y: 1, yref: "paper", yanchor: "bottom", text: `mean = A′(η) = ${m.toFixed(2)}`, showarrow: false, font: { color: "#4ade80", size: 12 } }],
      }), cfg);
    }
    let dir = 1, legs = 0;
    const roll = player($("efPlay"), 40, () => {
      const f = F[fam];
      let e = +eS.value + dir * 0.06;
      if (e > f.range[1] || e < f.range[0]) { dir = -dir; legs++; e = Math.max(f.range[0], Math.min(f.range[1], e)); if (legs >= 2) { eS.value = e; draw(); return false; } }
      eS.value = e.toFixed(2); draw();
    }, () => { legs = 0; dir = 1; eS.value = F[fam].range[0]; draw(); });
    pillGroup("ef", (v) => { roll.stop(); fam = v; setup(); });
    eS.addEventListener("input", draw);
    window.onRetheme.push(draw);
    setup();
  })();
})();
