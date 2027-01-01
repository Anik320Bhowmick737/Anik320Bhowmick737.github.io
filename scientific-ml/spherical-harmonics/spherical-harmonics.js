/* =========================================================
   SPHERICAL HARMONICS & ORBITALS: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 52, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const SIGN = [[0, "#2563eb"], [0.5, "#e2e8f0"], [1, "#dc2626"]]; // blue negative, red positive
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const sup = (v) => String(v).split("").map((c) => SUP[c] || c).join("");
  const fmtE = (v) => (Math.abs(v) < 1e-12 ? "< 10⁻¹²" : v.toExponential(1));

  /* ---------- the mathematics (checked against exact values) ---------- */
  const FACT = [1]; for (let k = 1; k <= 40; k++) FACT[k] = FACT[k - 1] * k;
  // associated Legendre P_l^m(x) for m ≥ 0, by the standard stable recurrence, without the (−1)^m phase
  function legendreP(l, m, x) {
    let pmm = 1; const s = Math.sqrt(Math.max(0, 1 - x * x));
    for (let k = 1; k <= m; k++) pmm *= (2 * k - 1) * s;
    if (l === m) return pmm;
    let pm1 = x * (2 * m + 1) * pmm;
    if (l === m + 1) return pm1;
    let pl = 0;
    for (let ll = m + 2; ll <= l; ll++) { pl = ((2 * ll - 1) * x * pm1 - (ll + m - 1) * pmm) / (ll - m); pmm = pm1; pm1 = pl; }
    return pl;
  }
  const Nlm = (l, m) => Math.sqrt(((2 * l + 1) / (4 * Math.PI)) * (FACT[l - m] / FACT[l + m]));
  // real spherical harmonic: cos(mφ) for m > 0, sin(|m|φ) for m < 0
  function Y(l, m, th, ph) {
    const am = Math.abs(m), base = Nlm(l, am) * legendreP(l, am, Math.cos(th));
    if (m === 0) return base;
    return Math.SQRT2 * base * (m > 0 ? Math.cos(am * ph) : Math.sin(am * ph));
  }
  const Yxyz = (l, m, x, y, z) => { const r = Math.hypot(x, y, z) || 1; return Y(l, m, Math.acos(Math.max(-1, Math.min(1, z / r))), Math.atan2(y, x)); };
  // Gauss–Legendre quadrature in cos θ, uniform in φ: exact for the degrees used here
  function gaussLegendre(n) {
    const x = [], w = [];
    for (let i = 1; i <= n; i++) {
      let z = Math.cos((Math.PI * (i - 0.25)) / (n + 0.5)), pp = 0;
      for (let it = 0; it < 100; it++) {
        let p1 = 1, p2 = 0;
        for (let j = 1; j <= n; j++) { const p3 = p2; p2 = p1; p1 = ((2 * j - 1) * z * p2 - (j - 1) * p3) / j; }
        pp = (n * (z * p1 - p2)) / (z * z - 1);
        const z1 = z; z = z1 - p1 / pp; if (Math.abs(z - z1) < 1e-15) break;
      }
      x.push(z); w.push(2 / ((1 - z * z) * pp * pp));
    }
    return { x, w };
  }
  const NT = 40, NF = 80, GL = gaussLegendre(NT);
  const Q = []; // quadrature points: { th, ph, x, y, z, w }
  for (let i = 0; i < NT; i++) { const th = Math.acos(GL.x[i]); for (let j = 0; j < NF; j++) { const ph = (2 * Math.PI * j) / NF; Q.push({ th, ph, x: Math.sin(th) * Math.cos(ph), y: Math.sin(th) * Math.sin(ph), z: GL.x[i], w: (GL.w[i] * 2 * Math.PI) / NF }); } }
  const LMAX = 16, lmIndex = (l, m) => l * l + l + m;
  let QB = null; // basis values at the quadrature points, computed on first use
  function quadBasis() {
    if (QB) return QB;
    QB = [];
    for (let l = 0; l <= LMAX; l++) for (let m = -l; m <= l; m++) QB[lmIndex(l, m)] = Float64Array.from(Q, (q) => Y(l, m, q.th, q.ph));
    return QB;
  }
  // a θ–φ grid for drawing surfaces
  const GT = 61, GF = 121, TH = Array.from({ length: GT }, (_, i) => (Math.PI * i) / (GT - 1)), PH = Array.from({ length: GF }, (_, j) => (2 * Math.PI * j) / (GF - 1));
  function surface(fn, lobes, t, extra = {}) {
    // fn(θ, φ) gives the value; lobes: radius = |value| / max, else a unit sphere
    const V = TH.map((th) => PH.map((ph) => fn(th, ph)));
    let mx = 1e-12; V.forEach((row) => row.forEach((v) => (mx = Math.max(mx, Math.abs(v)))));
    const X = [], Yc = [], Z = [];
    TH.forEach((th, i) => {
      const xr = [], yr = [], zr = [];
      PH.forEach((ph, j) => { const r = lobes ? Math.abs(V[i][j]) / mx : 1; xr.push(r * Math.sin(th) * Math.cos(ph)); yr.push(r * Math.sin(th) * Math.sin(ph)); zr.push(r * Math.cos(th)); });
      X.push(xr); Yc.push(yr); Z.push(zr);
    });
    return Object.assign({ type: "surface", x: X, y: Yc, z: Z, surfacecolor: V, colorscale: SIGN, cmin: -(extra.cmax || mx), cmax: extra.cmax || mx, showscale: false, lighting: { ambient: 0.75, diffuse: 0.55, specular: 0.15, roughness: 0.8 }, hoverinfo: "skip" }, extra.trace || {});
  }
  const scene3d = (t, R = 1.05, extra = {}) => Object.assign({
    xaxis: { range: [-R, R], title: "x", showbackground: false, gridcolor: t.grid, zerolinecolor: t.zero, showticklabels: false },
    yaxis: { range: [-R, R], title: "y", showbackground: false, gridcolor: t.grid, zerolinecolor: t.zero, showticklabels: false },
    zaxis: { range: [-R, R], title: "z", showbackground: false, gridcolor: t.grid, zerolinecolor: t.zero, showticklabels: false },
    aspectmode: "cube", camera: { eye: { x: 1.45, y: 1.35, z: 0.95 } },
  }, extra);

  // names and Cartesian forms of the real harmonics
  const NAMES = {
    0: { 0: ["s", "1 (a constant)"] },
    1: { "-1": ["p<sub>y</sub>", "y"], 0: ["p<sub>z</sub>", "z"], 1: ["p<sub>x</sub>", "x"] },
    2: { "-2": ["d<sub>xy</sub>", "xy"], "-1": ["d<sub>yz</sub>", "yz"], 0: ["d<sub>z²</sub>", "3z² − 1"], 1: ["d<sub>xz</sub>", "xz"], 2: ["d<sub>x²−y²</sub>", "x² − y²"] },
    3: { "-3": ["f<sub>y(3x²−y²)</sub>", "y(3x² − y²)"], "-2": ["f<sub>xyz</sub>", "xyz"], "-1": ["f<sub>yz²</sub>", "y(5z² − 1)"], 0: ["f<sub>z³</sub>", "z(5z² − 3)"], 1: ["f<sub>xz²</sub>", "x(5z² − 1)"], 2: ["f<sub>z(x²−y²)</sub>", "z(x² − y²)"], 3: ["f<sub>x(x²−3y²)</sub>", "x(x² − 3y²)"] },
  };
  const plain = (h) => h.replace(/<sub>/g, "_").replace(/<\/sub>/g, "");
  const letter = (l) => "spdfghi"[l];

  /* =========================================================
     1. THE SHAPES
  ========================================================= */
  (function () {
    if (!$("yPlot")) return;
    let l = 2, m = 0, mode = "lobes";
    function mPills() {
      const box = $("ymPills");
      box.querySelectorAll("button").forEach((b) => b.remove());
      for (let k = -l; k <= l; k++) {
        const b = document.createElement("button");
        b.className = "pill-btn" + (k === m ? " active" : "");
        b.innerHTML = NAMES[l] ? `${k} · ${NAMES[l][k][0]}` : String(k);
        b.addEventListener("click", () => { m = k; mPills(); draw(); });
        box.appendChild(b);
      }
    }
    function draw() {
      const t = PT();
      Plotly.react("yPlot", [surface((th, ph) => Y(l, m, th, ph), mode === "lobes", t)], lay(t, { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: scene3d(t), uirevision: "y" }), cfg);
      let norm = 0; for (const q of Q) norm += q.w * Y(l, m, q.th, q.ph) ** 2;
      const nm = NAMES[l] ? plain(NAMES[l][m][0]) : `${letter(l)} (l = ${l}, m = ${m})`, cart = NAMES[l] ? NAMES[l][m][1] : null;
      $("yOut").textContent = `${nm}: l = ${l}, m = ${m}.` + (cart ? ` On the unit sphere it is proportional to ${cart}.` : "") + ` Nodal lines: ${Math.abs(m)} through the poles + ${l - Math.abs(m)} circle${l - Math.abs(m) === 1 ? "" : "s"} of latitude = ${l} in all. Check: ∫ Y² dΩ = ${norm.toFixed(6)}.`;
    }
    pillGroup("yl", (v) => { l = +v; m = Math.max(-l, Math.min(l, m)); mPills(); draw(); });
    pillGroup("yd", (v) => { mode = v; draw(); });
    window.onRetheme.push(draw);
    mPills(); draw();
  })();

  /* =========================================================
     2. BUILDING ANY PATTERN
  ========================================================= */
  (function () {
    if (!$("eSpec")) return;
    const unit = (a, b) => { const th = (a * Math.PI) / 180, ph = (b * Math.PI) / 180; return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]; };
    const A = unit(35, 20), B = unit(100, 150), Cc = unit(120, 280), Nb = unit(25, 60);
    const PAT = {
      blobs: (x, y, z) => Math.exp((x * A[0] + y * A[1] + z * A[2] - 1) / 0.08) + 0.8 * Math.exp((x * B[0] + y * B[1] + z * B[2] - 1) / 0.12) - 0.7 * Math.exp((x * Cc[0] + y * Cc[1] + z * Cc[2] - 1) / 0.1),
      cap: (x, y, z) => (z > Math.cos((35 * Math.PI) / 180) ? 1 : 0),
      cube: (x, y, z) => x ** 4 + y ** 4 + z ** 4,
      band: (x, y, z) => (Math.abs(x * Nb[0] + y * Nb[1] + z * Nb[2]) < Math.sin((20 * Math.PI) / 180) ? 1 : 0),
    };
    let pat = "blobs", coef = null, fq = null;
    function project() {
      const B2 = quadBasis(), f = PAT[pat];
      fq = Float64Array.from(Q, (q) => f(q.x, q.y, q.z));
      coef = new Float64Array((LMAX + 1) ** 2);
      for (let k = 0; k < coef.length; k++) { let s = 0; const b = B2[k]; for (let i = 0; i < Q.length; i++) s += Q[i].w * fq[i] * b[i]; coef[k] = s; }
    }
    function draw() {
      const t = PT(), L = +$("eL").value, f = PAT[pat];
      $("eLVal").textContent = L;
      const approx = (th, ph) => { let s = 0; const x = Math.sin(th) * Math.cos(ph), y = Math.sin(th) * Math.sin(ph), z = Math.cos(th); for (let l = 0; l <= L; l++) for (let m = -l; m <= l; m++) { const c = coef[lmIndex(l, m)]; if (Math.abs(c) > 1e-12) s += c * Yxyz(l, m, x, y, z); } return s; };
      let cm = 0; TH.forEach((th) => PH.forEach((ph) => (cm = Math.max(cm, Math.abs(f(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)))))));
      const sc = scene3d(t, 1.05, { xaxis: { visible: false, range: [-1.05, 1.05] }, yaxis: { visible: false, range: [-1.05, 1.05] }, zaxis: { visible: false, range: [-1.05, 1.05] } });
      const title = (txt) => [{ text: txt, showarrow: false, x: 0.5, y: 1, xref: "paper", yref: "paper", yanchor: "top", font: { color: t.fg, size: 13 } }];
      Plotly.react("ePlotA", [surface((th, ph) => f(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)), false, t, { cmax: cm })], lay(t, { margin: { l: 0, r: 0, t: 24, b: 0 }, scene: sc, uirevision: "e", annotations: title("the pattern") }), cfg);
      Plotly.react("ePlotB", [surface(approx, false, t, { cmax: cm })], lay(t, { margin: { l: 0, r: 0, t: 24, b: 0 }, scene: sc, uirevision: "e", annotations: title(`degrees 0 to ${L}`) }), cfg);
      const Cl = [], ls = [];
      for (let l = 0; l <= LMAX; l++) { let s = 0; for (let m = -l; m <= l; m++) s += coef[lmIndex(l, m)] ** 2; Cl.push(Math.max(s, 1e-16)); ls.push(l); }
      Plotly.react("eSpec", [{ type: "bar", x: ls, y: Cl, marker: { color: ls.map((l) => (l <= L ? "#38bdf8" : t.zero)) }, hovertemplate: "l = %{x}: C = %{y:.3e}<extra></extra>" }],
        lay(t, { xaxis: { title: "degree l", gridcolor: t.grid, dtick: 1 }, yaxis: { title: "power C_l = Σ_m a²", type: "log", gridcolor: t.grid, exponentformat: "power" }, bargap: 0.2 }), cfg);
      // error of the approximation, on the quadrature points
      const B2 = quadBasis(); let e2 = 0, f2 = 0;
      for (let i = 0; i < Q.length; i++) { let s = 0; for (let l = 0; l <= L; l++) for (let m = -l; m <= l; m++) s += coef[lmIndex(l, m)] * B2[lmIndex(l, m)][i]; e2 += Q[i].w * (fq[i] - s) ** 2; f2 += Q[i].w * fq[i] ** 2; }
      const kept = Cl.slice(0, L + 1).reduce((a, b) => a + b, 0), tot = Cl.reduce((a, b) => a + b, 0);
      let note = "";
      if (pat === "cube") note = " x⁴ + y⁴ + z⁴ is a polynomial of degree 4, so it is captured exactly at L = 4; and because it has the symmetry of a cube, only degrees 0 and 4 carry any power.";
      if (pat === "cap") note = " The sharp edge needs every degree: the power falls off slowly, and the approximation overshoots and ripples near the edge (the Gibbs phenomenon), just as Fourier series do at a jump.";
      if (pat === "blobs") note = " Smooth bumps are captured quickly: the power falls off fast with the degree.";
      if (pat === "band") note = " The band looks the same from opposite directions, f(−r̂) = f(r̂), while every odd-degree harmonic changes sign under that flip, so the odd degrees carry no power.";
      $("eOut").textContent = `L = ${L}: ${(L + 1) ** 2} coefficients. Relative error ${Math.sqrt(e2 / f2).toFixed(4)}; power captured ${((100 * kept) / tot).toFixed(2)}% (of degrees up to ${LMAX}).` + note;
    }
    $("eL").addEventListener("input", draw);
    pillGroup("ep", (v) => { pat = v; project(); draw(); });
    window.onRetheme.push(draw);
    let started = false;
    const go = () => { if (started) return; started = true; project(); draw(); };
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && go(), { rootMargin: "300px" }).observe($("eSpec"));
    else go();
  })();

  /* =========================================================
     3. HOW THEY ROTATE
  ========================================================= */
  (function () {
    if (!$("rBars")) return;
    let l0 = 2, m0 = 0;
    function rotated(a) {
      // the harmonic rotated by angle a about y: evaluate it at the back-rotated direction
      const c = Math.cos(a), s = Math.sin(a);
      return (x, y, z) => Yxyz(l0, m0, c * x - s * z, y, s * x + c * z);
    }
    function draw() {
      const t = PT(), a = (+$("rA").value * Math.PI) / 180, g = rotated(a);
      $("rAVal").textContent = `${$("rA").value}°`;
      Plotly.react("rPlot", [surface((th, ph) => g(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)), true, t)], lay(t, { margin: { l: 0, r: 0, t: 0, b: 0 }, scene: scene3d(t), uirevision: "r" }), cfg);
      // project onto every harmonic up to degree l0 + 2
      const B2 = quadBasis(), gq = Q.map((q) => g(q.x, q.y, q.z));
      const inL = [], labels = []; let other = 0, same = 0;
      for (let l = 0; l <= Math.min(LMAX, l0 + 2); l++) for (let m = -l; m <= l; m++) {
        let sum = 0; const b = B2[lmIndex(l, m)]; for (let i = 0; i < Q.length; i++) sum += Q[i].w * gq[i] * b[i];
        if (l === l0) { inL.push(sum); labels.push(NAMES[l] ? plain(NAMES[l][m][0]) : `m = ${m}`); same += sum * sum; } else other += sum * sum;
      }
      Plotly.react("rBars", [{ type: "bar", x: labels, y: inL, marker: { color: inL.map((v) => (v >= 0 ? "#dc2626" : "#2563eb")) }, hovertemplate: "%{x}: %{y:.4f}<extra></extra>" }],
        lay(t, { xaxis: { title: `degree ${l0} harmonics`, gridcolor: t.grid }, yaxis: { title: "coefficient", gridcolor: t.grid, range: [-1.05, 1.05] }, bargap: 0.25 }), cfg);
      $("rOut").textContent = `After rotating by ${$("rA").value}° about y: the sum of squared coefficients within degree ${l0} is ${same.toFixed(6)}, and the total weight in every other degree (0 to ${l0 + 2}) is ${fmtE(other)}. Rotation reshuffled the ${2 * l0 + 1} harmonics of degree ${l0} and left the others untouched.`;
    }
    $("rA").addEventListener("input", draw);
    pillGroup("rh", (v) => { [l0, m0] = v.split(",").map(Number); draw(); });
    window.onRetheme.push(draw);
    let started = false;
    const go = () => { if (started) return; started = true; draw(); };
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && go(), { rootMargin: "300px" }).observe($("rBars"));
    else go();
  })();

  /* =========================================================
     4. HYDROGEN'S ORBITALS
  ========================================================= */
  (function () {
    if (!$("hCloud")) return;
    function laguerre(k, a, x) { if (k === 0) return 1; let L0 = 1, L1 = 1 + a - x; for (let j = 1; j < k; j++) { const L2 = ((2 * j + 1 + a - x) * L1 - (j + a) * L0) / (j + 1); L0 = L1; L1 = L2; } return L1; }
    const Rnl = (n, l, r) => { const rho = (2 * r) / n; return Math.sqrt(((2 / n) ** 3 * FACT[n - l - 1]) / (2 * n * FACT[n + l])) * Math.exp(-rho / 2) * rho ** l * laguerre(n - l - 1, 2 * l + 1, rho); };
    let n = 2, l = 1, m = 0, count = 8000, view = "full";
    // a simple seeded random generator, so each orbital always looks the same
    let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    function orbPills() {
      const box = $("hOrb");
      box.querySelectorAll("button").forEach((b) => b.remove());
      for (let ll = 0; ll < n; ll++) for (let mm = -ll; mm <= ll; mm++) {
        const b = document.createElement("button");
        b.className = "pill-btn" + (ll === l && mm === m ? " active" : "");
        b.innerHTML = `${n}${NAMES[ll] ? NAMES[ll][mm][0] : letter(ll)}`;
        b.addEventListener("click", () => { l = ll; m = mm; orbPills(); draw(); });
        box.appendChild(b);
      }
    }
    function draw() {
      const t = PT(), rmax = 3 * n * n + 6 * n, K = 3000, dr = rmax / K;
      // radial distribution P(r) = r² R², and its cumulative table for sampling
      const rs = [], P = [], cdf = [0];
      let norm = 0, mean = 0;
      for (let i = 0; i < K; i++) { const r = (i + 0.5) * dr, R = Rnl(n, l, r); rs.push(r); P.push(r * r * R * R); norm += P[i] * dr; mean += r * P[i] * dr; cdf.push(norm); }
      const nodes = []; for (let i = 1; i < K; i++) if (Rnl(n, l, rs[i - 1]) * Rnl(n, l, rs[i]) < 0) nodes.push((rs[i - 1] + rs[i]) / 2);
      // angular distribution: accept uniform directions with probability Y² / max Y²
      let ymax = 0; TH.forEach((th) => PH.forEach((ph) => (ymax = Math.max(ymax, Y(l, m, th, ph) ** 2))));
      seed = 1000 * n + 100 * l + m + 7;
      const xs = [], ys = [], zs = [], col = [];
      const want = count, slice = view === "slice";
      // for the slice, use the coordinate plane where this harmonic is largest
      let plane = 1;
      if (slice) { const pw = [0, 0, 0]; for (const q of Q) { const v = Y(l, m, q.th, q.ph) ** 2; pw[0] += q.w * v * (1 - q.x * q.x); pw[1] += q.w * v * (1 - q.y * q.y); pw[2] += q.w * v * (1 - q.z * q.z); } plane = pw.indexOf(Math.max(...pw)); }
      let tries = 0;
      while (xs.length < want && tries < want * 400) {
        tries++;
        const u = rnd() * norm; let lo = 0, hi = K;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cdf[mid] < u) lo = mid; else hi = mid; }
        const r = (lo + rnd()) * dr;
        let dx, dy, dz, yv;
        for (;;) { const cz = 2 * rnd() - 1, ph = 2 * Math.PI * rnd(), sz = Math.sqrt(1 - cz * cz); dx = sz * Math.cos(ph); dy = sz * Math.sin(ph); dz = cz; yv = Yxyz(l, m, dx, dy, dz); if (rnd() * ymax <= yv * yv) break; }
        const px = r * dx, py = r * dy, pz = r * dz;
        if (slice && Math.abs([px, py, pz][plane]) > 0.06 * rmax * 0.35) continue;
        xs.push(px); ys.push(py); zs.push(pz); col.push(Rnl(n, l, r) * yv >= 0 ? "#dc2626" : "#2563eb");
      }
      const rr = xs.map((x, i) => Math.hypot(x, ys[i], zs[i])).sort((a, b) => a - b), ext = (rr[Math.floor(0.97 * rr.length)] || rmax / 3) * 1.08;
      const name = `${n}${NAMES[l] ? plain(NAMES[l][m][0]) : letter(l)}`;
      Plotly.react("hCloud", [
        { type: "scatter3d", mode: "markers", x: xs, y: ys, z: zs, marker: { size: count > 10000 ? 1.4 : 1.9, color: col, opacity: 0.55 }, hoverinfo: "skip" },
        { type: "scatter3d", mode: "markers", x: [0], y: [0], z: [0], marker: { size: 4, color: t.amber }, hoverinfo: "skip" },
      ], lay(t, { margin: { l: 0, r: 0, t: 0, b: 0 }, showlegend: false, scene: scene3d(t, ext, { xaxis: { range: [-ext, ext], title: "x (a₀)", showbackground: false, gridcolor: t.grid }, yaxis: { range: [-ext, ext], title: "y (a₀)", showbackground: false, gridcolor: t.grid }, zaxis: { range: [-ext, ext], title: "z (a₀)", showbackground: false, gridcolor: t.grid } }), uirevision: "h" }), cfg);
      const exact = (3 * n * n - l * (l + 1)) / 2, pm = Math.max(...P);
      Plotly.react("hRad", [
        { x: rs, y: P, mode: "lines", name: "P(r) = r² R²", line: { color: "#38bdf8", width: 3 }, fill: "tozeroy", fillcolor: "rgba(56,189,248,0.15)" },
        { x: nodes, y: nodes.map(() => 0), mode: "markers", name: "radial nodes", marker: { color: "#f472b6", size: 10, symbol: "x" } },
        { x: [exact, exact], y: [0, pm * 1.05], mode: "lines", name: "⟨r⟩", line: { color: t.amber, width: 2, dash: "dash" } },
      ], lay(t, { xaxis: { title: "distance from the nucleus r (Bohr radii)", gridcolor: t.grid, range: [0, Math.min(rmax, ext * 1.3)] }, yaxis: { title: "radial probability P(r)", gridcolor: t.grid } }), cfg);
      const E = -13.6057 / (n * n);
      $("hOut").textContent = `${name}: n = ${n}, l = ${l}, m = ${m}. Energy ${E.toFixed(2).replace("-", "−")} eV` + (n === 1 ? " (the only orbital with n = 1)." : `, shared by all ${n * n} orbitals with n = ${n}.`) + ` Radial nodes: ${nodes.length} (n − l − 1 = ${n - l - 1})` + (nodes.length ? ` at r = ${nodes.map((v) => v.toFixed(2)).join(", ")}` : "") + `; angular nodes: ${l}. Checks: ∫ P(r) dr = ${norm.toFixed(5)}; ⟨r⟩ = ${mean.toFixed(3)} vs exact (3n² − l(l + 1))/2 = ${exact}.` + (view === "slice" ? ` Showing only dots within a thin slab through the ${"xyz"[plane] === "x" ? "yz" : "xyz"[plane] === "y" ? "xz" : "xy"} plane.` : "");
    }
    pillGroup("hn", (v) => { n = +v; l = Math.min(l, n - 1); m = Math.max(-l, Math.min(l, m)); orbPills(); draw(); });
    pillGroup("hd", (v) => { count = +v; draw(); });
    pillGroup("hv", (v) => { view = v; draw(); });
    window.onRetheme.push(draw);
    let started = false;
    const go = () => { if (started) return; started = true; orbPills(); draw(); };
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && go(), { rootMargin: "300px" }).observe($("hCloud"));
    else go();
  })();
})();
