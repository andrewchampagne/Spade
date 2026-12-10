# P3-DIAMONDS: progress

The stream's living status (brief: `docs/phases/PHASE_3_DIAMONDS.md`). **Start every session at the Handoff block.** Branch `p3/diamonds` from the `slice` tag, in its own worktree; dev port **5193**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Session 5 done (2026-12-07; the user: "finish up diamonds (including the enemies) and commit to main once finished", and the chunks). ♦ is complete but for the user's play-throughs: T31 the chunks, T28 every knight and the crewman human, T29 the Brigand, T12 props and skins, T22 smoke, T23 gate. Merged into `main` (`--no-ff`, the user's OK) in `.claude/worktrees/diamond-stream-level-design-89cc89`. |
| **Last completed** | T23: the gate (all but the play-throughs), e2e 5/5, levels:check 59/59, 489 tests; the merge into `main`. Before it: T29 the Brigand (a8e8a83), T28 part 5 the Ballista's crewman (41c20df), T12 part 4 the skins (c6c6745). |
| **Next task** | The user plays 2♦–10♦ (`?card=<n>D&seed=<s>&skipShuffle`) and reports. Then, in Phase 4, the view reads the ♦ skins/props/petals (CLUBS #2, #10; ours #1, #13) and the Requests list. Nothing in the stream is open but those. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run levels:preview -- <id> --seed n`; dev: launch entry `spade-diamonds` (5193) serves this worktree; `?card=2D&seed=1&skipShuffle&overview`; `npm run snap -- "<url>" <out.png> --size 1920x1080 --wait 4500`. |
| **Gotchas** | ONE subagent at a time, effort **xhigh**; light playtesting. Builders work in this worktree and commit with a pathspec (`git commit -m … -- <paths>`), never `-a`. Framework frozen except the user's asks (log Requests). Walkers can't climb a step: keep shared floors flat (T31). Never stop 5173/5180/5186–5190; never push. |

## Checklist (from the brief's §5)

**Biome kit**
- [x] 47-blob tileset from your ramps (readable top edge, darker interior), backwall, the level's dark bound (deep rock or darkness, never gilt) read against it
- [x] 3–4 parallax layers + foreground silhouettes (≈ 1.3× scroll), fogged toward your fog colour
- [x] Edge decor, ≥ 6 prop types (the named ones plus your own), ambient particles, background life (BIOME_KIT §3): decor top/bottom/side, 21 `weald-*` props (T12), banners sway; `particles: ['petals']` (drawn once the view renders the preset: Request #1)
- [x] Light setup (darkness, light colours, pools) per BIBLE §12.4
- [x] Skins (`BiomeDef.skins`, BIOME_KIT §2) for the framework pieces and every mechanic: vines, swinging ropes, pendulum axes (a `hazard` actor), brambles (spike skin), blood bog (`diamonds-skins`, T12 part 4; the view reads them in Phase 4: CLUBS Request #2)
- [x] Hazard actor: the `pendulum` axe (BIOME_KIT §4)
- [x] Rank-7 threat visuals: Wildfire, from below; nest pod; Pip-Bearer seal-carrier look (`diamonds-threat` / `-nest` / `-bearer`, T12 part 4; read in Phase 4: CLUBS Request #2)

**Enemies**
- [x] Squire (crawler, rank 2; buckler blocks the first hit)
- [x] War Hawk (flitter, 3)
- [x] Longbow Archer (ranged, 4)
- [x] Ballista (sentinel, 5; bolts become ledges via `ctx.setTile`)
- [x] Shieldbearer (warden, 6)
- [x] Lancer Knight (brute, 8)
- [x] Knight-Errant (elite, 10)
- [x] Brigand (crawler M, the user's "another human character"; T29)
- [x] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

**Levels**
- [x] Theme table in your progress file, before 2D: per rank its name, `shape`, landmark and signature feature; the shape rules hold on paper
- [x] 2D (layout; play-through pending)
- [x] 3D (layout; play-through pending)
- [x] 4D (layout; play-through pending)
- [x] 5D (layout; play-through pending)
- [x] 6D (layout; play-through pending)
- [x] 7D (layout; play-through pending: the Wildfire is not in `levels:check`)
- [x] 8D (layout; play-through pending)
- [x] 9D (layout; play-through pending)
- [x] 10D (layout; play-through pending)
- [ ] Each: `levels:check` green (bucket, seals, spread, shapes, rolled threat, mob share, base-kit reach), previews opened at 3 seeds (`levels:preview <id> --seed n`), played start to finish within its target time at 2 seeds (`?card=<id>&seed=n`)

- [x] Ace sanctum skin (brief §5): `sanctum-D` + `fountain-basin-D` (picked by BAZAAR's `A*` layout, not on this branch)
- [ ] Gate (brief §7) passed: everything but "each level played start to finish" (light playtesting: the user plays them). levels:check 59/59, previews and snaps reviewed, 8 enemies tested and reviewed (the 7 + the Brigand), checks green, Requests 1–16 listed, final Handoff (T23)

## Plan (session 2; tasks after T10)

| Task | What | Who |
|---|---|---|
| T11a | Per-spawn variant kit (`enemies/variant.ts`) + test | session |
| T11 ✓ | Biome kit `D`: tileset + mech (vines, brambles, bog, logs), backwall, 3 parallax layers + fg thorns, light, decor, torches (the `lantern` skin), snapped on 2♦ | session |
| T12 | Props for every `weald-*` id the levels place, skins for the Phase-4 slots, bearer / Wildfire / nest sheets | session |
| T13 ✓ | `pendulum` hazard actor (brain, art, tests) | session |
| T14–T16 ✓ | Squire, War Hawk, Longbow Archer, each with its variants | builder F1 (merged) |
| T17–T19 ✓ | Ballista, Shieldbearer, Lancer Knight, each with its variants | builder F2 (merged) |
| T20 ✓ | Knight-Errant (elite, one look) | builder F3 (merged) |
| T21 ✓ | Ace sanctum skin `sanctum-D` + `fountain-basin-D` | session |
| T22 | Previews (3 seeds: done 2026-12-06, contact sheets `artifacts/diamonds/previews/contact-*.png`) and play-throughs (2 seeds) of 2♦–10♦; polish | session + builder |
| T23 | Gate | session |

## Plan (session 3; the user, 2026-12-07)

The user: "can you finish diamonds? make sure to look at clubs to see how visuals/maps were upgraded, since some things may need to be changed. also choose a nice cool looking background"; "try to use no more than one subagent (subagents run on extra high) and dont focus too much on playtesting, i can do that".

| Task | What | Who |
|---|---|---|
| T26a ✓ | View pack skeleton: `index.view.ts` imports `enemies/fx.view.ts` (builder G) and `weald.view.ts` (the session) | session |
| T24 ✓ | Background: a new hand-painted dusk (a blood moon, a castle on its crag with banners, forest planes, mist) and open skies (`:`) wherever a level is out of doors | session |
| T25 ✓ | Maps, CLUBS' T24 rules: 7♦–10♦ re-cut for combat (flat-floored rooms the camera holds, ladders `H` for any climb over one jump, locked mini-rooms with waves, passages ≥ 5 high, the gate outside every lock); 2♦–6♦ checked against them | session |
| T26 | (Squire, Longbow Archer, War Hawk, the pendulum's effects done) The seven enemies (and the pendulum) re-animated on `assets/core/animkit.ts` (more frames, anticipation, follow-through, same sim timing) with attack effects in `enemies/fx.view.ts` | builder G, one at a time |
| T12 | Props (`assets/diamonds/propkit.ts`, one sheet each, registered in `props.ts`; 8 of 21 drawn) and skins, Wildfire, nest, bearer sheets | session |
| T22 | Smoke checks only; the user plays | session |
| T23 | Gate | session |

## Plan (session 4; the user, 2026-12-07)

The user (verbatim in the Handoff): finish ♦; knights more human; another human character; a weird human in ♣; every visual that needs it updated; ♦ faster than ♣ ("more fast paced action ... reflect that in combat"), and more open ("fighting multiple enemies at once ... an open epic layout").

| Task | What | Who |
|---|---|---|
| T27 ✓ | The Weald's tempo: `warband.ts` (aware ranges, attack tokens, dropping off ledges to Nil), every brain faster (closing, cooldowns, recoveries; windups unchanged) | session |
| T30 ✓ | Open, epic re-cut of 2♦–10♦: battlefields under the sky, warbands at once, few ladders; setups and 7 shapes kept (2♦–7♦ bf301c6, 8♦–10♦ after) | session |
| T28 | Knights more human (+ the Ballista's crew, the fallen-knight prop); folds in T26's rest. The Squire ✓ (1d9d29b), the Shieldbearer ✓ (part 2); the Lancer Knight, Knight-Errant, Ballista crew, fallen knight to do | builders, one at a time |
| T29 | The Brigand: a new ♦ human (crawler, M): brain, art, effects, cues, tests, roster row | builder |
| T12 | Props (13 more) and skins, Wildfire, nest, bearer sheets | session or builder |
| T22 / T23 | Smoke checks (the user plays); gate | session |
| P3-CL-T25 | ♣ the Tallow Pilgrim, the weird human (on `p3/clubs`, its progress file) | builder H1 |

## Plan (session 5; the user, 2026-12-07)

The user: "finish up diamonds (including the enemies) and commit to main once finished. also theres an issue where there are chunks in the diamond cards where there are random blocks placed around that dont go anywhere or block enemies from moving freely, try to fix this".

| Task | What | Who |
|---|---|---|
| T31 ✓ | The chunks: floating and stray solids out (2♦ canopy crowns and the knight's helm, 3♦ parapet bits, 4♦ bough tip, 8♦ the floating wall top), floor stubs out (6♦ stumps → log rafts over the bog, 8♦ posts, well, cart), cramped lanes opened; Request #12 applied (no backwall behind a glyph in open air) | session |
| T28 ✓ | Lancer Knight (fbc9717), Knight-Errant (6d6e9c3), the Ballista's crewman (41c20df) made human, each with effects | builders K2, L1 |
| T12 | 13 props ✓, the fallen knight redrawn ✓; skins, Wildfire / nest / bearer sheets ✓ | session |
| T29 ✓ | The Brigand (crawler, M; a8e8a83): `cutthroat` (the crossing dash) and `footpad` (the hop-smash); Request #16 | builder L1 |
| T22 ✓ / T23 ✓ | Smoke: `e2e` 5/5, all nine levels loaded in game at seed 3 (`artifacts/diamonds/t22/montage.png`); gate (all but the play-throughs, which the user does); merge into `main` (the user: "commit to main once finished") | session |

## Variant table (T11a; the user's ask; one def per enemy, its variants drawn as extra clips in its sheet)

The variant is fixed at spawn (`variantOf`: the prop `variant`, else a hash of the run seed, spawn cell and id). Same role, size, hitbox, HP and threat; a different look and a different twist. Starting values: the builders tune and log them.

| Enemy | Variant (base first) | Look | Function |
|---|---|---|---|
| Squire | `sword` | azure tabard, round buckler, arming sword | jab after 0.45 s, reach ≈ 1 tile |
| | `spear` | gold tabard, a spear with a crimson pennant | thrust after 0.55 s, reach ≈ 1.75 tiles; patrols 1.7 |
| War Hawk | `hawk` | rust-brown plumage, gold eye | 0.6 s shadow + screech → 14 tiles/s dive → 1 s climb |
| | `falcon` | pale steel-grey plumage, azure hood | 0.5 s tell → 17 tiles/s dive, skims 3 tiles low, then a 1.2 s climb |
| Longbow Archer | `longbow` | maroon hood, yew longbow | draw 0.6 s → an arcing 3-arrow volley (light: a swing cuts them) |
| | `crossbow` | steel kettle helm, crossbow | aim 0.75 s → one flat, fast heavy bolt (no arc; can't be cut: jump or crouch) |
| | `fire` | ember-red cloak, a burning arrow | draw 0.75 s → one arcing fire arrow: an ember light where it lands; a one-way plank it hits burns 2 s |
| Ballista | `ballista` | oak frame, one bolt; its crewman bare-headed in a linen gambeson, a crimson hood (T28) | crank 1.0 s → a bolt at 20 tiles/s; it sticks in a wall 3 s as a ledge |
| | `repeater` | iron-bound black frame, twin rack; its crewman in an ochre gambeson under a kettle hat (T28) | crank 1.2 s → two bolts 0.25 s apart, the second a tile higher (a two-step stair, 2 s each) |
| Shieldbearer | `tower` | azure tower shield, gold lozenge | advances 1.2; shield bash after 0.6 s (1 heart, a shove) |
| | `pike` | crimson kite shield, a pike | advances 1.0; a pike thrust over the shield after 0.6 s, reach ≈ 2.5 tiles |
| Lancer Knight | `lancer` | azure caparison, white plume | lance charge after 0.8 s → 11 tiles/s ≤ 14 tiles, heavy; a wall embeds the lance 1 s |
| | `jouster` | crimson-and-gold barding, gold plume | charge ≤ 9 tiles at 12 tiles/s, then wheels (a 0.45 s glint) and charges back once |
| Knight-Errant | (one) | the Elite stays unique | bible row |
| Brigand (T29, crawler M) | `cutthroat` | dark brown hood, a stolen crimson tabard torn at the hem, twin reversed knives, bare forearms | crouch 0.5 s → a low rush at 16 tiles/s that runs through Nil's mark and 2.5 tiles past (≤ 8; walls and ledge ends stop it) → a skid, his back to Nil, turning at 0.25 s (recover 0.55 s): he ends up behind you; a jump clears the knee-high slash |
| | `footpad` | crimson hood, dark leather jerkin with a rope belt, an iron-studded oak cudgel | crouch 0.55 s → a rush at 12 tiles/s that pulls up 1.2 tiles short → a hop onto Nil's mark and a low shockwave ±1.4 tiles (6 ticks) → the cudgel wrenched from the dirt (recover 0.7 s); jump the smash |

## Theme table (P3-DI-T01; BIBLE §5.5, §6.1; each row's name, landmark and signature go in the level's `notes`)

| Rank | Name | `shape` | Setup (§6.1) and new role | Landmark | Signature feature (kit, used freshly) | Plan: grid ≈, air ≈, route |
|---|---|---|---|---|---|---|
| 2 | **The Squires' Road** | `gallery` | Pilgrim's Path; Squire (crawler) | The fallen knight under the royal banner on the far bank (T31: was a stone knight lying across the road) | **Vines**: one down the hollow way's east wall (a safe climb out, seal 1 on its floor), then one over a bramble ditch (mild stakes) | 48×18, ~415; west → east; 2 seals; 4 crawler slots (4) |
| 3 | **The Falconer's Tower** | `tower` | The Ascent; War Hawk (flitter) | The ruined falconers' tower, its mews perches and broken roof open to the dusk | **Vines up the tower's face** between window ledges while hawks circle in the open air; the hollow core is the chute down to the gate | 32×36, ~560; up the west face past 3 seals, over the battlements, down the core; 3 crawler + 2 flitter + 1 either (≈ 7.25) |
| 4 | **The Archers' Glade** | `hollow` | The Ambush (one seal, 2 waves); Longbow Archer (ranged) | The great dead oak in the glade's middle, archery butts round its roots | **Swinging ropes** from the oak's boughs: first to a high alcove's seal (safe), then out of the locked glade | 44×30, ~600; down into the glade by its ledges; the floor seal locks it |
| 5 | **The Headsman's Stair** | `terraces` | Trapwork; Ballista (sentinel) | The keep's broken stair down the cliff to the headsman's block | **Pendulum axes** over the stair's landings (the gauntlet's rhythm), brambles in its breaks, the blood bog at its foot | 64×40, ~800; NW → SE down the stair; 5 seals |
| 6 | **The King's Chase** | `loop` | The Hunt (3 of 6 seals on fleeing bearers); Shieldbearer (warden) | The royal hunting lodge under the king's banner | **The blood bog** splits the chase: log one-ways and vines cross it, so a fleeing bearer can be cut off | 66×36, ~900; a ring round the lodge, back near the start |
| 7 | **The Burning Ravine** (T25 re-cut) | `shaft` | The Pursuit: Wildfire from below (1.1 tiles/s; held still while a terrace is locked) | The hermit's cliff chapel at the ravine's lip | **Terraces stacked up the ravine, ladders zig-zagging up its clefts**, the fire rising behind; two terraces are mini-room locks (a seal, two waves) | 36×48, 1096; floor (seal 1 wakes the fire) → camp (lock) → broken bridge → archers' terrace (lock) → the lip; 13 slots (≈ 20.75) |
| 8 | **The Breached Bailey** (T25; was The Curtain Wall) | `hollow` | The Siege as one long `enter` lock (4 trickling waves); Lancer Knight (brute) | The gatehouse over the postern court, the castle's Ballista on the hoarding | **One open bailey** the camera holds (52×18): the scaffolds and the hoarding, two tiers 4 apart, four ladders; the well and the cart stop the Lancer's lance | 80×26, 1500; the siege camp → the breach (the lock) → the postern court; 15 slots (≈ 24.75) |
| 9 | **The Tourney Causeway** (T25; was The Drowned Lists, `islands`) | `gallery` | The Nest (every seal a nest); each list a mini-room lock on its middle nest | The royal stand, its two boxes and the king's banner | **Super flat**: one causeway through three lists open to the dusk (the tilt rail on its end posts · the stand's tiers and the king's Ballista · no ledges at all), low lit arches between | 96×20, 1373; tilt yard → royal stand → melee ground → the gate; 15 slots (27) |
| 10 | **The Champion's Lists** (T25 re-cut) | `hub` | The Crucible (3 `seal` locks, the last against the Knight-Errant) | The Champion's List under the open sky, the champions' banners | **Three kinds of trial room** on one floor: the WIDE Lancers' List, the TALL Heralds' Tower (locked from its top tier), the OPEN Champion's List; pendulum axes in the arches between; the gate in its own alcove | 96×28, 1607; landing → the three lists → the alcove; 14 slots (≈ 29.75) |

Shapes since T25: 7 kinds over 2–10 (`gallery` 2 and 9, `hollow` 4 and 8, never consecutive); rank 3 is a `tower` (§6.1 asks shaft or tower). Each level's roles are introduced at its rank or below. Threat sums are sketches; each level's `levels:check` roll owns them.

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | The view renders the `petals` particle preset (crimson petals falling, `foliage`/`roseGold` tints); today `biomeView` draws only `spores` | BIBLE §12.4 ("falling crimson petals"); `D` lists `particles: ['petals']` | Medium | Open |
| 2 | Backdrop `import` keeps semi-transparent source pixels (or a `shafts` overlay kind), so the Forest pack's light layers (`Layer_0004_Lights`, `Layer_0007_Lights`) can be the rose-gold shafts | §12.4's "rose-gold shafts of light"; the 1-bit composite drops them | Low | Open |
| 3 | The credits name Eder Muniz, *Free Pixel Art Forest* (the ♦ sanctum's far, mid and near layers; the Weald's own planes are painted new since T24) | Its licence requires credit (`assets/source/README.md`) | High | Open |
| 4 | Packs register VFX (as CLUBS #10) | A real ground shadow for the War Hawk's tell (now `nil.dust` puffs), buckler splinters (now `urn.break` + `hit.clang`), `enemy.<id>.death` bursts | Medium | Open |
| 5 | Shots face their velocity (a frame by octant from vx/vy, or a `ProjectileSpec` flag) | Arcing arrows and an aimed-down bolt stay horizontal in flight | Low–Medium | Open |
| 6 | Per-variant glow and light in `ActorView` (e.g. keyed by an anim suffix) | The fire archer's torch light is brain-emitted `light` events today | Low | Open |
| 7 | The view draws `ActorView.rim` | Rim light is painted into the sprites instead | Low | Open |
| 8 | A projectile wall hook (e.g. `ProjectileSpec.onWall: { glyph, ticks, len }`) | The Ballista flies its own copy of each bolt to place the ledge on the impact tick; a bolt in flight when the Ballista dies leaves no ledge | Medium | Open |
| 9 | A skin for actor-made one-way tiles (a stuck bolt) | Bolt ledges draw as the biome's plain one-way planks | Low | Open |
| 10 | An `ActorView` clip offset for wide-weapon frames | The Shieldbearer's frame is 80 px wide only to fit the pike's thrust | Low | Open |
| 11 | A per-event offset for the `glint` star (e.g. the weapon's tip) | It always draws at the hurtbox's top-front; the Knight-Errant's 112-px frame puts it off the sword | Low | Open |
| 12 | A glyph cell in open air takes no backwall (e.g. a cell that is not `:` gets none when more of its four neighbours are `:` than `.`): vines, one-ways, brambles, the bog, gates, ladders, 'S' | ♦ is out of doors (T24): each such cell draws a dark square of wall against the sky. ♦ lifts its entity glyphs out itself (`levels/sky.ts`); terrain glyphs can't be | Medium | **Applied** (T31, at the user's ask: "random blocks placed around"): `src/sim/level/build.ts`, a glyph cell other than `.` or `!` with more `:` than `.` neighbours takes no backwall; test in `tests/unit/level.test.ts` |
| 13 | Edge decor on `:` edges too (`biomeView.makeDecor` skips air without a backwall), or per biome | The Weald's ground tufts and roses vanish wherever the sky shows | Low–Medium | Open |
| 14 | `ActorView` plays a per-variant `hurt` (e.g. the brain's last anim + `.hurt`), as the Squire's `onDeath` now sets its death clip | The Squire's, the Archer's and the Hawk's one shared `hurt` is drawn without their gear (builders G, G2) | Low | Open |
| 15 | Shot trails from packs: a `registerShotTrail(sprite, trail)` in `src/phaser/enemyVfx.ts` (`SHOT_TRAILS` only collects `enemyFx/*`) | ♦'s arrows, bolts and fire arrows can't add their trails from `enemies/fx/archer.view.ts` (builder G2) | Low–Medium | Open |
| 16 | The roster row `row('D', 'crawler', 'M', 'brigand', 'Brigand')` in `src/content/roster.ts` (♦ crawler slots now roll the Squire or the Brigand) | The user's ask: "another human character" (T29) | High | **Applied** (the user's ask: another human) |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-07 | T29 the Brigand (builder L1), ♦ crawler M (24 HP, threat 1.25, gold 1, 12×24): one def, variants `cutthroat` (the crossing dash: he ends behind you) and `footpad` (the hop-smash); his contact is the brain's (`contactDamage` 0: the standing body, the knee-high slash in the rush) so a jump clears the dash; a warband melee token for the windup and rush, drops off ledges like the Squire; a hit in the crouch spoils it (0.6 s). Windups 60 / 66 ticks, the glint frame from 57 / 63 (`glintAt`). Sheet 64×38 on the anim kit, 16 colours; `fx/brigand.view.ts`; six cues; roster row (Request #16) | `enemies/brigand.ts`, `roster.ts` |
| 2026-12-07 | T28 Ballista crewman done (builder L1): `diamonds-ballista.grid.ts` on the anim kit, 64×44 (bottom-centre kept, hurtbox and timing unchanged), three outlined layers (the man, the engine, his near arm + the crank) so he reads apart from it; the ballista's man in undyed linen (an ochre coat vanished against the oak), the repeater's in ochre against the iron. Windup 9 frames = 7 quarter turns of the crank (the ratchet's spokes turn at half rate so each step reads), the claw catches, he sights along the stock with the glint on the tip (frame from tick 113 / 138: `BALLISTA.glintAt`); loose 3 @ 30 fps / 4 @ 12 (the repeater's lower shot on tick 30); recover 6 @ 12; death 6 @ 18 per variant via `onDeath` (thrown back / the rack collapses and he slumps). Brain: presentational vfx only (`diamonds.ballista.glint`, `diamonds.<variant>.loose[High]`); `fx/ballista.view.ts` (pawl clicks, the slap and twang, wheel dust, splinters or sparks, the stuck bolt's thud, hurt, death) | `enemies/ballista.ts`, `fx/ballista.view.ts` |
| 2026-12-07 | T28 Ballista crewman (K2's next steps): rewrite `diamonds-ballista.grid.ts` on `assets/core/animkit.ts` (pattern: the Shieldbearer, Lancer, Knight-Errant grids); a crewman in a quilted gambeson (kettle hat or bare head, a face) at the windlass, his crank pose drives the windup (glint on the bolt tip, last frame), the release recoils him; variants oak `ballista`, iron-bound black `repeater`; keep bottom-centre, hurtbox, timing (crank 1.0 s / 1.2 s, every 2.6 s; repeater two bolts 0.25 s apart); `fx/ballista.view.ts` (twang, slap, dust, splinters) registered in `fx.view.ts`; rate checks in `tests/diamonds/sheets.test.ts` | Same human look as the other knights (T28) |
| T31 (2026-12-07) | **No stray chunks** (the user: "random blocks placed around that dont go anywhere or block enemies from moving freely"). Walkers never climb a step (`canStep`: a solid at the foot row turns them), so a floor the warband shares is one flat run: no posts, stumps, wells, carts or 1–2 tile bumps on it; a landmark that would sit on the floor is a prop. No solid floats in the sky unless it is architecture you can read (a tower, the lodge, the wall-walk the axes hang from); vines hang from the canopy above the frame, not from crown chunks. 2♦ the far bank flat to the gate (the fallen knight a prop), 3♦ a Squire off the 4-wide window ledge onto the forest floor, 4♦ the bough tip a one-way, 6♦ both hollows a log raft (one-ways) over the bog (it bites if you drop through), so the lower road is unbroken and a bearer can flee along it, 8♦ one flat bailey floor (x 15–91) and a camp Squire moved clear of the drop-in. Glyphs in open air draw no backwall square (Request #12) | `levels/2D–4D, 6D, 8D`, `build.ts` |
| T30 (2026-12-07) | The open re-cut's rules, learned on 2♦–7♦: sky (`:`) from the grid's top over every battlefield, small canopy or crown chunks only where a vine hangs; the base kit wall-jumps, so an arena under open sky needs walls to the grid's top (the bound holds it), gates as doorways in them; any solid that reaches a floor splits it, so landmarks (the oak, the lodge) stand at a side or on a rise with a way round; a pendulum's pivot sits 4 rows above the floor surface it sweeps (hung from a beam or wall-walk with sky above); every drop over 3 has a step or vine back; warbands of 2–4 per terrace or wave. |
| 2026-12-06 | Levels before the biome kit and enemies (the user: layouts only, no enemies yet): mob slots are placed (they roll role placeholders until each enemy is built), pendulums are placed as `pendulum` hazard placeholders, props by `weald-*` id | `levels/*.ts` |
| 2026-12-06 | 4♦ rope (length 6, hung beside the crown's edge so every jump height catches it on the way up): headless check with the real controller (`ropecheck.mts`, scratch): all 7 jump holds catch it; 133 of 630 plans land on the high shelf, with or without pumping, when released on the forward swing | `levels/4D.ts` |
| 2026-12-06 | Pendulum placements carry `length` (tiles from the pivot to the blade's centre: the walk row minus the axe's cell row, so the blade crosses a standing Nil's body) and `phase` (ticks into the 2.4 s swing; 144 = half a swing); the `pendulum` actor reads both | `levels/5D.ts`+ |
| 2026-12-06 | Vines are the main ♦ climb; ropes only cross gaps (the validator treats a rope as a climbable vine, the game hangs Nil on its end only), each with a landing reachable from the rope's end | `levels/*.ts` |
| 2026-12-06 | Every rope crossing is two-way, so no softlock hides from the validator (it treats a rope as a vine and ignores which way a swing can go): the rope hangs mid-gap in a 7-wide gap, 4.0 tiles from each takeoff edge's centre, wide landings both sides. 8♦ with the real controller: every hold ≥ 14 catches; 180 of 630 plans land going east, about 165 going west (on the towers' inner galleries) | `levels/8D.ts`+ |
| 2026-12-06 | **Enemy variants** (the user: "slight differences in both appearance and functionality (like changing the projectiles)"): each ♦ enemy def carries 2–3 per-spawn variants (variant table), fixed at spawn by prop or a seed hash, drawn as extra camelCase clips in the def's one sheet; the roster stays one row per role (no framework change) | `enemies/variant.ts` |
| 2026-12-06 | ♦ backdrops from the Forest pack's layers (far: sky bands + distant trees; mid: two trunk ranks, which read as the ruined arcades; near: the front trees), each a luminance-bucket lookup onto `DIAMONDS` (the layers hold a few flat colours); §12.4's castle walls with banners have no source layer, so the mid arcades stand in for them. Torches are the `lantern` skin (a chained cresset when hung, a pitch torch on a stake when standing) | `assets/diamonds/kit.ts` |
| 2026-12-06 | Pendulum: the actor sits at the pivot (the ceiling's underside) and never moves; the sheet paints the axe at 29 angles (5° steps) and the blade's hurtbox (14 px square, 1 heart) follows the drawn angle, so what you see is what hurts. The swing runs on the level clock (`ctx.tick + phase`). The blade glint is drawn on the two end frames (a `glint` event would star at the pivot); the chain creaks at each end and whooshes through the bottom. The sheet draws `length` 4 (every placement) | `enemies/pendulum.ts` |
| 2026-12-06 | Variant roll: `mixSeed(hashString(def, cell), seed)` before the modulo (the raw hash's low bit barely changed between nearby cells, so a level rolled one variant) | `enemies/variant.ts` |
| 2026-12-06 | Cooldowns: BIOME_KIT's 2.5 s for all but the crossbow (3.2 s, its slow reload) | `enemies/*.ts` |
| 2026-12-06 | Squire: hit boxes sword `{3,-13,20,8}` / spear `{3,-13,32,8}`; jabs with Nil within 1.35 / 2.05 tiles; the buckler blocks every source but the Maul (which breaks it and lands); nest hatchlings carry none (keeps 9♦ waves quick) | `enemies/squire.ts` |
| 2026-12-06 | War Hawk: circles 7.5 tiles up (radius 3, 3.6 s, 5 tiles/s; the aware range of 10 caps the height); swoops only from ≥ 3 tiles above with a clear line; its "shadow" is `nil.dust` under it every 10 ticks | `enemies/warHawk.ts` |
| 2026-12-06 | Longbow Archer: keeps 6–9 tiles, draws only with a clear line; arcs peak 2.5 tiles over the higher point and flatten under ceilings; the crossbow bolt flies flat at chest height when Nil is level (a crouch passes under); the duck after a shot is a pose only | `enemies/longbowArcher.ts` |
| 2026-12-06 | Sanctum `sanctum-D` "The Rose Shrine": the Weald's tiles and decor under the forest planes recoloured warm (a rose-gold glow between the far trunks, rose-gold leaf flecks), no thorn fg, darkness 0.2, ambient bark-brown, lights rose-gold and torch; `fountain-basin-D` is a crimson-stone lozenge chalice with a herald-gold rim and a rose-gold pool | `biome.ts`, `props.ts` |
| 2026-12-06 | Ballista: still; faces Nil in sight ≤ 10 tiles; heavy bolts (a swing can't cut them, "piercing"), a bolt that hits Nil leaves no ledge; a wall hit becomes one-way tiles jutting back toward it (oak: 2 tiles, 3 s; repeater: upper rack 1 tile then lower rack 2 tiles, 2 s, the upper first so a standing Nil passes under it and jumps the low one) | `enemies/ballista.ts` |
| 2026-12-06 | Shieldbearer: slow to turn (tower 0.5 s, pike 0.35 s; a hit from behind turns him 0.15 s sooner); the tower blocks frontal side/up swings and shots, bashes body-high (1 heart + a 2.5-tile shove); the kite blocks frontal side swings only and drops from the thrust to the end of its recovery; the pike's chest-high thrust reaches 2.5 tiles and a crouch ducks it | `enemies/shieldbearer.ts` |
| 2026-12-06 | Lancer Knight: charges when Nil is about level, in sight, ≤ 12 ahead; 2 hearts; a wall (lance point or horse's chest) embeds him exactly 1.0 s, a ledge or full length reins him in (0.7 s); the jouster's return aims at Nil when its wheel ends; a brute's windup isn't interrupted by hits | `enemies/lancerKnight.ts` |
| 2026-12-07 | Knight-Errant (`KNIGHT_ERRANT`): 150 HP, threat 8, gold 3 (§11 elites), aware 14; 1 s idles closing to 2.2 tiles; every third move the Oath Charge, else a seeded pick combo 3 / parry 2 / shield 3 with no repeats. Combo: 60-tick draw, three 1-heart slashes, 72-tick punish. Parry: 54-tick blue stance (the tell); a parried hit (melee, pogo, shots; not hazards or boons) earns a riposte at the later of the stance's 54th tick and 24 ticks after the clang. Shield charge: 72-tick brace, 10 tiles/s ≤ 7, heavy (2 hearts) + a 2-tile shove; a wall staggers him 120 ticks. Oath: three 1-heart thrusts at 14 tiles/s ≤ 4.5, each after its own 54-tick glint, re-aimed, then a 144-tick kneel. Fight length not measured yet (T22) | `enemies/knightErrant.ts` |
| 2026-12-06 | 10♦ The Crucible as a hub: the three lists in any order, each closing on its shield seal; the Champion's List (the elite) is meant last by layout (high, up the ropes; the low lists sit by the drop-in) and is last in `arenas`, as `levels:check` requires. The index gate stands at the royal stand's foot, not beneath it (a passage under a supported stand can't reach the floor in side view) | `levels/10D.ts` |
| 2026-12-07 | T24 background (the user: "choose a nice cool looking background"): the Weald's far, mid and near planes painted new by `assets/diamonds/backdrops.ts` (deterministic, `DIAMONDS` only, seamless sideways, tall enough for the tallest level's parallax): far 640×480 a crimson dusk, a great rose-gold moon behind cloud banks, the castle on its crag, a pine treeline in mist; mid 960×512 the ruined curtain wall (towers, a breach, an arcade and a portcullis gate you see the dusk through, azure and crimson ♦ banners, lit slits); near 1280×656 dark trunks, the crimson canopy, moss, shafts of light, thorny undergrowth. They replace the Forest pack's three main planes (the sanctum keeps them). Darkness stays 0.45 (judged in game). Outdoor air is `:`; interiors (caches, the falconers' tower core and mews, the king's lodge hall and its cellar, the oubliette) keep `.` | `assets/diamonds/`, `levels/2D–6D` |
| 2026-12-07 | `openSky` (pack index): a glyph standing in open air (more `:` than `.` neighbours) moves into `entities` with the same id, props and cell, leaving `:`; the mob rolls now run grid-then-entities, so a seed rolls different enemies than before | `levels/sky.ts`, `index.ts` |
| 2026-12-07 | **T25, 7♦–10♦ re-cut for combat** (the user: "look at clubs to see how visuals/maps were upgraded"; CLUBS' T24 rules, the user's asks there: "much better for combat and less for puzzle solving", "more wave style attacks (like the mini rooms)", "some of them super flat, and others can be taller, and some can be open", no crawling through small caves, ladders for long climbs). Each large trial its own kind: 7♦ tall (four terraces up the ravine, zig-zag ladders, two `seal` locks; the Wildfire 1.1 tiles/s since the locks hold it), 8♦ open (one 52×18 bailey, an `enter` lock with 4 waves; the rope swings and towers are gone), 9♦ super flat (three lists on one floor, each locked by its middle nest), 10♦ three kinds of room (WIDE, TALL, OPEN; the ropes round the royal stand are gone, the axes stay in the arches). Rules kept: flat floors in rooms the camera holds, tiers 4 apart, a ladder wherever a climb is over one jump (its top level with the floor it serves), passages ≥ 5 high, the gate outside every lock; all of it open to the sky but the interiors. 2♦–6♦ checked: one low passage (3♦, under the falconers' tower) opened to a 5-high arch; the rest are secret caches | `levels/3D.ts`, `7D–10D.ts` |
| 2026-12-07 | **T27, the Weald's tempo** (the user: "more fast paced action. reflect that in combat ... i want to be fighting multiple enemies at once"), `enemies/warband.ts`: aware 9 (foot) / 13 / 16 (Elite) tiles; at most 2 melee and 2 ranged attacks in flight around Nil, starts ≥ 20 ticks apart (tokens on a board keyed weakly by the level's `ActorContext`; the Knight-Errant claims by right; the Ballista keeps its own beat); the Squire and Shieldbearer drop off a ledge to a lower Nil (≤ 7 tiles down, ≤ 7 across). Windups unchanged (≥ 54, glint). Squire: runs 4.2 sword / 3.6 spear, recover 0.3 s, cooldown 1.2 s, the buckler blocks only frontal hits (pogo, up-cuts and cuts from behind get past). Shieldbearer: 2.0 / 1.8 tiles/s, recover 0.45 / 0.4 s, turns 0.35 / 0.25 s, cooldown 1.2 s. Lancer: walk 1.4, canter 2.4, charges from 16 tiles at 13 tiles/s ≤ 18 (jouster 14 ≤ 11), halt 0.5 s, cooldown 1.6 s, one token for the whole run. Archer: backs off 2.4, closes 2.0, cooldowns 1.6 / 2.2 / 1.8 s, duck 0.7 s (clip 14 fps; crank, load, kindle ticks × 84/132). Hawk: cooldown 1.5 s, climbs 0.8 / 1.0 s, notice 0.5 s. Ballista: every 2.6 s (bolt ledges re-stick while it keeps shooting the same wall). Knight-Errant: idle 0.6 s (max 1.1), walk 2.6, recoveries 0.45 / 0.3 / 0.45 / 0.9 s. Bug found by the faster swoops: the hawk's "blocked" test now needs a component ≥ 4 tiles/s (a slow one stands still between 1/32-tile steps, so a near-vertical stoop "struck" thin air) | `enemies/*.ts` |
| 2026-12-10 | **8♦–10♦ re-cut as trial chambers** (the user: "i really like the trial chambers and the art style and level making (and the platforms). can you incorporate those type of levels in the higher numbers (8-10) so that they arent as open like that, but they use a lot of those themes"; done in a COURT session, `progress/P3-COURT.md` Decision 7). Each keeps its id, name, setup, seals, waves and secrets, and T27's crowds ("fighting multiple enemies at once"). 8♦ the Breached Bailey: one bailey hall behind a breached curtain wall (merlons, buttresses), its roof broken over the middle; slab tiers climb to the siege tower's top; the hoarding carries the Ballista. 9♦ the Tourney Causeway: three roofed lists between gatehouses, each gatehouse a crumbling drawbridge (drawn as cracked rune slabs) over a bog moat; the judges' box, the royal stand, the heralds' platform; three nests a list. 10♦ the Champion's Lists: camp, the Lancers' List, the plaza, the roofless Heralds' Tower (five slab tiers in place of its ladders), the Champion's List; exactly 3 locks, the Knight-Errant in the last wave. Floors stay flat (T31: walkers can't climb a step). The `weald-*` props stay in the files, but none show in the chambers. Biome `court-chamber-d` (diamonds tiles and skins, the trial's sky and rune stone, `arena/chamber.view.ts`) | `levels/8D.ts`, `9D.ts`, `10D.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-06 | Branch `p3/diamonds` (from `slice`), `npm ci`; theme table; all nine levels 2♦–10♦ as layouts (the user's ask: levels only, no enemies yet): mob slots, pendulum placeholders, `weald-*` props; 4♦, 8♦, 10♦ ropes checked with the real controller (two-way); suite checks green |
| 2 | 2026-12-06/07 | The user's ask: enemies differ per spawn in look and function. Variant kit (T11a); biome kit `D` (T11: tileset, mech, the Forest pack's three layers recoloured + thorn fg, light, decor, torches); the `pendulum` (T13); all seven enemies with 2–3 variants each, by builders F1–F3 one at a time (T14–T20, merged, reviewed in-game); sanctum `sanctum-D` + `fountain-basin-D` (T21); previews at 3 seeds. Wrapped on the user's "wrap up"; next T22 play-throughs, T12, T23 |
| 3 | 2026-12-07 | The user's ask: finish ♦, match CLUBS' upgrades, a striking background; one subagent at a time, light playtesting. T24 the background (a hand-painted crimson dusk, the rose-gold moon, the castle on its crag; the ruined curtain wall; the forest) and open skies (`:`, `levels/sky.ts`); T25 7♦–10♦ re-cut for combat per CLUBS' T24 rules; T26 builders G and G2 one at a time (Squire, pendulum effects, Longbow Archer, War Hawk), reviewed by montage and merged; T12 parts 1–2 (`propkit.ts`, 8 props). Paused builders at 91% of the 5-hour usage |
| 4 | 2026-12-07 | The user's ask (Handoff). `main` merged into `p3/clubs` (8c6906c) and builder H1 on the ♣ Tallow Pilgrim; T27 the warband (tempo, tokens, dropping in) and all seven brains faster |
| 4 (cont.) | 2026-12-07 | T30: all nine ♦ levels re-cut as open battlefields (bf301c6 + this commit); H1's Tallow Pilgrim reviewed (a23a058); K1 (T28): the Squire human (69cf76a, unmerged), blocked by the worktree guard before the Shieldbearer landed. |
| 5 | 2026-12-07 | The user's ask: finish ♦ (the enemies too), fix the chunks, commit to main. T31 the chunks out of 2♦/3♦/4♦/6♦/8♦ (Request #12 applied); T12 parts 3–4 (13 props, the fallen knight bare-headed, `diamonds-skins`, the Wildfire, nest and bearer sheets); builders K2 (the Lancer Knight, the Knight-Errant) and L1 (the Ballista's crewman, the Brigand: Request #16), one at a time, reviewed in game; T22 smoke, T23 gate; merged into `main` |
