# P3-CLUBS: progress

The stream's living status (brief: `docs/phases/PHASE_3_CLUBS.md`). **Start every session at the Handoff block.** Branch `p3/clubs` from the `slice` tag, in its own worktree; dev port **5191**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | **In progress** (2026-12-05). Session 5 works in worktree `.claude/worktrees/first-stream-completion-35b0a4` on branch `claude/first-stream-completion-35b0a4`; `p3/clubs` is fast-forwarded to it by the session. All seven ♣ enemies done (T03, T05–T10); levels 2♣–4♣ done. |
| **Last completed** | **P3-CL-T12: 4♣ The Ambush re-cut** (`levels/4C.ts`, clubs overrides core's `4C`): route, arena and waves kept (48×28, threat 10.75); the lower-left slab carved into the root grotto (the secret, behind the corridor's `%` wall) under a sky chimney, a sky-window alcove off the mid hall's ledge, lanterns by glowbloom A and over the black water; air 645. Before it **T11: 3♣ The Rootwell** (`shaft` 26×36, air 546, threat 7.25). Snaps `artifacts/clubs/t11-3c-*`, `t12-4c-*`. |
| **Next task** | **P3-CL-T13: decor & props pass**: ≥ 6 prop types (lanterns, pews, candle shrines, crystal geodes + own), edge decor, background life, mechanic skins (BIOME_KIT §2–§4) replacing the `core-clubs-*` skins, and the `stalactite` hazard actor (BIOME_KIT §4; tests). Then T14 5♣ · T15 6♣ (+ Pip-Bearer look) · T16 7♣ (+ Rising Dark skin) · T17 8♣ · T18 9♣ (+ nest pod) · T19 10♣ · T20 Ace sanctum skin · T21 polish + gate. |
| **How to verify** | `npm run typecheck`, `lint`, `test` (268), `levels:check` (59/59); `npm run levels:preview <id> --seed n` (rings don't show the rolled role); snaps: `SPADE_PORT=5192 npm run snap -- "?card=<id>&seed=1" artifacts/clubs/x.png --size 1280x720 --wait 3000`. Scripted play: `--eval` JS driving `__SPADE__.freeze(true)` + `input({...})` + `step(n)` (hold jump ≥ 46 ticks for a full jump); call `node node_modules/tsx/dist/cli.mjs tools/snap.ts` directly (`npm run` on Windows cuts a multi-line `--eval` at its first newline). Arena flow: `breakSeal(i)` + `killAll()` per wave. |
| **Gotchas** | Vite for this worktree runs on **5192**. `level` goes null when a level clears (guard drivers). A `lantern` with no solid above stands on the cell below: never leave one over air. `spawn(id, dx)` faces right. Frozen snaps lose short `light` pools. Projectile art: one-frame atlas `proj-<sprite>` (Request #7). `lightsOut` spares lantern pools, seals, Nil's light (Request #9). Never `sed` with a `#` delimiter on grid rows. Python on Windows writes CRLF: `newline='\n'`. Mech tiles sit under the darkness layer (Request #5). Framework frozen: changes go in Requests. Never stop 5173/5180/5190/5191. Never push or merge into `main`. |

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
- [x] Wisp (flitter, 3)
- [x] Lantern Monk (ranged, 4; polish the core one and override `lantern-monk`)
- [x] Prism Sentinel (5)
- [x] Candlewarden (warden, 6)
- [x] Quartz Hulk (brute, 8)
- [x] Lantern Revenant (elite, 10)
- [x] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

**Levels**
- [x] Theme table in your progress file, before 2C: per rank its name, `shape`, landmark and signature feature; the shape rules hold on paper
- [x] 2C
- [x] 3C
- [x] 4C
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
| 6 | `ActorView`: per-clip glow/light off (e.g. `dark?: readonly string[]` clips, or a brain-set `self.lit`); the glow and `light` follow the actor in every clip today | The Wisp's douse (§13.2) and the Revenant's Lights Out want a body light that goes out on cue; the Wisp fakes its light with short `light` pools (an event every 5 ticks) | Low | Open |
| 7 | Projectile art from packs: let a pack map `ProjectileSpec.sprite` → its own atlas (e.g. `ViewPack.shots`, or open `SHOT_ATLAS` in `src/phaser/actorView.ts`), animated like the Monk's orb | §12.7 wants a unique shape per enemy's shot; today clubs ships a one-frame atlas named `proj-<sprite>`, which `projectileTexture` happens to reuse (static, no animation, a naming trick) | Low | Open |
| 8 | Brains see crystal props (e.g. `ActorContext.propAt(tx, ty)` or a crystal terrain glyph) so a beam can refract | §13.2 Prism Sentinel "beams refract off crystal props": the beam stays straight until then | Low | Open |
| 9 | `lightsOut` (view) should put out every light in view for its ticks: biome lantern/glowbloom pools (`biomeView.pools`), seal and gate lights (`objectiveView.drawLights`) and dim Nil's self-light, leaving only additive glows (eyes); today it drops only actor lights, shots and event pools | §13.2 Lights Out: "the room's lights die for 4 s"; the Revenant approximates with `lightsOut` + `playerLight` 1.25 tiles, so lanterns and seals stay lit and its body still shows faintly near Nil | Medium | Open |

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
| 2026-12-04 | Wisp numbers left open by §13.2: senses at 8 tiles (the row's "within 8"); perch 3.5 tiles over Nil's feet, 2.5 to his side; dives when ≤ 7 tiles with a clear line; a 0.8 s beat after first noticing; terrain ends a dive early (then the 0.8 s hover); 1 gold, knockback 1, pogo-able. The douse: while lit it drops a 1.75-tile light pool every 5 ticks (9-tick life), doused it stops; the amber eye is its `glow` (Request #6) | `wisp.ts` |
| 2026-12-04 | Lantern Monk taken over (`lantern-monk` registered by clubs, core's overridden): brain and §13.6 numbers kept as is (none looked wrong), colours from `CLUBS`; sheet `clubs-lantern-monk` re-cut a shade darker (crystal mid robes, the pale crystal only as a 2-px front/top rim, a moss hem band with three ♣ sigils; 16 colours, the Elite budget, as core's was). Orb stays `lantern-monk-orb` → core's `core-lantern-orb` atlas (the view's `SHOT_ATLAS`); tell/attack/impact/die cues stay core's, clubs adds `.hurt` | `enemies/lanternMonk.ts` |
| 2026-12-04 | All six remaining ♣ enemies before 3♣ (the user’s ask), instead of each just before its level (brief §6 step 3); built by one subagent at a time (the user: 0–1 subagents), sheets and snaps reviewed by the session | this file |
| 2026-12-05 | Prism Sentinel numbers left open by §13.2: wakes on sight within 10 (§13.1), then a fixed 3 s rhythm (0.6 s charge, 1 s beam, 0.4 s cooling, 1 s quiet; a 0.5 s beat after first noticing); never turns (its line = its placed `facing`); beam 14 px above its feet (a standing Nil is hit, a jump clears it), segments 40 tiles/s every 2 ticks, heavy (the sword can't cut them), 16 tiles max, 1 heart each; HP 40, threat 2.5, 1 gold, knockback 0, pogo-able. Refraction deferred (Request #8): straight beam. Beam art = one-frame atlas `proj-clubs-prism-beam` (Request #7) | `enemies/prismSentinel.ts` |
| 2026-12-05 | Candlewarden numbers left open by §13.2: patrol reach 4 (a `patrol` prop overrides); aware ≤ 10, it closes to 1.6 tiles and shoves when Nil is in front within 1.9 tiles and 1.5 high; shove = 72-tick tell → 14-tick thrust (box 24×30 px ahead) → `push` 6.67 tiles/s × 36 ticks (2 tiles) and a small lift, **no damage** (BIOME_KIT §4 shoves) → 0.5 s with the shield swung wide (blocks nothing: the punish) → 2.5 s. Shield blocks front hits while up (not pogo/down strikes, not from behind); each block flares (`playerLight` 2 tiles × 240 ticks + an amber 3.5-tile burst). It turns to a Nil behind it only after 0.6 s (the back-strike window). The Maul breaks the shield for good (`bare*` clips: dark glass). HP 60, threat 3, 2 gold, knockback 0.4; its helm candle is its light (2.25 tiles) | `enemies/candlewarden.ts` |
| 2026-12-05 | Quartz Hulk numbers left open by §13.2: patrol reach 5; aware ≤ 10, it lumbers to within 3 tiles; charges when Nil is ahead ≤ 12 tiles and within 2 tiles of its height; stamp 84 ticks (glint on the crown tip and knuckles, tell cue) → faces Nil at the end of the tell (BIOME_KIT §5) → 10 tiles/s, live box 44×40 px at 2 hearts, ≤ 12 tiles; a wall (ahead, or the framework stopping it) → 1.2 s stun (its own `stun` clip, not the framework's `hurt`) + 3 shards lobbed back from the wall face (lob 1.6 tiles high, landing 4.5 / 7 / 9.5 tiles out: the spot at its back is safe, so the punish rewards staying close), 1 heart, light (the sword cuts them); a ledge end or the 12-tile cap → 0.5 s skid, no stun, no shards; 2.5 s cooldown after either. HP 80, threat 4, 3 gold, knockback 0.2, pogo-able; violet crown glow 2 px + a 1.75-tile cyan light. Shard art = one-frame atlas `proj-clubs-quartz-shard` (Request #7) | `enemies/quartzHulk.ts` |
| 2026-12-05 | Lantern Revenant numbers left open by §13.2 (BIOME_KIT §5, `boss-design`): an `EnemyDef` with its own small machine (dormant → idle → windup → active → recover); aware ≤ 14; idles 0.8–1.1 s (seeded), stalking to 2.2 tiles at 1.8 tiles/s; choice weighted near (≤ 4 tiles: combo 3, slam 2, throw 1) / far (0.5, 0.5, 4), never the last move; after a throw a far Nil is closed on (≤ 2 s) first. Combo 66-tick tell → two sweeps at t 0 and 30 (box 42×44 px, 12 ticks each, a 3 tiles/s step-in) 1 heart each → 0.5 s recover. Slam 84 → box 44×40 px for 10 ticks, **2 hearts**, trauma 0.4 → 0.8 s recover. Throw 72 → a lob (rise 2) to Nil's feet, 1 heart, light, an amber 2.5-tile pool for 3 s → 0.4 s. **Lights Out** every third cycle: 96-tick gutter (glint, tell) → `lightsOut` 480 ticks + `playerLight` 1.25 tiles × 480 → stalk 36 (2.5 tiles/s) → eye-flare tell 66 (glint + cue) → lunge 12 tiles/s × 36 ticks (box 30×56 px, 1 heart; stops at walls/ledges) → rest 54, repeated while a whole lunge fits in the dark (2 per Lights Out) → 0.75 s spent. HP 150 × tier, threat 8, 6 gold, knockback 0 (L), contact 1; ember-eye glow 2 px (stays on in the dark), lantern light 2.5 tiles (goes out). Sheet 80×68, 14 colours; thrown-lantern art `proj-clubs-revenant-lantern` (Request #7); the room going fully dark is Request #9. Fight length not yet measured in play | `enemies/lanternRevenant.ts` |
| 2026-12-05 | 3♣ grid 26×36, air 546 (the table's 22×36 / ~430 sketch widened so each climb jump goes 3 up and 2–3 across instead of near-vertical hops, giving the Wisps room; still the small bucket). Seals in lantern pools on the climb; Wisps (2 fixed-role slots) in the dark gaps between; 3 crawler slots (floor, crown, gate floor) + 1 crawler\|flitter on the chute's wall ledge: mean 7.25. The root's crown gets a one-way root branch so the jump from the top ledge is 2 across, not 5. The gate is visible, locked, from the start floor. Bot clear 14 s (god mode, no fights); with the 6 fights and a human pace ≈ 30 s (target 30–50) | `levels/3C.ts` |
| 2026-12-05 | 4♣ taken over (`4C` registered by clubs, core's overridden; core untouched): route, seals, the Monk, slots, the arena and both waves unchanged (threat 9–12.5, mean 10.75). Re-cut: the root grotto (secret; ~110 cells carved from the lower-left slab behind the corridor's `%` wall: a root shelf, an overhang with a hung lantern, the urn, a sky window rising into a 2–3-wide chimney), a 5-wide alcove off the mid hall's ledge under a sky window in the shaft wall, a lantern hung over glowbloom A (1, 10) and one over the black water (39, 11). Air 522 → 645 (cap 650: further carving must give air back). Flow verified at seeds 1–2 (`breakSeal` + `killAll`: the lock, 2 waves, the gate) | `levels/4C.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-04 | Stream started (the user: "start one of the streams", ≤ 1 subagent; CLUBS per PROGRESS). T01: ♣ kit v2 (tiles, mech, parallax, light, dark bound), snapped on 2♣ and 4♣, sheets reviewed. |
| 2 | 2026-12-04 | T02: theme table for 2♣–10♣ (the user: "Yes, continue"). |
| 3 | 2026-12-04 | T03: Glowmite (brain, sheet, cues, 6 tests); seen rolled into 4♣'s dip at seed 1. |
| 4 | 2026-12-04 | New worktree/branch fast-forwarded from `p3/clubs`. T04: 2♣ Glowcap Crossing (gallery), its kit water fix, played at seeds 1–2. |
| 4b | 2026-12-05 | Enemies T05–T06 (one subagent, wrapped at ~50% context): Wisp (douse + dive, 5 tests), Lantern Monk taken over from core (clubs sheet, 4 tests); Request #6 (per-clip glow/light). Next: T07 Prism Sentinel. |
| 4c | 2026-12-05 | Enemies T07–T08 (one subagent, wrapped at ~50% context): Prism Sentinel (3 s beam rhythm, fixed line, 5 tests), Candlewarden (shove, shield + flare, Maul break, slow turn, 6 tests); Requests #7 (pack projectile art) and #8 (refraction). Next: T09 Quartz Hulk. |
| 4d | 2026-12-05 | Enemies T09–T10 (one subagent): Quartz Hulk (stamp + 10 tiles/s heavy charge, wall stun 1.2 s + 3 shards, skid, 6 tests), Lantern Revenant (Elite: combo, heavy slam, lantern throw, no repeats, Lights Out every third cycle with eye-tell lunges, 6 tests); Request #9 (a full Lights Out). All seven ♣ enemies done. Next: T11 3♣ The Rootwell. |
| 5 | 2026-12-05 | New worktree/branch fast-forwarded from `p3/clubs` (one subagent). T11: 3♣ The Rootwell (shaft 26×36: west climb past 3 lantern-lit seals, Wisps in the dark gaps, over the taproot's crown, east chute to the gate); previews at seeds 1–3, scripted clears at seeds 1–2. T12: 4♣ re-cut taken over from core (root grotto + sky chimney, sky-window alcove, lanterns by the mechanics); previews 1–3, flow at seeds 1–2. Next: T13 decor & props. |
