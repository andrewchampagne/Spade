# Phase 4: integration and polish (the brief)

**One Max session, likely 2–3 parts.** Branch **`p4/integrate`**, created from `main` (which holds the `slice` tag). Start only after all eight streams report their gate passed. The user may stop at about 60% context: keep `PROGRESS.md`'s Handoff current after every task.

**Goal.** Merge the eight streams, apply their framework requests, wire the cross-stream ids, balance the run, polish the feel, prove the whole run end to end, ship a Tauri exe, and get the user's final sign-off. **Fun first** (DESIGN_BIBLE §1.2) is the bar for every fix.

## 1. Read first
1. `CLAUDE.md`, `PROGRESS.md`'s Handoff, this brief.
2. `ARCHITECTURE.md` §1–§4, §10–§12; `DESIGN_BIBLE.md` §1, §3, §5–§6 (free layouts, rolled `mob` slots, budgets), §11 (balance), plus what each task needs.
3. Each stream's `progress/P3-<STREAM>.md`: its Handoff, **Requests** table and Known bugs (read them all in P4-T01).
4. Skills: `spade-playtest` (always), `platformer-feel` (T05), `boss-design` (T04), `card-table-physics` (T09 only if the table changes).

## 2. Rules for this phase
- The framework is unfrozen again **for Phase 4 only**; every framework change cites the request it answers (or the bug) in the commit message and `PROGRESS.md` decisions.
- After every task: checks green (`typecheck`, `lint`, `test`, `levels:check`, `e2e`) → tick → Handoff → commit on `p4/integrate`.
- Tuning changes go in code and the decisions table, never back into the bible.
- Fold each stream's progress file into `PROGRESS.md` when you merge it: its Requests rows into the stream-requests table, its open bugs into Known bugs; old log rows go to `docs/progress-archive.md`.

## 3. Tasks

**P4-T01 · Pre-merge audit.**
Work: for each branch `p3/<stream>`: `git log --oneline slice..p3/<stream>`, `git diff --stat slice p3/<stream>`; confirm it touched only its owned paths (ARCHITECTURE §2.1; flag anything else); read its Requests and Known bugs; run its checks in its worktree. Write an audit table in `PROGRESS.md`: stream, commits, files outside ownership, requests, open bugs, checks.
Done: the table exists; any ownership breach has a plan (revert, or accept as a request).

**P4-T02 · Merge in order: UIAUDIO → BAZAAR → CLUBS → SPADES → DIAMONDS → HEARTS → COURT → VOID.**
Recipe per stream:
1. `git merge --no-ff p3/<stream> -m "P4-T02: merge <STREAM>"` into `p4/integrate`.
2. Conflicts should only be in `PROGRESS.md` or generated atlases; resolve, never by dropping the stream's content.
3. `npm ci` if `package-lock.json` changed (it should not have).
4. **The gate:** `typecheck`, `lint`, `test`, `levels:check`, `e2e` smoke; snap 2–3 of its cards (`npm run snap`) and open them.
5. Fold its progress file into `PROGRESS.md` (§2); commit.
Done: all eight merged with a green gate after each.

**P4-T03 · Framework requests and cross-wiring.**
Work: apply the Requests in priority order. Then wire what streams could only reach by id:
- court minions (suit crawlers, `longbow-archer`, `squire`, `harpy`, `wraith`), the God's Deal summons, Queen and Elite projectiles;
- `fountain-basin-<suit>` and sanctum skins; nest and pursuit visuals per suit;
- every level's and boss's music; every cue id used anywhere (log missing ones);
- boon and ware icons in the HUD, the shop and the status screen; the holo shimmer, the Prism Reel and weapon swaps;
- faces for every card id.
Add `__SPADE__.fallbacks()` (lists every fallback resolved this session) if Phase 2 didn't; drive every card with `?card=` at 3 seeds (`&seed=n`: mob slots roll any suit creature of their role) and collect it.
Done: **zero fallbacks** over all 54 cards + RULES + the Void hand; zero missing cues; requests table all "Applied" or "Declined (reason)".

