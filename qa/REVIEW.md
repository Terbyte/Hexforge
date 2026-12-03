# HEXFORGE — QA review packet

**PASS** · 96/96 checks · https://hexforge.luministudio.my
run 2026-12-03 13:22 UTC

## What was proven by playing it

- ✅ **shell loads** — HEXFORGE — idle craft & covenant
- ✅ **first run shows onboarding** — welcome visible
- ✅ **onboarding states the goal** — 🎯 Clear the Wispwood and take down the first bo
- ✅ **onboarding dismisses** — closed
- ✅ **account starts with no character** — create panel shown
- ✅ **creation asks only for a hero name** — no class cards, name field shown
- ✅ **one hero per account is enforced** — no extra slots
- ✅ **random name button fills the field** — Sorrel
- ✅ **the hero box shows the new hero** — Maeve
- ✅ **hero starts as a Beginner** — Beginner
- ✅ **roster is empty until crew are hired** — 0 crew
- ✅ **crew slots start at 15** — 0 / 15 crew
- ✅ **hire generates a random crew name** — Kestrel
- ✅ **hired crew appears in the roster** — 1
- ✅ **crew tile names its class** — RookBeginnerresting
- ✅ **crew count updates** — 1 / 15 crew
- ✅ **tapping crew opens their sheet** — sheet open
- ✅ **share card is declared** — og:image present
- ✅ **service worker registers (installable)** — registered
- ✅ **wallet starts at zero** — 0
- ✅ **first action is startable** — RUN
- ✅ **cycle pays out** — +2 herbs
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
- ✅ **shop shows the base offline cap** — 🛠Current rig8h offline · 60% efficiency◆ 7
- ✅ **tier 1 refused while poor** — NEED
- ✅ **buying tier 1 deducts 60** — 40
- ✅ **rig updates to 10h / 70%** — 🛠Current rig10h offline · 70% efficiency◆ 40
- ✅ **upgraded cap is used by the claim** — Pick Herbs · away 11h 0m · ran at 70% · cap 10h
- ✅ **upgraded efficiency pays out** — +8400 (expect 8400)
- ✅ **roster lists the crew** — resting
- ✅ **crew tile says what they are doing** — resting
- ✅ **action button says RUN** — RUN
- ✅ **rows carry no queue controls** — no ADD, no stepper
- ✅ **switching to a parked character reports its time** — modal=1
- ✅ **report names that character** — Rook kept working
- ✅ **parked gains match the formula** — +2160 (expect 2160)
- ✅ **parked claim credits the bank** — 2160
- ✅ **crew tile shows what they work** — resting
- ✅ **tapping crew opens their sheet** — sheet shown
- ✅ **sheet shows character stats** — RookKnight · tier 1Total level3Best atCombat · WispwoodForagingLV 1 0%
- ✅ **taking over makes that crew the hero** — Rook
- ✅ **rows have no stepper** — no stepper
- ✅ **rows have no ADD button** — no ADD
- ✅ **there is no queue strip** — no queue
- ✅ **header names the skill and its level** — FORAGING LV 1
- ✅ **header carries an xp bar** — xpbar
- ✅ **no circular ring left in the card** — svg.ring=0
- ✅ **progress is a straight bar** — bars=1
- ✅ **tab badges a claimable contract** — 1
- ✅ **developer panel opens** — open
- ✅ **speed x10 really accelerates the loop** — +4 herbs in 1.3s (x1 would be 0)
- ✅ **the action card is gone** — no card
- ✅ **middle shows categorised counts** — Materials44Herbs0Potions0KeysCurrency0Gold0Sigils
- ✅ **counts list the inventory** — Materials44Herbs0Potions0KeysCurrency0Gold0Sigils
- ✅ **delve tab shows keys, floor and win chance** — Wispwoodfloor 4 · boss 2 · 84% · pw 98🔑6💰Unbanked+100 gold
- ✅ **carried loot is shown before banking** — +100 gold 
- ✅ **BANK moves the pile into the wallet** — gold=100
- ✅ **BANK ends the run** — run cleared
- ✅ **winning climbs the floor** — floor 5 after retries
- ✅ **loot piles up unbanked** — +92 gold 
- ✅ **a wipe keeps half the pile** — gold=50 expected 50
- ✅ **a wipe ends the run** — run cleared
- ✅ **character tab is the default** — Character
- ✅ **character tab shows name and class** — MaeveBeginner · starting classTotal level10Best atEverything
- ✅ **character tab shows currency** — gold shown
- ✅ **specialise prompt appears at level 10** — button present
- ✅ **four tier-1 paths offered** — 4
- ✅ **choosing a path changes the class** — MaeveWitch · tier 1Total level10Best atA
- ✅ **shop lists its rows** — 10 rows (3 supplies + crew + rig ladder)
- ✅ **rig ladder is inside the shop** — cold store rows present
- ✅ **buying a key costs 45 gold** — 200 -> 155
- ✅ **snare action exists for rangers** — snare row present
- ✅ **patrol action exists for knights** — patrol row present
- ✅ **crew tab lists idle characters** — 2
- ✅ **crew tab shows the hero row** — hero row
- ✅ **hero box names the hero** — Maeve
- ✅ **hero is not listed among the crew** — 2
- ✅ **an assigned character produces while you play** — 1 -> 8
- ✅ **two workers show a shared task line** — 2 of 2 working 
- ✅ **working crew are marked in the list** — 2
- ✅ **crew cannot work a skill the hero has not levelled** — alchemy locked (hero LV 2)
- ✅ **crew class can be changed** — Rook Witch
- ✅ **per-hour rate is shown per worker** — plays the action card · +15% xp · forage 5 · alch 2 · combat 2 | 2 of 2 working 
- ✅ **unassigning stops that worker** — 17 -> 17
- ✅ **no console or page errors** — none

## Look at these

![desktop](shots/desktop.png)

![mobile](shots/mobile.png)