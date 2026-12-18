# WebStorm debugging exercise (about 30 minutes)

This exercise uses WebStorm, the JetBrains tool for this project. Do it yourself.
Then write down what you actually did in [`../WEBSTORM_LOG.md`](../WEBSTORM_LOG.md).
That log becomes the honest source for the "Tooling Explanation" in the submission.

> **Status:** Claude wrote this exercise and the `.run/` configurations. On
> 2026-12-17 Claude installed WebStorm 2026.3.2 (build 263.9005.87, installer
> checksum and JetBrains signature verified) and opened this folder in it. It
> stopped at the User Agreement. Nothing past that screen has been checked,
> including whether the `.run/` configs load. If a step does not match what
> WebStorm shows you, follow WebStorm and note the difference in the log.

Keyboard shortcuts below use the default Windows keymap. You can also use the menus.

| Action | Shortcut |
|---|---|
| Toggle breakpoint | `Ctrl+F8` |
| Debug the selected configuration | `Shift+F9` |
| Step over / step into / resume | `F8` / `F7` / `F9` |
| Evaluate expression | `Alt+F8` |

---

## 0. Setup (one time)

1. **Done:** WebStorm 2026.3.2 is installed at
   `C:\Program Files\JetBrains\WebStorm 2026.3.2` (Start menu: *JetBrains →
   WebStorm 2026.3.2*). On first launch, read and accept the User Agreement,
   then sign in or activate a license yourself. The hackathon gives
   registrants an All Products Pack code. Check that the license you use covers this work.
2. **File → Open…** and choose the `EchoLane` folder. Trust the project when WebStorm asks.
3. When WebStorm offers to run `npm install`, accept. Or open the built-in
   Terminal (`Alt+F12`) and run `npm install`.
4. Open the run-configuration dropdown at the top right. You should see four
   shared configs from the `.run/` folder:
   - `Echo Lane: dev server`
   - `Echo Lane: debug game in browser`
   - `Echo Lane: tests`
   - `Echo Lane: build`

   If they are missing, create them yourself:
   - npm config: **Run → Edit Configurations → + → npm**, then set script `dev`.
   - Browser debug config: **+ → JavaScript Debug**, then set the URL to `http://localhost:5173/`.

## 1. Pause the game on a guess

1. Run **Echo Lane: dev server** (green ▶). Wait for `Local: http://localhost:5173/` in the Run tool window.
2. Open `src/core/engine.ts` and find `private resolve(` (around line 168).
   Click the gutter, or press `Ctrl+F8` on the first line inside it.
3. Select **Echo Lane: debug game in browser**, then press `Shift+F9`.
   WebStorm opens a browser that is attached to the debugger.
4. Click **Play** and track the ringed dot. When the dots freeze, click one.
   WebStorm should pause on your breakpoint.
5. In the **Debugger → Variables** panel, write down:
   - `pickedId` and `this.plan.targetId`. Did you pick the original?
   - `reactionMs`. This is how long you took after the freeze.
6. Press `Alt+F8` and evaluate `this.dotPositions()`. These are the frozen dot
   centres in arena units (1600 × 900).
7. Press `F8` to step down to the `scoreGuess(` call. Press `F7` to step into it.
   Watch `bonus` being computed in `src/core/scoring.ts`.
8. Press `F9` to resume.

**Question to answer in the log:** after the long pause, did the game skip
ahead or carry on calmly? Look at `MAX_FRAME_MS` in `engine.ts` and explain
what it does.

## 2. Conditional breakpoint: pause only on misses

1. Right-click the breakpoint in `resolve`. Set the condition to
   `pickedId !== this.plan.targetId` and click **Done**.
2. Play again. Pick correctly on some rounds and deliberately wrong on others.
   The game should pause only on the wrong picks.
3. Note one value you inspected on a miss, for example `this.level` before
   and after the step. Misses should not raise the speed.

## 3. Bug hunt with the test runner

You will plant a real bug, let a test catch it, then debug the test in WebStorm.

1. Run **Echo Lane: tests**. Every test should pass. Note the count.
2. Plant **bug A (speed creeps up on misses)**. In `src/core/engine.ts`, change
   ```ts
   if (correct) this.level += 1; // faster rounds after each correct pick
   ```
   to
   ```ts
   this.level += 1;
   ```
3. Run the tests again. `a wrong pick is a miss and does not raise the speed` should fail.
4. Open `tests/engine.test.ts`. Click the gutter icon next to that test and
   choose **Debug**. If there is no icon, debug **Echo Lane: tests** instead.
   With the breakpoint from section 1 still set, inspect `correct` and `this.level`.
5. Undo the change. Use `Ctrl+Z`, or right-click the file → **Local History → Show History**.
   Rerun the tests until they are green.

Optional **bug B (duplicate timers between players)**:

1. In `src/platform/frameLoop.ts`, inside `stop()`, delete this line:
   `if (this.handle !== null) this.host.cancel(this.handle);`
2. Run the tests. Three tests should fail, including
   `20 resets in every state leave exactly one frame callback`. On a real booth,
   every reset would add another animation loop, so the game would run faster
   after each player.
3. Debug the 20-reset test. Put a breakpoint in `FrameLoop.start` and watch
   `host.pending.size` in the test grow after each reset.
4. Restore the line and rerun the tests.

(Claude checked that each planted bug is caught. Bug A fails 1 test. Bug B fails 3 tests.
The suite is green again once you revert.)

## 4. Build

Run **Echo Lane: build**. It type-checks and then produces `dist/`. Note any warnings.

## 5. Record it

Fill in [`../WEBSTORM_LOG.md`](../WEBSTORM_LOG.md) with what you actually did,
what you saw, and screenshots if you took any. Only things written there should
appear in the submission's tooling explanation.
