# P3-BAZAAR: progress

The stream's living status (brief: `docs/phases/PHASE_3_BAZAAR.md`). **Start every session at the Handoff block.** Branch `p3/bazaar` from the `slice` tag, in its own worktree; dev port **5197**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Session 3 (2026-12-05) wrapped: T04 Maul, T05 Darts, T06 Rapier, T07 weapon tests done (23 weapon tests). In game the chains, up/down, stagger, shields, pogo, lunge and Ardor play now; the Maul's charge/slam/shockwave and the dart fan/bounce wait on Request #7 (tested through the harness). |
| **Last completed** | P3-BZ-T07: `tests/bazaar/weapons.test.ts`. DPS (sim ticks, data / measured): Edge 35.3 / 35.8; Maul 39.0 / 39.0 (+9%); Darts throw 37.9 / 38.0 (+6%), flick 34.7 / 34.8 (−3%); Rapier 38.9 / 39.1 (+9%); Maul slam loop 38.1 / 37.8 (+6%). Pogo ≥ 18 off dummies and spikes for all four; cues resolve. |
| **Next task** | **P3-BZ-T08 Ace sanctum layout** (brief §5), unless the side builder in `Spade_v2-bazaar-b` (branch `claude/bazaar-sanctum`) owns T08–T11: ask the orchestrator first. If it does, next is T12's remainder (any `shop.*`/`reel.*` cue still missing; the weapon cues are in) and T13's gate. Phase 4 needs Requests #7 and #9 to show the specials in game. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5197 --strictPort`; frame-exact swing snaps: `artifacts/bazaar/snapswing.sh <weapon> <card> <out.png> <ticks>` (freeze, dummy 2 tiles ahead, press, step). Sheets: `npm run art:build`, `npm run art:sheet -- bazaar-nil-<w>`, `npx tsx assets/bazaar/weaponsheet.ts`. |
| **Gotchas** | In game the specials don't run until Request #7 (hooks.runtime + attackHeld); the skin (Request #9) hooks the scene from `nil.carddust`. Colour budget 16: weapon clips use Nil's colours only. Tilesets: `npx tsx assets/bazaar/build.ts`. Never stop 5173/5180/5190/5191/5199. Untracked `.agents/`, `AGENTS.md` are not ours. Side builder in `Spade_v2-bazaar-b` edits `icons.ts`/`overlays.view.tsx`: keep out. |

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
- [x] P3-BZ-T04 ♣ Lantern Maul (stagger, shield break, charged slam and shockwave, air plunge)
- [x] P3-BZ-T05 ♦ Glasswing Darts (3-dart fan, close flick, dart bounce)
- [x] P3-BZ-T06 ♥ Ardent Rapier (4-hit chain, lunge finisher, Ardor healing)
- [x] P3-BZ-T07 Tests: timings, damage, pogo ≥ base on surfaces, Ardor cap 2 per level; DPS within ±15% of the Edge (sustained, single target)

**Ace sanctum**
- [ ] P3-BZ-T08 symmetric layout, god-rays, fountain centre-bottom; the layout uses biome `sanctum-<suit>` and prop `fountain-basin-<suit>` by id (fallbacks: the suit biome, a generic basin), chest on a dais
- [ ] P3-BZ-T09 fountain and chest art, drain animation
- [ ] P3-BZ-T10 cues `sanctum.fountain.gulp` (+ choir swell) and `sanctum.fountain.sip` (wimpy slurp + deflating whistle), chest open

**Faces and sound**
- [ ] P3-BZ-T11 faces `A*` (by suit) and `JK*` (Red, Black, Loki)
- [ ] P3-BZ-T12 cues `weapon.{maul,darts,rapier}.*` (and any `shop.*` / `reel.*` still missing) — the weapon cues are in (`weapons/cues.ts`, T04–T06)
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
| 7 | **Weapon runtime:** `nil.ts` builds the weapon with `def.hooks.runtime(host)` when a def brings one (BAZAAR's `weapons/runtime.ts`, the same `WeaponRuntime` interface), and `PlayerInput.attackHeld` (the attack key held this tick) from `levelInput` | `combat.ts` runs neither `WeaponDef.charge` nor `SwingDef.projectiles`, and no hook runs per tick: the Maul's charge/slam/plunge/shockwave, the dart fan and bounce and the Rapier's lunge i-frames need it | **High** | Open. Workaround: the plain data plays (Maul chain/up/down/stagger/shields/pogo 16; Darts = the flick box only; Rapier complete but i-frames); `runtime.ts` is tested through `tests/bazaar/weaponHarness.ts` |
| 8 | A saved per-run counter for weapon hooks (`WeaponHookContext.run`, or `RunState.weaponCounters` saved with the run) | Ardor's hit count carries over between levels (§7.2); `counters` reset each level | Medium | Open. Workaround: `ardor.ts` keeps it per run in a WeakMap (runtime path) or one module counter (plain path: survives levels in a session, not a reload; a new run starts with the old count) |
| 9 | `NilView` / `SlashView` draw `WeaponDef.view.nilSheet` / `slashSheet` (clips `side1–3 up down` + `charge slam lunge`), and show `state.weapon.ext` (darts, waves) | Both always draw the Edge (`nil`, `fx-slash-edge`) | Medium | Open. Workaround: `weapons/weapons.view.ts` hooks the scene from the `nil.carddust` VFX and swaps Nil's texture / draws its own slashes each frame, reading `LevelScene` privates (`d.sim`, `nil`, `slash`) |
| 10 | `SwingDef.staggerTicks` (or `HitInfo.staggerTicks`) | The Maul staggers 0.4 s (§7.2); `knockbackFor` gives every stagger `COMBAT.staggerTicks` (10) × size | Low | Open |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|
| 1 | 2026-12-05 | `tests/unit/level.test.ts` "passes every graybox" times out (30 s) in about 1 of 3 full `npm test` runs while other sessions load the machine; alone it passes in seconds | framework test (not BAZAAR's) | Open: for Phase 4 (raise its timeout) |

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

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-05 | T00 + T01: the tent (3 variants), Motley, stall art, tooltip and Fortune overlays, shop/reel cues; 10 tests |
| 2 | 2026-12-05 | T01b (bold Motley, stage skirt, posters, alcoves), T02 (18 icons), T03 (Prism Reel); 18 bazaar tests (248 total) |
| 3 | 2026-12-05 | T04–T07: the three weapons (defs, BAZAAR's weapon runtime, Nil's clips, slash skin, cues, icons), 23 weapon tests (271 total); Requests #7–#10 |
