/* =========================================================
   BACKPROP: matrix shapes for one layer, forward and backward
   Needs js/theme.js (PT) and js/article.js (onRetheme)
========================================================= */
(function () {
  const $ = (id) => document.getElementById(id);
  if (!$("shSvg")) return;
  const NS = "http://www.w3.org/2000/svg";
  function el(parent, tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; }
  function pillGroup(attr, onPick) {
    document.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("active", x === b)); onPick(b.dataset[attr]);
    }));
  }
  let ni = 3, no = 2, B = 4;
  const COL = { W: "#a78bfa", H: "#facc15", Z: "#38bdf8", D: "#f472b6", G: "#4ade80" };
  function draw() {
    const t = PT(), svg = $("shSvg"); svg.innerHTML = "";
    const c = 15;
    // a matrix block: rows × cols cells, label above, shape below; returns its width
    const block = (x, yMid, rows, cols, color, name, shape) => {
      const y = yMid - (rows * c) / 2;
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) el(svg, "rect", { x: x + q * c, y: y + r * c, width: c - 2, height: c - 2, rx: 2, fill: color, "fill-opacity": 0.55 });
      el(svg, "text", { x: x + (cols * c) / 2, y: y - 8, fill: color, "font-size": 14, "font-weight": 700, "text-anchor": "middle" }, name);
      el(svg, "text", { x: x + (cols * c) / 2, y: y + rows * c + 16, fill: t.zero, "font-size": 12, "text-anchor": "middle" }, shape);
      return cols * c;
    };
    const op = (x, y, s) => el(svg, "text", { x, y: y + 6, fill: t.fg, "font-size": 20, "text-anchor": "middle" }, s);
    const rows = [
      { title: "forward:  Z = W H", y: 110, parts: [["W", no, ni, COL.W, `${no}×${ni}`], ["·"], ["H (inputs)", ni, B, COL.H, `${ni}×${B}`], ["="], ["Z", no, B, COL.Z, `${no}×${B}`]] },
      { title: "weight gradient:  ∂L/∂W = (1/B) Δ Hᵀ", y: 280, parts: [["Δ (errors)", no, B, COL.D, `${no}×${B}`], ["·"], ["Hᵀ", B, ni, COL.H, `${B}×${ni}`], ["="], ["∂L/∂W", no, ni, COL.G, `${no}×${ni}, like W`]] },
      { title: "error passed down:  Δ⁽ˡ⁻¹⁾ = a′(Z⁽ˡ⁻¹⁾) ⊙ Wᵀ Δ", y: 450, parts: [["Wᵀ", ni, no, COL.W, `${ni}×${no}`], ["·"], ["Δ", no, B, COL.D, `${no}×${B}`], ["="], ["WᵀΔ", ni, B, COL.D, `${ni}×${B}`], ["⊙ a′(Z)"], ["Δ⁽ˡ⁻¹⁾", ni, B, COL.D, `${ni}×${B}`]] },
    ];
    rows.forEach((r) => {
      el(svg, "text", { x: 12, y: r.y - 72, fill: t.fg, "font-size": 14, "font-weight": 600 }, r.title);
      let x = 40;
      r.parts.forEach((p) => {
        if (p.length === 1) { const w = p[0].length > 2 ? 70 : 34; op(x + w / 2, r.y, p[0]); x += w; }
        else { x += block(x, r.y, p[1], p[2], p[3], p[0], p[4]) + 10; }
      });
    });
    el(svg, "text", { x: 12, y: 530, fill: t.zero, "font-size": 12 }, `Each product's inner dimensions match: (${no}×${ni})(${ni}×${B}), (${no}×${B})(${B}×${ni}), (${ni}×${no})(${no}×${B}). The batch size B cancels out of the weight gradient.`);
  }
  pillGroup("shi", (v) => { ni = +v; draw(); });
  pillGroup("sho", (v) => { no = +v; draw(); });
  pillGroup("shb", (v) => { B = +v; draw(); });
  window.onRetheme.push(draw); draw();
})();
