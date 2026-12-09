# P3-VOID: progress

The stream's living status (brief: `docs/phases/PHASE_3_VOID.md`). **Start every session at the Handoff block.** Branch `p3/void` (from `main` 51a93ec, see Decisions), in its own worktree; dev port **5196**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | P3-VO-T01 done (the user's ask, 2026-12-08): the Void kit, the four arenas (three flat, as asked), the God of Spades (the Deal, the Flip, the Last Hand, the fall) with his Hellfire (five Chaos-boon geysers near Nil, 0.7 s apart, each outlined first), and the arena view (painted skies per card, the post shader, particles, the fight's effects). Checks green; looked at in game. Not yet played by the user. |
| **Last completed** | P3-VO-T01. |
| **Next task** | P3-VO-T02: the user plays `?card=GOD&skipShuffle` (and `?void=bishop`); fold in their notes. Then, on their word: the faces `V-*`/`GOD` and the table sequence `void.deal`, or the three Void bosses (the user said "don't worry about the other enemies for now"). |
| **How to verify** | `npm run typecheck`, `lint`, `test` (`tests/void/god.test.ts`), `levels:check V-BISHOP V-CULTIST V-HORROR GOD`; dev on 5196. In dev, `__VOID__.sim` is the live sim: `__SPADE__.freeze(true)`, then `step(n)` to a beat. `?nofx` turns the post shader off. |
| **Gotchas** | A hidden Browser pane stops the game loop (tick 0, no room). The room installs on the stage actor's `void.arena.install` (tick 1, then every 120). Hellfire's geyser draw is copied from `src/phaser/godBoons.ts` (not exported: Request 1). The God's hover rows are camera-framed (`spec.ts` TABLE.god). |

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

## Session log

| # | Date | Summary |
|---|---|---|
| 1 | 2026-12-08 | P3-VO-T01: the Void kit, the four arenas, the God of Spades and Hellfire, the arena view (skies, shader, particles, fight effects), 17 tests |
