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
