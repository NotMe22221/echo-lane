# Deployment and booth setup

> **Status:** the public repo exists (https://github.com/NotMe22221/echo-lane)
> and the demo is live on GitHub Pages (https://notme22221.github.io/echo-lane/).
> The offline booth setup (section A) has only been checked with `vite preview`
> on one machine, not on real booth hardware.

## A. Offline booth laptop (the main target)

1. Run `npm install`, then `npm run build`. This needs internet once, for the install.
2. Serve the build: `npm run preview -- --host 127.0.0.1`. It serves on `http://127.0.0.1:4173/`.
   Any static file server pointed at `dist/` also works.
3. **Monitor 1 (player):** open `http://127.0.0.1:4173/` and press `F11` for full screen.
4. **Monitor 2 (leaderboard):** open `http://127.0.0.1:4173/board.html` in another
   window of the **same browser profile**. Drag it to the second monitor and press `F11`.
5. Unplug the network and play a round. The board should update within a moment.

Rules that matter:
- The game and board must share an **origin**: same scheme, host and port.
  `localhost` and `127.0.0.1` count as different origins, so pick one and use it for both.
- Do not open `index.html` straight from disk (`file://`). The module scripts
  and the shared storage need an HTTP origin.
- Scores live in that browser profile's `localStorage`. Private/incognito
  windows do not share storage with normal windows and lose it when closed.
- Do not close the preview server's terminal while the booth is running.
- Optional kiosk mode for Chrome/Edge:
  `msedge --kiosk http://127.0.0.1:4173/ --edge-kiosk-type=fullscreen`.
  Not tested here; check your browser's docs.

## B. Public demo for judges

The rules ask for a working demo link for a website, a public open-source
repository (GitHub, GitLab or Bitbucket), and a public YouTube video. Any
static host works, because `vite.config.ts` uses `base: './'` and every asset path is relative.

### GitHub Pages (set up)

Live demo: **https://notme22221.github.io/echo-lane/**. The leaderboard is at
`.../board.html`.

- `.github/workflows/pages.yml` runs on every push to `main`. It runs
  `npm ci`, `npm test` and `npm run build`, then deploys `dist/`. If a test
  fails, nothing deploys.
- Pages is set to **Source: GitHub Actions** in the repo settings.
- The first deploy succeeded on 2026-12-17. Action versions are checkout v7,
  setup-node v7, configure-pages v6, upload-pages-artifact v5 and deploy-pages v5.
- To redeploy, push to `main`, or use **Actions → Deploy demo to GitHub Pages → Run workflow**.
- Scores on the hosted demo live in each visitor's own browser. Nothing is
  shared between visitors, and every new visitor starts with an empty board.

### Other static hosts (pick one)

- **Netlify / Cloudflare Pages / Vercel:** build command `npm run build`,
  output directory `dist`. Vercel detects Vite automatically.
- **itch.io (HTML5):** zip the *contents* of `dist/` so that `index.html` is at
  the zip root. Upload it as an HTML game and set the viewport to 1280×720 or larger.

### After deploying, check by hand

- [ ] Game loads on the public URL and a full session plays with mouse
- [ ] Touch works on a phone or tablet, preferably in landscape
- [ ] `board.html` on the same site updates live when a session ends in another tab
- [ ] Reload the board: scores persist
- [ ] DevTools → Network → Offline, reload both tabs: still works only if the
      host or browser cached them. Offline reliability is a booth (section A)
      feature, not a hosted-demo promise.
