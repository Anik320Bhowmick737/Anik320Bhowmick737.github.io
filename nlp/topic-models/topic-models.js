/* =========================================================
   TOPIC MODELS: interactive figures (LSA, Dirichlet, LDA by collapsed Gibbs sampling)
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) => Object.assign({ paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg }, margin: { l: 56, r: 16, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2 } }, extra);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  const clearPills = (attr) => document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.remove("active"));
  function makeRng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  /* ---------- the collection: 48 documents, 8 of them mixing two subjects ---------- */
  const DOCS = [
   // aviation
   ["Landing in thick fog", "The pilot flew a low visibility approach and landed in thick fog using the instrument landing system, with the autopilot flying the aircraft until the last moment."],
   ["Airport closed by fog", "Dense fog closed the airport for three hours. Flights were delayed and several aircraft diverted to another runway in a nearby city."],
   ["How an autopilot works", "An autopilot holds the heading, altitude and speed of an aircraft. It reads the instruments many times a second and moves the controls to correct small errors."],
   ["A pilot's life story", "The pilot grew up near the coast. As a young pilot she flew crop dusters, then became an airline pilot, a training pilot and finally a chief pilot. Colleagues remember the pilot as patient and kind. The pilot retired last year after forty years, and the pilot now teaches children to build model planes."],
   ["Crosswind landings", "In a strong crosswind the pilot points the nose into the wind and straightens the aircraft just before the wheels touch the runway."],
   ["Jet engines explained", "A jet engine sucks in air, compresses it, burns fuel in it and pushes the hot gas out of the back, which drives the aircraft forward."],
   // cooking
   ["Baking bread at home", "Mix flour, water, salt and yeast into a dough, knead it until smooth, let it rise, then bake the bread in a hot oven until the crust is brown."],
   ["Why dough rises", "Yeast eats the sugar in the flour and releases gas, which is trapped by the gluten in the dough and makes it rise before baking."],
   ["A quick tomato soup", "Cook onions and garlic in oil, add chopped tomatoes and stock, simmer for twenty minutes and blend until smooth."],
   ["The bakery that never sleeps", "The bakery opens at four in the morning. The bakers shape dough, fill the ovens and bake hundreds of loaves, rolls and cakes. The bakery smells of bread all day, and the bakery shop sells out of bread by noon. The owner says the bakery has baked bread on this street for ninety years and hopes the bakery will bake for ninety more."],
   ["Frying the perfect egg", "Heat butter in a pan over low heat, crack the egg in gently and cook until the white is set but the yolk is still soft."],
   ["Sourdough starter", "A sourdough starter is flour and water left to ferment with wild yeast. Feed it daily and use it to make the dough rise instead of dry yeast."],
   // football
   ["Saved in the final minute", "The goalkeeper saved a penalty in the final minute and the team won the cup after a long season."],
   ["How to take a penalty", "A penalty taker picks a corner, keeps the goalkeeper guessing and strikes the ball firmly low into the net."],
   ["The coach's new tactics", "The coach moved to three defenders and a busy midfield, and the team kept the ball for most of the match."],
   ["A season to forget", "The club lost nine games in a row, changed coach twice and finished at the bottom of the league, and the fans stayed away from the stadium."],
   ["Goalkeeper training", "Goalkeepers train their reflexes with fast shots from close range, practice diving to both sides and learn to read the striker's body."],
   ["Transfer window news", "The club signed a striker and a young goalkeeper before the transfer window closed, spending more than last season."],
   // space
   ["Launching a satellite", "The rocket launched at dawn and carried the satellite into orbit, where its solar panels opened to collect power."],
   ["Life on the space station", "Astronauts on the space station grow plants in orbit, exercise every day and study how the body changes without gravity."],
   ["Finding new planets", "The telescope measured the light from a distant star and found a planet passing in front of it every few days."],
   ["Why satellites stay up", "A satellite in orbit is always falling toward the Earth, but it moves sideways so fast that the ground curves away beneath it."],
   ["Rocket engines", "A rocket engine carries its own oxygen, so unlike a jet engine it works in the vacuum of space."],
   ["Mission to Mars", "The mission will send a lander to Mars to drill into the soil and look for signs of ancient water and life."],
  ];
  const MIX = [
   ["Astronauts skip the bread", "On the space station astronauts eat tortillas instead of bread, because crumbs float in orbit and can damage the instruments."],
   ["The team's charter flight", "The football team flew to the final on a charter flight, and the pilot welcomed the players and the coach on board before takeoff."],
   ["Cooking for a long flight", "Airline kitchens cook thousands of meals before each flight, and the crew heat them in small ovens on the aircraft."],
   ["Food at the stadium", "Fans at the stadium buy pies, bread rolls and hot soup at half time before the match starts again."],
   ["Satellites watch the skies", "Satellites in orbit receive signals from aircraft over the ocean, so controllers can follow every flight between continents."],
   ["A launch watched by fans", "Thousands of fans filled the beach to watch the rocket launch, cheering as loudly as a crowd at a football final."],
   ["Baking in space", "Astronauts baked cookies in a special oven on the space station to learn how dough behaves without gravity."],
   ["Pilots and goalkeepers", "Pilots and goalkeepers both train their reactions: a pilot practices engine failures in a simulator and a goalkeeper practices saving penalties."],
  ];
  const MORE = [
   ["Night flight to London", "The pilot and the first officer checked the weather radar during the night flight, climbed above the storm and landed the aircraft on the wet runway at dawn."],
   ["Inside the cockpit", "The cockpit of a modern aircraft has screens for the engines, the autopilot and the navigation, and the pilot can fly the approach to the runway almost hands free."],
   ["Air traffic control", "Controllers at the airport guide every aircraft from takeoff to landing, keep the planes apart and clear each flight to climb or descend."],
   ["Learning to fly", "A student pilot learns takeoff and landing in a small aircraft, practices engine failures with an instructor and flies alone after many lessons at the airport."],
   ["A simple flatbread", "Mix flour, water and salt into a soft dough, roll it thin and cook the flatbread in a hot pan until it puffs up and browns."],
   ["Roasting vegetables", "Cut the vegetables, toss them in oil and salt, and roast them in a hot oven until the edges are brown and the centres are soft."],
   ["Kneading explained", "Kneading stretches the gluten in the dough so that the bread can trap the gas from the yeast and rise into a light loaf in the oven."],
   ["A pot of rice", "Rinse the rice, cook it in salted water over low heat with the lid on, and let it rest before serving with the soup."],
   ["A late winner", "The striker scored a late goal, the fans sang in the stadium and the team climbed to the top of the league after a long season."],
   ["The derby", "The two clubs met in the derby, the coach changed the team at half time and the match ended with a penalty saved by the goalkeeper."],
   ["Youth academy", "The club's youth academy trains young players every day, teaches them to pass the ball and hopes that one day they will play in the final."],
   ["Referee decisions", "The referee gave a penalty and sent off a defender, and the fans argued about the decision long after the match was over."],
   ["A new space telescope", "The space telescope reached its orbit far from the Earth and began to measure the light of the first galaxies and distant stars."],
   ["Astronaut training", "Astronauts train for years, practice spacewalks in a pool and learn to repair the station before they launch on a rocket into orbit."],
   ["The Moon landing", "The lander touched down on the Moon, the astronauts walked on the dusty surface and the rocket carried them back to orbit and home."],
   ["Space junk", "Thousands of old satellites and rocket parts circle the Earth in orbit, and the station must sometimes move to avoid them."],
  ];
  const ALL = [...DOCS, ...MIX, ...MORE];
  // the subject each document was written about (for coloring only; the models never see it)
  const SUBJ = ALL.map((_, i) => (i < 24 ? ["flying", "cooking", "football", "space"][Math.floor(i / 6)] : i < 32 ? "mixed" : ["flying", "cooking", "football", "space"][Math.floor((i - 32) / 4)]));
  const SCOL = { flying: "#38bdf8", cooking: "#fbbf24", football: "#4ade80", space: "#c084fc", mixed: "#94a3b8" };
  const STOP = new Set("a an the and or but of to in on at for from with by as is was are were be been it its this that these those they them their he she his her we you your i me my our so if then than there here when where while after before into out over up down about until because not no can could would should will do does did has have had how what which who also every few many more most some very just both each".split(" "));
  const stem = (w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
  const norm = (w) => { const x = w.toLowerCase(); return STOP.has(x) || x.length < 3 ? null : stem(x); };
  const TERMS = ALL.map(([, b]) => (b.match(/[A-Za-z]+/g) || []).map(norm).filter(Boolean));
  const N = ALL.length;

  /* =========================================================
     1. LSA
  ========================================================= */
  (function () {
    if (!$("lMap")) return;
    const DF = new Map(); TERMS.forEach((d) => new Set(d).forEach((w) => DF.set(w, (DF.get(w) || 0) + 1)));
    // words that occur in at least two documents (a word seen once cannot link documents)
    const VOC = [...DF.keys()].filter((w) => DF.get(w) >= 2).sort(), VID = new Map(VOC.map((w, i) => [w, i])), T = VOC.length;
    const idf = VOC.map((w) => Math.log10(N / DF.get(w)));
    // tf-idf matrix, stored by document (column j = document j), each column scaled to length 1
    const Xd = TERMS.map((d) => { const v = new Float64Array(T), c = new Map(); d.filter((w) => VID.has(w)).forEach((w) => c.set(w, (c.get(w) || 0) + 1)); c.forEach((n, w) => (v[VID.get(w)] = (1 + Math.log10(n)) * idf[VID.get(w)])); const L = Math.hypot(...v) || 1; return v.map((x) => x / L); });
    // SVD through the eigen-decomposition of the small N × N matrix XᵀX (Jacobi rotations)
    const A = Xd.map((a) => Xd.map((b) => a.reduce((s, x, i) => s + x * b[i], 0))), Q = Array.from({ length: N }, (_, i) => Float64Array.from({ length: N }, (_, j) => (i === j ? 1 : 0)));
    for (let sw = 0; sw < 30; sw++) {
      let off = 0; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) off += A[i][j] ** 2; if (off < 1e-20) break;
      for (let p = 0; p < N; p++) for (let q = p + 1; q < N; q++) {
        if (Math.abs(A[p][q]) < 1e-15) continue;
        const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), tt = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(tt * tt + 1), s = tt * c;
        for (let r = 0; r < N; r++) { const a1 = A[r][p], a2 = A[r][q]; A[r][p] = c * a1 - s * a2; A[r][q] = s * a1 + c * a2; }
        for (let r = 0; r < N; r++) { const a1 = A[p][r], a2 = A[q][r]; A[p][r] = c * a1 - s * a2; A[q][r] = s * a1 + c * a2; }
        for (let r = 0; r < N; r++) { const a1 = Q[r][p], a2 = Q[r][q]; Q[r][p] = c * a1 - s * a2; Q[r][q] = s * a1 + c * a2; }
      }
    }
    const order = A.map((r, i) => [r[i], i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    const SIG = order.map((i) => Math.sqrt(Math.max(0, A[i][i])));
    const Vm = Xd.map((_, j) => order.map((i) => Q[j][i])); // row j: document j's coordinates in V
    // U's columns: u_k = X v_k / σ_k
    const Um = order.map((i, k) => { const u = new Float64Array(T); if (SIG[k] < 1e-10) return u; Xd.forEach((x, j) => { const vj = Q[j][i]; if (vj) for (let t = 0; t < T; t++) u[t] += x[t] * vj; }); for (let t = 0; t < T; t++) u[t] /= SIG[k]; return u; });
    let kk = 4, query = "runway";
    const cos = (a, b) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; } return na && nb ? d / Math.sqrt(na * nb) : 0; };
    const WORDS = ["runway", "pilot", "aircraft", "dough", "oven", "bread", "goalkeeper", "penalty", "team", "orbit", "rocket", "astronaut"];
    function draw() {
      const t = PT(), qw = (query.match(/[A-Za-z]+/g) || []).map(norm).filter((w) => w && VID.has(w));
      // the map: first two LSA dimensions, documents as V Σ and words as U Σ
      const dx = Vm.map((r) => r[0] * SIG[0]), dy = Vm.map((r) => r[1] * SIG[1]);
      const wds = WORDS.filter((w) => VID.has(w)), wx = wds.map((w) => Um[0][VID.get(w)] * SIG[0]), wy = wds.map((w) => Um[1][VID.get(w)] * SIG[1]);
      const sc = Math.max(...dx.map(Math.abs), ...dy.map(Math.abs)) / Math.max(1e-9, ...wx.map(Math.abs), ...wy.map(Math.abs));
      Plotly.react("lMap", [
        { x: dx, y: dy, mode: "markers", marker: { size: 10, color: SUBJ.map((s) => SCOL[s]), line: { color: t.fg, width: 0.5 } }, text: ALL.map(([tt], i) => `${i + 1}. ${tt} (${SUBJ[i]})`), hoverinfo: "text", name: "documents" },
        { x: wx.map((v) => v * sc), y: wy.map((v) => v * sc), mode: "text", text: wds, textfont: { color: t.fg, size: 12 }, hoverinfo: "skip", name: "words (scaled)" },
      ], lay(t, { xaxis: { title: "LSA dimension 1", gridcolor: t.grid, zeroline: false }, yaxis: { title: "LSA dimension 2", gridcolor: t.grid, zeroline: false }, showlegend: false }), cfg);
      if (!qw.length) { $("lTable").innerHTML = `<tr><td colspan="4">None of the query's words is in the collection.</td></tr>`; $("lOut").textContent = ""; return; }
      const q = new Float64Array(T); qw.forEach((w) => (q[VID.get(w)] += idf[VID.get(w)]));
      const qk = Um.slice(0, kk).map((u) => u.reduce((s, x, i) => s + x * q[i], 0)); // Uₖᵀ q
      const res = Vm.map((r, j) => ({ j, lsa: cos(qk, r.slice(0, kk).map((v, k) => v * SIG[k])), kw: cos(q, Xd[j]) })).sort((a, b) => b.lsa - a.lsa).slice(0, 8);
      $("lTable").innerHTML = res.map((r, n) => `<tr class="${r.kw === 0 && r.lsa > 0.2 ? "noshare" : ""}"><td>${n + 1}</td><td><span style="color: ${SCOL[SUBJ[r.j]]}">●</span> ${esc(ALL[r.j][0])}</td><td class="mono">${r.lsa.toFixed(3)}</td><td class="mono">${r.kw.toFixed(3)}</td></tr>`).join("");
      const found = res.filter((r) => r.kw === 0 && r.lsa > 0.2).length, share = (100 * SIG.slice(0, kk).reduce((s, v) => s + v * v, 0)) / SIG.reduce((s, v) => s + v * v, 0);
      $("lOut").textContent = `With k = ${kk}, the ${kk} concepts keep ${share.toFixed(0)}% of the matrix's total squared size (the sum of σ²). ${found} of the top 8 contain none of the query's words.` + (kk <= 2 ? " With only 2 dimensions, topics start to merge: look for documents from the wrong subject." : kk >= 40 ? " With k close to the number of documents, LSA is almost the original matrix again, and only documents containing the word score well." : "");
    }
    pillGroup("lq", (v) => { query = v; $("lqIn").value = v; draw(); });
    pillGroup("lk", (v) => { kk = +v; draw(); });
    $("lqIn").addEventListener("input", () => { clearPills("lq"); query = $("lqIn").value; draw(); });
    window.onRetheme.push(draw);
    draw();
  })();

  /* ---------- gamma and Dirichlet sampling ---------- */
  function gauss(r) { const u = Math.max(r(), 1e-12), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function gammaDraw(a, r) { // Marsaglia–Tsang; for a < 1, boost with a uniform power
    if (a < 1) return gammaDraw(a + 1, r) * Math.pow(Math.max(r(), 1e-300), 1 / a);
    const d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) { let x, v; do { x = gauss(r); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = r(); if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
  }

  /* =========================================================
     2. THE DIRICHLET ON A TRIANGLE
  ========================================================= */
  (function () {
    if (!$("dPlot")) return;
    function draw() {
      const t = PT(), a = 10 ** +$("dA").value, r = makeRng(11);
      $("dAVal").textContent = a < 0.1 ? a.toFixed(3) : a.toFixed(2);
      const P = [[0, 0], [1, 0], [0.5, Math.sqrt(3) / 2]], xs = [], ys = [], cols = [];
      let sparse = 0;
      for (let n = 0; n < 600; n++) {
        const g = [gammaDraw(a, r), gammaDraw(a, r), gammaDraw(a, r)], s = g[0] + g[1] + g[2] || 1, th = g.map((v) => v / s);
        xs.push(th[0] * P[0][0] + th[1] * P[1][0] + th[2] * P[2][0]); ys.push(th[0] * P[0][1] + th[1] * P[1][1] + th[2] * P[2][1]);
        cols.push(`rgb(${Math.round(56 + 199 * th[1])}, ${Math.round(100 + 120 * th[2])}, ${Math.round(248 * th[0] + 60)})`);
        if (Math.max(...th) > 0.9) sparse++;
      }
      Plotly.react("dPlot", [
        { x: [0, 1, 0.5, 0], y: [0, 0, Math.sqrt(3) / 2, 0], mode: "lines", line: { color: t.zero, width: 2 }, hoverinfo: "skip" },
        { x: xs, y: ys, mode: "markers", marker: { size: 5, color: cols, opacity: 0.8 }, hoverinfo: "skip" },
        { x: [-0.04, 1.04, 0.5], y: [-0.05, -0.05, Math.sqrt(3) / 2 + 0.05], mode: "text", text: ["all topic 1", "all topic 2", "all topic 3"], textfont: { color: t.fg }, hoverinfo: "skip" },
      ], lay(t, { showlegend: false, margin: { l: 10, r: 10, t: 10, b: 10 }, xaxis: { visible: false, range: [-0.15, 1.15] }, yaxis: { visible: false, range: [-0.12, 0.98], scaleanchor: "x" } }), cfg);
      $("dOut").textContent = `α = ${a < 0.1 ? a.toFixed(3) : a.toFixed(2)}: ${((100 * sparse) / 600).toFixed(0)}% of the draws put more than 90% on a single topic.` + (a < 1 ? " Below 1, the density is highest near the edges and corners: most documents are about one or two topics." : a > 1 ? " Above 1, draws crowd toward the center: every document mixes all three topics." : " At exactly 1, every mixture is equally likely.");
    }
    $("dA").addEventListener("input", draw);
    window.onRetheme.push(draw);
    draw();
  })();

  /* =========================================================
     3. LDA BY COLLAPSED GIBBS SAMPLING
  ========================================================= */
  (function () {
    if (!$("gCards")) return;
    const DF = new Map(); TERMS.forEach((d) => new Set(d).forEach((w) => DF.set(w, (DF.get(w) || 0) + 1)));
    const VOC = [...DF.keys()].filter((w) => DF.get(w) >= 2).sort(), VID = new Map(VOC.map((w, i) => [w, i])), V = VOC.length;
    const DOCW = TERMS.map((d) => d.filter((w) => VID.has(w)).map((w) => VID.get(w)));
    const PAL = ["#38bdf8", "#fbbf24", "#4ade80", "#c084fc", "#f87171", "#2dd4bf"];
    const SHOWN = [24, 25, 26, 27, 28, 29, 30, 31, 0, 6, 12, 18];
    let K = 4, alpha = 0.1, beta = 0.01, ndk, nkw, nk, z, sweeps = 0, ll = [], running = false, r;
    // log-gamma (Lanczos approximation)
    const LG = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    function lgamma(x) { if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x); x -= 1; let a = 0.99999999999980993; const tt = x + 7.5; for (let i = 0; i < 8; i++) a += LG[i] / (x + i + 1); return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(tt) - tt + Math.log(a); }
    function logLik() { let s = K * (lgamma(V * beta) - V * lgamma(beta)); for (let k = 0; k < K; k++) { for (let w = 0; w < V; w++) s += lgamma(nkw[k][w] + beta); s -= lgamma(nk[k] + V * beta); } return s; }
    function reset() {
      r = makeRng(7); sweeps = 0; ll = []; running = false;
      ndk = DOCW.map(() => new Float64Array(K)); nkw = Array.from({ length: K }, () => new Float64Array(V)); nk = new Float64Array(K);
      z = DOCW.map((d, di) => d.map((w) => { const k = Math.floor(r() * K); ndk[di][k]++; nkw[k][w]++; nk[k]++; return k; }));
      ll.push([0, logLik()]);
      $("gRun").textContent = "▶ Run 300 sweeps"; $("gRun").classList.remove("active");
      draw();
    }
    const p = new Float64Array(8);
    function sweep() {
      DOCW.forEach((d, di) => d.forEach((w, i) => {
        const k0 = z[di][i]; ndk[di][k0]--; nkw[k0][w]--; nk[k0]--;
        let s = 0; for (let k = 0; k < K; k++) { p[k] = ((ndk[di][k] + alpha) * (nkw[k][w] + beta)) / (nk[k] + V * beta); s += p[k]; }
        let u = r() * s, k = 0; while (u > p[k] && k < K - 1) { u -= p[k]; k++; }
        z[di][i] = k; ndk[di][k]++; nkw[k][w]++; nk[k]++;
      }));
      sweeps++;
    }
    function coherence(top) { // mean NPMI of pairs of top words, by document co-occurrence
      const sets = DOCW.map((d) => new Set(d)), P1 = (w) => sets.filter((s) => s.has(w)).length / N;
      let s = 0, n = 0;
      for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) {
        const pij = sets.filter((x) => x.has(top[i]) && x.has(top[j])).length / N;
        s += pij > 0 ? Math.log(pij / (P1(top[i]) * P1(top[j]))) / -Math.log(pij) : -1; n++;
      }
      return s / n;
    }
    function draw() {
      const t = PT();
      const tops = nkw.map((row, k) => [...row].map((c, w) => [w, (c + beta) / (nk[k] + V * beta)]).sort((a, b) => b[1] - a[1]).slice(0, 8));
      $("gTopics").innerHTML = tops.map((tp, k) => `<div class="topic" style="border-color: ${PAL[k]}"><b style="color: ${PAL[k]}">topic ${k + 1}</b>${tp.map(([w, pr]) => `${esc(VOC[w])} <span style="opacity: 0.6">${pr.toFixed(2)}</span>`).join("<br>")}</div>`).join("");
      $("gCards").innerHTML = SHOWN.map((di) => {
        let wi = 0;
        const html = esc(ALL[di][1]).replace(/[A-Za-z]+/g, (w) => { const n = norm(w); if (!n || !VID.has(n)) return w; const k = z[di][wi++]; return `<span class="tw" style="background: ${PAL[k]}40; box-shadow: inset 0 -2px 0 ${PAL[k]}">${w}</span>`; });
        const nd = DOCW[di].length, th = [...ndk[di]].map((c) => (c + alpha) / (nd + K * alpha));
        return `<div class="card-doc"><div class="ttl">${esc(ALL[di][0])}${SUBJ[di] === "mixed" ? ' <span style="opacity: 0.6; font-weight: 400">· mixed</span>' : ""}</div>${html}<div class="mix">${th.map((v, k) => `<span style="flex: ${v}; background: ${PAL[k]}"></span>`).join("")}</div></div>`;
      }).join("");
      Plotly.react("gLL", [{ x: ll.map((q) => q[0]), y: ll.map((q) => q[1]), mode: "lines+markers", marker: { size: 4 }, line: { color: "#38bdf8", width: 2 } }],
        lay(t, { xaxis: { title: "sweeps", gridcolor: t.grid, rangemode: "tozero" }, yaxis: { title: "log p(words | topic assignments)", gridcolor: t.grid }, showlegend: false }), cfg);
      const coh = tops.map((tp) => coherence(tp.slice(0, 6).map((x) => x[0]))), mc = coh.reduce((a, b) => a + b, 0) / K;
      $("gOut").textContent = (sweeps === 0 ? "Not run yet: every word has a random topic, so the colors are noise and the topics' top words are just common words. Press Run. " : `Sweep ${sweeps}. `) +
        `${DOCW.flat().length} word tokens, ${V} distinct words (those in at least two documents). Mean topic coherence (NPMI of the top 6 words): ${mc.toFixed(3)}` + (sweeps ? ` (per topic: ${coh.map((c) => c.toFixed(2)).join(", ")}).` : ".") + (sweeps >= 300 && K !== 4 ? ` The collection was written about four subjects; with K = ${K}, ${K < 4 ? "some subjects have to share a topic" : "some subjects get split, or a topic collects leftovers"}.` : "");
    }
    function frame() { if (!running) return; for (let s = 0; s < 3 && sweeps < 300; s++) sweep(); ll.push([sweeps, logLik()]); draw(); if (sweeps >= 300) { running = false; $("gRun").textContent = "✓ 300 sweeps done (click to restart)"; $("gRun").classList.remove("active"); return; } requestAnimationFrame(frame); }
    $("gRun").addEventListener("click", () => {
      if (running) { running = false; $("gRun").textContent = "▶ Resume"; $("gRun").classList.remove("active"); return; }
      if (sweeps >= 300) reset();
      running = true; $("gRun").textContent = "❚❚ Pause"; $("gRun").classList.add("active"); requestAnimationFrame(frame);
    });
    pillGroup("gk", (v) => { K = +v; reset(); });
    pillGroup("ga", (v) => { alpha = +v; reset(); });
    pillGroup("gb", (v) => { beta = +v; reset(); });
    window.onRetheme.push(draw);
    reset();
  })();
})();
