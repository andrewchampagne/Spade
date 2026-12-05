# Phase 3 · UIAUDIO: interface, music and sound (the brief)

**One stream session (extra-high or Max), maybe in parts.** Progress file: `progress/P3-UIAUDIO.md` (start at its Handoff).

## 1. Goal
Make SPADE look and sound finished: the **final HUD**, menus and settings, the run summary and credits, tooltips and title cards, the **RULES tutorial** card; **every music theme** (Hollow Knight melancholy exploring, Hades drive fighting, Motley's waltz, the fountain, courts, the Void, the God); the **SFX library** with Hollow Knight weight and Hades punch; mixing and ducking. Simple, pretty, readable, never in the way.

## 2. Read list (§s only)
- `CLAUDE.md`, your Handoff, this brief.
- `docs/ART_SOURCES.md` §1–§2: the user's sample packs (in `assets/source/`), which you take influence from and use; §3 is where your provenance rows go.
- DESIGN_BIBLE §0–§3, **§4.2–§4.4** (table prompts, RULES), §5 (RULES keeps the card layout; free levels' index gate), §8.1 (icons), §9.4 (barks), **§16** (all), **§17** (all), §12.6 (UI palette).
- ARCHITECTURE §1–§4 (store, overlays, seams, cue ownership), **§7.1** (grid, UI root), **§9** (audio engine).
- Skills: `spade-pixel-art`, `card-level-authoring` (RULES), `spade-playtest`.

## 3. What Phase 2 provides
- `src/ui/store.ts` and `src/ui/registry.ts` (frozen), a working plain HUD and overlays, the UI kit, fonts.
- `src/audio/api.ts` and `registry.ts` (frozen), the engine, the demo's card cues, a slice synth, the sequencer, a ♣ theme sketch with a combat layer.
- `core` placeholders for your cues, songs and overlays: **override them by id** (allowed for `core` ids).

## 4. Owned folders and port
`src/content/uiaudio/` · `assets/uiaudio/` · `tests/uiaudio/` · `progress/P3-UIAUDIO.md`, **plus `src/ui/**` and `src/audio/**` except the frozen contract files** (ARCHITECTURE §2.2). Dev port **5198** (`spade-uiaudio`).

## 5. Deliverables
**UI** (overlays by id, BIBLE §17):
- [ ] `hud` final (hearts, gold, the card badge (the card's corner index, rank over suit), tier, n/54, objective chip, seal arrow, boss bars, Q/E/R slots with sweeps and states, potions, weapon, boons)
- [ ] `title-card` (brush sweep, stinger), the level banner (the card's index and the level's name: "IV ♣ · The Ambush"), toasts, floaters
- [ ] `pause`, `settings` (volumes, shake, reduced motion, fullscreen), `status` (Tab)
- [ ] `summary` ("THE HOUSE WINS" / "THE DEALER FALLS", stats, the cleared-card strip, the cause, an epitaph) and `credits` (with the credit lines of `docs/ART_SOURCES.md` §4)
- [ ] The table prompt polish (pixel-font brush sweep, card buttons, key caps)
- [ ] **RULES**: the tutorial level (**card layout**, as the user asked: portrait 27×37 in the gilt frame, 23×33 interior, drop-in and exit in the corner nooks; tablets, dummy, 2 seals, no death) and its face (`rules-face` overlay + face painter)

**Music** (songs by id, BIBLE §16.2):
Biome songs register as `<suit-name>.explore` and `<suit-name>.combat` (`clubs.explore` …); the others under their own id.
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

## 6. Order of work
1. The HUD and the title card on 4♣ (the look proof). Snap at ×2 and ×3; review.
2. The ♣ theme finished (explore + combat), then the table theme: the sound proof.
3. The remaining themes, then the SFX library, then the menus and summary.
4. RULES last (it depends on the HUD and the sound being final).

## 7. Gate
- Every overlay id above registered and reviewed in snaps; every song loops cleanly; every cue in your domains exists.
- RULES plays with `?fresh`; checks green; final Handoff.

## 8. Shared rules (word for word in all eight briefs)

1. **Ownership.** Edit only your stream's folders (§4 of your brief) and your progress file `progress/P3-<STREAM>.md`. UIAUDIO also edits `src/ui/**` and `src/audio/**` except the frozen contract files (ARCHITECTURE §2.2).
2. **The framework is frozen**: everything outside the stream folders, `src/schema/**` included. You may import and call it; you may not edit it. If you need a change, add a row to the **Requests** table in your progress file (what, why, priority) and work around it meanwhile (a fallback, a helper inside your own folder). Phase 4 applies requests.
3. **Reach other packs by id only** (enemy, boss, prop, cue, song, card ids). Never import another stream's files. Missing ids resolve to fallbacks, so you never wait on another stream. Your pack may override a `core` id; it may not reuse another stream's id. Prefix new sheet keys and VFX ids with your pack name.
4. **Purity.** Everything in `src/content/<pack>/` is pure TypeScript except `*.view.ts(x)` files (hard rule 2; `npm run lint` enforces it).
5. **Branch and worktree.** Work on `p3/<stream>` in your own worktree, started from the `slice` tag: `git worktree add ../Spade_v2-<stream> -b p3/<stream> slice`, then `npm ci` inside it (the desktop app may have made the worktree already: check `git branch` first). Run the dev server on your own port only: `npm run dev -- --port <port> --strictPort`. Commit locally after every task. Never push; never merge into `main` (Phase 4 merges).
6. **Progress protocol** (CLAUDE.md, the user's rule): after every task, the checks pass (`npm run typecheck`, `npm run lint`, `npm test`, `npm run levels:check`), tick the task in your progress file, rewrite its Handoff (3 KB or less, naming the exact next task), commit. On "wrap up": start nothing new, finish or roll back the current task, update the Handoff, commit, and reply with the next task.
7. **Look at what you make** (hard rule 4): open every sheet, preview and snap, and judge it against the skills' checklists. **Fun first** (DESIGN_BIBLE §1.2): simple, pretty, readable, smooth.