**P4-T04 · Balance.**
Method:
- `npm run sim:economy` (finish the Phase 2 stub): 10,000 seeded decks; per card income from BIBLE §11.1 (clear gold, seals, urns at the authored counts, kills from each level **as rolled** for that deck's seed (built with the spawn stream `runFlow` uses, run seed + card id, so the decks sample the mob rolls), court and chest payouts); a buy policy (boons first, then Tonics when below half). Report: gold at the first Joker (target ≈ 600, middle 80% 450–750), total per run (1,600–1,900), boons affordable (5–6), healing available vs expected loss (BIBLE §11.2).
- **Weapon DPS parity:** a unit-test harness computing sustained single-target DPS from each `WeaponDef` (chain timings, damage, Fenrir off/on); all within ±15% of the Edge (single target, so spawn rolls don't enter it).
- **Difficulty spot-check sheet** (`docs/balance.md`): for each suit's 2, 5, 7 and 10, each face (one suit each), each Void boss and the God: time to clear and hearts lost, at tier 1 and tier 3 (`?tier=`), with the base kit and with a late kit (`?boons=fenrir,heracles,iris,fujin&weapon=…`). Number cards at 2 seeds each (`&seed=n`), since their spawns roll. Compare with BIBLE §6.1 target times and §11.2 targets.
- Fix order: windups and recoveries, then enemy counts (mob slots and their `chance`), then HP; economy knobs (urns, chest purse) before clear gold. `levels:check` keeps every roll's threat in budget (mean ±15%, each ±35%).
Done: `sim:economy` within targets; DPS test green; the sheet filled, with every out-of-range row fixed or explained in decisions.

**P4-T05 · Feel pass.**
Work: play every card type for a few minutes with each weapon. Look for: input drops, unfair hits, unreadable telegraphs, camera snaps, floaty jumps, sticky walls, dull hits, levels that drag, the last seal not feeling like a moment. Fix in code (cite the BIBLE §), re-run `levels:check`.
Done: a short findings list in `PROGRESS.md`, each fixed or deferred with a reason.

**P4-T06 · The full-run e2e.**
Design (`tests/e2e/fullrun.spec.ts`):
- `?seed=1&fresh&skipShuffle&debug` (the fixed seed fixes the deck and every spawn roll, so a failure replays), plus a debug time scale for table animations (add `__SPADE__.speed(n)` if missing; table and transitions only, never the sim).
- Loop: wait for `LEVEL_PLAY` (poll `__SPADE__.state().flow`), record the card id, `__SPADE__.clearLevel()`, wait for the next `REVEAL`/`DIVE_IN`. Shops: buy one boon and the Fool's Fortune when affordable (through the shop actions), so the overlays run. Holo: let the Prism Reel play once at real speed.
- Assert: RULES first; 54 distinct cards in order; n and tier increments (tiers change at 19 and 37); the Void hand deals 4 cards, the God last; `VICTORY`; the summary shows 54/54 and 4/4. A second spec dies on purpose (`hearts(1)` + a hazard) and checks "THE HOUSE WINS" and the return to the table.
Plus a **manual playthrough sample**: at least one court, one shop (Fortune pulled), one sanctum (both sips heard), one holo reel, one Void boss; recorded in the session log.
Done: both specs green on 5190; the manual sample recorded.

**P4-T07 · Performance.**
Work: 60 fps at 1080p and 1440p on the largest levels (the large bucket, up to 96×60, and its busiest roll), the God fight and the busiest table moments (wash). Measure with the debug overlay; budget particles, light-pool stamps and draw calls; make sure three never renders during levels and Phaser sleeps at the table; no per-frame allocations in hot loops.
Done: a short table of measured fps per scenario in `PROGRESS.md`; all ≥ 60 or explained.

**P4-T08 · Settings and accessibility.**
Work: settings persist in the profile; reduced motion (no camera drift, fewer particles, instant brush sweeps, Ra's wash dimmed); shake slider 0–100%; fullscreen; volumes; suit colours always paired with glyphs; text legible at ×2.
Done: each setting verified in a snap or by ear; e2e covers toggling one.

**P4-T09 · Tauri exe.**
Steps: copy `src-tauri/` from the demo (`C:\dev\Spade\src-tauri`, not its `target/`); add `@tauri-apps/cli` 2.13.0 (dev) and the `tauri`, `tauri:dev`, `tauri:build` scripts; edit `tauri.conf.json` (productName "SPADE", identifier, a 1280×720 resizable window, `devUrl` http://127.0.0.1:5190, `frontendDist` `../dist`, the spade icon); build offline: `CARGO_NET_OFFLINE=true npm run tauri:build` (the demo's `Cargo.lock` vendors the crates it needs; if a crate is missing, ask the user before any network fetch). Fullscreen from settings maps to the window.
Done: the built exe launches, plays a run from the table to a level and back, and fullscreen works.

**P4-T10 · Docs close-out.**
Work: `CLAUDE.md` (final commands, no Phase 3 rules left as current), `PROGRESS.md` (phases done, Handoff "maintenance"), `docs/progress-archive.md`, a short `README.md` (what SPADE is, how to run, how to build the exe), `docs/ART_SOURCES.md` complete. Size caps hold.
Done: caps verified with `wc -c`; a fresh agent told only "read CLAUDE.md and run the game" can do it.

**P4-T11 · The user's final playtest.**
Work: send the user a short note: how to run the exe and the dev build, what's in the game, known limits, and ask for a full run's feedback on fun, look, feel and difficulty. Each fix becomes P4-T11.1, .2 …. When the user signs off: merge `p4/integrate` into `main` with `--no-ff` and `git tag v2.0`.
Done: the user's sign-off recorded; `main` tagged.

## 4. Phase 4 gate
All tasks ticked; checks, `levels:check` and both e2e specs green; zero fallbacks; balance within targets; 60 fps; the exe launches; the user signed off; `main` tagged `v2.0`. **Then stop.**
