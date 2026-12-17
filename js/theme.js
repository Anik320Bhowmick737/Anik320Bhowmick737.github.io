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
