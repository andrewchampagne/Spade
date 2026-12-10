# P3-VOID: progress

The stream's living status (brief: `docs/phases/PHASE_3_VOID.md`). **Start every session at the Handoff block.** Branch `p3/void` (from `main` 51a93ec, see Decisions), in its own worktree; dev port **5196**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | P3-VO-T03 done (the user's notes, 2026-12-09). The sky is purple, with crimson and orange licks and a fiery heart. The God is hooded, face hidden, until The Last Hand, where a 1 s unveil burns the hood away. He hovers low enough to walk under, barely (~35 px over the slab; Nil is 30). His sprite and attacks stand off the sky: an ink ring, a dark umbra behind him, a pale bone rim, and white-hot shot cores with no violet. Checks green; looked at in game. Not yet played by the user. |
| **Last completed** | P3-VO-T03. |
| **Next task** | P3-VO-T04: the user plays `?card=GOD&skipShuffle` and judges the hood and unveil, the low hover, the purple sky and the readability; fold in their notes. Then, on their word: the faces `V-*`/`GOD` and the table sequence `void.deal`, or the three Void bosses. |
| **How to verify** | `npm run typecheck`, `lint`, `test` (`tests/void/god.test.ts`), `levels:check V-BISHOP V-CULTIST V-HORROR GOD`, `art:build` (the God's atlas from `assets/void/gen/god.ts`); dev on 5196. In dev, `__VOID__.sim` is the live sim and `__VOID__.room.fight` the fight view. `?god` makes Nil invulnerable. `?nofx` shows the fallback (no shaders: a still inferno, no glow). |
| **Gotchas** | Hooded clips carry the plain names; phase 3 plays the `*Bare` twins (`clip()` in `god.ts`), after `unveil`. Glide has a floor of 1 sub-unit per tick (`easeTo`); per-tick rounding had left him up to 0.78 tiles short. The Browser pane launches from the primary worktree's `launch.json`, so if a snap looks stale, check which worktree is served. A hidden pane throttles the loop. The room installs on the stage actor's `void.arena.install`. The inferno sits under the darkness layer (0.42). The rim and afterimages copy the God sprite (the `void-god` sheet). The `proj-god-*` images are blanked; `shots.view.ts` draws the shots. Hellfire's geyser is a copy of `src/phaser/godBoons.ts` (Request 1). |

## Checklist (from the brief's §5)

- [ ] Table sequences `void.deal` (dissolve, the Dealer rises, 4 cards fanned) and `god.reveal` (ViewPack.sequences)
- [x] Void biome kit (`BiomeDef` `void`): black card stock edged in gilt, violet void-fire liquid, crystal spikes, starry backwall (`assets/void/tiles.ts`); the skies, card debris, starfield parallax and lights are the arena view's (`arena/*.view.ts`)
- [x] Arenas `V-BISHOP`, `V-CULTIST`, `V-HORROR` (flat, the user's ask), `GOD` (the Dealer's table over the abyss, the exit chute under gold gates); card layout, nooks, `levels:check` 4/4
- [ ] **Void Bishop** (waits: the user, 2026-12-08; the card plays the test boss)
- [ ] **Void Cultist** (waits, as above)
- [ ] **Void Horror** (waits, as above)
- [x] **God of Spades**: The Deal (39-card seeded deck, suit → attack, rank → scale, 0.8 s tells), Hellfire, The Flip (12 s, 1.5 s warning, spade blades), The Last Hand (5 one-way card platforms, the revealed card as the only opening, the burning slab, the Ace sweep with one safe card); the wide bar with notches
- [ ] The God's defeat: in-level done (the shatter, the fall burst, the chute's gates open); the flow's "THE DEALER FALLS" not checked
- [ ] Faces `V-BISHOP`, `V-CULTIST`, `V-HORROR`, `GOD`; cues `boss.god.*` done (`cues.ts`), faces not
- [ ] Tests: God done (windups ≥ 54 with a glint, phases, HP fixed at every tier, seeded Deal at 0.8 s, Hellfire timing, the Ace, the chute, determinism, levels validate); Ra 20% not covered
- [ ] Gate (brief §7) passed

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|
| 1 | Export the Chaos geyser and sigil drawers from `src/phaser/godBoons.ts` | Hellfire must look the same (the user); `arena/god.view.ts` carries a copy | Low | Open |
| 2 | A pack hook for steady light pools in the darkness layer | The beams relight the dark by restamping `Fx.light` every 6 frames | Low | Open |
| 3 | `__SPADE__.sim` (the live LevelSim) in dev | Stepping a boss to a beat; the room sets `__VOID__` meanwhile | Low | Open |
| 4 | A per-level light override (`LevelDef.light`) | The GOD arena's fire burns under the Void's darkness 0.42; the inferno is tuned brighter to read through it | Low | Open |

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|
| 2026-12-08 | Branched from `main` 51a93ec, not `slice`: the Chaos boon (Hellfire's look) lives on main | branch |
| 2026-12-08 | V-BISHOP/CULTIST/HORROR flat with the textures; their bosses stay the test stand-ins (the user) | `levels.ts` |
| 2026-12-08 | Hellfire: one volley actor owns all 5 beams (the summon cap is 3); every 84 ticks, outline 108, rise 36, hold 60, fade 48 (the Chaos boon's), ±3.5 tiles of Nil, ceiling to floor through Nil, 1 heart; Hellfire every 3rd beat in phase 1, every 2nd in phase 2, once per Last Hand cycle | `hazards.ts`, `god.ts` |
| 2026-12-08 | The exit: one gate row under a 3-deep pit plus an empty `chute` arena (puts the gates on an arena edge); `god-stage` shuts them on tick 1 (arenas open gates at start); his fall clears them | `levels.ts`, `hazards.ts` |
| 2026-12-08 | Stage actors sit in unreachable air and emit `void.arena.install`; the view builds once per scene | `hazards.ts`, `arena/room.view.ts` |
| 2026-12-08 | Phase 3: one-way card platforms plus a pyre (scorch and hop) instead of crumbling the slab (a respawn loop risk); warded except while the revealed card is open | `god.ts`, `hazards.ts` |
| 2026-12-08 | Hover rows lowered for the camera: upY 15, highY 12 (his hat clears the boss bar; a jump reaches his hem); the Deal card floats at the sim's hand (2.1, 5.2 tiles) | `spec.ts`, `god.ts` |
| 2026-12-08 | Off-screen cues: the Flip warning is screen-edge gold with chevrons; edge arrows point at the safe card and the open reveal | `arena/god.view.ts` |
| 2026-12-09 | The God redrawn (the user: "too silly … more skinny, muscular, and menacing"): gaunt and corded, a crown of black blades, a skull mask with slanted ember eyes and a fire grin, spade pauldrons, a sigil on the chest; same 16 colours, painted by code | `assets/void/gen/god.ts` |
| 2026-12-09 | Smoother animation (the user): 11 tweened clips, 81 frames (idle 12, cast 10, attack 6, settle 6, summon 6, channel 8, lower 6, hurt 3, roar 8, reach 8, death 8), past the boss frame budget at the user's ask; the brain plays settle after the Deal, Ace and reveal, and summon, channel, lower through Hellfire | `assets/void/grids/void-god.grid.ts`, `god.ts` |
| 2026-12-09 | The sky (the user: "a fiery endless void of infinity instead of the god in the background … still have the glowing eyes and have interactions"): the Dealer colossus is gone; a shader tunnel of fire dithered to the palette, six pairs of watcher eyes (follow Nil, blaze while he casts, wince when he is struck, all open on his roar, close after his fall), the swallowed deck, comets; the fire surges with his casts, Hellfire and each phase. A still of it paints the far plane without WebGL | `arena/inferno.view.ts`, `sky.view.ts`, `room.view.ts` |
| 2026-12-09 | The glow (the user: "larger attacks that are glowing with shaders"): a halo post pass per Layer (four dithered steps, mostly light, a little cover); shots redrawn ~1.5× with frames and ink outlines; hit radii up ~25% (orb 5, scythe 8, arrow 4, harpy 6, bullet 4, knight 12, knave 10, wave 10, blade 11 px) | `arena/glow.view.ts`, `arena/shots.view.ts`, `god.ts` |
| 2026-12-09 | The hood (the user: "a hood so you cant see his true face until the final stage"): a spade-peaked hood and capelet over the crown and mask, a black hollow showing only the ember eyes. Phases 1–2 play the hooded clips; The Last Hand opens with a 1 s `unveil` (the hood burns away from the peak, an ember edge and sparks), then plays the bare twins (`*Bare`). 145 frames | `assets/void/gen/god.ts`, `void-god.grid.ts`, `god.ts` |
| 2026-12-09 | Lower (the user: "just enough so you can walk under him barely"): upY 15.6, downY 10.1, highY 12.6, spawnY 14, bob 0.15 tiles. That leaves ~35 px between his flames and the slab (Nil stands 30) and ~36 px between his hood and the ceiling in the Flip. Glide gets its 1 sub-unit floor per tick so he reaches the rows | `spec.ts`, `god.ts` |
| 2026-12-09 | More purple (the user: "more purpley, but still keep elements of fiery red/orange"): the shader has two ramps; the walls are violet (V0–V5) and the fire (crimson, orange, ember, gold) is only in the licks and the heart. Embers stay within 190 px of the centre; the comets are dimmer. The still fallback matches | `arena/inferno.view.ts`, `sky.view.ts` |
| 2026-12-09 | Readability (the user: "make sure that the final boss sprite and attacks are distinguishable from the background"): the glow layers get an ink ring (0.75 under him, 0.85 over); a dark umbra sits behind him; his rim is pale bone (ember in windups, gold when open), and the gold aura shows only when open. Shots, geysers and tells are repainted in fire, white, gold and pink, never the sky's violets (V2–V4) | `arena/glow.view.ts`, `god.view.ts`, `shots.view.ts` |

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-08 | P3-VO-T01: the Void kit, the four arenas, the God of Spades and Hellfire, the arena view (skies, shader, particles, fight effects), 17 tests |
| 2 | 2026-12-09 | P3-VO-T02 (the user's notes): the God redrawn and re-animated, the fiery endless void with its watchers, the glow pass, larger shots; merged to main before it (a6fcec2) |
| 3 | 2026-12-09 | P3-VO-T03 (the user's notes): the purple inferno, the hood and its unveil, the God lowered (and the glide stall fixed), the readability pass (ink ring, umbra, bone rim, recoloured shots and tells) |
