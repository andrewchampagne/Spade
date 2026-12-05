# P3-CLUBS: progress

The stream's living status (brief: `docs/phases/PHASE_3_CLUBS.md`). **Start every session at the Handoff block.** Branch `p3/clubs` from the `slice` tag, in its own worktree; dev port **5191**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | **In progress** (2026-12-04). Session 4 works in the desktop app's worktree `.claude/worktrees/spade-v2-phase3-clubs-088e4d` on branch `claude/spade-v2-phase3-clubs-088e4d` (fast-forwarded from `p3/clubs`; `npm ci` done); `p3/clubs` is fast-forwarded to it after each commit (if that fails, this branch is the stream's tip). Brief §6 step 3 under way: Glowmite and 2♣ done; the Wisp next, then 3♣. |
| **Last completed** | **P3-CL-T04: 2♣ Glowcap Crossing** (`src/content/clubs/levels/2C.ts`: `gallery` 48×20, 394 air, 2 seals, 4 crawler slots = threat 4 every roll; glowcap out of a dry dip, then over a 1-row black-water pool onto the waystone; pilgrims' lanterns by both glowcaps; `%` cache with an urn; a `:` window over the pool). Kit: water surface now biolume cyan. Previews `artifacts/levels/2C-s1..3.png`, snaps `artifacts/clubs/t04-2C-*.png` reviewed; played clear at seeds 1 and 2 (bot ≈ 6 s; ≈ 20–30 s for a first play with fights); secret checked. |
| **Next task** | **The rest of the ♣ enemies first** (the user, 2026-12-04: "can you do the rest of the enemies … in the clubs"), one task each, in roster order: **T05 Wisp** (flitter) → T06 Lantern Monk (polish the core one, override `lantern-monk`) → T07 Prism Sentinel → T08 Candlewarden → T09 Quartz Hulk → T10 Lantern Revenant (Elite; `boss-design` skill). Specs BIBLE §13.1–§13.2, §13.6, §12.7, BIOME_KIT §4–§5. Each: brain (+ `.view.ts` if needed) in `src/content/clubs/enemies/`, sheet grid in `assets/clubs/grids/`, cues `enemy.<id>.*`, tests in `tests/clubs/` (`tests/helpers/actor.ts`: windup ≥ 54 ticks + glint event, the twist, determinism), `art:sheet` and an in-game snap opened. Pattern: `glowmite.ts` + its grid and test. Then T11: 3♣ The Rootwell (theme row 3). |
| **How to verify** | `npm run typecheck`, `lint`, `test` (236), `levels:check` (59/59); `npm run art:build` (deterministic: no diff in `assets/core`); `npm run art:sheet clubs-wisp`; dev: preview `spade-clubs`; `SPADE_PORT=<port> npm run snap -- "?card=4C&seed=1" artifacts/clubs/x.png --wait 3500`. Play by script: `__SPADE__.freeze(true)`, then `input({...})` + `step(n)` (hold jump ≥ 25 ticks: a 1-tick jump is cut to a hop). |
| **Gotchas** | Port 5191 is still held by the previous session's Vite (old worktree, serves old code; stopping it was refused): `preview_start spade-clubs` falls back to the next free port (5192 = SPADES'): stop it when done, or ask the user to free 5191. Mech tiles (glowcaps, water) sit under the darkness layer with no glow overlay: light them with a lantern (Request #5). One liquid frame: keep pools 1 row deep. Framework frozen: changes go in Requests. Parallax shows only through `:` windows. Never stop 5173/5180/5190. Never push or merge into `main`. |

## Checklist (from the brief's §5)

**Biome kit**
- [x] 47-blob tileset from your ramps (readable top edge, darker interior), backwall, the level's dark bound (deep rock or darkness, never gilt) read against it
- [x] 3–4 parallax layers + foreground silhouettes (≈ 1.3× scroll), fogged toward your fog colour
- [ ] Edge decor, ≥ 6 prop types (the named ones plus your own), ambient particles, background life (BIOME_KIT §3)
- [x] Light setup (darkness, light colours, pools) per BIBLE §12.2
- [ ] Skins (`BiomeDef.skins`, BIOME_KIT §2) for the framework pieces and every mechanic: glowbloom light-bridges, bounce mushrooms, lanterns (light sources), falling stalactites (a `hazard` actor), black water
- [ ] Hazard actor: falling `stalactite` (BIOME_KIT §4)
- [ ] Rank-7 threat visuals: Rising Dark, from below; nest pod; Pip-Bearer seal-carrier look

**Enemies**
- [x] Glowmite (crawler, rank 2)
- [ ] Wisp (flitter, 3)
- [ ] Lantern Monk (ranged, 4; polish the core one and override `lantern-monk`)
- [ ] Prism Sentinel (5)
- [ ] Candlewarden (warden, 6)
- [ ] Quartz Hulk (brute, 8)
- [ ] Lantern Revenant (elite, 10)
- [ ] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

**Levels**
- [x] Theme table in your progress file, before 2C: per rank its name, `shape`, landmark and signature feature; the shape rules hold on paper
- [x] 2C
- [ ] 3C
- [ ] 4C
- [ ] 5C
- [ ] 6C
- [ ] 7C
- [ ] 8C
- [ ] 9C
- [ ] 10C
- [ ] Each: `levels:check` green (bucket, seals, spread, shapes, rolled threat, mob share, base-kit reach), previews opened at 3 seeds (`levels:preview <id> --seed n`), played start to finish within its target time at 2 seeds (`?card=<id>&seed=n`)

- [ ] Ace sanctum skin (brief §5)
- [ ] Gate (brief §7) passed

## Theme table (P3-CL-T02; BIBLE §5.5, §6.1; each row's name, landmark and signature go in the level's `notes`)

| Rank | Name | `shape` | Setup (§6.1) and new role | Landmark | Signature feature (kit, used freshly) | Plan: grid ≈, air ≈, route |
|---|---|---|---|---|---|---|
| 2 | **Glowcap Crossing** | `gallery` | Pilgrim's Path; Glowmite (crawler) | A toppled pilgrims' waystone arch mid-route, one lantern left burning on it | **Bounce mushrooms**: first a glowcap out of a safe dry dip, then one that lofts Nil over a short black-water pool onto the waystone (mild stakes) | 46×16, ~320; west → east, S top-left, gate on the far ledge; 2 seals; 4 crawler slots (4) |
| 3 | **The Rootwell** | `shaft` | The Ascent; Wisp (flitter) | The great taproot hanging down the well's centre, lanterns strung on it | **Lanterns** as the climb's beacons: each lit ledge is a safe pool, the gaps between are dark where Wisps douse and only their eye glints | 22×36, ~430; up the west side past 3 seals, over the root's crown, a chute down the east side to the gate at the bottom; crawlers 3 + flitters 2 + 1 either (≈ 7) |
| 4 | **The Ambush** | `terraces` | The Ambush (one seal, 2 waves); Lantern Monk (ranged) | The sunken hall under the root shaft (the arena) | **Glowbloom light-bridges**: taught over a dry dip, then over 7 tiles of black water | Keep the slice's 48×28 descent; re-cut the plain lower-left slab into carved rock with a sky window; 4 seals; ≈ 10.75 (as now) |
| 5 | **The Dripping Cloister** | `loop` | Trapwork; Prism Sentinel | A ruined colonnade ringing a crystal font; the gate stands beside the drop-in, dark until the ring is run | **Falling stalactites** as the gauntlet's rhythm: rows that drop as Nil passes, and over a crystal-spike trench a row to pogo across as it falls (regrows in 4 s, so a miss can retry) | 56×28, ~720; a ring east along the upper cloister, down the far stair, back west below under stalactite rows; 5 seals; 2 sentinels on fixed lines + slots (≈ 13) |
| 6 | **The Sump Warrens** | `warren` | The Hunt (3 of 6 seals on fleeing Pip-Bearers); Candlewarden (warden) | The lamplighters' oil cellars: barrel rooms and a cistern joined by half-flooded tunnels | **Black water**: sumps split the tunnels; root one-ways and mushrooms cross them, so a bearer fleeing the far bank can be cut off or lost | 60×32, ~860; 6 small rooms round a central cistern, tunnels between; a Candlewarden (fixed) holds the cistern gate; 3 bearer slots (crawler|flitter, chance 1) (≈ 16) |
| 7 | **The Lantern Spire** | `tower` | The Pursuit: the Rising Dark from below | The ruined chapel spire, climbed inside and out to its broken belfry, where the gate stands | **Crumbling root ledges** as a ratchet: the spire's inner stair crumbles behind Nil as the dark rises, so the climb only goes up (a manual playthrough is logged: `levels:check` treats crumbles as solid) | 36×48, ~1000; spiral up around the spire, 7 seals on its landings, the first at the foot wakes the dark; slots of crawler to warden (≈ 19) |
| 8 | **Quartzhold** | `hub` | The Siege; Quartz Hulk (brute) | A crystal-walled keep: a central courtyard and four fortified seal rooms off it | **Crystal**: geode pillars in the courtyard are the Hulks' stun posts (dodge a charge into one), crystal-spike ramparts guard each room's mouth | 72×44, ~1250; courtyard hub, 4 spokes (2 seals each in 3, 2 in the last behind a breakable shortcut); 2 Hulks + Wardens guard clusters (≈ 22) |
| 9 | **Hatchling Mere** | `islands` | The Nest (every seal a Glowmite nest) | The drowned shrine's roof rising from the middle of a black mere under a dome | **Glowbloom relay**: islands joined only by light-bridges, each bloom on the next island's lip, so the crossing is a timed chain of strikes while nests hatch | 80×40, ~1400; 9 nest islands from the west shore to the shrine roof and the gate on the east shore, a sky window over the dome; slots, no new role (≈ 25) |
| 10 | **The Lantern Cathedral** | `hollow` | The Crucible (3 arenas; the last against the Lantern Revenant) | The cathedral nave: a great chandelier of lanterns over the altar where the Revenant waits | **Lanterns** as the arenas' clock: each lock's lanterns are its light; the Revenant's Lights Out snuffs the whole chandelier for 4 s | 90×48, ~1600; one great chamber, ledges and alcoves round it: arena 1 west aisle, arena 2 the gallery, arena 3 the altar; the other 7 seals between (≈ 28) |

On paper: 9 shapes, all different (rule ≥ 6 holds; none repeats on consecutive ranks); rank 3 is a `shaft` (§6.1 asks shaft or tower); 4♣ keeps `terraces`. Sizes sit inside their buckets (small ≤ 48×36 and 250–650 air; medium ≤ 72×48 and 650–1100; large ≤ 96×60 and 1100–1700), higher ranks toward the top. Every role is introduced at or before its rank; bearers (6) are Glowmites or Wisps, whose glow reads while running. Threat sums are first sketches; each level's `levels:check` roll owns them.

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | Render the `drips` particle preset (`src/phaser/biomeView.ts` only draws `spores`) | BIBLE §12.2 particles: "cyan spores rising, drips"; `C` lists `drips` already | Low | Open |
| 2 | Read the remaining `BiomeDef.skins` slots in the view (`seal`, `exit`, `nest`, `bearer`, `threat`, `oneway`, `spikes`, `crumble`, `bounce`, `liquid`, `bridge`, `gate`…); today only `decor*`, `lantern`, `glowbloom` are read, the rest come from `<tileset>-mech` or placeholders | The skins deliverable (index gate, Pip-Bearer seal, nest pod, Rising Dark) can't show without it | Medium | Open |
| 3 | `tools/art/kit.ts`: honour `TilesetSpec.edge` / `texture`; break the interior texture's 16 px period (it reads as a weave on big masses) | Large solid masses look flat or patterned; seed 26 is the quietest workaround | Low | Open |
| 4 | Name the bound's colours (e.g. `BiomeDef.bound`) instead of taking the 2nd ramp positionally (`freeLayout.ts` bound and index gate) | Works today via the `bedrock` ramp (Decisions); a named field is clearer for every suit | Low | Open |
| 5 | Mechanic tiles readable in the dark: an emissive overlay for `*` bounce caps and the `~` surface (above the darkness layer, like decor glow), and a deep-liquid frame for `~` cells under another `~` (`tools/art/kit.ts` paints one frame, so 2-deep water shows two surface lines) | Glowcaps and black water are dim at darkness 0.75 unless a lantern stands by them; deeper pools stripe | Medium | Open |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-04 | Biome `C` ramps start `void`, `bedrock` (`#07060f`, `#2f3a60`, `#56679a`), then the `CLUBS` ramps: the free-layout view paints the bound and the index gate from the 2nd ramp, so the bound is near-black with a rim-stone lip and the gate posts gain contrast | `src/content/clubs/biome.ts` |
| 2026-12-04 | Tileset: interior void 3 (a step darker than the slice's), cracks void 2, rim stone 1–3; backwall void 0/1 with no slab lips (two steps under the terrain, BIBLE §12.7); seed 26 (quietest of 12 tried) | `assets/clubs/kit.ts` |
| 2026-12-04 | Glowmite numbers left open by §13.2: 1 gold, knockback 1, pogo-able, glow 2 px (3 washed out its carapace in game), self-light 1.5 tiles flickering, patrol reach = the whole ledge unless a `patrol` prop caps it; no aware state (it only patrols) | `glowmite.ts` |
| 2026-12-04 | Decor, lantern and glowbloom skins keep `core-clubs-*` until the decor and props pass (checklist item 3) | `biome.ts` |
| 2026-12-04 | Black water `mech.water` = void 0 body, moss 0 flecks, biolume 0 surface (was moss 0: the pool read as a gap) | `assets/clubs/kit.ts` |
| 2026-12-04 | 2♣: a pilgrims' lantern stands by every glowcap (lights the mech tiles; amber light marks a cap, a motif to keep); its pool is 1 row deep | `levels/2C.ts` |
| 2026-12-04 | All six remaining ♣ enemies before 3♣ (the user’s ask), instead of each just before its level (brief §6 step 3); built by one subagent at a time (the user: 0–1 subagents), sheets and snaps reviewed by the session | this file |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-04 | Stream started (the user: "start one of the streams", ≤ 1 subagent; CLUBS per PROGRESS). T01: ♣ kit v2 (tiles, mech, parallax, light, dark bound), snapped on 2♣ and 4♣, sheets reviewed. |
| 2 | 2026-12-04 | T02: theme table for 2♣–10♣ (the user: "Yes, continue"). |
| 3 | 2026-12-04 | T03: Glowmite (brain, sheet, cues, 6 tests); seen rolled into 4♣'s dip at seed 1. |
| 4 | 2026-12-04 | New worktree/branch fast-forwarded from `p3/clubs`. T04: 2♣ Glowcap Crossing (gallery), its kit water fix, played at seeds 1–2. |
