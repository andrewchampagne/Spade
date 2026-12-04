# SPADE v2

A card-deck roguelike platformer. On page load, a physics-driven 3D deck sits on a candlelit table: shuffle it, then draw. Every card is a hand-built, **card-shaped 2D level** in **16-bit pixel art**, with Hollow Knight's mood (a shade darker) and a splash of Hades.
- Number cards are levels; the suit is the biome.
- Faces are minibosses, Aces are fountain sanctums, Jokers are Motley's shop.
- After the deck comes the Void hand and the God of Spades.

**Stack:** TypeScript + Vite; three.js + Rapier for the table; Phaser 3 for levels; Preact for UI; Tauri for the desktop exe.

**Goal of this rebuild:** *simple and sleek.* v1 drowned in specs and custom engines. Don't repeat that (`docs/reference/V1_LESSONS.md`).

> **Bootstrap version (written 2026-12-03 by the planning session).** Phase 1 rewrites this file as its final version in P1-T09.

## Start here (every session)

Your kickoff line names your phase (in Phase 3, your stream). Read, in order:
1. **`PROGRESS.md`, from its Handoff block.** It names the next task. Phase 3 streams read `progress/P3-<STREAM>.md` instead.
2. **`docs/MASTER_PLAN.md`.** The approved plan and its locked decisions. Authoritative.
3. **Your brief:** `docs/phases/PHASE_<n>.md`, or `docs/phases/PHASE_3_<STREAM>.md` in Phase 3.
4. **Once Phase 1 has written them:** `DESIGN_BIBLE.md` and `ARCHITECTURE.md` (root). Read the sections the brief maps to you.

**The user's words** are in `docs/reference/ORIGINAL_PROMPT.md`. They outrank anything you infer.

**Read-only references** (never edit them):
- v1: `D:\ProductionLevelProducts\Spade` (its docs, code and skills).
- The original demo: `C:\dev\Spade`. Its shuffle scene is the one the user loves; see `docs/reference/SHUFFLE_SCENE.md`.

## Six hard rules

1. **The user's words outrank inference.** The master plan's locked decisions change only with the user's explicit OK: ask in one line, never assume.
2. **Sim purity.** `src/sim/**` and every content brain are pure TypeScript:
   - no Phaser, three, Preact or DOM;
   - no `Math.random` or `Date.now`; use the seeded RNG.
3. **One pixel grid: 640×360**, integer-scaled. Table, levels and UI share it. No mixels, and no runtime rotation or scaling of sprites (VFX excepted).
4. **Look at your screenshots.** Open every sprite sheet, level preview and snap you make, and judge it against the skill checklists. A green test is not an art review.
5. **Phase 3 ownership:**
   - Edit only your stream's folders and your own progress file.
   - The framework is frozen. Write requests in your progress file's "Requests" list; Phase 4 applies them.
   - Reach other packs by id only.
6. **Progress protocol** (below), after every task. Commit locally: on `main` in Phases 1, 2 and 4, on `p3/<stream>` in Phase 3. **Never push**; never commit secrets.

## Progress protocol

**The user's rule, verbatim:**

> "Keep PROGRESS.md current: update it after each completed task. When I say 'wrap up,' stop new work, finish the current task cleanly, update PROGRESS.md and the handoff notes, and list the next task for the following session." there are some cases where i may split a phase into multiple parts. if the context ever reaches around 60 percent i will stop the task. make sure that the current progress and handoff notes are up to date for the next conversatino, even if its midway through a phase.

**After every task:**
1. The checks pass.
2. Tick the task's box.
3. Rewrite the Handoff block (3 KB or less, and it names the exact next task).
4. Commit.

**On "wrap up":**
1. Start nothing new.
2. Finish the current task cleanly, or roll back to the last green state and say so.
3. Run the checks.
4. Update the progress file and its Handoff.
5. Commit.
6. Reply with a short summary and the next task.

**Size caps.** Bloat killed v1. Keep to:

| File | Cap |
|---|---|
| `CLAUDE.md` | 8 KB |
| `PROGRESS.md` Handoff | 3 KB (move old log rows to `docs/progress-archive.md`) |
| `DESIGN_BIBLE.md` | 60 KB |
| `ARCHITECTURE.md` | 35 KB |
| Each brief | 15 KB |
| Each skill | 6 KB |

## Commands (Phase 1 fills these in once the scaffold exists)

There is no code yet. Phase 1 (P1-T02) creates the scaffold:
- `npm run dev`: port 5190; the user's demo may hold 5173 and v1 used 5180, so never stop those.
- `npm run typecheck`, `npm run lint`, `npm test`.
