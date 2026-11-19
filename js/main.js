(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  // =====================================================================
  //  Shared: parsing, validation, link building
  // =====================================================================
  var ID11        = /^[\w-]{11}$/;
  var CHANNEL_ID  = /^UC[\w-]{22}$/;
  var PLAYLIST_ID = /^[\w-]{12,80}$/;
  var HANDLE      = /^[^\s\/?#@&]{1,100}$/;

  var TYPE_LABEL = { v: "Video", s: "Short", h: "Channel", i: "Channel", p: "Playlist" };

  function safeDecode(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

  // "90" | "90s" | "1m30s" | "1h2m3s" | "1:30" | "1:02:03" → seconds (NaN if invalid, 0 if empty)
  function parseTime(s) {
    if (s == null) return 0;
    s = String(s).trim().toLowerCase();
    if (!s) return 0;
    if (/^\d+$/.test(s)) return +s;
    var m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    if (m && (m[1] || m[2] || m[3])) return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
    m = s.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/);
    if (m) return (+m[1] || 0) * 3600 + (+m[2]) * 60 + (+m[3]);
    return NaN;
  }
  function fmtTime(sec) {
    sec = Math.max(0, sec | 0);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return h ? h + ":" + pad(m) + ":" + pad(s) : m + ":" + pad(s);
  }

  function isValid(p) {
    if (!p || !p.id) return false;
    switch (p.type) {
      case "v": case "s": return ID11.test(p.id);
      case "i": return CHANNEL_ID.test(p.id);
      case "p": return PLAYLIST_ID.test(p.id);
      case "h": return HANDLE.test(p.id);
    }
    return false;
  }

  // Raw user input → {type,id,t} | {error:"legacy"} | null
  function parseYouTubeInput(raw) {
    raw = (raw || "").trim();
    if (!raw) return null;

    if (raw.charAt(0) === "@") {
      var h = safeDecode(raw.slice(1).split(/[\/?#]/)[0]);
      return HANDLE.test(h) ? { type: "h", id: h } : null;
    }
    if (ID11.test(raw)) return { type: "v", id: raw };
    if (CHANNEL_ID.test(raw)) return { type: "i", id: raw };

    var url;
    try { url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw); }
    catch (e) { return null; }

    var host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    var parts = url.pathname.split("/").filter(Boolean).map(safeDecode);
    var tRaw = url.searchParams.get("t") || url.searchParams.get("start") || "";
    var t = parseTime(tRaw); if (!(t > 0)) t = 0;
    var p = null;

    if (host === "youtu.be") {
      if (parts[0]) p = { type: "v", id: parts[0], t: t };
    } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      var first = parts[0];
      if (first === "watch" && url.searchParams.get("v")) {
        p = { type: "v", id: url.searchParams.get("v"), t: t };
      } else if (first === "shorts" && parts[1]) {
        p = { type: "s", id: parts[1] };
      } else if ((first === "live" || first === "embed" || first === "v") && parts[1]) {
        p = { type: "v", id: parts[1], t: t };
      } else if (first === "playlist" && url.searchParams.get("list")) {
        p = { type: "p", id: url.searchParams.get("list") };
      } else if (first && first.charAt(0) === "@") {
        p = { type: "h", id: first.slice(1) };
      } else if (first === "channel" && parts[1]) {
        p = { type: "i", id: parts[1] };
      } else if ((first === "c" || first === "user") && parts[1]) {
        return { error: "legacy" };
      }
    }
    return isValid(p) ? p : null;
  }

  // Path-based route (/yt/…, /yts/…, /ytp/…, /ytc/…) → {type,id,t} | null
  function routeFromPath() {
    var seg = location.pathname.split("/").filter(Boolean).map(safeDecode);
    if (seg.length < 2 || !seg[1].trim()) return null;
    var id = seg[1].trim(), kind = seg[0];
    var t = parseTime(new URLSearchParams(location.search).get("t")); if (!(t > 0)) t = 0;
    if (kind === "yts") return { type: "s", id: id };
    if (kind === "ytp") return { type: "p", id: id };
    if (kind === "ytc") return { type: "i", id: id };
    if (kind === "yt") {
      return id.charAt(0) === "@" ? { type: "h", id: id.slice(1) } : { type: "v", id: id, t: t };
    }
    return null;
  }

  function hunterPath(p) {
    var id = encodeURIComponent(p.id);
    switch (p.type) {
      case "s": return "/yts/" + id;
      case "p": return "/ytp/" + id;
      case "i": return "/ytc/" + id;
      case "h": return "/yt/@" + id;
      default:  return "/yt/" + id + (p.t ? "?t=" + p.t : "");
    }
  }
  function siteBase() {
    return /^https?:$/.test(location.protocol) ? location.origin : "https://your-site.vercel.app";
  }

  // The path YouTube itself uses, shared by the web URL, iOS scheme and Android intent
  function ytPath(p) {
    var id = encodeURIComponent(p.id);
    switch (p.type) {
      case "s": return "shorts/" + id;
      case "p": return "playlist?list=" + id;
      case "i": return "channel/" + id;
      case "h": return "@" + id;
      default:  return "watch?v=" + id + (p.t ? "&t=" + p.t + "s" : "");
    }
  }
  function webUrlFor(p) { return "https://www.youtube.com/" + ytPath(p); }
  function thumbUrl(p) { return "https://i.ytimg.com/vi/" + encodeURIComponent(p.id) + "/mqdefault.jpg"; }

  // =====================================================================
  //  Channel avatars
  // =====================================================================
  // YouTube's oEmbed endpoint does not support channel URLs, so resolve the
  // avatar through the official Data API when a key is configured, otherwise
  // through this site's own /api/channel function (which reads the public
  // channel page), with Unavatar as the last resort. Results are cached in
  // localStorage.
  var YT_API_KEY = (function () {
    var key = window.HUNTERLINKER_YT_API_KEY;
    if (!key) {
      var meta = document.querySelector('meta[name="hunterlinker-youtube-api-key"]');
      key = meta ? meta.getAttribute("content") : "";
    }
    return String(key || "").trim();
  })();

  var AVATAR_CACHE_KEY = "hunterlinker:avatars:v1";
  var AVATAR_TTL = 7 * 24 * 60 * 60 * 1000; // one week
  var AVATAR_FAIL_TTL = 60 * 60 * 1000;     // retry failures after an hour
  var avatarCache = null;
  var channelInflight = {};

  function channelKey(p) { return p.type + ":" + p.id; }

  function readAvatarCache() {
    if (avatarCache) return avatarCache;
    try {
      var parsed = JSON.parse(localStorage.getItem(AVATAR_CACHE_KEY));
      avatarCache = parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) { avatarCache = {}; }
    return avatarCache;
  }
  function writeAvatarCache() {
    try {
      var now = Date.now();
      for (var k in avatarCache) {
        if (avatarCache.hasOwnProperty(k) && (!avatarCache[k] || avatarCache[k].exp < now)) delete avatarCache[k];
      }
      localStorage.setItem(AVATAR_CACHE_KEY, JSON.stringify(avatarCache || {}));
    } catch (e) {}
  }
  function cachedAvatar(p) {
    var entry = readAvatarCache()[channelKey(p)];
    if (!entry || !entry.exp || entry.exp < Date.now()) return null;
    return entry;
  }
  function storeAvatar(p, data, ttl) {
    readAvatarCache()[channelKey(p)] = {
      url: data && data.url ? data.url : "",
      title: data && data.title ? data.title : "",
      provider: data && data.provider ? data.provider : "",
      exp: Date.now() + ttl
    };
    writeAvatarCache();
  }

  function channelApiUrl(p) {
    return "https://www.googleapis.com/youtube/v3/channels?part=snippet&key=" + encodeURIComponent(YT_API_KEY) +
      (p.type === "i"
        ? "&id=" + encodeURIComponent(p.id)
        : "&forHandle=" + encodeURIComponent("@" + p.id));
  }
  function channelAvatarUrl(p) {
    return "https://unavatar.io/youtube/" + (p.type === "h" ? "@" : "") +
      encodeURIComponent(p.id) + "?json=true&fallback=false";
  }
  function channelProxyUrl(p) {
    return "/api/channel?" +
      (p.type === "i" ? "id=" : "handle=") + encodeURIComponent(p.id);
  }

  // Unavatar's free tier asks for visible attribution, so only show the credit
  // when Unavatar actually supplied the logo.
  function avatarNeedsCredit(provider) { return provider === "unavatar"; }

  // cb({ url, title } | null) — deduped, cached, best-effort.
  function fetchChannel(p, cb) {
    if (p.type !== "h" && p.type !== "i") return cb(null);
    var hit = cachedAvatar(p);
    if (hit) {
      if (hit.url) setAvatarCredit(avatarNeedsCredit(hit.provider));
      return cb(hit.url ? hit : null);
    }

    var key = channelKey(p);
    if (channelInflight[key]) { channelInflight[key].push(cb); return; }
    channelInflight[key] = [cb];

    var settled = false;
    var ctl = window.AbortController ? new AbortController() : null;
    var opts = ctl ? { signal: ctl.signal } : undefined;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); settle(null); }, 9000);

    function settle(data) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      storeAvatar(p, data, data && data.url ? AVATAR_TTL : AVATAR_FAIL_TTL);
      if (data && data.url) setAvatarCredit(avatarNeedsCredit(data.provider));
      var listeners = channelInflight[key] || [];
      delete channelInflight[key];
      listeners.forEach(function (fn) { fn(data && data.url ? data : null); });
    }

    // Last resort: Unavatar. Its free tier is rate-limited and requires credit.
    function viaUnavatar() {
      fetch(channelAvatarUrl(p), opts)
        .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
        .then(function (j) {
          var url = j && j.url;
          if (!url || !/^https:\/\//.test(url)) return Promise.reject();
          settle({ url: url, provider: "unavatar" });
        })
        .catch(function () { if (!settled) settle(null); });
    }

    // Keyless path: this site's own function reads the public channel page.
    // If the site is hosted without it (or it fails), fall back to Unavatar.
    function viaProxy() {
      var pctl = window.AbortController ? new AbortController() : null;
      var ptimer = setTimeout(function () { if (pctl) pctl.abort(); }, 4500);
      fetch(channelProxyUrl(p), pctl ? { signal: pctl.signal } : undefined)
        .then(function (r) {
          // Static hosts answer unknown paths with index.html, not JSON.
          return r.ok ? r.json() : Promise.reject();
        })
        .then(function (j) {
          clearTimeout(ptimer);
          var url = j && j.url;
          if (!url || !/^https:\/\/yt[34]\.(?:googleusercontent\.com|ggpht\.com)\//.test(url)) {
            return Promise.reject();
          }
          settle({ url: url, title: (j && j.title) || "", provider: "direct" });
        })
        .catch(function () {
          clearTimeout(ptimer);
          if (!settled) viaUnavatar();
        });
    }

    function viaApi() {
      fetch(channelApiUrl(p), opts)
        .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
        .then(function (j) {
          var snippet = j && j.items && j.items[0] && j.items[0].snippet;
          var thumbs = (snippet && snippet.thumbnails) || {};
          var thumb = thumbs.medium || thumbs.high || thumbs.default;
          if (!snippet || !thumb || !thumb.url) return Promise.reject();
          settle({ url: thumb.url, title: snippet.title || "", provider: "youtube" });
        })
        .catch(function () { if (!settled) viaProxy(); });
    }

    if (YT_API_KEY) viaApi(); else viaProxy();
  }

  // Unavatar's free tier asks for visible attribution, so show the credit only
  // when Unavatar actually supplied the logo.
  function setAvatarCredit(show) {
    var els = document.querySelectorAll("[data-avatar-credit]");
    for (var i = 0; i < els.length; i++) els[i].hidden = !show;
  }

  // Best-effort title/author/thumbnail from YouTube oEmbed. oEmbed also accepts
  // playlist URLs and returns the first video's artwork. Silently degrades if
  // blocked or offline.
  var metaCache = {};
  function fetchMeta(p, cb) {
    if (p.type !== "v" && p.type !== "s" && p.type !== "p") return cb(null);
    var key = p.type + ":" + p.id;
    if (metaCache[key] !== undefined) return cb(metaCache[key]);
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 4500);
    var target = p.type === "p"
      ? "https://www.youtube.com/playlist?list=" + encodeURIComponent(p.id)
      : "https://www.youtube.com/watch?v=" + encodeURIComponent(p.id);
    fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(target), ctl ? { signal: ctl.signal } : undefined)
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (j) {
        clearTimeout(timer);
        metaCache[key] = { title: j.title, author: j.author_name, thumb: j.thumbnail_url || "" };
        cb(metaCache[key]);
      })
      .catch(function () { clearTimeout(timer); metaCache[key] = null; cb(null); });
  }

  var toastTimer;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }

  function copyText(text) {
    function legacy() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, 99999);
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      return ok ? Promise.resolve() : Promise.reject();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(legacy);
    }
    return legacy();
  }

  var LS_KEY = "hunterlinker:history:v1";
  function lsGet() { try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch (e) { return []; } }
  function lsSet(v) { try { localStorage.setItem(LS_KEY, JSON.stringify(v)); } catch (e) {} }

  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initThemeToggle() {
    var toggle = $("themeToggle");
    if (!toggle) return;

    var meta = document.querySelector('meta[name="theme-color"]');
    var storageKey = "hunterlinker:theme:v1";

    function readStoredTheme() {
      try { return localStorage.getItem(storageKey); } catch (e) { return null; }
    }

    function syncToggle() {
      var theme = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      var next = theme === "dark" ? "light" : "dark";
      toggle.setAttribute("aria-label", "Switch to " + next + " theme");
      toggle.setAttribute("title", "Switch to " + next + " theme");
      if (meta) meta.setAttribute("content", theme === "light" ? "#ffffff" : "#080808");
    }

    function applyTheme(theme) {
      document.documentElement.setAttribute("data-theme", theme);
      syncToggle();
    }

    toggle.addEventListener("click", function () {
      var theme = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(theme);
      try { localStorage.setItem(storageKey, theme); } catch (e) {}
    });

    // Follow the system preference only until the visitor makes a choice.
    if (window.matchMedia) {
      var mq = matchMedia("(prefers-color-scheme: light)");
      var onSystemTheme = function (e) {
        if (readStoredTheme()) return;
        applyTheme(e.matches ? "light" : "dark");
      };
      if (mq.addEventListener) mq.addEventListener("change", onSystemTheme);
      else if (mq.addListener) mq.addListener(onSystemTheme);
    }

    syncToggle();
  }

  // =====================================================================
  //  Redirect mode
  // =====================================================================
  if (document.documentElement.classList.contains("is-redirect")) { initRedirect(); }
  else { initLanding(); }

  function initRedirect() {
    document.querySelector('meta[name="robots"]').setAttribute("content", "noindex,nofollow");
    var p = routeFromPath();

    var titleEl = $("title"), subEl = $("subtitle"), btn = $("openBtn"), btnLabel = $("btnLabel"),
        fallbackEl = $("fallback"), progressEl = $("progress"), webLink = $("webLink"),
        mediaEl = $("rvMedia"), iconEl = $("rvIcon"), badgeEl = $("rvBadge"), metaEl = $("rvMeta");

    // --- Broken / unrecognised link ---
    if (!isValid(p)) {
      document.title = "Link problem — Hunter Linker";
      titleEl.textContent = "This link looks broken";
      subEl.textContent = "The video or channel ID in it isn't valid. Double-check the link, or make a fresh one.";
      mediaEl.hidden = true; metaEl.hidden = true; progressEl.hidden = true; webLink.hidden = true;
      btnLabel.textContent = "Create a new link";
      btn.addEventListener("click", function () { location.href = "/"; });
      return;
    }

    var web = webUrlFor(p);
    var path = ytPath(p);
    webLink.href = web;
    document.title = "Opening " + (TYPE_LABEL[p.type] || "YouTube") + " — Hunter Linker";
    badgeEl.textContent = TYPE_LABEL[p.type]; badgeEl.hidden = false;

    // Thumbnail + title (videos & Shorts)
    if (p.type === "v" || p.type === "s") {
      var img = new Image();
      img.alt = "";
      img.onload = function () { mediaEl.insertBefore(img, badgeEl); iconEl.style.cssText = "position:absolute;opacity:.9"; };
      img.src = thumbUrl(p);
      fetchMeta(p, function (m) {
        if (m && m.title) { metaEl.textContent = m.title + (m.author ? " · " + m.author : ""); metaEl.title = metaEl.textContent; }
      });
    } else if (p.type === "h" || p.type === "i") {
      metaEl.textContent = p.type === "h" ? "@" + p.id : p.id;
      mediaEl.classList.add("is-avatar");
      fetchChannel(p, function (m) {
        if (!m) return;
        if (m.title) {
          metaEl.textContent = m.title + (p.type === "h" ? " · @" + p.id : "");
          metaEl.title = metaEl.textContent;
        }
        var avatar = new Image();
        avatar.alt = "";
        avatar.onload = function () {
          mediaEl.insertBefore(avatar, badgeEl);
          iconEl.style.display = "none";
        };
        avatar.src = m.url;
      });
    } else if (p.type === "p") {
      metaEl.textContent = "Playlist · " + p.id;
      fetchMeta(p, function (m) {
        if (!m) return;
        if (m.title) {
          metaEl.textContent = m.title + (m.author ? " · " + m.author : "");
          metaEl.title = metaEl.textContent;
        }
        if (!m.thumb) return;
        var thumb = new Image();
        thumb.alt = "";
        thumb.onload = function () {
          mediaEl.insertBefore(thumb, badgeEl);
          iconEl.style.cssText = "position:absolute;opacity:.9";
        };
        thumb.src = m.thumb;
      });
    }

    // --- Platform detection ---
    var ua = navigator.userAgent || "";
    var isIOS = (/iPad|iPhone|iPod/.test(ua) && !window.MSStream) ||
                (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS reports as Mac
    var isAndroid = /Android/.test(ua);
    var isMobile = isIOS || isAndroid;
    var isInApp = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Threads|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|Pinterest|Twitter|Line\/|MicroMessenger|KAKAOTALK/i.test(ua) ||
                  (isAndroid && /; wv\)/.test(ua)) ||
                  (isIOS && !/Safari\//.test(ua)); // iOS WebViews omit the Safari token

    var appUrl;
    if (isIOS) {
      appUrl = "youtube://www.youtube.com/" + path;
    } else if (isAndroid) {
      appUrl = "intent://www.youtube.com/" + path +
               "#Intent;scheme=https;package=com.google.android.youtube;" +
               "S.browser_fallback_url=" + encodeURIComponent(web) + ";end";
    } else {
      appUrl = web;
    }

    // --- Helpers ---
    var fallbackTimer = null, autoTimer = null, wasHidden = false, launched = false;

    function runProgress(ms) {
      progressEl.hidden = false;
      progressEl.style.setProperty("--dur", ms + "ms");
      progressEl.classList.remove("run"); void progressEl.offsetWidth; progressEl.classList.add("run");
    }
    function stopProgress() { progressEl.classList.remove("run"); progressEl.hidden = true; }
    function goWeb() { location.replace(web); } // replace → Back button won't re-trigger the redirect

    function showFallbackHelp() {
      fallbackEl.innerHTML = isIOS
        ? "Button not working? Tap the <strong>⋯</strong> or <strong>Safari compass</strong> icon on this screen and choose <strong>“Open in Safari”</strong>, then try again."
        : "Button not working? Tap <strong>⋮</strong> in the top corner of this screen and choose <strong>“Open in Chrome”</strong> (or your browser), then try again.";
      fallbackEl.hidden = false;
    }

    function launchApp(autoFallbackMs) {
      launched = true; wasHidden = false;
      clearTimeout(fallbackTimer);
      location.href = appUrl;
      fallbackTimer = setTimeout(function () {
        // Still looking at this page → the app didn't take over.
        if (!document.hidden && !wasHidden) goWeb();
      }, autoFallbackMs);
    }

    // If the user comes back after the app opened, stop and offer a retry
    // (instead of leaving a spinner running forever).
    function onReturn() {
      clearTimeout(fallbackTimer); clearTimeout(autoTimer);
      stopProgress();
      titleEl.textContent = "Back so soon?";
      subEl.textContent = "Tap below to open it again.";
      btnLabel.textContent = "Open again";
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { wasHidden = true; }
      else if (wasHidden && launched) { wasHidden = false; onReturn(); }
    });
    window.addEventListener("pagehide", function () { wasHidden = true; });
    window.addEventListener("pageshow", function (e) { if (e.persisted && launched) onReturn(); });

    // --- Desktop: go straight to the web ---
    if (!isMobile) {
      titleEl.textContent = "Taking you to YouTube";
      subEl.textContent = "You're on desktop — continuing in your browser…";
      btnLabel.textContent = "Continue to YouTube";
      runProgress(1400);
      autoTimer = setTimeout(goWeb, 1400);
      btn.addEventListener("click", function () { clearTimeout(autoTimer); goWeb(); });
      return;
    }

    // --- In-app browser: needs a real tap (OS gesture requirement) ---
    if (isInApp) {
      titleEl.textContent = "Open in the YouTube app";
      subEl.textContent = "Tap below to open this in the app.";
      btnLabel.textContent = "Open in YouTube";
      stopProgress();
      showFallbackHelp();
      btn.addEventListener("click", function () { launchApp(1800); });
      return;
    }

    // --- Standard mobile browser: try the app automatically ---
    titleEl.textContent = "Opening YouTube";
    subEl.textContent = "Taking you to the app…";
    btnLabel.textContent = "Open manually";
    runProgress(2000);
    launchApp(2000);
    btn.addEventListener("click", function () {
      titleEl.textContent = "Opening YouTube";
      subEl.textContent = "Taking you to the app…";
      launchApp(2000); runProgress(2000);
    });
  }

  // =====================================================================
  //  Landing mode
  // =====================================================================
  function initLanding() {
    $("year").textContent = new Date().getFullYear();
    initThemeToggle();

    // ---- nav shadow, reveal-on-scroll ----
    var nav = $("nav");
    var onScroll = function () { nav.classList.toggle("scrolled", window.scrollY > 8); };
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });

    // ---- compact navigation menu (small screens) ----
    var navMenu = $("navMenu");
    if (navMenu) {
      navMenu.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () { navMenu.removeAttribute("open"); });
      });
      document.addEventListener("click", function (e) {
        if (navMenu.open && !navMenu.contains(e.target)) navMenu.removeAttribute("open");
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && navMenu.open) navMenu.removeAttribute("open");
      });
    }

    var revealEls = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
      }, { threshold: 0.12 });
      revealEls.forEach(function (el) { io.observe(el); });
    } else {
      revealEls.forEach(function (el) { el.classList.add("in"); });
    }

    // ---- phone demo ----
    var phone = $("phone"), stepBtns = document.querySelectorAll(".step-btn"), step = 0, stepTimer = null;
    function setStep(n) {
      step = n; phone.setAttribute("data-step", n);
      stepBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.s === n)); });
    }
    function autoplay() {
      clearInterval(stepTimer);
      if (reduceMotion) return;
      stepTimer = setInterval(function () { if (!document.hidden) setStep((step + 1) % 3); }, 3200);
    }
    stepBtns.forEach(function (b) { b.addEventListener("click", function () { setStep(+b.dataset.s); autoplay(); }); });
    autoplay();

    // ---- generator ----
    var input = $("sourceInput"), generateBtn = $("generateBtn"), errorMsg = $("errorMsg"),
        detect = $("detect"), opts = $("opts"), startInput = $("startInput"), startHint = $("startHint"),
        resultView = $("resultView"), resultInput = $("resultInput"), copyBtn = $("copyBtn"),
        testLink = $("testLink"), shareBtn = $("shareBtn"), qrBtn = $("qrBtn"), qrPanel = $("qrPanel"), qrImg = $("qrImg"),
        pvThumb = $("pvThumb"), pvTitle = $("pvTitle"), pvSub = $("pvSub"), pasteBtn = $("pasteBtn"),
        historyEl = $("history"), historyList = $("historyList");

    var current = null, currentLink = "", debounceTimer = null, metaToken = 0;
    var LEGACY_MSG = "Old-style /c/ and /user/ links can't be converted. Open the channel and copy its @handle or /channel/UC… link instead.";
    var DEFAULT_MSG = "Couldn't read that link — try a YouTube video, Shorts, playlist, or @handle URL.";

    function setError(msg) {
      errorMsg.textContent = msg || ""; errorMsg.hidden = !msg;
      input.setAttribute("aria-invalid", msg ? "true" : "false");
    }

    function resetResult() {
      current = null; currentLink = ""; metaToken++;
      resultView.hidden = true; detect.hidden = true; opts.hidden = true; qrPanel.hidden = true;
      qrBtn.setAttribute("aria-expanded", "false");
    }

    function applyChannelTitle(p, title, token) {
      if (token !== metaToken || !title) return;
      pvTitle.textContent = title;
      pvSub.textContent = p.type === "h" ? "@" + p.id + " · Channel" : "Channel · " + p.id;
    }

    function addPreviewAvatar(url, token) {
      if (!url) return;
      var img = new Image();
      img.alt = "";
      img.onload = function () {
        if (token !== metaToken) return;
        pvThumb.appendChild(img);
        pvThumb.classList.add("has-img");
      };
      img.src = url;
    }

    function loadPreviewAvatar(p, token) {
      var hit = cachedAvatar(p);
      if (hit) {
        applyChannelTitle(p, hit.title, token);
        addPreviewAvatar(hit.url, token);
        return;
      }
      // Let typing settle before spending a lookup on a partial handle.
      setTimeout(function () {
        if (token !== metaToken) return;
        fetchChannel(p, function (m) {
          if (token !== metaToken || !m) return;
          applyChannelTitle(p, m.title, token);
          addPreviewAvatar(m.url, token);
        });
      }, 700);
    }

    function renderPreview(p) {
      var token = ++metaToken;
      pvThumb.classList.remove("has-img", "is-avatar");
      var old = pvThumb.querySelector("img"); if (old) old.remove();
      pvTitle.textContent = ""; pvSub.textContent = "";

      if (p.type === "v" || p.type === "s") {
        pvTitle.textContent = "Loading preview…"; pvTitle.classList.add("skeleton");
        pvSub.textContent = TYPE_LABEL[p.type] + " · " + p.id;
        var img = new Image(); img.alt = "";
        img.onload = function () { if (token !== metaToken) return; pvThumb.appendChild(img); pvThumb.classList.add("has-img"); };
        img.src = thumbUrl(p);
        fetchMeta(p, function (m) {
          if (token !== metaToken) return;
          pvTitle.classList.remove("skeleton");
          if (m && m.title) { pvTitle.textContent = m.title; pvSub.textContent = (m.author ? m.author + " · " : "") + TYPE_LABEL[p.type] + (p.t ? " · starts at " + fmtTime(p.t) : ""); }
          else { pvTitle.textContent = TYPE_LABEL[p.type] + " ready"; pvSub.textContent = p.id + (p.t ? " · starts at " + fmtTime(p.t) : ""); }
        });
      } else if (p.type === "h" || p.type === "i") {
        pvThumb.classList.add("is-avatar");
        pvTitle.classList.remove("skeleton");
        pvTitle.textContent = p.type === "h" ? "@" + p.id : "Channel";
        pvSub.textContent = p.type === "h" ? "Channel" : p.id;
        loadPreviewAvatar(p, token);
      } else if (p.type === "p") {
        pvTitle.textContent = "Loading preview…"; pvTitle.classList.add("skeleton");
        pvSub.textContent = TYPE_LABEL[p.type] + " · " + p.id;
        fetchMeta(p, function (m) {
          if (token !== metaToken) return;
          pvTitle.classList.remove("skeleton");
          if (m && m.title) {
            pvTitle.textContent = m.title;
            pvSub.textContent = (m.author ? m.author + " · " : "") + TYPE_LABEL[p.type];
          } else {
            pvTitle.textContent = TYPE_LABEL[p.type] + " ready";
            pvSub.textContent = p.id;
          }
          if (m && m.thumb) {
            var img = new Image();
            img.alt = "";
            img.onload = function () {
              if (token !== metaToken) return;
              pvThumb.appendChild(img);
              pvThumb.classList.add("has-img");
            };
            img.src = m.thumb;
          }
        });
      } else {
        pvTitle.classList.remove("skeleton");
        pvTitle.textContent = TYPE_LABEL[p.type];
        pvSub.textContent = p.id;
      }
    }

    // source: "url" → (re)sync the Start-at box from the URL; "start" → use the box as typed
    function update(source, force) {
      var raw = input.value.trim();
      if (!raw) { setError(""); resetResult(); return; }

      var p = parseYouTubeInput(raw);
      if (!p || p.error) {
        resetResult();
        if (force || raw.length > 8) setError(p && p.error === "legacy" ? LEGACY_MSG : DEFAULT_MSG);
        return;
      }
      setError("");

      if (p.type === "v") {
        opts.hidden = false;
        if (source === "url") startInput.value = p.t ? fmtTime(p.t) : "";
        var t = parseTime(startInput.value);
        if (isNaN(t)) { startHint.textContent = "Use 1:30, 90 or 1m30s"; t = 0; } else { startHint.textContent = t ? "= " + t + "s" : ""; }
        p.t = t;
      } else {
        opts.hidden = true;
      }

      var link = siteBase() + hunterPath(p);
      var sameTarget = current && currentLink === link;
      current = p; currentLink = link;

      detect.hidden = false;
      detect.textContent = "✓ " + TYPE_LABEL[p.type] + " detected";
      detect.className = "chip ok";

      resultInput.value = link;
      testLink.href = link;
      resultView.hidden = false;
      if (!sameTarget) { renderPreview(p); if (!qrPanel.hidden) renderQR(); }
    }

    function scheduleUpdate(source) {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () { update(source, false); }, 220);
    }

    input.addEventListener("input", function () { scheduleUpdate("url"); });
    startInput.addEventListener("input", function () { scheduleUpdate("start"); });
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); onGenerate(); } });
    generateBtn.addEventListener("click", onGenerate);

    function onGenerate() {
      clearTimeout(debounceTimer);
      update("url", true);
      if (current) { commit(); resultView.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" }); }
      else input.focus();
    }

    // examples
    document.querySelectorAll("[data-ex]").forEach(function (b) {
      b.addEventListener("click", function () {
        input.value = b.dataset.ex; update("url", true);
        document.getElementById("tool").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      });
    });

    // rotating placeholder while idle — generic URL language, no platform-specific examples
    var holders = ["Paste a URL…", "Paste a link…", "Paste a full or share link…", "Paste any supported URL…"], hi = 0;
    setInterval(function () {
      if (document.activeElement === input || input.value || document.hidden) return;
      hi = (hi + 1) % holders.length; input.placeholder = holders[hi];
    }, 2600);

    // paste
    if (navigator.clipboard && navigator.clipboard.readText) {
      pasteBtn.hidden = false;
      pasteBtn.addEventListener("click", function () {
        navigator.clipboard.readText().then(function (txt) {
          if (!txt) return toast("Clipboard is empty");
          input.value = txt.trim(); update("url", true);
        }).catch(function () { input.focus(); toast("Paste blocked — press Ctrl/⌘ + V instead"); });
      });
    }

    // copy / share / test
    copyBtn.addEventListener("click", function () {
      if (!currentLink) return;
      copyText(currentLink).then(function () {
        copyBtn.textContent = "Copied!"; copyBtn.classList.add("copied");
        setTimeout(function () { copyBtn.textContent = "Copy"; copyBtn.classList.remove("copied"); }, 1600);
        commit();
      }).catch(function () { resultInput.focus(); resultInput.select(); toast("Press Ctrl/⌘ + C to copy"); });
    });
    shareBtn.addEventListener("click", function () {
      if (!currentLink) return;
      commit();
      if (navigator.share) {
        navigator.share({ title: pvTitle.textContent || "Hunter Link", url: currentLink }).catch(function () {});
      } else {
        copyText(currentLink).then(function () { toast("Link copied"); }).catch(function () { toast("Couldn't copy"); });
      }
    });
    testLink.addEventListener("click", function () { commit(); });

    // QR
    function renderQR() {
      if (!currentLink || typeof qrcode !== "function") { qrImg.textContent = ""; return; }
      try {
        var qr = qrcode(0, "M"); qr.addData(currentLink); qr.make();
        var n = qr.getModuleCount(), d = "";
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) d += "M" + c + " " + r + "h1v1h-1z";
        qrImg.innerHTML = '<svg viewBox="0 0 ' + n + " " + n + '" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><path d="' + d + '" fill="#0a0a0a"/></svg>';
      } catch (e) { qrImg.textContent = "QR unavailable"; }
    }
    qrBtn.addEventListener("click", function () {
      var open = qrPanel.hidden;
      qrPanel.hidden = !open; qrBtn.setAttribute("aria-expanded", String(open));
      if (open) renderQR();
    });

    // ---- history ----
    function commit() {
      if (!current || !currentLink) return;
      var label = pvTitle.classList.contains("skeleton") || /^(Loading|.* ready$)/.test(pvTitle.textContent)
        ? TYPE_LABEL[current.type] + " · " + current.id : pvTitle.textContent;
      var items = lsGet().filter(function (x) { return x.link !== currentLink; });
      items.unshift({ link: currentLink, src: webUrlFor(current), label: label, ts: Date.now() });
      lsSet(items.slice(0, 6)); renderHistory();
    }
    function renderHistory() {
      var items = lsGet();
      historyEl.hidden = !items.length;
      historyList.textContent = "";
      items.forEach(function (it, idx) {
        var li = document.createElement("li");
        var main = document.createElement("button"); main.type = "button"; main.className = "h-main"; main.title = "Load this link";
        var l1 = document.createElement("span"); l1.className = "h-label"; l1.textContent = it.label;
        var l2 = document.createElement("span"); l2.className = "h-link"; l2.textContent = it.link.replace(/^https?:\/\//, "");
        main.appendChild(l1); main.appendChild(l2);
        main.addEventListener("click", function () { input.value = it.src; update("url", true); input.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" }); });
        var cp = document.createElement("button"); cp.type = "button"; cp.className = "icon-btn"; cp.setAttribute("aria-label", "Copy link");
        cp.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
        cp.addEventListener("click", function () { copyText(it.link).then(function () { toast("Link copied"); }).catch(function () { toast("Couldn't copy"); }); });
        var rm = document.createElement("button"); rm.type = "button"; rm.className = "icon-btn"; rm.setAttribute("aria-label", "Remove from history");
        rm.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
        rm.addEventListener("click", function () { var a = lsGet(); a.splice(idx, 1); lsSet(a); renderHistory(); });
        li.appendChild(main); li.appendChild(cp); li.appendChild(rm); historyList.appendChild(li);
      });
    }
    $("clearHistory").addEventListener("click", function () { lsSet([]); renderHistory(); });
    renderHistory();

    // Smooth-focus the input when jumping to the tool from nav / CTA
    ["navCta", "ctaBtn"].forEach(function (id) {
      $(id).addEventListener("click", function () { setTimeout(function () { input.focus({ preventScroll: true }); }, 450); });
    });
  }
})();
