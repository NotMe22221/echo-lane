# Deployment and booth setup

> **Status:** the public repo exists (https://github.com/NotMe22221/echo-lane).
> **No site has been deployed.** The steps below are instructions for you. The
> only things verified are `npm run build` and serving `dist/` locally with
> `vite preview`.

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

### GitHub Pages (via Actions)

1. Done: the public repository exists. Push any newer local commits first (`git push`).
2. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Add `.github/workflows/pages.yml` with the content below, then commit and push.
   This file is not created in the repo for you, so that nothing deploys by accident.

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

The action versions above are what was current when this was written. Check
for newer major versions before you use it.

4. The demo will be at `https://<user>.github.io/<repo>/`. The leaderboard will
   be at `.../board.html`.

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
