/**
 * Projectiles (P2-T07, ARCHITECTURE §4.2): enemy shots at Nil (`ActorContext.shoot`) and friendly shots at
 * hittables (weapons, abilities). Each tick: gravity (`spec.gravity` × `ACTORS.projectileGravity`), homing, the
 * boomerang return, terrain (unless `ghost`), then targets. An impact emits `proj.<sprite>` VFX and the owner's
 * `<cue>.impact`; `impactLight` leaves a light pool (a `light` event: presentation only); `ignite` burns the one-way
 * span it lands on (`setTile(…, '^', ignite)`, the Ember Wyvern). Positions in full-grid tiles. Pure.
 */
import type { HitInfo, ProjectileSpec, SimEvent } from '../../schema/index.ts';
import { T, type TileMap } from '../platformer/tilemap.ts';
import { ACTORS, TICK_HZ } from '../tuning.ts';
import type { HitRegistry, TileBox } from './hits.ts';

const DT = 1 / TICK_HZ;
const TS = 16;

export interface Projectile {
  readonly uid: number;
  readonly spec: ProjectileSpec;
  /** The actor uid that fired it (0 = Nil or the level). */
  readonly owner: number;
  /** Friendly shots hit enemies and props; hostile ones hit Nil. */
  readonly friendly: boolean;
  /** Centre (full-grid tiles) now and at the start of this tick (render interpolation). */
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  /** Ticks alive. */
  age: number;
  returning: boolean;
  dead: boolean;
}

export interface ProjectileHost {
  readonly map: TileMap;
  readonly hits: HitRegistry;
  event(e: SimEvent): void;
  attackNil(box: TileBox, hearts: number, fromX: number): boolean;
  /** Nil's body centre (homing). */
  nilAt(): { x: number; y: number };
  /** The owner's centre, or null once it is gone (boomerangs). */
  ownerAt(uid: number): { x: number; y: number } | null;
  /** The owner's cue prefix (`enemy.lantern-monk`), or null. */
  cueOf(uid: number): string | null;
  setTile(tx: number, ty: number, glyph: string, ticks?: number): void;
  /** Fresh uids (shared with hittables, so the view keys sprites safely). */
  uid(): number;
}

export class Projectiles {
  readonly list: Projectile[] = [];
  private readonly box: TileBox = { x0: 0, y0: 0, x1: 0, y1: 0 };

  constructor(private readonly host: ProjectileHost) {}

  fire(spec: ProjectileSpec, owner: number, friendly = false): Projectile {
    const p: Projectile = {
      uid: this.host.uid(), spec, owner, friendly, x: spec.x, y: spec.y, prevX: spec.x, prevY: spec.y,
      vx: spec.vx, vy: spec.vy, age: 0, returning: false, dead: false,
    };
    this.list.push(p);
    return p;
  }

  /** Ends a shot with its impact: VFX, cue, light pool. */
  private impact(p: Projectile, x: number, y: number): void {
    p.dead = true;
    const h = this.host;
    h.event({ kind: 'vfx', id: `proj.${p.spec.sprite}`, x, y, dir: p.vx >= 0 ? 1 : -1 });
    const cue = h.cueOf(p.owner);
    if (cue) h.event({ kind: 'cue', id: `${cue}.impact`, x, y });
    const l = p.spec.impactLight;
    if (l) h.event({ kind: 'light', x, y, radius: l.radius, ticks: l.ticks, color: l.color });
  }

