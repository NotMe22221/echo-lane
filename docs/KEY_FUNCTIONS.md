# The three most important functions, in plain English

If you only understand three pieces of Echo Lane, make it these. Together they
answer three questions: what makes a round fair, what happens when someone
clicks, and why the booth is safe to run all day.

---

## 1. `planRound` — builds one fair round

**File:** `src/core/paths.ts`

**What it does.** Given a seed number and a level, it plans where every dot
travels during one round. It returns the dots' waypoints, which dot is the
original, and where the original crosses a decoy.

**How it works, step by step:**

1. It turns the seed into a random-number generator. The same seed always
   gives the same sequence, so the same seed always gives the same round.
2. It draws the **original dot's** route as a smooth random walk. Each step
   turns a little from the last one, so movement looks like a flowing lane
   rather than jitter.
3. For each **crossing**, it picks a moment on the original's route. It then
   builds a decoy that passes through *exactly that point at exactly that time*,
   walking outward both ways from the shared point. The decoy's direction must
   differ from the original's by 50°–140°. Nearly parallel would be a coin
   flip, and head-on looks the same as a bounce.
4. It fits the **other decoys** one at a time. Each gets a free end point at
   least 150 units from every other dot and walks backward from there. If one
   doesn't fit, only that dot is retried.
5. If anything still fails, it starts again with a new derived seed. As a last
   resort it falls back to an easy 5-dot layout, so the booth never freezes.

**Why it matters.** This is the fairness guarantee. No two dots overlap when
the player has to choose, and every crossing can actually be followed by eye.
The tests check this for hundreds of seeds at every level.

---

## 2. `RoundEngine.pick` (with `resolve`) — handles the player's click

**File:** `src/core/engine.ts`

**What it does.** It turns a click or tap into a result: right or wrong, how
many points, and whether the game speeds up.

**How it works, step by step:**

1. `pick` first checks the phase. A click only counts while the dots are
   frozen (the `guess` phase). Clicks during the cue, the shuffle or the
   replay are ignored, and so is a second click.
2. It finds the **nearest dot within the hit radius**, which is generous for
   fingers. A click on empty space is ignored, so it costs nothing.
3. `resolve` records the outcome. If the dot is the original, the player
   scores 100 points plus up to 10 for speed. Otherwise they lose 60. If
   nobody clicks within 5 seconds, `resolve` is called with no dot and it
   counts as a miss.
4. A **correct** pick raises the level, so the next round is faster and can
   have more dots and crossings. A miss does not.
5. It switches to the half-second **replay**, which shows the original's true path.

**Why it matters.** This is where "accuracy first, speed second" lives. The
speed bonus is capped so low that a whole session of fast picks can't beat
one extra correct pick. A blind guess loses points on average.

---

## 3. `BoothApp.reset` — gets the booth ready for the next person

**File:** `src/app.ts`

**What it does.** It puts the game back on a clean attract screen. It runs
when the results screen times out (15 s), when someone presses **Next
player**, or when staff press **Esc**.

**How it works, step by step:**

1. It **stops the single animation loop**. The whole game runs on one
   `requestAnimationFrame` chain and uses no `setTimeout`.
2. If a scored session was still in progress, it **gives that player number
   back**, so the next person gets it and the daily numbers have no gaps.
   That unfinished session is never saved.
3. It clears the round engine, the results, the player number and the results timer.
4. It shows the attract screen and tells the leaderboard tab "booth open".
5. It **starts the one loop again**. Because the loop was fully stopped
   first, a second copy can never pile up.

**Why it matters.** A booth game restarts hundreds of times a day. If each
restart left an extra loop or timer running, the game would get faster and
glitchier with every player. The tests reset 20 times from every state and
check that exactly one frame callback remains.

---

## Quiz

1. Two dots end up 120 arena units apart when the round freezes. What does
   `planRound` do with that plan, and why?
2. A player clicks the correct dot, then frantically clicks it three more
   times. How many results get recorded, and does the game speed up once or four times?
3. Staff press Esc halfway through Player P-007's session. What happens to
   P-007's score and to the number P-007?

---

### Answers

1. It **rejects** that layout and fits the decoy again, or retries the whole
   plan if needed. Frozen dots must be at least 150 units apart, more than
   twice the 70-unit hit radius, so a click can never be ambiguous between two dots.
2. **One result** and **one** speed-up. After the first pick the phase changes
   to `replay`, and `pick` ignores every click outside the `guess` phase.
3. The score is **not saved**, because unfinished sessions are discarded.
   The number 7 is **given back**, so the next player is P-007 again. This
   works because 7 is the most recent number issued.
