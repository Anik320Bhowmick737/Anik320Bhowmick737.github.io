/* =========================================================
   TEXT PROCESSING: byte-pair encoding, merge by merge
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  if (!$("bpWords")) return;
  const CORPUS = [["low", 5], ["lowest", 2], ["newer", 6], ["wider", 3], ["new", 2]];
  const MAXM = 8;
  // precompute the state after each merge
  const states = [];
  (function () {
    let words = CORPUS.map(([w, c]) => ({ toks: [...w.split(""), "_"], c }));
    let vocab = [...new Set(words.flatMap((w) => w.toks))].sort();
    states.push({ words: words.map((w) => ({ toks: w.toks.slice(), c: w.c })), vocab: vocab.slice(), merge: null, counts: null });
    for (let m = 0; m < MAXM; m++) {
      const counts = new Map();
      words.forEach((w) => { for (let i = 0; i + 1 < w.toks.length; i++) { const k = w.toks[i] + " " + w.toks[i + 1]; counts.set(k, (counts.get(k) || 0) + w.c); } });
      let best = null; counts.forEach((v, k) => { if (!best || v > best[1]) best = [k, v]; });
      const [a, b] = best[0].split(" "), nt = a + b;
      words = words.map((w) => { const t = []; for (let i = 0; i < w.toks.length; i++) { if (i + 1 < w.toks.length && w.toks[i] === a && w.toks[i + 1] === b) { t.push(nt); i++; } else t.push(w.toks[i]); } return { toks: t, c: w.c }; });
      vocab.push(nt);
      states.push({ words: words.map((w) => ({ toks: w.toks.slice(), c: w.c })), vocab: vocab.slice(), merge: [a, b, nt, best[1]], counts: [...counts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6) });
    }
  })();
  let k = 0;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  function draw() {
    const S = states[k];
    $("bpWords").innerHTML = S.words.map((w) => `<span class="cnt">${w.c}×</span>${w.toks.map((t) => `<span class="tk ${S.merge && t === S.merge[2] ? "new" : ""}">${esc(t)}</span>`).join("")}`).join("<br>");
    const learned = states.slice(1, k + 1).map((s) => `${s.merge[0]} + ${s.merge[1]} → ${s.merge[2]}`);
    $("bpPanel").innerHTML = k === 0 ? `<div class="mono">Start: every word split into characters plus the end marker _. Vocabulary (${S.vocab.length} symbols): ${S.vocab.map(esc).join(" ")}</div>` :
      `<div class="mono">Merge ${k}: most frequent pairs were ${S.counts.map(([p, c]) => `“${esc(p)}” ${c}`).join(", ")}. Merge “${esc(S.merge[0])}” + “${esc(S.merge[1])}” (${S.merge[3]} times) into “${esc(S.merge[2])}”.<br>Learned merges, in order: ${learned.map(esc).join(";  ")}.<br>Vocabulary now ${S.vocab.length} symbols.${k === MAXM ? " Frequent words (low, newer) have become single symbols, while rare ones (lowest, wider) are built from pieces: that is how subword vocabularies handle both." : ""}</div>`;
    $("bpPrev").disabled = k === 0; $("bpNext").disabled = k === MAXM;
  }
  $("bpNext").addEventListener("click", () => { k = Math.min(MAXM, k + 1); draw(); });
  $("bpPrev").addEventListener("click", () => { k = Math.max(0, k - 1); draw(); });
  draw();
})();
