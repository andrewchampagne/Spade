# P3-BAZAAR: progress

The stream's living status (brief: `docs/phases/PHASE_3_BAZAAR.md`). **Start every session at the Handoff block.** Branch `p3/bazaar` from the `slice` tag, in its own worktree; dev port **5197**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | T00–T11 and T14 done. T14 (2026-12-12, the user's ask): the bright, frameless big top over a twilight fair, on branch `claude/card-shop-visual-redesign-f16080` from main 678e96d, not merged into main yet. Before it: the tent, Motley, Fortune and Prism Reel, 18 icons; the Maul, Darts and Rapier (in game their specials wait on Request #7); the Ace sanctum (COURT's hall since 2026-12-10); the `A*` / `JK*` faces. |
| **Last completed** | P3-BZ-T14 and T14b (the big top; the stall items outlined; snaps in `artifacts/shop/`, gitignored). |
| **Next task** | **P3-BZ-T12 remainder:** check BIBLE §16.3's `shop.*` / `reel.*` names against `bazaar.cues` and core's; add any missing (the weapon and sanctum cues are in). Then **P3-BZ-T13 gate** (brief §7): play `?card=JK1`, `?card=JKL1`, `?card=AS` and a holo card start to finish (buy, the Fortune, both sips); `?boons=loki` crashes the page (Known bug 2, Request #14), so reach the Loki tent with `?card=JKL1` alone and say so; weapon tests green; review sheets, icons, overlays; final Handoff. Request #15 (the dive still shows the gilt frame for ~1.3 s) is the framework's. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5197 --strictPort`. Shop: `?card=JK1&skipShuffle&gold=600`, `?card=JK2&gold=60`, `?card=JKL1&gold=500`, `&overview` for the whole canopy; drive with `__SPADE__.teleport(x, y)` (Fortune 37.5,27; altars 33.5/41.5,27; wares 4/7/10/13/16 +.5, 18) and window keydown/keyup `KeyF` / `KeyJ`. Sanctum: `?card=AS` (`&hearts=2` for the gulp). Weapons: `?weapon=maul|darts|rapier`. Sheets: `npm run art:build`, `npx tsx assets/bazaar/{weaponsheet,iconsheet,sanctumsheet}.ts`. |
| **Gotchas** | Tilesets: `npx tsx assets/bazaar/build.ts` (Request #2). The stall, big top and sanctum dressing ride on VFX events Motley and the keeper emit (`bazaar.dress`, `bazaar.sanctum`; Requests #1, #3, #11, #15); `bigtop.view.ts` hides the frame image and the `back` layer and paints the fair into CanvasTextures (~40 ms per Joker, cached). The weapons skin reads `LevelScene` privates (Request #9). Overlay art at 1× only (T01c). Colour budget 16. Known bug 1 (a graybox test timeout under load). Never stop 5173/5180/5190/5191/5199. |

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
- [x] P3-BZ-T01c (the orchestrator's review: no mixels): the overlays' pixel art redrawn at display size, shown at 1×

**Bright big top (P3-BZ-T14, the user, 2026-12-12)**
- [x] Brighter SHOP ramps and tent tiles (candy stripes, gold-lipped decks, scalloped valances), the gilt frame hidden, a radial striped canopy and candy poles, a twilight fair behind (sky, Ferris wheel, booths, balloons, fireworks, confetti per Joker)
- [x] The items on the stalls outlined (an ink ring, then a cream rim) so they read over the stripes and the sky

**Icons (P3-BZ-T02)**
- [x] 13 boon icons (24×32, card frame, CSV rank, emblem)
- [x] 5 ware icons (24×24 medallions)

**Prism Reel (P3-BZ-T03)**
- [x] `prism-reel` overlay: a single mystical reel in a floating prism (≈ 2.4 s), landing on the given weapon; the old weapon shatters into card shards (its cues `reel.prism.whisper|chime|land`, `reel.shatter` are in)

**Weapons**
- [x] P3-BZ-T04 ♣ Lantern Maul (stagger, shield break, charged slam and shockwave, air plunge)
- [x] P3-BZ-T05 ♦ Glasswing Darts (3-dart fan, close flick, dart bounce)
- [x] P3-BZ-T06 ♥ Ardent Rapier (4-hit chain, lunge finisher, Ardor healing)
- [x] P3-BZ-T07 Tests: timings, damage, pogo ≥ base on surfaces, Ardor cap 2 per level; DPS within ±15% of the Edge (sustained, single target)

**Ace sanctum**
- [x] P3-BZ-T08 symmetric layout, god-rays, fountain centre-bottom; the layout uses biome `sanctum-<suit>` and prop `fountain-basin-<suit>` by id (fallbacks: the suit biome, a generic basin), chest on a dais
- [x] P3-BZ-T09 fountain and chest art, drain animation
- [x] P3-BZ-T10 cues `sanctum.fountain.gulp` (+ choir swell) and `sanctum.fountain.sip` (wimpy slurp + deflating whistle), chest open

**Faces and sound**
- [x] P3-BZ-T11 faces `A*` (by suit) and `JK*` (Red, Black, Loki)
- [ ] P3-BZ-T12 cues `weapon.{maul,darts,rapier}.*` (and any `shop.*` / `reel.*` still missing) — the weapon cues are in (`weapons/cues.ts`, T04–T06)
- [ ] P3-BZ-T13 Gate (brief §7) passed

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | Skins for the interactables: `pedestal` (ware / altar), `fortune`, `fountain`, `chest` (a `SkinSlot` each, or a prop drawn at the cell), with state frames (item shown, sold out or taken per `tooltipFor().unavailable`, Fortune spent, fountain drained, chest open) and the item over a pedestal as a pack icon | `mechanicsView.ts` draws stone-box placeholders only; the stall art can't show by itself | Medium | Open. Workaround: Motley emits `bazaar.dress` / `bazaar.offer[.<boon>]` / `bazaar.gone` VFX; `dress.view.ts` draws sprites through `Fx.gfx.scene` |
| 2 | `art:build`: several kits per pack (`kit.ts` exporting a list) and a plank/fabric painter (`TilesetSpec.edge`/`texture` honoured; a custom backwall pattern) | The tent needs 3 canvases (a tileset each) and square stage planks, not rock | Low | Open. Workaround: `assets/bazaar/build.ts` paints `bazaar-<v>-tiles` / `-mech` in the framework formats |
| 3 | Read `ViewPack.vfx` in `src/phaser/vfx.ts` (and hand it the scene, not only `Fx`) | Pack VFX are in the schema but never registered | Medium | Open. Workaround: `dress.view.ts` calls `registerVfx` at import |
| 4 | `FortuneData.tease` (the sim's `pullFortune` already returns it) | The overlay shows reel 3 slipping past the priciest eligible boon | Low | Open. Workaround: `teaseFor()` rebuilds it from `store.hud.boons` (ignores Norns/Loki eligibility) |
| 5 | `say` as a speech bubble for barks (§9.4: pixel bubble 2.5 s), clamped on screen, e.g. `tone: 'bark'` | Motley's lines show as plain floaters; a long one near the view edge is cut off | Low | Open. Workaround: short lines; the `shop.motley` cue is the voice |
| 6 | The HUD (boon row, Q/E/R slots, ware counts) and `ui/icons.ts` consumers take pack icons by id: e.g. `ViewPack.icons: Record<string, IconPix>` (`card-<boon>` 24×32, `emblem-<boon>` 16×16, `medal-<ware>` 24×24, `ware-<ware>` 14×14 in BAZAAR's `BAZAAR_ICONS`), falling back to the framework grids | The 18 icons only show in BAZAAR's overlays and stall; the HUD still draws the 12×16 placeholders | Medium | Open. Workaround: none needed in BAZAAR's own views |
| 7 | **Weapon runtime:** `nil.ts` builds the weapon with `def.hooks.runtime(host)` when a def brings one (BAZAAR's `weapons/runtime.ts`, the same `WeaponRuntime` interface), and `PlayerInput.attackHeld` (the attack key held this tick) from `levelInput` | `combat.ts` runs neither `WeaponDef.charge` nor `SwingDef.projectiles`, and no hook runs per tick: the Maul's charge/slam/plunge/shockwave, the dart fan and bounce and the Rapier's lunge i-frames need it | **High** | Open. Workaround: the plain data plays (Maul chain/up/down/stagger/shields/pogo 16; Darts = the flick box only; Rapier complete but i-frames); `runtime.ts` is tested through `tests/bazaar/weaponHarness.ts` |
| 8 | A saved per-run counter for weapon hooks (`WeaponHookContext.run`, or `RunState.weaponCounters` saved with the run) | Ardor's hit count carries over between levels (§7.2); `counters` reset each level | Medium | Open. Workaround: `ardor.ts` keeps it per run in a WeakMap (runtime path) or one module counter (plain path: survives levels in a session, not a reload; a new run starts with the old count) |
| 9 | `NilView` / `SlashView` draw `WeaponDef.view.nilSheet` / `slashSheet` (clips `side1–3 up down` + `charge slam lunge`), and show `state.weapon.ext` (darts, waves) | Both always draw the Edge (`nil`, `fx-slash-edge`) | Medium | Open. Workaround: `weapons/weapons.view.ts` hooks the scene from the `nil.carddust` VFX and swaps Nil's texture / draws its own slashes each frame, reading `LevelScene` privates (`d.sim`, `nil`, `slash`) |
| 10 | `SwingDef.staggerTicks` (or `HitInfo.staggerTicks`) | The Maul staggers 0.4 s (§7.2); `knockbackFor` gives every stagger `COMBAT.staggerTicks` (10) × size | Low | Open |
| 11 | Draw `PropDef`s placed as entities, and a `prop` key on interactables (e.g. `fountain` → `fountain-basin-<S>`) with state clips (`idle`/`drained`, `<clip>Glow` at depth 100) | The Ace sanctum's basin is a suit stream's prop (CLUBS filed the same ask); the framework draws a stone-box placeholder | Medium | Open. Workaround: BAZAAR's keeper emits `bazaar.sanctum`; `sanctum.view.ts` looks the prop up by id (`registry.prop`) and animates it, else its own basin |
| 12 | `registry.biome('sanctum-<S>')` (or the level build) falls back to the suit biome `<S>`, not `graybox`, when no pack registers the Ace skin | One `A*` layout names `sanctum-<S>`; until every suit ships a skin the sanctum would be grey | Medium | Open. Workaround: the sanctum `LevelDef.biome` is a getter asking a probe BAZAAR's view installs from the game registry (`sanctum/levels.ts`) |
| 13 | `interact.ts` plays `sanctum.fountain.gulp` / `sanctum.fountain.sip` (BIBLE §16.3's names) instead of `fountain.gulp` / `fountain.sip`, and emits a `fountain.sip` VFX at full (so a view can show the sad splash) | The ids differ from the bible; the at-full sip has no visual hook | Low | Open. Workaround: BAZAAR registers its recipes under both ids (overriding core's `fountain.*` and `sanctum.chest`) |
| 14 | Find the renderer crash after `?boons=loki` (Known bug 2): profile the table with a Loki's Joker in the deck (`JKL1` replacing a card) | The gate's `?card=JKL1` via `?boons=loki` cannot be snapped or played | High | Open. Workaround: none in BAZAAR (reach the Loki tent with `?card=JKL1` and no `boons`) |
| 15 | A create-time dressing hook for pack views, e.g. `registerLevelDress(biome, (scene, sim) => void)` that `LevelScene.create` runs before the dive's `captureLevel` | The big top installs on Motley's first `bazaar.dress` VFX, which reaches the view only after the sim steps: the dive's captured frame and the 0.3 s dissolve still show the gilt frame and the bare tent | Medium | Open. Workaround: the tent's backwall frames are a twilight repeat, so the gap reads as dusk |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|
| 1 | 2026-12-05 | `tests/unit/level.test.ts` "passes every graybox" times out (30 s) in about 1 of 3 full `npm test` runs while other sessions load the machine; alone it passes in seconds | framework test (not BAZAAR's) | Open: for Phase 4 (raise its timeout) |
| 2 | 2026-12-05 | `?boons=loki` crashes the page ("Target crashed" in the snap's Edge/SwiftShader) before `__SPADE__.ready`, on any card: repro `npm run snap -- "/?card=5H&skipShuffle&boons=loki" x.png` (5H, not a shop: BAZAAR's shop/sanctum code is not on the path; `boons=norns` alone is fine; session 2's `loki,norns` hang is this). In Node `newRun` + `grantBoon(run, streams, 'loki')` returns at once (`{loki: ['KS','JKL1']}`), so the sim's Loki swap is fine; the crash follows a Loki's Joker entering the deck (table / deck view / HUD). BAZAAR's `JK*` face paints JKL1 fine on its own (`t11-faces.png`) | framework (`src/main.ts` flag path → table) | Open: Request #14 |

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
| 2026-12-05 | T04–T06: weapon boxes ×1.6 the bible's (as the Edge's grew in P2-T16, the user's "bigger swings"): Maul 1.4² → 2.4×2.25 tiles, flick 1.0 → 1.6, thrust 1.8×0.5 → 2.9×0.8 | `weapons/*.ts` |
| 2026-12-05 | T04 Maul: cycle 66 → 80 ticks (startup 12, active 8, recovery 60), 26 a hit (DPS band); hit-stop 18; slam 40 (startup 6, active 6, recovery 54, box 2.5×2.1 tiles); hold 60 ticks from the press. A side swing still held at the end of its startup becomes the charge (taps lose nothing; early release replays the swing); down swings never charge (a pogo stays a pogo). The wave starts 0.6 tiles out, runs 3 tiles (head ≤ 3.6 tiles), stops at walls and drops, skips targets the slam hit; plunge 30 tiles/s (the controller caps falls at 26: the rest moved in `post`) | `maul.ts`, `runtime.ts` |
| 2026-12-05 | T04 art: weapon clips are Nil's own core frames with the Edge's blade lifted out and the weapon drawn along the blade's grip→tip ray at build time (`assets/bazaar/nilkit.ts`); the 16-colour budget leaves only Nil's colours (iron = blade, haft = lining, glass = ember); the Maul head (9×8) is kept inside the 32×40 frame | `nilkit.ts` |
| 2026-12-05 | T04–T06: icons `weapon-maul|darts|rapier` live in `weapons/icons.ts` (not `icons.ts`, which the side builder edits) | `weapons/icons.ts` |
| 2026-12-05 | T05 Darts: dart 6 → 4, flick 9 → 11 (DPS band); the darts leave at the end of the 3-tick startup; any hittable within 1.2 tiles of Nil's front gets the flick; a dart stops in walls, hits one target; the bounce counts hittables and spikes (not plain ground) within 3 tiles below the feet when the dart lands, once a throw; Nil falls almost as fast as the darts fly, so a falling throw that hits below nearly always bounces | `darts.ts`, `runtime.ts` |
| 2026-12-05 | T06 Rapier: hit 4 (the lunge) cycle 24 → 36 (startup 4, active 14 = 0.12 s, recovery 18; DPS band); the lunge passes through every enemy (5 i-frames kept topped up while it moves: Hittables carry no size); thrusts at the hip where Nil holds the blade (−20…−6 px, then −14…0); Ardor counts landed (unblocked) hits, seals and dummies included; at the level cap or full hearts it waits full and heals on the next hit that can use it | `rapier.ts`, `ardor.ts` |
| 2026-12-05 | T07: DPS = damage per sim tick ×120 over the side chain mashed at one target (hit-stop left out: it freezes the sim for every weapon alike); the Darts are measured both thrown (all three darts strike at ≤ 5 tiles) and flicked; the Maul's hold-and-slam loop counts the 60-tick hold. All within +9% / −3% of the Edge; no Edge number changed | `tests/bazaar/weapons.test.ts` |
| 2026-12-05 | T01c (no mixels): the overlays show all pixel art at 1×. Redrawn at display size: the prism 96×176 (window 24,48 48×80, bevelled, rainbow seam 2 px), suit sigils 32×32 (rim, two-step shade, glint), the card shard 10×14, Motley's masks 30×26 (procedural, tapered chin: laughing eyes + grin + cheeks / brows + frown + tear); weapon icons and tooltip icons at 1×. Sheet `bazaar-prism.png` | `icons.ts`, `overlays.view.tsx`, `iconsheet.ts` |
| 2026-12-05 | T08: the sanctum is one 35×18 free layout (338 air; 39×22 with the bound, so the whole hall fits one view, a composed tableau): left-balcony drop-in, terraced steps (rises 3/3/2), fountain centre-bottom on the floor, chest on a one-row dais hung on two chains (a 4-tile hop from the upper steps), rose window (`:`) above it, the gate on the right balcony; registered as AC/AD/AH/AS; no secret (a rest room) | `sanctum/layout.ts`, `levels.ts` |
| 2026-12-05 | T08: an unseen keeper actor (zero hurtbox, no gravity, harmless) under the dais dresses the hall (`bazaar.sanctum`, dir = suit) and is its light (the suit's water-light, 8 tiles); a blank `bazaar-keeper` sheet so no placeholder draws | `sanctum/keeper.ts` |
| 2026-12-05 | T09: sanctum art as pure grids at 1×: a pip-shaped gilt basin on a plinth (48×32; 4 shimmer, 4 drain, dry), two hooded statues tipping urns that pour arcs into it (128×48; 4 flow, dry), the chest (24×24, pip lock; open = gold heap), an 80-px rose window and dithered god-rays (additive, breathing 6 s, motes); per-suit colours from the suit palettes; gulp → pour stops, 0.6 s drain, heart pop + gold motes; sheet `bazaar-sanctum.png` | `sanctum/art.ts`, `sanctum.view.ts`, `sanctumsheet.ts` |
| 2026-12-05 | T10: the two sips, measured offline (`src/audio/offline.ts`): gulp 3.4 s, loud −17.7 dB, three deep gulps (118→45 Hz) + F-major add-9 choir + falling/rising chime; sip 1.5 s, loud −24 dB, a thin 3.6–5.2 kHz slurp + squeak + a slide whistle 1500→420 Hz wobbling down and sputtering, no choir, no chime; drain gurgle 0.35 s after a gulp (view); chest = creak, latch, coin spill, bell. Verified in game by spying `audio.play`: full → `fountain.sip` (twice: not used up), below max → `fountain.gulp` + `sanctum.fountain.drain`, then nothing; chest → `sanctum.chest` | `sanctum/cues.ts`, `sanctum.view.ts` |
| 2026-12-05 | T11: faces in the table's card style at 1×: `A*` = the framework's bold "A" index + pip, a gilt rose-window ring (8 spokes, rays) round a 43-px pip with a gilt keyline, three fountain drops, "Sanctum"; `JK1`/`JK2`/`JK*` (landscape) = the Joker star corners, Motley's 60×52 mask (`maskRows(kind, 2)`: comedy Red, tragedy Black, split for Loki) under a three-pointed belled harlequin hat, a ruff, the name in blackletter; Loki's green darkened to `lokiCanvas[3]` for contrast. Snap `t11-faces.png` (painted via `paintFaceUpright`) | `faces.view.ts`, `icons.ts` |
| 2026-12-10 | The Ace halls (the user: "can you alter the aces room so they are truly magnificent? you can use a lot of similar textures that are in some of the later cards or the cards that are the king/queen/jack. make them truly beautiful"; "can you also update the statues so they look better"): the sanctum prefers COURT's hall biome `court-sanctum-<s>`, then `sanctum-<S>`, then the suit; the keeper sends `court.arena.install` on its first tick and every 240 ticks; under the hall, `sanctum.view.ts` leaves the rose, rays and motes to COURT's room; the statues are now winged, veiled water-bearers with halos and gilt amphorae on carved pip plinths (128×64; the pour lands as before) | `sanctum/{levels,keeper,art}.ts`, `sanctum.view.ts` |
| 2026-12-12 | T14, the big top (the user: "can you redo the card shop so it looks a little more brightly colored and whimsical, and also get rid of the card boarder, and give it a more interesting background"; this changes the 12-04 lock that the shop keeps the gilt frame): SHOP ramps brightened (a canvas per Joker: red, violet night, green; gold trim; party colours; darkness 0.5 → 0.18); tent tiles = 8-px candy stripes, gold-lipped plank decks, scalloped accent valances (teal, pink, violet) with pom-poms; once dressed the frame image and backwall layer hide, the frame cells draw as a canvas band and the tent runs 3 tiles past the card; a radial candy-striped canopy from an apex above the card, two candy poles; behind, a twilight fair painted at runtime and cached per Joker: the sky (Red a sunset and crescent, Black moonlit with a smiling full moon, Loki an aurora), far tents and hills, a turning Ferris wheel with chasing bulbs, booths and carousels with blinking lights, 9 balloons, fireworks and confetti (off with reduced motion); parallax 0.03–0.18. Loki's face title back to `lokiCanvas[1]` (the green brightened) | `palettes.ts`, `assets/bazaar/build.ts`, `shopkit.ts`, `bigtop.view.ts`, `bigtop/`, `shop/biomes.ts`, `faces.view.ts` |
| 2026-12-12 | T14b (the user: "can you make the items have outlines so theyre easier to see?"): every ware and boon emblem on a stall draws with a 1-px ink ring (8-neighbour) and a rounded cream rim (4-neighbour) outside it, +2 px a side, built at runtime (`outlined()`); the overlays' icons are unchanged | `dress.view.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-05 | T00 + T01: the tent (3 variants), Motley, stall art, tooltip and Fortune overlays, shop/reel cues; 10 tests |
| 2 | 2026-12-05 | T01b (bold Motley, stage skirt, posters, alcoves), T02 (18 icons), T03 (Prism Reel); 18 bazaar tests (248 total) |
| 3 | 2026-12-05 | T04–T07: the three weapons (defs, BAZAAR's weapon runtime, Nil's clips, slash skin, cues, icons), 23 weapon tests (271 total); Requests #7–#10 |
| 4 | 2026-12-05 | Session 3's side builder (in `Spade_v2-bazaar-b`, branch `claude/bazaar-sanctum`, in parallel with the weapons): T01c (overlay art at 1×), T08–T10 (the Ace sanctum: layout, keeper, basin, statues, chest, god-rays, the two sips), T11 (`A*` / `JK*` faces); Known bug 2 (`?boons=loki` crash) and Request #14. Merged into `p3/bazaar` by the orchestrator |
| 5 | 2026-12-12 | T14 (the user's ask, on `claude/card-shop-visual-redesign-f16080` from main 678e96d): the bright, frameless big top and its twilight fair; the frameless shop written into the bible, CLAUDE.md and three skills; Request #15 |
