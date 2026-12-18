# Open-source license and IP checklist

Collected on 2026-12-17 from the installed `node_modules` and the hackathon
rules page. This is not legal advice. Tick the boxes yourself.

## What the rules require (cloud9.devpost.com/rules, read 2026-12-17)

- The repository must be **public** and **open source**, with a license file
  that GitHub detects and shows in the repo's **About** section.
- The submission must be your original work and must not infringe others' IP.
  Open-source use is allowed if you comply with its licenses.
- The **video** must not include third-party trademarks, copyrighted music or
  other material unless you have permission.
- If a game draws on Riot titles, it must use original names, art and
  presentation. Echo Lane does not use any Riot content.

## Project license

- [x] `LICENSE` file is MIT. GitHub detects MIT from the standard text.
- [ ] **Decide the copyright holder line.** It currently reads
      "Echo Lane contributors". Replace it with your name if you prefer.
- [x] After pushing, GitHub detects the license as MIT (checked with the GitHub API on 2026-12-17). Glance at the About sidebar yourself too.
- [x] `package.json` `"license": "MIT"` matches.

## What ships in the build (`dist/`)

- [x] Only this project's own code. Vite also inlines its small module-preload
      helper (Vite is MIT). No runtime npm dependencies.
- [x] No external URLs, fonts, CDNs or analytics. Checked with a grep of
      `dist/` for `http(s)://`: only the SVG namespace (w3.org) appears.

## Dev-only dependencies (not shipped)

| Package | Version | License |
|---|---|---|
| vite | 8.4.4 | MIT |
| vitest | 5.1.2 | MIT |
| typescript | 7.1.2 | Apache-2.0 |
| @types/node | 24.19.5 | MIT |

Transitive dev dependencies, by license field: mostly MIT, plus Apache-2.0,
ISC, BSD-2/3-Clause and BlueOak-1.0.0. Two packages are **MPL-2.0**:
`lightningcss` and its Windows binary, which Vite uses at build time. MPL-2.0
is file-level copyleft. You are not modifying or redistributing those files,
so no action is expected. Re-check if that changes.

- [ ] Re-check before submitting, after any dependency change. For example,
      run `npx license-checker --summary`; note that this downloads a
      third-party tool. The table above came from reading each
      `node_modules/*/package.json` `license` field.

## Assets

- [x] Dots, ring, lanes and HUD are drawn in code (Canvas 2D). Original.
- [x] `public/favicon.svg` was hand-written for this project. Original.
- [x] Sounds are generated at runtime (Web Audio oscillators). No audio files.
- [x] Fonts are system UI fonts (`system-ui`, Segoe UI, Roboto). None are bundled.
- [x] No Cloud9, JetBrains or Riot logos, names or art appear in the game UI.

## Video and README

- [ ] No Cloud9, JetBrains or Riot logos in the video unless permitted. Showing
      the WebStorm UI while you work is a judgment call; the rules forbid
      third-party trademarks without permission. When in doubt, ask in the
      hackathon Discussions or email support@devpost.com.
- [ ] Music: use none, the game's own generated tones, or music you hold rights to.
- [ ] Naming the hackathon and tools in text ("built with WebStorm for the
      Cloud9 x JetBrains hackathon") is descriptive. Do not use their logos as branding.
