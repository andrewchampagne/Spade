# P3-COURT: progress

The stream's living status (brief: `docs/phases/PHASE_3_COURT.md`). **Start every session at the Handoff block.** Branch `p3/court` from the `slice` tag, in its own worktree; dev port **5195**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Not started. The framework is frozen at the `slice` tag (P2-T17, 2026-12-04). |
| **Last completed** | — |
| **Next task** | Create the worktree and branch (brief §8 rule 5), `npm ci`, then the first item of the brief's §6 order of work. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5195 --strictPort`. |
| **Gotchas** | Framework frozen: changes go in Requests. Never stop 5173/5180/5190. Never push or merge into `main`. |

## Checklist (from the brief's §5)

**Arenas**
- [ ] `J*` the Knave's hall
- [ ] `Q*` the Matriarch's court
- [ ] `K*` the Sovereign's throne room
- [ ] Each reskins by suit (biome tileset by id) and places its suit hazard (BIBLE §14.6); `levels:check` green; previews opened (3 seeds if adds roll)

**Brains**
- [ ] Knave: Lunge, Feint (card-daggers), phase-2 Afterimages (BIBLE §14.3)
- [ ] Matriarch: 3 Wards and immunity, stun window, reform timing per cycle, bullet fan, denial zones, crawler summons (§14.4)
- [ ] Sovereign: Ground Slam, Overhead Cleave, Royal Decree, armoured front, pogo-able crown ×1.5, phase-2 arena change (§14.5)

**The twelve variants**
- [ ] J♣ Lamplit Knave · Q♣ Queen of Lanterns · K♣ King Beneath
- [ ] J♠ Pale Knave · Q♠ Queen of Mourning · K♠ King of the Pale Throne
- [ ] J♦ Crimson Knave · Q♦ Queen of Thorns · K♦ Iron Oak King
- [ ] J♥ Ember Knave · Q♥ Queen of Skies · K♥ Summit King

**Faces and sound:**
- [ ] 12 card-face portraits (126×176, `ViewPack.faces` for `J*`, `Q*`, `K*` painting per suit)
- [ ] Cues `boss.<face>.*` (tells, impacts, roar, defeat), with per-variant overrides `boss.<variant>.*` where a twist needs its own sound
- [ ] Unit tests per kit: windups ≥ 54 ticks with glints, no repeats, phase thresholds, the Matriarch's immunity, the Sovereign's front block; fight length measured with the base kit at tiers 1 and 3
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
