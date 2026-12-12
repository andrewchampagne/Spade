/**
 * The rank-7 rising threat (DESIGN_BIBLE §6.1, §6.3), all four suits: ♣ Rising Dark and ♦ Wildfire rise from below,
 * ♠ Collapsing Cloudbank and ♥ Rockslide come from above. Breaking the first seal wakes it 8 tiles behind Nil; after
 * a 2 s grace it moves 0.9 tiles/s, never covering an unbroken seal (it stops 4 tiles short, and is pushed back
 * when a carried seal comes near). Touching it is a hazard (1 heart, the fade, the respawn at the last safe ground); when
 * that ground is not ≥ 4 tiles ahead of it, it recedes 6 tiles first. When the last seal breaks it recedes over 2 s.
 * It holds still while an arena is locked (2026-12-05, for 7♣'s locked tiers: a lock must never be a dead end).
 * `front` is the full-grid y of its surface: 'below' covers y > front, 'above' covers y < front. Pure.
 */
import type { PursuitDef } from '../../schema/index.ts';
import { DT } from '../platformer/controller.ts';
import { OBJECTIVES } from '../tuning.ts';
import type { BuiltLevel } from './build.ts';

export type ThreatPhase = 'asleep' | 'grace' | 'moving' | 'receding' | 'gone';

export interface ThreatState {
  readonly from: 'below' | 'above';
  /** The suit (the view's look): C Rising Dark, S Cloudbank, D Wildfire, H Rockslide. */
  readonly suit: string;
  phase: ThreatPhase;
  /** Full-grid y of the surface. */
  front: number;
  /** Ticks in the phase. */
  t: number;
}

export interface ThreatHost {
  /** Nil's body (full-grid tiles): top and bottom y. */
  nil(): { top: number; feet: number; inPlay: boolean };
  /** Feet y of Nil's last safe ground. */
  safeFeet(): number;
  /** Live seal cells still standing (full-grid). */
  standingSeals(): readonly { x: number; y: number }[];
  /** A hazard touch: 1 heart, the fade, the respawn at the last safe ground. */
  hazard(): void;
  event(e: { kind: 'cue'; id: string } | { kind: 'shake'; trauma: number }): void;
}

/** The level's pursuit: its own `pursuit`, else every rank-7 number card's suit default; else none (a level without seals has none: it never wakes). */
export function pursuitFor(level: BuiltLevel): PursuitDef | null {
  if (level.def.pursuit) return level.def.pursuit;
  if (level.seals.length === 0) return null;
  const c = level.card;
  if (c.kind !== 'number' || c.rank !== 7) return null;
  const suit = (c.suit ?? 'C') as keyof typeof OBJECTIVES.threatFrom;
  return { from: OBJECTIVES.threatFrom[suit], speed: OBJECTIVES.threatSpeed, graceTicks: OBJECTIVES.threatGrace };
}

export class Threat {
  readonly state: ThreatState;
  private readonly speed: number;
  private readonly grace: number;
  private recedeRate = 0;

  constructor(private readonly level: BuiltLevel, def: PursuitDef, private readonly host: ThreatHost) {
    this.speed = def.speed;
    this.grace = def.graceTicks;
    const off = def.from === 'below' ? level.h + 1 : -1;
    this.state = { from: def.from, suit: level.card.suit ?? 'C', phase: 'asleep', front: off, t: 0 };
  }

  /** The level edge it comes from (and recedes to). */
  private edge(): number {
    return this.state.from === 'below' ? this.level.h + 1 : -1;
  }

  /** Signed "ahead" for the side: + means toward Nil (up for 'below'). */
  private ahead(y: number): number {
    return this.state.from === 'below' ? this.state.front - y : y - this.state.front;
  }

