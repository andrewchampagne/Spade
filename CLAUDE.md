# SPADE v2

A card-deck roguelike platformer. On page load, a physics-driven 3D deck sits on a candlelit table: shuffle it, then draw. Every card is a hand-built **2D level** in **16-bit pixel art**, with Hollow Knight's mood (a shade darker) and a splash of Hades. Levels are **free-form, themed per card** (not bounded by the card; rolled mob spawns), but the **deck-of-cards feel stays**: you dive into the card, rank = scale and setup, suit = biome, pip seals, the corner index as the exit gate; the shop, Void, God and RULES keep the card's size, and the shop and RULES its gilt frame (the user, 2026-12-04; the Void and God frameless, 2026-12-12; `DESIGN_BIBLE.md` §5).
- Number cards are levels (break N pip seals to open the exit); the suit is the biome.
- Faces are minibosses, Aces are fountain sanctums, Jokers are Motley's shop.
- After the deck comes the 4-card Void hand and the God of Spades.

**Stack:** TypeScript + Vite; three.js + Rapier for the table; Phaser 3 for levels; Preact for UI; Tauri for the desktop exe.

**Goal:** *simple and sleek*, and **fun to play: simple, pretty visuals; simple, smooth mechanics** (the user, Phase 1). v1 drowned in specs and custom engines; don't repeat that (`docs/reference/V1_LESSONS.md`).

## Start here (every session)

Your kickoff line names your phase (in Phase 3, your stream). Read, in order:

| Phase | Read |
|---|---|
| 2 and 4 | `PROGRESS.md` from its Handoff → `docs/phases/PHASE_<n>.md` → its read list (`ARCHITECTURE.md`, `DESIGN_BIBLE.md`) |
| 3 (a stream) | `progress/P3-<STREAM>.md` from its Handoff → `docs/phases/PHASE_3_<STREAM>.md` → the §s it lists |
| Continuing a part | The Handoff names the exact next task; read only what that task needs |

- `DESIGN_BIBLE.md` §0 summarizes the locked decisions; `docs/MASTER_PLAN.md` is their full, authoritative text: open it only when a locked decision is in question.
- **The user's words** are in `docs/reference/ORIGINAL_PROMPT.md`. They outrank anything you infer.
- **Read-only references** (never edit): v1 `D:\ProductionLevelProducts\Spade` (exclude its `.claude/worktrees/` when grepping) and the demo `C:\dev\Spade` (its shuffle scene is the one the user loves: `docs/reference/SHUFFLE_SCENE.md`).

## Six hard rules

1. **The user's words outrank inference.** The locked decisions change only with the user's explicit OK: ask in one line, never assume.
2. **Sim purity.** `src/sim/**` and every `src/content/**` file except `*.view.ts(x)` are pure TypeScript:
   - no Phaser, three, Preact, Rapier or DOM;
   - no `Math.random` or `Date.now`; use the seeded RNG (`src/core/rng.ts`). `npm run lint` enforces it.
3. **One pixel grid: 640×360**, integer-scaled. Table, levels and UI share it. No mixels, and no runtime rotation or scaling of sprites (VFX excepted).
4. **Look at your screenshots.** Open every sprite sheet, level preview and snap you make, and judge it against the skill checklists. A green test is not an art review.
5. **Phase 3 ownership:**
   - Edit only your stream's folders and your own progress file (`ARCHITECTURE.md` §2.1).
   - The framework is frozen. Write requests in your progress file's "Requests" list; Phase 4 applies them.
   - Reach other packs by id only.
6. **Progress protocol** (below), after every task. **Use branches** (the user): Phase 2 on `p2/slice`, Phase 4 on `p4/integrate`, Phase 3 on `p3/<stream>` in its own worktree; each merges into `main` with `--no-ff` at its gate. Commit locally on your branch; **never push**; never commit secrets.

## Progress protocol

**The user's rule, verbatim:**

> "Keep PROGRESS.md current: update it after each completed task. When I say 'wrap up,' stop new work, finish the current task cleanly, update PROGRESS.md and the handoff notes, and list the next task for the following session." there are some cases where i may split a phase into multiple parts. if the context ever reaches around 60 percent i will stop the task. make sure that the current progress and handoff notes are up to date for the next conversatino, even if its midway through a phase.

**After every task:**
1. The checks pass.
2. Tick the task's box.
3. Rewrite the Handoff block (3 KB or less, and it names the exact next task).
4. Commit (message starts with the task id, e.g. `P2-T05: …`).

**On "wrap up":**
1. Start nothing new.
2. Finish the current task cleanly, or roll back to the last green state and say so.
3. Run the checks.
4. Update the progress file and its Handoff.
5. Commit.
6. Reply with a short summary and the next task.

**Numbers:** the bible holds starting values. Once a number is in code (`src/sim/tuning.ts` or a content file, citing its §), the code owns it; log tuning changes in `PROGRESS.md` decisions, not in the bible.

**Size caps** (KiB, measured with `wc -c`). Bloat killed v1.

| File | Cap |
|---|---|
| `CLAUDE.md` | 8 KB |
| `PROGRESS.md` Handoff | 3 KB (move old log rows to `docs/progress-archive.md`) |
| `DESIGN_BIBLE.md` | 60 KB |
| `ARCHITECTURE.md` | 35 KB |
| Each brief | 15 KB |
| Each skill | 6 KB |

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Vite on **5190** (`SPADE_PORT` or `-- --port <n> --strictPort` overrides; streams 5191–5198, `.claude/launch.json`). Never stop 5173 (the user's demo) or 5180 (v1) |
| `npm run typecheck` · `lint` · `test` | The checks (Vitest runs in Node) |
| `npm run e2e` | Playwright (Edge, SwiftShader) |
| `npm run levels:check [id…]` | Validate levels (layout, size buckets, S/E, seal count and spread, shapes, rolled threat budgets, base-kit reachability) |
| `npm run levels:preview <id> [--seed n]` | Level PNG in `artifacts/levels/` (`--seed`: that run seed's mob roll) |
| `npm run art:build` · `art:sheet <sheet>` | Grids → atlases; ×4 review sheet |
| `npm run remap -- <src> <palette> <out>` | Recolour an import from the sample packs (`assets/source/`) |
| `npm run snap -- "<url>" <out.png>` | Screenshot a running page |
| `npm run sim:economy` · `palette:sheet` | Economy sim (Phase 4); `docs/art/palettes.png` |

**Debug flags** (`ARCHITECTURE.md` §10): `?card=4C` `?seed=` `?skipShuffle` `?fresh` `?boons=iris,fujin` `?weapon=hammer` `?hearts=` `?gold=` `?tier=1..3` `?void=bishop` `?god` `?hitboxes` `?overview` `?save=local` `?debug`; console `window.__SPADE__` (`state`, `clearLevel`, `giveBoon`, `teleport`, `god`, `goto`…).

**Skills** (`.claude/skills/`): `spade-pixel-art`, `platformer-feel`, `card-table-physics`, `card-level-authoring`, `boss-design`, `spade-playtest`.
