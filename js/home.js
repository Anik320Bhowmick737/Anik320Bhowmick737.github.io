window.addEventListener("load", () => {
  // HERO INTRO: content is visible by default; these only animate it in
  gsap.from(".hero h1", { opacity: 0, y: 40, duration: 0.8 });
  gsap.from(".hero-desc", { opacity: 0, y: 20, duration: 0.8, delay: 0.3 });
  gsap.from(".scroll-hint", { opacity: 0, y: 10, duration: 0.8, delay: 0.7 });

  // ABOUT: fades up when it scrolls into view (plain CSS transition, see .reveal)
  const about = document.querySelector(".about.reveal");
  if (about) {
    if (typeof IntersectionObserver === "undefined") about.classList.add("in");
    else {
      const io = new IntersectionObserver((es) => {
        if (es.some((e) => e.isIntersecting)) { about.classList.add("in"); io.disconnect(); }
      }, { threshold: 0.25 });
      io.observe(about);
    }
  }
});

/* ABOUT ME: slide + fade down when opening, up when closing */
(function () {
  const det = document.querySelector("details.about");
  if (!det) return;
  const sum = det.querySelector("summary"), body = det.querySelector(".about-text");
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let anim = null;
  sum.addEventListener("click", (e) => {
    if (reduce || !body.animate) return; // fall back to the instant toggle
    e.preventDefault();
    if (anim) anim.cancel();
    const opening = !det.open;
    if (opening) det.open = true;
    const full = body.scrollHeight, cs = getComputedStyle(body);
    const shut = { height: "0px", opacity: 0, transform: "translateY(-18px)", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px" };
    const openK = { height: full + "px", opacity: 1, transform: "translateY(0)", paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, marginTop: cs.marginTop };
    anim = body.animate(opening ? [shut, openK] : [openK, shut], { duration: opening ? 550 : 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    anim.onfinish = () => { if (!opening) det.open = false; anim = null; };
  });
})();

/* TOPIC CAROUSEL: one card in front; drag, swipe, wheel, arrows or dots move it.
   It wraps around, and cards fade in as they slide toward the centre and fade
   out as they slide away. */
(function () {
  const root = document.getElementById("topicCarousel");
  if (!root) return;
  const track = root.querySelector(".car-track");
  const cards = Array.from(track.querySelectorAll(".card"));
  const dotsBox = document.getElementById("topicDots");
  const n = cards.length;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pos = 0, target = 0, raf = null;

  const wrap = (d) => ((d % n) + n + n / 2) % n - n / 2; // into [-n/2, n/2)
  const dots = cards.map((c, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-label", c.querySelector("h2").textContent);
    b.addEventListener("click", () => goTo(i));
    dotsBox.appendChild(b);
    return b;
  });

  // tab row: one pill per topic, so a reader can jump straight to any card
  const tabsBox = document.getElementById("topicTabs");
  const tabs = tabsBox ? cards.map((c, i) => {
    const t = document.createElement("button");
    t.type = "button";
    t.innerHTML = c.dataset.tab || c.querySelector("h2").innerHTML;
    t.addEventListener("click", () => goTo(i));
    tabsBox.appendChild(t);
    return t;
  }) : [];
  let lastTab = -1;
  function syncTabs(cur) {
    if (cur === lastTab) return;
    lastTab = cur;
    tabs.forEach((t, i) => t.setAttribute("aria-current", i === cur ? "true" : "false"));
    // on phones the row scrolls sideways: bring the active pill into view
    // (scrolling the row itself, never the page)
    const t = tabs[cur];
    if (t && tabsBox.scrollWidth > tabsBox.clientWidth) {
      const left = t.offsetLeft - (tabsBox.clientWidth - t.offsetWidth) / 2;
      tabsBox.scrollTo({ left: Math.max(0, left), behavior: reduce ? "auto" : "smooth" });
    }
  }

  // gentle hover: smoothed so the card eases in and out, never snaps
  const hover = { k: 0, x: 0, y: 0, tk: 0, tx: 0, ty: 0, raf: null };
  function hoverLoop() {
    hover.k += (hover.tk - hover.k) * 0.12;
    hover.x += (hover.tx - hover.x) * 0.12;
    hover.y += (hover.ty - hover.y) * 0.12;
    render();
    const busy = Math.abs(hover.tk - hover.k) + Math.abs(hover.tx - hover.x) + Math.abs(hover.ty - hover.y) > 0.002;
    hover.raf = busy ? requestAnimationFrame(hoverLoop) : null;
  }
  const kick = () => { if (!hover.raf && !reduce) hover.raf = requestAnimationFrame(hoverLoop); };
  cards.forEach((c) => {
    c.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || dragging) return;
      const r = c.getBoundingClientRect();
      hover.tx = (e.clientX - r.left) / r.width - 0.5;
      hover.ty = (e.clientY - r.top) / r.height - 0.5;
      hover.tk = 1; kick();
    });
    c.addEventListener("pointerleave", () => { hover.tk = 0; hover.tx = 0; hover.ty = 0; kick(); });
  });

  function render() {
    const w = track.offsetWidth;
    cards.forEach((c, i) => {
      const d = wrap(i - pos), a = Math.abs(d);
      const op = Math.max(0, 1 - a * 1.15);
      // the front card lifts and tilts a little toward the cursor while hovered
      const hv = a < 0.5 ? hover.k * (1 - a * 2) : 0;
      c.style.transform = `perspective(1200px) translateX(${d * w * 0.85}px) translateY(${-8 * hv}px) scale(${1 - Math.min(a, 1) * 0.15 + 0.015 * hv}) rotateX(${(-hover.y * 4 * hv).toFixed(2)}deg) rotateY(${(hover.x * 5 * hv).toFixed(2)}deg)`;
      c.style.opacity = op.toFixed(3);
      c.style.zIndex = String(100 - Math.round(a * 10));
      c.style.pointerEvents = a < 0.5 ? "auto" : "none";
      c.tabIndex = a < 0.5 ? 0 : -1;
      c.setAttribute("aria-hidden", a < 0.5 ? "false" : "true");
    });
    window.homeScenePos = pos;
    window.dispatchEvent(new Event("homescene"));
    const cur = ((Math.round(pos) % n) + n) % n;
    dots.forEach((b, i) => b.setAttribute("aria-selected", i === cur ? "true" : "false"));
    syncTabs(cur);
  }

  function animate() {
    const diff = target - pos;
    if (reduce || Math.abs(diff) < 0.001) { pos = target; render(); raf = null; return; }
    pos += diff * 0.14;
    render();
    raf = requestAnimationFrame(animate);
  }
  function settle() { if (!raf) raf = requestAnimationFrame(animate); }
  function goTo(i) {
    const cur = ((Math.round(target) % n) + n) % n;
    target = Math.round(target) + wrap(i - cur);
    settle();
  }
  const step = (k) => { target = Math.round(target) + k; settle(); };

  root.querySelector(".prev").addEventListener("click", () => step(-1));
  root.querySelector(".next").addEventListener("click", () => step(1));
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
    if (e.key === "ArrowRight") { step(1); e.preventDefault(); }
  });

  // drag / swipe: the cards follow the finger, then snap to the nearest one
  let startX = 0, startPos = 0, dragging = false, moved = false;
  track.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = true; moved = false; startX = e.clientX; startPos = pos;
    if (raf) { cancelAnimationFrame(raf); raf = null; }
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    if (e.pointerType !== "mouse" && e.buttons === 0) { endDrag(); return; }
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 5) { moved = true; root.classList.add("dragging"); }
    pos = startPos - dx / (track.offsetWidth * 0.85);
    target = pos;
    render();
  });
  // end of a drag: snap to the nearest card. On phones the browser cancels the
  // pointer (pointercancel, no pointerup) as soon as it decides the finger is
  // scrolling the page, which used to leave the cards stuck halfway; every way a
  // drag can end now snaps.
  function endDrag() {
    if (!dragging) return;
    dragging = false; root.classList.remove("dragging");
    const flick = pos - startPos;
    target = Math.abs(flick) > 0.15 && Math.abs(flick) < 0.5 ? startPos + Math.sign(flick) : Math.round(pos);
    settle();
  }
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("blur", endDrag);
  document.addEventListener("visibilitychange", endDrag);
  // a drag must not open the card's link
  track.addEventListener("click", (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
  track.addEventListener("dragstart", (e) => e.preventDefault());

  // sideways trackpad swipe (or shift + wheel): one swipe = one card. The
  // trackpad's leftover "momentum" events are swallowed so a swipe never skips
  // or stalls, and it is never taken as the browser's Back gesture.
  let wAcc = 0, wLocked = false, wQuiet = null;
  window.addEventListener("wheel", (e) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey && root.matches(":hover") ? e.deltaY : 0);
    if (!dx) return;
    e.preventDefault();
    clearTimeout(wQuiet);
    wQuiet = setTimeout(() => { wAcc = 0; wLocked = false; }, 220);
    if (wLocked) return;
    wAcc += dx;
    if (Math.abs(wAcc) > 40) { step(wAcc > 0 ? 1 : -1); wLocked = true; }
  }, { passive: false });

  window.addEventListener("resize", render);
  render();
})();
