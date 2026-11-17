  // Route flag set before first paint so the right view shows with no flash.
  (function () {
    var c = document.documentElement.classList;
    c.add("js");
    if (/^\/yt[spc]?\/[^\/]+/.test(location.pathname)) c.add("is-redirect");
  })();
