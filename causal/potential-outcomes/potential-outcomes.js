/* =========================================================
   POTENTIAL OUTCOMES: the science table, selection bias and randomization
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const T = () => (window.PT ? PT() : { bg: "#111827", fg: "#ffffff", grid: "#1f2937" });
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
  const redraws = []; window.onRetheme = window.onRetheme || []; window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function pills(attr, cb) { const bs = [...document.querySelectorAll(`[${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { setActive(bs, b); cb(b.getAttribute(attr)); })); return bs; }
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

  /* ---------- 1. the science table: eight patients, both outcomes ---------- */
  // years of life after the operation, with surgery (Y1) and without (Y0)
  const P = [["Asha", 7, 1], ["Ben", 5, 6], ["Chen", 5, 1], ["Dara", 7, 8], ["Eli", 4, 2], ["Fay", 10, 1], ["Gus", 1, 10], ["Hana", 5, 6]];
  (function () {
    const tb = $("stTab"); if (!tb) return;
    let rule = "doctor", show = "observed", assign = [];
    function setAssign() {
      if (rule === "doctor") assign = P.map(([, y1, y0]) => (y1 > y0 ? 1 : 0));
      else if (rule === "random") { const r = rng(Math.floor(Math.random() * 1e9)), idx = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => r() - 0.5); assign = new Array(8).fill(0); idx.slice(0, 4).forEach((i) => (assign[i] = 1)); }
    }
    function draw() {
      const ate = mean(P.map(([, a, b]) => a - b));
      tb.innerHTML = P.map(([n, y1, y0], i) => {
        const t = assign[i], hid1 = show === "observed" && t === 0, hid0 = show === "observed" && t === 1;
        return `<tr><td>${n}</td><td class="mono ${hid1 ? "q" : t === 1 ? "obs" : ""}">${hid1 ? "?" : y1}</td><td class="mono ${hid0 ? "q" : t === 0 ? "obs" : ""}">${hid0 ? "?" : y0}</td><td class="mono">${show === "observed" ? "?" : (y1 - y0 > 0 ? "+" : "") + (y1 - y0)}</td><td class="mono">${t ? "surgery" : "none"}</td><td class="mono">${t ? y1 : y0}</td></tr>`;
      }).join("");
      const tr = P.filter((_, i) => assign[i]), co = P.filter((_, i) => !assign[i]);
      const m1 = tr.length ? mean(tr.map((p) => p[1])) : NaN, m0 = co.length ? mean(co.map((p) => p[2])) : NaN;
      const att = tr.length ? mean(tr.map((p) => p[1] - p[2])) : NaN, sel = tr.length && co.length ? mean(tr.map((p) => p[2])) - mean(co.map((p) => p[2])) : NaN;
      $("stOut").innerHTML = `Average causal effect over all eight (ATE): <b>${ate >= 0 ? "+" : ""}${ate.toFixed(2)}</b> years. What the data show: operated patients lived ${m1.toFixed(2)} years on average, the others ${m0.toFixed(2)}, a difference of <b>${(m1 - m0 >= 0 ? "+" : "") + (m1 - m0).toFixed(2)}</b>. ` +
        (isFinite(sel) ? `Decomposed: effect on the treated (ATT) ${att >= 0 ? "+" : ""}${att.toFixed(2)} plus selection bias ${sel >= 0 ? "+" : ""}${sel.toFixed(2)} (how much longer the operated patients would have lived <i>without</i> surgery than the others).` : "");
    }
    pills("data-str", (v) => { rule = v; setAssign(); draw(); });
    pills("data-sts", (v) => { show = v; draw(); });
    $("stDraw").addEventListener("click", () => { rule = "random"; document.querySelectorAll("[data-str]").forEach((b) => b.classList.toggle("active", b.dataset.str === "random")); setAssign(); draw(); });
    setAssign(); draw();
  })();

  /* ---------- 2. randomization distribution ---------- */
  (function () {
    if (!$("rdRun")) return;
    const N = 100, r0 = rng(31), Y0 = [], Y1 = [], sick = [];
    for (let i = 0; i < N; i++) { const s = gauss(r0); sick.push(s); Y0.push(50 - 8 * s + 5 * gauss(r0)); Y1.push(Y0[i] + 4 + 3 * s + 2 * gauss(r0)); }
    const ate = mean(Y1.map((v, i) => v - Y0[i]));
    let mode = "random", timer = null;
    function estimate(r) {
      let t;
      if (mode === "random") { const idx = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; } t = new Array(N).fill(0); idx.slice(0, N / 2).forEach((i) => (t[i] = 1)); }
      else t = sick.map((s) => (r() < 1 / (1 + Math.exp(-2 * s)) ? 1 : 0)); // sicker patients more likely to be treated
      const a = [], b = []; t.forEach((v, i) => (v ? a.push(Y1[i]) : b.push(Y0[i])));
      return mean(a) - mean(b);
    }
    function draw(est) {
      const t = T(), m = est.length ? mean(est) : 0, sd = est.length > 1 ? Math.sqrt(est.reduce((s, v) => s + (v - m) ** 2, 0) / (est.length - 1)) : 0;
      Plotly.react("rdPlot", [{ x: est.slice(), type: "histogram", xbins: { start: -20, end: 20, size: 0.5 }, marker: { color: mode === "random" ? "#38bdf8" : "#f43f5e" }, name: "estimates" }, { x: [ate, ate], y: [0, Math.max(10, est.length / 8)], mode: "lines", line: { color: "#4ade80", width: 3, dash: "dash" }, name: `true ATE ${ate.toFixed(2)}` }],
        lay(t, { bargap: 0.05, xaxis: { title: "difference in mean outcome, treated − untreated", range: [-20, 15], gridcolor: t.grid }, yaxis: { title: "number of assignments", gridcolor: t.grid }, legend: { x: 0.02, y: 0.98 } }), cfg);
      $("rdOut").innerHTML = est.length ? `${est.length} ${mode === "random" ? "random assignments (50 of 100 treated)" : "assignments in which sicker patients were more likely to be treated"}: the estimates average <b>${m.toFixed(2)}</b> (true ATE ${ate.toFixed(2)}) with a spread (standard error) of ${sd.toFixed(2)}.` + (mode === "random" ? " Centered on the truth: randomization is unbiased, and the spread shrinks as 1/√n." : " Centered far from the truth, however many times you repeat it: more data does not fix confounding.") : "";
    }
    function run() {
      if (timer) clearInterval(timer);
      const r = rng(Math.floor(Math.random() * 1e9)), est = [];
      timer = setInterval(() => { for (let k = 0; k < 40 && est.length < 2000; k++) est.push(estimate(r)); draw(est); if (est.length >= 2000) { clearInterval(timer); timer = null; } }, 30);
    }
    pills("data-rdm", (v) => { mode = v; });
    $("rdRun").addEventListener("click", run);
    draw([]); redraws.push(() => draw([]));
  })();
})();
