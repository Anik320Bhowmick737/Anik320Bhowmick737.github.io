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
    document.querySelectorAll(".group-nav, .group-title, .group-desc, .subgroup, .card, .site-footer"),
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
  // MAGNETIC + GLOW EFFECT
  // -------------------------
  cards.forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();

      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // glow position variables
      card.style.setProperty("--x", `${x}px`);
      card.style.setProperty("--y", `${y}px`);

      // magnetic movement
      const moveX = (x - rect.width / 2) / 14;
      const moveY = (y - rect.height / 2) / 14;

      gsap.to(card, {
        x: moveX,
        y: moveY,
        scale: 1.05,
        duration: 0.25,
        ease: "power2.out",
      });
    });

    card.addEventListener("mouseleave", () => {
      gsap.to(card, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.4,
        ease: "power3.out",
      });
    });
  });
});
