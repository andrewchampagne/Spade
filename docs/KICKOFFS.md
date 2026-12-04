# Kickoff messages (paste one as the first message of a new conversation)

Each phase runs in a **new conversation** opened on `D:\ProductionLevelProducts\Spade_v2`. The session gets its context from the files; the kickoff only names its role.

| Phase | Model and effort |
|---|---|
| 1, 2, 4 | Opus Max |
| 3 | Extra-high or Max |

Phase 1 finalizes this file (P1-T09). The worktree steps for Phase 3 are in each stream's brief.

## Phase 1: planning and architecture
```
You are SPADE v2 Phase 1 (planning and architecture). Read CLAUDE.md and follow it, starting at PROGRESS.md's Handoff and docs/phases/PHASE_1.md.
```

## Phase 2: core vertical slice
```
You are SPADE v2 Phase 2 (core vertical slice). Read CLAUDE.md and follow it, starting at PROGRESS.md's Handoff and docs/phases/PHASE_2.md.
```

## Phase 3: one session per stream, in parallel
**Start these only after Phase 2 is signed off and tagged `slice`.** Run each in its own worktree, on branch `p3/<stream>`. Replace `<STREAM>` with one of: CLUBS, SPADES, DIAMONDS, HEARTS, COURT, VOID, BAZAAR, UIAUDIO.
```
You are SPADE v2 Phase 3, stream <STREAM>. Read CLAUDE.md and follow it; your brief is docs/phases/PHASE_3_<STREAM>.md and your progress file is progress/P3-<STREAM>.md (start at its Handoff).
```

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
3. commits;
4. names the next task.
