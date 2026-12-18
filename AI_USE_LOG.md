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
- `npm test`: 49/49 passing, run several times.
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
- Nothing was pushed, deployed, published or submitted, and no accounts were created.
- Generated tones were not listened to.
