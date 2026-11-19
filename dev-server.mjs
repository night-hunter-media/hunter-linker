// Zero-dependency local preview.
//
// Serves the static site, mounts the real api/channel.js function, and applies
// the same single-page fallback as vercel.json. Useful when `vercel dev` is not
// available (for example, Windows without Developer Mode / symlink support).
//
//   node dev-server.mjs
//   PORT=8080 node dev-server.mjs
//
// This is a development helper only; production deploys to Vercel.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const channelHandler = require("./api/channel.js");

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2"
};

const ROUTE_PREFIX = /^\/(yt|yts|ytp|ytc)(\/|$)/;

function securityHeaders(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (ROUTE_PREFIX.test(new URL(req.url, "http://localhost").pathname)) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  }
}

function sendFile(req, res, file, cacheControl) {
  const ext = path.extname(file).toLowerCase();
  res.statusCode = 200;
  res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
  res.setHeader("Cache-Control", cacheControl || "no-cache");
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

function isFile(file) {
  try {
    return fs.statSync(file).isFile();
  } catch (e) {
    return false;
  }
}

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, "http://localhost");
  } catch (e) {
    res.statusCode = 400;
    return res.end("bad request");
  }

  securityHeaders(req, res);

  if (url.pathname === "/api/channel") {
    req.query = Object.fromEntries(url.searchParams);
    return channelHandler(req, res);
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (e) {
    res.statusCode = 400;
    return res.end("bad path");
  }

  const file = path.normalize(path.join(ROOT, pathname));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) {
    res.statusCode = 403;
    return res.end("forbidden");
  }

  if (isFile(file)) {
    return sendFile(req, res, file);
  }

  // Unknown paths fall back to the app shell, like vercel.json.
  return sendFile(req, res, path.join(ROOT, "index.html"), "no-store");
});

server.listen(PORT, () => {
  console.log("Hunter Linker dev server: http://localhost:" + PORT);
  console.log("Serving static files, /api/channel, and SPA routes. Ctrl+C to stop.");
});
