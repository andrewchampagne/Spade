# Kickoff messages (paste one as the first message of a new conversation)

Each phase runs in a **new conversation** opened on `D:\ProductionLevelProducts\Spade_v2`. The session gets its context from the files; the kickoff only names its role. `CLAUDE.md` gives the read order, the rules and the branch for each phase.

| Phase | Model and effort | Branch |
|---|---|---|
| 1, 2, 4 | Opus Max | `p1/plan`, `p2/slice`, `p4/integrate` (each merges into `main` at its gate) |
| 3 | Extra-high or Max | `p3/<stream>`, one worktree per stream, from the `slice` tag |

## Phase 1: planning and architecture
```
You are SPADE v2 Phase 1 (planning and architecture). Read CLAUDE.md and follow it, starting at PROGRESS.md's Handoff and docs/phases/PHASE_1.md.
```

## Phase 2: core vertical slice
**Start after Phase 1's sign-off** (P1-T10 merges `p1/plan` into `main`).
```
You are SPADE v2 Phase 2 (core vertical slice). Read CLAUDE.md and follow it, starting at PROGRESS.md's Handoff and docs/phases/PHASE_2.md.
```

## Phase 3: one session per stream, in parallel
**Start only after Phase 2 is signed off, merged into `main` and tagged `slice`.** Open each session in its own worktree on branch `p3/<stream>` (in the desktop app, start the session with a new worktree; by hand: `git worktree add ../Spade_v2-<stream> -b p3/<stream> slice`, then `npm ci` there). Replace `<STREAM>` with one of: CLUBS, SPADES, DIAMONDS, HEARTS, COURT, VOID, BAZAAR, UIAUDIO.
```
You are SPADE v2 Phase 3, stream <STREAM>. Read CLAUDE.md and follow it; your brief is docs/phases/PHASE_3_<STREAM>.md and your progress file is progress/P3-<STREAM>.md (start at its Handoff).
```

| Stream | Port | Worktree branch |
|---|---|---|
| CLUBS | 5191 | `p3/clubs` |
| SPADES | 5192 | `p3/spades` |
| DIAMONDS | 5193 | `p3/diamonds` |
| HEARTS | 5194 | `p3/hearts` |
| COURT | 5195 | `p3/court` |
| VOID | 5196 | `p3/void` |
| BAZAAR | 5197 | `p3/bazaar` |
| UIAUDIO | 5198 | `p3/uiaudio` |

**As run (2026-12-04, the user):** one stream at a time with 0–1 subagents, **CLUBS first** (it proves the free-form levels and is the suits' template). An extra PARTICLES stream (`p3/particles`, port 5189) was done before the `slice` tag; Phase 4 merges it.

## Phase 4: integration and polish
**Start after all 8 streams report their gate passed.**
```
You are SPADE v2 Phase 4 (integration and polish). Read CLAUDE.md and follow it, starting at PROGRESS.md's Handoff and docs/phases/PHASE_4.md.
```

## Continuing a phase in a new part
For when a session was stopped at about 60% context, or after "wrap up":
```
Continue SPADE v2 <Phase n | Phase 3 stream STREAM>. Read CLAUDE.md, then resume from the Handoff block of your progress file.
```

## Ending a session cleanly
Say **"wrap up"**. The session:
1. finishes or rolls back the current task;
2. updates the Handoff;
3. commits on its branch;
4. names the next task.
