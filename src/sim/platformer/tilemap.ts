/**
 * Tile grid for a level (ported from the demo; ARCHITECTURE §5.2), in tiles (1 tile = 1 world unit), y DOWN
 * (row 0 = top). Dynamic tile state (gates, doors, crumbles, breakables, light-bridges) lives here so collision
 * always reflects it. Pure and deterministic. `T` is a const object (not a `const enum`: oxc/isolated modules).
 */
export const T = {
  Empty: 0,
  Solid: 1,
  OneWay: 2,
  Spike: 3,
  Crumble: 4,
  Breakable: 5,
  Liquid: 6,
  Updraft: 7,
  Vine: 8,
  Bounce: 9,
  Gate: 10,
  Door: 11,
  Bridge: 12,
  Frame: 13,
  /** 'H' (2026-12-05, the user's ask): climbed fast with W/S; its top cell is a one-way Nil stands on. */
  Ladder: 14,
} as const;
export type T = (typeof T)[keyof typeof T];

/** Per-tile state bits. */
export const S_OPEN = 1; // gate/door open
export const S_GONE = 2; // breakable broken / crumble crumbled
export const S_LIT = 4; // light-bridge active
export const S_SHAKING = 8; // crumble triggered

/** Default crumble timing (BIOME_KIT §2: ♣ ♦ ♥ 0.5 s, then 3 s gone); a biome may pass its own. */
export const CRUMBLE_DELAY = 60;
export const CRUMBLE_RESPAWN = 360;

export class TileMap {
  readonly tiles: Uint8Array;
  readonly state: Uint8Array;
  readonly timer: Uint16Array;
  /** Spike orientation: 0 up (on floor), 1 down (ceiling), 2 left wall, 3 right wall. */
  readonly spikeDir: Uint8Array;
  private readonly activeCrumbles = new Set<number>();

  /** Crumble timing in ticks (per biome, `BiomeDef.crumble`). */
  crumbleDelay = CRUMBLE_DELAY;
  crumbleGone = CRUMBLE_RESPAWN;

  constructor(readonly w: number, readonly h: number, tiles?: Uint8Array) {
    this.tiles = tiles ?? new Uint8Array(w * h);
    this.state = new Uint8Array(w * h);
    this.timer = new Uint16Array(w * h);
    this.spikeDir = new Uint8Array(w * h);
  }

  idx(x: number, y: number): number {
    return y * this.w + x;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x: number, y: number): T {
    if (!this.inBounds(x, y)) return T.Frame;
    return this.tiles[y * this.w + x] as T;
  }

  set(x: number, y: number, t: T): void {
    if (this.inBounds(x, y)) this.tiles[y * this.w + x] = t;
  }

  /** Fully solid from every side right now. */
  solid(x: number, y: number): boolean {
    if (!this.inBounds(x, y)) return true;
    const i = y * this.w + x;
    const t = this.tiles[i] as T;
    const s = this.state[i]!;
    switch (t) {
      case T.Solid:
      case T.Frame:
      case T.Bounce:
        return true;
      case T.Crumble:
      case T.Breakable:
        return (s & S_GONE) === 0;
      case T.Gate:
      case T.Door:
        return (s & S_OPEN) === 0;
      default:
        return false;
    }
  }

  /** Solid only from above (landing). */
  oneWay(x: number, y: number): boolean {
    if (!this.inBounds(x, y)) return false;
    const i = y * this.w + x;
    const t = this.tiles[i] as T;
    if (t === T.OneWay) return true;
    if (t === T.Bridge) return (this.state[i]! & S_LIT) !== 0;
    // A ladder's top cell is stood on (Nil climbs past it onto the top; S climbs back down).
    if (t === T.Ladder) return this.get(x, y - 1) !== T.Ladder;
    return false;
  }

  isHazard(x: number, y: number): boolean {
    const t = this.get(x, y);
    return t === T.Spike || t === T.Liquid;
  }

  /** Spike facing from the solid neighbour: below > above > left > right (ARCHITECTURE §5.2). */
  computeSpikeDirs(): void {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== T.Spike) continue;
        let d = 0;
        if (this.solid(x, y + 1)) d = 0;
        else if (this.solid(x, y - 1)) d = 1;
        else if (this.solid(x - 1, y)) d = 2;
        else if (this.solid(x + 1, y)) d = 3;
        this.spikeDir[this.idx(x, y)] = d;
      }
    }
  }

  /** Hazard sub-box of a spike tile, in tiles: the half against its support (lenient hitbox). */
  spikeBox(x: number, y: number): [number, number, number, number] {
    const d = this.spikeDir[this.idx(x, y)]!;
    const m = 0.15;
    if (d === 0) return [x + m, y + 0.45, x + 1 - m, y + 1];
    if (d === 1) return [x + m, y, x + 1 - m, y + 0.55];
    if (d === 2) return [x, y + m, x + 0.55, y + 1 - m];
    return [x + 0.45, y + m, x + 1, y + 1 - m];
  }

  triggerCrumble(x: number, y: number): void {
    if (this.get(x, y) !== T.Crumble) return;
    const i = this.idx(x, y);
    if (this.state[i]! & (S_SHAKING | S_GONE)) return;
    this.state[i]! |= S_SHAKING;
    this.timer[i] = this.crumbleDelay;
    this.activeCrumbles.add(i);
  }

  /** Advance crumble timers. `occupied(i)` says whether an actor overlaps tile i (blocks respawn). */
  tick(occupied: (x: number, y: number) => boolean): void {
    for (const i of [...this.activeCrumbles]) {
      if (this.timer[i]! > 0) this.timer[i]!--;
      if (this.timer[i] !== 0) continue;
      const s = this.state[i]!;
      if (s & S_SHAKING) {
        this.state[i] = (s & ~S_SHAKING) | S_GONE;
        this.timer[i] = this.crumbleGone;
      } else if (s & S_GONE) {
        const x = i % this.w;
        const y = (i - x) / this.w;
        if (occupied(x, y)) {
          this.timer[i] = 10;
          continue;
        }
        this.state[i] = s & ~S_GONE;
        this.activeCrumbles.delete(i);
      }
    }
  }

  crumbleState(x: number, y: number): 'solid' | 'shaking' | 'gone' {
    const s = this.state[this.idx(x, y)]!;
    return s & S_GONE ? 'gone' : s & S_SHAKING ? 'shaking' : 'solid';
  }

  setOpen(x: number, y: number, open: boolean): void {
    const i = this.idx(x, y);
    this.state[i] = open ? this.state[i]! | S_OPEN : this.state[i]! & ~S_OPEN;
  }

  setLit(x: number, y: number, lit: boolean): void {
    const i = this.idx(x, y);
    this.state[i] = lit ? this.state[i]! | S_LIT : this.state[i]! & ~S_LIT;
  }

  breakTile(x: number, y: number): void {
    if (this.get(x, y) === T.Breakable) this.state[this.idx(x, y)]! |= S_GONE;
  }

  clone(): TileMap {
    const m = new TileMap(this.w, this.h, new Uint8Array(this.tiles));
    m.crumbleDelay = this.crumbleDelay;
    m.crumbleGone = this.crumbleGone;
    m.state.set(this.state);
    m.spikeDir.set(this.spikeDir);
    return m;
  }
}
