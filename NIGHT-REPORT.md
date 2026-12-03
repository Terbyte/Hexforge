# HEXFORGE — night build, 4 Dec 2026

Sessions run 00:05 / 02:05 / 04:05 / 06:05 MYT, status at 08:00.
Each session appends below.

## 00:55 — M1 character sheet with real stats
- **Attributes are derived, not decorative.** STR/AGI/INT/VIT come from the three skill
  levels (`STR 4+1.6·delve+0.4·forage`, AGI `4+1.2·forage+0.6·delve`, INT `4+1.8·alch+0.3·forage`,
  VIT `4+1.1·delve+0.4·alch`), then the class multiplies them: Knight +35% STR / +30% VIT,
  Witch +35% INT / −10% STR, Ranger +35% AGI, Mage +10% to all, **Beginner ×1.0 flat**.
- **Derived:** Attack = STR·1.9 + AGI·0.8, Defence = VIT·1.2 + AGI·0.4, HP = 24 + VIT·3.2,
  Crit = 5 + AGI·0.35 (21.8% at AGI 48). Right-rail Character tab shows the
  four attributes with a one-line meaning each, then Attack/Defence/HP/Crit, then a
  line naming the class shape ("Knight shapes your stats: +35% STR, −5% AGI, −15% INT, +30% VIT").
- **The dungeon consumes them.** `power()` is now Attack × class power (close to the old
  curve: a 24/14/30 Knight reads pw 231 where the old flat formula gave 195 at the same levels).
  VIT sets the wipe keep: 50% of the carried pile at VIT 6, sliding to 75% (a quarter lost)
  at VIT 102+ — the delve panel states the live % ("a wipe costs you 37%"). AGI shaves the
  delve cycle 1s per 40 AGI (max 3s) and the Descend row shows the real seconds.
- **Migration:** `load()` computes attrs/stats for every character, and `blankChar` seeds them;
  saves with no `clsKey` still migrate to the right class (proved in the gate).
