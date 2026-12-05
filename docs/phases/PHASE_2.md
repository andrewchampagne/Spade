# Phase 2: core vertical slice (the brief)

**One Max session, likely 2–3 parts.** Branch **`p2/slice`**, made from `main` after Phase 1's merge (`P1-T10`); the user asked for branches. The user may stop at about 60% context: keep `PROGRESS.md`'s Handoff current after every task.

**Goal.** The game's spine, playable and pretty: the card table, one real level (**4♣ "The Ambush"**), Nil with the full move kit, the Edge, one real enemy (**the Lantern Monk**), every boon, the objective kit, the flow from shuffle to discard, the HUD, audio, and the tools. Every other card plays as a graybox through the fallbacks, so Phase 3's eight streams can work in parallel on a frozen framework.

**The order rule (master plan): a playable 4♣ with Nil and the Monk by the end of part 1.** The table port comes after the level.

**Fun first (BIBLE §1.2).** The user's Phase 1 note: "fun to play … simple, visually pleasing visuals … mechanics simple and smooth". After T05, T06 and T09, *play it for a few minutes* and fix what feels off before moving on.

## 1. Read first (≈ 115 KB; open schema files and `docs/BIOME_KIT.md` when a task needs them)
1. `CLAUDE.md`, then `PROGRESS.md`'s Handoff.
2. This brief.
3. `ARCHITECTURE.md` (all; it is your build plan) and `DESIGN_BIBLE.md` (all; skim §12–§15 content tables, read §0–§8 closely).
4. Skills when you reach their area: `platformer-feel` (T03–T06), `spade-pixel-art` (T05, T09), `card-level-authoring` (T03, T09), `boss-design` (T12 test boss), `card-table-physics` (T11), `spade-playtest` (always).
5. Port sources: the demo `C:\dev\Spade`, v1 `D:\ProductionLevelProducts\Spade\src` (read-only; ARCH §13 lists every file).

## 2. Rules for this phase
- After every task: checks green (`npm run typecheck`, `lint`, `test`, plus `levels:check` once it exists) → tick it in `PROGRESS.md` → rewrite the Handoff → commit on `p2/slice` (`P2-Tnn: …`).
- **The schemas and ARCHITECTURE may change** until the `slice` tag (T17). Log each change in `PROGRESS.md` decisions. After the tag they freeze.
- Numbers go in `src/sim/tuning.ts` (or the content file), each citing its BIBLE §. Once in code, the code owns them.
- Look at every snap, sheet and preview you make (hard rule 4).
- **Art comes from the user's sample packs** (`assets/source/`, inventory and suggested uses in `docs/ART_SOURCES.md`): take influence and use. Remap and edit what fits (the Pixel Fantasy Caves tiles and layers for ♣, Gothicvania effects and hits), and redraw at our sizes what doesn't (Nil, the Monk), with the packs as reference (ARCH §8). Pixel Fantasy Caves is cleared (the user, 2026-12-04); the Forest and Glacial Mountains packs (backdrops) need credit lines (ART_SOURCES §4).

## 3. Tasks

### Part 1: a playable 4♣

**P2-T01 · App shell.**
Work: `index.html` stack (three canvas, Phaser canvas, `#ui`); `src/core/{loop,input,events,rng}.ts` ported from the demo; the scaler (exists); the Preact root at 640×360 scaled by `transform`; `src/debug/flags.ts` (all flags in ARCH §10, parsed and typed; unknown flags warn); `window.__SPADE__` skeleton; `src/game/flow.ts` with the FSM states (ARCH §4.1) as stubs. Phaser boots asleep (ARCH §3); verify `game.loop.sleep()` + `game.step()` drive one frame, else take the fallback and log it.
Done: blank stage at ×2/×3 with crisp pixels; `?card=4C` parsed; loop ticks at 120 Hz (a debug overlay shows tick and fps); checks green.

