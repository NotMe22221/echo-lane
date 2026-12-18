# Judging review: Echo Lane against the Cloud9 x JetBrains criteria

Written by Claude on 2026-12-17 after re-reading the official rules
(https://cloud9.devpost.com/rules) and the Category 3 brief. Scores are an
honest self-estimate on a 1–5 scale, not a prediction of the judges' view.

## How judging works (from the rules)

- **Stage One, pass/fail:** the project must "reasonably fit the theme" and
  "reasonably apply the required JetBrains tools". **Failing this stage ends
  the entry, however good the game is.**
- **Stage Two:** five equally weighted criteria: Technological Implementation,
  Design, Potential Impact, Quality of the Idea and Presentation.
- The video must be under 3 minutes, public on YouTube, show the project
  working on its device, and contain no third-party trademarks or copyrighted
  music used without permission. The rules say nothing about AI-generated
  narration either way. Disclose it anyway; see `AI_USE_LOG.md`.

## Scores

| Criterion | Now | Strength | Gap | Change that would raise it most |
|---|---|---|---|---|
| **Stage One: JetBrains tools** | ⚠️ **At risk** | WebStorm 2026.3.2 is installed, shared `.run/` configs exist, and the debugging exercise is ready | No real JetBrains use is recorded yet. `WEBSTORM_LOG.md` is empty | **You:** do the WebStorm exercise, log it honestly and commit `.idea/` |
| **Technological Implementation** | 2/5 now, 4/5 possible | A seeded path generator with fairness rules (forced crossings, separation, readable angles), a pure state machine with one timer, 54 tests, and a deploy that only ships if tests pass | The criterion asks how thoroughly the project *uses JetBrains tools*, and that's currently empty | Same as above. Show the debugger, test runner and run configs in the video and the tooling text |
| **Design** | 4/5 | Complete loop: attract → practice or play → results → self-reset, plus a live board on a second screen. New: a self-playing demo that teaches the rules without reading, hit and miss effects, a streak label, and reduced-motion support | No human has played it, so difficulty and fun are unproven. Small on portrait phones | **You:** watch five people play cold, and note where they hesitate or fail |
| **Potential Impact** | 3/5 | A clear audience (esports booth staff and visitors) and real booth needs met: 30 s, no tutorial, self-reset, offline board, anonymous players | No evidence from a real event or organiser. The "gamer skill" claim is design intent, not measured | **You:** one real playtest with numbers ("8 of 10 got round 1 right") in the Devpost text. Claude wrote the "Who it's for" README lines |
| **Quality of the Idea** | 3/5 | Moment-to-moment tracking through *guaranteed* crossings, plus an instant replay showing where the original really went | Close relatives exist: shell games, and multiple-object tracking tasks in attention research. Say so; don't claim it's new | Pitch the difference: fairness by construction (crossings forced, never ambiguous at freeze) and the booth package |
| **Presentation** | 2/5 now, 4/5 with the video | Live demo link, README hero image, docs, an honest checklist | No video yet; that's this pass | The narrated video in `video/`. **You:** upload it, then write the Devpost text from `docs/DEVPOST_DRAFT.md` |

## What changed in this pass (all in the repo, tests passing)

1. **First 10 seconds:** a silent demo round plays inside the start panel (ring,
   then crossing, then freeze, pick and replay), with the three instruction lines
   lighting up in step. Tested: it never saves, scores, sounds or posts.
2. **Juice:** correct picks get a check badge, shockwave, sparks, a score
   pop and a streak label. Misses get a red edge flash and a short shake.
3. **Accessibility:** results use shape as well as colour (check vs X), and
   `prefers-reduced-motion` turns off lane scrolling, shake, sparks and the
   board's flash animation.
4. **README first screen:** live links, a hero image and a "Who it's for" paragraph.
5. **Demo video**, narrated, in `video/`; see `video/SCRIPT.md`.

## Not changed, on purpose

- No new modes, accounts, network features or score rules. The original
  brief's scoring (accuracy first, speed second) and timings stay as tested.
- No keyboard way to pick a dot. Picking by number would weaken the tracking
  challenge, and the brief asks for mouse or touch.

## Top 3 gaps only you can close

1. **JetBrains use (blocks Stage One).** Do `docs/WEBSTORM_EXERCISE.md`, fill in
   `WEBSTORM_LOG.md`, commit `.idea/`, then replace the marked placeholder in
   the video script and record that one segment yourself.
2. **Real players.** Watch 5–10 people play without explanation. Fix what they
   trip on, and put one honest number in the Devpost text.
3. **Publish and describe.** Upload the video to YouTube as **Public**, then
   write the Devpost description and tooling explanation from your own log.
