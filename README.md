<div align="center">

<img src="assets/hunter-linker-mark.png" alt="Hunter Linker" width="160">

# Hunter Linker

**Links should open where they belong.**

Turn ordinary URLs into smart links that open directly in their intended applications, with browser fallback when necessary.

<br>

![Static site](https://img.shields.io/badge/static-site-0a0a0a?style=for-the-badge)
![Zero dependencies](https://img.shields.io/badge/dependencies-zero-0a0a0a?style=for-the-badge)
![Vercel](https://img.shields.io/badge/deploy-vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

</div>

---

## Why

Most URLs are just addresses. They do not tell a phone whether a destination belongs in an app, a browser, or the embedded browser inside another app. Tap a normal YouTube link inside Instagram, TikTok or Facebook and you can land in a stripped-down web view: signed out, no subscriptions, no history.

Phones only allow a jump into another app after a **real tap**, so those browsers block the usual automatic redirect. Hunter Linker detects where it is running and picks the right strategy:

| Where the link is opened | What happens |
| --- | --- |
| Regular mobile browser | Tries the YouTube app automatically, falls back to the web after about 2 seconds |
| In-app browser (Instagram, TikTok, Facebook, Snapchat, LinkedIn, …) | Shows a one-tap **Open in YouTube** button, because the OS requires a user gesture |
| Desktop | Continues to youtube.com |
| App not installed | Falls back to the web version |

## Product scope

YouTube is the supported source integration today. It is a priority, but it does not define the brand. Instagram, TikTok, Facebook and other names describe **where a Hunter Link is opened**, not source platforms whose links can be converted.

The project is intentionally transparent about this boundary. We do not advertise unsupported integrations.

## Features

- **Live generator.** Paste a link and the Hunter Link appears as you type, with a thumbnail and title preview.
- **Timestamps.** Keeps `?t=` from the original URL, and you can edit the start time.
- **Share and QR.** Copy, share, test, or scan a QR code to try it on your phone.
- **Recent links.** The last 6 links are kept in your browser only.
- **Smart redirect page.** Platform-aware (Android intents, iOS URL scheme), with no Back-button loops and an "Open again" state when you return from the app.
- **Private by design.** No backend, no accounts, no analytics. Links are generated in your browser.
- **Light and dark themes.** Centralised design tokens, system-preference detection, and a persistent manual toggle.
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
├── index.html      # landing page and redirect/loading view
├── css/
│   └── styles.css  # design tokens, components and responsive layout
├── js/
│   ├── theme.js    # route flag + theme choice before first paint
│   ├── qrcode.js   # bundled QR encoder
│   └── main.js     # link parsing, generator, redirect logic, theme toggle
├── vercel.json     # rewrites and headers
└── assets/
    ├── hunter-linker-mark.png     # symbol (header, redirect view, favicon)
    └── hunter-linker-wordmark.png # full wordmark (footer only)
```

## Design system

The identity is monochrome, typographic and intentionally restrained.

| Token (light) | Value | Token (dark) | Value |
| --- | --- | --- | --- |
| Background | `#FFFFFF` | Background | `#080808` |
| Secondary surface | `#F5F5F5` | Secondary surface | `#141414` |
| Primary text | `#080808` | Primary text | `#FFFFFF` |
| Secondary text | `#666666` | Secondary text | `#A3A3A3` |
| Borders | `#E5E5E5` | Borders | `#303030` |
| Primary button | black / white | Primary button | white / black |

Platform icons render in the interface's current text colour, so the page stays monochrome throughout.

## How it works

1. `vercel.json` sends every request to `index.html`.
2. A tiny script (`js/theme.js`) runs before first paint, checks the path and sets the colour theme. `/yt/…`, `/yts/…`, `/ytp/…` and `/ytc/…` show the **redirect view**. Everything else shows the **landing page**.
3. The redirect view detects the platform from the user agent, then builds:
   - **iOS:** `youtube://www.youtube.com/<path>`
   - **Android:** an `intent://` URL with a `browser_fallback_url`
   - **Anything else:** the plain `https://www.youtube.com/<path>`
4. If the page is still visible after the timeout, the app didn't open, so it falls back to the web with `location.replace`.

## Notes

- Thumbnails and titles load directly from YouTube (`i.ytimg.com` and the oEmbed endpoint). If they're blocked, the preview simply doesn't show.
- App hand-off behaves a little differently between OS versions and in-app browsers. Test on a real device before sharing links widely.
- Hunter Linker is not affiliated with YouTube, Google, Instagram, TikTok, or Meta.

---

<div align="center">

Made for people who are tired of "Open in browser".

</div>
