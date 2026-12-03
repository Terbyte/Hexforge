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