  /**
   * Nil's swing cuts light hostile shots (P2-T16.2): every live, hostile, non-`heavy` shot whose body overlaps `box`
   * (full-grid tiles) ends with its impact. Returns the centres of the cut shots (the caller adds the hit feedback).
   */
  cut(box: TileBox): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    for (const p of this.list) {
      if (p.dead || p.friendly || p.spec.heavy) continue;
      const r = p.spec.radius / TS;
      if (p.x + r <= box.x0 || p.x - r >= box.x1 || p.y + r <= box.y0 || p.y - r >= box.y1) continue;
      this.impact(p, p.x, p.y);
      out.push({ x: p.x, y: p.y });
    }
    return out;
  }

  /**
   * Chronos stops time: every live hostile shot, heavy ones too, ends where it hangs (no impact: nothing explodes, no
   * cue). Returns the centres of the destroyed shots (the caller adds the feedback).
   */
  clearHostile(): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    for (const p of this.list) {
      if (p.dead || p.friendly) continue;
      p.dead = true;
      out.push({ x: p.x, y: p.y });
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i]!.dead) this.list.splice(i, 1);
    return out;
  }

  /** Burns the run of one-way tiles in row `ty` through column `tx` (the Ember Wyvern's `ignite`). */
  private ignite(tx: number, ty: number, ticks: number): void {
    const m = this.host.map;
    let a = tx;
    let b = tx;
    while (m.get(a - 1, ty) === T.OneWay) a--;
    while (m.get(b + 1, ty) === T.OneWay) b++;
    for (let x = a; x <= b; x++) this.host.setTile(x, ty, '^', ticks);
  }

  tick(): void {
    const h = this.host;
    const m = h.map;
    for (const p of this.list) {
      if (p.dead) continue;
      const s = p.spec;
      p.prevX = p.x;
      p.prevY = p.y;
      p.age++;
      if (s.returnAfter !== undefined && !p.returning && p.age >= s.returnAfter) p.returning = true;
      if (p.returning) {
        const o = h.ownerAt(p.owner);
        if (!o) {
          p.dead = true;
          continue;
        }
        const speed = Math.max(1, Math.hypot(p.vx, p.vy));
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.6) {
          p.dead = true; // caught
          continue;
        }
        p.vx = (dx / d) * speed;
        p.vy = (dy / d) * speed;
      } else {
        if (s.homing && !p.friendly) {
          const t = h.nilAt();
          const want = Math.atan2(t.y - p.y, t.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          let turn = want - cur;
          while (turn > Math.PI) turn -= 2 * Math.PI;
          while (turn < -Math.PI) turn += 2 * Math.PI;
          const max = s.homing * DT;
          const a = cur + Math.max(-max, Math.min(max, turn));
          const speed = Math.hypot(p.vx, p.vy);
          p.vx = Math.cos(a) * speed;
          p.vy = Math.sin(a) * speed;
        }
        p.vy += (s.gravity ?? 0) * ACTORS.projectileGravity * DT;
      }
      const nx = p.x + p.vx * DT;
      const ny = p.y + p.vy * DT;
      if (!s.ghost) {
        const tx = Math.floor(nx);
        const ty = Math.floor(ny);
        if (m.solid(tx, ty)) {
          this.impact(p, p.x, p.y);
          continue;
        }
        // Falling onto a one-way top (crossed the tile's top edge this tick).
        if (p.vy > 0 && m.oneWay(tx, ty) && Math.floor(p.y) < ty) {
          if (s.ignite) this.ignite(tx, ty, s.ignite);
          this.impact(p, nx, ty);
          continue;
        }
      }
      p.x = nx;
      p.y = ny;
      const r = s.radius / TS;
      const b = this.box;
      b.x0 = p.x - r;
      b.y0 = p.y - r;
      b.x1 = p.x + r;
      b.y1 = p.y + r;
      if (p.friendly) {
        const target = h.hits.overlapping(b)[0];
        if (target) {
          const hit: HitInfo = { damage: s.damage, source: 'projectile', fromX: p.x, crit: false, stagger: false, breaksShield: false };
          target.onHit(hit);
          this.impact(p, p.x, p.y);
          continue;
        }
      } else if (h.attackNil(b, s.damage, p.x)) {
        this.impact(p, p.x, p.y);
        continue;
      }
      if (p.age >= s.life || p.x < -2 || p.y < -2 || p.x > m.w + 2 || p.y > m.h + 2) p.dead = true;
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i]!.dead) this.list.splice(i, 1);
  }
}
