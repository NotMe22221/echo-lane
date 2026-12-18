# AI use log

This is an honest record of what AI tools did on this project. It is kept
separate from the developer's own WebStorm log (`WEBSTORM_LOG.md`).

**Note for the Bonus Prize:** the rules make the "Best AI-Powered Workflow
Story" bonus about JetBrains IDEs, Junie or JetBrains Air. The work below was
done with Claude Code, which is not a JetBrains tool. Do not present it as Junie or Air work.

## 2026-12-17: Claude Code (Claude desktop app, model Claude Opus 5.5)

What it did:
- Read the Category 3 brief and the official rules in a browser. Confirmed
  that the submission period (Nov 17 2026 – Jan 12 2027) is open and that
  nothing forbids building now or using AI assistants. A JetBrains tool is
  required, which is why the WebStorm exercise exists.
- Scaffolded Vite 8.4.4 + TypeScript 7.1.2 + Vitest 5.1.2 by hand, with no template generator.
- Wrote all source in `src/`, all tests in `tests/`, `index.html`,
  `board.html`, `public/favicon.svg`, the `.run/` WebStorm configs and every doc in `docs/`.
- Found and fixed two of its own bugs through the tests. These are useful
  material for a methodology story:
  1. The first scoring rule (speed bonus up to 40 per pick) failed the
     "accuracy first" test: 3 fast correct picks outscored 4 slow ones. The
     bonus was lowered to 10, with a proof test that 8 rounds × 10 < 100.
  2. The first path generator rejected whole rounds and failed for about half
     of the seeds at top speed. It was rewritten to fit each decoy separately.
     The worst case is now 5 of 400 attempts.
- Checked that both planted bugs in the WebStorm exercise are caught by the
  tests (1 and 3 failures), then restored the code.

Verified by the agent (commands it ran itself):
- `npm test`: 49/49 passing, run several times. (Later 51/51, see the last entry.)
- `npm run build`: type-check plus Vite build succeed. `dist/` has relative
  paths only and no external URLs.
- A smoke test in Claude's built-in browser (Chromium-based) against
  `vite preview` on 127.0.0.1:4173:
  - The attract, cue and shuffle phases, guess timeout, results screen and phone-size practice screen rendered.
  - A full session was driven with real clicks plus scripted `pointerdown`
    events. Tool latency made 5 s picks impossible by hand, so this is not a
    human play test.
  - Three rapid taps counted once, and speed increased after correct picks.
  - The score was saved, and a double press of Play started only one session.
  - A second tab on `board.html` updated live with no reload.
  - No console errors.

Not done or not verified:
- **No human has played it yet.** Fun, difficulty and readability of the crossings are untested with people.
- **WebStorm was not used by the agent** and was not found installed on this
  machine. The `.run/*.run.xml` configs have not been opened in WebStorm.
- Not tested: Firefox or Safari, real touch hardware, a real second monitor, a
  booth with the network unplugged, or long soak runs (hours) on real hardware.
- Nothing was deployed, published or submitted, and no accounts were created. Later the same day, at the user's request, the repo was created public on GitHub (NotMe22221/echo-lane) and pushed.
- Generated tones were not listened to.

## 2026-12-17 (later): git and GitHub, at the user's request

- Ran `git init` and made the first commit. The author is the signed-in GitHub
  account's name and noreply email, set for this repo only.
- Created the public repo `NotMe22221/echo-lane` with `gh` and pushed `main`.
  GitHub detects the MIT license.

## 2026-12-17 (later): pre-submission review (Claude Code)

- **No demo data.** Confirmed that no shipped code seeds scores, leaderboard
  entries or player numbers; storage writes happen only when a real session
  starts or ends. A never-visited origin (`localhost:4174`) showed an empty
  board, no daily best and no storage keys.
- **Clean-storage play-through.** Using `vite preview` in Claude's built-in
  browser, ran practice, "Play for real", a full scored session with a
  deliberate miss, Next player, and `Esc` mid-session. The leaderboard tab
  updated live. Picks were scripted pointer events.
- **Timing caveat.** The browser pane was hidden during this run, so animation
  frames were throttled and the game clock ran slower than real time. By
  design the game pauses with frames, so the logic was checked, but no timing
  or feel was.
- **Fixes:**
  1. Aborting a session with `Esc` used up a player number, leaving gaps in
     the daily sequence. The number is now handed to the next player (2 new tests).
  2. The leaderboard could show a "now at the booth" status left over from a
     previous day. It now ignores stale-day status.
  3. The "dots stay on screen" test took 2–3 s and timed out once while the
     machine was busy. It now checks the same bounds in about 25 ms.
- Wrote `docs/SUBMISSION_CHECKLIST.md` and `docs/KEY_FUNCTIONS.md`.
- 51/51 tests pass and the build passes. Not pushed.

## 2026-12-17 (later): GitHub Pages demo, at the user's request

- Looked up the current major versions of the official Pages actions. Added
  `.github/workflows/pages.yml`, which runs tests, then the build, then the deploy.
- Enabled Pages for the repo through the GitHub API with source set to Actions.
- Pushed. The run succeeded (build job and deploy job). The game,
  `board.html` and `favicon.svg` all return HTTP 200.
- On https://notme22221.github.io/echo-lane/, in Claude's built-in browser:
  - The fresh visit showed no scores, and the page made no requests to other sites.
  - A scripted 7-round session reached the results screen.
  - The board tab updated live, with no console errors.
- That test score exists only in Claude's browser storage, not on the site.
- Not verified: human play on the hosted demo, other browsers, mobile devices.

## 2026-12-17 (later): WebStorm installed, at the user's request

- Looked up the latest release via JetBrains' release API: WebStorm 2026.3.2,
  build 263.9005.87.
- Downloaded `WebStorm-2026.3.2.exe` (978 MB) from download.jetbrains.com. The
  SHA-256 matches JetBrains' published `.sha256`, and the Authenticode
  signature is valid (JetBrains s.r.o.).
- Ran a silent install from the user's own terminal. The user approved the
  Windows admin prompt. Installed to `C:\Program Files\JetBrains\WebStorm 2026.3.2`.
- Launched WebStorm on the EchoLane folder. It opened at the User Agreement.
  Claude did not accept the agreement, sign in or activate anything; those steps are the user's.
- This is installation only. **Claude has not used WebStorm for any
  development**, and `WEBSTORM_LOG.md` is still blank for the user.
