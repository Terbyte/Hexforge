# SPEC — HEXFORGE v0.2.0: Tasks, Sigils, Rig

Round 2 of the pipeline. Every item below must be provable by a check in `qa/gate.js`.

## What ships

1. **Task board** — 5 slots, each task has `label / need / progress / reward`. Complete it, claim it,
   it is replaced by a fresh one. No expiry, no streak yet.
2. **Sigils** — hard currency, only source is task claims. Displayed in the wallet.
3. **Rig tab** — the offline ladder. Buy +2h and +10% efficiency per tier with Sigils.
   Tier 0 is free (8h @ 60%). Every tier above it must actually change the offline modal.

## Task templates

| kind | example | need range | reward |
|---|---|---|---|
| gather herbs | Harvest N herbs | 20 → 300 | 5–9 ◆ |
| brew potions | Brew N potions | 3 → 15 | 6–9 ◆ |
| run actions | Complete N actions | 30 → 200 | 5–8 ◆ |

Needs scale with the character's highest skill level so tasks never go stale.

## Offline ladder

```
tier 0   8 h @ 60%   free
tier 1  10 h @ 70%   60 ◆
tier 2  12 h @ 80%   120 ◆
tier 3  14 h @ 90%   240 ◆
tier 4  16 h @ 95%   480 ◆
tier 5  24 h @ 100%  960 ◆
```

## Acceptance criteria (the gate)

- [ ] Tasks tab renders 5 rows, each with a reward in ◆
- [ ] Completing a gather task raises its progress counter (not just the wallet)
- [ ] CLAIM pays exactly the reward shown and swaps in a new task
- [ ] Rig tab shows `8h @ 60%` as current at start
- [ ] Buying tier 1 is refused with 0 Sigils
- [ ] With seeded Sigils, buying tier 1 deducts 60 and the modal then reports `cap 10h` / `70%`
- [ ] Offline reward still equals `floor(hours*3600/sec * eff) * per-cycle`
- [ ] No console errors, no horizontal overflow at 390px

## Out of scope this round

Streaks, weekly contracts, dungeons, bosses, areas, prestige, second character class choice.
They are the next three rounds; adding any of them here is scope creep and the SCREEN station cuts it.
