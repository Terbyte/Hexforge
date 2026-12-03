# HEXFORGE — overnight build spec (4 Dec, 00:05–08:00 MYT)

Target: push the game toward **Milky Way Idle parity in feel** — a real RPG character
sheet, stats that matter, gear that drops — without breaking what already works.

Live: https://hexforge.luministudio.my · Repo: `/root/projects/hexforge` (git, committed)
Gate: `qa/gate.js` (Playwright, ~65 checks) — it is the definition of "not broken".

---

## Hard rules (violating these fails the run)

1. **Work only inside `/root/projects/hexforge`.** Do not touch other projects, the domain,
   or the Cloudflare zone.
2. **Gate first.** Never deploy a build that fails the gate. If the gate fails twice on the
   same change, `git checkout -- .` and report the failure instead of shipping.
3. **Bump the version** in three places together: `BUILD` in `game.js`, and the two `?v=`
   query strings in `index.html`. Then bump `CACHE` in `sw.js`.
4. **Commit** after a green deploy: `git add -A && git -c user.email=a@b -c user.name=hermes commit -m "<milestone>"`.
5. **One milestone per session.** Do not start the next one; the next session does that.
6. Timebox: stop after ~75 minutes even if unfinished, and say so in the report.
7. No new npm dependencies, no build step. Three files stay hand-readable.

## Commands

```bash
cd /root/projects/hexforge
(python3 -m http.server 5230 >/dev/null 2>&1 &) ; sleep 1     # local server if not running
BASE=http://127.0.0.1:5230 node qa/gate.js                    # must end GATE PASSED
./deploy.sh                                                    # ships it
BASE=https://hexforge.luministudio.my node qa/gate.js         # verify production
```

Append a short entry to `NIGHT-REPORT.md` after each session:

```markdown
## 02:05 — M2 equipment
- what shipped (bullets, with real numbers)
- gate: 71/71 PASS · build 0.9.0 · deployed
- known gaps
```

---

## Starting state (v0.10.0, shipped 3 Dec 19:xx)

Accounts start empty; you create a **Beginner**, and at total level 10 choose a tier-1 path
(Witch / Knight / Ranger / Mage). The right rail already has **Character | Inventory | Shop**;
the left rail holds the nav, the character list and a mini inventory. Two class-flavoured
activities already exist: **Set Snares** (foraging, more keys) and **Patrol Road** (delve, gold,
no risk). Tier 2 (Hexbinder / Warden / Trapper / Archmage) is displayed as planned only.

**Crew (v0.10.0):** up to 4 character slots; one is the hero you play, the rest can be
assigned to any cost-free task from the **Crew** tab and produce continuously at a per-hour
rate with diminishing returns (100% / 70% / 45% for the 1st/2nd/3rd worker on the same task).
Crew accrue into the shared bank, earn 35% of the hero's xp, and are capped by the rig hours.
Taking a character back into play removes them from the crew. Do not rebuild or bypass this.

**Art pipeline (v0.11.2):** `art/art.py` generates icons via OpenRouter
(`google/gemini-3.1-flash-image`, ~RM 0.27 per image) using `art/anchor.png` as the style
reference, then crops 1408×768 → 256px WebP. 19 icons ship in `art/t_*.webp` and are wired
through `artImg(key, fallback)` in game.js. If M2/M3 need gear icons, add ids to
`art/items.json`, run `art.py batch`, `art.py crop .`, and register them in the `ART` map —
do not hand-draw emoji.

Do not rebuild any of that — extend it.

## M1 · 00:05 — Character sheet with real stats

- **Extend** the existing Character tab (do not add a second one) with attributes:
  **STR** (attack), **AGI** (speed · crit), **INT** (skill xp), **VIT** (hp).
  Derive them from `clsKey` + the three skill levels so they grow as you play.
- Class identity must show in the numbers: Witch → INT, Knight → STR/VIT, Ranger → AGI,
  Mage → balanced, **Beginner → flat baseline** (no bonuses, so the tier-1 choice feels real).
- Character tab gains: the four attributes with a one-line explanation each, plus derived
  **Attack / Defence / HP / Crit %** under the existing name / class / currency block.
- The dungeon must consume them: attack feeds `power()`, VIT reduces the wipe penalty
  (half → up to a quarter at high VIT), AGI can shave a second off the delve cycle.
- Migration: old saves get attributes computed on load.

Acceptance: gate passes; Character tab renders 4 attributes + 4 derived stats; a seeded
high-level Knight has strictly more Attack/VIT than a level-1 Witch; delve still resolves.

## M2 · 02:05 — Equipment that drops and attaches

- Three slots: **weapon · armour · charm**, stored per character.
- Dungeon floors drop gear: `tier = ceil(floor/5)`, rarity common/rare/epic, name generated
  from class + slot. Boss floors always drop.
- Equipping adds to Attack/Defence/HP and therefore to win chance. Show the delta.
- Right rail **Gear** tab: three slot cards (empty state explains how to get one) + the
  character's current totals.

Acceptance: a seeded epic weapon raises Attack by its value and the Character tab reflects it;
equipping/unequipping is persisted across reload; gate passes.

## M3 · 04:05 — Inventory + selling

- Gear that is not equipped lives in an inventory list (right rail **Bag** tab), sorted by
  tier, with rarity colour.
- Tap an item → detail card: stats, tier, sell value, EQUIP / SELL buttons.
- Selling pays gold; the row disappears.
- Cap inventory at 24 and warn when full.

Acceptance: dropped item appears in Bag with correct stats; SELL pays exactly the shown gold;
gate passes.

## M4 · 06:05 — MWI polish pass

- Sidebar rows show a thin XP bar under the skill name (level chip stays).
- Hover/tap help on attributes and the delve risk line ("bank or push").
- Mobile 390px pass: Character/Gear/Bag tabs must be reachable on the phone (either a
  segmented control above the card or a sheet); no horizontal overflow.
- Update `README.md` with the new systems and the live build number.

Acceptance: gate passes at 390px and 1280px; sidebar XP bars move as xp is gained;
`document.documentElement.scrollWidth === innerWidth` on the phone viewport.

---

## What "done" looks like in the morning

A player creates a character, picks a class, sees a stat sheet that means something, dives
Wispwood, gets a weapon drop, equips it, watches their win chance rise — all on a phone.
Anything not reached is listed honestly in `NIGHT-REPORT.md`.
