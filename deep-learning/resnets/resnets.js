/* =========================================================
   RESNETS & MODERN CNNS: figures and worked examples
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
   Nothing animates until the reader presses a button.
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const cfg = { responsive: true, displayModeBar: false };
  const T = () => (window.PT ? PT() : { bg: "#111827", fg: "#ffffff", grid: "#1f2937", zero: "#64748b", amber: "#facc15" });
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const fg = () => T().fg;
  const redraws = [];
  window.onRetheme = window.onRetheme || [];
  window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function pills(attr, cb) { const bs = [...document.querySelectorAll(`[${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { setActive(bs, b); cb(b.getAttribute(attr)); })); return bs; }
  function arrow(svg, x1, y1, x2, y2, col, w) {
    el(svg, "line", { x1, y1, x2, y2, stroke: col, "stroke-width": w || 1.6 });
    const a = Math.atan2(y2 - y1, x2 - x1), s = 7;
    el(svg, "path", { d: `M${x2},${y2} L${x2 - s * Math.cos(a - 0.45)},${y2 - s * Math.sin(a - 0.45)} L${x2 - s * Math.cos(a + 0.45)},${y2 - s * Math.sin(a + 0.45)} Z`, fill: col });
  }
  function box(svg, x, y, w, h, col, label, sub, op) {
    el(svg, "rect", { x, y, width: w, height: h, rx: 7, fill: col, "fill-opacity": op === undefined ? 0.22 : op, stroke: col });
    el(svg, "text", { x: x + w / 2, y: y + h / 2 + (sub ? -2 : 5), "text-anchor": "middle", "font-size": 13, "font-weight": 600, fill: fg() }, label);
    if (sub) el(svg, "text", { x: x + w / 2, y: y + h / 2 + 14, "text-anchor": "middle", "font-size": 11, fill: fg(), opacity: 0.8 }, sub);
  }
  const C = { blue: "#38bdf8", amber: "#f59e0b", green: "#4ade80", red: "#f43f5e", violet: "#a78bfa", gray: "#94a3b8", pink: "#f472b6" };

  /* =========================================================
     1. SHATTERED GRADIENTS: dy/dx of a 1-input network
  ========================================================= */
  (function () {
    if (!$("grPlot")) return;
    const D = 100, NX = 256, LMAX = 50, xs = Array.from({ length: NX }, (_, i) => -2 + (4 * i) / (NX - 1));
    // run both networks once to depth 50, recording dy/dx at every depth
    function simulate(res) {
      const r = rng(3), Win = Array.from({ length: D }, () => gauss(r));
      let H = xs.map((x) => Float64Array.from(Win, (w) => w * x)), G = xs.map(() => Float64Array.from(Win));
      const Wout = Array.from({ length: D }, () => gauss(r) / Math.sqrt(D));
      const read = () => G.map((g) => g.reduce((s, v, i) => s + v * Wout[i], 0));
      const out = [read()];
      for (let l = 0; l < LMAX; l++) {
        const W = new Float64Array(D * D), sc = Math.sqrt(2 / D);
        for (let i = 0; i < D * D; i++) W[i] = gauss(r) * sc;
        const NH = [], NG = [];
        for (let n = 0; n < NX; n++) {
          const h = H[n], g = G[n], nh = new Float64Array(D), ng = new Float64Array(D);
          for (let i = 0; i < D; i++) { let s1 = 0, s2 = 0; const o = i * D; for (let j = 0; j < D; j++) if (h[j] > 0) { s1 += W[o + j] * h[j]; s2 += W[o + j] * g[j]; } nh[i] = s1; ng[i] = s2; }
          NH.push(nh); NG.push(ng);
        }
        // batch normalization over the 256 inputs (statistics held fixed when differentiating)
        for (let i = 0; i < D; i++) {
          let m = 0, v = 0; for (let n = 0; n < NX; n++) m += NH[n][i]; m /= NX;
          for (let n = 0; n < NX; n++) v += (NH[n][i] - m) ** 2; const sd = Math.sqrt(v / NX) + 1e-5;
          for (let n = 0; n < NX; n++) { NH[n][i] = (NH[n][i] - m) / sd; NG[n][i] /= sd; }
        }
        if (res) for (let n = 0; n < NX; n++) for (let i = 0; i < D; i++) { H[n][i] += NH[n][i]; G[n][i] += NG[n][i]; }
        else { H = NH; G = NG; }
        out.push(read());
      }
      return out;
    }
    let P = null, R = null;
    function corr1(v) { const n = v.length, m = v.reduce((a, b) => a + b, 0) / n; let num = 0, den = 0; for (let i = 0; i < n; i++) { den += (v[i] - m) ** 2; if (i) num += (v[i] - m) * (v[i - 1] - m); } return num / den; }
    const s = $("grL"), sv = $("grLv");
    function draw() {
      if (!P) { P = simulate(false); R = simulate(true); }
      const L = +s.value; sv.textContent = L;
      const gp = P[L], gr = R[L], t = T();
      const sc = (v) => { const m = Math.max(...v.map(Math.abs)) || 1; return v.map((x) => x / m); };
      Plotly.react("grPlot", [
        { x: xs, y: sc(gp), mode: "lines", name: "plain network", line: { color: C.red, width: 1.6 } },
        { x: xs, y: sc(gr), mode: "lines", name: "residual network", line: { color: C.green, width: 1.6 }, xaxis: "x2", yaxis: "y2" },
      ], lay(t, { grid: { rows: 2, columns: 1, pattern: "independent", roworder: "top to bottom" }, margin: { l: 58, r: 12, t: 20, b: 46 }, legend: { orientation: "h", x: 0, y: 1.08 },
        xaxis: { gridcolor: t.grid, showticklabels: false }, yaxis: { title: "∂y/∂x (scaled)", gridcolor: t.grid, range: [-1.1, 1.1] },
        xaxis2: { title: "input x", gridcolor: t.grid }, yaxis2: { title: "∂y/∂x (scaled)", gridcolor: t.grid, range: [-1.1, 1.1] } }), cfg);
      const cp = corr1(gp), cr = corr1(gr);
      $("grOut").innerHTML = `${L} layers. Correlation between the gradients at neighboring inputs (1 = smooth, 0 = unrelated): plain <b>${cp.toFixed(2)}</b>, residual <b>${cr.toFixed(2)}</b>.` + (cp < 0.3 ? " The plain network's gradient has shattered into noise; the residual one still changes smoothly." : "");
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* =========================================================
     2. THREE BLOCKS BY HAND: plain vs residual, forward and backward
  ========================================================= */
  (function () {
    const svg = $("rsSvg"); if (!svg) return;
    const w = [0.5, -0.2, 0.3];
    let step = 0; // 0..3 forward, 4 backward
    function draw() {
      svg.innerHTML = ""; const f = fg();
      const rows = [{ y: 30, res: false, name: "plain: h ← w·h" }, { y: 170, res: true, name: "residual: h ← h + w·h" }];
      rows.forEach((R) => {
        el(svg, "text", { x: 10, y: R.y - 8, "font-size": 13, "font-weight": 700, fill: f }, R.name);
        let h = 1;
        const vals = [1];
        w.forEach((wk) => { h = R.res ? h + wk * h : wk * h; vals.push(h); });
        for (let k = 0; k <= 3; k++) {
          const x = 20 + k * 175, on = k <= step;
          el(svg, "rect", { x, y: R.y, width: 70, height: 40, rx: 7, fill: on ? C.blue : C.gray, "fill-opacity": on ? 0.28 : 0.1, stroke: on ? C.blue : C.gray });
          el(svg, "text", { x: x + 35, y: R.y + 17, "text-anchor": "middle", "font-size": 11, fill: f, opacity: 0.8 }, k === 0 ? "x" : "h" + k);
          el(svg, "text", { x: x + 35, y: R.y + 33, "text-anchor": "middle", "font-size": 14, "font-weight": 700, fill: f }, on ? (+vals[k].toFixed(3)).toString() : "?");
          if (k < 3) {
            const bx = x + 90, on2 = k < step;
            el(svg, "rect", { x: bx, y: R.y + 4, width: 66, height: 32, rx: 6, fill: C.violet, "fill-opacity": on2 ? 0.3 : 0.1, stroke: C.violet });
            el(svg, "text", { x: bx + 33, y: R.y + 25, "text-anchor": "middle", "font-size": 12, fill: f }, `× ${w[k]}`);
            arrow(svg, x + 70, R.y + 20, bx, R.y + 20, C.gray);
            arrow(svg, bx + 66, R.y + 20, x + 175, R.y + 20, C.gray);
            if (R.res) {
              el(svg, "path", { d: `M${x + 60},${R.y + 40} C${x + 60},${R.y + 72} ${x + 185},${R.y + 72} ${x + 185},${R.y + 44}`, fill: "none", stroke: C.green, "stroke-width": on2 ? 2.4 : 1.2, "stroke-dasharray": on2 ? "" : "4 3" });
              el(svg, "text", { x: x + 122, y: R.y + 76, "text-anchor": "middle", "font-size": 11, fill: C.green }, "+ skip");
            }
          }
        }
        if (step >= 4) {
          const d = R.res ? w.map((a) => `(1 + ${a})`).join(" · ") + ` = ${(w.reduce((p, a) => p * (1 + a), 1)).toFixed(3)}` : w.join(" · ") + ` = ${(w.reduce((p, a) => p * a, 1)).toFixed(3)}`;
          el(svg, "text", { x: 20, y: R.y + 98, "font-size": 13, fill: R.res ? C.green : C.red, "font-weight": 600 }, "∂h3/∂x = " + d);
        }
      });
      const msg = [
        "Both networks start from x = 1. Press Next block.",
        "Block 1. Plain: 0.5 × 1 = 0.5. Residual: 1 + 0.5 × 1 = 1.5, the input plus a change.",
        "Block 2. Plain: −0.2 × 0.5 = −0.1. Residual: 1.5 + (−0.2)(1.5) = 1.2.",
        "Block 3. Plain: 0.3 × (−0.1) = −0.03: the signal has shrunk to 3% and flipped sign. Residual: 1.2 + 0.3 × 1.2 = 1.56.",
        "Backward. The plain derivative is a product of three small numbers, −0.03; the residual one multiplies (1 + w) factors, 1.56. A hundred plain blocks with |w| ≈ 0.5 would give about 10⁻³⁰; the residual product stays near 1 when the changes are small.",
      ];
      $("rsOut").innerHTML = msg[step];
    }
    $("rsNext").addEventListener("click", () => { step = (step + 1) % 5; $("rsNext").textContent = step === 4 ? "↺ Start again" : step === 3 ? "Backward pass ▶" : "Next block ▶"; draw(); });
    draw(); redraws.push(draw);
  })();

  /* =========================================================
     3. UNRAVELED PATHS: the 8 terms of the residual derivative
  ========================================================= */
  (function () {
    const tb = $("ptTab"); if (!tb) return;
    const w = [0.5, -0.2, 0.3], paths = [];
    for (let m = 0; m < 8; m++) { const used = [0, 1, 2].filter((k) => m & (1 << k)); paths.push(used); }
    paths.sort((a, b) => a.length - b.length);
    let n = 0, sum = 0;
    function row(p) {
      const v = p.reduce((q, k) => q * w[k], 1); sum += v;
      const tr = document.createElement("tr");
      const route = p.length ? "x → " + p.map((k) => "block " + (k + 1)).join(" → ") + " → y" : "x → skip, skip, skip → y";
      tr.innerHTML = `<td>${route}</td><td class="mono">${p.length}</td><td class="mono">${p.length ? p.map((k) => w[k]).join(" × ") : "1"}</td><td class="mono">${(+v.toFixed(4))}</td><td class="mono"><b>${(+sum.toFixed(4))}</b></td>`;
      tb.appendChild(tr);
    }
    $("ptNext").addEventListener("click", () => {
      if (n >= 8) { tb.innerHTML = ""; n = 0; sum = 0; $("ptNext").textContent = "Next path ▶"; $("ptOut").textContent = ""; return; }
      row(paths[n]); n++;
      if (n === 8) { $("ptNext").textContent = "↺ Clear"; $("ptOut").innerHTML = "All 2³ = 8 paths: their sum is <b>1.56</b>, the same as the product (1.5)(0.8)(1.3). The one path that skips everything contributes 1, and the short paths contribute most of the rest."; }
    });
    $("ptAll").addEventListener("click", () => { tb.innerHTML = ""; n = 0; sum = 0; while (n < 8) { row(paths[n]); n++; } $("ptNext").textContent = "↺ Clear"; $("ptOut").innerHTML = "All 2³ = 8 paths: their sum is <b>1.56</b>, the same as the product (1.5)(0.8)(1.3)."; });
  })();

  (function () {
    if (!$("plPlot")) return;
    const s = $("plL"), sv = $("plLv");
    function lnC(n, k) { let r = 0; for (let i = 1; i <= k; i++) r += Math.log(n - k + i) - Math.log(i); return r; }
    function draw() {
      const n = +s.value, t = T(); sv.textContent = n;
      const x = [], y = [];
      for (let k = 0; k <= n; k++) { x.push(k); y.push(Math.exp(lnC(n, k) - n * Math.log(2)) * 100); }
      Plotly.react("plPlot", [{ x, y, type: "bar", marker: { color: x.map((k) => (k <= Math.round(n * 0.32) ? C.green : C.blue)) }, hovertemplate: "length %{x}: %{y:.3g}% of paths<extra></extra>" }],
        lay(t, { showlegend: false, xaxis: { title: "path length (blocks passed through)", gridcolor: t.grid }, yaxis: { title: "% of all paths", gridcolor: t.grid } }), cfg);
      const mean = n / 2, sd = Math.sqrt(n) / 2;
      $("plOut").innerHTML = `${n} blocks give 2<sup>${n}</sup> ≈ ${Math.pow(2, n).toExponential(1).replace("e+", " × 10^")} paths. Their lengths follow a binomial distribution: mean ${mean}, and 95% lie between ${Math.max(0, Math.round(mean - 2 * sd))} and ${Math.round(mean + 2 * sd)} blocks. No path is as long as the network.`;
    }
    s.addEventListener("input", draw); draw(); redraws.push(draw);
  })();

  /* =========================================================
     4. VARIANCE THROUGH RESIDUAL BLOCKS (simulated)
  ========================================================= */
  (function () {
    if (!$("vrPlot")) return;
    const D = 96, N = 64, L = 30, r = rng(11);
    function randW() { const m = new Float64Array(D * D); const s = Math.sqrt(2 / D); for (let i = 0; i < D * D; i++) m[i] = gauss(r) * s; return m; }
    const Ws = Array.from({ length: L }, randW);
    const X0 = Array.from({ length: N }, () => Float64Array.from({ length: D }, () => gauss(r)));
    function layer(m, h, bn) {
      // optional batch norm of h over the batch, then ReLU, then W
      let a = h.map((v) => Float64Array.from(v));
      if (bn) for (let j = 0; j < D; j++) { let mu = 0, s2 = 0; for (let b = 0; b < N; b++) mu += a[b][j]; mu /= N; for (let b = 0; b < N; b++) s2 += (a[b][j] - mu) ** 2; const sd = Math.sqrt(s2 / N) + 1e-5; for (let b = 0; b < N; b++) a[b][j] = (a[b][j] - mu) / sd; }
      return a.map((v) => { const o = new Float64Array(D); for (let i = 0; i < D; i++) { let s = 0; const k = i * D; for (let j = 0; j < D; j++) if (v[j] > 0) s += m[k + j] * v[j]; o[i] = s; } return o; });
    }
    const variance = (h) => { let s = 0, n = 0; h.forEach((v) => v.forEach((x) => { s += x * x; n++; })); return s / n; };
    function run(mode) {
      let h = X0.map((v) => Float64Array.from(v)); const out = [variance(h)];
      for (let l = 0; l < L; l++) {
        const f = layer(Ws[l], h, mode === "bn");
        if (mode === "plain") h = f;
        else if (mode === "half") h = h.map((v, b) => v.map((x, i) => (x + f[b][i]) / Math.SQRT2));
        else h = h.map((v, b) => v.map((x, i) => x + f[b][i]));
        out.push(variance(h));
      }
      return out;
    }
    const data = { plain: run("plain"), res: run("res"), half: run("half"), bn: run("bn") };
    function draw() {
      const t = T(), x = Array.from({ length: L + 1 }, (_, i) => i);
      Plotly.react("vrPlot", [
        { x, y: data.res, name: "residual, He init", mode: "lines+markers", line: { color: C.red }, marker: { size: 5 } },
        { x, y: data.bn, name: "residual, BatchNorm first in each branch", mode: "lines+markers", line: { color: C.green }, marker: { size: 5 } },
        { x, y: data.half, name: "residual, sum scaled by 1/√2", mode: "lines+markers", line: { color: C.blue }, marker: { size: 5 } },
        { x, y: data.plain, name: "plain, He init", mode: "lines", line: { color: C.gray, dash: "dot" } },
      ], lay(t, { margin: { l: 64, r: 12, t: 10, b: 90 }, xaxis: { title: "block", gridcolor: t.grid }, yaxis: { title: "activation variance (log scale)", type: "log", gridcolor: t.grid }, legend: { orientation: "h", y: -0.3 } }), cfg);
      $("vrOut").innerHTML = `After 30 blocks (measured on 64 random inputs, 96 units): He init alone <b>${data.res[L].toExponential(1)}</b> (≈ 2<sup>30</sup> = 1.1 × 10<sup>9</sup>), with BatchNorm <b>${data.bn[L].toFixed(1)}</b> (≈ 31, linear growth), with the 1/√2 rescaling <b>${data.half[L].toFixed(2)}</b>.`;
    }
    draw(); redraws.push(draw);
  })();

  /* =========================================================
     5. RESNET STAGES: shapes and parameter counts
  ========================================================= */
  const RN = { 18: [[2, 2, 2, 2], false], 34: [[3, 4, 6, 3], false], 50: [[3, 4, 6, 3], true], 101: [[3, 4, 23, 3], true], 152: [[3, 8, 36, 3], true] };
  const RNMETA = { 18: [1.8, 69.76], 34: [3.6, 73.31], 50: [4.1, 76.13], 101: [7.8, 77.37], 152: [11.5, 78.31] };
  function resnetStages(depth) {
    const [blocks, bott] = RN[depth], widths = [64, 128, 256, 512];
    const conv = (k, ci, co) => k * k * ci * co, bn = (c) => 2 * c;
    const st = [{ name: "stem", detail: "7×7 conv, 64, stride 2 + 3×3 max pool, stride 2", out: [56, 56, 64], p: conv(7, 3, 64) + bn(64), n: 1 }];
    let cin = 64, hw = 56;
    blocks.forEach((n, s) => {
      const wd = widths[s], out = bott ? 4 * wd : wd; let p = 0;
      if (s > 0) hw /= 2;
      for (let b = 0; b < n; b++) {
        p += bott ? conv(1, cin, wd) + bn(wd) + conv(3, wd, wd) + bn(wd) + conv(1, wd, out) + bn(out) : conv(3, cin, wd) + bn(wd) + conv(3, wd, wd) + bn(wd);
        if (cin !== out) p += conv(1, cin, out) + bn(out);
        cin = out;
      }
      st.push({ name: "conv" + (s + 2) + "_x", detail: `${n} × ` + (bott ? `[1×1, ${wd} · 3×3, ${wd} · 1×1, ${out}]` : `[3×3, ${wd} · 3×3, ${wd}]`) + (s > 0 ? ", first block stride 2" : ""), out: [hw, hw, out], p, n });
    });
    st.push({ name: "head", detail: "global average pool + 1000-way fully connected", out: [1, 1, 1000], p: cin * 1000 + 1000, n: 1 });
    return st;
  }
  (function () {
    const svg = $("rnSvg"); if (!svg) return;
    let depth = 50, step = 0;
    function draw() {
      const st = resnetStages(depth); svg.innerHTML = ""; const f = fg();
      const cols = [C.gray, C.blue, C.violet, C.pink, C.amber, C.green];
      let x = 34;
      const maxC = Math.log2(2048);
      st.forEach((s, i) => {
        const on = i <= step;
        const h = i === st.length - 1 ? 20 : 30 + 120 * (s.out[0] / 56) ;
        const wdt = i === st.length - 1 ? 18 : 10 + 14 * (Math.log2(s.out[2]) - 5) / (maxC - 5) * 3;
        const y = 110 - h / 2;
        el(svg, "rect", { x, y, width: wdt, height: h, rx: 3, fill: cols[i], "fill-opacity": on ? 0.45 : 0.08, stroke: cols[i], "stroke-opacity": on ? 1 : 0.35 });
        el(svg, "text", { x: x + wdt / 2, y: 196, "text-anchor": "middle", "font-size": 11, fill: f, opacity: on ? 1 : 0.4 }, s.name);
        el(svg, "text", { x: x + wdt / 2, y: 212, "text-anchor": "middle", "font-size": 10.5, fill: f, opacity: on ? 0.85 : 0.3 }, s.out.join("×"));
        if (i < st.length - 1) arrow(svg, x + wdt + 4, 110, x + wdt + 30, 110, C.gray);
        x += wdt + 36;
      });
      el(svg, "text", { x: 14, y: 20, "font-size": 12, fill: f, opacity: 0.8 }, "input 224×224×3 → box height ∝ map size, width ∝ log(channels)");
      let tot = 0; const tb = $("rnTab"); tb.innerHTML = "";
      st.forEach((s, i) => { tot += s.p; const tr = document.createElement("tr"); if (i === step) tr.style.background = "rgba(245,158,11,0.16)"; tr.innerHTML = `<td>${s.name}</td><td>${s.detail}</td><td class="mono">${s.out.join(" × ")}</td><td class="mono">${fmt(s.p)}</td>`; tb.appendChild(tr); });
      const s = st[step];
      $("rnOut").innerHTML = `ResNet-${depth}, ${s.name}: ${s.detail}, output ${s.out.join(" × ")}, ${fmt(s.p)} parameters. Whole network: <b>${fmt(tot)}</b> parameters, about ${RNMETA[depth][0]} billion multiply-adds per 224 × 224 image, ${RNMETA[depth][1]}% ImageNet top-1 (torchvision weights).`;
    }
    pills("data-rnd", (v) => { depth = +v; draw(); });
    $("rnNext").addEventListener("click", () => { step = (step + 1) % 6; draw(); });
    draw(); redraws.push(draw);
  })();

  /* =========================================================
     6. DENSE BLOCK: channels grow by k per layer
  ========================================================= */
  (function () {
    const svg = $("dnSvg"); if (!svg) return;
    const k0 = 64, k = 32, L = 6; let n = 0; // n layers added, 7 = transition
    const cols = [C.gray, C.blue, C.violet, C.pink, C.amber, C.green, C.red];
    function draw() {
      svg.innerHTML = ""; const f = fg();
      const shown = Math.min(n, L);
      for (let l = 0; l <= shown; l++) {
        const x = 30 + l * 95;
        // stacked input: all previous outputs
        let y = 190;
        for (let j = 0; j <= l; j++) { const hgt = (j === 0 ? k0 : k) * 0.55; y -= hgt; el(svg, "rect", { x, y, width: 34, height: hgt - 1, fill: cols[j], "fill-opacity": 0.4, stroke: cols[j] }); }
        el(svg, "text", { x: x + 17, y: 208, "text-anchor": "middle", "font-size": 11, fill: f }, (k0 + k * l) + " ch");
        el(svg, "text", { x: x + 17, y: 224, "text-anchor": "middle", "font-size": 10.5, fill: f, opacity: 0.7 }, l === 0 ? "block input" : "after layer " + l);
        if (l < shown) {
          el(svg, "rect", { x: x + 44, y: 150, width: 44, height: 30, rx: 5, fill: cols[l + 1], "fill-opacity": 0.25, stroke: cols[l + 1] });
          el(svg, "text", { x: x + 66, y: 162, "text-anchor": "middle", "font-size": 10, fill: f }, "H" + (l + 1));
          el(svg, "text", { x: x + 66, y: 175, "text-anchor": "middle", "font-size": 9.5, fill: f, opacity: 0.8 }, "+32");
          arrow(svg, x + 36, 165, x + 44, 165, C.gray);
          arrow(svg, x + 88, 165, x + 95, 165, C.gray);
        }
      }
      if (n > L) {
        const x = 30 + (L + 1) * 95 - 20;
        arrow(svg, x - 40, 165, x, 165, C.gray);
        el(svg, "rect", { x, y: 190 - 128 * 0.55, width: 34, height: 128 * 0.55, fill: C.amber, "fill-opacity": 0.5, stroke: C.amber });
        el(svg, "text", { x: x + 17, y: 208, "text-anchor": "middle", "font-size": 11, fill: f }, "128 ch");
        el(svg, "text", { x: x + 17, y: 224, "text-anchor": "middle", "font-size": 10.5, fill: f, opacity: 0.7 }, "transition");
      }
      const msgs = n === 0 ? "A dense block starts from 64 channels. Press Add layer." : n <= L ? `Layer ${n} reads all ${k0 + k * (n - 1)} channels produced so far (the input and the ${n - 1} earlier layers' outputs, concatenated), and adds ${k} new ones: ${k0 + k * n} channels. Direct connections so far: ${n * (n + 1) / 2}.` : "Transition: BatchNorm, a 1×1 convolution keeping half the channels (256 → 128, compression θ = 0.5) and 2×2 average pooling, which halves the map. The next dense block starts from these 128 channels.";
      $("dnOut").innerHTML = msgs;
      $("dnNext").textContent = n > L ? "↺ Start again" : n === L ? "Transition ▶" : "Add layer ▶";
    }
    $("dnNext").addEventListener("click", () => { n = n > L ? 0 : n + 1; draw(); });
    draw(); redraws.push(draw);
  })();

  /* =========================================================
     7. SQUEEZE AND EXCITATION ON FOUR CHANNELS
  ========================================================= */
  (function () {
    const svg = $("seSvg"); if (!svg) return;
    const z = [0.8, 0.1, 0.5, 0.3];
    const base = [[1, 0, 1, 0], [0, 1, 0, 1], [1, 1, 0, 0], [0, 0, 1, 1]];
    const maps = z.map((m, c) => { const pat = base[c]; const out = []; for (let i = 0; i < 16; i++) { const d = (pat[i % 4] - 0.5) * 0.4 * (i < 8 ? 1 : -1); out.push(Math.max(0, m + d)); } const mm = out.reduce((a, b) => a + b, 0) / 16; return out.map((v) => v + (m - mm)); });
    const W1 = [[1, 0, 1, 0], [0, 1, 0, -1]], W2 = [[2, 0], [0, 2], [-1, 1], [1, -1]];
    const a = W1.map((r) => r.reduce((s, w, j) => s + w * z[j], 0)), h = a.map((v) => Math.max(0, v));
    const e = W2.map((r) => r.reduce((s, w, j) => s + w * h[j], 0)), sg = e.map((v) => 1 / (1 + Math.exp(-v)));
    let step = 0;
    function grid(x, y, vals, scale, col) {
      for (let i = 0; i < 16; i++) { const v = vals[i] * scale; el(svg, "rect", { x: x + (i % 4) * 13, y: y + Math.floor(i / 4) * 13, width: 12, height: 12, fill: col, "fill-opacity": Math.min(1, Math.max(0.04, v)), stroke: col, "stroke-opacity": 0.3 }); }
    }
    function draw() {
      svg.innerHTML = ""; const f = fg();
      const cols = [C.blue, C.violet, C.pink, C.green];
      el(svg, "text", { x: 40, y: 18, "font-size": 12, fill: f, opacity: 0.8 }, "feature maps u");
      z.forEach((m, c) => grid(20, 28 + c * 62, maps[c], 1, cols[c]));
      if (step >= 1) {
        el(svg, "text", { x: 150, y: 18, "font-size": 12, fill: f, opacity: 0.8 }, "squeeze: z");
        z.forEach((m, c) => { arrow(svg, 76, 54 + c * 62, 140, 54 + c * 62, C.gray); el(svg, "rect", { x: 146, y: 40 + c * 62, width: 50, height: 28, rx: 5, fill: cols[c], "fill-opacity": 0.3, stroke: cols[c] }); el(svg, "text", { x: 171, y: 59 + c * 62, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: f }, m.toFixed(1)); });
      }
      if (step >= 2) {
        el(svg, "text", { x: 250, y: 18, "font-size": 12, fill: f, opacity: 0.8 }, "FC + ReLU (4 → 2)");
        h.forEach((v, i) => { el(svg, "rect", { x: 262, y: 100 + i * 60, width: 56, height: 30, rx: 5, fill: C.amber, "fill-opacity": 0.3, stroke: C.amber }); el(svg, "text", { x: 290, y: 120 + i * 60, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: f }, v.toFixed(1)); });
        for (let c = 0; c < 4; c++) for (let i = 0; i < 2; i++) if (W1[i][c]) el(svg, "line", { x1: 196, y1: 54 + c * 62, x2: 262, y2: 115 + i * 60, stroke: W1[i][c] > 0 ? C.green : C.red, "stroke-width": 1.4, opacity: 0.7 });
      }
      if (step >= 3) {
        el(svg, "text", { x: 360, y: 18, "font-size": 12, fill: f, opacity: 0.8 }, "FC + sigmoid: s");
        sg.forEach((v, c) => { el(svg, "rect", { x: 372, y: 40 + c * 62, width: 56, height: 28, rx: 5, fill: cols[c], "fill-opacity": 0.15 + 0.6 * v, stroke: cols[c] }); el(svg, "text", { x: 400, y: 59 + c * 62, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: f }, v.toFixed(3)); });
        for (let c = 0; c < 4; c++) for (let i = 0; i < 2; i++) if (W2[c][i]) el(svg, "line", { x1: 318, y1: 115 + i * 60, x2: 372, y2: 54 + c * 62, stroke: W2[c][i] > 0 ? C.green : C.red, "stroke-width": 1.4, opacity: 0.7 });
      }
      if (step >= 4) {
        el(svg, "text", { x: 480, y: 18, "font-size": 12, fill: f, opacity: 0.8 }, "scale: s · u");
        z.forEach((m, c) => { arrow(svg, 430, 54 + c * 62, 474, 54 + c * 62, C.gray); grid(480, 28 + c * 62, maps[c], sg[c], cols[c]); el(svg, "text", { x: 540, y: 58 + c * 62, "font-size": 11.5, fill: f }, `× ${sg[c].toFixed(2)}`); });
      }
      const msg = [
        "Four channels of a feature map (darker = larger). Press Next step.",
        "Squeeze: average each channel over all its positions, z_c = mean of u_c. One number per channel: (0.8, 0.1, 0.5, 0.3).",
        `First layer, W₁ (C → C/r with r = 2): a = (0.8 + 0.5, 0.1 − 0.3) = (1.3, −0.2); ReLU gives (1.3, 0).`,
        `Second layer, W₂ (C/r → C): (2.6, 0, −1.3, 1.3); sigmoid squashes each to (0, 1): s = (0.931, 0.500, 0.214, 0.786).`,
        "Scale: each channel is multiplied by its s. Channel 1 is kept almost whole, channel 3 is turned down to a fifth. The weights depend on the image: another input would give other z, hence other s.",
      ];
      $("seOut").innerHTML = msg[step];
      $("seNext").textContent = step === 4 ? "↺ Start again" : "Next step ▶";
    }
    $("seNext").addEventListener("click", () => { step = (step + 1) % 5; draw(); });
    draw(); redraws.push(draw);
  })();

  /* =========================================================
     8. RELU ON LOW-DIMENSIONAL MANIFOLDS (MobileNetV2, figure 1)
  ========================================================= */
  (function () {
    if (!$("mfPlot")) return;
    const NPT = 500, P = [];
    for (let i = 0; i < NPT; i++) { const t = (i / NPT) * 4 * Math.PI; const rr = 0.2 + t / (4 * Math.PI); P.push([rr * Math.cos(t), rr * Math.sin(t), i / NPT]); }
    let n = 2;
    function recover(n, seed) {
      const r = rng(seed), Tm = Array.from({ length: n }, () => [gauss(r), gauss(r)]);
      return P.map(([x, y]) => {
        // keep only the coordinates ReLU left positive; solve the least-squares problem on them
        let A = 0, B = 0, Dd = 0, u = 0, v = 0, k = 0;
        Tm.forEach(([p, q]) => { const z = p * x + q * y; if (z > 0) { A += p * p; B += p * q; Dd += q * q; u += p * z; v += q * z; k++; } });
        const det = A * Dd - B * B;
        if (k >= 2 && det > 1e-9) return [(Dd * u - B * v) / det, (A * v - B * u) / det];
        if (k === 1) return [u / (A + Dd), v / (A + Dd)]; // one equation: the closest point on its line
        return [0, 0];
      });
    }
    function draw() {
      const t = T(), R = recover(n, 100 + n);
      Plotly.react("mfPlot", [
        { x: P.map((p) => p[0]), y: P.map((p) => p[1]), mode: "markers", name: "input (2-D)", marker: { size: 4, color: P.map((p) => p[2]), colorscale: "Viridis" }, xaxis: "x", yaxis: "y" },
        { x: R.map((p) => p[0]), y: R.map((p) => p[1]), mode: "markers", name: `after ReLU in ${n} dimensions, mapped back`, marker: { size: 4, color: P.map((p) => p[2]), colorscale: "Viridis" }, xaxis: "x2", yaxis: "y2" },
      ], lay(t, { showlegend: false, grid: { rows: 1, columns: 2, pattern: "independent" }, margin: { l: 30, r: 10, t: 30, b: 30 },
        xaxis: { range: [-1.5, 1.5], gridcolor: t.grid, zeroline: false }, yaxis: { range: [-1.5, 1.5], gridcolor: t.grid, scaleanchor: "x", zeroline: false },
        xaxis2: { range: [-1.5, 1.5], gridcolor: t.grid, zeroline: false }, yaxis2: { range: [-1.5, 1.5], gridcolor: t.grid, scaleanchor: "x2", zeroline: false },
        annotations: [{ text: "input spiral", x: 0.22, y: 1.08, xref: "paper", yref: "paper", showarrow: false }, { text: `embed in ${n}-D, ReLU, recover`, x: 0.78, y: 1.08, xref: "paper", yref: "paper", showarrow: false }] }), cfg);
      const err = R.reduce((s, p, i) => s + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0) / NPT;
      const lost = R.filter((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1]) > 1e-6).length / NPT;
      $("mfOut").innerHTML = `Lift the 2-D spiral into ${n} dimensions with a random matrix T, apply ReLU, and recover each point as well as possible from what survives. Average error: <b>${err.toFixed(3)}</b>. ` + `${Math.round(100 * lost)}% of the points kept fewer than two positive coordinates and cannot be recovered. ` + (n <= 3 ? "In few dimensions ReLU wipes out whole parts of the spiral: that information is gone." : lost === 0 ? "In many dimensions every point keeps enough positive coordinates, and the spiral comes back exactly." : "Most of the spiral survives, but not all.");
    }
    pills("data-mfn", (v) => { n = +v; draw(); });
    draw(); redraws.push(draw);
  })();

  /* =========================================================
     9. EFFICIENTNET: compound scaling explorer and the B0–B7 curve
  ========================================================= */
  (function () {
    if (!$("efS")) return;
    const s = $("efS"), sv = $("efSv");
    function upd() {
      const p = +s.value; sv.textContent = p;
      const d = Math.pow(1.2, p), w = Math.pow(1.1, p), r = Math.pow(1.15, p);
      $("efOut").innerHTML = `φ = ${p}: depth × <b>${d.toFixed(2)}</b>, width × <b>${w.toFixed(2)}</b>, resolution × <b>${r.toFixed(2)}</b> (≈ ${Math.round(224 * r)} × ${Math.round(224 * r)} pixels). Computation grows by d · w² · r² = <b>${(d * w * w * r * r).toFixed(2)}</b> ≈ 2<sup>${p}</sup> = ${Math.pow(2, p)}.`;
      const f = fg(), svg = $("efSvg"); svg.innerHTML = "";
      const bw = 14 * w, bh = 50 * r, nl = Math.round(4 * d);
      const drawNet = (x0, label, nl, bw, bh, col) => { for (let i = 0; i < nl; i++) el(svg, "rect", { x: x0 + i * (bw + 3), y: 160 - bh, width: bw, height: bh, rx: 2, fill: col, "fill-opacity": 0.3, stroke: col }); el(svg, "text", { x: x0, y: 178, "font-size": 11.5, fill: f, opacity: 0.85 }, label); };
      drawNet(10, "B0: 4 layers shown", 4, 14, 50, C.gray);
      drawNet(150, `scaled: ${nl} layers, ${w.toFixed(2)}× wider, ${Math.round(224 * r)} px input`, nl, bw, bh, C.green);
    }
    s.addEventListener("input", upd); upd(); redraws.push(upd);
  })();

  const MODELS = [
    // name, GMACs, params (M), top-1, family
    ["VGG-16", 15.5, 138.4, 71.6, "classic"], ["GoogLeNet", 1.5, 6.6, 69.8, "classic"],
    ["ResNet-18", 1.8, 11.7, 69.8, "resnet"], ["ResNet-50", 4.1, 25.6, 76.1, "resnet"], ["ResNet-101", 7.8, 44.5, 77.4, "resnet"], ["ResNet-152", 11.5, 60.2, 78.3, "resnet"],
    ["DenseNet-121", 2.8, 8.0, 74.4, "dense"], ["DenseNet-201", 4.3, 20.0, 76.9, "dense"],
    ["SE-ResNet-50", 3.9, 28.1, 76.7, "se"],
    ["MobileNetV1", 0.57, 4.2, 70.6, "mobile"], ["MobileNetV2", 0.30, 3.4, 72.0, "mobile"],
    ["EfficientNet-B0", 0.39, 5.3, 77.1, "eff"], ["EfficientNet-B1", 0.70, 7.8, 79.1, "eff"], ["EfficientNet-B2", 1.0, 9.2, 80.1, "eff"], ["EfficientNet-B3", 1.8, 12, 81.6, "eff"], ["EfficientNet-B4", 4.2, 19, 82.9, "eff"], ["EfficientNet-B5", 9.9, 30, 83.6, "eff"], ["EfficientNet-B6", 19, 43, 84.0, "eff"], ["EfficientNet-B7", 37, 66, 84.3, "eff"],
    ["ConvNeXt-T", 4.5, 28.6, 82.1, "convnext"], ["ConvNeXt-S", 8.7, 50, 83.1, "convnext"], ["ConvNeXt-B", 15.4, 89, 83.8, "convnext"],
    ["Swin-T", 4.5, 28.3, 81.3, "vit"], ["Swin-B", 15.4, 88, 83.5, "vit"],
  ];
  const LBL = new Set(["VGG-16", "ResNet-18", "ResNet-50", "ResNet-152", "DenseNet-121", "MobileNetV2", "EfficientNet-B0", "EfficientNet-B4", "EfficientNet-B7", "ConvNeXt-T", "ConvNeXt-B", "Swin-T"]);
  const FAM = { classic: ["Classic CNNs", C.gray], resnet: ["ResNet", C.red], dense: ["DenseNet", C.violet], se: ["SENet", C.pink], mobile: ["MobileNet", C.blue], eff: ["EfficientNet", C.green], convnext: ["ConvNeXt", C.amber], vit: ["Swin (transformer)", "#e2e8f0"] };
  (function () {
    if (!$("cmpPlot")) return;
    let axis = "flops";
    function draw() {
      const t = T(), tr = [];
      Object.keys(FAM).forEach((k) => {
        const M = MODELS.filter((m) => m[4] === k);
        tr.push({ x: M.map((m) => (axis === "flops" ? m[1] : m[2])), y: M.map((m) => m[3]), text: M.map((m) => (LBL.has(m[0]) ? m[0] : "")), customdata: M.map((m) => m[0]), mode: k === "eff" || k === "resnet" || k === "convnext" ? "lines+markers+text" : "markers+text", textposition: "top center", textfont: { size: 10 }, cliponaxis: false, name: FAM[k][0], marker: { size: 9, color: k === "vit" ? t.fg : FAM[k][1] }, line: { color: k === "vit" ? t.fg : FAM[k][1], width: 1.5 }, hovertemplate: "%{customdata}: %{y}% top-1, " + (axis === "flops" ? "%{x} G multiply-adds" : "%{x}M parameters") + "<extra></extra>" });
      });
      Plotly.react("cmpPlot", tr, lay(t, { margin: { l: 58, r: 40, t: 10, b: 100 }, xaxis: { title: axis === "flops" ? "multiply-adds per image, billions (log scale)" : "parameters, millions (log scale)", type: "log", gridcolor: t.grid }, yaxis: { title: "ImageNet top-1 accuracy (%)", gridcolor: t.grid, range: [68, 86] }, legend: { orientation: "h", y: -0.28 } }), cfg);
    }
    pills("data-cmx", (v) => { axis = v; draw(); });
    draw(); redraws.push(draw);
  })();

  /* =========================================================
     10. CONVNEXT: the modernization roadmap, one change at a time
  ========================================================= */
  (function () {
    if (!$("cxPlot")) return;
    const S = [
      ["ResNet-50", 76.13, 4.09, "The starting point: torchvision's ResNet-50, trained the 2015 way (90 epochs, SGD, light augmentation)."],
      ["training recipe", 78.82, 4.09, "Same network, modern training: 300 epochs, AdamW, Mixup, CutMix, RandAugment, Random Erasing, label smoothing, stochastic depth. +2.7 points with no change to the architecture."],
      ["stage ratio 3:3:9:3", 79.36, 4.53, "Blocks per stage moved from (3, 4, 6, 3) to (3, 3, 9, 3), Swin-T's 1:1:3:1 ratio: more of the computation at 14 × 14."],
      ["patchify stem", 79.51, 4.42, "The 7 × 7 stride-2 convolution and max pool are replaced by one 4 × 4, stride-4 convolution: non-overlapping patches, like a ViT's patch embedding."],
      ["depthwise conv", 78.28, 2.35, "The 3 × 3 convolution in each bottleneck becomes depthwise (one filter per channel), the analogue of attention mixing over space per channel. Computation nearly halves and accuracy drops to 78.3%…"],
      ["width 96", 80.50, 5.27, "…which is spent on width: 64 → 96 channels in the first stage, as in Swin-T."],
      ["inverted bottleneck", 80.64, 4.64, "The block becomes narrow → wide → narrow (the hidden layer 4× wider), like a transformer's MLP and MobileNetV2."],
      ["depthwise conv moved up", 79.92, 4.07, "The depthwise convolution moves to the start of the block, before the wide 1 × 1 layers, as attention comes before the MLP. Cheaper, briefly worse…"],
      ["7 × 7 kernel", 80.57, 4.15, "…and it allows a larger kernel at little cost: 7 × 7, Swin's window size. 9 × 9 and 11 × 11 gave nothing more."],
      ["ReLU → GELU", 80.62, 4.15, "The smoother GELU of transformers replaces ReLU. No real change."],
      ["fewer activations", 81.27, 4.15, "Only one activation per block, between the two 1 × 1 layers, as in a transformer MLP. +0.7."],
      ["fewer norms", 81.41, 4.15, "Only one normalization per block, after the depthwise convolution."],
      ["BN → LN", 81.47, 4.46, "LayerNorm replaces BatchNorm: normalizing each position over its channels, not each channel over the batch."],
      ["separate downsampling", 81.97, 4.49, "Downsampling by separate 2 × 2, stride-2 convolutions between stages (with a LayerNorm), instead of a stride-2 block. This is ConvNeXt-T: 82.0% (82.1% in the final table), above Swin-T's 81.3% at the same computation."],
    ];
    let n = 1;
    function draw() {
      const t = T(), V = S.slice(0, n);
      Plotly.react("cxPlot", [
        { x: V.map((s) => s[0]), y: V.map((s) => s[2]), type: "bar", name: "GFLOPs", yaxis: "y2", marker: { color: C.blue, opacity: 0.35 }, hovertemplate: "%{y} GFLOPs<extra></extra>" },
        { x: V.map((s) => s[0]), y: V.map((s) => s[1]), mode: "lines+markers+text", name: "top-1 accuracy", text: V.map((s) => s[1].toFixed(1)), textposition: "top center", line: { color: C.amber, width: 2.5 }, marker: { size: 8 }, hovertemplate: "%{y}%<extra></extra>" },
        { x: [S[0][0], S[S.length - 1][0]], y: [81.3, 81.3], mode: "lines", name: "Swin-T, 81.3%", line: { color: t.fg, dash: "dash", width: 1.2 }, hoverinfo: "skip" },
      ], lay(t, { margin: { l: 58, r: 58, t: 10, b: 120 }, xaxis: { type: "category", categoryarray: S.map((s) => s[0]), range: [-0.5, S.length - 0.5], tickangle: -40 }, yaxis: { title: "ImageNet top-1 (%)", range: [75.5, 83], gridcolor: t.grid }, yaxis2: { title: "GFLOPs", overlaying: "y", side: "right", range: [0, 12], showgrid: false }, legend: { orientation: "h", x: 0, y: 1.02, yanchor: "bottom" } }), cfg);
      $("cxOut").innerHTML = `<b>${n}. ${S[n - 1][0]}</b> (${S[n - 1][1]}%, ${S[n - 1][2]} GFLOPs): ${S[n - 1][3]}`;
      $("cxNext").textContent = n === S.length ? "↺ Start again" : "Next change ▶";
    }
    $("cxNext").addEventListener("click", () => { n = n === S.length ? 1 : n + 1; draw(); });
    $("cxAll").addEventListener("click", () => { n = S.length; draw(); });
    draw(); redraws.push(draw);
  })();
})();
