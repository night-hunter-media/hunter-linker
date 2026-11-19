"use strict";

// Resolves a public YouTube channel's logo and title from the channel page's
// OpenGraph metadata. This runs on the server (Vercel Function) so the browser
// never needs a CORS-friendly endpoint, an API key, or a third-party lookup.

var USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

var HANDLE_RE = /^[A-Za-z0-9._-]{1,120}$/;
var CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;
var AVATAR_RE = /^https:\/\/yt3\.(?:googleusercontent\.com|ggpht\.com)\/[^\s"'<>]+$/;
var FETCH_TIMEOUT_MS = 8000;

function getParam(req, name) {
  if (req.query && req.query[name] != null) return String(req.query[name]);
  try {
    return new URL(req.url || "/", "http://localhost").searchParams.get(name) || "";
  } catch (e) {
    return "";
  }
}

function decodeEntities(value) {
  return String(value)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function metaContent(html, property) {
  var tags = html.match(/<meta\b[^>]*>/gi) || [];
  var propRe = new RegExp('(?:property|name)=["\']' + property + '["\']', "i");
  for (var i = 0; i < tags.length; i++) {
    var tag = tags[i];
    if (!propRe.test(tag)) continue;
    var content = /content=["']([^"']*)["']/i.exec(tag);
    if (content) return decodeEntities(content[1]);
  }
  return "";
}

function isAvatar(url) {
  return AVATAR_RE.test(url);
}

function avatarFrom(html) {
  var ogImage = metaContent(html, "og:image");
  if (isAvatar(ogImage)) return ogImage;

  var match = /"avatar":\{"thumbnails":\[\{"url":"([^"]+)"/.exec(html);
  if (match && isAvatar(match[1])) return match[1];

  return "";
}

function titleFrom(html) {
  var title = metaContent(html, "og:title").trim();
  if (title) return title;

  var match = /"channelMetadataRenderer":\{"title":"((?:[^"\\]|\\.)+)"/.exec(html);
  if (match) {
    try {
      return String(JSON.parse('"' + match[1] + '"')).trim();
    } catch (e) {}
  }

  match = /<title>([^<]*)<\/title>/i.exec(html);
  if (match) return decodeEntities(match[1]).replace(/\s*-\s*YouTube\s*$/i, "").trim();

  return "";
}

// Ask the CDN for a crisp logo without pulling down the 900px original.
function sizedAvatar(url) {
  return url.replace(/=s\d*[^/]*$/, "=s240-c-k-c0x00ffffff-no-rj");
}

function send(res, status, body, cacheControl) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cacheControl);
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, { error: "method not allowed" }, "no-store");
  }

  var handle = getParam(req, "handle").trim().replace(/^@/, "");
  var channelId = getParam(req, "id").trim();

  if (channelId ? !CHANNEL_ID_RE.test(channelId) : !HANDLE_RE.test(handle)) {
    return send(res, 400, { error: "provide a valid handle or channel id" }, "no-store");
  }

  var target = channelId
    ? "https://www.youtube.com/channel/" + channelId
    : "https://www.youtube.com/@" + handle;

  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, FETCH_TIMEOUT_MS);

  try {
    var upstream = await fetch(target, {
      headers: {
        "user-agent": USER_AGENT,
        "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        // Skip the consent interstitial that some regions receive.
        "cookie": "SOCS=CAI; CONSENT=YES+cb"
      },
      redirect: "follow",
      signal: controller.signal
    });

    if (!upstream.ok) {
      clearTimeout(timer);
      var status = upstream.status === 404 ? 404 : 502;
      return send(res, status, { error: "channel lookup failed" }, "public, s-maxage=300");
    }

    var html = await upstream.text();
    clearTimeout(timer);

    var url = avatarFrom(html);
    if (!url) {
      return send(res, 502, { error: "no channel logo found" }, "public, s-maxage=300");
    }

    send(
      res,
      200,
      { url: sizedAvatar(url), title: titleFrom(html), provider: "direct" },
      "public, s-maxage=86400, stale-while-revalidate=604800"
    );
  } catch (e) {
    clearTimeout(timer);
    send(res, 504, { error: "channel lookup timed out" }, "public, s-maxage=300");
  }
};
