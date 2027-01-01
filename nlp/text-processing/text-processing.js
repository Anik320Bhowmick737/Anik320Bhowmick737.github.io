/* =========================================================
   TEXT PROCESSING: interactive figures
   Needs Plotly, js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  const cfg = { responsive: true, displayModeBar: false };
  const lay = (t, extra) =>
    Object.assign(
      {
        paper_bgcolor: t.bg, plot_bgcolor: t.bg, font: { color: t.fg },
        margin: { l: 58, r: 12, t: 10, b: 46 }, legend: { orientation: "h", y: -0.2 },
      },
      extra,
    );
  const C = { blue: "#38bdf8", green: "#4ade80", purple: "#a78bfa", red: "#f87171", pink: "#f472b6" };
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) =>
      b.addEventListener("click", () => {
        document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b));
        onPick(b.dataset[attr]);
      }),
    );
  }
  const clearPills = (attr) => document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.remove("active"));

  /* =========================================================
     PORTER STEMMER (Porter 1980), with a trace of every step
  ========================================================= */
  const isCons = (w, i) => {
    const ch = w[i];
    if ("aeiou".includes(ch)) return false;
    if (ch === "y") return i === 0 ? true : !isCons(w, i - 1);
    return true;
  };
  // measure m of a stem: the number of VC sequences in [C](VC)^m[V]
  function measure(s) {
    let m = 0, i = 0;
    const n = s.length;
    while (i < n && isCons(s, i)) i++;
    while (i < n) {
      while (i < n && !isCons(s, i)) i++;
      if (i >= n) break;
      while (i < n && isCons(s, i)) i++;
      m++;
    }
    return m;
  }
  const hasVowel = (s) => { for (let i = 0; i < s.length; i++) if (!isCons(s, i)) return true; return false; };
  const endsDouble = (s) => s.length > 1 && s[s.length - 1] === s[s.length - 2] && isCons(s, s.length - 1);
  const endsCVC = (s) => {
    const n = s.length;
    return n >= 3 && isCons(s, n - 3) && !isCons(s, n - 2) && isCons(s, n - 1) && !"wxy".includes(s[n - 1]);
  };
  // a group of rules: the rule with the longest matching suffix is chosen; it fires only if its condition holds
  function applyGroup(w, rules) {
    let best = null;
    for (const r of rules) if (w.endsWith(r[0]) && (!best || r[0].length > best[0].length)) best = r;
    if (!best) return null;
    const stem = w.slice(0, w.length - best[0].length);
    const ok = best[2](stem);
    return { rule: best, stem, ok, out: ok ? stem + best[1] : w };
  }
  const M = (k) => (s) => measure(s) > k;
  const STEP2 = [["ational", "ate"], ["tional", "tion"], ["enci", "ence"], ["anci", "ance"], ["izer", "ize"], ["abli", "able"], ["alli", "al"], ["entli", "ent"], ["eli", "e"], ["ousli", "ous"], ["ization", "ize"], ["ation", "ate"], ["ator", "ate"], ["alism", "al"], ["iveness", "ive"], ["fulness", "ful"], ["ousness", "ous"], ["aliti", "al"], ["iviti", "ive"], ["biliti", "ble"]].map(([a, b]) => [a, b, M(0)]);
  const STEP3 = [["icate", "ic"], ["ative", ""], ["alize", "al"], ["iciti", "ic"], ["ical", "ic"], ["ful", ""], ["ness", ""]].map(([a, b]) => [a, b, M(0)]);
  const STEP4 = ["al", "ance", "ence", "er", "ic", "able", "ible", "ant", "ement", "ment", "ent", "ou", "ism", "ate", "iti", "ous", "ive", "ize"].map((a) => [a, "", M(1)]);
  STEP4.push(["ion", "", (s) => measure(s) > 1 && (s.endsWith("s") || s.endsWith("t"))]);
  const show = (r) => `${r.rule[0].toUpperCase()} → ${r.rule[1] ? r.rule[1].toUpperCase() : "(nothing)"}`;

  function porter(word) {
    let w = word.toLowerCase();
    const trace = [];
    const log = (step, rule, m) => trace.push({ step, rule, w, m });
    if (w.length <= 2) { log("all", "words of 1–2 letters are left alone", "–"); return { stem: w, trace }; }
    // Step 1a: plurals
    const a = applyGroup(w, [["sses", "ss", () => true], ["ies", "i", () => true], ["ss", "ss", () => true], ["s", "", () => true]]);
    if (a && a.rule[0] !== "ss") { w = a.out; log("1a", show(a), measure(a.stem)); } else log("1a", a ? "SS → SS (kept)" : "—", "–");
    // Step 1b: -eed, -ed, -ing
    let extra = false;
    const b = applyGroup(w, [["eed", "ee", M(0)], ["ed", "", hasVowel], ["ing", "", hasVowel]]);
    if (b && b.ok) {
      w = b.out;
      log("1b", show(b) + (b.rule[0] === "eed" ? "  (m > 0)" : "  (stem has a vowel)"), measure(b.stem));
      extra = b.rule[0] !== "eed";
    } else log("1b", b ? `${b.rule[0].toUpperCase()} matched, but its condition failed` : "—", b ? measure(b.stem) : "–");
    if (extra) {
      if (/(at|bl|iz)$/.test(w)) { w += "e"; log("1b+", "AT/BL/IZ → add E", measure(w)); }
      else if (endsDouble(w) && !/[lsz]$/.test(w)) { w = w.slice(0, -1); log("1b+", "double consonant → single", measure(w)); }
      else if (measure(w) === 1 && endsCVC(w)) { w += "e"; log("1b+", "(m = 1, ends consonant-vowel-consonant) → add E", 1); }
    }
    // Step 1c: y -> i
    if (w.endsWith("y") && hasVowel(w.slice(0, -1))) { w = w.slice(0, -1) + "i"; log("1c", "Y → I  (stem has a vowel)", measure(w.slice(0, -1))); }
    else log("1c", "—", "–");
    // Steps 2, 3, 4
    for (const [name, rules] of [["2", STEP2], ["3", STEP3], ["4", STEP4]]) {
      const r = applyGroup(w, rules);
      if (r && r.ok) { w = r.out; log(name, show(r) + (name === "4" ? "  (m > 1)" : "  (m > 0)"), measure(r.stem)); }
      else if (r) log(name, `${r.rule[0].toUpperCase()} matched, but m = ${measure(r.stem)} is too small`, measure(r.stem));
      else log(name, "—", "–");
    }
    // Step 5a: final e
    if (w.endsWith("e")) {
      const s = w.slice(0, -1), m = measure(s);
      if (m > 1 || (m === 1 && !endsCVC(s))) { w = s; log("5a", m > 1 ? "E → (nothing)  (m > 1)" : "E → (nothing)  (m = 1, not CVC)", m); }
      else log("5a", "E kept", m);
    } else log("5a", "—", "–");
    // Step 5b: -ll
    if (measure(w) > 1 && endsDouble(w) && w.endsWith("l")) { w = w.slice(0, -1); log("5b", "LL → L  (m > 1)", measure(w)); }
    else log("5b", "—", "–");
    return { stem: w, trace };
  }
  window.__porter = porter; // handy for checking in the console

  // a tiny lemma dictionary, for comparison with the stemmer
  const LEMMA = {
    was: "be", were: "be", is: "be", are: "be", been: "be", am: "be", mice: "mouse", geese: "goose", children: "child", feet: "foot",
    better: "good (adjective)", best: "good (adjective)", ran: "run", running: "run", went: "go", gone: "go", saw: "see (verb) / saw (noun)",
    hopping: "hop", ponies: "pony", relational: "relational", generalizations: "generalization", replacement: "replacement", cement: "cement",
    university: "university", universities: "university", studies: "study", studying: "study", caresses: "caress", cats: "cat", happily: "happily",
    alumni: "alumnus", data: "datum", women: "woman", men: "man", teeth: "tooth", bought: "buy", thought: "think",
  };

  /* =========================================================
     TOKENIZERS
  ========================================================= */
  const ABBR = new Set(["dr.", "mr.", "mrs.", "ms.", "prof.", "st.", "vs.", "etc.", "e.g.", "i.e.", "u.s.", "u.k.", "inc.", "jan.", "feb.", "no."]);
  const TOKEN_RE = new RegExp([
    "https?:\\/\\/[^\\s]+?(?=[.,!?;:)\"']?(?:\\s|$))", // URLs (leave trailing punctuation outside)
    "[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+",                  // email addresses
    "\\$?\\d+(?:[.,]\\d+)*%?",                             // numbers, prices, percentages
    "(?:[A-Za-z]\\.){2,}",                                 // dotted abbreviations like U.S.
    "[A-Za-z]+\\.(?=\\s)",                                 // a word followed by a period (checked against the list below)
    "[A-Za-z]+(?:-[A-Za-z]+)+",                            // hyphenated words
    "n't|'s|'re|'ll|'ve|'d|'m",                            // clitics
    "[A-Za-z]+(?=n't)",                                    // the part of didn't before n't
    "[A-Za-z\\u00C0-\\u024F]+",                            // plain words (including accented letters)
    "\\S",                                                 // anything else: punctuation
  ].join("|"), "gi");
  function ruleTokens(text) {
    const out = [];
    for (const m of text.matchAll(TOKEN_RE)) {
      let t = m[0];
      // "lab." that is not a known abbreviation: split the period off
      if (/^[A-Za-z]+\.$/.test(t) && !ABBR.has(t.toLowerCase())) { out.push(t.slice(0, -1), "."); continue; }
      out.push(t);
    }
    // sentence ends: . ! ? tokens, plus a known abbreviation only if the next word is capitalized and the abbreviation is not a title
    return out.map((t, i) => {
      const next = out[i + 1] || "";
      let end = t === "!" || t === "?" || t === ".";
      if (end && t === "." && /^\d/.test(next)) end = false;
      if (end && next === '"') end = true;
      return { t, end };
    });
  }
  /* =========================================================
     1. UNICODE INSPECTOR
  ========================================================= */
  (function () {
    if (!$("uIn")) return;
    let form = "NFC";
    const NAMES = { 0x301: "combining acute accent", 0x308: "combining diaeresis", 0x300: "combining grave accent", 0x20: "space" };
    function draw() {
      const raw = $("uIn").value, s = form === "none" ? raw : raw.normalize(form);
      const enc = new TextEncoder(), rows = [];
      let bytes = 0, cps = 0;
      for (const ch of s) {
        const cp = ch.codePointAt(0), b = enc.encode(ch);
        bytes += b.length; cps++;
        if (rows.length < 60) {
          const shown = /\p{M}/u.test(ch) ? `◌${ch}` : ch === " " ? "␠" : ch;
          const name = NAMES[cp] ? ` <span style="opacity:.7">(${NAMES[cp]})</span>` : "";
          rows.push(`<tr><td>${esc(shown)}${name}</td><td class="mono">U+${cp.toString(16).toUpperCase().padStart(4, "0")}</td><td class="mono">${[...b].map((x) => x.toString(16).toUpperCase().padStart(2, "0")).join(" ")}</td><td class="mono">${[...b].map((x) => x.toString(2).padStart(8, "0")).join(" ")}</td></tr>`);
        }
      }
      $("uTable").innerHTML = rows.join("") || '<tr><td colspan="4">Type something above.</td></tr>';
      const nfc = raw.normalize("NFC"), nfd = raw.normalize("NFD");
      $("uOut").textContent = `${cps} code points, ${bytes} UTF-8 bytes (${[...s].length === s.length ? "" : `JavaScript's .length says ${s.length}, because it counts UTF-16 units; `}ASCII characters take 1 byte, the rest 2–4). In NFC this text has ${[...nfc].length} code points, in NFD ${[...nfd].length}: ${nfc === nfd ? "here the two forms are identical" : "the same visible text, two different code-point sequences"}.`;
    }
    $("uIn").addEventListener("input", draw);
    pillGroup("un", (v) => { form = v; draw(); });
    draw();
  })();

  /* =========================================================
     2. REGEX PLAYGROUND
  ========================================================= */
  (function () {
    if (!$("rxPat")) return;
    const P = {
      the0: ["the", false], the1: ["\\bthe\\b", false], the2: ["\\b[tT]he\\b", false],
      money: ["\\$\\d+(\\.\\d{2})?", false], email: ["[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+", false],
      date: ["(\\d{4})-(\\d{2})-(\\d{2})", false], greedy: ["<.*>", false], lazy: ["<.*?>", false],
    };
    function run() {
      const pat = $("rxPat").value, text = $("rxText").value, flags = "g" + ($("rxI").checked ? "i" : "");
      let re;
      try { re = new RegExp(pat, flags); } catch (e) { $("rxOut").innerHTML = esc(text); $("rxRead").innerHTML = `<span class="err">Invalid pattern: ${esc(e.message)}</span>`; return; }
      if (!pat) { $("rxOut").innerHTML = esc(text); $("rxRead").textContent = "Type a pattern."; return; }
      let html = "", last = 0, n = 0, k = 0;
      const groups = [];
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) && k++ < 2000) {
        if (m[0] === "") { re.lastIndex++; continue; } // skip empty matches so the loop always advances
        html += esc(text.slice(last, m.index)) + `<mark class="${n % 2 ? "g" : ""}">${esc(m[0])}</mark>`;
        last = m.index + m[0].length; n++;
        if (m.length > 1 && groups.length < 6) groups.push(`“${m[0]}” → ${m.slice(1).map((g, i) => `group ${i + 1} = ${g === undefined ? "(none)" : "“" + g + "”"}`).join(", ")}`);
      }
      html += esc(text.slice(last));
      $("rxOut").innerHTML = html;
      $("rxRead").textContent = `${n} match${n === 1 ? "" : "es"}` + (groups.length ? ". Captures: " + groups.join("; ") : "") + (pat === "the" ? ". Notice “theory” and “other”: false positives." : pat === "\\bthe\\b" && !$("rxI").checked ? ". The first “The” is now missed: a false negative." : "");
    }
    const set = (k) => { $("rxPat").value = P[k][0]; $("rxI").checked = P[k][1]; run(); };
    pillGroup("rx", set);
    ["rxPat", "rxText"].forEach((id) => $(id).addEventListener("input", () => { clearPills("rx"); run(); }));
    $("rxI").addEventListener("change", run);
    set("the2");
  })();

  /* =========================================================
     3. TOKENIZERS SIDE BY SIDE
  ========================================================= */
  (function () {
    if (!$("tkText")) return;
    function row(label, toks) {
      return `<div class="tok-row"><span class="lbl">${label} · ${toks.length} tokens</span><div class="chips">${toks.map((x) => `<span class="chip ${x.cls || ""}">${esc(x.t)}</span>`).join("")}</div></div>`;
    }
    function draw() {
      const text = $("tkText").value;
      const ws = text.split(/\s+/).filter(Boolean).map((t) => ({ t, cls: /[.,!?;:"]$|^"/.test(t) && !ABBR.has(t.toLowerCase()) && !/^\$?\d+(?:[.,]\d+)*$/.test(t) ? "bad" : "" }));
      const wordOnly = [...text.matchAll(/\w+/g)].map((m, i, all) => {
        const after = text[m.index + m[0].length] || "", before = text[m.index - 1] || "";
        const broken = /[.'@$/:?=-]/.test(after) && /\w/.test(text[m.index + m[0].length + 1] || "") || /[.'@$/:?=-]/.test(before) && /\w/.test(text[m.index - 2] || "") || before === "$";
        return { t: m[0], cls: broken ? "bad" : "" };
      });
      const rules = ruleTokens(text);
      const sents = rules.filter((x) => x.end).length;
      $("tkOut").innerHTML =
        row("Split on whitespace", ws) +
        row("Runs of word characters, \\w+", wordOnly) +
        row("Rule-based (Penn Treebank style)", rules.map((x) => ({ t: x.t, cls: x.end ? "sb" : /^(n't|'s|'re|'ll|'ve|'d|'m)$/i.test(x.t) ? "p" : "" })));
      const wsBad = ws.filter((x) => x.cls).length, wBad = wordOnly.filter((x) => x.cls).length;
      $("tkRead").textContent = `Whitespace leaves ${wsBad} tokens with punctuation stuck on; \\w+ breaks apart ${wBad} pieces of numbers, abbreviations, contractions and URLs; the rule-based tokenizer keeps them whole, splits the clitics (purple) and finds ${sents} sentence end${sents === 1 ? "" : "s"} (yellow), skipping the periods in "Dr.", "U.S." and "3.5".`;
    }
    $("tkText").addEventListener("input", draw);
    draw();
  })();

  /* =========================================================
     4. MAXMATCH SEGMENTATION
  ========================================================= */
  (function () {
    if (!$("mmOut")) return;
    const EX = {
      zh: {
        text: "他特别喜欢北京烤鸭",
        dict: ["他", "特别", "特", "别", "喜欢", "喜", "欢", "北京", "北", "京", "烤鸭", "烤", "鸭"],
        gloss: { 他: "he", 特别: "especially", 喜欢: "likes", 北京: "Beijing", 烤鸭: "roast duck" },
        right: ["他", "特别", "喜欢", "北京", "烤鸭"],
      },
      en: {
        text: "thetabledownthere",
        dict: ["the", "theta", "table", "tab", "a", "bled", "led", "down", "own", "there", "here", "her", "ere", "do", "we", "at"],
        gloss: {},
        right: ["the", "table", "down", "there"],
      },
    };
    function maxmatch(text, dict) {
      const D = new Set(dict), maxL = Math.max(...dict.map((d) => [...d].length)), chars = [...text], out = [];
      let i = 0;
      while (i < chars.length) {
        let took = 1;
        for (let L = Math.min(maxL, chars.length - i); L >= 1; L--) if (D.has(chars.slice(i, i + L).join(""))) { took = L; break; }
        out.push({ w: chars.slice(i, i + took).join(""), at: i });
        i += took;
      }
      return out;
    }
    function draw(k) {
      const E = EX[k], seg = maxmatch(E.text, E.dict);
      const steps = seg.map((s, n) => `<tr><td>${n + 1}</td><td class="mono">${esc([...E.text].slice(s.at).join(""))}</td><td class="mono"><b>${esc(s.w)}</b>${E.gloss[s.w] ? ` <span style="opacity:.7">(${E.gloss[s.w]})</span>` : ""}</td></tr>`).join("");
      const same = seg.map((s) => s.w).join(" ") === E.right.join(" ");
      $("mmOut").innerHTML = `<p class="viz-caption">Dictionary: ${E.dict.map(esc).join(", ")}</p><div class="table-wrap"><table class="data-table"><thead><tr><th>Step</th><th>Text left</th><th>Longest dictionary match</th></tr></thead><tbody>${steps}</tbody></table></div>`;
      $("mmRead").textContent = `MaxMatch: ${seg.map((s) => s.w).join(" · ")}. Correct: ${E.right.join(" · ")}. ${same ? "They agree: short words make greedy matching safe." : "Greedy matching grabbed the longer word “theta” and never recovered."}`;
    }
    pillGroup("mm", draw);
    draw("zh");
  })();

  /* =========================================================
     5. PORTER TRACE
  ========================================================= */
  (function () {
    if (!$("psTable")) return;
    function draw(word) {
      const w = (word || "").trim().toLowerCase().replace(/[^a-z]/g, "");
      if (!w) { $("psTable").innerHTML = '<tr><td colspan="4">Type a word (letters only).</td></tr>'; $("psOut").textContent = ""; return; }
      const { stem, trace } = porter(w);
      $("psTable").innerHTML = `<tr><td>start</td><td>—</td><td class="mono">${esc(w)}</td><td>${measure(w)}</td></tr>` + trace.map((r) => `<tr${r.rule === "—" ? ' style="opacity:.55"' : ""}><td>${r.step}</td><td>${esc(r.rule)}</td><td class="mono">${esc(r.w)}</td><td>${r.m}</td></tr>`).join("");
      const lem = LEMMA[w];
      $("psOut").textContent = `stem: “${stem}”` + (lem ? ` · lemma: “${lem}”` : " · (not in the small lemma dictionary)") + (w === "university" ? ` · and “universe” also stems to “${porter("universe").stem}”: over-stemming.` : w === "was" ? " · no suffix rule can turn “was” into “be”; only a dictionary can." : "");
    }
    pillGroup("ps", (v) => { $("psIn").value = ""; draw(v); });
    $("psIn").addEventListener("input", () => { clearPills("ps"); draw($("psIn").value); });
    draw("generalizations");
  })();

  /* =========================================================
     6. ZIPF AND HEAPS ON THIS PAGE
  ========================================================= */
  (function () {
    if (!$("zPlot")) return;
    let mode = "lower";
    const pageTokens = () => {
      // the article text only: skip the figures' own output, so the numbers describe the prose
      const main = document.querySelector("main").cloneNode(true);
      main.querySelectorAll(".viz-box, .refs, .breadcrumb, .page-nav, .site-footer, mjx-container, script").forEach((e) => e.remove());
      return (main.textContent.match(/[\p{L}]+(?:'[\p{L}]+)?/gu) || []);
    };
    let RAW = null;
    const norm = (t) => (mode === "raw" ? t : mode === "lower" ? t.toLowerCase() : porter(t.toLowerCase()).stem);
    const fit = (xs, ys) => { // least squares y = a + b x
      const n = xs.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
      let sxy = 0, sxx = 0;
      xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
      const b = sxy / sxx; return { a: my - b * mx, b };
    };
    function draw() {
      const t = PT();
      if (!RAW) RAW = pageTokens();
      const toks = RAW.map(norm), cnt = new Map();
      toks.forEach((w) => cnt.set(w, (cnt.get(w) || 0) + 1));
      const sorted = [...cnt.entries()].sort((a, b) => b[1] - a[1]);
      const rank = sorted.map((_, i) => i + 1), freq = sorted.map((e) => e[1]);
      // fit the Zipf slope on the well-populated part of the curve (ranks 1..200)
      const K = Math.min(200, sorted.length), z = fit(rank.slice(0, K).map(Math.log10), freq.slice(0, K).map(Math.log10));
      Plotly.react("zPlot", [
        { x: rank, y: freq, mode: "markers", name: "types", marker: { size: 5, color: C.blue, opacity: 0.7 }, text: sorted.map((e) => e[0]), hovertemplate: "#%{x} “%{text}”: %{y}<extra></extra>" },
        { x: [1, K], y: [10 ** z.a, 10 ** (z.a + z.b * Math.log10(K))], mode: "lines", name: `fit: slope ${z.b.toFixed(2)}`, line: { color: t.amber, width: 3 } },
      ], lay(t, { xaxis: { title: "rank r", type: "log", gridcolor: t.grid }, yaxis: { title: "frequency f(r)", type: "log", gridcolor: t.grid } }), cfg);
      // Heaps: vocabulary after each of the first N tokens, for all three normalizations
      const curves = ["raw", "lower", "stem"].map((md) => {
        const seen = new Set(), xs = [], ys = [];
        RAW.forEach((w, i) => {
          seen.add(md === "raw" ? w : md === "lower" ? w.toLowerCase() : porter(w.toLowerCase()).stem);
          if ((i + 1) % 25 === 0 || i === RAW.length - 1) { xs.push(i + 1); ys.push(seen.size); }
        });
        return { md, xs, ys };
      });
      const cur = curves.find((c) => c.md === mode), h = fit(cur.xs.filter((x) => x >= 100).map(Math.log10), cur.ys.filter((_, i) => cur.xs[i] >= 100).map(Math.log10));
      const names = { raw: "as written", lower: "case-folded", stem: "case-folded + stemmed" }, cols = { raw: C.purple, lower: C.blue, stem: C.green };
      Plotly.react("hPlot", curves.map((c) => ({ x: c.xs, y: c.ys, mode: "lines", name: names[c.md], line: { color: cols[c.md], width: c.md === mode ? 3.5 : 1.5 }, opacity: c.md === mode ? 1 : 0.55 })), lay(t, {
        xaxis: { title: "tokens read, N", gridcolor: t.grid }, yaxis: { title: "vocabulary size |V|", gridcolor: t.grid },
      }), cfg);
      const once = sorted.filter((e) => e[1] === 1).length;
      $("zOut").textContent = `This page: ${toks.length.toLocaleString("en-US")} tokens, ${sorted.length.toLocaleString("en-US")} types (${names[mode]}). Top words: ${sorted.slice(0, 8).map((e) => e[0]).join(", ")}. The top 10 types cover ${(100 * freq.slice(0, 10).reduce((s, v) => s + v, 0) / toks.length).toFixed(0)}% of all tokens, and ${(100 * once / sorted.length).toFixed(0)}% of types appear only once. Zipf slope ≈ ${z.b.toFixed(2)}; Heaps exponent β ≈ ${h.b.toFixed(2)}, k ≈ ${(10 ** h.a).toFixed(1)}. With only a few thousand tokens the vocabulary is still in its fast early growth, so β comes out above 0.5 and the Zipf slope shallower than −1; the textbook values come from collections of millions of tokens, where the Heaps fit becomes excellent beyond about 100,000 tokens.`;
    }
    pillGroup("zn", (v) => { mode = v; draw(); });
    window.onRetheme.push(draw);
    // wait until MathJax has finished, so its rendered math does not pollute the word counts
    const go = () => draw();
    if (window.MathJax && MathJax.startup && MathJax.startup.promise) MathJax.startup.promise.then(go); else window.addEventListener("load", go);
  })();
})();
