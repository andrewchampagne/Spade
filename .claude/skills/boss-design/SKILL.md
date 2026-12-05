---
name: boss-design
description: How to build SPADE's bosses and elites — the shared boss state machine (intro, weighted choice with no repeats, windup ≥ 54 ticks with a glint, active, punish window, phase roar, shatter), BossDef/BossBrain contracts, telegraph and fairness rules, phases, arenas, suit variants, tuning order (lengthen recoveries before raising HP), and tests. Use before writing or tuning any court (J/Q/K), Void boss, the God of Spades, or an Elite's signature move.
---

# Boss design

Bosses are the punctuation of a run: dramatic (Hades title cards, stingers) and readable (Hollow Knight telegraphs). **Fun first:** every attack is learnable, every cycle has a punish window, and a death feels like the player's mistake. BIBLE = `DESIGN_BIBLE.md`, ARCH = `ARCHITECTURE.md`.

## Read first
- BIBLE §14 (courts: rules, the state machine, Jack/Queen/King kits, the 12 variants), §15 (Void bosses, the God), §12.7 (readability), §7.1 (damage pipeline, shields, immunity), §8.2 (Ra percentages, Excommunicate), §11.2 (fight-length targets).
- ARCH §4.2 (brains, determinism), §4.5 (seams: faces, sequences, VFX).
- Schemas: `src/schema/boss.ts`, `src/schema/actor.ts`.

## The contract
- One `BossDef` per boss: phases, an attack table (`AttackDef`: weight, windup, active, recover, damage, minPhase), hitbox, HP, bar style, rewards, view, and for courts `variants` per suit (look + one `signature` id).
- The **framework** runs the shared state machine (`src/sim/level/boss.ts`): intro → idle → choose (weighted, seeded, never the same twice in a row; or your `choose()`) → windup → active → recover → idle … Phase change at an HP fraction: a 0.6 s invulnerable roar. Defeat: slow motion, shatter into cards, exit opens.
- Your **brain** fills each stage: `attack(self, attack, stage, stageTick, ctx)` moves the boss, places hitboxes (`ctx.attackBox`), fires (`ctx.shoot`), summons (`ctx.spawn`) and emits cues and VFX. `idle()` repositions. `onHit()` implements wards, weak points, armoured fronts. Pure TS only.

## Telegraphs and fairness
- Every damaging attack: windup **≥ 54 ticks** with a `#fff4c8` glint on the attacking part **and** an audio tell (`boss.<id>.<attack>.tell`). Big attacks get bigger tells (80–100 ticks).
- One clear answer per attack: jump it, dash through the gap, hide behind the pillar, pogo the crown, kill the wisps. Write the answer in the def's comment.
- A **punish window** in every cycle (`recover`), long enough for 2–3 Edge hits.
- No off-screen damage; no attack starts during the title card; no contact damage during the roar.
- Telegraph shapes on the ground (zones, beam lines, shockwave paths) before they hurt.
- Arenas: open rooms (no gate lock), room to retreat; the suit hazard visible from the start. Courts are free-form levels (court bucket, an antechamber from `S`, the index gate `E` opens when the boss falls; adds may be rolled mob slots); Void and God arenas keep the card frame (BIBLE §5).

## Phases
- Phase 2 adds or changes **one** idea (afterimages, the dark, a doubled pattern), not a new fight.
- Show the change: roar, bar flash, an arena change the player can see.
- The God's three phases escalate the Dealer motif; The Deal's cards float face-up 0.8 s before they resolve (that is the telegraph).

## Suit variants (courts)
The face sets the kit; the suit adds a look, an arena hazard and **one** signature twist (BIBLE §14.6). Keep the face's timings; the twist should feel like the biome meeting the face.

## Tuning order
1. Fight length first (BIBLE §11.2: courts 45–90 s, Void 60–100 s, God 3–5 min).
2. Too short? **Lengthen idles and recoveries, add a pattern beat**, then raise HP last (the demo's bot beat the Knave in 16 s).
3. Too hard? Longer windups and clearer tells before less damage.
4. Log every tuning change in your progress file (Phase 3) or `PROGRESS.md` (Phases 2 and 4).

## Tests and review
- Unit: every attack's windup ≥ 54 ticks and emits a glint; no repeats in 1,000 seeded choices; phases trigger at their fractions; determinism (same seed + inputs → same hash).
- Play: `?card=JC` (courts by card id), `?void=bishop`, `?god`; `?hitboxes`; try every weapon (`?weapon=`) and Ra (`?boons=ra`).
- Snap the title card and a mid-fight frame; open them.

## Checklist
- [ ] `BossDef` complete; ids per BIBLE; bar style right (modest 160×5 / wide 220×7)
- [ ] Every attack: ≥ 54-tick windup, glint, audio tell, one clear answer, written down
- [ ] A punish window every cycle; no off-screen or title-card damage
- [ ] Phase change is one new idea, clearly shown
- [ ] Courts: face kit intact; the suit adds look, hazard, one twist
- [ ] Rewards: gold and hearts per BIBLE; Ra percentages respected; Beowulf never one-shots
- [ ] Unit tests green; fight length measured with the base kit
- [ ] Played it with at least two weapons; it was fun to learn
