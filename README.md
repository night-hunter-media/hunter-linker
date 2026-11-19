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

- **Live generator.** Paste a link and the Hunter Link appears as you type, with a thumbnail, channel logo and title preview.
- **Timestamps.** Keeps `?t=` from the original URL, and you can edit the start time.
- **Share and QR.** Copy, share, test, or scan a QR code to try it on your phone.
- **Recent links.** The last 6 links are kept in your browser only.
- **Smart redirect page.** Platform-aware (Android intents, iOS URL scheme), with no Back-button loops and an "Open again" state when you return from the app.
- **Private by design.** No accounts, no analytics and no link storage. Links are generated in your browser; the only server-side piece is an optional channel-logo resolver.
- **Light and dark themes.** Centralised design tokens, system-preference detection, and a persistent manual toggle.
- **Zero dependencies.** Plain HTML, CSS and JS (the QR encoder is bundled locally), plus `vercel.json` and one small serverless function for channel logos.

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

The front end is static, so it deploys anywhere. On [Vercel](https://vercel.com) it works out of the box, including the `api/channel.js` function that resolves channel logos without an API key:

```bash
npm i -g vercel
vercel --prod
```

`vercel.json` rewrites every non-API path to `index.html`, so `/yt/…` links resolve to the redirect page while `/api/…` continues to reach the function. It also adds basic security headers and marks redirect paths `noindex`.

> Hosting somewhere else? Make sure unknown paths are rewritten to `index.html` (a "single-page app" fallback), or the `/yt/…` routes will 404. Channel logos still work through the Unavatar fallback, but the keyless server-side resolver needs a Node host such as Vercel.

### Run locally

```bash
node dev-server.mjs  # zero-dependency: static files, /api/channel and /yt/… routes
# or
npx vercel dev       # full Vercel emulation (rewrites, headers, functions)
```

> On Windows, `vercel dev` can fail with `EPERM … symlink` while filling its builder cache, because directory symlinks require Windows Developer Mode (Settings → System → For developers) or an elevated terminal. `node dev-server.mjs` avoids the CLI and its cache entirely.

## Channel logos

YouTube's oEmbed endpoint does not support channel URLs, so Hunter Linker resolves channel avatars separately, in this order:

1. **Official YouTube Data API v3** when a key is configured. This uses the `channels.list` endpoint (`id` for `/channel/…` links, `forHandle` for `@handle` links).
2. **`/api/channel`** otherwise. This small serverless function fetches the public channel page and reads its `og:image` / `og:title` metadata, so no API key, quota or third-party lookup is involved. Vercel caches the response at the edge for a day.
3. **Unavatar** as the last resort, or when the function is unavailable (for example on a purely static host). The free tier allows 25 lookups per day per IP and requires visible attribution, which is included in the footer.

The logo itself is an image from `yt3.googleusercontent.com`, which browsers can load directly. Resolved avatars are cached in `localStorage` for seven days, so repeat previews do not repeat the lookup. If every source fails or is rate-limited, the preview keeps the generic YouTube icon. Attribution stays hidden unless Unavatar actually supplies the logo.

`api/channel.js` accepts `?handle=name` or `?id=UC…`, validates both strictly, and only runs a fixed `youtube.com` request, so it cannot be used as an open proxy. If YouTube serves a consent or bot-check page instead of the channel, the function reports a failure and the browser falls back to Unavatar.

To use the official API:

1. Enable **YouTube Data API v3** in a Google Cloud project and create an API key.
2. Restrict the key to HTTP referrers for your production domain.
3. Add the key to the `hunterlinker-youtube-api-key` meta tag in `index.html`:

```html
<meta name="hunterlinker-youtube-api-key" content="YOUR_KEY">
```

Alternatively, set `window.HUNTERLINKER_YT_API_KEY = "YOUR_KEY"` before `main.js` loads. When the official API or the built-in resolver supplies a logo, the Unavatar attribution line is hidden automatically; if Unavatar is used instead, the credit stays visible.

## Project structure

```
.
├── index.html      # landing page and redirect/loading view
├── css/
│   └── styles.css  # design tokens, components and responsive layout
├── api/
│   └── channel.js  # keyless channel-logo resolver (Vercel Function)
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

- Video and playlist thumbnails and titles load directly from YouTube (`i.ytimg.com` and the oEmbed endpoint, which also accepts playlist URLs). Channel logos are resolved by this site's own `/api/channel` function, through the YouTube Data API when configured, or via Unavatar as a fallback. If those requests are blocked or rate-limited, the preview falls back to the generic icon.
- App hand-off behaves a little differently between OS versions and in-app browsers. Test on a real device before sharing links widely.
- Hunter Linker is not affiliated with YouTube, Google, Instagram, TikTok, or Meta.

---

<div align="center">

Made for people who are tired of "Open in browser".

</div>