- gate: **105/105 PASS** · build **0.15.0** · deployed to production, re-verified there
  (BASE=https://hexforge.luministudio.my → GATE PASSED)
- new gate checks: 4 attributes render · 4 derived stats render · explanations present ·
  old save migrates · class identity in numbers · levelled Knight (atk 231 / vit 55)
  beats a level-1 Witch (atk 14 / vit 6) · phone 0px overflow · high-VIT wipe keeps 67/100.
- known gaps: the character *sheet* modal (crew tiles) still shows no attributes; attributes
  are recomputed on xp gain only (fine — they are pure functions of class + skill levels);
  the pre-existing "wipe keeps half" check could rarely race a 12% boss-floor win, so it now
  retries in a fresh save instead of failing the build.

## 02:05 — M2 equipment
- **Three slots per character** (`weapon · armour · charm`), stored on the char object as
  `gear` plus a `bag` array. Old saves get empty slots on load (gate proves a pre-M2 save
  opens with 3 empty cards and no console error).
- **Drops:** every boss floor always drops; plain floors drop at **30%**. `tier = ceil(floor/5)`
  (floor 5 → T1, floor 7 → T2 — both observed in the gate). Rarity common 70 / rare 24 / epic 6
  on plain floors, and 40 / 40 / 20 on bosses. Item value = base × rarity multiplier
  (1.0 / 1.65 / 2.60) × a ±10% roll, base `3+3.4·tier` attack, `2.4+2.8·tier` defence,
  `7+7.5·tier` hp. Names come from the class (Knight "Bastion Blade"/"Ironhide", Witch
  "Hexwood Wand"/"Hexweave Robe", …).
- **Stats:** weapon attack lands *after* the class multiplier, so the printed number is
  exactly what the Attack line gains — a seeded epic +40 weapon moved the sheet 231 → 271 in
  the gate. Armour adds Defence, charm adds HP; win chance is recomputed from `power()` and
  the Gear tab prints the delta (floor 10: 57% with the weapon, **+4% from gear**). Defeat
  never strips gear — only the unbanked pile.
- **Gear tab** in the right rail (Character | **Gear** | Inventory): totals strip, win-chance
  line, three slot cards with rarity colouring, per-card UNEQUIP, and the bag list with EQUIP.
  Empty cards say how gear arrives ("every boss floor drops one"). Equip/unequip both survive
  a reload (tested twice in the gate).
- gate: **120/120 PASS** · build **0.16.0** · deployed, and re-verified on production
  (BASE=https://hexforge.luministudio.my → GATE PASSED).
- new gate checks (15): 3 empty slots + empty-state copy · epic weapon = +40 Attack · Character
  tab names the bonus · Gear tab lists item/stat · win-chance delta shown · Gear totals match
  the sheet · drop waits in bag · EQUIP moves exactly its value (231 → 249 for +18) · equip
  survives reload · unequip survives reload · phone 0px overflow · boss floor always drops ·
  drop visible in Gear tab · tier follows depth.
- known gaps: no sell value / Bag tab yet (that is M3) and the bag is capped at 40 silently;
  gear uses glyph tiles (⚔ 🛡 ✦) rather than generated art — the art pipeline wants RM 0.27
  per icon and M2 did not need it; the pre-existing "winning climbs the floor" check was
  racing speed ×50 (a read always landed right after the wipe) so it now polls the panel and
  restarts the run instead of sampling once.

## 04:05 — M3 bag + selling
- **Bag tab** added to the right rail (Character | Gear | **Bag** | Inventory). It lists every
  unequipped piece for the active character, **sorted by tier (deepest first), then rarity,
  then stat value**, with the rarity colour on the row border, glyph and rarity word.
- **Item detail:** tapping a row opens a card with the slot glyph, name, rarity · tier · slot,
  `+N Attack/Defence/HP`, a comparison to what is equipped in that slot ("+22 over your
  Ironsworn" / "nothing equipped in this slot"), the **sell value**, and **EQUIP / SELL n 🪙**.
  Tapping the row again (or ✕) closes it; equipping from the detail closes it too.
- **Selling pays gold** `round(statValue × (1.5 + 0.5·tier) × (0.9 + 0.1·rarityMult))`, so a
  T2 rare +18 blade fetched 48, a T3 epic +40 fetched 139 in the gate. Gold lands immediately,
  the row disappears, and the sale survives a reload (gate proves gold 0 → 139 → reload → 139).
- **Cap 24** (was a silent 40, never reached in play): the Bag header shows `n / 24` plus a
  fill bar that turns red, and at 24 a warning banner appears. A won boss floor with a full bag
  no longer drops silently — the hint reads "Bag full (24/24) — sell gear in the Bag tab" and the
  bag stays at 24 (gate proves this by playing a floor-5 boss at ×50).
- Gear tab keeps a 3-row bag preview (still one-tap EQUIP) and links to the Bag tab for the rest.
- gate: **136/136 PASS** (16 new) · build **0.17.0** · deployed, and re-verified on production
  (BASE=https://hexforge.luministudio.my → GATE PASSED).
- new gate checks: bag lists every loose item · tier sort T3→T2→T1 · rarity colour on the row ·
  `n / 24` counter · tap opens detail · detail states stats/tier/rarity · sell value shown ·
  EQUIP+SELL present · SELL pays exactly the shown gold · sold row disappears · sale survives a
  reload · EQUIP from the bag applies the item (+18) · empty bag says how gear drops · phone bag
  tab 0px overflow · 24/24 warning · full bag refuses a boss drop.
- known gaps: no sort/filter toggle (fixed order only), no bulk "sell all commons", and the
  detail card is inline rather than a bottom sheet — the M4 mobile pass may want a sheet. Gear
  still uses glyph tiles, not generated art (unchanged from M2).

## 06:19 — M4 MWI polish pass
- **Sidebar XP bars.** Each skill row is now a two-line tab: name on top, a 3px track under it,
  the `LV n` chip still on the right. Fill = `xp / xpNeed(lvl)` (112px track on desktop, 58px in
  the phone strip); the row's native tooltip reads `Foraging · LV 1 · 28 / 45 xp`. Proved moving:
  a seeded 5/45 (11.1%) bar read **62.2% (28/45)** after two forage cycles, and a run that
  levelled mid-test still counted as progress (bar resets to 0 at LV 2 — the check compares
  level + fill, not fill alone).
- **Help on the numbers.** Four attribute rows carry the real formula in `data-tip`
  (`Attack = STR×1.9 + AGI×0.8`, `HP = 24 + VIT×3.2`, the 50→75% wipe keep), plus `?` chips on
  the *Attributes* and *Derived* headers. The **Unbanked** row's `?` explains bank-or-push with
  the live cost interpolated from VIT ("a wipe costs you 50% … VIT at 6 keeps 50%"). One floating
  node, delegated listeners, so it survives every panel re-render: hover on a mouse, tap on a
  phone (second tap closes, tap elsewhere closes, Esc closes, scroll closes). Two bugs were found
  and fixed by playing it: touch fires synthetic mouseover/mouseout around a tap (filtered by
  `pointerType`), and a modal closing under a still pointer fired a mouseover that popped a tip
  unasked (mouseover is now ignored unless the pointer actually moved), so creating a hero no
  longer opens the INT tooltip by itself.
- **390px pass.** At ≤780px the right rail now takes `order:-1`, so hero card + the four rail
  tabs sit directly under the crew strip instead of below the whole activity panel. Measured at
  load: all four tabs on one row at **y=175**, each inside the viewport, `scrollWidth ===
  innerWidth === 390`, and every tab switch 0px overflow. The tab strip sticks to the top of the
  card while it scrolls. Skill tabs keep their bars in the strip (58px track).
- **README.md** written (4.9 KB): loop, every system with its formula, the three-column layout,
  the phone rule, file map, save format, develop/deploy commands, build 0.18.0.
- gate: **158/158 PASS** locally and re-run on production (BASE=https://hexforge.luministudio.my
  → GATE PASSED) · build **0.18.0** · deployed three times, the last one after the final fix.
- new gate checks (22, 136 → 158): 3 thin bars render · seeded fill exact to 0.1% · tooltip states level+xp ·
  bar grows with play · 4/4 attribute rows carry help · 2 header chips · hover opens the STR tip ·
  tip stays in the viewport · tip closes on leave · delve risk chip exists · risk tip quotes the
  real % · click opens it · 4 rail tabs on screen at 390 · one row · each tab switches the card ·
  `scrollWidth === innerWidth` · phone strip keeps the bars · touch tap opens the tip · second tap
  closes it · no phantom tip after a modal closes · README content · production build stamp.
- known gaps: `README.md` is not reachable on the custom domain (hexforge.luministudio.my answers
  unknown paths with the app shell — it is served on the *.pages.dev deploy URL, and the build
  stamp check covers production instead); the tip is a popover, not a bottom sheet, so on a phone
  it can cover the two rows above the one tapped; the Bag detail card is still inline rather than
  a sheet; gear still uses glyph tiles, not generated art; tier-2 classes remain planned.
