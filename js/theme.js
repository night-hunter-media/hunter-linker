  // Runs before first paint: route flag + colour theme.
  (function () {
    var root = document.documentElement;
    var cls = root.classList;
    cls.add("js");
    if (/^\/yt[spc]?\/[^\/]+/.test(location.pathname)) cls.add("is-redirect");

    var theme = null;
    try { theme = localStorage.getItem("hunterlinker:theme:v1"); } catch (e) {}
    if (theme !== "light" && theme !== "dark") {
      theme = window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    root.setAttribute("data-theme", theme);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#ffffff" : "#080808");
  })();
