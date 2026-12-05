/**
 * Motley, the Joker's shopkeeper (DESIGN_BIBLE §9.1, §9.4; P3-BZ-T01, redrawn bold in T01b): a jester on his wagon
 * stage, two faces on one head. An actor in the `hazard` role, harmless (no contact damage, never dies, no gold, no kill).
 * - **Masks:** comedy (gold, grin) while Nil can afford the offer nearest him, tragedy (silver) when not; a swivel
 *   between them. Nothing left to sell: comedy.
 * - **Barks** (12 lines, §9.4): a greeting, can't afford (on reaching an offer he can't pay for), a purchase, Death
 *   Defiance, the Fortune's jackpot or dud (just after its overlay closes), struck by Nil, leaving without buying.
 *   A bark is a `say` over his head with the `shop.motley` voice; one at a time (2.5 s), the big ones cut in.
 * - **Stage hand:** the framework has no skins for pedestals, the altar or the cabinet yet (Request #1), so his first
 *   tick emits `bazaar.dress` (the tent's dressing, `dress.view.ts`) and he keeps it in step with the shop:
 *   `bazaar.offer[.<boon>]` when an offer shows, `bazaar.gone` when it sells out, is taken or the Fortune is spent.
 * Pure: reads `ctx.run` only (gold, boons, the shop), never writes it.
 */
import type { Actor, ActorContext, BoonId, EnemyBrain, EnemyDef, RunState } from '../../../schema/index.ts';
import { boon, isBoonId } from '../../../sim/boons.ts';
import { FRAME } from '../../../sim/level/build.ts';
import { FORTUNE_PRICE, wareStatus } from '../../../sim/shop.ts';
import { ware } from '../../../sim/wares.ts';
import { SPOTS, WARE_ORDER } from './layout.ts';
import type { ShopVariant } from './levels.ts';

/** The twelve lines (§9.4). */
export const BARKS = {
  greet: 'A blank card at my counter? Business is business.',
  again: 'Back again, little blank?',
  poor: ['Gold first. Dreams later.', 'Your purse weighs less than you.'],
  buy: ['Sold! No refunds, no regrets.', 'Fine choice! I lie, but it is.'],
  defiance: 'Death is a debt. I sell extensions.',
  jackpot: 'The house weeps! Take it.',
  dud: 'Ha! The cards love a joke.',
  struck: ['Ow! Violence costs extra.', 'Strike the merchant, pay the tax!'],
  leave: 'Leaving empty-handed? Rude.',
} as const;

/** Every bark line, for tests and the count (8–12, §9.4). */
export const BARK_LINES: readonly string[] = Object.values(BARKS).flat();

/** Timings (ticks, 120 Hz). */
export const MOTLEY = {
  /** A bark's bubble (§9.4: 2.5 s); a minor bark waits for the last to finish. */
  bark: 300,
  /** The head's swivel between masks. */
  swivel: 18,
  /** The flinch when struck. */
  flinch: 24,
  /** After the Fortune's overlay closes, the jackpot or dud line. */
  fortuneDelay: 30,
  /** How near (tiles) Nil must be to an offer for "can't afford" (a little more than the 1.5-tile interact reach). */
  near: 1.7,
} as const;

type Mood = 'comedy' | 'tragedy';

export interface MotleyState {
  t: number;
  mood: Mood;
  swivel: number;
  flinch: number;
  /** Ticks until a minor bark may play. */
  quiet: number;
  bought: number;
  pulled: boolean;
  /** Ticks until the Fortune line (−1 none pending). */
  fortune: number;
  /** The offer Nil was told he can't afford (until he leaves it), or −1. */
  poorAt: number;
  left: boolean;
  /** Per offer (wares, altar 1, altar 2, Fortune): shown last tick. */
  shown: boolean[];
}

/** An offer on the stall: where it is (full grid), its price and whether it is still for sale. */
interface Offer {
  readonly x: number;
  readonly y: number;
  readonly price: number;
  readonly open: boolean;
  /** The boon on an altar pedestal. */
  readonly boon?: BoonId;
  readonly fortune?: boolean;
}

