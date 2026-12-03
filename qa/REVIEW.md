# HEXFORGE — QA review packet

**PASS** · 105/105 checks · https://hexforge.luministudio.my
run 2026-12-03 16:12 UTC

## What was proven by playing it

- ✅ **shell loads** — HEXFORGE — idle craft & covenant
- ✅ **first run shows onboarding** — welcome visible
- ✅ **onboarding states the goal** — 🎯 Clear the Wispwood and take down the first bo
- ✅ **onboarding dismisses** — closed
- ✅ **account starts with no character** — create panel shown
- ✅ **creation asks only for a hero name** — no class cards, name field shown
- ✅ **one hero per account is enforced** — no extra slots
- ✅ **random name button fills the field** — Sable
- ✅ **the hero box shows the new hero** — Maeve
- ✅ **hero starts as a Beginner** — Beginner · TOTAL LV 3
- ✅ **roster is empty until crew are hired** — 0 crew
- ✅ **crew slots start at 15** — 0 / 15 crew
- ✅ **hire generates a random crew name** — Mira
- ✅ **hired crew appears in the roster** — 1
- ✅ **crew tile names its class** — RookBeginnerresting
- ✅ **crew count updates** — 1 / 15 crew
- ✅ **crew tiles are read-only** — no sheet opens
- ✅ **crew tile carries a background bar** — bar present
- ✅ **hero sits in the right rail** — hero on the right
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
- ✅ **roster lists the crew** — 1 tiles
- ✅ **crew tile says what they work** — RookKnightForaging+1020/hr
- ✅ **crew tile has a live progress bar** — 4%
- ✅ **action button says RUN** — RUN
- ✅ **rows carry no queue controls** — no ADD, no stepper
- ✅ **crew produce while you were away** — +780 herbs (expect ~780)
- ✅ **crew listed as read-only tiles** — 1 tiles
- ✅ **unlocked skill has a crew counter** — 2 buttons
- ✅ **locked skills show the hero gate** — lock note present
- ✅ **plus assigns a worker** — 1 of 1 working
- ✅ **minus frees the worker** — 0 of 1 working
- ✅ **rows have no stepper** — no stepper
- ✅ **rows have no ADD button** — no ADD
- ✅ **there is no queue strip** — no queue
- ✅ **header names the skill and its level** — TOTAL LV 7
- ✅ **header carries an xp bar** — xpbar
- ✅ **no circular ring left in the card** — svg.ring=0
- ✅ **progress is a straight bar** — bars=1
- ✅ **tab badges a claimable contract** — 1
- ✅ **developer panel opens** — open
- ✅ **speed x10 really accelerates the loop** — +4 herbs in 1.3s (x1 would be 0)
- ✅ **the action card is gone** — no card
- ✅ **middle shows categorised counts** — Materials44Herbs0Potions0KeysCurrency0Gold0Sigils
- ✅ **counts list the inventory** — Materials44Herbs0Potions0KeysCurrency0Gold0Sigils
- ✅ **delve tab shows keys, floor and win chance** — Wispwoodfloor 4 · boss 2 · 84% · pw 101🔑6💰Unbanked+100 gol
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
- ✅ **crew tab shows the hero row** — hero row
- ✅ **hero box names the hero** — Maeve
- ✅ **hero is not listed among the crew** — 2
- ✅ **crew start unassigned** — 0 of 2
- ✅ **a worker assigned by + produces while you play** — 2 -> 8
- ✅ **two workers show a shared line** — 2 of 2 working 
- ✅ **working crew are marked in the list** — 2
- ✅ **crew cannot work a skill the hero has not levelled** — alchemy locked (hero LV 1)
- ✅ **crew class can be changed** — RookBeginnerWitchKnightRangerMageWrenBeginnerWitch
- ✅ **per-hour rate is shown per worker** — +1020/hr | +714/hr
- ✅ **unassigning stops that worker** — 18 -> 18
- ✅ **character tab renders the four attributes** — STR 83 · AGI 48 · INT 31 · VIT 55
- ✅ **character tab renders Attack / Defence / HP / Crit** — atk 231 · def 85 · hp 200 · crit 21%
- ✅ **every attribute carries a one-line explanation** — notes present
- ✅ **old save without clsKey migrates on load** — class + attrs recovered
- ✅ **class identity shows in the numbers** — Knight shapes your stats: +35% STR, -5% AGI, -15% INT, +30% VIT
- ✅ **a levelled Knight out-hits a level-1 Witch** — knight atk 231 / vit 55 vs witch atk 14 / vit 6
- ✅ **the phone shows the attributes without overflow** — 0px
- ✅ **high VIT keeps more than half the pile on a wipe** — kept 67 of 100 (baseline keeps 50)
- ✅ **no console or page errors** — none

## Look at these

![desktop](shots/desktop.png)

![mobile](shots/mobile.png)