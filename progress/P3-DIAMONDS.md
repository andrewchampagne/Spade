# P3-DIAMONDS: progress

The stream's living status (brief: `docs/phases/PHASE_3_DIAMONDS.md`). **Start every session at the Handoff block.** Branch `p3/diamonds` from the `slice` tag, in its own worktree; dev port **5193**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Levels pass done (the user, 2026-12-06: "just do the level design for now (the layouts and all) and dont do any enemies just yet"; light testing). Theme table and all nine levels (2♦–10♦) laid out; whole-suite `levels:check` 59/59, typecheck, lint, test (230) green. Enemies are rolled mob slots (role placeholders), pendulums are `pendulum` placeholders, props are unregistered `weald-*` ids. No play-throughs yet. Biome kit, enemies, sanctum not started. |
| **Last completed** | Suit pass: stray props fixed (5♦ gibbet, headsman's block; 7♦ cache knight), header air figures, whole-suit checks. |
| **Next task** | Ask the user what comes next (they asked for levels only). By the brief's order: P3-DI-T11, the biome kit on `?card=2D` (tiles, backdrop, light; BIBLE §12.4, the pixel-art checklist), then the enemies in rank order, the Squire first, each played in its levels. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run levels:preview <id> -- --seed n`; `npm run dev -- --port 5193 --strictPort`, `?card=2D&seed=1`. |
| **Gotchas** | Framework frozen: changes go in Requests. Never stop 5173/5180/5190. Never push or merge into `main`. Enemies are role placeholders until built; props (`weald-*`) are unregistered ids (warnings) until the biome kit registers them. A vine's top needs open air above it (a ledge overhead kills the jump-off). A rope crossing must work both ways: hang it mid-gap (7 wide, 4 tiles from each edge), wide landings both sides; check with the real controller (`ropecheck.mts`, scratch). 10♦'s Champion's List is last by layout, not enforced (no framework gate opens after N arenas). |

## Checklist (from the brief's §5)

**Biome kit**
- [ ] 47-blob tileset from your ramps (readable top edge, darker interior), backwall, the level's dark bound (deep rock or darkness, never gilt) read against it
- [ ] 3–4 parallax layers + foreground silhouettes (≈ 1.3× scroll), fogged toward your fog colour
- [ ] Edge decor, ≥ 6 prop types (the named ones plus your own), ambient particles, background life (BIOME_KIT §3)
- [ ] Light setup (darkness, light colours, pools) per BIBLE §12.4
- [ ] Skins (`BiomeDef.skins`, BIOME_KIT §2) for the framework pieces and every mechanic: vines, swinging ropes, pendulum axes (a `hazard` actor), brambles (spike skin), blood bog
- [ ] Hazard actor: the `pendulum` axe (BIOME_KIT §4)
- [ ] Rank-7 threat visuals: Wildfire, from below; nest pod; Pip-Bearer seal-carrier look

**Enemies**
- [ ] Squire (crawler, rank 2; buckler blocks the first hit)
- [ ] War Hawk (flitter, 3)
- [ ] Longbow Archer (ranged, 4)
- [ ] Ballista (sentinel, 5; bolts become ledges via `ctx.setTile`)
- [ ] Shieldbearer (warden, 6)
- [ ] Lancer Knight (brute, 8)
- [ ] Knight-Errant (elite, 10)
- [ ] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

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

- [ ] Ace sanctum skin (brief §5)
- [ ] Gate (brief §7) passed

## Theme table (P3-DI-T01; BIBLE §5.5, §6.1; each row's name, landmark and signature go in the level's `notes`)

| Rank | Name | `shape` | Setup (§6.1) and new role | Landmark | Signature feature (kit, used freshly) | Plan: grid ≈, air ≈, route |
|---|---|---|---|---|---|---|
| 2 | **The Squires' Road** | `gallery` | Pilgrim's Path; Squire (crawler) | The toppled stone knight lying across the road, his shield a step up onto him | **Vines**: one down the hollow way's east wall (a safe climb out, seal 1 on its floor), then one over a bramble ditch (mild stakes) | 48×18, ~415; west → east; 2 seals; 4 crawler slots (4) |
| 3 | **The Falconer's Tower** | `tower` | The Ascent; War Hawk (flitter) | The ruined falconers' tower, its mews perches and broken roof open to the dusk | **Vines up the tower's face** between window ledges while hawks circle in the open air; the hollow core is the chute down to the gate | 32×36, ~560; up the west face past 3 seals, over the battlements, down the core; 3 crawler + 2 flitter + 1 either (≈ 7.25) |
| 4 | **The Archers' Glade** | `hollow` | The Ambush (one seal, 2 waves); Longbow Archer (ranged) | The great dead oak in the glade's middle, archery butts round its roots | **Swinging ropes** from the oak's boughs: first to a high alcove's seal (safe), then out of the locked glade | 44×30, ~600; down into the glade by its ledges; the floor seal locks it |
| 5 | **The Headsman's Stair** | `terraces` | Trapwork; Ballista (sentinel) | The keep's broken stair down the cliff to the headsman's block | **Pendulum axes** over the stair's landings (the gauntlet's rhythm), brambles in its breaks, the blood bog at its foot | 64×40, ~800; NW → SE down the stair; 5 seals |
| 6 | **The King's Chase** | `loop` | The Hunt (3 of 6 seals on fleeing bearers); Shieldbearer (warden) | The royal hunting lodge under the king's banner | **The blood bog** splits the chase: log one-ways and vines cross it, so a fleeing bearer can be cut off | 66×36, ~900; a ring round the lodge, back near the start |
| 7 | **The Burning Ravine** | `shaft` | The Pursuit: Wildfire from below | The hermit's cliff chapel at the ravine's lip | **Vines as escape ladders** up the ravine walls between flat landings, the fire rising behind | 36×48, ~1000; climb from the floor (seal 1 wakes the fire) to the lip |
| 8 | **The Curtain Wall** | `gallery` | The Siege; Lancer Knight (brute) | The besieged curtain wall and its three towers, a broken trebuchet before it | **The stormers' ropes**: swinging from the wall-walk over the blood-bog moat between towers | 92×32, ~1300; west → east, tower by tower (seal clusters, guards) |
| 9 | **The Drowned Lists** | `islands` | The Nest (every seal a Squire nest) | The flooded tourney ground: pavilions and the royal stand on islands in the bog | **Vines from fallen banners and the stands' beams**: vine to vine over the blood bog between broad islands | 92×34, ~1450; island to island, nests on each |
| 10 | **The Champion's Lists** | `hub` | The Crucible (3 locks, the last against the Knight-Errant) | The royal stand at the field's heart, the index gate at its foot | **Pendulum axes in the lists' arches**: a timed entry before each trial | 90×44, ~1600; the stand, then the three lists in any order |

Shapes: 8 kinds over 2–10 (`gallery` 2 and 8, never consecutive); rank 3 is a `tower` (§6.1 asks shaft or tower). Each level's roles are introduced at its rank or below. Threat sums are sketches; each level's `levels:check` roll owns them.

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-06 | Levels before the biome kit and enemies (the user: layouts only, no enemies yet): mob slots are placed (they roll role placeholders until each enemy is built), pendulums are placed as `pendulum` hazard placeholders, props by `weald-*` id | `levels/*.ts` |
| 2026-12-06 | 4♦ rope (length 6, hung beside the crown's edge so every jump height catches it on the way up): headless check with the real controller (`ropecheck.mts`, scratch): all 7 jump holds catch it; 133 of 630 plans land on the high shelf, with or without pumping, when released on the forward swing | `levels/4D.ts` |
| 2026-12-06 | Pendulum placements carry `length` (tiles from the pivot to the blade's centre: the walk row minus the axe's cell row, so the blade crosses a standing Nil's body) and `phase` (ticks into the 2.4 s swing; 144 = half a swing); the `pendulum` actor reads both | `levels/5D.ts`+ |
| 2026-12-06 | Vines are the main ♦ climb; ropes only cross gaps (the validator treats a rope as a climbable vine, the game hangs Nil on its end only), each with a landing reachable from the rope's end | `levels/*.ts` |
| 2026-12-06 | Every rope crossing is two-way, so no softlock hides from the validator (it treats a rope as a vine and ignores which way a swing can go): the rope hangs mid-gap in a 7-wide gap, 4.0 tiles from each takeoff edge's centre, wide landings both sides. 8♦ with the real controller: every hold ≥ 14 catches; 180 of 630 plans land going east, about 165 going west (on the towers' inner galleries) | `levels/8D.ts`+ |
| 2026-12-06 | 10♦ The Crucible as a hub: the three lists in any order, each closing on its shield seal; the Champion's List (the elite) is meant last by layout (high, up the ropes; the low lists sit by the drop-in) and is last in `arenas`, as `levels:check` requires. The index gate stands at the royal stand's foot, not beneath it (a passage under a supported stand can't reach the floor in side view) | `levels/10D.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-06 | Branch `p3/diamonds` (from `slice`), `npm ci`; theme table; all nine levels 2♦–10♦ as layouts (the user's ask: levels only, no enemies yet): mob slots, pendulum placeholders, `weald-*` props; 4♦, 8♦, 10♦ ropes checked with the real controller (two-way); suite checks green |
