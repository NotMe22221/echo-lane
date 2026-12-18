# Methodology: Echo Lane

**Category 3, Event Mini Game.** The brief asks for a quick, intuitive game
that resets cleanly between players and stays responsive under sustained
booth use. A local live leaderboard on a second monitor is a stated plus.

## The idea

A booth game has to make sense in seconds and be fair to watch over someone's
shoulder. Echo Lane uses one rule: **keep your eyes on one dot.**

1. **Cue (0.9 s).** A ring marks the original dot.
2. **Shuffle (2.4 s).** The ring disappears. Identical dots move along smooth
   lanes, and at least one decoy passes through the exact point the original
   occupies at the same instant.
3. **Freeze.** The player clicks or taps the dot they believe is the original.
4. **Replay (0.5 s).** The original's full path is drawn, and the right and
   wrong dots are marked, so every player sees why they were right or wrong.
5. After a correct pick the next round is faster. With higher levels it also
   gets more dots and more crossings. A session lasts 30 seconds.

The intended gamer skill is holding attention on one target through visual
clutter and a moment of overlap. This is a design intent, not a research claim.

## Fairness by construction

Rounds are generated, not hand-made. Fairness is enforced in code and checked by tests:

- **Deterministic.** A seeded PRNG (mulberry32) drives every choice, so the
  same seed always gives the same round. That makes bugs reproducible and the
  tests exact.
- **Real crossings.** A crossing decoy is built outward, in both directions,
  from a waypoint of the original's path. The two dots occupy the same point at
  the same time.
- **Readable crossings.** The angle between the two directions at a crossing
  must be 50°–140°. Near-parallel crossings would be a coin flip, and head-on
  ones look identical to a bounce. Such crossings are rejected.
- **No overlapping targets at selection time.** All frozen dots are at least
  150 arena units apart, which is more than twice the 70-unit touch hit
  radius. Every click therefore maps to at most one dot. Starts are separated
  too, so the cue is unambiguous.
- **No pile-ups.** A third dot may not sit on a crossing.
- **Never stalls.** The original and its crossing decoys are placed first.
  Other decoys are then fitted backward from free end points, retrying only
  the dot that does not fit. Across thousands of seeds the worst case is 5 of
  400 allowed attempts. If a level ever failed, the generator would fall back
  to an easy layout instead of freezing the booth.

## Scoring: accuracy first, speed second

| Event | Points |
|---|---|
| Correct pick | 100 + speed bonus (10 at ≤ 0.6 s, falling to 0 at 3 s) |
| Wrong pick or 5 s timeout | −60 |
| Session total | floored at 0 |

A 30 s session fits at most 8 rounds, and 8 × 10 < 100. The speed bonus
summed over a whole session is therefore always worth less than one more
correct pick. A blind guess among 5 dots has negative expected value
(0.2 × 110 − 0.8 × 60 < 0), so mashing does not pay. Leaderboard ties break
by accuracy, then by average pick time.

## Booth engineering

- **One timer.** The whole game runs on a single `requestAnimationFrame`
  chain. Phases, guess timeouts and the 15 s results auto-reset all count frame
  time, and there is no `setTimeout`. `reset()` stops and restarts that one
  chain. A test performs 20 resets from every state and asserts exactly one
  pending frame callback.
- **Frame clamp.** A paused or background tab cannot skip phases, because each
  frame advances at most 250 ms.
- **Input.** Pointer events cover mouse, touch and pen with one code path.
  Only the first pick in a round counts, so repeated taps are ignored.
  Taps on empty space are also ignored, so they cost nothing.
- **Clean handover.** The results screen shows score, accuracy and rank, then
  resets itself after 15 s. Staff can press `Esc` at any time. Unfinished
  sessions are never saved, and their player number goes to the next person.
- **Leaderboard on a second monitor, offline.** Scores live in
  `localStorage`, keyed by local date, so the daily high score resets at
  midnight. Players get anonymous numbers (`P-001`, `P-002`, …) that restart
  daily. The board page (`board.html`, same origin) gets live updates through
  `BroadcastChannel` and the `storage` event. No network or server is involved.
- **Assets.** All art is drawn with Canvas 2D paths. The favicon is a
  hand-written SVG. Tones are generated with Web Audio oscillators. There are
  no image, font or audio files to license, and nothing is fetched at runtime.

## Testing

Vitest, 51 tests: deterministic generation (including a pinned snapshot),
fairness over 300 seeds × 6 levels, crossing geometry, on-screen bounds,
scoring maths, phase timing, repeated clicks, timeouts, 30 s session length,
practice mode, the storage edge cases (corrupt, full or blocked storage, day
rollover), tab-to-tab messaging, and 20 resets without duplicate timers.

## JetBrains tooling

The required JetBrains tool is **WebStorm**. Describe how it was used from
[`../WEBSTORM_LOG.md`](../WEBSTORM_LOG.md), which is filled in by the developer
after real use. The project ships shared WebStorm run configurations (`.run/`)
and a debugging exercise ([`WEBSTORM_EXERCISE.md`](WEBSTORM_EXERCISE.md)).
