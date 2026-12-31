# Checkpoint 1: stop as soon as we know

Checkpoint 1 (the career quiz up to `k_cp1`) used to ask every student all 13 screens. Now it stops as soon as the answers point clearly to one place, so clear students finish fast and unsure students get more questions.

## The rule (`cp1StopAt` in index.html)
- Always asked: resume, "#1 skill", where you work best, team role, energy, kinds of days, and the first "would you enjoy this" screen (`rate1`).
- From `rate1` on, after each screen: stop if the leader is **25+ points ahead** of the runner-up **and** was also leading on the screen before.
- "Leader" means the **area** (family) for "No idea yet" students and the **field** for everyone else (they already chose an area or a role).
- Screens that can be skipped: `rate2`, `rate3`, `k_want`, `k_expo`, `k_dream`, `k_vs1`, `k_vs2`.

## How it was tuned
`tools/sim-cp1.mjs` simulates students: each has a hidden target and picks the answer that best fits it with probability *focus* (0.9 = knows what they like, 0.6 = unsure), otherwise a random answer. We compared stopping early with answering every screen (300 students per row):

| Student | Same result as the full quiz | Screens (of 13) |
|---|---|---|
| No idea yet, clear | 100% | 8.6 |
| No idea yet, unsure | 96% | 10.2 |
| Knows the area, clear | 99% | 6.3 |
| Knows the area, unsure | 96% | 7.0 |

Lower thresholds (15–20 points) saved another screen but dropped agreement to 80–90% for unsure students, so 25 it is.

End to end (`tests/e2e-journeys.mjs`), the three journeys went from 31 / 31 / 26 screens to 28 / 24 / 22.
