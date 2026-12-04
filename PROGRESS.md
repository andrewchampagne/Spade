# SPADE v2: progress

The living status of the build. **Start every session at the Handoff block.**
- In Phase 3, each stream keeps its own `progress/P3-<STREAM>.md` and does not edit this file. Phase 4 folds those files back in here.
- The protocol (the user's rule, verbatim) is in `CLAUDE.md`. Short version: after every task, the checks pass, then tick, rewrite the Handoff, commit. The Handoff stays current even mid-phase.

## Handoff (rewrite after every completed task)

| Field | Value |
|---|---|
| **Current phase / part** | **Phase 1, part 1**, on branch **`p1/plan`** (`main` holds only the Phase 0 baseline commit). |
| **Last completed task** | **P1-T07:** the eight `docs/phases/PHASE_3_<STREAM>.md` (5.6–7.0 KB; same outline; §8 shared rules identical, md5-checked). Before it the seams were closed: `ActorContext.setTile/flipGravity/run`, role `hazard`, `EnemyDef.pogo`, a richer `TableSequenceApi`; core-pack ids overridable by streams; cue ownership by domain; framework interactables (pedestal, fortune, fountain, chest, tablet) and all movement mechanics moved into Phase 2 (T02, T08). Done: T01–T07. |
| **Next task** | **P1-T08 · `docs/phases/PHASE_4.md`** (≤ 15 KB): P4 tasks with done-checks, merge recipe per stream, full-run e2e design, balance method, Tauri steps. |
| **In-flight state** | None. |
| **How to verify** | `npm run typecheck`, `npm run lint`, `npm test` (4 tests), `npm run dev` → blank 640×360 felt stage on ink at http://127.0.0.1:5190. |
| **Gotchas** | (1) v1 (`D:\ProductionLevelProducts\Spade`) and the demo (`C:\dev\Spade`) are **read-only**. (2) The demo's dev server may hold port 5173: don't stop it. (3) v1's bible is 152 KB: Grep it and read sections, never the whole file. (4) In Bash, never put Markdown backticks inside double quotes: write long scripts to a file first. (5) **Work on `p1/plan`, not `main`** (the user asked for branches); merge `--no-ff` into `main` at the Phase 1 gate. |
| **Open questions for the user** | Asked in P1-T10: sign-off on the spec summary and the palette sheet. |

## Phases

| Phase | State | Brief | Progress |
|---|---|---|---|
| P0: planning handoff | Done (2026-12-03) | (the planning conversation) | — |
| P1: planning and architecture | In progress (branch `p1/plan`) | `docs/phases/PHASE_1.md` | This file |
| P2: core vertical slice | Not started | `docs/phases/PHASE_2.md` (Phase 1 writes it) | This file |
| P3: 8 parallel streams (CLUBS, SPADES, DIAMONDS, HEARTS, COURT, VOID, BAZAAR, UIAUDIO) | Not started; begins after P2's playtest gate and the `slice` tag | `docs/phases/PHASE_3_<STREAM>.md` (Phase 1 writes them) | `progress/P3-<STREAM>.md` (Phase 2 creates them) |
| P4: integration and polish | Not started | `docs/phases/PHASE_4.md` (Phase 1 writes it) | This file |

## Task checklists

### Phase 1 (details and done-checks: `docs/phases/PHASE_1.md` §3)
- [x] **P1-T01:** repo, references, bedrock inventory (`docs/ART_SOURCES.md`), the two questions
- [x] **P1-T02:** scaffold (exact pins, scripts, configs, purity lint, folder tree) and `src/schema/*.ts`
- [x] **P1-T03:** `DESIGN_BIBLE.md` (60 KB or less, Appendix A traceability)
- [x] **P1-T04:** `ARCHITECTURE.md` (35 KB or less, porting map, gotchas)
- [x] **P1-T05:** 6 project skills and `.claude/launch.json`
- [x] **P1-T06:** `docs/phases/PHASE_2.md`
- [x] **P1-T07:** the eight `docs/phases/PHASE_3_<STREAM>.md`
- [ ] **P1-T08:** `docs/phases/PHASE_4.md`
- [ ] **P1-T09:** final `CLAUDE.md`, this file, `docs/KICKOFFS.md`, the palette sheet
- [ ] **P1-T10:** cold reads, fixes, the user's sign-off; Handoff → P2-T01

### Phase 2
Phase 1 writes this checklist; the starting list is in `docs/MASTER_PLAN.md`, P2-T01 … P2-T17.

### Phase 4
Phase 1 writes this checklist; the starting list is in `docs/MASTER_PLAN.md`, P4-T01 … P4-T11.

## Known bugs

None yet.

| # | Found | Bug | Where | State |
|---|---|---|---|---|

## Decisions and deviations

| Date | Decision | Where |
|---|---|---|
| 2026-12-03 | v2 replaces v1. **Simple and sleek**; v1 and the demo are read-only references | `docs/MASTER_PLAN.md`, `docs/reference/V1_LESSONS.md` |
| 2026-12-03 | Stack: TS + Vite; three.js + Rapier (table, ported from the demo); **Phaser 3.90.0 as the level view**; our own pure-TS 120 Hz sim (the demo's controller, ported); Preact UI; Web Audio; Tauri in Phase 4 | MASTER_PLAN §1 |
| 2026-12-03 | Look: 16-bit art discipline with 32-bit-era presentation, on **one 640×360 grid**, integer-scaled (exact at 720p, 1080p, 1440p and 4K) | MASTER_PLAN §2 |
| 2026-12-03 | Level sizes: rank 2 is the smallest card (15×21 tiles), rank 11 (the Jack; Queens and Kings too) is the full card (50×70); `k = 3 + 7(r−2)/9`, size `5k × 7k`. Courts are dealt sideways and play at 70×50. The user asked for "2 smallest, 11 full" | MASTER_PLAN §3 |
| 2026-12-03 | Controls: F interacts, 1 drinks the Invincibility potion (v1's mapping), W/S aims up and down attacks; Q/E/R, Space and Shift as the user asked | MASTER_PLAN §9 |
| 2026-12-03 | Cold read of the Phase 0 package by a fresh agent: 15 findings, all fixed (port-list gaps, dev-tool pins, court size wording, Phase 3 seams and UIAUDIO ownership, the purity-lint convention, CardIds, controls, stale DEMO_FACTS notes) | `docs/MASTER_PLAN.md`, `docs/phases/PHASE_1.md` |
| 2026-12-03 | Every number card: break N pip seals (N = rank) to open the exit at the bottom-right corner index. Nil drops in at the top-left index | MASTER_PLAN §3, §5 |
| 2026-12-03 | Void hand = **4 cards**: Bishop, Cultist, Horror (hidden random order), then the God of Spades. From the user's answer "just 3 void bosses"; P1-T01 confirms | MASTER_PLAN §8 |
| 2026-12-03 | Phase 3 = **8 streams**: CLUBS, SPADES, DIAMONDS, HEARTS, COURT, VOID, BAZAAR, UIAUDIO (the user's choice) | MASTER_PLAN, Phase 3 |
| 2026-12-03 | Graphics: the user will add bedrock io's files to `assets/source/bedrock/`; they are remapped and edited, never shipped unaltered, with provenance in `docs/ART_SOURCES.md` | MASTER_PLAN, art pipeline |
| 2026-12-03 | Save: in memory, as the user said; localStorage behind `?save=local` | MASTER_PLAN, decisions |
| 2026-12-03 | Four weapons in total: the Edge (♠, the starting weapon), Lantern Maul (♣), Glasswing Darts (♦), Ardent Rapier (♥). A holo card's Prism Reel always lands on one of the other three | MASTER_PLAN §9 |
| 2026-12-03 | The four core files live at the **repo root**, as the user named them in v1: `CLAUDE.md`, `PROGRESS.md`, `DESIGN_BIBLE.md`, `ARCHITECTURE.md` | MASTER_PLAN, Phase 0 |
| 2026-12-03 | Once a number is in code, the code is its source of truth; tuning changes are logged here, not re-edited into the bible | MASTER_PLAN, "Numbers" |
| 2026-12-03 | **Boon of Yasuo → Boon of Fūjin** (the user's answer). Id `fujin`; same dash, price 160. `data/boons.csv` stays byte-identical; the rename lives in the boon data | ORIGINAL_PROMPT §4 |
| 2026-12-03 | **4-card Void hand confirmed** by the user: Bishop, Cultist, Horror (hidden random order), then the God | ORIGINAL_PROMPT §4 |
| 2026-12-03 | **Branches** (the user: "use branches where aplicable"): each phase works on its own branch (`p1/plan`, `p2/slice`, `p4/integrate`; streams `p3/<stream>`) and merges into `main` with `--no-ff` at its gate. Replaces "commit on `main` in Phases 1, 2 and 4" | ORIGINAL_PROMPT §6 |
| 2026-12-03 | **Fun first** (the user: "fun to play … simple, visually pleasing visuals … mechanics simple and smooth"): becomes DESIGN_BIBLE §1 pillar 1, with concrete rules (forgiving inputs, one new idea per level, readable silhouettes, short telegraphed attacks, no busywork) | ORIGINAL_PROMPT §6 |
| 2026-12-03 | bedrock io not yet supplied: Phase 2 starts with code-authored sprites; swaps to remapped imports when the files arrive | `docs/ART_SOURCES.md` |
| 2026-12-03 | All pins install as written; npm 11 skips esbuild's postinstall (harmless: Vite 8 uses oxc, tsx still runs) | `package.json` |
| 2026-12-03 | Schema choices: sim units are tiles, tiles/s and ticks (120/s), def hitboxes in px; brains set velocity and the framework integrates; one shared boss state machine, brains fill stages; `SaveStore` is async (a later login is async); pure `ContentPack` vs view `ViewPack` per pack; Joker ids `JK1`, `JK2`, `JKL<n>` (the demo's `JOKER_*` ids are renamed in the port) | `src/schema/*.ts` |
| 2026-12-03 | Shop table said "Invincibility Potion … drink with F": stale. The potion is drunk with **1**; F interacts (controls table wins) | MASTER_PLAN §9, §11 |
| 2026-12-03 | Bible design calls inside the locked decisions (fun-first): one seal hit breaks it; a HUD arrow to the nearest seal when ≤ 2 remain; the rank-7 threat recedes when the last seal breaks; The Ascent loops down-up-down (drop-in top-left, exit bottom-right); nests hatch the suit's Crawler (no new minion art); every seal of rank 9 is a nest, gentle (≤ 2 live, 4 s); Nil's self-light 4 tiles (v1: 3); ♣ darkness 0.75; Heart Tonic is instant (not a belt potion); the chest gives purse + 1 random ware; Ra not re-buyable | DESIGN_BIBLE §1.2, §5.4, §6, §9, §10 |
| 2026-12-03 | Palettes live in code (`src/content/palettes.ts`), not as hex tables in the bible | DESIGN_BIBLE §12 |
| 2026-12-03 | Phase 2 tasks renumbered in execution order (master plan's list refined): 4♣ is P2-T09 (end of part 1), boons T10, table T11, flow T12, HUD T13, audio T14, tools T15, **the user's playtest gate T16** (fixes T16.1…), **handoff + `slice` tag T17** (gate before freeze). `levels:check` moves early (T03) so 4♣ is validated | `docs/phases/PHASE_2.md` |
| 2026-12-03 | Phase 3 independence: Phase 2 builds every movement mechanic and every interactable (shop, Fortune, fountain, chest) so streams only add looks, layouts and content; streams may override `core` ids (CLUBS takes over the Monk and 4♣; UIAUDIO the placeholder cues/overlays); cue ids are owned by domain; RULES tutorial and `credits` belong to UIAUDIO | ARCHITECTURE §4.3, §4.5; Phase 3 briefs |
| 2026-12-03 | Architecture calls: our `FixedLoop` owns the clock and steps Phaser (`game.loop.sleep()` + `game.step`), P2-T04 verifies; one `LevelScene` restarted per level; atlases auto-discovered from `assets/*/atlas/*.json`; grids are `assets/<pack>/grids/*.grid.ts`; camera zoom ≠ 1 only during the dive ease; no mid-run resume | ARCHITECTURE §3, §6, §8 |

## Phase 3 stream requests (Phase 4 copies them here when it merges each stream)

| # | Stream | Need | Priority | Applied in | State |
|---|---|---|---|---|---|

## Session log

| # | Date | Phase / part | Summary |
|---|---|---|---|
| 0 | 2026-12-03 | P0 planning | Studied v1 (spec bloat, no playable level after 6 sessions), the demo's shuffle scene, and the boons CSV. "bedrock io" was not found on disk or the web; the user will supply it. The user answered 3 questions (bedrock, Void hand, 8 streams). Wrote the master plan (approved) and the handoff package. Next: P1-T01. |
