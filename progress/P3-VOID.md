# P3-VOID: progress

The stream's living status (brief: `docs/phases/PHASE_3_VOID.md`). **Start every session at the Handoff block.** Branch `p3/void` from the `slice` tag, in its own worktree; dev port **5196**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Not started. The framework is frozen at the `slice` tag (P2-T17, 2026-12-04). |
| **Last completed** | — |
| **Next task** | Create the worktree and branch (brief §8 rule 5), `npm ci`, then the first item of the brief's §6 order of work. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5196 --strictPort`. |
| **Gotchas** | Framework frozen: changes go in Requests. Never stop 5173/5180/5190. Never push or merge into `main`. |

## Checklist (from the brief's §5)

- [ ] Table sequences `void.deal` (dissolve, the Dealer rises, 4 cards fanned) and `god.reveal` (ViewPack.sequences)
- [ ] Void biome kit (`BiomeDef` `void`, in the `docs/BIOME_KIT.md` format): black cards edged in gold, violet void-fire, floating card debris, starfield parallax, light
- [ ] Arenas `V-BISHOP`, `V-CULTIST`, `V-HORROR`, `GOD` (**card layout**, as the user asked: landscape 70×50 in the gilt frame, 66×46 interiors, drop-in and exit in the two corner nooks; `S`/`E` are errors here)
- [ ] **Void Bishop**: censer smoke, Litany rings with gaps, Pillars of Judgment, Excommunicate; phase 2 healing choir wisps
- [ ] **Void Cultist**: candle blinks, dagger fan, Tether, Ritual (interrupt with 60 damage); phase 2 doubled blinks and a Ritual every cycle
- [ ] **Void Horror**: background colossus, 3 eye stalks with shared HP open in windows, tentacles from ink cracks, gaze beam with rising pillars; phase 2 doubled tentacles, two-way beam
- [ ] **God of Spades**: The Deal (his 39-card deck, suit → attack, rank → scale), The Flip (gravity every 12 s, 1.5 s warning, spade blades), The Last Hand (5 platforms, the weak-point hand, the Ace of Spades sweep with one safe platform); the wide 220×7 bar with notches
- [ ] The God's defeat: his deck shatters, then the flow's "THE DEALER FALLS" (the credits overlay is UIAUDIO's)
- [ ] Faces `V-BISHOP`, `V-CULTIST`, `V-HORROR`, `GOD`; cues `boss.<id>.*`
- [ ] Tests: every attack ≥ 54-tick windup with a glint; phases at their fractions; Void HP fixed (no tier); Ra deals 20%; The Deal's draws seeded and telegraphed 0.8 s
- [ ] Gate (brief §7) passed

## Requests (framework changes for Phase 4)

| # | What | Why | Priority | State |
|---|---|---|---|---|

## Known bugs

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions

| Date | Decision | Where |
|---|---|---|

## Session log

| # | Date | Summary |
|---|---|---|
