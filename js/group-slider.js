/* GROUP SLIDER for section pages: one group per slide, wrapping around.
   Move with the arrows, the group tabs, the arrow keys, a drag/swipe or a
   sideways trackpad scroll. Slides fade in as they move to the centre and
   fade out as they leave; the box eases to the height of the group shown.
   The position is published as window.groupScenePos for group-bg.js. */
(function () {
  const root = document.getElementById("groupSlider");
  if (!root) return;
  const view = root.querySelector(".gs-viewport");
  const track = root.querySelector(".gs-track");
  const slides = Array.from(track.querySelectorAll(":scope > .group"));
  const tabs = Array.from(root.querySelectorAll(".group-nav a"));
  const n = slides.length;
  if (!n) return;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wrap = (d) => ((d % n) + n + n / 2) % n - n / 2;
  const idx = (p) => ((Math.round(p) % n) + n) % n;

  const fromHash = () => slides.findIndex((s) => "#" + s.id === location.hash);
  let pos = Math.max(0, fromHash()), target = pos, raf = null, lastCur = -1;

  function render() {
    const w = view.clientWidth;
    let h = 0;
    slides.forEach((s, i) => {
      const d = wrap(i - pos), a = Math.abs(d);
      const op = Math.max(0, 1 - a * 1.4);
      s.style.transform = `translateX(${(d * w * 0.55).toFixed(1)}px)`;
      s.style.opacity = op.toFixed(3);
      s.style.visibility = op > 0.01 ? "visible" : "hidden";
      s.style.pointerEvents = a < 0.5 ? "auto" : "none";
      s.setAttribute("aria-hidden", a < 0.5 ? "false" : "true");
      // the box height blends between the heights of the visible groups
      h += s.offsetHeight * Math.max(0, 1 - a);
    });
    view.style.height = Math.round(h) + 32 + 14 + "px";
    const cur = idx(pos);
    tabs.forEach((t, i) => t.setAttribute("aria-current", i === cur ? "true" : "false"));
    if (cur !== lastCur) {
      if (lastCur !== -1) dismissHint();
      lastCur = cur;
      const nav = tabs[cur] && tabs[cur].parentElement;
      if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: tabs[cur].offsetLeft - 8, behavior: reduce ? "auto" : "smooth" });
    }
    window.groupScenePos = pos;
    window.dispatchEvent(new Event("groupscene"));
  }
  function animate() {
    const diff = target - pos;
    if (reduce || Math.abs(diff) < 0.001) {
      pos = target; render(); raf = null;
      const id = slides[idx(pos)].id;
      if (location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
      return;
    }
    pos += diff * 0.13;
    render();
    raf = requestAnimationFrame(animate);
  }
  const settle = () => { if (!raf) raf = requestAnimationFrame(animate); };
  // hints, always visible:
  //  - under the tabs: sideways = more groups (wording for mouse vs touch)
  //  - in each group, under its description: how many chapters, and whether
  //    to scroll down for them (only when the group runs past the screen)
  const hint = document.getElementById("gsHint");
  const mouse = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (hint && mouse) hint.firstElementChild.textContent = "⟷ Use the arrows or swipe for more groups";
  const counts = slides.map((s) => {
    const n = s.querySelectorAll(".card").length;
    const p = document.createElement("p");
    p.className = "group-count";
    p.dataset.n = n;
    const desc = s.querySelector(".group-desc") || s.querySelector(".group-title");
    desc.insertAdjacentElement("afterend", p);
    return p;
  });
  function updateCounts() {
    counts.forEach((p, i) => {
      const n = +p.dataset.n, tall = slides[i].getBoundingClientRect().top + slides[i].offsetHeight > window.innerHeight + 40;
      p.textContent = tall ? `↓ Scroll for all ${n} chapters` : `${n} chapter${n === 1 ? "" : "s"}`;
    });
  }
  function dismissHint() {}

  function goTo(i) { target = Math.round(target) + wrap(i - idx(target)); settle(); }
  const step = (k) => { target = Math.round(target) + k; settle(); };

  root.querySelector(".gs-btn.prev").addEventListener("click", () => step(-1));
  root.querySelector(".gs-btn.next").addEventListener("click", () => step(1));
  tabs.forEach((t, i) => t.addEventListener("click", (e) => { e.preventDefault(); goTo(i); }));
  root.addEventListener("keydown", (e) => {
    if (e.target.closest("a, button") && !e.target.closest(".group-nav")) return;
    if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
    if (e.key === "ArrowRight") { step(1); e.preventDefault(); }
  });
  window.addEventListener("hashchange", () => { const i = fromHash(); if (i >= 0) goTo(i); });

  // drag / swipe
  let startX = 0, startY = 0, startPos = 0, dragging = false, moved = false, locked = null;
  view.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = true; moved = false; locked = null;
    startX = e.clientX; startY = e.clientY; startPos = pos;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (locked === null && Math.hypot(dx, dy) > 8) locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (locked !== "x") return;
    moved = true; root.classList.add("dragging");
    pos = startPos - dx / (view.clientWidth * 0.55);
    target = pos; render();
  });
  // a phone cancels the pointer (pointercancel, no pointerup) once it decides the
  // finger is scrolling the page: snap in every case so no slide is left halfway
  function endDrag() {
    if (!dragging) return;
    dragging = false; root.classList.remove("dragging");
    if (locked !== "x") { target = Math.round(pos); settle(); return; }
    const flick = pos - startPos;
    target = Math.abs(flick) > 0.12 && Math.abs(flick) < 0.5 ? startPos + Math.sign(flick) : Math.round(pos);
    settle();
  }
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("blur", endDrag);
  view.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  view.addEventListener("dragstart", (e) => e.preventDefault());

  // sideways trackpad swipe anywhere on the page: one swipe = one group.
  // The trackpad keeps sending "momentum" events for a moment after the
  // fingers lift; those are swallowed so a swipe never skips or stalls, and
  // the page never treats the swipe as the browser's Back gesture.
  let wAcc = 0, wLocked = false, wQuiet = null;
  window.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    clearTimeout(wQuiet);
    wQuiet = setTimeout(() => { wAcc = 0; wLocked = false; }, 220);
    if (wLocked) return;
    wAcc += e.deltaX;
    if (Math.abs(wAcc) > 40) { step(wAcc > 0 ? 1 : -1); wLocked = true; }
  }, { passive: false });

  // heights change as cards reveal or images load, and on resize
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { if (!raf) render(); }) : null;
  if (ro) slides.forEach((s) => ro.observe(s));
  window.addEventListener("resize", () => { render(); updateCounts(); });
  render();
  updateCounts();
  window.addEventListener("load", updateCounts);
})();
