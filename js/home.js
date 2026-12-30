window.addEventListener("load", () => {
  // HERO INTRO: content is visible by default; these only animate it in
  gsap.from(".hero h1", { opacity: 0, y: 40, duration: 0.8 });
  gsap.from(".hero-desc", { opacity: 0, y: 20, duration: 0.8, delay: 0.3 });
  gsap.from(".scroll-hint", { opacity: 0, y: 10, duration: 0.8, delay: 0.7 });

  // CARDS AND ABOUT: fade up once as they come into view
  gsap.from(".home-sections .card", {
    opacity: 0,
    y: 40,
    scale: 0.97,
    duration: 0.7,
    stagger: 0.12,
    ease: "power3.out",
    scrollTrigger: { trigger: ".home-sections .grid", start: "top 90%", once: true },
  });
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
