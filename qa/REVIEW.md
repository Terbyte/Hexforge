# HEXFORGE — QA review packet

**PASS** · 92/92 checks · https://hexforge.luministudio.my
run 2026-12-03 11:40 UTC

## What was proven by playing it

- ✅ **shell loads** — HEXFORGE — idle craft & covenant
- ✅ **first run shows onboarding** — welcome visible
- ✅ **onboarding states the goal** — 🎯 Clear the Wispwood and take down the first bo
- ✅ **onboarding dismisses** — closed
- ✅ **account starts with no character** — create panel shown
- ✅ **class tree offered (beginner + 4)** — 5
- ✅ **beginner is selected by default** — beginner on
- ✅ **tier 1 locked at creation** — witch disabled
- ✅ **random name button fills the field** — Rhea
- ✅ **creating a character fills the roster** — 1
- ✅ **the created class is applied** — MaeveHEROBeginneridle · no action
- ✅ **a second slot is offered** — add tile present
- ✅ **second character can be created** — 2
- ✅ **slots remain while under the cap** — add tile present (4 slots)
- ✅ **share card is declared** — og:image present
- ✅ **service worker registers (installable)** — registered
- ✅ **roster holds the created characters** — 2
- ✅ **wallet starts at zero** — 0
- ✅ **first action is startable** — RUN
- ✅ **cycle pays out** — +2 herbs
- ✅ **switched character is idle** — No action running
- ✅ **left character locks for a minute** — active after tap: RookHERO
- ✅ **locked tile keeps showing her action** — MaeveBeginner🔒 Foraging 60s
- ✅ **no horizontal overflow** — 0px
- ✅ **offline modal appears** — shown=1
- ✅ **cap is stated** — Pick Herbs · away 11h 0m · ran at 60% · cap 8h
- ✅ **offline reward matches the formula** — +5760 (expect 5760)
- ✅ **claim credits exactly what it showed** — 0 -> 5760 (delta 5760)
- ✅ **modal closes on claim** — closed
- ✅ **task board has 5 contracts** — 5
- ✅ **contract states its reward** — 🌿Harvest herbs0 / 2 · pays 7 ◆…
- ✅ **contract progress tracks the action** — 🌿Harvest herbs2 / 2 · pays 7 ◆CLAIM
- ✅ **claim enables at target** — CLAIM
- ✅ **claim pays exactly the reward** — 7 sigils
- ✅ **claim swaps in a fresh contract** — 5
- ✅ **rig shows the base cap** — 🛠Current rig8h offline · 60% efficiency◆7
- ✅ **tier 1 refused while poor** — NEED
- ✅ **buying tier 1 deducts 60** — 40
- ✅ **rig updates to 10h / 70%** — 🛠Current rig10h offline · 70% efficiency◆40
- ✅ **upgraded cap is used by the claim** — Pick Herbs · away 11h 0m · ran at 70% · cap 10h
- ✅ **upgraded efficiency pays out** — +8400 (expect 8400)
- ✅ **roster shows each activity** — 🌿 Foraging | 🌿 Foraging · 3h 00m 00s
- ✅ **parked character shows its away time** — 🌿 Foraging · 3h 00m 00s
- ✅ **action buttons say RUN and ADD** — RUN / ADD
- ✅ **switching to a parked character reports its time** — modal=1
- ✅ **report names that character** — Rook kept working
- ✅ **parked gains match the formula** — +2160 (expect 2160)
- ✅ **parked claim credits the bank** — 2160
- ✅ **parked under a minute is locked** — 🔒 Foraging 40s
- ✅ **locked character refuses the switch** — MaeveHERO
- ✅ **locked character opens its sheet** — sheet shown
- ✅ **sheet shows the locked character stats** — RookKnight · tier 1Total level3Best atCombat · WispwoodForagingLV 1 0%
- ✅ **sheet shows the lock countdown** — Locked — take over in 40sLOCKEDCLOSE
- ✅ **take over is disabled while locked** — disabled
- ✅ **stepper reaches 3** — 3
- ✅ **queue stores the quantity** — now🌿 Pick Herbs3 leftnothing waiting
- ✅ **queue shows what is running now** — now🌿 Pick Herbs3 left
- ✅ **no circular ring left in the card** — svg.ring=0
- ✅ **progress is a straight bar** — bars=1
- ✅ **tab badges a claimable contract** — 1
- ✅ **developer panel opens** — open
- ✅ **speed x10 really accelerates the loop** — +2 herbs in 1.3s (x1 would be 0)
- ✅ **card is minimal (no stat grid)** — 0 stats
- ✅ **action card is visible after creating a character** — visible=true
- ✅ **tapping a queued action deletes it** — 2 -> 1
- ✅ **delve tab shows keys, floor and win chance** — Wispwoodfloor 4 · boss 2 · 84% · pw 98🔑6💰Unbanked+100 gold
- ✅ **carried loot is shown before banking** — +100 gold 
- ✅ **BANK moves the pile into the wallet** — gold=100
- ✅ **BANK ends the run** — run cleared
- ✅ **winning climbs the floor** — floor 5 after retries
- ✅ **loot piles up unbanked** — +92 gold 
- ✅ **a wipe keeps half the pile** — gold=510 expected 510
- ✅ **a wipe ends the run** — run cleared
- ✅ **character tab is the default** — Character
- ✅ **character tab shows name and class** — MaeveBeginner · starting classTotal level10Best atEverything
- ✅ **character tab shows currency** — gold shown
- ✅ **specialise prompt appears at level 10** — button present
- ✅ **four tier-1 paths offered** — 4
- ✅ **choosing a path changes the class** — MaeveWitch · tier 1Total level10Best atA
- ✅ **shop lists three items** — 3
- ✅ **buying a key costs 45 gold** — 200 -> 155
- ✅ **snare action exists for rangers** — snare row present
- ✅ **patrol action exists for knights** — patrol row present
- ✅ **crew tab lists idle characters** — 2
- ✅ **crew tab shows the hero row** — hero row
- ✅ **roster marks the hero** — HERO tag
- ✅ **an assigned character produces while you play** — 1 -> 8
- ✅ **two workers show a shared task line** — 2 of 2 assigned 
- ✅ **assigned characters are tagged CREW** — 2
- ✅ **per-hour rate is shown per worker** — plays the action card · +15% xp · handles the dungeon | 2 of 2 assigned · second
- ✅ **unassigning stops that worker** — 12 -> 12
- ✅ **no console or page errors** — none

## Look at these

![desktop](shots/desktop.png)

![mobile](shots/mobile.png)