  /** The first seal broke: it wakes 8 tiles behind Nil. */
  wake(): void {
    const s = this.state;
    if (s.phase !== 'asleep') return;
    const n = this.host.nil();
    const start = s.from === 'below' ? n.feet + OBJECTIVES.threatStart : n.top - OBJECTIVES.threatStart;
    const lim = this.limit();
    s.front = s.from === 'below' ? Math.min(Math.max(start, lim), this.edge()) : Math.max(Math.min(start, lim), this.edge());
    s.phase = 'grace';
    s.t = 0;
    this.host.event({ kind: 'cue', id: 'level.threat' });
    this.host.event({ kind: 'shake', trauma: 0.35 });
  }

  /** The last seal broke (or the debug clear): back off over 2 s. */
  recede(): void {
    const s = this.state;
    if (s.phase === 'asleep' || s.phase === 'gone') {
      s.phase = 'gone';
      return;
    }
    if (s.phase === 'receding') return;
    s.phase = 'receding';
    s.t = 0;
    this.recedeRate = Math.abs(this.edge() - s.front) / OBJECTIVES.threatRecedeTicks;
  }

  /** The limit the front may reach: 4 tiles short of the nearest unbroken seal on its side. */
  private limit(): number {
    const below = this.state.from === 'below';
    let lim = below ? -Infinity : Infinity;
    for (const p of this.host.standingSeals()) {
      if (below) lim = Math.max(lim, p.y + 1 + OBJECTIVES.threatSealGap);
      else lim = Math.min(lim, p.y - OBJECTIVES.threatSealGap);
    }
    return lim;
  }

  /** One tick; `hold` (an arena is locked) keeps the front where it is and the grace from running out. */
  tick(hold = false): void {
    const s = this.state;
    const below = s.from === 'below';
    if (!(hold && s.phase === 'grace')) s.t++;
    if (s.phase === 'asleep' || s.phase === 'gone') return;
    if (s.phase === 'receding') {
      s.front += below ? this.recedeRate : -this.recedeRate;
      if (s.t >= OBJECTIVES.threatRecedeTicks) {
        s.front = this.edge();
        s.phase = 'gone';
      }
      return;
    }
    if (s.phase === 'grace' && s.t >= this.grace) {
      s.phase = 'moving';
      s.t = 0;
    }
    // Advance, but never past the limit; a carried seal that comes too near pushes it straight back.
    const lim = this.limit();
    const step = (s.phase === 'moving' && !hold ? this.speed : 0) * DT;
    if (below) s.front = Math.max(lim, s.front - step);
    else s.front = Math.min(lim, s.front + step);
    if (below) s.front = Math.min(s.front, this.edge());
    else s.front = Math.max(s.front, this.edge());
    // Touch: a hazard. If the safe ground is not ≥ 4 tiles clear of the front, the front backs off first.
    const n = this.host.nil();
    if (!n.inPlay) return;
    const covered = below ? n.feet > s.front + 0.2 : n.top < s.front - 0.2;
    if (!covered) return;
    // The body's leading edge at the safe ground: the feet against a front below, the head (≈ 1.5 tiles up) above.
    const safe = below ? this.host.safeFeet() : this.host.safeFeet() - 1.5;
    if (this.ahead(safe) < OBJECTIVES.threatSafeAhead) {
      const need = below ? safe + OBJECTIVES.threatSafeAhead : safe - OBJECTIVES.threatSafeAhead;
      const back = below ? s.front + OBJECTIVES.threatKnockBack : s.front - OBJECTIVES.threatKnockBack;
      s.front = below ? Math.min(this.edge(), Math.max(back, need)) : Math.max(this.edge(), Math.min(back, need));
    }
    this.host.hazard();
  }

  /** Is the full-grid row y covered right now (tests, the view)? */
  covers(y: number): boolean {
    const s = this.state;
    if (s.phase === 'asleep' || s.phase === 'gone') return false;
    return s.from === 'below' ? y > s.front : y < s.front;
  }

  hashString(): string {
    return `${this.state.phase}:${this.state.front.toFixed(4)}:${this.state.t}`;
  }
}
