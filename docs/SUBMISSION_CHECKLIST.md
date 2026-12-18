# Submission checklist: Cloud9 x JetBrains, Category 3 (Event Mini Game)

Sources: the official rules (https://cloud9.devpost.com/rules) and the
Submission Specifics page (https://cloud9.devpost.com/details/submission-specifics),
both read on 2026-12-17. The deadline is **Jan 12, 2027, 11:00 am Pacific (1:00 pm Central)**.

Key: ✅ done and verified · 🟡 done, but you must check it · ⬜ still yours to do

## Eligibility and entry (rules §3–4)

| Requirement | Status | Evidence |
|---|---|---|
| Entrant is at least the age of majority and not in an excluded country or a Promotion Entity | ⬜ | Only you can confirm this |
| Register on cloud9.devpost.com ("Join hackathon") | ⬜ | Your Devpost account |
| Project built or significantly updated during the submission period (from Nov 17, 2026) | ✅ | First commit 2026-12-17 (`git log`) |
| Original work, solely owned, no IP infringement | 🟡 | All code and art written for this project (`docs/LICENSE_CHECKLIST.md`). AI assistance is disclosed in `AI_USE_LOG.md` |
| No financial or preferential support from Cloud9, Devpost, JetBrains or GRID | ⬜ | Only you can confirm this |

## Global requirements (Submission Specifics + rules §4)

| Requirement | Status | Evidence |
|---|---|---|
| Built using at least one JetBrains tool (WebStorm counts) | ⬜ **Blocking** | Do `docs/WEBSTORM_EXERCISE.md` and fill in `WEBSTORM_LOG.md`. Commit the `.idea/` folder WebStorm creates (rules encourage it) |
| **Working project:** a working demo link (this is a website) | 🟡 | https://notme22221.github.io/echo-lane/ (GitHub Pages, deployed 2026-12-17; Claude played a scripted full session there). **Open it yourself and play once with your own hands** |
| **Code repository** on GitHub, GitLab or Bitbucket, with all source, assets and run instructions | 🟡 | https://github.com/NotMe22221/echo-lane. `README.md` covers setup. **Push the latest local commits** |
| Repository **public** with an **open-source license** detected in About | ✅ | Repo is public; GitHub API reports MIT (2026-12-17) |
| **Demo video:** public YouTube, under 3 min, shows the project working on its device | ⬜ | Outline in `docs/DEMO_VIDEO_OUTLINE.md` |
| Video has no third-party trademarks or copyrighted music without permission | ⬜ | See the video section of `docs/LICENSE_CHECKLIST.md` |
| **Text description** of features that shows JetBrains tool use | ⬜ | Draft from `README.md` and `WEBSTORM_LOG.md` |
| **Methodology write-up** | ✅ | `docs/METHODOLOGY.md` |
| **Tooling explanation:** which JetBrains tools and what each did | ⬜ **Blocking** | Write it from `WEBSTORM_LOG.md` only. The README section is left empty on purpose |
| All materials in English | ✅ | All docs are in English |
| Project free to test until judging ends (Feb 3, 2027) | 🟡 | Demo and repo are public. Keep them up and don't break `main`; a failing test blocks the deploy |

## Category 3 brief

| Requirement | Status | Evidence |
|---|---|---|
| Fun, fast mini game for event booths, built with a JetBrains tool | 🟡 | The game exists. The JetBrains part depends on your WebStorm use |
| Session ideally under 3 minutes, high replayability | ✅ | 30 s sessions with new seeded rounds every play (`engine.test.ts`: "ends after the session clock runs out") |
| Simple controls, no tutorial needed | 🟡 | Single click or tap, 3-line instructions, optional practice round. **No human has tested it** |
| Booth-ready: resets cleanly between players | ✅ | Tests: "20 resets in every state…", "results screen resets itself…", "an aborted session gives its player number…". Verified in a browser on 2026-12-17 |
| Booth-ready: responsive during sustained use | 🟡 | One frame loop and no stray timers (tested). **No multi-hour soak run on real hardware** |
| Original names, art, assets (no Riot content) | ✅ | Canvas-drawn art, hand-written SVG, generated tones; no Riot, Cloud9 or JetBrains marks in the UI |
| *Next level:* a useful gamer skill | 🟡 | Target tracking through visual clutter. This is a design intent (`METHODOLOGY.md`), not a measured claim |
| *Next level:* local live leaderboard on a separate monitor, works without Wi-Fi | 🟡 | `board.html` uses BroadcastChannel and `localStorage`. Verified across two tabs on one machine. **Not tested on a real second monitor or with the network unplugged** |
| **Judges:** complete playable loop (start → play → clear end/score screen) | ✅ | Attract → cue/shuffle/guess/replay rounds → results with score, accuracy and rank |
| **Judges:** proof of repeated booth use | 🟡 | The tests above prove it in code. Show it in the video: two players back to back and the auto-reset |

## Data honesty (the user's decision: no demo data ships)

| Check | Status | Evidence |
|---|---|---|
| No seeded scores, leaderboard rows or player numbers in shipped code | ✅ | Storage writes happen only in `ScoreStore.nextPlayerNumber` (on Play) and `ScoreStore.record` (on session end) |
| Fresh browser shows an empty board and no daily best | ✅ | Checked on a never-visited origin, `localhost:4174`, on 2026-12-17 |
| Fake data only in automated tests | ✅ | Fixed dates and scores appear only under `tests/` |
| `WEBSTORM_LOG.md` and README tooling section left for real use | ✅ | Both intentionally blank |

## Optional bonus: Best AI-Powered Workflow Story

This bonus is only for JetBrains IDEs, Junie or JetBrains Air. Claude Code
work (`AI_USE_LOG.md`) does not count as that. Enter only if you genuinely use
one of those tools, and write about that.

## Before you press Submit

- [ ] Push the latest commits, then reload the repo page; check that the Actions deploy is green
- [ ] Demo link opens in a private window, and a full session plays
- [ ] The YouTube link plays while logged out
- [ ] Every number in the description and video is still true (test count is 51 as of 2026-12-17)
- [ ] `WEBSTORM_LOG.md` filled in, and the README "JetBrains tooling" section written from it
