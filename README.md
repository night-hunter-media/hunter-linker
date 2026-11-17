<div align="center">

<img src="assets/hunter-linker-icon.svg" alt="Hunter Linker logo" width="96" height="96">

# Hunter Linker

**Links that open in the YouTube app — not a browser.**

Paste any YouTube video, Short, channel or playlist link and get a short link that jumps straight into the app, even from Instagram, TikTok and Facebook in-app browsers. If the app isn't installed, it falls back to the web.

<br>

![Static site](https://img.shields.io/badge/static-site-ff2e2e?style=for-the-badge)
![Zero dependencies](https://img.shields.io/badge/dependencies-zero-0a0a0a?style=for-the-badge)
![Vercel](https://img.shields.io/badge/deploy-vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

</div>

---

## Why

Tap a normal YouTube link inside Instagram, TikTok or Facebook and you land in a stripped-down in-app browser: signed out, no subscriptions, no history. Phones only allow a jump into another app after a **real tap**, so those browsers block the usual redirect.

Hunter Linker detects where it's running and picks the right strategy:

| Where the link is opened | What happens |
| --- | --- |
| Regular mobile browser | Tries the YouTube app automatically, falls back to the web after about 2 seconds |
| In-app browser (Instagram, TikTok, Facebook, Snapchat, LinkedIn, …) | Shows a one-tap **Open in YouTube** button, because the OS requires a user gesture |
| Desktop | Continues to youtube.com |
| App not installed | Falls back to the web version |

## Features

- **Live generator.** Paste a link and the Hunter Link appears as you type, with a thumbnail and title preview.
- **Timestamps.** Keeps `?t=` from the original URL, and you can edit the start time.
- **Share and QR.** Copy, share, test, or scan a QR code to try it on your phone.
- **Recent links.** The last 6 links are kept in your browser only.
- **Smart redirect page.** Platform-aware (Android intents, iOS URL scheme), with no Back-button loops and an "Open again" state when you return from the app.
- **Private by design.** No backend, no accounts, no analytics. Links are generated in your browser.
- **Zero dependencies.** Plain HTML, CSS and JS (the QR encoder is bundled locally) plus `vercel.json`.

## Link formats

| Type | Hunter Link | Opens |
| --- | --- | --- |
| Video | `/yt/<videoId>` | `youtube.com/watch?v=…` |
| Video with timestamp | `/yt/<videoId>?t=90` | starts at 1:30 |
| Shorts | `/yts/<shortId>` | `youtube.com/shorts/…` |
| Channel handle | `/yt/@handle` | `youtube.com/@handle` |
| Channel ID | `/ytc/<UC…>` | `youtube.com/channel/UC…` |
| Playlist | `/ytp/<playlistId>` | `youtube.com/playlist?list=…` |

The generator accepts full URLs, `youtu.be` links, `/live/`, `/embed/`, `m.` and `music.` links, bare video IDs and `@handles`. Legacy `/c/name` and `/user/name` URLs can't be converted reliably, so use the channel's `@handle` or `/channel/UC…` link instead.

## Getting started

### Deploy

The project is a static site, so it deploys anywhere. On [Vercel](https://vercel.com) it works out of the box:

```bash
npm i -g vercel
vercel --prod
```

`vercel.json` rewrites every path to `index.html`, so `/yt/…` links resolve to the redirect page. It also adds basic security headers and marks redirect paths `noindex`.

> Hosting somewhere else? Make sure unknown paths are rewritten to `index.html` (a "single-page app" fallback), or the `/yt/…` routes will 404.

### Run locally

```bash
npx vercel dev      # keeps the rewrites, so /yt/<id> works
# or
npx serve .         # static preview of the landing page
```

## Project structure

```
.
├── index.html      # markup for the landing page and the redirect view
├── css/
│   └── styles.css  # all styles
├── js/
│   ├── theme.js    # early route/theme flag, runs before first paint
│   ├── qrcode.js   # bundled QR encoder
│   └── main.js     # link parsing, generator, redirect logic
├── vercel.json     # rewrites and headers
└── assets/
    ├── hunter-linker-mark.svg   # logo mark
    ├── hunter-linker-icon.svg   # favicon / app icon
    └── hunter-linker-logo.svg   # mark + wordmark
```

## How it works

1. `vercel.json` sends every request to `index.html`.
2. A tiny script (`js/theme.js`) runs before first paint and checks the path. `/yt/…`, `/yts/…`, `/ytp/…` and `/ytc/…` show the **redirect view**. Everything else shows the **landing page**.
3. The redirect view detects the platform from the user agent, then builds:
   - **iOS:** `youtube://www.youtube.com/<path>`
   - **Android:** an `intent://` URL with a `browser_fallback_url`
   - **Anything else:** the plain `https://www.youtube.com/<path>`
4. If the page is still visible after the timeout, the app didn't open, so it falls back to the web with `location.replace`.

## Notes

- Thumbnails and titles load directly from YouTube (`i.ytimg.com` and the oEmbed endpoint). If they're blocked, the preview simply doesn't show.
- App hand-off behaves a little differently between OS versions and in-app browsers. Test on a real device before sharing links widely.
- Hunter Linker is not affiliated with YouTube or Google.

---

<div align="center">

Made for people who are tired of "Open in browser".

</div>
