/* =========================================================
   BOOSTING: AdaBoost and gradient boosting worked by hand
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const f = (v, d) => (Math.abs(v) < 0.5 * 10 ** -d ? (0).toFixed(d) : (v < 0 ? "−" : "") + Math.abs(v).toFixed(d));

  /* ---------- AdaBoost on 10 points ---------- */
  (function () {
    const host = $("abhTab"); if (!host) return;
    const X = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], Y = [1, 1, 1, -1, -1, -1, 1, 1, 1, -1];
    const rounds = [];
    let w = X.map(() => 0.1), F = X.map(() => 0);
    for (let m = 0; m < 3; m++) {
      let best = null;
      for (let t = -0.5; t <= 9.5; t += 1) for (const pol of [1, -1]) {
        const pred = X.map((x) => (x < t ? pol : -pol));
        const e = pred.reduce((s, p, i) => s + (p !== Y[i] ? w[i] : 0), 0) / w.reduce((a, b) => a + b, 0);
        if (!best || e < best.e - 1e-12) best = { e, t, pol, pred };
      }
      const a = Math.log((1 - best.e) / best.e);
      const wBefore = w.slice();
      F = F.map((v, i) => v + a * best.pred[i]);
      w = w.map((v, i) => v * (best.pred[i] !== Y[i] ? Math.exp(a) : 1));
      const S = w.reduce((x, y) => x + y, 0); w = w.map((v) => v / S);
      rounds.push({ ...best, a, wBefore, F: F.slice(), wAfter: w.slice() });
    }
    let r = -1;
    function draw() {
      const cell = (v, cls) => `<td class="mono ${cls || ""}">${v}</td>`;
      let h = `<table class="data-table"><thead><tr><th>x</th>${X.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>`;
      h += `<tr><td>label y</td>${Y.map((y) => cell(y > 0 ? "+1" : "−1", y > 0 ? "pos" : "neg")).join("")}</tr>`;
      for (let m = 0; m <= r; m++) {
        const R = rounds[m];
        h += `<tr class="sep"><td>round ${m + 1} weights</td>${R.wBefore.map((v, i) => cell(v.toFixed(3), R.pred[i] !== Y[i] ? "miss" : "")).join("")}</tr>`;
        h += `<tr><td>stump G${m + 1}</td>${R.pred.map((p, i) => cell(p > 0 ? "+1" : "−1", p !== Y[i] ? "miss" : "")).join("")}</tr>`;
        h += `<tr><td>vote so far</td>${R.F.map((v, i) => cell(f(v, 2), Math.sign(v) !== Y[i] ? "miss" : "")).join("")}</tr>`;
      }
      host.innerHTML = h + "</tbody></table>";
      if (r < 0) { $("abhOut").innerHTML = "All ten points start with weight 0.1. Press Next round."; return; }
      const R = rounds[r], wrong = R.pred.map((p, i) => (p !== Y[i] ? X[i] : null)).filter((v) => v !== null);
      const errs = R.F.filter((v, i) => Math.sign(v) !== Y[i]).length;
      $("abhOut").innerHTML = `<b>Round ${r + 1}.</b> Best stump: predict ${R.pol > 0 ? "+1" : "−1"} for x &lt; ${R.t} and ${R.pol > 0 ? "−1" : "+1"} above. It misclassifies x = ${wrong.join(", ")}, whose weights add up to err = ${R.e.toFixed(4)}. ` +
        `Vote α = log((1 − ${R.e.toFixed(4)}) / ${R.e.toFixed(4)}) = <b>${R.a.toFixed(4)}</b>. The misclassified weights are multiplied by e<sup>α</sup> = ${Math.exp(R.a).toFixed(3)} and all weights rescaled to sum to 1. ` +
        `Committee training errors: <b>${errs}</b> of 10.` + (r === 2 ? " Three stumps, each only 70–82% right on its own weighted data, together get every point right: no single threshold can." : "");
      $("abhNext").textContent = r < 2 ? "Next round ▶" : "↺ Start again";
    }
    $("abhNext").addEventListener("click", () => { r = r < 2 ? r + 1 : -1; draw(); });
    draw();
  })();

  /* ---------- gradient boosting on 4 points ---------- */
  (function () {
    const host = $("gbhTab"); if (!host) return;
    const X = [1, 2, 3, 4], Y = [1, 3, 2, 6], nu = 0.5;
    const stump = (r) => {
      let best = null;
      for (let s = 1; s < X.length; s++) {
        const L = r.slice(0, s), R = r.slice(s), mL = L.reduce((a, b) => a + b, 0) / L.length, mR = R.reduce((a, b) => a + b, 0) / R.length;
        const sse = L.reduce((a, v) => a + (v - mL) ** 2, 0) + R.reduce((a, v) => a + (v - mR) ** 2, 0);
        if (!best || sse < best.sse - 1e-12) best = { s, mL, mR, sse };
      }
      return best;
    };
    let F = X.map(() => Y.reduce((a, b) => a + b, 0) / Y.length);
    const rows = [{ F: F.slice(), note: `f₀ = mean of y = (1 + 3 + 2 + 6)/4 = 3` }];
    for (let m = 0; m < 3; m++) {
      const r = Y.map((y, i) => y - F[i]), st = stump(r);
      const tree = X.map((_, i) => (i < st.s ? st.mL : st.mR));
      F = F.map((v, i) => v + nu * tree[i]);
      rows.push({ r, st, tree, F: F.slice() });
    }
    let k = 0;
    function draw() {
      let h = `<table class="data-table"><thead><tr><th></th>${X.map((x) => `<th>x = ${x}</th>`).join("")}<th>squared error</th></tr></thead><tbody>`;
      h += `<tr><td>target y</td>${Y.map((y) => `<td class="mono">${y}</td>`).join("")}<td></td></tr>`;
      const sse = (F) => Y.reduce((a, y, i) => a + (y - F[i]) ** 2, 0);
      h += `<tr class="sep"><td>f₀</td>${rows[0].F.map((v) => `<td class="mono">${f(v, 2)}</td>`).join("")}<td class="mono">${f(sse(rows[0].F), 2)}</td></tr>`;
      for (let m = 1; m <= k; m++) {
        const R = rows[m];
        h += `<tr class="sep"><td>residual r = y − f${String.fromCharCode(8320 + m - 1)}</td>${R.r.map((v) => `<td class="mono">${f(v, 2)}</td>`).join("")}<td></td></tr>`;
        h += `<tr><td>tree ${m} (leaf means)</td>${R.tree.map((v) => `<td class="mono">${f(v, 2)}</td>`).join("")}<td class="mono">split x ≤ ${R.st.s + 0.5}</td></tr>`;
        h += `<tr><td>f${String.fromCharCode(8320 + m)} = f${String.fromCharCode(8320 + m - 1)} + 0.5 · tree</td>${R.F.map((v) => `<td class="mono"><b>${f(v, 3)}</b></td>`).join("")}<td class="mono">${f(sse(R.F), 3)}</td></tr>`;
      }
      host.innerHTML = h + "</tbody></table>";
      const R = rows[k];
      $("gbhOut").innerHTML = k === 0 ? rows[0].note + ". Its squared error is 4 + 0 + 1 + 9 = 14. Press Next tree." :
        `Tree ${k}: of the three possible splits of the residuals (${R.r.map((v) => f(v, 2)).join(", ")}), x ≤ ${R.st.s + 0.5} leaves the smallest squared error within its two leaves (${f(R.st.sse, 2)}), with leaf values ${f(R.st.mL, 3)} and ${f(R.st.mR, 3)}. Adding half of it (ν = 0.5) cuts the training error to ${f(sse(R.F), 3)}.`;
      $("gbhNext").textContent = k < 3 ? "Next tree ▶" : "↺ Start again";
    }
    $("gbhNext").addEventListener("click", () => { k = k < 3 ? k + 1 : 0; draw(); });
    draw();
  })();
})();
