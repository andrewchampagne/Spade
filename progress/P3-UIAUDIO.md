# P3-UIAUDIO: progress

The stream's living status (brief: `docs/phases/PHASE_3_UIAUDIO.md`). **Start every session at the Handoff block.** Branch `p3/uiaudio` from the `slice` tag, in its own worktree; dev port **5198**. The protocol (CLAUDE.md, the user's rule): after every task the checks pass, tick, rewrite the Handoff (≤ 3 KB, naming the exact next task), commit.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **State** | Not started. The framework is frozen at the `slice` tag (P2-T17, 2026-12-04). |
| **Last completed** | — |
| **Next task** | Create the worktree and branch (brief §8 rule 5), `npm ci`, then the first item of the brief's §6 order of work. |
| **How to verify** | `npm run typecheck`, `lint`, `test`, `levels:check`; `npm run dev -- --port 5198 --strictPort`. |
| **Gotchas** | Framework frozen: changes go in Requests. Never stop 5173/5180/5190. Never push or merge into `main`. |

## Checklist (from the brief's §5)

**UI**
- [ ] `hud` final (hearts, gold, the card badge (the card's corner index, rank over suit), tier, n/54, objective chip, seal arrow, boss bars, Q/E/R slots with sweeps and states, potions, weapon, boons)
- [ ] `title-card` (brush sweep, stinger), the level banner (the card's index and the level's name: "IV ♣ · The Ambush"), toasts, floaters
- [ ] `pause`, `settings` (volumes, shake, reduced motion, fullscreen), `status` (Tab)
- [ ] `summary` ("THE HOUSE WINS" / "THE DEALER FALLS", stats, the cleared-card strip, the cause, an epitaph) and `credits` (with the credit lines of `docs/ART_SOURCES.md` §4)
- [ ] The table prompt polish (pixel-font brush sweep, card buttons, key caps)
- [ ] **RULES**: the tutorial level (**card layout**, as the user asked: portrait 27×37 in the gilt frame, 23×33 interior, drop-in and exit in the corner nooks; tablets, dummy, 2 seals, no death) and its face (`rules-face` overlay + face painter)

**Music**
- [ ] `table`
- [ ] `clubs`
- [ ] `spades`
- [ ] `diamonds`
- [ ] `hearts` (each with explore + combat layers)
- [ ] `shop` (Motley's waltz)
- [ ] `fountain`
- [ ] `court` (re-voiced per suit)
- [ ] `void`
- [ ] `god` (the Dealer motif escalating per phase)
- [ ] Nil's, the Dealer's and Motley's motifs woven in

**SFX and mix:**
- [ ] The library for `table`, `player`, `weapon.edge`, `ability`, `level`, `ui`, `run` (BIBLE §16.3), layered for weight; `level.exit-open` is the index gate lighting (it lands with the last seal's choir swell), `player.dropin` Nil's fall through card dust
- [ ] Family fallbacks feel right for streams' missing cues; ducking under big hits and title cards; volume settings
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