/** Everything on sale now, in a fixed order: the five wares, altar 1, altar 2, Fool's Fortune. */
export function offers(run: Readonly<RunState>): Offer[] {
  const out: Offer[] = WARE_ORDER.map((id, i) => {
    const s = SPOTS.wares[i]!;
    return { x: s.x + FRAME, y: s.y + FRAME, price: ware(id).price, open: wareStatus(run as RunState, id) !== 'sold-out' };
  });
  SPOTS.altar.forEach((s, i) => {
    const id = run.shop?.altar[i];
    const b = id && isBoonId(id) ? id : undefined;
    out.push({ x: s.x + FRAME, y: s.y + FRAME, price: b ? boon(b).price : 0, open: !!b && !run.boons.includes(b), ...(b ? { boon: b } : {}) });
  });
  const f = SPOTS.fortune;
  out.push({ x: f.x + FRAME, y: f.y + FRAME, price: FORTUNE_PRICE, open: !!run.shop && !run.shop.fortunePulled, fortune: true });
  return out;
}

/** The mask for the offer nearest Nil (§9.1): comedy when he can pay for it, tragedy when not. */
export function moodFor(run: Readonly<RunState>, px: number, py: number): Mood {
  let best: Offer | null = null;
  let bd = Infinity;
  for (const o of offers(run)) {
    if (!o.open) continue;
    const d = Math.hypot(o.x + 0.5 - px, o.y + 1 - py);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return !best || run.gold >= best.price ? 'comedy' : 'tragedy';
}

function bark(self: Actor<MotleyState>, ctx: ActorContext, text: string, major: boolean): void {
  if (!major && self.state.quiet > 0) return;
  self.state.quiet = MOTLEY.bark;
  ctx.emit({ kind: 'say', text, x: self.x, y: self.y - 3.4 });
  ctx.emit({ kind: 'cue', id: 'shop.motley', x: self.x, y: self.y - 2 });
}

function brain(variant: ShopVariant): EnemyBrain<MotleyState> {
  const dressDir = variant === 'red' ? 1 : variant === 'black' ? 2 : 3;
  return {
    init(_self, ctx) {
      return {
        t: 0, mood: 'comedy', swivel: 0, flinch: 0, quiet: 0, bought: ctx.run.shop?.bought.length ?? 0,
        pulled: ctx.run.shop?.fortunePulled ?? false, fortune: -1, poorAt: -1, left: false, shown: [],
      };
    },
    tick(self, ctx) {
      const s = self.state;
      const run = ctx.run;
      self.vx = 0;
      self.facing = ctx.player.x < self.x ? -1 : 1;
      const list = offers(run);
      if (s.t === 0) {
        ctx.emit({ kind: 'vfx', id: 'bazaar.dress', x: self.x, y: self.y, dir: dressDir });
        s.mood = moodFor(run, ctx.player.x, ctx.player.y);
        bark(self, ctx, run.boons.length ? BARKS.again : BARKS.greet, true);
      }
      // Keep the stall dressing in step: an offer appears, sells out, is taken; the Fortune is spent.
      list.forEach((o, i) => {
        if (s.shown[i] === o.open) return;
        s.shown[i] = o.open;
        const id = !o.open ? 'bazaar.gone' : o.boon ? `bazaar.offer.${o.boon}` : o.fortune ? 'bazaar.offer.fortune' : 'bazaar.offer';
        ctx.emit({ kind: 'vfx', id, x: o.x, y: o.y });
      });
      s.t++;
      if (s.quiet > 0) s.quiet--;
      if (s.flinch > 0) s.flinch--;
      if (s.swivel > 0) s.swivel--;

      // Purchases and the Fortune.
      const shop = run.shop;
      if (shop && shop.bought.length > s.bought) {
        const last = shop.bought[shop.bought.length - 1];
        s.bought = shop.bought.length;
        bark(self, ctx, last === 'death-defiance' ? BARKS.defiance : ctx.rng.pick(BARKS.buy), true);
      }
      if (shop?.fortunePulled && !s.pulled) {
        s.pulled = true;
        s.fortune = MOTLEY.fortuneDelay;
      }
      if (s.fortune >= 0 && s.fortune-- === 0) {
        const won = run.boons[run.boons.length - 1];
        const jackpot = won ? boon(won).price >= FORTUNE_PRICE : false;
        bark(self, ctx, jackpot ? BARKS.jackpot : BARKS.dud, true);
      }

      // Can't afford: once per offer Nil walks up to.
      const p = ctx.player;
      const at = list.findIndex((o) => o.open && Math.hypot(o.x + 0.5 - p.x, o.y + 1 - p.y) < MOTLEY.near);
      if (at < 0) s.poorAt = -1;
      else if (at !== s.poorAt && run.gold < list[at]!.price) {
        s.poorAt = at;
        bark(self, ctx, ctx.rng.pick(BARKS.poor), false);
      } else if (run.gold >= list[at]!.price) s.poorAt = -1;

      // Leaving without buying: Nil drops into the exit flap.
      if (!s.left && p.x >= SPOTS.exit.x + FRAME && p.y > SPOTS.exit.y + FRAME && (shop?.bought.length ?? 0) === 0 && !shop?.fortunePulled) {
        s.left = true;
        bark(self, ctx, BARKS.leave, true);
      }

      // The masks.
      const mood = moodFor(run, p.x, p.y);
      if (mood !== s.mood) {
        s.mood = mood;
        s.swivel = MOTLEY.swivel;
      }
      self.anim = s.flinch > 0 ? 'struck' : s.swivel > 0 ? (s.mood === 'tragedy' ? 'swivel' : 'unswivel') : s.mood === 'tragedy' ? 'tragedy' : 'idle';
      self.hp = self.maxHp;
    },
    onHit(self, _hit, ctx) {
      self.state.flinch = MOTLEY.flinch;
      bark(self, ctx, ctx.rng.pick(BARKS.struck), true);
      return 0;
    },
  };
}

const SHEET: Readonly<Record<ShopVariant, string>> = { red: 'bazaar-motley-red', black: 'bazaar-motley-black', loki: 'bazaar-motley-loki' };
const NAME: Readonly<Record<ShopVariant, string>> = { red: 'Motley (Red Joker)', black: 'Motley (Black Joker)', loki: "Motley (Loki's Joker)" };
/** The bells on his hat: gold for Red and Loki, silver for Black. */
const BELL: Readonly<Record<ShopVariant, string>> = { red: '#f0d38a', black: '#b8c0cc', loki: '#f0d38a' };

export function motley(variant: ShopVariant): EnemyDef<MotleyState> {
  return {
    id: `motley-${variant}`,
    name: NAME[variant],
    suit: 'void',
    role: 'hazard',
    size: 'M',
    hp: 999,
    contactDamage: 0,
    gold: 0,
    hitbox: { x: -7, y: -40, w: 14, h: 40 },
    knockback: 0,
    threat: 0,
    brain: brain(variant),
    view: {
      sheet: SHEET[variant],
      anims: {
        idle: { frames: 4, fps: 4 },
        tragedy: { frames: 4, fps: 3 },
        swivel: { frames: 3, fps: 20, loop: false },
        unswivel: { frames: 3, fps: 20, loop: false },
        struck: { frames: 2, fps: 12, loop: false },
      },
      // No additive glow: it sat on the mask and washed out the comedy/tragedy swivel (T01b). A rim (the bells' trim)
      // keeps the readability rule; a warm light pool keeps him lit on his dark stage.
      rim: BELL[variant],
      light: { color: '#e0a040', radius: 3 },
    },
  };
}

export const MOTLEYS: readonly EnemyDef<MotleyState>[] = [motley('red'), motley('black'), motley('loki')];
