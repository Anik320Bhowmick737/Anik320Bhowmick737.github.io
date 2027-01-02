/* =========================================================
   Step-by-step reveal for worked examples.
   Markup: <div class="reveal-steps"> ... <div class="rv">step</div> ...
           <button class="pill-btn rv-next">Next step ▶</button> </div>
   The first .rv is shown; each click shows the next one.
========================================================= */
(function () {
  function init(box) {
    const steps = [...box.querySelectorAll(".rv")], btn = box.querySelector(".rv-next"), all = box.querySelector(".rv-all");
    let k = 0;
    function show() {
      steps.forEach((s, i) => { s.hidden = i > k; s.classList.toggle("rv-current", i === k); });
      if (btn) btn.textContent = k < steps.length - 1 ? `Next step ▶ (${k + 1} of ${steps.length})` : "↺ Start again";
    }
    if (btn) btn.addEventListener("click", () => { k = k < steps.length - 1 ? k + 1 : 0; show(); if (k && steps[k].scrollIntoView) steps[k].scrollIntoView({ block: "nearest", behavior: "smooth" }); });
    if (all) all.addEventListener("click", () => { k = steps.length - 1; show(); });
    show();
  }
  const css = document.createElement("style");
  css.textContent = ".reveal-steps .rv{padding:10px 14px;margin:8px 0;border-radius:10px;background:rgba(148,163,184,.07);border-left:3px solid rgba(148,163,184,.35)}.reveal-steps .rv.rv-current{border-left-color:#f59e0b}.reveal-steps .rv-bar{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:10px 0 4px}.reveal-steps td.mono,.reveal-steps .mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}";
  document.head.appendChild(css);
  document.querySelectorAll(".reveal-steps").forEach(init);
})();
