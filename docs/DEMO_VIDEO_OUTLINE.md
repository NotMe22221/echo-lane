# 90-second public YouTube demo: outline

The rules require a public YouTube video under 3 minutes that shows the
project working on its target device. Record your own footage. Show only
things you actually did, especially in WebStorm. Use no logos or copyrighted
music (see `LICENSE_CHECKLIST.md`).

Suggested setup: a 1080p screen recording of the laptop plus, if possible, a
phone shot of the second monitor. Voice-over or captions.

| Time | Show | Say (draft, edit freely) |
|---|---|---|
| 0:00–0:08 | Title screen | "Echo Lane is a 30-second booth game. Keep your eyes on one dot." |
| 0:08–0:25 | One full round: ring → shuffle with a crossing → freeze → pick → 0.5 s replay | "The ring shows the original. It disappears, identical dots cross paths, everything freezes, and you tap the original. The replay shows where it really went." |
| 0:25–0:40 | Two or three more rounds getting faster; HUD speed rising | "Every correct pick speeds things up. Accuracy scores first: one extra correct pick always beats being fast. Random guessing loses points." |
| 0:40–0:50 | Results screen: score, accuracy, rank, auto-reset countdown | "Score and accuracy, your anonymous player number and today's rank. Then it resets itself for the next person." |
| 0:50–1:02 | Second monitor: board updating live as the session ends. Optional: pull the network cable first | "A second tab on another monitor shows a live daily leaderboard. It's all local, so it works with no Wi-Fi." |
| 1:02–1:12 | Practice round on a touch screen, if you have one | "Practice round with three slow dots. Mouse or touch." |
| 1:12–1:25 | **WebStorm, only what you really did:** e.g. breakpoint hit in `resolve`, variables panel, test runner going red then green | "Built in WebStorm: I debugged the round engine live and used the test runner to catch …" (from `WEBSTORM_LOG.md`) |
| 1:25–1:30 | Repo URL and license | "Open source, MIT. Link below." |

## Before uploading

- [ ] The video is under 3:00 (target 1:30)
- [ ] Visibility is **Public**. The rules say "publicly visible", so do not use Unlisted.
- [ ] No third-party logos or music without permission
- [ ] Every claim in the narration is true today (test count, features, tools)
- [ ] The YouTube link goes in the Devpost form
