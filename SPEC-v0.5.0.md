# SPEC — HEXFORGE v0.5.0: Wispwood (dungeon, boss, risk)

Autonomous round. No questions for Imran unless blocked.

## What ships

1. **Delve skill** — third skill, levelled by fighting, not gathering.
2. **Wispwood dungeon** — enter with a key, fight floor by floor:
   - win → floor +1, loot added to an **unbanked** pile
   - every 5th floor is a **boss** (1.8× HP, 2.5× loot)
   - lose → run ends, half the unbanked pile is lost
3. **Bank or push** — one button takes the pile and ends the run. That decision is the whole loop.
4. **Keys** — drop from forage cycles (8%), consumed on entry.
5. **Dungeon does not run offline** — a run is banked automatically when you leave, and the card says so.

## Numbers

```
fight time      18s per floor
enemy HP        14 * 1.35^(floor-1)      (boss: *1.8)
power           6 + 3*forageLvl + 1.5*alchLvl
win chance      power / (power + hp*0.55)   clamped 0.12 – 0.95
loot per win    gold 8+6*floor, herbs 5+3*floor, 15% chance +2 sigils
loss            unbanked * 0.5, run ends
```

## Acceptance criteria (gate)

- [ ] Delve tab renders keys, floor, win chance, unbanked pile
- [ ] Descend is refused with 0 keys, allowed with 1, and spends it
- [ ] A won fight raises the floor and grows the unbanked pile
- [ ] BANK moves the pile into the wallet and ends the run
- [ ] Losing keeps exactly half of the pile
- [ ] Forage drops keys (seeded RNG check over many cycles)
- [ ] No console errors, no overflow at 390px

## Next round (not now)

Onboarding card, sound, share meta — separate spec.
