/* =========================================================
   THEME: follows the device's light/dark setting by default;
   the toggle overrides it and the choice is remembered.
   Load this in <head> (not deferred) so there is no flash.
========================================================= */
(function () {
  const KEY = "ai-notes-theme";
  const media = window.matchMedia("(prefers-color-scheme: light)");

  function stored() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function current() {
    return document.documentElement.getAttribute("data-theme") || "dark";
  }

  function apply(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.colorScheme = theme;
    const btn = document.getElementById("themeToggle");
    if (btn) {
      btn.innerHTML = theme === "dark" ? SUN : MOON;
      btn.setAttribute(
        "aria-label",
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
      );
      btn.title = btn.getAttribute("aria-label");
    }
    document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
  }

  const SUN =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';

  // colours for Plotly charts, read at draw time
  window.PT = function () {
    return current() === "light"
      ? {
          bg: "#ffffff",
          fg: "#1e293b",
          grid: "#e2e8f0",
          zero: "#94a3b8",
          amber: "#d97706",
          annBg: "rgba(255,255,255,0.9)",
        }
      : {
          bg: "#111827",
          fg: "#ffffff",
          grid: "#1f2937",
          zero: "#64748b",
          amber: "#facc15",
          annBg: "rgba(0,0,0,0.7)",
        };
  };

  // set before first paint
  document.documentElement.setAttribute(
    "data-theme",
    stored() || (media.matches ? "light" : "dark"),
  );
  document.documentElement.style.colorScheme = current();

  // follow the device while the visitor has not chosen
  media.addEventListener("change", (e) => {
    if (!stored()) apply(e.matches ? "light" : "dark");
  });

  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.createElement("button");
    btn.id = "themeToggle";
    btn.className = "theme-toggle";
    btn.type = "button";
    btn.onclick = () => {
      const next = current() === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(KEY, next);
      } catch (e) {}
      apply(next);
    };
    document.body.appendChild(btn);
    btn.innerHTML = current() === "dark" ? SUN : MOON;
    btn.setAttribute(
      "aria-label",
      current() === "dark" ? "Switch to light mode" : "Switch to dark mode",
    );
    btn.title = btn.getAttribute("aria-label");
  });
})();

/* =========================================================
   FIGURES ON SMALL SCREENS (every page loads this file before Plotly)
   1. A legend placed under a narrow figure wraps onto several lines and
      runs into the x-axis title. When the figure is narrow, the legend is
      moved above the plot instead, where Plotly makes room for it.
   2. Each figure refits whenever its own box changes size (sidebar opening,
      side-by-side figures stacking, equations loading above it), not only
      when the window is resized.
========================================================= */
(function () {
  const NARROW = 600; // px width of the figure itself

  function fixLayout(gd, layout) {
    try {
      const el = typeof gd === "string" ? document.getElementById(gd) : gd;
      const w = (el && el.offsetWidth) || window.innerWidth;
      const lg = layout && layout.legend;
      if (w < NARROW && lg && lg.orientation === "h" && (lg.y == null || lg.y < 0.05)) {
        layout.legend = Object.assign({}, lg, { x: 0, xanchor: "left", y: 1.02, yanchor: "bottom" });
      }
    } catch (e) { /* never block a figure from drawing */ }
    return layout;
  }

  let ro = null;
  const pending = new Set();
  let queued = false;
  function watch(el) {
    if (!ro || !el || el.__roWatched) return;
    el.__roWatched = true;
    ro.observe(el);
  }

  function patch(P) {
    if (!P || P.__smallScreenPatch) return;
    P.__smallScreenPatch = true;
    ["newPlot", "react"].forEach((fn) => {
      const orig = P[fn];
      if (typeof orig !== "function") return;
      P[fn] = function (gd, data, layout, config) {
        if (data && !Array.isArray(data) && data.data) data.layout = fixLayout(gd, data.layout || {});
        else layout = fixLayout(gd, layout);
        const out = orig.call(this, gd, data, layout, config);
        const el = typeof gd === "string" ? document.getElementById(gd) : gd;
        watch(el);
        return out;
      };
    });
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver((entries) => {
        entries.forEach((e) => pending.add(e.target));
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          pending.forEach((el) => { if (el.offsetWidth && el._fullLayout) P.Plots.resize(el); });
          pending.clear();
        });
      });
    }
  }

  if (window.Plotly) patch(window.Plotly);
  else {
    let v;
    try {
      Object.defineProperty(window, "Plotly", {
        configurable: true,
        enumerable: true,
        get() { return v; },
        set(x) { v = x; patch(x); },
      });
    } catch (e) { /* leave Plotly untouched if the property cannot be hooked */ }
  }
})();

