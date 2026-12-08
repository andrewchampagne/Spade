# P3-SPADES: progress

The stream's living status (brief: `docs/phases/PHASE_3_SPADES.md`). **Start every session at the Handoff block.** Branch `p3/spades` (session 1 from `main` abf9ee9; session 2 fast-forwarded it to `main` 2e224b8 and moved it into the worktree `.claude/worktrees/spade-levels-enemies-d06e99`; the old one, `spades-stream-impl-d24c3e`, is detached); dev port **5192**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Session 2 (2026-12-08). The user: "make the rest of the spade levels? also clean up the enemies so they look a little more human, or monstrous archangel type. finish up what else is needed in the spade levels, write up progress and commit. make sure the levels are more focused on fighting enemies and less on navigating messy jumps." Done so far: **5♠–10♠ built combat first** (edeb9db: flat floors, ladders, plain drops, mini-room locks, no jump in any route); B7 redrew the **Inkling** as a fallen cherub and the inklet as a winged cherub head (aec4dce) and the **Wraith** as a six-winged seraph wraith (a7385af). |
| **Last completed** | T16: B11 built the **Scythebearer** (9fefae5; a human executioner, `reaper`/`headsman`; the sweep cuts `-` clouds through a workaround, Request #14); 8♠'s crossing brute fixed to the reaper. Before it: T14 the Bell Warden (B10), T12 the sentinels (B9), T10 the look rework (B7, B8), T21 the 3♠ re-cut, T11–T20 5♠–10♠. |
| **Next task** | **B12** Hollow Reaper (T19, the elite: a fallen archangel; `boss-design`; the last wave of 10♠'s choir lock), then **B13** the kit extras (T22: `spades-threat`, `-nest`, `-bearer`, mechanic skins, `firmament-*` props, `sanctum-S` + `fountain-basin-S`). Then T23 smoke and the gate. Optional polish: the Gloom Totem (a halo, wider wings). One builder at a time, xhigh. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run levels:preview -- <id> --seed n`; dev: `npm run dev -- --port 5192 --strictPort`, `?card=5S&seed=1&skipShuffle`. |
| **Gotchas** | ONE subagent at a time, effort **xhigh**, each wraps at ~50% context; light playtesting (the user plays). Builders commit with a pathspec (`git commit -m … -- <paths>`), never `-a`; the session owns `levels/**` and this file. Never import another stream's files (copy). Framework frozen (log Requests). Never stop 5173/5180/5187–5191/5193–5198; never push. No `rope`, no `|` vines, no gallows in ♠. SpriteCook has 4 credits (a pose sheet costs 12): hand-drawn grids unless the user tops up. `spades-acolyte.grid.ts` exports helpers `spades-scythe.grid.ts` imports. |

## Checklist (from the brief's §5)

**Biome kit**
- [x] 47-blob tileset from your ramps (readable top edge, darker interior), backwall, the level's dark bound (deep rock or darkness, never gilt) read against it (T04: `spades-cloud-tiles`, violet ashlar backwall in `spades-cloud-mech`, a storm-violet bound)
- [x] 3–4 parallax layers + foreground silhouettes (≈ 1.3× scroll), fogged toward your fog colour (T04: `spades-far/-mid/-near/-fg`)
- [ ] Edge decor, ≥ 6 prop types (the named ones plus your own), ambient particles, background life (BIOME_KIT §3) (T04: decor 9 top / 7 bottom / 4 side, the lantern; props wait for Phase 4's prop renderer, ♦ Request #10)
- [x] Light setup (darkness, light colours, pools) per BIBLE §12.3 (T04: darkness 0.15, pearl candlelight, shadow-violet ambient)
- [ ] Skins (`BiomeDef.skins`, BIOME_KIT §2) for the framework pieces and every mechanic: dissolving clouds, updrafts, pogo bells (a `hazard` actor with `pogo`, never dies), ink mire
- [x] Hazard actor: the pogo `bell` (BIOME_KIT §4) (T05, B2)
- [ ] Rank-7 threat visuals: Collapsing Cloudbank, from above; nest pod; Pip-Bearer seal-carrier look

**Enemies**
- [x] Inkling (crawler, rank 2; splits into 2 `inklet` minions) (T03, B1; redrawn as a fallen cherub, the inklet a winged cherub head: T10, B7, aec4dce)
- [x] Wraith (flitter, 3; passes through walls) (T05 part 3, B4, 697a75e; redrawn as the six-winged seraph wraith: T10, B7, a7385af)
- [x] Archangel (flitter M, the user's "archangel style feel"; Request #3) (T05 part 2, B3, b7e1dd3; eyed wings and a thorned halo: T10, B8, 01a26af)
- [x] Scythe Acolyte (ranged, 4; boomerang scythe, pogo-able on return) (T05 part 4, B5, 98f0a50; a gaunt human face, the abbess a wimple: T10, B8, 2b44bc4)
- [x] Gloom Totem (sentinel, 5) (T12, B9, 4c140fc)
- [x] Bell Warden (warden, 6) (T14, B10, aed6816)
- [x] Scythebearer (brute, 8) (T16, B11, 9fefae5)
- [ ] Hollow Reaper (elite, 10)
- [x] Gravedigger (crawler M, the user's "mostly heavy hitters"; Request #1) (T03, B1; a clean human figure: T10, B8, fa83c1d)
- [x] Mourning Angel (sentinel L, the same ask; Request #2) (T12, B9, e335c92)
- [ ] Each: unit tests with `tests/helpers/actor.ts` (every attack's windup ≥ 54 ticks with a glint event, its twist, determinism); sheet reviewed

**Levels**
- [x] Theme table in your progress file, before 2S: per rank its name, `shape`, landmark and signature feature; the shape rules hold on paper
- [x] 2S (T06)
- [x] 3S (T07; re-cut for combat, T21)
- [x] 4S (T08)
- [x] 5S (T11, combat first, edeb9db)
- [x] 6S (T13, combat first, edeb9db)
- [x] 7S (T15, combat first, edeb9db)
- [x] 8S (T17, combat first, edeb9db)
- [x] 9S (T18, combat first, edeb9db)
- [x] 10S (T20, combat first, edeb9db)
- [ ] Each: `levels:check` green (bucket, seals, spread, shapes, rolled threat, mob share, base-kit reach), previews opened at 3 seeds (`levels:preview <id> --seed n`), played start to finish within its target time at 2 seeds (`?card=<id>&seed=n`) (2S–10S: `levels:check` green, previews reviewed; the play-throughs are the user's, the light-playtesting rule)

- [ ] Ace sanctum skin (brief §5)
- [ ] Gate (brief §7) passed

## Plan (sessions 1–2; the user's asks in the Handoff)

| Task | What | Who |
|---|---|---|
| T00 ✓ | Branch `p3/spades` from `main`, `npm ci` | session |
| T01 ✓ | Theme table (nine, on paper), roster and variant table (heavy hitters), texture plan | session |
| T02 ✓ | Pack skeleton (`index.ts`, `enemies/index.ts`, `levels/index.ts`, `cues.ts`, `index.view.ts`); roster rows (Requests #1, #2) | session |
| T03 ✓ | The reaping kit (`enemies/reaping.ts`: tempo, one heavy at a time; `enemies/variant.ts`), the view pack's fx kit (`fx/kit.view.ts`); **Inkling** + `inklet` (`hopper()`), **Gravedigger** (digger, sexton); the bell moved to T05 | builder B1 (dc171bc, 999ff33, f19dc3b) |
| T04 ✓ | Biome kit `S` textures (texture plan rows 1–9): tiles, mech, backwall, painted far/mid/near, fg spires, light, decor, candles; snapped on graybox 2♠ | session |
| T05 | ✓ the pogo **bell** (`enemies/bell.ts`, sheet `spades-bell`; B2, d45d0db); ✓ the **Archangel** (B3, b7e1dd3); ✓ the **Wraith** (B4, 697a75e); ✓ the **Scythe Acolyte** (B5, 98f0a50; its scythe the minion `acolyte-scythe`); ✓ the mystical pass on the crawlers (B6, 0675c73) | builders B2–B6 |
| T06 ✓ | Level **2♠** (previews at 3 seeds, in-game snaps); the backdrops rebuilt on the sample packs (the user's ask) | session |
| T07 ✓ | Level **3♠** (previews at 3 seeds, in-game snaps); the updraft frame | session |
| T08 ✓ | Level **4♠** (previews, in-game snaps) | session |
| T09 ✓ | Smoke: the three levels load, lock and clear; the enemies reviewed in game; Handoff; merged into `main` | session |
| T10 ✓ | The look rework (the user, session 2: "a little more human, or monstrous archangel type"): Inkling a fallen cherub, the inklet a winged cherub head (B7, aec4dce); Wraith the six-winged seraph wraith (B7, a7385af); Acolyte a gaunt human face, the abbess a wimple (B8, 2b44bc4); Gravedigger a clean human figure (B8, fa83c1d); Archangel eyed wings and a thorned halo (B8, 01a26af) | builders B7, B8 |
| T11 ✓ | Level **5♠** The Belfry Stair (terraces) | session (edeb9db) |
| T12 ✓ | **Mourning Angel** (e335c92: 128×100 frames, 16 colours; 7 tests) + **Gloom Totem** (4c140fc: 32×28 frames, 14 colours; 6 tests), the 5♠ sentinels, both monstrous archangels; 5♠'s Angel moved to x 28 and its dip drained (the session) | builder B9 |
| T13 ✓ | Level **6♠** The Drifting Graves (islands, the Hunt) | session (edeb9db) |
| T14 ✓ | **Bell Warden** (aed6816: a human bell-ringer, 96×64 frames, 16 colours, variants `bell` and `censer`; 11 tests); the shared push-slow `enemies/slow.ts` (the Totem moved onto it); 6♠'s warden moved off the roof-hatch ladder (the session) | builder B10 |
| T15 ✓ | Level **7♠** The Falling Sky (shaft, the Pursuit) | session (edeb9db) |
| T16 ✓ | **Scythebearer** (9fefae5: a human executioner, `reaper` and `headsman`, 160×96 frames, 15 colours; 10 tests); its sweep cuts `-` clouds (a workaround, Request #14); 8♠'s crossing brute fixed to the reaper (the session) | builder B11 |
| T17 ✓ | Level **8♠** The Reapers' Nave (hollow, the Siege) | session (edeb9db) |
| T18 ✓ | Level **9♠** The Ink Rookery (loop, the Nest) | session (edeb9db) |
| T19 | **Hollow Reaper** (elite, 10♠; `boss-design`) | builder B12 |
| T20 ✓ | Level **10♠** The Hollow Choir (hub, the Crucible) | session (edeb9db) |
| T21 ✓ | Re-cut **3♠** for combat: four flat 6-high floors up zig-zag ladders, a fight on each, the fall down the west face to the gate (28×34, air 625, threat 7.4 (6–9) / 7); 2♠ and 4♠ checked and kept (flat floors, ladders; 4♠'s one 3-tile hop onto the plinth is optional, the planks drop you there) | session |
| T22 | Kit extras: the Collapsing Cloudbank, the nest pod, the bearer's look, skins, `firmament-*` props, the Ace sanctum skin + `fountain-basin-S` | builder B13 |
| T23 | Smoke (each level loads, locks, clears), Handoff, the gate (brief §7) | session |

## The reaping (♠'s combat identity; the user: "mostly heavy hitters", "fair course design")

♦ is a fast warband; ♠ is the opposite: **few, big, deliberate hitters**. Every ♠ foe swings like it means it: a long readable windup with anticipation (a lean back, the weapon raised, the glint on its edge), a huge committed strike with a smear and a camera kick, follow-through, then a real punish window. Fairness comes from **one heavy at a time** and room to dodge, never from weak hits.

- **Tokens** (`enemies/reaping.ts`, as ♦'s `warband.ts`): at most **1 melee** windup/strike and **1 ranged** throw in flight around Nil, starts ≥ 40 ticks apart, so two big swings never land on the same beat. The Elite claims by right; the Mourning Angel takes the melee token too.
- **Windups 60–96 ticks** (≥ 54, the glint on the attacking part from ≈ 6 ticks before the strike: `glintAt`), **recoveries 0.6–1.2 s** (the punish), cooldown ≈ 2.0 s. A hit during a windup never cancels a brute's or the Elite's (heavy), but spoils the small foes'.
- **Weight**: the strike emits `shake` 0.12–0.3 (more the bigger the foe), a ground-impact puff of cloud and ink, and its own cue; big foes take little knockback (0.2–0.5).
- **Damage**: 1 heart, but the Scythebearer's sweep and the Elite's reap and Reaping Line are **heavy** (2), as BIBLE §3.3 and §13.3 say. Big strikes from M/L foes shove Nil (a `ctx.push`, ≈ 2.5 tiles) so a hit reads as heavy without costing more.
- **Aware**: 7 tiles (crawlers), 10 (others), 14 (Elite); they lose interest 4 s unseen. Slow movers (1.0–1.6 tiles/s): you choose when to engage.
- **Levels**: wide flat floors where a heavy hitter fights (room to back off its reach and come back in the punish), no foe placed on a jump's landing, no hazard inside a heavy hitter's swing, ladders for climbs over one jump, gates outside every lock.

## Roster and variants (T01; starting values: builders tune and log them; ids kebab-case; cues `enemy.<id>.*`)

Each def's variants share role, size, hitbox, HP and threat (♦'s `variantOf`: the prop `variant`, else a hash of the run seed, spawn cell and id); a variant is a palette or gear swap drawn as extra camelCase clips plus its own twist. All ink-black foes keep a lit accent (crimson or violet eyes, a pale mask, a pearl or bronze edge) so they pop on white cloud.

| Enemy | Role, size, HP, threat | Look | Moves (tell → action → punish) | Variants |
|---|---|---|---|---|
| **Inkling** | crawler S 14×12, 20, 1 | A fallen cherub (T10): a plump grey-porcelain infant crouched on its hands, a cracked face (crimson eye points, an ink tear and drip), stubby ink wings with pearl tips, a tilted tarnished halo | Hops 1.5 tiles toward Nil every 0.8 s: a 54-tick squash (eye glint) → the hop (contact 1). On death splits into 2 `inklet` (minion S 8×7, 8 HP, no gold: 54-tick squash → 1-tile hops) | one look |
| **Gravedigger** (new) | crawler M 14×28, 30, 1.5 | A broad-shouldered human gravedigger (T10): a weathered, stubbled face in profile (crimson eye points), a knee-length mourning coat over dark trousers and boots, work gloves, a battered stovepipe hat, a huge iron spade | Lumbers 1.0 (patrol) / 1.6 (aware), stops ≈ 1.6 tiles off | `digger`: **Grave Slam**, a 78-tick heave (spade high behind his head, glint on the blade) → the slam in front (reach ≈ 2.2 tiles, waist to floor), a cloud-and-earth burst, shake 0.2 → the spade stuck 0.8 s. `sexton`: a lantern on a chain-pole; **Lantern Sweep**, a 72-tick swing back (glint) → a long low sweep in front, knee-high (reach ≈ 2.6 tiles): jump it → 0.6 s |
| **Wraith** (B4) | flitter S 16×16, 20, 1.5 (gold 1, knockback 0.8) | The seraph wraith (T10): a cracked porcelain face in an ink cowl wreathed in six ink wings with pearl tips, a violet soul-light under the chin, three wisp strands dithering out; 56×48 frames | Floats ≤ 2 tiles/s through walls (`collides: false`) to a hover point 2.6 tiles off Nil, 0.45 over his middle. **Swipe** (melee; from the hover point, Nil within 3 tiles, in the open): a 60-tick rear-back (glint 54) → a 3-tile lunge at 12 tiles/s (≤ 40° off level), claws 14×14, 1 heart → 0.6 s drift back, 2 s cooldown; a hit in the rear-back spoils it. **Intangible** 1 s in every 3 s of drifting (never in a swipe; hits pass; it keeps ≥ 1.8 tiles off) | one look |
| **Archangel** (new; B3) | flitter M 20×30, 40, 2.5 (gold 2, knockback 0.3) | Pearl-gold armour, a faceless helm with a crimson visor slit, a halo ring with a circling shimmer, white-violet tabard, cloud-white wings tipped in ink (violet undersides), a spear of pearl light; (T10) four watching eyes among the feathers, a halo of eight thorns | Holds station 3.1 tiles above Nil's floor, 4–5.5 off to its side, drifting ≤ 1.5 tiles/s. **Judgement Dive** (melee): an 84-tick rise (glint 78) → a straight dive at 14 tiles/s to Nil's mark + 0.75 (3–7 tiles, 12–70° down), 1 heart, a 2-tile shove → lodged or hanging 0.9 s (the punish) → back up 0.8 s. **Sanctus Pillar** (ranged, Nil > 6.5 off): a 72-tick marker that tracks then locks (glint 66) → a column of light 32×64, 1 heart, 12 ticks → 0.8 s. A hit never cancels a windup | one look |
| **Scythe Acolyte** (B5) | ranged M 22×30, 30, 2 (gold 1, knockback 0.3) | A hooded ink robe with a pearl hem and seam, faint violet runes, a gaunt human face under the hood (pale skin, hollow cheeks, dark-ringed crimson eyes; T10), a crescent scythe with a pearl edge; the robe hangs 7 px over the floor (the body is grounded, the art floats) | Glides 1.2 tiles/s to keep its band; throws on the ranged token with Nil's feet within 0.6 tiles of its own and a clear line: a 72-tick wind (glint 66; the blade swung low past the waist) → the scythe (minion `acolyte-scythe`, 28×28 spin of 8 drawn frames, its 12×9 blade bites) out 7 tiles at 12 tiles/s, braking over the last 1.5, then home to the hand → `catch` 22 ticks → 0.6 s recovery (the punish) → 2 s cooldown; unarmed while it flies; a hit in the wind spoils it. The scythe is a pogo surface (its bite off 18 ticks after a blow from above) | `acolyte`: keeps 5–8, throws at 2–7: a flat throw, the blade's lowest pixel 15 px over the floor (crouch under or jump it). `abbess` (a nun's white wimple under a tall peaked veil, bronze reliquary; T10): keeps 3.5–5.5, throws at 2–5.5: a lob 2.4 tiles over the line lands behind Nil and skims back 1 px over the floor (jump it) |
| **Gloom Totem** | sentinel S 14×16, 40, 2.5 | A monstrous archangel totem (T12): three weeping angel faces stacked in ink-veined pearl stone, stone wings folded at its sides, bronze bands; the top face's violet eye opens on the wake | Every 4 s: a 72-tick wake (eye glow, glint) → a dark zone radius 3 for 1.5 s; slows Nil 40% (no damage; built T12 with the fallback: a counter-push of −0.4 × Nil's own vx a tick, once per tick however many totems; Request #13); wakes with Nil within 6 tiles | one look |
| **Mourning Angel** (new) | sentinel L 20×44, 50, 2.5 | A towering weathered pearl-stone archangel (T12): a blank weeping face with ink tears glowing violet, folded wings whose feathers open into eyes as it raises the sword, a great stone sword point-down | Never moves; turns to face Nil in 0.8 s; **Judgement**: a 90-tick raise (wings spread, glint on the blade's tip) → a cleave down in front (reach ≈ 3.5 tiles), a crack of cloud, shake 0.3, a 2.5-tile shove → the sword stuck 0.8 s (its head and shoulders a pogo target); 2.4 s between (built T12: the blade's arc 2.75 tiles, a knee-high crack of cloud to 3.5 (hop it), stuck 96 + wrench 60 ticks; the whole body a pogo target; turns about in 96 ticks) | one look |
| **Bell Warden** | warden M 28×36, 60, 3 | A tall human bell-ringer (T14): a gaunt, stern face under a grey-violet cowl, a bronze funeral bell carried as a shield, a mallet | Patrols 1.2 behind the bell (frontal side swings and shots clang; pogo, behind, the Maul break through); **Toll**: a 54-tick raise (glint) → the bell rings: Nil within 2 tiles is shoved and dazed 0.5 s (fallback for "stunned": a push, a Request if needed); **Bell Bash**: a 72-tick wind → a 1-heart bash, 2-tile shove (built T14: the toll at 1.6 tiles (censer 2.0) when Nil is behind, over him or just bashed, a 54-tick raise, ring reach 2 (censer 2.5), a 2-tile shove and a 60-tick daze through `slow.ts`, no damage; the bash at 2.2, a 72-tick wind, 1 heart; a 0.5 s turn; the bell clangs frontal swings and shots (the censer's only swings) and is off guard through the toll and the haul; knockback 0, Request #8) | `bell` (bronze bell, mallet), `censer` (a smaller bell on a chain swung overhead, reach 2.5) |
| **Scythebearer** | brute L 52×56, 80, 4 | A towering human executioner (T16): a hulking hooded man in an ink cassock, a gaunt grey face with crimson eye points, scarred bare forearms, a scythe taller than himself | Walks 1.2; **Sweep**: a 108-tick wind (the scythe drawn round behind, glint) → a 180° arc, radius 4 tiles in front, **heavy** (2); the sweep dissolves `-` clouds it touches → 1.0 s | `reaper` (the sweep), `headsman` (an overhead chop that sends a floor shockwave 3 tiles each way: jump it). Built T16: hitbox 32×56 (the body; 52 is the scythe's silhouette), closes to 2.6 tiles, a 0.5 s turn; the sweep at 3.6 tiles, 108-tick wind, a 180° arc of 4 tiles about his shoulders, 2 hearts, a 2.5-tile shove, 1.0 s haul, 1.2 s cooldown; the chop at 3 tiles, 96-tick wind, reach 2.5, 2 hearts, its shockwave 3 tiles each way at 12 tiles/s, 10 px high, 1 heart; no view glow (Request #12) |
| **Hollow Reaper** | elite L 64×72, 150, 8 | The fallen archangel (T19): a vast hollow ink robe, its hood framing a cracked porcelain archangel face with crimson eyes, four tattered ink wings with watching eyes, a pearl crown of thorns, a vast scythe | `boss-design`: teleports between ink pools (a 60-tick pool tell); scythe combo (66 ticks); downward reap (84 ticks, heavy); **Reaping Line** every third move: a 96-tick tell → a full-width sweep at foot height (jump it) | one look |
| **bell** (hazard) | hazard S, never dies | A bronze funeral bell on a pearl yoke, hung from the tile above (`ceiling: true`) | `pogo: true`, `onHit` 0, rings and swings on every hit; contact 0 | — |

## Theme table (T01; BIBLE §5.5, §6.1; each row's name, landmark and signature go in the level's `notes`)

Combat rules from ♣ T24 and ♦ T25/T30/T31, kept from the start: flat floors where foes fight (walkers never climb a step), rooms the camera holds (≤ ≈ 20 rows), tiers 4 apart, a ladder `H` for any climb over one jump, locks as mini-rooms (a seal, both gates slam, waves), passages ≥ 5 high, the gate outside every lock, no stray chunks; out of doors the air is `:` so the painted sky shows.

| Rank | Name | `shape` | Setup and new role | Landmark | Signature feature (kit, used freshly) | Plan: grid ≈, air ≈, route, threat |
|---|---|---|---|---|---|---|
| 2 | **The Mourners' Causeway** | `gallery` | Pilgrim's Path; crawler (Inkling, Gravedigger) | The abandoned funeral bier under a bronze bell hung from a cloud pendant, mid-causeway | **Dissolving clouds**: a row of puffs over a shallow cloud dip (a fall costs a walk back), then a row over a short ink-mire pool (mild stakes) | 48×19, 485 (built, T06); west → east along one cloud bank under the sky; 2 seals; 3 crawler slots (≈ 3.75) |
| 3 | **The Tolling Spire** | `tower` | The Ascent; flitter (Wraith, Archangel) | The pearl bell tower rising from the cloud sea, its great bell in the open belfry | **The tower climbed floor by floor** (re-cut T21, combat first): ladders zig-zag west, east, west through four flat 6-high floors, a fight on each, while the flitters drift through the stone between them; from the belfry's west arch, one long fall to the gate | 28×34, 625 (built T07, re-cut T21); porch → ringing chamber (seal 1) → bell hall (seal 2) → belfry (seal 3) → the drop; 2 flitter + 2 crawler slots + an Inkling (7.4) |
| 4 | **The Cloister of Scythes** | `hollow` | The Ambush (one seal locks the cloister, 2 waves); ranged (Scythe Acolyte) | The roofless pearl cloister, the broken saint's plinth in its garth (candles at its corners, seal 3 on it) | **Pogo bells** hung from cumulus adrift over the acolytes' bridge, over solid planks and never required: ring them, or vault an acolyte's scythe off them | 47×25, 570 (built, T08); in by the west walk, the plinth seal locks it; 10.3 with the waves |
| 5 | **The Belfry Stair** | `terraces` | Trapwork; sentinel (Gloom Totem, Mourning Angel) | Belfry frames down the stair, the great bell over landing B | **The Mourning Angel on landing B** (its cleave times the crossing) over a short dissolving-cloud dip; the Ringers' Hall a two-wave lock; flat landings joined by plain drops, a ladder back up beside each | 70×28, 765 (built, T11); NW → SE down four landings; 5 seals; threat 14.1 (12.5–16) / 13 |
| 6 | **The Drifting Graves** | `islands` | The Hunt (3 of 6 seals on fleeing bearers); warden (Bell Warden) | The sky cemetery's mausoleum on the middle island | **Dissolving bridges** (safe at a run) and ladders up from the cloud sea join three flat-topped islands; bearers flee across the mausoleum roof, the cloud sea and the east island; Bell Wardens hold the bridgeheads | 72×26, 995 (built, T13); W → E; 3 seals + 3 bearers; threat 16.4 (15.5–17.5) / 16 |
| 7 | **The Falling Sky** | `shaft` | The Pursuit: the Collapsing Cloudbank from above (0.9) | The broken spire's crown under the open sky | **Four flat tiers** down the shaft, the drops alternating east and west with a ladder back up beside each; the scriptorium and the crypt are two-wave locks (the cloudbank holds while locked) | 36×47, 1084 (built, T15); crown → four tiers → the crypt gate; 7 seals; threat 20.6 (19–22.5) / 19 |
| 8 | **The Reapers' Nave** | `hollow` | The Siege; brute (Scythebearer) | The crossing open to the sky under the vault's hanging ribs | **One wide flat nave**: the Scythebearer at the crossing, a brute in the undercroft, triforium galleries up ladders, the chancel a two-wave lock before the gate | 90×30, 1394 (built, T17); W → E; 8 seals; threat 23.1 (22–24) / 22 |
| 9 | **The Ink Rookery** | `loop` | The Nest (every seal an ink pod) | The rookery tower at the east end | **A ring**: east along the high cloud road (pods on its banks), down the rookery ladder, west along the low cloister road through two bay locks; the watchtower ladder closes the ring at the gate | 94×26, 1460 (built, T18); 9 nests; threat 26.1 (24.5–28) / 25 |
| 10 | **The Hollow Choir** | `hub` | The Crucible (3 `seal` locks, the last against the Hollow Reaper) | The crossing under the shattered dome; the choir stalls where the Reaper waits | **Three trial rooms** off the crossing: the WIDE nave (a brute first), the TALL bell tower (a gallery up a ladder, flitters, a bell), the OPEN choir (the Hollow Reaper as the last wave); the gate in its own alcove | 94×32, 1559 (built, T20); 10 seals; threat 28.4 (26.5–30.5) / 28 |

Shapes: 8 kinds (`gallery`, `tower`, `hollow` 4 and 8, `terraces`, `islands`, `shaft`, `loop`, `hub`), never one on consecutive ranks; rank 3 is a `tower` (§6.1 asks shaft or tower), rank 7 a descent (the threat comes from above). Every level uses only roles introduced at its rank or below; heavy roles carry the slot lists from rank 4 up (ranged, sentinel, warden, brute), the small foes are support.

## Texture plan (T01; the user: "design what textures will be used"; colours `SPADES` only, plus the universal glint)

♠ Pale Firmament (BIBLE §12.3): an overcast white sky, eerie cloud terrain with grey-violet shadows, pearl ruins and bronze bells; the ink-black foes are the darkest things on screen. **Terrain stays mid-value and low-contrast** (cloud greys and violets; white only on lips) so Nil and the ink foes pop (brief §6.5).

| # | Sheet | What | Ramps | Read by the view | Used in |
|---|---|---|---|---|---|
| 1 | `spades-cloud-tiles` (47-blob, `tiles.ts`) | Cloud terrain: shaded white puff domes on every open edge over a flat lavender body with sparse flecks and folds; lit lip, darker interior (`spades-tiles`, the shared painter's pearl masonry, is kept for `sanctum-S`) | cloud 0–4, shadow 1–2 | yes | every level |
| 2 | `spades-cloud-mech` backwall | Interiors only (ruin halls, the spire's core): violet ashlar, low contrast | shadow 1–2, violet | yes | 3, 4, 7, 8, 10 interiors |
| 3 | `spades-mech` | One-way: pearl-stone slabs with bronze brackets; spikes: ink thorns with crimson-white tips; `-` dissolving cloud: a lighter, wispier puff; `&` updraft: pale streaks; `~` ink mire: ink with a violet sheen line; `|` bronze bell-chain; `H` pearl ladder; `!` pearl portcullis | pearl, ink, cloud, bronze | yes | every level |
| 4 | `spades-far` (packs + paint, 0.1) | A dithered overcast sky; the veiled sun (Cemetery moon-whirl); a far towering cumulus (Day-Platformer); Glacial lone clouds, horizon and cloud-sea bands | sky, cloud, pearl | yes | out of doors |
| 5 | `spades-mid` (packs + paint, 0.3) | Floating pearl ruins on cloud islands (a bell tower, an arcade, an angel, columns; chains and bells) over Gothic-Horror's lit cumulus and a Glacial band | cloud, shadow, pearl, bronze | yes | out of doors |
| 6 | `spades-near` (packs + paint, 0.6) | Belfry frames, a ruined spire, a grave cross and the Cemetery graveyard in grey-violet silhouette, half sunk in two Glacial bands | cloud, shadow, bronze | yes | out of doors |
| 7 | `spades-fg` (1.3) | A storm hem with four inverted cathedral spires and a bell (rising from below once flipped), dark grey-violet with a lit edge, never ink (the foes stay darkest), short so they never cover a threat | shadow | yes | every level |
| 8 | `spades-decor` | Top: cloud tufts, pale feathers, a mourning candle stub; bottom: cloud drips and wisps; side: cloud curls | cloud, pearl | yes | every level |
| 9 | `spades-props` (the `lantern` skin) | Mourning candles: a cluster on the floor, a hanging censer under a ceiling; warm pearl light | pearl, bronze, ink | yes | every level |
| 10 | `spades-skins` | Phase-4 slots (CLUBS Request #2): oneway, spikes, crumble, liquid, updraft, vine | as row 3 | Phase 4 | — |
| 11 | `spades-threat` | The Collapsing Cloudbank: a falling grey-violet front with ink reapers' hands clawing from its lip | cloud, shadow, ink | Phase 4 | 7 |
| 12 | `spades-nest`, `spades-bearer` | An ink pod in a pearl cage (wobble, hatch, broken); the bearer's pearl reliquary with the ♠ | ink, pearl, violet | Phase 4 | 6, 9 |
| 13 | Props (`firmament-*`) | Bells in belfry frames, broken statues, mourning candles, the funeral bier, gravestones, pearl columns, a reliquary, a weeping angel plinth | all | Phase 4 (Request #10) | all |
| 14 | `sanctum-S` + `fountain-basin-S` | A cloud temple with pearl columns, warm pearl light (darkness ≤ 0.07); a 48×32 spade-shaped pearl basin | pearl, cloud | yes (BAZAAR's `A*`) | Aces |

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | Roster row `row('S', 'crawler', 'M', 'gravedigger', 'Gravedigger')` after the Inkling's (nests still hatch the Inkling, the first ♠ crawler) | The user's ask: "mostly heavy hitters", "lots of smooth characters" (as ♦ #16, ♣ #20) | High | Applied (T02) |
| 2 | Roster row `row('S', 'sentinel', 'L', 'mourning-angel', 'Mourning Angel')` after the Gloom Totem's | The same ask: a heavy sentinel for 5♠ up | High | Applied (T02) |
| 3 | Roster row `row('S', 'flitter', 'M', 'archangel', 'Archangel')` after the Wraith's | The user: "one of them should have an archangel style feel" | High | Applied (T06) |
| 4 | Projectile sprites with frames (`SHOT_ATLAS`, `projectileTexture`): a spinning scythe | B2: projectiles draw one frame; the Acolyte's boomerang scythe should spin | Medium | Open (workaround: a minion actor) |
| 5 | A `pogo` flag on projectiles | B2: the returning scythe is a pogo surface (the roster row); projectiles are not | Medium | Open (same workaround) |
| 6 | A silent absorb from `onHit` (0 always reads "blocked", a clang) | B2: the bell rings on a hit; the clang muddies it | Low | Open |
| 7 | An `Actor.intangible` flag: hits pass silently and contact damage stops | B3, B4: the faded Wraith can only clang (`onHit` 0), and its contact still hurts (worked around: it keeps 1.8 tiles off Nil while faded) | Medium | Open |
| 8 | A `heavy` def flag: no micro-stun on a side hit, or keep the anim through it | B3: `knockbackFor` gives an M foe with knockback 0.3 a 2-tick stun that resets `animTick`, restarting long windup clips (worked around with held `brace` / `praise` clips) | Medium | Open |
| 9 | Free flight keeps its sub-step remainder | B4: `ActorSystem.integrate` moves a `collides: false` actor by `Math.round(vx·DT·SUB)` (32 sub-steps a tile), so a drift under ≈ 1.9 tiles/s never moves and faster ones are quantised; it should carry a remainder as `moveX`/`moveY` do (worked around: the Wraith's `fly()` keeps an exact position and seats the body each tick) | Medium | Open |
| 10 | `ctx.spawn` returns the child and keeps the current actor | B4, B5: it returns nothing and clears `cur` after the child's `init`, so a later `ctx.shoot`/`ctx.spawn` in the same tick loses its owner (worked around: a module-level "pending owner" read in the scythe's `init`, spawning last) | Low | Open |
| 11 | Per-variant `hurt` (play `hurt<Variant>` when the sheet has it) | B5: the framework always plays `hurt`, so the abbess flashes the acolyte's look for the 2-tick stun | Low | Open |
| 12 | An optional `{ x, y }` offset on the def's `view.glow` (the eye glow) | B8: `src/phaser/actorView.ts` puts it at the top 22% of the hitbox, so on the Gravedigger (face in profile at the front of a broad body) it shows as a red dot on his back | Low | Open |
| 13 | A real slow an enemy can put on Nil (`ctx.slow(factor, ticks)` or a speed scale on his feel), never stacking, seen by the validator | B9: the Gloom Totem's 40% slow is a per-tick counter-push against Nil's own vx; it works only because pushes apply after his move and the speed read leaves out wind and pushes, so a Phase 4 change to either breaks it silently; the Bell Warden's daze shares the workaround (B10, `enemies/slow.ts`); add a real stun (Nil can't walk or attack) so the bible's "stunned" is exact | Medium | Open |
| 14 | `ctx.crumble(tx, ty)` (start a cell's own dissolve: its shake, timing and body guard on return) and a read of a cell's glyph or type | B11: the actor ctx can't; the Scythebearer reads `-` cells from the current card's layout (`ctx.run.deck.current`, offset by the 2-tile bound), cuts them with `ctx.setTile(x, y, '.', 360)` and holds a returning cell open 12 ticks at a time while Nil is inside (the restore doesn't check bodies) | Medium | Open |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|
| 1 | T16 (B11) | If the Scythebearer dies with cloud cuts pending, nothing holds a returning cell open, so Nil could stand inside a `-` cell as it reforms (rare; Request #14 fixes it at the root) | `enemies/scythebearer.ts` | Open (low) |

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-07 | `p3/spades` branches from `main` (abf9ee9), not the `slice` tag: `main` holds the animation kit, ladders `H`, the threat hold during locks and the open-air backwall rule the ♣/♦ upgrades rest on (the user: "the same workflow as the other two cards") | branch |
| 2026-12-07 | **Heavy hitters** (the user): ♠'s identity is few, big, deliberate foes (the reaping, above); two new heavy roster rows (Gravedigger crawler M, Mourning Angel sentinel L) so even ranks 2–5 roll heavy hitters; the small bible foes are support | roster, theme table |
| 2026-12-07 | Scope of session 1 (the user): all nine levels designed, only 2♠–4♠ built, with the enemies they roll (Inkling, Gravedigger, Wraith, Scythe Acolyte) and the bell | plan |
| 2026-12-07 | The Firmament paints its own terrain and planes (`assets/spades/tiles.ts`, `backdrops.ts`, run from `kit.ts` during `art:build`): the shared painter draws rock. Clouds are flat pixel tones cut by crescents (front-most puff per pixel; a lit crescent and rim up-left, shade on the right flank, a one-step fold over the puff behind), not sphere shading (read as balls) or metaballs (craters, streaks) | T04 |
| 2026-12-07 | The backdrops are rebuilt on the sample packs (the user: "make sure you make good use of the texture packs i have provided (where applicable). i especially want the background to look really nice"): Glacial Mountains' clouds, the Cemetery's moon-whirl and graveyard, Gothic-Horror's and Day-Platformer's cumulus, stamped at 1× and remapped colour for colour onto `SPADES`; the isles, ruins, belfries and spire stay painted. Each plane is composed around its middle row (the view centres it and slides it only scroll × camera travel) | T06 |
| 2026-12-07 | The user: "i would also like the creatures to be mystical, and one of them should have an archangel style feel": every ♠ foe reads mystical (halos, pearl light, drifting cloth, runes, not plain ghouls); the Archangel joins as a flitter M (Request #3) | roster |
| 2026-12-07 | The user: "make sure theres no ropes anywhere, and no super precise jumps/puzzles": no `rope` entities or `|` vines in ♠ levels (ladders `H` for every climb), no gallows in the art (belfry frames, bells on chains); every jump has a tile of slack and a wide landing, no puzzles; pogo bells only over solid floor and never required | levels, art |
| 2026-12-07 | The Acolyte's boomerang scythe is a stream-local minion actor `acolyte-scythe` (off roster, gravity 0, collides false, `pogo`, `onHit` 0; out 7 tiles at 12 tiles/s, then homes to its owner) until Requests #4–#5 land | T05 |
| 2026-12-07 | Archangel tuning (B3, from the brief): station band 4–5.5 tiles (at 6 it sat on the pillar threshold and kept casting), pillar range 6.5, dive length "distance to the mark + 0.75, 3–7 tiles" (a flat 5 stopped short of Nil from its station), hover 3.1 tiles, spear reach 22 px (the art's tip) | `enemies/archangel.ts` |
| 2026-12-07 | Updraft columns stand in open air: each `&` cell keeps a `:` neighbour (a tile of sky between a vent and any balcony end), else the open-air rule leaves a backwall behind it (bricks in the sky). The ♠ updraft frame is streaks of pearl light with gold heads, readable on sky and cloud | 3S, `tiles.ts` |
| 2026-12-07 | Bells hang only from solid tiles (the seating looks up with `ctx.solid`: a one-way can't hold one), and a bell under a continuous solid ceiling bonks Nil's head on the pogo (2.5 tiles of bounce under ≤ 3 tiles of chain). So the bells are toys, never routes (a bell-pogo up five tiles would be the precise move the user ruled out): in 4♠ they hang from small flat-bottomed cumulus over the bridge, their tops 3 tiles over the planks | 4S |
| 2026-12-07 | 4♠'s bridge is one-way planks (drop through to the plinth after seal 2, no climb down); the plinth splits the floor, so a flat scythe never crosses it (cover); every wave spawns at the floor's ends or under the bridge's end, never over the plinth | 4S |
| 2026-12-07 | Wraith tuning (B4): the swipe starts within 3 tiles (from its 2.6-tile hover); gold 1, knockback 0.8; cues follow the framework's `enemy.<defId>` (`enemy.wraith.*`), so the Acolyte's are `enemy.scythe-acolyte.*` | `enemies/wraith.ts` |
| 2026-12-07 | Acolyte tuning (B5): the body is grounded and only the art levitates (keeps `canStep` ledge safety exact); the abbess keeps 3.5–5.5 and throws at 2–5.5 so her lob always clears Nil's head; the flat throw flies low enough to crouch under (checked against `FEEL.crouchH`); the scythe bites through its own blade box (def contact 0) and times out after 4 s | `enemies/acolyte.ts` |
| 2026-12-08 | The crawlers' mystical pass (B6; the user: "creatures to be mystical"), art only: violet runes on the digger's blade that light through the windup (pearl on the glint), a pearl-to-violet soul-wisp curling from the sexton's lantern, a pearl hat-band glint; a violet rune on the Inkling's flank (a spark on the inklet) that glows over the idle and flares in the squash, a pearl drip glint. The Gravedigger sheet is now at `art:build`'s 16-colour cap: a new colour there fails the build | grids |
| 2026-12-08 | **Combat first** (the user: "make sure the levels are more focused on fighting enemies and less on navigating messy jumps"): every route walks; tiers join by plain drops with a ladder back up beside each; climbs by ladder only (no updraft or bell routes); dissolving clouds only as short bridges or dips crossed at a run (the 96-tick crumble delay is far longer than a 5-tile run); every lock a two-wave mini-room, gates outside; 3♠'s updraft tower to be re-cut (T21) | levels |
| 2026-12-08 | **The look** (the user: "clean up the enemies so they look a little more human, or monstrous archangel type"): the small foes become fallen cherubs and seraphs (porcelain faces, ink wings, pearl tips, halos); the human foes (Gravedigger, Acolyte, Bell Warden) get clear human faces and bodies; the big ones (Mourning Angel, the Gloom Totem as a stacked totem of angel faces, the Hollow Reaper as a fallen archangel) are monstrous archangels | roster, grids |
| 2026-12-08 | `p3/spades` lives in the worktree `spade-levels-enemies-d06e99`, fast-forwarded to `main` 2e224b8 (the Kings' rework); the session 1 worktree is detached at 5284e07 | branch |
| 2026-12-08 | SpriteCook holds 4 credits (the cheapest useful sprite costs 12): the ♠ art stays hand-drawn grids; a top-up would allow Kings-style pose sheets | art |
| 2026-12-08 | Unbuilt foes are placed by id with `props.role` (Mourning Angel, Bell Warden, Scythebearer, Hollow Reaper), so `levels:check` and the roll price them before their builders land (role placeholders in game until then); the Elite comes as the last wave of 10♠'s choir lock (`role: 'elite'`) | levels |
| 2026-12-08 | 5♠: the Mourning Angel stands at x 28 (was 26) and the dip under the dissolving strip is empty (was ink mire): its 2.5-tile shove from the cleave's reach could throw Nil onto the strip and into the mire, two hits from one (the reaping: no hazard inside a heavy hitter's swing) | 5S |
| 2026-12-08 | The Gloom Totem keeps the 14×16 hitbox though its art stands 19 px (19 would make it an M foe by §12.7); at that size the three faces read mostly as rows of eyes: a polish candidate (a halo, wider wings) if time allows | `enemies/gloomTotem.ts` |
| 2026-12-08 | 6♠: the Bell Warden stands at x 31 (was 28): its ±3 patrol covered the roof-hatch ladder's foot (x 25), and a toll on Nil climbing over it would shake him off the ladder | 6S |
| 2026-12-08 | The push-slow (`enemies/slow.ts`, B10): an enemy cancels part of Nil's own horizontal speed each tick, only the part above what this tick already took, so slows never stack; skipped while Nil has i-frames. The Gloom Totem's gloom (40%) and the Bell Warden's daze (100% for 60 ticks: he can jump, swing and pogo, not walk) use it until Request #13 | `enemies/slow.ts` |
| 2026-12-08 | The Scythebearer's hitbox is 32×56, not the bible's 52×56 (B11): 32 px is his body, 52 the silhouette with the scythe; a 52-px contact box would hurt Nil in empty air. 8♠'s crossing brute is fixed to the `reaper` (its 4-tile sweep cuts the row-17 ledges; the headsman's chop reaches 2.5) | `enemies/scythebearer.ts`, 8S |
| 2026-12-07 | Crumble timing `{ delay: 96, gone: 360 }` ticks (§12.3: fades 0.8 s after the first step, gone 3 s); the foreground and decor never use ink (§12.3: the enemies are the darkest things on screen) | biome.ts |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-07 | T00–T09: branch from `main`; theme table (nine levels), roster (heavy hitters, the Archangel), texture plan; the ♠ biome kit (cloud terrain, mech, decor, candles) and the backdrops rebuilt on the sample packs; foes by builders B1–B6 (Inkling + inklet, Gravedigger, the pogo bell, Archangel, Wraith, Scythe Acolyte + its scythe; the crawlers' mystical pass); levels 2♠ gallery, 3♠ tower, 4♠ hollow (the Ambush); smoke green; merged into `main` (the user's ask). Ended at ~77% context. |
| 2 | 2026-12-08 | (in progress) T10 parts 1–2: the Inkling a fallen cherub, the Wraith a seraph (B7); T11–T20 levels 5♠–10♠ built combat first (terraces, islands, shaft, hollow, loop, hub; levels:check 59/59); T21 3♠ re-cut for combat; T10 parts 3–5 by B8 (the Acolyte, the Gravedigger, the Archangel); T12 the sentinels by B9 (Mourning Angel, Gloom Totem); T14 the Bell Warden by B10; T16 the Scythebearer by B11. Next: B12 the elite, B13 the kit extras. |
