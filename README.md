# HEXFORGE

A browser idle RPG in the shape of Milky Way Idle: one hero, a crew of workers, and a den
that keeps producing while you sleep. No build step, no framework, no account — three hand-
readable files plus assets.

**Live:** https://hexforge.luministudio.my · **Build:** 0.18.0 · **Offline:** installable PWA

---

## The loop

1. **Name a hero.** One per account, starts as a **Beginner**. Pick a path at total level 10.
2. **Run an action.** Foraging, Alchemy or Combat — each completes in a few seconds and pays
   herbs, potions or dungeon loot.
3. **Level a skill to LV 2** and it unlocks for your crew; crew work the same tasks for a
   per-hour rate while you are away.
4. **Delve.** Keys drop while foraging. Descend floor by floor for gold, sigils and gear, or
   **bank** the pile before a wipe takes it.
5. **Gear up.** Boss floors always drop a piece; equip it and the win chance moves immediately.

## Systems

**Skills & levels** — Foraging, Alchemy, Combat. XP need is `45 · lvl^1.62`. Each skill row in
the left sidebar carries a **thin XP bar** under its name plus the level chip, so progress is
visible without opening the panel; hovering the row states `level · xp / need`.

**Attributes** — **STR** (attack), **AGI** (speed · crit), **INT** (skill xp), **VIT** (hp ·
keeps more loot on a wipe). They are derived from the class and the three skill levels, then
multiplied by the class: Knight +35% STR / +30% VIT, Witch +35% INT, Ranger +35% AGI, Mage
+10% to all, **Beginner flat**. Derived stats: `Attack = STR·1.9 + AGI·0.8`,
`Defence = VIT·1.2 + AGI·0.4`, `HP = 24 + VIT·3.2`, `Crit = 5 + AGI·0.35`.
Every attribute row and the Attributes / Derived headers carry a **“?” help chip** — hover on a
desktop, tap on a phone.

**Classes & paths** — Beginner → Witch / Knight / Ranger / Mage at total level 10 (permanent).
Tier 2 (Hexbinder, Warden, Trapper, Archmage) is displayed as planned only.

**Crew** — up to 15 workers, hired with names of their own. Assign any unlocked, cost-free task
and each worker produces continuously at an hourly rate with diminishing returns (100% / 70% /
45% for the 1st / 2nd / 3rd worker on the same task). Crew earn 35% of the hero's xp into the
same character skill, pay into the shared bank, and are capped by the rig hours.

**Rig & offline** — the rig sells hours of automated production; offline is capped at **8h at
60%** efficiency and reports what it earned before the first tick replays it.

**Dungeon** — the Wispwood. `winChance` is Attack vs enemy HP; a wipe ends the run and keeps
50–75% of the unbanked pile depending on VIT. The Unbanked row states the live cost
(“a wipe costs you 37%”) and its **“?” chip explains bank-or-push**.

**Gear** — three slots per character: **weapon · armour · charm**. `tier = ceil(floor / 5)`;
rarity common / rare / epic. Boss floors always drop, plain floors 30%. Right rail **Gear** tab
shows the three slots, the totals and the win-chance delta.

**Bag** — every loose piece, sorted by tier then rarity then stat, capped at **24** with a
warning. Tap a row for stats, a comparison with what is equipped, the sell value and
**EQUIP / SELL**; selling pays gold immediately and survives a reload.

**Contracts** — rotating objectives that pay sigils, the shop currency.

## Layout

- **Left:** crew roster, skill nav (with XP bars), den nav, contracts.
- **Centre:** the active action panel, material/currency counts, hints.
- **Right:** hero card + **Character · Gear · Bag · Inventory** tabs.
- **Phone (≤780px):** the hero card and the rail tabs move to the top of the column, directly
  under the crew strip, so Character / Gear / Bag are one swipe away; the nav becomes a
  scrollable strip. Target viewport **390×844**, `scrollWidth === innerWidth`.

## Files

```
index.html   markup, modals, shell
style.css    all styling ("occult terminal" theme)
game.js      state, saves, actions, dungeon, gear, rendering
sw.js        service worker; bump CACHE with the build
art/         generated icons (art.py via OpenRouter) + items.json
qa/gate.js   Playwright gate — 150 checks; the definition of "not broken"
```

## Save

One `localStorage` key, `hexforge-v1`. Everything (characters, skills, gear, bag, gold, sigils,
run state) lives in it; migrations run on load. **Settings ⚙** (the gear button) offers a speed
toggle, resource grants, a time jump and a reset — a playtest build, not a shipped economy.

## Develop & ship

```bash
python3 -m http.server 5230
BASE=http://127.0.0.1:5230 node qa/gate.js   # must end GATE PASSED
./deploy.sh                                   # Cloudflare Pages
BASE=https://hexforge.luministudio.my node qa/gate.js
```

Bump the version in three places together — `BUILD` in `game.js`, both `?v=` strings in
`index.html` — then `CACHE` in `sw.js`.