/* =========================================================
   STICKY CONTROLS for tall figures (every article page)
   When an interactive box is taller than the screen, its main slider row
   stays pinned while you scroll through the figures it drives: pinned to
   the top if the figures come after the controls, to the bottom if they
   come before. Rows already marked ctrl-sticky by hand are left alone, and
   a row taking more than a third of the screen is never pinned (phones).
========================================================= */
(function () {
  function plotsAround(row, box) {
    let before = false, after = false;
    box.querySelectorAll(".js-plotly-plot, div[id]").forEach((el) => {
      if (el.contains(row) || row.contains(el) || el.querySelector("input")) return;
      const pos = row.compareDocumentPosition(el);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) after = true;
      else if (pos & Node.DOCUMENT_POSITION_PRECEDING) before = true;
    });
    return { before, after };
  }
  function apply() {
    const vh = window.innerHeight;
    document.querySelectorAll(".viz-box").forEach((box) => {
      if (box.querySelector(".ctrl-sticky")) return; // hand-placed already
      const rows = Array.from(box.querySelectorAll(".ctrl-row")).filter((r) => r.querySelector('input[type="range"], .pill-btn, select'));
      rows.forEach((r) => r.classList.remove("auto-sticky-top", "auto-sticky-bottom"));
      if (!rows.length || box.offsetHeight < vh * 1.15) return;
      // pin the single row with the most controls, if it is compact enough
      // sliders count most: they are what you drag while watching the figure
      const count = (r) => 3 * r.querySelectorAll('input[type="range"]').length + r.querySelectorAll(".pill-btn, select").length;
      const row = rows.slice().sort((a, b) => count(b) - count(a))[0];
      if (row.offsetHeight > vh * 0.33) return;
      const { before, after } = plotsAround(row, box);
      if (after) row.classList.add("auto-sticky-top");
      else if (before) row.classList.add("auto-sticky-bottom");
    });
  }
  let timer = null;
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(apply, ms); };
  document.addEventListener("DOMContentLoaded", () => later(300));
  window.addEventListener("load", () => { later(600); setTimeout(apply, 2500); }); // after figures draw
  window.addEventListener("resize", () => later(250));
})();

/* =========================================================
   RELIABLE TAPS ON PHONES (every page)
   While an animation is drawing, a phone's browser can be too busy to turn
   a tap into a "click" in time, so the first tap on Pause seemed ignored.
   Here a quick tap on any button acts as soon as the finger lifts, and the
   browser's own (late) click for that same tap is then ignored, so a tap
   always counts exactly once. Scrolls and long presses are left alone.
========================================================= */
(function () {
  let down = null;
  let swallow = null; // { btn, until }
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    const btn = e.target.closest("button");
    down = btn && !btn.disabled ? { btn, x: e.clientX, y: e.clientY, t: performance.now() } : null;
  }, true);
  document.addEventListener("pointercancel", () => { down = null; }, true);
  document.addEventListener("pointerup", (e) => {
    if (e.pointerType !== "touch" || !down) return;
    const d = down; down = null;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10;
    const long = performance.now() - d.t > 600;
    if (moved || long || !d.btn.contains(e.target)) return;
    swallow = { btn: d.btn, until: performance.now() + 1500 };
    d.btn.click(); // our click (not "trusted"): passes straight through
  }, true);
  document.addEventListener("click", (e) => {
    if (!e.isTrusted || !swallow) return;
    if (performance.now() > swallow.until) { swallow = null; return; }
    if (swallow.btn.contains(e.target)) {
      // the browser's own click for a tap we already handled
      e.preventDefault();
      e.stopImmediatePropagation();
      swallow = null;
    }
  }, true);
})();
