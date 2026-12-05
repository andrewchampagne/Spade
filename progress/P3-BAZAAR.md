# P3-BAZAAR: progress

The stream's living status (brief: `docs/phases/PHASE_3_BAZAAR.md`). **Start every session at the Handoff block.** Branch `p3/bazaar` from the `slice` tag, in its own worktree; dev port **5197**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Session 2 (2026-12-05). T01, T01b, T02, T03 done: the tent (3 variants), bold Motley, pleated stage skirt; tooltip, Fortune and Prism Reel overlays; the 18 icons. |
| **Last completed** | P3-BZ-T03 (`prism-reel`; sheet `artifacts/sheets/bazaar-prism.png`, snaps `artifacts/bazaar/t03-prism-*.png`). |
| **Next task** | **P3-BZ-T04, ♣ Lantern Maul** (BIBLE §7.2; brief §5): `WeaponDef` + hooks (2 hits of 26, 66-tick cycle, 1.4×1.4; stagger 0.4 s, shield break from the front; hold 0.5 s: 40-dmg slam + shockwave 3 tiles each way at 18 tiles/s for 18; air plunge 30 tiles/s; pogo 16), `view.nilSheet` clips matching Nil's core sheet, slash VFX, icon; read ARCHITECTURE §4 weapon hooks and skill `platformer-feel` first; play it on a few levels (`?weapon=maul`). Then T05 darts, T06 rapier, T07 tests. Still unseen: the Prism Reel from a real holo draw (snaps inject `store.overlay` via `import('/src/ui/store.ts')` in `--eval`). |
| **How to verify** | `npm run typecheck`, `lint`, `test` (`tests/bazaar/`), `levels:check`; `npm run dev -- --port 5197 --strictPort`; snaps `?card=JK1&gold=600`, `?card=JK2&gold=60`, `?card=JKL1&boons=loki&gold=500`; drive with `__SPADE__.teleport(x, y)` (interior tiles, x = centre, y = feet: Fortune 37.5,27; altar 33.5/41.5,27; wares 4/7/10/13/16 +.5, 18) and window keydown/keyup `KeyF` / `KeyJ`. A sure jackpot: `&seed=1&boons=hermes,iris,fujin,fafnir,achilles` (`boons=…loki,norns` hangs the snap). |
| **Gotchas** | Tilesets/backwalls: `npx tsx assets/bazaar/build.ts` (not `art:build`; Request #2); sprites: `npm run art:build`. The stall dressing rides on VFX events Motley emits (`dress.view.ts`; Requests #1, #3). Never stop 5173/5180/5190/5191. Untracked `.agents/`, `AGENTS.md` are not ours. |

## Checklist (from the brief's §5; task ids in the §6 order of work)

**Joker shop (P3-BZ-T01)**
- [x] Tent layout per BIBLE §9.1 (drop-in, wares boardwalk, Motley's stage, boon altar + cabinet, exit flap); 3 palette variants
- [x] Motley: an actor (`hazard` role, harmless) whose head swivels comedy/tragedy from `ctx.run.gold` vs the nearest price; barks on hit; 8–12 bark lines
- [x] Pedestal, altar and cabinet art; the `shop.tooltip` overlay
- [x] `fortune` overlay: 3 reels landing on the given result at 1.6 / 2.2 / 2.8 s, tease slip, fanfare or kazoo, the faces
- [x] The shop's `shop.*` / `reel.*` cues (`shop.motley`, `shop.bells`, `reel.tick|stop|tease|jackpot|dud`; core keeps `shop.buy`, `shop.kazoo`, `reel.pull`)

**Shop polish (P3-BZ-T01b, the orchestrator's review)**
- [x] Motley redrawn bold (wide belled hat that droops in tragedy, a 12×12 ink-outlined mask, lozenge doublet, counterchanged legs, marotte); the head glow cut (rim + light pool)
- [x] The brick masses become a pleated stage skirt under a plank deck and fringed valance; posters and lamp-lit alcoves over it
- [x] Layering checked: stall items (depth 52) draw behind Nil (60)
- [x] Fortune landing re-snapped: a dud and a jackpot

**Icons (P3-BZ-T02)**
- [x] 13 boon icons (24×32, card frame, CSV rank, emblem)
- [x] 5 ware icons (24×24 medallions)

**Prism Reel (P3-BZ-T03)**
- [x] `prism-reel` overlay: a single mystical reel in a floating prism (≈ 2.4 s), landing on the given weapon; the old weapon shatters into card shards (its cues `reel.prism.whisper|chime|land`, `reel.shatter` are in)

**Weapons**
- [ ] P3-BZ-T04 ♣ Lantern Maul (stagger, shield break, charged slam and shockwave, air plunge)
- [ ] P3-BZ-T05 ♦ Glasswing Darts (3-dart fan, close flick, dart bounce)
- [ ] P3-BZ-T06 ♥ Ardent Rapier (4-hit chain, lunge finisher, Ardor healing)
- [ ] P3-BZ-T07 Tests: timings, damage, pogo ≥ base on surfaces, Ardor cap 2 per level; DPS within ±15% of the Edge (sustained, single target)

**Ace sanctum**
- [x] P3-BZ-T08 symmetric layout, god-rays, fountain centre-bottom; the layout uses biome `sanctum-<suit>` and prop `fountain-basin-<suit>` by id (fallbacks: the suit biome, a generic basin), chest on a dais
- [x] P3-BZ-T09 fountain and chest art, drain animation
- [x] P3-BZ-T10 cues `sanctum.fountain.gulp` (+ choir swell) and `sanctum.fountain.sip` (wimpy slurp + deflating whistle), chest open

**Faces and sound**
- [x] P3-BZ-T11 faces `A*` (by suit) and `JK*` (Red, Black, Loki)
- [ ] P3-BZ-T12 cues `weapon.{maul,darts,rapier}.*` (and any `shop.*` / `reel.*` still missing)
- [ ] P3-BZ-T13 Gate (brief §7) passed

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | Skins for the interactables: `pedestal` (ware / altar), `fortune`, `fountain`, `chest` (a `SkinSlot` each, or a prop drawn at the cell), with state frames (item shown, sold out or taken per `tooltipFor().unavailable`, Fortune spent, fountain drained, chest open) and the item over a pedestal as a pack icon | `mechanicsView.ts` draws stone-box placeholders only; the stall art can't show by itself | Medium | Open. Workaround: Motley emits `bazaar.dress` / `bazaar.offer[.<boon>]` / `bazaar.gone` VFX; `dress.view.ts` draws sprites through `Fx.gfx.scene` |
| 2 | `art:build`: several kits per pack (`kit.ts` exporting a list) and a plank/fabric painter (`TilesetSpec.edge`/`texture` honoured; a custom backwall pattern) | The tent needs 3 canvases (a tileset each) and square stage planks, not rock | Low | Open. Workaround: `assets/bazaar/build.ts` paints `bazaar-<v>-tiles` / `-mech` in the framework formats |
| 3 | Read `ViewPack.vfx` in `src/phaser/vfx.ts` (and hand it the scene, not only `Fx`) | Pack VFX are in the schema but never registered | Medium | Open. Workaround: `dress.view.ts` calls `registerVfx` at import |
| 4 | `FortuneData.tease` (the sim's `pullFortune` already returns it) | The overlay shows reel 3 slipping past the priciest eligible boon | Low | Open. Workaround: `teaseFor()` rebuilds it from `store.hud.boons` (ignores Norns/Loki eligibility) |
| 6 | The HUD (boon row, Q/E/R slots, ware counts) and `ui/icons.ts` consumers take pack icons by id: e.g. `ViewPack.icons: Record<string, IconPix>` (`card-<boon>` 24×32, `emblem-<boon>` 16×16, `medal-<ware>` 24×24, `ware-<ware>` 14×14 in BAZAAR's `BAZAAR_ICONS`), falling back to the framework grids | The 18 icons only show in BAZAAR's overlays and stall; the HUD still draws the 12×16 placeholders | Medium | Open. Workaround: none needed in BAZAAR's own views |
| 5 | `say` as a speech bubble for barks (§9.4: pixel bubble 2.5 s), clamped on screen, e.g. `tone: 'bark'` | Motley's lines show as plain floaters; a long one near the view edge is cut off | Low | Open. Workaround: short lines; the `shop.motley` cue is the voice |
| 7 | Draw `PropDef`s placed as entities, and a `prop` key on interactables (e.g. `fountain` → `fountain-basin-<S>`) with state clips (`idle`/`drained`, `<clip>Glow` at depth 100) | The Ace sanctum's basin is a suit stream's prop (CLUBS filed the same ask); the framework draws a stone-box placeholder | Medium | Open. Workaround: BAZAAR's keeper emits `bazaar.sanctum`; `sanctum.view.ts` looks the prop up by id (`registry.prop`) and animates it, else its own basin |
| 8 | `registry.biome('sanctum-<S>')` (or the level build) falls back to the suit biome `<S>`, not `graybox`, when no pack registers the Ace skin | One `A*` layout names `sanctum-<S>`; until every suit ships a skin the sanctum would be grey | Medium | Open. Workaround: the sanctum `LevelDef.biome` is a getter asking a probe BAZAAR's view installs from the game registry (`sanctum/levels.ts`) |
| 9 | `interact.ts` plays `sanctum.fountain.gulp` / `sanctum.fountain.sip` (BIBLE §16.3's names) instead of `fountain.gulp` / `fountain.sip`, and emits a `fountain.sip` VFX at full (so a view can show the sad splash) | The ids differ from the bible; the at-full sip has no visual hook | Low | Open. Workaround: BAZAAR registers its recipes under both ids (overriding core's `fountain.*` and `sanctum.chest`) |
| 10 | Find the renderer crash after `?boons=loki` (Known bug 1): profile the table with a Loki's Joker in the deck (`JKL1` replacing a card) | The gate's `?card=JKL1` via `?boons=loki` cannot be snapped or played | High | Open. Workaround: none in BAZAAR (reach the Loki tent with `?card=JKL1` and no `boons`) |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|
| 1 | 2026-12-05 | `?boons=loki` crashes the page ("Target crashed" in the snap's Edge/SwiftShader) before `__SPADE__.ready`, on any card: repro `npm run snap -- "/?card=5H&skipShuffle&boons=loki" x.png` (5H, not a shop: BAZAAR's shop/sanctum code is not on the path; `boons=norns` alone is fine; session 2's `loki,norns` hang is this). In Node `newRun` + `grantBoon(run, streams, 'loki')` returns at once (`{loki: ['KS','JKL1']}`), so the sim's Loki swap is fine; the crash follows a Loki's Joker entering the deck (table / deck view / HUD). BAZAAR's `JK*` face paints JKL1 fine on its own (`t11-faces.png`) | framework (`src/main.ts` flag path → table) | Open: Request #10 |

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-05 | One tent grid registered as `JK1` (biome `bazaar-red`), `JK2` (`bazaar-black`) and `JK*` (`bazaar-loki`, Loki's JKL<n>): the registry tries the own id, then the template | `shop/levels.ts` |
| 2026-12-05 | Tent flow: drop-in chute → wares balcony (row 17) → stairs onto the wagon stage (Motley) → midway (altar, Fortune, altar) → exit pit; stepped big-top roof with lanterns, card garlands, harlequin canvas backwall; no enemies, seals or secret | `shop/layout.ts` |
| 2026-12-05 | Motley parries: `onHit` returns 0 (no damage, no Ardor farming), a flinch clip and a struck bark; HP reset every tick | `shop/motley.ts` |
| 2026-12-05 | Bark triggers: greeting on entry (first visit vs. owning a boon), reaching an offer he can't afford (once per offer), a purchase, Death Defiance, the Fortune verdict 0.25 s after its overlay closes, struck, dropping into the exit with nothing bought | `shop/motley.ts` |
| 2026-12-05 | Tent art painted from the `SHOP` ramps (no sample pack has a harlequin tent or a jester at our sizes), so no ART_SOURCES §3 rows | `assets/bazaar/` |
| 2026-12-05 | T01b: Motley has no additive glow (it washed out the mask); `rim` + a 3-tile light instead. Tragedy also droops his hat points, so the mood reads from the silhouette | `motleykit.ts`, `motley.ts` |
| 2026-12-05 | T01b: tent terrain = plank deck (lip, planks, scalloped fringed valance) on exposed tops, a pleated canvas skirt everywhere under it (one step above the backwall, vertical folds vs its diamonds); `bazaar-under-<v>` posters + alcoves at `SPOTS.under` (depth 43, lamp flames 100) | `build.ts`, `shopkit.ts`, `layout.ts`, `dress.view.ts` |
| 2026-12-05 | T01b: the "ware over Nil" was checked in game: items are at depth 52, Nil 60; centred on a pedestal Nil hides it (snap `t01b-layer.png`). No change | `dress.view.ts` |
| 2026-12-05 | T02: icons are pure grids in UI key letters (`icons.ts` `BAZAAR_ICONS`): boon card = ink outline, gilt frame lit top-left, `q` stock with a `p` rule, rank glyph top-left and rotated bottom-right, 16×16 emblem; medallion = ink-ringed gilt coin, `q` face, 14×14 ware. Reels and stall show bare emblems / ware art; the review sheet is `npx tsx assets/bazaar/iconsheet.ts` | `icons.ts`, `icons.view.ts`, `iconsheet.ts` |
| 2026-12-05 | T03: Prism Reel = one strip of 24 suit sigils (♠ edge, ♣ maul, ♦ darts, ♥ rapier) behind a 48×88 faceted prism (×2) with a clear window; constant speed to 1.0 s, linear slow to result + 0.3 at 2.1 s, smoothstep back at 2.4 s (`reels.ts` PRISM); shards ×2 0.6 s; auto-closes at 3.4 s (the flow dives on close); Space held = ×2; cues whisper (start, 1.0 s), chime per sigil while slowing, land + shatter at 2.4 s | `reels.ts`, `icons.ts`, `overlays.view.tsx` |
| 2026-12-05 | Fortune: F during the spin skips to the landing; on a dud reel 3 rests on the tease 2.45–2.62 s, then slips | `reels.ts`, `overlays.view.tsx` |
| 2026-12-05 | T01c (no mixels): the overlays show all pixel art at 1×. Redrawn at display size: the prism 96×176 (window 24,48 48×80, bevelled, rainbow seam 2 px), suit sigils 32×32 (rim, two-step shade, glint), the card shard 10×14, Motley's masks 30×26 (procedural, tapered chin: laughing eyes + grin + cheeks / brows + frown + tear); weapon icons and tooltip icons at 1×. Sheet `bazaar-prism.png` | `icons.ts`, `overlays.view.tsx`, `iconsheet.ts` |
| 2026-12-05 | T08: the sanctum is one 35×18 free layout (338 air; 39×22 with the bound, so the whole hall fits one view, a composed tableau): left-balcony drop-in, terraced steps (rises 3/3/2), fountain centre-bottom on the floor, chest on a one-row dais hung on two chains (a 4-tile hop from the upper steps), rose window (`:`) above it, the gate on the right balcony; registered as AC/AD/AH/AS; no secret (a rest room) | `sanctum/layout.ts`, `levels.ts` |
| 2026-12-05 | T08: an unseen keeper actor (zero hurtbox, no gravity, harmless) under the dais dresses the hall (`bazaar.sanctum`, dir = suit) and is its light (the suit's water-light, 8 tiles); a blank `bazaar-keeper` sheet so no placeholder draws | `sanctum/keeper.ts` |
| 2026-12-05 | T09: sanctum art as pure grids at 1×: a pip-shaped gilt basin on a plinth (48×32; 4 shimmer, 4 drain, dry), two hooded statues tipping urns that pour arcs into it (128×48; 4 flow, dry), the chest (24×24, pip lock; open = gold heap), an 80-px rose window and dithered god-rays (additive, breathing 6 s, motes); per-suit colours from the suit palettes; gulp → pour stops, 0.6 s drain, heart pop + gold motes; sheet `bazaar-sanctum.png` | `sanctum/art.ts`, `sanctum.view.ts`, `sanctumsheet.ts` |
| 2026-12-05 | T10: the two sips, measured offline (`src/audio/offline.ts`): gulp 3.4 s, loud −17.7 dB, three deep gulps (118→45 Hz) + F-major add-9 choir + falling/rising chime; sip 1.5 s, loud −24 dB, a thin 3.6–5.2 kHz slurp + squeak + a slide whistle 1500→420 Hz wobbling down and sputtering, no choir, no chime; drain gurgle 0.35 s after a gulp (view); chest = creak, latch, coin spill, bell. Verified in game by spying `audio.play`: full → `fountain.sip` (twice: not used up), below max → `fountain.gulp` + `sanctum.fountain.drain`, then nothing; chest → `sanctum.chest` | `sanctum/cues.ts`, `sanctum.view.ts` |
| 2026-12-05 | T11: faces in the table's card style at 1×: `A*` = the framework's bold "A" index + pip, a gilt rose-window ring (8 spokes, rays) round a 43-px pip with a gilt keyline, three fountain drops, "Sanctum"; `JK1`/`JK2`/`JK*` (landscape) = the Joker star corners, Motley's 60×52 mask (`maskRows(kind, 2)`: comedy Red, tragedy Black, split for Loki) under a three-pointed belled harlequin hat, a ruff, the name in blackletter; Loki's green darkened to `lokiCanvas[3]` for contrast. Snap `t11-faces.png` (painted via `paintFaceUpright`) | `faces.view.ts`, `icons.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-05 | T00 + T01: the tent (3 variants), Motley, stall art, tooltip and Fortune overlays, shop/reel cues; 10 tests |
| 2 | 2026-12-05 | T01b (bold Motley, stage skirt, posters, alcoves), T02 (18 icons), T03 (Prism Reel); 18 bazaar tests (248 total) |
