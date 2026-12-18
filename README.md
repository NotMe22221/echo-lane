# Echo Lane

**Play the demo:** https://notme22221.github.io/echo-lane/ · **Leaderboard (open in a second tab):** https://notme22221.github.io/echo-lane/board.html

A 30-second booth game about one skill: **keep your eyes on one target.**

![A correct pick in Echo Lane: the original dot gets a green check and a burst, a STREAK x2 bonus label, and an orange line replaying its real path](docs/media/echo-lane-replay.jpg)

**Who it's for:** esports event booths that need a game a stranger understands in
five seconds, finishes in 30, and that resets itself for the next person, offline.
The skill it trains is tracking one target through identical decoys, the same
attention a player uses to follow one opponent through a team fight.

A ring marks the original dot. The ring vanishes, identical dots stream along
lanes and cross paths, then everything freezes. Click or tap the original. A
half-second replay shows where it really went. Every correct pick makes the
next round faster.

Built for the Cloud9 x JetBrains "Sky's The Limit" hackathon, **Category 3:
Event Mini Game**. Vite + TypeScript + Canvas 2D. There are no runtime
dependencies, no network calls and no asset files.

## Quick start

Requires Node.js 22.12+ (Vitest 5 needs it; developed on Node 24.18).

```powershell
npm install
npm run dev        # http://localhost:5173/  (game)  and /board.html (leaderboard)
npm test           # 54 Vitest tests
npm run build      # type-check, then build into dist/
npm run preview    # serve dist/ on http://localhost:4173/
```

For WebStorm, open the folder and use the shared run configurations in
`.run/`. Then follow the debugging exercise in
[docs/WEBSTORM_EXERCISE.md](docs/WEBSTORM_EXERCISE.md) and log what you
actually did in [WEBSTORM_LOG.md](WEBSTORM_LOG.md).

## How to play

| | |
|---|---|
| **Play** | Button, `Space` or `Enter`. 30-second scored session. |
| **Practice** | Button or `P`. One slow, unscored 3-dot round. |
| **Pick** | Click or tap a dot after the freeze. Only the first pick counts. Taps on empty space are ignored. |
| **Sound** | Corner button or `M`. Generated tones, remembered per browser. |
| **Staff reset** | `Esc` at any time. Unfinished sessions are discarded. |

Scoring is accuracy first, speed second. A correct pick earns 100 points plus
up to 10 for speed. A wrong pick or a 5-second timeout costs 60. Over a full
session the speed bonus can never add up to one extra correct pick. The
results screen shows score, accuracy, average pick time and today's rank,
then resets itself after 15 s.

## Booth setup (two monitors, offline)

1. Run `npm run build`, then `npm run preview -- --host 127.0.0.1`.
2. Monitor 1: open `http://127.0.0.1:4173/` in full screen.
3. Monitor 2: open `http://127.0.0.1:4173/board.html` in the same browser
   profile. It shows a live "now at the booth" panel, the daily high score and the top 10.

Scores are stored in `localStorage`, per day. Players are anonymous
(`P-001`, `P-002`, …) and numbering restarts daily. The board updates through
`BroadcastChannel` and the `storage` event, so it needs no Wi-Fi. See
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for details and public demo hosting.

## Project layout

```
src/core/       pure game logic, no DOM: rng, paths (generator + fairness rules), scoring, engine (state machine)
src/platform/   frame loop (the only timer), score store, tab-to-tab channel, Web Audio tones
src/render/     Canvas 2D drawing (all art is vector paths)
src/app.ts      booth controller: attract -> playing -> results -> reset
src/main.ts     game page wiring;  src/board.ts  leaderboard page
tests/          Vitest suites
docs/           methodology, deployment, license checklist, demo outline, WebStorm exercise
.run/           shared WebStorm run configurations
```

## Docs

- [Submission checklist](docs/SUBMISSION_CHECKLIST.md): every rule and brief requirement, with its evidence
- [Methodology](docs/METHODOLOGY.md): approach, fairness rules and scoring maths
- [Key functions explained, with a quiz](docs/KEY_FUNCTIONS.md)
- [WebStorm debugging exercise](docs/WEBSTORM_EXERCISE.md) and [your log](WEBSTORM_LOG.md)
- [Deployment and booth setup](docs/DEPLOYMENT.md)
- [Open-source license checklist](docs/LICENSE_CHECKLIST.md)
- [90-second demo video outline](docs/DEMO_VIDEO_OUTLINE.md)
- [Judging review: honest self-scoring against the criteria](docs/JUDGING_REVIEW.md)
- [AI use log](AI_USE_LOG.md)

## Status: verified vs. not verified

| Item | Status |
|---|---|
| `npm test`: 54 tests (deterministic paths, fairness over many seeds, scoring, repeated clicks, timeouts, 20 resets without duplicate timers, storage, tab messaging, the silent attract demo) | ✅ Passing (run by Claude, 2026-12-17) |
| Ships with no demo data: a fresh browser shows an empty board and no daily best | ✅ Checked by Claude in a never-visited origin, 2026-12-17 |
| `npm run build` | ✅ Succeeds. Output uses relative paths and contains no external URLs. |
| Built game in a Chromium-based browser via `vite preview` | ✅ Smoke-tested by Claude: full session, results, live board in a second tab, phone-size practice, no console errors. Picks were scripted, not human. |
| Human play test, fun and difficulty tuning | ⚠️ **Not done** |
| WebStorm: run configs, debugging exercise | ⚠️ **Not verified.** WebStorm 2026.3.2 is installed (2026-12-17) and was opened on this folder, stopping at the User Agreement. Nothing past that has been checked, and WebStorm has not been used for development yet. |
| Firefox / Safari, real touch device, real second monitor, network unplugged | ⚠️ **Not tested** |
| Long soak run (hours) on booth hardware | ⚠️ **Not tested** (the 20-reset test is the only stress check) |
| Generated tones (audible) | ⚠️ **Not listened to** |
| Public repo with MIT license detected | ✅ https://github.com/NotMe22221/echo-lane (pushed at your request on 2026-12-17; later local commits may not be pushed yet) |
| Public demo on GitHub Pages | ✅ https://notme22221.github.io/echo-lane/ deployed by the `pages.yml` workflow (tests + build + deploy) on 2026-12-17. Claude played a full session there; the board tab updated live and there were no console errors. |
| YouTube video, Devpost submission | ⚠️ **Not done.** Instructions only. |

## Game feel and accessibility

- **Attract demo:** while nobody is playing, a small demo inside the start panel
  plays a slow round by itself: ring, crossing, freeze, pick, replay. The
  three instruction lines light up in step. It never saves, scores, plays sound
  or posts to the leaderboard (tested).
- **Feedback:** a correct pick gets a green check badge, a shockwave and sparks,
  plus a streak label from two in a row. A miss flashes the arena edge red with
  a short shake. The original dot is marked by a green ring and your pick by a
  red X, so results never rely on colour alone.
- **Reduced motion:** with the OS "reduce motion" setting on, the lanes stop
  scrolling and there is no shake or particle burst.
- Mouse, touch and keyboard (`Space`, `P`, `M`, `Esc`) for everything except
  the pick itself, which is a point-and-tap by design.

## Known limitations

- On portrait phones the 16:9 arena gets small. A landscape tablet or monitor is the intended booth device.
- Scores live in one browser profile. Clearing site data clears the board.
  A private window has its own separate storage.

## JetBrains tooling

_To be written from [WEBSTORM_LOG.md](WEBSTORM_LOG.md) after you have used WebStorm. Do not fill this in ahead of time._

## License

MIT. See [LICENSE](LICENSE).
