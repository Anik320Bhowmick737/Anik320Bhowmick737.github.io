/* =========================================================
   SHARED ARTICLE BEHAVIOUR (all topic pages)
   - sections fade in once, sidebar highlights the current section
   - sidebar toggle / mobile drawer
   - Plotly charts resize, and re-theme on light/dark switch
   Pages can register redraw callbacks: window.onRetheme.push(fn)
========================================================= */
window.onRetheme = window.onRetheme || [];

(function () {
  function boot() {
    const sections = document.querySelectorAll(".section");
    const navLinks = document.querySelectorAll(".sidebar a.nav");

    const fade = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: "0px 0px -10% 0px" },
    );
    const nav = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            navLinks.forEach((a) =>
              a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id),
            );
          }
        });
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );
    sections.forEach((s) => {
      fade.observe(s);
      nav.observe(s);
    });

    // sidebar
    const btn = document.getElementById("toggleSidebar");
    const sidebar = document.querySelector(".sidebar");
    const content = document.querySelector(".content");
    const isMobile = () => window.matchMedia("(max-width: 900px)").matches;
    if (btn) {
      btn.onclick = () => {
        if (isMobile()) {
          sidebar.classList.toggle("open");
          return;
        }
        sidebar.classList.toggle("collapsed");
        content.classList.toggle("collapsed");
        setTimeout(resizeAll, 350);
      };
    }
    document.querySelectorAll(".sidebar a").forEach((a) =>
      a.addEventListener("click", () => {
        if (isMobile()) sidebar.classList.remove("open");
      }),
    );
    if (window.lucide) lucide.createIcons();
  }

  function resizeAll() {
    if (!window.Plotly) return;
    document.querySelectorAll(".js-plotly-plot").forEach((el) => Plotly.Plots.resize(el));
  }
  window.addEventListener("resize", resizeAll);

  // A figure's box can change size without the window changing: the sidebar
  // opening, side-by-side figures stacking on a phone, the key-note column
  // appearing, fonts or equations loading above it. Watch every figure box and
  // refit just that figure (batched to one redraw per frame).
  if (typeof ResizeObserver !== "undefined") {
    const pending = new Set();
    let queued = false;
    const ro = new ResizeObserver((entries) => {
      entries.forEach((e) => { if (e.target.classList.contains("js-plotly-plot")) pending.add(e.target); });
      if (queued || !pending.size) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (window.Plotly) pending.forEach((el) => { if (el.offsetWidth) Plotly.Plots.resize(el); });
        pending.clear();
      });
    });
    const watch = (root) => root.querySelectorAll && root.querySelectorAll(".js-plotly-plot").forEach((el) => {
      if (!el.__roWatched) { el.__roWatched = true; ro.observe(el); }
    });
    // figures are drawn lazily, so pick them up as they appear
    let scan = null;
    new MutationObserver(() => {
      if (scan) return;
      scan = setTimeout(() => { scan = null; watch(document); }, 200);
    }).observe(document.body, { childList: true, subtree: true });
    watch(document);
  }

  document.addEventListener("themechange", () => {
    if (!window.Plotly) return;
    const t = PT();
    document.querySelectorAll(".js-plotly-plot").forEach((gd) => {
      const upd = { paper_bgcolor: t.bg, plot_bgcolor: t.bg, "font.color": t.fg };
      if (!(gd.layout && gd.layout.scene)) {
        upd["xaxis.gridcolor"] = t.grid;
        upd["yaxis.gridcolor"] = t.grid;
      }
      Plotly.relayout(gd, upd);
    });
    window.onRetheme.forEach((fn) => fn());
  });

  if (document.readyState === "complete") setTimeout(boot, 300);
  else window.addEventListener("load", () => setTimeout(boot, 300));
})();
