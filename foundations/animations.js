window.addEventListener("DOMContentLoaded", () => {
  const cards = document.querySelectorAll(".card");

  // -------------------------
  // HERO ANIMATION
  // -------------------------
  const tl = gsap.timeline();

  tl.to(".hero h1", {
    opacity: 1,
    y: 0,
    duration: 0.8,
    ease: "power3.out",
  });

  tl.to(
    ".hero p",
    {
      opacity: 1,
      y: 0,
      duration: 0.8,
      ease: "power3.out",
    },
    "-=0.4",
  );

  // -------------------------
  // SCROLL REVEAL: headings and cards fade in as they enter the view,
  // in reading order, once the hero animation has finished
  // -------------------------
  const items = Array.from(
    document.querySelectorAll(".group-nav, .gs-hint:not([hidden]), .group-title, .group-desc, .subgroup, .card, .site-footer"),
  );
  let queue = [];
  let scheduled = false;
  function flush() {
    scheduled = false;
    const batch = queue.sort((a, b) => items.indexOf(a) - items.indexOf(b));
    queue = [];
    gsap.to(batch, {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.7,
      stagger: 0.08,
      ease: "power3.out",
    });
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        queue.push(e.target);
      });
      if (queue.length && !scheduled) {
        scheduled = true;
        requestAnimationFrame(flush);
      }
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
  );
  tl.eventCallback("onComplete", () => items.forEach((el) => io.observe(el)));

  // -------------------------
  // HOVER: glow follows the cursor; the card lifts and tilts a little
  // toward it (calm, no chasing the mouse)
  // -------------------------
  const canHover = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  cards.forEach((card) => {
    if (card.classList.contains("soon") || !canHover) return;
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      card.style.setProperty("--x", `${x}px`);
      card.style.setProperty("--y", `${y}px`);
      const rx = (y / rect.height - 0.5) * -6, ry = (x / rect.width - 0.5) * 7;
      gsap.to(card, { y: -6, scale: 1.02, rotationX: rx, rotationY: ry, transformPerspective: 900, duration: 0.5, ease: "power2.out", overwrite: "auto" });
    });
    card.addEventListener("mouseleave", () => {
      gsap.to(card, { y: 0, scale: 1, rotationX: 0, rotationY: 0, duration: 0.6, ease: "power3.out", overwrite: "auto" });
    });
  });
});
