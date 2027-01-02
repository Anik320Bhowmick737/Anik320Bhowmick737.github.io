/* =========================================================
   SCHRÖDINGER: worked-by-hand figures and real numbers
   Needs js/theme.js (PT), js/article.js (onRetheme), Plotly
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 56, r: 24, t: 10, b: 46 }, legend: { orientation: "h", y: -0.22 } }, extra);
  const cfg = { displayModeBar: false, responsive: true };
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6", amber: "#f59e0b" };
  const redraws = [];
  window.onRetheme = window.onRetheme || [];
  window.onRetheme.push(() => redraws.forEach((f) => f()));
  const HBAR = 1.054571817e-34, ME = 9.1093837e-31, EV = 1.602176634e-19, HC = 1239.84198; // eV·nm
  const sci = (v, d = 2) => { const e = Math.floor(Math.log10(Math.abs(v))); const m = v / 10 ** e; return `${m.toFixed(d)}×10<sup>${e}</sup>`; };
  const f = (v, d) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);

  /* ---------- 1. how fast packets spread: τ = 2mσ₀²/ħ ---------- */
  (function () {
    const host = $("spTab"); if (!host) return;
    const rows = [
      ["electron", ME, 1e-10, "0.1 nm (an atom's size)"],
      ["electron", ME, 1e-9, "1 nm"],
      ["C₆₀ molecule (buckyball)", 1.197e-24, 1e-9, "1 nm"],
      ["dust grain, 1 microgram", 1e-9, 1e-6, "1 µm"],
    ];
    const human = (t) => t < 1e-9 ? `${sci(t)} s` : t < 1 ? `${(t * 1e6).toPrecision(3)} µs` : t < 3.15e7 ? `${t.toPrecision(3)} s` : `about ${(Math.round(t / 3.156e7 / 1e4) * 1e4).toLocaleString("en-US")} years`;
    host.innerHTML = rows.map((r) => { const tau = (2 * r[1] * r[2] ** 2) / HBAR; return `<tr><td>${r[0]}</td><td class="mono">${sci(r[1])} kg</td><td>${r[3]}</td><td class="mono">2 · ${sci(r[1], 2)} · (${sci(r[2], 0)})² / ${sci(HBAR, 3)}</td><td class="mono"><b>${human(tau)}</b></td></tr>`; }).join("");
  })();

  /* ---------- 2. tunneling with real numbers ---------- */
  (function () {
    const host = $("tnTab"); if (!host) return;
    const E = 1, V0 = 2; // eV
    const kap = Math.sqrt(2 * ME * (V0 - E) * EV) / HBAR; // 1/m
    $("tnKap").innerHTML = `${sci(kap, 2)} m⁻¹, so \\(1/\\kappa = ${(1e9 / kap).toFixed(3)}\\) nm`;
    host.innerHTML = [0.25, 0.5, 1, 2].map((a) => {
      const ka = kap * a * 1e-9, sh = Math.sinh(ka), T = 1 / (1 + (V0 * V0 * sh * sh) / (4 * E * (V0 - E)));
      const Tap = 16 * (E / V0) * (1 - E / V0) * Math.exp(-2 * ka);
      return `<tr><td class="mono">${a}</td><td class="mono">${ka.toFixed(3)}</td><td class="mono">${sh.toFixed(3)}</td><td class="mono"><b>${T < 1e-3 ? sci(T) : T.toFixed(4)}</b></td><td class="mono">${Tap < 1e-3 ? sci(Tap) : Tap.toFixed(4)}</td><td>${T < 1e-3 ? "1 in " + Math.round(1 / T).toLocaleString("en-US") : (100 * T).toFixed(1) + "%"}</td></tr>`;
    }).join("");
    if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([$("tnKap")]).catch(() => {});
  })();

  /* ---------- 3. electron in a box: energies and the photon it emits ---------- */
  (function () {
    const sl = $("qdL"); if (!sl) return;
    function wl2rgb(w) {
      let r = 0, g = 0, b = 0;
      if (w >= 380 && w < 440) { r = (440 - w) / 60; b = 1; } else if (w < 490) { g = (w - 440) / 50; b = 1; } else if (w < 510) { g = 1; b = (510 - w) / 20; } else if (w < 580) { r = (w - 510) / 70; g = 1; } else if (w < 645) { r = 1; g = (645 - w) / 65; } else if (w <= 750) { r = 1; }
      return `rgb(${Math.round(255 * r)},${Math.round(255 * g)},${Math.round(255 * b)})`;
    }
    function draw() {
      const L = +sl.value; $("qdLv").textContent = L.toFixed(2);
      const E1 = (Math.PI ** 2 * HBAR ** 2) / (2 * ME * (L * 1e-9) ** 2) / EV;
      const lam = HC / (3 * E1);
      const vis = lam >= 380 && lam <= 750;
      $("qdOut").innerHTML = `L = ${L.toFixed(2)} nm: E₁ = π²ħ²/(2mL²) = <b>${E1.toFixed(3)} eV</b>, E₂ = 4E₁ = ${(4 * E1).toFixed(3)} eV, E₃ = 9E₁ = ${(9 * E1).toFixed(3)} eV. ` +
        `Dropping from n = 2 to n = 1 releases E₂ − E₁ = 3E₁ = ${(3 * E1).toFixed(3)} eV, a photon of wavelength 1240 eV·nm / ${(3 * E1).toFixed(3)} eV = <b>${lam.toFixed(0)} nm</b> ` +
        (vis ? "(visible light)" : lam < 380 ? "(ultraviolet, invisible)" : "(infrared, invisible)");
      const sw = $("qdSw"); sw.style.background = vis ? wl2rgb(lam) : "repeating-linear-gradient(45deg, rgba(148,163,184,.25) 0 8px, transparent 8px 16px)";
      sw.textContent = vis ? "" : lam < 380 ? "UV" : "IR";
      // level diagram
      const t = PT(), tr = [];
      for (let n = 1; n <= 3; n++) tr.push({ x: [0, L], y: [n * n * E1, n * n * E1], mode: "lines", line: { color: [C.blue, C.green, C.purple][n - 1], width: 3 }, name: `E${n} = ${(n * n * E1).toFixed(2)} eV` });
      for (let n = 1; n <= 3; n++) { const xs = [], ys = []; for (let i = 0; i <= 80; i++) { const x = (L * i) / 80; xs.push(x); ys.push(n * n * E1 + 0.35 * E1 * Math.sin((n * Math.PI * x) / L)); } tr.push({ x: xs, y: ys, mode: "lines", line: { color: [C.blue, C.green, C.purple][n - 1], width: 1.5, dash: "dot" }, showlegend: false, hoverinfo: "skip" }); }
      tr.push({ x: [0, 0, L, L], y: [11 * E1, 0, 0, 11 * E1], mode: "lines", line: { color: t.fg, width: 3 }, showlegend: false, hoverinfo: "skip" });
      Plotly.react("qdPlot", tr, lay(t, { xaxis: { title: "position in the box (nm)", gridcolor: t.grid, range: [-0.05 * L, 1.05 * L] }, yaxis: { title: "energy (eV)", gridcolor: t.grid, range: [0, 10.5 * E1] } }), cfg);
    }
    sl.addEventListener("input", draw); redraws.push(draw); draw();
  })();

  /* ---------- 4. finite well: graphical solution ---------- */
  (function () {
    const sl = $("fwZ"); if (!sl) return;
    function roots(z0) {
      const out = [];
      const fe = (z) => Math.tan(z) - Math.sqrt(Math.max(0, (z0 * z0) / (z * z) - 1));
      const fo = (z) => -1 / Math.tan(z) - Math.sqrt(Math.max(0, (z0 * z0) / (z * z) - 1));
      for (let n = 0; n * (Math.PI / 2) < z0; n++) {
        const lo = n * (Math.PI / 2) + 1e-9, hi = Math.min(z0, (n + 1) * (Math.PI / 2) - 1e-9), g = n % 2 === 0 ? fe : fo;
        if (g(lo) * g(hi) > 0) continue;
        let a = lo, b = hi; for (let k = 0; k < 80; k++) { const m = (a + b) / 2; if (g(a) * g(m) <= 0) b = m; else a = m; }
        out.push([(a + b) / 2, n % 2 === 0 ? "even" : "odd"]);
      }
      return out;
    }
    function draw() {
      const z0 = +sl.value, t = PT(); $("fwZv").textContent = z0.toFixed(1);
      const tr = [], N = 900, zmax = Math.max(z0 + 1, 4);
      const rhs = { x: [], y: [] };
      for (let i = 1; i <= N; i++) { const z = (z0 * i) / N; rhs.x.push(z); rhs.y.push(Math.sqrt(Math.max(0, (z0 * z0) / (z * z) - 1))); }
      for (let n = 0; n * (Math.PI / 2) < zmax; n++) {
        const xs = [], ys = [];
        for (let i = 1; i < 120; i++) { const z = n * (Math.PI / 2) + (i / 120) * (Math.PI / 2); xs.push(z); ys.push(n % 2 === 0 ? Math.tan(z) : -1 / Math.tan(z)); }
        tr.push({ x: xs, y: ys, mode: "lines", line: { color: n % 2 === 0 ? C.blue : C.pink, width: 2 }, name: n === 0 ? "tan z (even states)" : n === 1 ? "−cot z (odd states)" : "", showlegend: n < 2, hoverinfo: "skip" });
      }
      tr.push({ x: rhs.x, y: rhs.y, mode: "lines", line: { color: C.amber, width: 3 }, name: "√(z₀²/z² − 1)" });
      const R = roots(z0);
      tr.push({ x: R.map((r) => r[0]), y: R.map((r) => Math.sqrt(Math.max(0, (z0 * z0) / (r[0] * r[0]) - 1))), mode: "markers", marker: { size: 12, color: C.green, line: { color: t.fg, width: 1 } }, name: "bound states" });
      Plotly.react("fwPlot", tr, lay(t, { xaxis: { title: "z = a√(2m(E + V₀))/ħ", gridcolor: t.grid, range: [0, zmax] }, yaxis: { gridcolor: t.grid, range: [0, 6] } }), cfg);
      $("fwOut").innerHTML = `z₀ = ${z0.toFixed(1)}: ${R.length} bound state${R.length === 1 ? "" : "s"} (${R.map((r, i) => `z${String.fromCharCode(8321 + i)} = ${r[0].toFixed(3)}, ${r[1]}`).join("; ")}). ` +
        `Depth below the rim, as a fraction of the well depth: ${R.map((r) => (1 - (r[0] * r[0]) / (z0 * z0)).toFixed(3)).join(", ")}. Count = ⌈2z₀/π⌉ = ${Math.ceil((2 * z0) / Math.PI)}.`;
    }
    sl.addEventListener("input", draw); redraws.push(draw); draw();
  })();

  /* ---------- 5. the box on a grid: matrix eigenvalues by hand ---------- */
  (function () {
    const host = $("hmTab"); if (!host) return;
    const ex = (n) => (Math.PI * Math.PI * n * n) / 2;
    host.innerHTML = [4, 8, 16, 32, 64].map((N, i, A) => {
      const E = (n) => N * N * (1 - Math.cos((n * Math.PI) / N));
      const err = E(1) - ex(1), perr = i ? (A[i - 1] ** 2 * (1 - Math.cos(Math.PI / A[i - 1])) - ex(1)) / err : null;
      return `<tr><td class="mono">${N}</td><td class="mono">1/${N}</td><td class="mono">${N - 1}</td><td class="mono">${E(1).toFixed(4)}</td><td class="mono">${f(err, 4)}</td><td class="mono">${perr ? perr.toFixed(2) : ""}</td><td class="mono">${N > 3 ? E(3).toFixed(3) : ""}</td></tr>`;
    }).join("") + `<tr class="best"><td>exact</td><td></td><td></td><td class="mono">${ex(1).toFixed(4)}</td><td></td><td></td><td class="mono">${ex(3).toFixed(3)}</td></tr>`;
  })();

  /* ---------- 6. variational energies by hand ---------- */
  (function () {
    const host = $("vaTab"); if (!host) return;
    const Eh = (a) => a / 2 + 1 / (8 * a), Eq = (a) => a / 2 + 3 / (16 * a * a);
    const aq = Math.cbrt(3 / 4);
    const As = [0.25, 0.5, 0.75, aq, 1.0, 1.5];
    host.innerHTML = As.map((a) => `<tr class="${Math.abs(a - 0.5) < 1e-9 ? "best" : ""}"><td class="mono">${a === aq ? a.toFixed(4) + " (=∛(3/4))" : a}</td><td class="mono">${(a / 2).toFixed(4)}</td><td class="mono">${(1 / (8 * a)).toFixed(4)}</td><td class="mono"><b>${Eh(a).toFixed(4)}</b></td><td class="mono">${(3 / (16 * a * a)).toFixed(4)}</td><td class="mono" style="${a === aq ? "outline:2px solid #4ade80" : ""}"><b>${Eq(a).toFixed(4)}</b></td></tr>`).join("") +
      `<tr><td>true ground state</td><td></td><td></td><td class="mono">0.5000</td><td></td><td class="mono">0.6680</td></tr>`;
  })();
})();
