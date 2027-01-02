/* =========================================================
   WHAT CNNS LEARN: every figure runs the real trained network
   Needs Plotly, js/theme.js (PT), js/article.js (onRetheme),
   ../cnn-lab/shapes-gen.js, ../cnn-lab/tinycnn.js, weights-a.js, weights-tag.js
   Nothing animates until the reader presses a button.
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const T = () => (window.PT ? PT() : { bg: "#111827", fg: "#ffffff", grid: "#1f2937" });
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.25 } }, extra);
  const G = window.ShapesGen, TC = window.TinyCNN;
  if (!G || !TC || !window.WEIGHTS_A) return;
  const NAMES = G.TASKS.A, net = new TC.Net(window.WEIGHTS_A), netTag = window.WEIGHTS_TAG ? new TC.Net(window.WEIGHTS_TAG) : null;
  const redraws = []; window.onRetheme = window.onRetheme || []; window.onRetheme.push(() => redraws.forEach((f) => f()));
  function setActive(btns, b) { btns.forEach((x) => x.classList.toggle("active", x === b)); }
  function pills(attr, cb) { const bs = [...document.querySelectorAll(`[${attr}]`)]; bs.forEach((b) => b.addEventListener("click", () => { setActive(bs, b); cb(b.getAttribute(attr)); })); return bs; }
  let seedCounter = 5000;
  const newImage = (cls, opts) => G.make("A", cls === undefined ? Math.floor(Math.random() * 8) : cls, 700000 + (seedCounter += 7919) + Math.floor(Math.random() * 1e5), opts);
  const argmax = (a) => { let b = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; };
  function bars(div, probs, names) {
    div.innerHTML = names.map((n, i) => `<div class="pbar"><span class="pl">${n}</span><span class="pt"><span class="pf" style="width:${(100 * probs[i]).toFixed(1)}%"></span></span><span class="pv">${(100 * probs[i]).toFixed(1)}%</span></div>`).join("");
  }
  function classSelect(sel, def) { sel.innerHTML = NAMES.map((n, i) => `<option value="${i}">${n}</option>`).join(""); sel.value = def; }

  /* ---------- 0. the lab: sample images and a live classification ---------- */
  (function () {
    const grid = $("smpGrid"); if (!grid) return;
    grid.innerHTML = "";
    NAMES.forEach((n, c) => { for (let k = 0; k < 2; k++) { const f = document.createElement("figure"), cv = document.createElement("canvas"); cv.className = "px"; TC.drawGray(cv, G.make("A", c, 4242 + 97 * c + k).img, 32, 0, 1); f.appendChild(cv); const cap = document.createElement("figcaption"); cap.textContent = n; f.appendChild(cap); grid.appendChild(f); } });
    function run() { const m = newImage(); TC.drawGray($("clsImg"), m.img, 32, 0, 1); const c = net.forward(m.img); bars($("clsBars"), c.probs, NAMES); const p = argmax(c.probs); $("clsOut").innerHTML = `True shape: <b>${m.name}</b>. The network says <b>${NAMES[p]}</b> (${(100 * c.probs[p]).toFixed(1)}%).` + (p !== m.cls ? " A mistake: it happens about once in 200 images." : ""); }
    $("clsNew").addEventListener("click", run); run();
  })();

  /* ---------- 1. first-layer filters and their responses ---------- */
  (function () {
    const fc = $("flKern"); if (!fc) return;
    const W0 = net.P.W0, b0 = net.P.b0;
    fc.innerHTML = "";
    for (let f = 0; f < 8; f++) {
      const k = W0.subarray(f * 9, f * 9 + 9), fig = document.createElement("figure"), cv = document.createElement("canvas"); cv.className = "px sm"; TC.drawSigned(cv, k, 3); fig.appendChild(cv);
      const cap = document.createElement("figcaption"); cap.textContent = "filter " + (f + 1); fig.appendChild(cap); fc.appendChild(fig);
    }
    let img = G.make("A", 3, 31337).img;
    function draw() {
      TC.drawGray($("flImg"), img, 32, 0, 1);
      const c = net.forward(img), box = $("flMaps"); box.innerHTML = "";
      for (let f = 0; f < 8; f++) { const m = c.z[0].subarray(f * 1024, (f + 1) * 1024), fig = document.createElement("figure"), cv = document.createElement("canvas"); cv.className = "px"; TC.drawSigned(cv, m, 32); fig.appendChild(cv); const cap = document.createElement("figcaption"); cap.textContent = "response " + (f + 1); fig.appendChild(cap); box.appendChild(fig); }
    }
    $("flNew").addEventListener("click", () => { img = newImage().img; draw(); });
    draw();
  })();

  /* ---------- 2. feature maps layer by layer ---------- */
  (function () {
    if (!$("acGrid")) return;
    let img = G.make("A", 7, 2718).img, layer = 0;
    function draw() {
      TC.drawGray($("acImg"), img, 32, 0, 1);
      const c = net.forward(img), maps = net.maps(c, layer), box = $("acGrid"), S = TC.SZ[layer]; box.innerHTML = "";
      let hi = 0; maps.forEach((m) => m.forEach((v) => (hi = Math.max(hi, v))));
      maps.forEach((m) => { const cv = document.createElement("canvas"); cv.className = "px " + (layer === 0 ? "" : layer === 1 ? "md" : "sm2"); TC.drawGray(cv, m, S, 0, hi || 1); box.appendChild(cv); });
      const rf = [3, 8, 18][layer], act = maps.filter((m) => Math.max(...m) > 0.05 * hi).length;
      $("acOut").innerHTML = `Layer ${layer + 1}: ${maps.length} feature maps of ${S} × ${S}. Each value looks at a ${rf} × ${rf} patch of the input. ${act} of the ${maps.length} channels respond noticeably to this image` + (layer === 2 ? ", each with its own spot: at this depth a map says <i>where</i> a feature is, and which channels fire says <i>what</i> it is." : ".");
    }
    pills("data-acl", (v) => { layer = +v; draw(); });
    $("acNew").addEventListener("click", () => { img = newImage().img; draw(); });
    draw();
  })();

  /* ---------- 3. top images for each layer-3 unit, and class selectivity ---------- */
  (function () {
    if (!$("tkRun")) return;
    let bank = null, unit = 0;
    function build() {
      bank = [];
      for (let k = 0; k < 480; k++) { const m = G.make("A", k % 8, 333000 + k), c = net.forward(m.img), A = c.a[2], best = []; for (let u = 0; u < 32; u++) { let mx = 0, at = 0; for (let i = 0; i < 64; i++) if (A[u * 64 + i] > mx) { mx = A[u * 64 + i]; at = i; } best.push([mx, at]); } bank.push({ m, best, gap: Float32Array.from(c.gap) }); }
    }
    function crop(img, at) { // the 18 × 18 receptive field of position `at` of the 8 × 8 map
      const i = Math.floor(at / 8), j = at % 8, cy = 4 * i + 1.5, cx = 4 * j + 1.5, out = new Float32Array(18 * 18);
      for (let u = 0; u < 18; u++) for (let v = 0; v < 18; v++) { const y = Math.round(cy - 8.5 + u), x = Math.round(cx - 8.5 + v); out[u * 18 + v] = y >= 0 && y < 32 && x >= 0 && x < 32 ? img[y * 32 + x] : 0; }
      return out;
    }
    function drawUnit() {
      $("tkUv").textContent = unit + 1;
      const order = bank.map((b, i) => [b.best[unit][0], i]).sort((a, b) => b[0] - a[0]).slice(0, 9), box = $("tkGrid"); box.innerHTML = "";
      const count = {}; order.forEach(([v, i]) => { const b = bank[i]; count[b.m.name] = (count[b.m.name] || 0) + 1; const fig = document.createElement("figure"), cv = document.createElement("canvas"); cv.className = "px md"; TC.drawGray(cv, crop(b.m.img, b.best[unit][1]), 18, 0, 1); fig.appendChild(cv); const cap = document.createElement("figcaption"); cap.textContent = b.m.name; fig.appendChild(cap); box.appendChild(fig); });
      const top = Object.entries(count).sort((a, b) => b[1] - a[1]);
      $("tkOut").innerHTML = `Unit ${unit + 1}'s nine strongest responses among 480 images, each cropped to the 18 × 18 patch the unit sees. ` + (top[0][1] >= 7 ? `${top[0][1]} of 9 are <b>${top[0][0]}</b>s: this unit is close to a ${top[0][0]} detector.` : `A mix (${top.map((t) => t[1] + " " + t[0]).join(", ")}): this unit responds to a part shared by several shapes.`);
    }
    function drawSel() {
      const t = T(), M = Array.from({ length: 32 }, () => new Array(8).fill(0)), cnt = new Array(8).fill(0);
      bank.forEach((b) => { cnt[b.m.cls]++; for (let u = 0; u < 32; u++) M[u][b.m.cls] += b.gap[u]; });
      const Z = M.map((r) => { const rr = r.map((v, c) => v / cnt[c]), mx = Math.max(...rr) || 1; return rr.map((v) => v / mx); });
      Plotly.react("tkSel", [{ z: Z[0].map((_, c) => Z.map((r) => r[c])), x: Array.from({ length: 32 }, (_, i) => i + 1), y: NAMES, type: "heatmap", colorscale: "Viridis", showscale: false, hovertemplate: "unit %{x}, %{y}: %{z:.2f}<extra></extra>" }],
        lay(t, { margin: { l: 80, r: 10, t: 10, b: 46 }, xaxis: { title: "layer-3 unit", dtick: 1, tickfont: { size: 9 } }, yaxis: { autorange: "reversed" } }), cfg);
    }
    $("tkRun").addEventListener("click", () => { $("tkRun").textContent = "Computing…"; setTimeout(() => { build(); drawUnit(); drawSel(); $("tkRun").style.display = "none"; $("tkCtl").style.display = ""; }, 30); });
    $("tkU").addEventListener("input", () => { unit = +$("tkU").value - 1; if (bank) drawUnit(); });
    redraws.push(() => bank && drawSel());
  })();

  /* ---------- 4. feature visualization by optimization ---------- */
  (function () {
    if (!$("amRun")) return;
    let cls = 0, reg = "blur", timer = null;
    function blur(x) { const o = new Float32Array(1024), k = [0.25, 0.5, 0.25]; const tmp = new Float32Array(1024);
      for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { let s = 0; for (let d = -1; d <= 1; d++) s += k[d + 1] * x[i * 32 + Math.min(31, Math.max(0, j + d))]; tmp[i * 32 + j] = s; }
      for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { let s = 0; for (let d = -1; d <= 1; d++) s += k[d + 1] * tmp[Math.min(31, Math.max(0, i + d)) * 32 + j]; o[i * 32 + j] = s; } return o; }
    function shift(x, dy, dx) { const o = new Float32Array(1024); for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const y = (i - dy + 32) % 32, xx = (j - dx + 32) % 32; o[i * 32 + j] = x[y * 32 + xx]; } return o; }
    function run() {
      if (timer) { clearInterval(timer); timer = null; }
      let x = new Float32Array(1024).fill(0.3); const r = G.rng(11 + cls); for (let i = 0; i < 1024; i++) x[i] += (r() - 0.5) * 0.02;
      let step = 0; const N = 160, lr = 0.08;
      timer = setInterval(() => {
        for (let rep = 0; rep < 4 && step < N; rep++, step++) {
          let dy = 0, dx = 0; if (reg === "blur") { dy = Math.floor(r() * 5) - 2; dx = Math.floor(r() * 5) - 2; }
          const xs = shift(x, dy, dx), c = net.forward(xs), { dx: g } = net.backward(c, cls);
          const gb = shift(g, -dy, -dx); let gn = 0; for (const v of gb) gn += v * v; gn = Math.sqrt(gn) + 1e-8;
          for (let i = 0; i < 1024; i++) { x[i] += lr * gb[i] / gn * 3 - (reg === "none" ? 0 : 0.01 * (x[i] - 0.3)); x[i] = Math.min(1, Math.max(0, x[i])); }
          if (reg === "blur" && step % 4 === 3) x = blur(x);
        }
        TC.drawGray($("amCan"), x, 32, 0, 1);
        const c = net.forward(x), p = c.probs[cls];
        $("amOut").innerHTML = `Step ${step} of ${N}: logit for <b>${NAMES[cls]}</b> = ${c.logits[cls].toFixed(1)}, probability ${(100 * p).toFixed(1)}%.` + (step >= N ? (reg === "none" ? " Near-certain, yet the image is mostly speckle: the gradient found high-frequency patterns the network reacts to, not a shape." : " With jitter and blur only patterns that survive small shifts are kept: smooth bright blobs and bars where the network's part detectors like them. It is evidence the network responds to, not a clean picture of the shape.") : "");
        if (step >= N) { clearInterval(timer); timer = null; }
      }, 40);
    }
    pills("data-amc", (v) => { cls = +v; });
    pills("data-amr", (v) => { reg = v; });
    $("amRun").addEventListener("click", run);
    TC.drawGray($("amCan"), new Float32Array(1024).fill(0.3), 32, 0, 1);
  })();

  /* ---------- 5. gradient saliency and SmoothGrad ---------- */
  (function () {
    if (!$("sgRun")) return;
    let m = G.make("A", 2, 8080);
    const sel = $("sgCls");
    function setImg() { TC.drawGray($("sgImg"), m.img, 32, 0, 1); const p = argmax(net.forward(m.img).probs); classSelect(sel, p); ["sgGrad", "sgSmooth", "sgGxI"].forEach((id) => TC.drawGray($(id), new Float32Array(1024), 32, 0, 1)); $("sgOut").innerHTML = `The network predicts <b>${NAMES[p]}</b>. Press Compute.`; }
    function compute() {
      const cls = +sel.value, c = net.forward(m.img), { dx } = net.backward(c, cls);
      const sal = dx.map(Math.abs); TC.drawHeat($("sgGrad"), m.img, sal, 0.85);
      const gxi = dx.map((g, i) => Math.max(0, g * m.img[i])); TC.drawHeat($("sgGxI"), m.img, gxi, 0.85);
      const sm = new Float32Array(1024), r = G.rng(5), n = 40, sd = 0.15;
      for (let s = 0; s < n; s++) { const xn = m.img.map((v) => v + sd * Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r())); const { dx: g } = net.backward(net.forward(xn), cls); for (let i = 0; i < 1024; i++) sm[i] += Math.abs(g[i]) / n; }
      TC.drawHeat($("sgSmooth"), m.img, sm, 0.85);
      const [cx, cy, s] = m.box; let inG = 0, tot = 0, inS = 0, totS = 0;
      for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const d = Math.hypot(j + 0.5 - cx, i + 0.5 - cy) < s * 1.3; tot += sal[i * 32 + j]; totS += sm[i * 32 + j]; if (d) { inG += sal[i * 32 + j]; inS += sm[i * 32 + j]; } }
      $("sgOut").innerHTML = `Class <b>${NAMES[cls]}</b> (logit ${c.logits[cls].toFixed(2)}). Share of the saliency that falls on the shape: plain gradient <b>${(100 * inG / tot).toFixed(0)}%</b>, SmoothGrad (40 noisy copies, σ = 0.15) <b>${(100 * inS / totS).toFixed(0)}%</b>.`;
    }
    $("sgNew").addEventListener("click", () => { m = newImage(); setImg(); });
    $("sgRun").addEventListener("click", compute);
    setImg();
  })();

  /* ---------- 6. occlusion sensitivity ---------- */
  (function () {
    if (!$("ocRun")) return;
    let m = G.make("A", 6, 9091), size = 8, timer = null;
    function base() { TC.drawGray($("ocImg"), m.img, 32, 0, 1); TC.drawGray($("ocMap"), new Float32Array(1024), 32, 0, 1); const c = net.forward(m.img), p = argmax(c.probs); $("ocOut").innerHTML = `Prediction: <b>${NAMES[p]}</b>, ${(100 * c.probs[p]).toFixed(1)}%. Press Slide the patch.`; return p; }
    let cls = base();
    function run() {
      if (timer) clearInterval(timer);
      cls = argmax(net.forward(m.img).probs);
      const p0 = net.forward(m.img).probs[cls], heat = new Float32Array(1024), cnt = new Float32Array(1024), pos = [];
      for (let y = 0; y <= 32 - size; y += 2) for (let x = 0; x <= 32 - size; x += 2) pos.push([y, x]);
      let k = 0, worst = [1, 0, 0];
      timer = setInterval(() => {
        for (let rep = 0; rep < 6 && k < pos.length; rep++, k++) {
          const [y, x] = pos[k], o = Float32Array.from(m.img);
          for (let u = 0; u < size; u++) for (let v = 0; v < size; v++) o[(y + u) * 32 + x + v] = 0.3;
          const p = net.forward(o).probs[cls], drop = Math.max(0, p0 - p);
          if (p < worst[0]) worst = [p, y, x];
          for (let u = 0; u < size; u++) for (let v = 0; v < size; v++) { heat[(y + u) * 32 + x + v] += drop; cnt[(y + u) * 32 + x + v]++; }
          const show = Float32Array.from(o); TC.drawGray($("ocImg"), show, 32, 0, 1);
        }
        const h = heat.map((v, i) => (cnt[i] ? v / cnt[i] : 0)); TC.drawHeat($("ocMap"), m.img, h, 0.8);
        $("ocOut").innerHTML = `Patch ${k} of ${pos.length}. Probability of <b>${NAMES[cls]}</b>: ${(100 * p0).toFixed(1)}% with nothing covered, lowest ${(100 * worst[0]).toFixed(1)}% with the patch at row ${worst[1]}, column ${worst[2]}.`;
        if (k >= pos.length) { clearInterval(timer); timer = null; TC.drawGray($("ocImg"), m.img, 32, 0, 1); $("ocOut").innerHTML += ` ${pos.length} forward passes for one map.`; }
      }, 30);
    }
    pills("data-ocs", (v) => { size = +v; });
    $("ocNew").addEventListener("click", () => { if (timer) clearInterval(timer); m = newImage(); cls = base(); });
    $("ocRun").addEventListener("click", run);
  })();

  /* ---------- 7. Grad-CAM ---------- */
  (function () {
    if (!$("gcCam")) return;
    let m = G.make("A", 4, 1212); const sel = $("gcCls");
    function draw() {
      const cls = +sel.value, { cam, alpha, c } = net.gradcam(m.img, cls);
      TC.drawGray($("gcImg"), m.img, 32, 0, 1);
      TC.drawHeat($("gcCam"), m.img, TC.upsample(cam, 8), 0.6);
      const neg = new Float32Array(64), A = c.a[2]; for (let i = 0; i < 64; i++) { let s = 0; for (let k = 0; k < 32; k++) s -= alpha[k] * A[k * 64 + i]; neg[i] = Math.max(0, s); }
      TC.drawHeat($("gcNeg"), m.img, TC.upsample(neg, 8), 0.6);
      TC.drawHeat($("gcRaw"), new Float32Array(1024).fill(0.5), TC.upsample(cam, 8), 1);
      const top = [...alpha].map((a, k) => [a, k]).sort((a, b) => b[0] - a[0]).slice(0, 3);
      $("gcOut").innerHTML = `Class <b>${NAMES[cls]}</b>, probability ${(100 * c.probs[cls]).toFixed(1)}%. Largest channel weights α: ` + top.map(([a, k]) => `unit ${k + 1}: α = ${a.toFixed(4)} = W<sub>${k + 1}</sub>/64 = ${(net.P.Wf[cls * 32 + k] / 64).toFixed(4)}`).join("; ") + ". In this network Grad-CAM's α is exactly the classifier weight divided by the 64 positions: Grad-CAM and CAM coincide.";
    }
    function fresh(mm) { m = mm; classSelect(sel, argmax(net.forward(m.img).probs)); draw(); }
    sel.addEventListener("change", draw);
    $("gcNew").addEventListener("click", () => fresh(newImage()));
    $("gcTwo").addEventListener("click", () => { // two shapes in one image: paste a second shape into the first
      const ca = Math.floor(Math.random() * 8), cb = (ca + 1 + Math.floor(Math.random() * 7)) % 8, seed = 500000 + Math.floor(Math.random() * 1e5);
      const mm = G.make("A", ca, seed, { pos: [8.5, 10 + Math.random() * 12, 6], second: [cb, 23.5, 10 + Math.random() * 12, 6] });
      const a = { name: NAMES[ca] }, b = { name: NAMES[cb] }, img = mm.img;
      fresh({ img, cls: ca, name: a.name + " + " + b.name, box: mm.box }); $("gcOut").innerHTML = `Two shapes side by side (${a.name} left, ${b.name} right). ` + $("gcOut").innerHTML + " Switch the class to see the map move to the other shape.";
    });
    fresh(m);
  })();

  /* ---------- 8. a network that learned the wrong thing ---------- */
  (function () {
    if (!$("chNew") || !netTag) return;
    let base = G.make("A", 1, 4545), tagMode = "true", m = base;
    function render() {
      const tag = tagMode === "none" ? -1 : tagMode === "true" ? base.cls : (base.cls + 3) % 8;
      m = G.make("A", base.cls, base.seed, { tag });
      [[net, "chA"], [netTag, "chB"]].forEach(([nn, id]) => {
        const c = nn.forward(m.img), p = argmax(c.probs), { cam } = nn.gradcam(m.img, p);
        TC.drawGray($(id), m.img, 32, 0, 1); TC.drawHeat($(id + "cam"), m.img, TC.upsample(cam, 8), 0.6);
        $(id + "out").innerHTML = `says <b>${NAMES[p]}</b> (${(100 * c.probs[p]).toFixed(0)}%) ` + (p === base.cls ? "✓" : "✗");
      });
      $("chOut").innerHTML = `True shape: <b>${base.name}</b>. Marker: ` + (tag < 0 ? "none." : tagMode === "true" ? `in the position that always went with ${base.name} during training.` : `in the position that went with <b>${NAMES[tag]}</b>.`);
    }
    pills("data-cht", (v) => { tagMode = v; render(); });
    $("chNew").addEventListener("click", () => { const cls = Math.floor(Math.random() * 8), seed = 600000 + Math.floor(Math.random() * 1e5); base = G.make("A", cls, seed); base.seed = seed; render(); });
    base.seed = 4545; render();
  })();

  /* ---------- 9. sanity check: randomize the network layer by layer ---------- */
  (function () {
    if (!$("snGrad")) return;
    const m = G.make("A", 0, 7777), cls = 0;
    const levels = ["trained", "fc", "conv3", "conv2", "conv1"], keys = { fc: ["Wf", "bf"], conv3: ["W2", "b2"], conv2: ["W1", "b1"], conv1: ["W0", "b0"] };
    function randomized(level) {
      const n = net.clone(), r = G.rng(99);
      const g = () => { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
      for (const L of levels.slice(1, levels.indexOf(level) + 1)) for (const k of keys[L]) { const a = n.P[k], sd = k.startsWith("W") ? (k === "Wf" ? Math.sqrt(1 / 32) : Math.sqrt(2 / (a.length / (k === "W0" ? 8 : k === "W1" ? 16 : 32)))) : 0; for (let i = 0; i < a.length; i++) a[i] = sd * g(); }
      return n;
    }
    function rankCorr(a, b) { const rk = (v) => { const idx = [...v].map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Float32Array(v.length); idx.forEach(([, i], k) => (r[i] = k)); return r; }; const ra = rk(a), rb = rk(b), n = a.length, m = (n - 1) / 2; let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { s += (ra[i] - m) * (rb[i] - m); sa += (ra[i] - m) ** 2; sb += (rb[i] - m) ** 2; } return s / Math.sqrt(sa * sb); }
    const ref = (() => { const { dx } = net.backward(net.forward(m.img), cls); return { g: dx.map(Math.abs), cam: TC.upsample(net.gradcam(m.img, cls).cam, 8) }; })();
    const edge = new Float32Array(1024); for (let i = 1; i < 31; i++) for (let j = 1; j < 31; j++) { const p = (y, x) => m.img[y * 32 + x]; const gx = p(i - 1, j + 1) + 2 * p(i, j + 1) + p(i + 1, j + 1) - p(i - 1, j - 1) - 2 * p(i, j - 1) - p(i + 1, j - 1), gy = p(i + 1, j - 1) + 2 * p(i + 1, j) + p(i + 1, j + 1) - p(i - 1, j - 1) - 2 * p(i - 1, j) - p(i - 1, j + 1); edge[i * 32 + j] = Math.hypot(gx, gy); }
    TC.drawGray($("snImg"), m.img, 32, 0, 1); TC.drawHeat($("snEdge"), m.img, edge, 0.85);
    function draw(level) {
      const n = randomized(level), c = n.forward(m.img), { dx } = n.backward(c, cls), g = dx.map(Math.abs), cam = TC.upsample(n.gradcam(m.img, cls).cam, 8);
      TC.drawHeat($("snGrad"), m.img, g, 0.85); TC.drawHeat($("snCam"), m.img, cam, 0.6);
      const label = { trained: "the trained network", fc: "the classifier layer randomized", conv3: "classifier and conv layer 3 randomized", conv2: "everything above conv layer 1 randomized", conv1: "every layer randomized" }[level];
      $("snOut").innerHTML = `With ${label}: rank correlation with the trained network's maps, gradient <b>${rankCorr(g, ref.g).toFixed(2)}</b>, Grad-CAM <b>${cam.some((v) => v > 0) ? rankCorr(cam, ref.cam).toFixed(2) : "—"}</b>. A method that explains <i>this model</i> must change when the model is destroyed.`;
    }
    pills("data-snl", draw); draw("trained");
  })();
})();