**P2-T02 · Sim core.**
Work: `src/sim/cards.ts` (parse CardIds, `CardInfo`), `src/sim/deck/` (port: build, riffle GSR, wash, holo roll 20%, Norns, Loki with `JKL<n>`, Void order), `src/sim/run.ts` (`RunState` factory, gold/heal helpers, tier), `src/sim/boons.ts` (the 13 `BoonDef`s with prices, ids, `fujin`, from BIBLE §8.2; the CSV text read at build time or copied verbatim), `src/sim/wares.ts`, `src/sim/shop.ts` (altar roll, eligibility, stock, buy, Fool's Fortune result-first, Prism Reel result; BIBLE §7.3, §9), `src/sim/tuning.ts`, `src/sim/save.ts` (exists), economy helpers.
Done: unit tests ported (deck, rng) + new (tiers at n = 1/18/19/36/37/54, Norns order and exclusions, Loki keeps 54, holo ≈ 20% over 10k seeds, boon prices average exactly 200, Fool's Fortune price computed). Green.

**P2-T03 · Platformer sim, level builder, validator.**
Work: port `controller.ts`, `collide.ts`, `tilemap.ts` (feel constants unchanged; ARCH §13); `src/sim/level/build.ts` and `pips.ts` from the demo's `src/levels/` (ARCH §5.3: size, frame, nooks, glyphs → `TileMap`, 47-blob masks, backwall mask, pip spots); the **graybox generator** (`test: true` levels, ARCH §4.3); `src/content/registry.ts` + `packs.ts` + the `core` pack, using `src/content/roster.ts` for unregistered ids; `src/sim/level/validate.ts` ported from the demo's macro validator and `tools/levels-check.ts` around it (ARCH §5.4); `tools/levels-preview.ts` (ARCH §5.5).
Done: controller unit tests (jump apex ≈ 4.2 tiles, coyote, buffer, determinism hash); builder tests (sizes for every kind, nooks clear, entity cell convention); `levels:check` passes every graybox (all 54 + RULES + Void; budget and setup checks skipped for `test` levels) and fails a deliberately broken fixture; a graybox preview PNG opened.

**P2-T04 · Phaser LevelScene.**
Work: `src/phaser/LevelScene.ts` per ARCH §4.2 and §7.3: tile layers from `BuiltLevel` (flat-colour placeholder atlas), the frame, camera (BIBLE §3.2), parallax stubs, the light layer (darkness + dithered pools, MULTIPLY), actor sprites by uid with interpolate-then-snap; Nil as a placeholder box; the `level` mode of the loop; `?overview`, `?hitboxes`.
Done: `?card=4C` (graybox) is playable as a box: run, jump, fall, camera follows, frame visible, 60 fps. Snap opened.

**P2-T05 · Nil.**
Work: Nil's sprite sheet (BIBLE §2.1, `spade-pixel-art`; drawn at 32×40 with the sample packs as reference, `docs/ART_SOURCES.md` §2): idle, run, jump/apex/fall, land, double jump, dash, Edge attacks (side ×3, up, down), hurt, death, drop-in, interact, drink, cast Q/E/R. `art:build` and `art:sheet` built here (ARCH §8). Move kit: run, jump, coyote, buffer, corner correction, drop-through, double jump (Iris flag), dash (Fūjin flag), pogo; hurt, i-frames, knockback, hearts, hazards + last-safe-ground respawn, death (shatter); the drop-in from the top-left nook.
Done: sheet PNG reviewed against the pixel-art checklist (silhouette at 1×: hooded, masked, scarf, blade); `?card=4C&boons=iris,fujin` plays every move; **play it 5 minutes and tune what feels off**.

**P2-T06 · Combat.**
Work: the weapon runtime driven by `WeaponDef` (+ hooks); the Edge (BIBLE §7.2); up/down attacks; pogo off enemies and surfaces; attack buffering; the damage pipeline (BIBLE §7.1); hit-stop by skipping ticks, trauma shake, white flash, knockback and stagger by size; slash VFX; a training dummy entity.
Done: unit tests (chain timing 34 ticks, chain reset 0.35 s, damage pipeline order and rounding, one hit per target per swing, pogo ≥ base on surfaces); hitting the dummy feels punchy (hit-stop + shake + spark + sound placeholder).

**P2-T07 · Enemy framework and the Lantern Monk.**
Work: `src/sim/level/actors.ts` (brains per `src/schema/actor.ts`, integrate/collide, aware/lose-interest, contact damage, tier HP, knockback, death + gold), projectiles, the placeholder enemy per role (fallback), the shared boss state machine skeleton, light events (ARCH §4.2), **`tests/helpers/actor.ts`** (a fake `ActorContext`, a run-N-ticks harness and a state hash: the streams' enemy tests use it); **the Lantern Monk in full** (BIBLE §13.6) in `src/content/core/` (CLUBS polishes it later), with its sprite sheet and light-orb pool.
Done: Monk unit tests (72-tick windup with a glint event, interrupt resets cooldown to 1.2 s, keeps 5–8 tiles, determinism); in a graybox the Monk lobs, the orb lights the dark, you can pogo its hood; sheet reviewed.

**P2-T08 · Objective kit.**
Work: seals (1 hit, pogo surface, gold), the exit (sealed → open; "The way is open"; the seal arrow at ≤ 2), arena lock + waves + spawn glow + gates, Pip-Bearer, nest, rising threat (all four suits, placeholder visuals), urns, breakable walls, one-ways. **Every movement mechanic the four biomes need, so streams only skin them** (BIBLE §12): bounce, updraft/thermal, crumble/dissolve (per-biome timing), light-bridge + glowbloom, vines, ropes, gust zones, and the God's gravity flip. The `ActorContext` extras (`setTile`, `flipGravity`, `run`) and the `hazard` role. **Interactables on F** (ARCH §4.3): `pedestal`, `fortune`, `fountain` (both sips), `chest`, `tablet`, with plain visuals.
Done: unit tests per piece (arena waves sequence, nest cap and cadence, pursuit recedes after the last seal, bearer drops its seal, rope swing and gust push, gravity flip, fountain at full is not consumed); every graybox clears with `__SPADE__.clearLevel()` and by hand on a few.

**P2-T09 · ♣ biome kit v1 and 4♣ "The Ambush" (the slice level).**
Work: `src/content/core/` holds the slice's ♣ kit until CLUBS takes it over: 47-blob ♣ tileset and cave layers from the sample packs (Pixel Fantasy Caves, Gothicvania caverns) remapped to `CLUBS`, or painted from its ramps, 3 parallax layers + foreground roots, edge decor, lanterns and glowblooms, spores, darkness 0.75 with light pools; Glowmite as a second ♣ enemy if time allows (otherwise placeholders fill the wave). Author `4C.ts` (19×28 interior; T16.3 made it free-form) per `card-level-authoring`: drop-in, a root-shaft descent, glowbloom bridge taught safely, the ambush arena (2 waves: crawlers then the Monk), 4 seals, a secret, the exit.
Done: `levels:check 4C` green; preview and in-game snaps opened and judged "full, not floaty", dark but readable; **4♣ is playable start to finish with Nil, the Edge and the Monk.** Commit, then tell the user it is ready to try at `?card=4C` (a quick, non-blocking feel check). **End of part 1.**

### Part 2: the spine around it

**P2-T10 · Boons.**
Work: all 13 wired (BIBLE §8.2): passives into `MoveMods` and the damage bucket; Loki and Norns on buy; Achilles, Heracles; **Q Valkyrie, E Zeus (cursor target), R Ra** with VFX and cast anims; cooldowns into the HUD store; Excommunicate hook (seal a boon for N ticks).
Done: unit tests per boon (values and edge rules); `?boons=valkyrie,zeus,ra` plays all three on 4♣; Ra skips when nothing is alive.

**P2-T11 · Table port.**
Work: per ARCH §13 and `card-table-physics`: TableScene, props (**no Altar, no Wardrobe**), cards (v1's deckMesh), physics (+ v1's allocation skip), spill (v1's), director, portal; v1's pixel post at 640×360; **pixel card faces** 126×176 (indices, pips, holo shimmer), the Midnight back; the RULES card (floats on with `?fresh`); the Dealer silhouette (eyes only, no dialogue); TablePrompt with the brush sweep in pixel fonts.
Done: riffle, wash, gather, draw-flip feel like the demo (compare side by side); `cardPhysics` tests ported and green; snap opened at ×2.

**P2-T12 · Flow.**
Work: the whole FSM (ARCH §4.1): reveal → (holo → a plain Prism Reel overlay) → miniature → dive → dissolve → camera ease → play → clear tally → pull-out → discard (face shows the miniature) → auto-reveal; death → summary → gather → table; the Void transition stub (4 face-down cards) and Void/God graybox arenas with the **test boss**; Space-hold ×3; RULES tutorial as a graybox with 2 seals and no death.
Done: a seeded run plays card after card through gray levels to the Void stub and the test bosses; death returns to the table; e2e-able via `__SPADE__`.

**P2-T13 · HUD and UI kit.**
Work: the store (ARCH §4.4), the overlay registry with plain fallbacks (§4.5), HUD per BIBLE §17.2 (hearts, gold, badge, tier, n/54, objective chip, seal arrow, boss bar, Q/E/R slots with sweeps, potions, weapon, boons), banner, toasts, floaters, pause and settings, run summary; fonts at native sizes.
Done: HUD snap at ×2 and ×3 crisp, nothing overlaps at 640×360; pause/settings work; summary shows real run stats.

**P2-T14 · Audio.**
Work: `src/audio/` per ARCH §9: engine and buses, `api.ts`, registry with family fallback, the demo's card cues, a synth for the slice's cues (player, Edge, Monk, seal, last seal, exit, gate, UI), the sequencer, a **≈ 60 s ♣ theme sketch** with a combat layer that fades in near aware enemies, the fountain gulp and sip as a proof of the two sips.
Done: every action in 4♣ makes a sound; the theme loops cleanly; ducking on kills works; the volume settings work.

**P2-T15 · Tools and e2e.**
Work: `remap`, `snap`, the `sim:economy` stub (structure ready for Phase 4), `palette:sheet` (exists); the e2e smoke (boot → shuffle → draw → dive → `clearLevel()` → discard → next card).
Done: every script in `package.json` works or prints a clear "Phase 4" notice; `npm run e2e` green on 5190.

**P2-T16 · The user's playtest gate.**
Work: send the user a short note: how to run it (`npm run dev`, http://127.0.0.1:5190), what to try (the table, `?card=4C`, `?boons=…`, a seeded run), and ask about **feel** (movement, combat, pogo, dash), **look** (Nil, 4♣, the pixel table) and **flow**; 60 fps. Each fix the user asks for becomes P2-T16.1, .2 … until they sign off.
Done: the user's sign-off recorded in `PROGRESS.md` (decisions + session log).

**P2-T16.3 · Free-form levels, card themes, rolled spawns** (the user, 2026-12-04: "i dont like how the layout is bounded by a card"; "i still want the deck of cards feel"; ORIGINAL_PROMPT §9).
Work (BIBLE §5, ARCH §5): `LevelDef.layout` `'free'` for numbers, J/Q/K and Aces; `'card'` (the gilt frame, unchanged) for the shop, Void, God and RULES, as the user asked. Free: any grid in its size bucket, a dark 2-tile bound, `S`/`E` (the index gate), seals spread (pip spots gone), `LevelDef.shape`; `mob` slots and `'mob'` waves rolled at build (run seed + card id); `levels:check` (buckets, spread, shapes, rolls over seeds 1–32, mob share), `levels:preview --seed`; free graybox, miniature, camera; 4♣ reshaped free-form. Supersedes T03/T09's card sizes, nooks and pip spots.
Done: checks, `levels:check`, `e2e` green; `src/table/` untouched; docs and briefs updated; the user plays the new 4♣.

**P2-T17 · Phase 3 handoff.**
Work: freeze the framework (ARCH §2.2 lists the contract files; T16.3's layouts and mob roll included); make sure every stream folder exists (`src/content/<stream>/`, `assets/<stream>/`, `tests/<stream>/`, each with `index.ts` exporting an empty `ContentPack` that registers cleanly); create `progress/P3-<STREAM>.md` for all eight from one template (Handoff block, checklist from the stream brief, Requests table, Known bugs, session log); update `PROGRESS.md` (Phase 3 in progress, streams table) and `docs/KICKOFFS.md`; merge `p2/slice` into `main` with `--no-ff`; **`git tag slice`** on `main`.
Done: checks + `levels:check` + `e2e` green on `main`; tag exists; Handoff names Phase 3 (the eight kickoffs).

## 4. Phase 2 gate
- T01–T17 ticked; checks, `levels:check`, `e2e` green.
- Snaps reviewed: the table, 4♣, Nil's sheet, the Monk's sheet, the HUD.
- The user signed off (T16). `main` holds the merge and the `slice` tag.

**Then stop.** Phase 3's streams start in new conversations (`docs/KICKOFFS.md`).
