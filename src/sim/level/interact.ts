/**
 * Interactables on F (ARCHITECTURE §4.3, DESIGN_BIBLE §3.3, §9, §10; P2-T08): `pedestal` (a ware, or altar boon 1|2),
 * `fortune` (Fool's Fortune: the result is rolled first, then its overlay opens), `fountain` (both sips: a gulp
 * below max hearts drains it; at full a wimpy sip, not used up), `chest` (purse + 1 random ware), `tablet` (lore).
 * The nearest within 1.5 tiles wins, a target in front before one behind. Shop and loot logic is `src/sim/shop.ts`
 * and `src/sim/economy.ts`; this only places, focuses and fires them. Pure: results travel as events (`cue`, `say`,
 * `overlay`), and `state.focus` drives the prompt and the shop tooltip.
 */
import type { RngStreams } from '../../core/rng.ts';
import type { BoonId, RunState, SimEvent, WareId } from '../../schema/index.ts';
import type { FortuneData, ShopTooltipData, TabletData } from '../../ui/registry.ts';
import { SUB } from '../platformer/collide.ts';
import type { PlayerState } from '../platformer/controller.ts';
import { boon, isBoonId, slotPlan } from '../boons.ts';
import { drinkFountain, openChest } from '../economy.ts';
import { buyBoon, buyWare, FORTUNE_PRICE, openShop, pullFortune, wareStatus } from '../shop.ts';
import { MECHANICS } from '../tuning.ts';
import { ware, WARE_DEFS } from '../wares.ts';
import type { BuiltLevel } from './build.ts';
import type { PoseClip } from './nil.ts';

export type InteractKind = 'pedestal' | 'fortune' | 'fountain' | 'chest' | 'tablet';
const KINDS: ReadonlySet<string> = new Set<InteractKind>(['pedestal', 'fortune', 'fountain', 'chest', 'tablet']);

export interface Interactable {
  readonly kind: InteractKind;
  /** Index into `level.entities`. */
  readonly entity: number;
  /** Full-grid cell (the air cell it occupies; it stands on y + 1). */
  readonly x: number;
  readonly y: number;
  /** Pedestal: its ware, or its altar slot (1 | 2). */
  readonly ware?: WareId;
  readonly altar?: 1 | 2;
  /** Tablet: its lore text and an optional title. */
  readonly text?: string;
  readonly title?: string;
  /** Spent: the fountain drained, the chest opened, the Fortune pulled (pedestals use `pedestalStatus`). */
  used: boolean;
}

export interface InteractState {
  readonly list: readonly Interactable[];
  /** Index into `list` of what F would use now, or −1. */
  focus: number;
}

export interface InteractHost {
  readonly level: BuiltLevel;
  readonly run: RunState;
  readonly player: PlayerState;
  readonly streams: RngStreams;
  event(e: SimEvent): void;
  pose(clip: PoseClip): void;
}

export interface Interactions {
  readonly state: InteractState;
  /** One tick: refocus, and fire the focused one on an F press (only while Nil is in play). */
  step(interactPressed: boolean, inPlay: boolean): void;
  /** The prompt for the focused interactable ("Buy", "Drink"…), or null. */
  prompt(): { readonly label: string; readonly x: number; readonly y: number } | null;
  /** The shop tooltip for a focused pedestal, or null. */
  tooltip(): ShopTooltipData | null;
  /** A pedestal's tooltip facts (what it sells, sold out or taken), or null for anything else. */
  tooltipFor(i: Interactable): ShopTooltipData | null;
}

const WARE_IDS: ReadonlySet<string> = new Set(WARE_DEFS.map((w) => w.id));

function parse(level: BuiltLevel): Interactable[] {
  const out: Interactable[] = [];
  level.entities.forEach((e, i) => {
    if (e.from === 'wave' || !KINDS.has(e.id)) return;
    const kind = e.id as InteractKind;
    const w = e.props['ware'];
    const a = e.props['altar'];
    const t = e.props['text'];
    const title = e.props['title'];
    out.push({
      kind, entity: i, x: e.x, y: e.y, used: false,
      ...(typeof w === 'string' && WARE_IDS.has(w) ? { ware: w as WareId } : {}),
      ...(a === 1 || a === 2 ? { altar: a } : {}),
      ...(typeof t === 'string' ? { text: t } : {}),
      ...(typeof title === 'string' ? { title } : {}),
    });
  });
  return out;
}

export function createInteractions(host: InteractHost): Interactions {
  const { run, player: p } = host;
  const list = parse(host.level);
  // A shop level rolls a fresh shop on entry (§9.3: the altar's two boons; ware stock per visit).
  if (list.some((i) => i.kind === 'pedestal' || i.kind === 'fortune')) openShop(run, host.streams);
  const state: InteractState = { list, focus: -1 };

  const altarBoon = (i: Interactable): BoonId | null => {
    const id = i.altar ? run.shop?.altar[i.altar - 1] : undefined;
    return id && isBoonId(id) ? id : null;
  };

  /** What a pedestal shows: its tooltip facts. */
  const pedestalInfo = (i: Interactable): ShopTooltipData | null => {
    if (i.ware) {
      const def = ware(i.ware);
      const st = wareStatus(run, i.ware);
      return {
        kind: 'ware', id: i.ware, name: def.name, rule: def.rule, price: def.price, affordable: st !== 'too-poor',
        ...(st === 'sold-out' ? { unavailable: 'Sold out' } : {}),
      };
    }
    const b = altarBoon(i);
    if (!b) return null;
    const def = boon(b);
    const taken = run.boons.includes(b);
    // A third Q/E active swaps one out (the user, 2026-12-05): say which before the buy.
    const plan = slotPlan(run, b);
    return {
      kind: 'boon', id: b, name: def.name, rule: def.rule, price: def.price, affordable: run.gold >= def.price,
      ...(taken ? { unavailable: 'Taken' } : {}),
      ...(plan?.replaces ? { warn: `Replaces ${boon(plan.replaces).name} (${plan.key.toUpperCase()})` } : {}),
    };
  };

  const focusable = (i: Interactable): boolean => {
    if (i.kind === 'pedestal') return pedestalInfo(i) !== null;
    if (i.kind === 'tablet') return true;
    return !i.used;
  };

  const refocus = (): void => {
    const cx = (p.x + p.w / 2) / SUB;
    const cy = (p.y + p.h / 2) / SUB;
    let best = -1;
    let bestScore = Infinity;
    list.forEach((it, k) => {
      if (!focusable(it)) return;
      const dx = it.x + 0.5 - cx;
      const dy = it.y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > MECHANICS.interactRadius) return;
      // §3.3: the nearest target in front wins (one behind Nil counts a tile farther).
      const score = d + (dx * p.facing < -0.25 ? 1 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = k;
      }
    });
    state.focus = best;
  };

  const at = (i: Interactable): { x: number; y: number } => ({ x: i.x + 0.5, y: i.y + 0.5 });
  const cue = (id: string, i: Interactable): void => host.event({ kind: 'cue', id, ...at(i) });
  const say = (text: string, i: Interactable, tone?: 'heal' | 'gold' | 'hurt' | 'crit'): void =>
    host.event({ kind: 'say', text, x: i.x + 0.5, y: i.y - 0.5, ...(tone ? { tone } : {}) });

  const fire = (i: Interactable): void => {
    switch (i.kind) {
      case 'pedestal': {
        if (i.ware) {
          const r = buyWare(run, i.ware);
          if (r === 'ok') {
            cue('shop.buy', i);
            host.event({ kind: 'vfx', id: 'shop.buy', ...at(i) });
            say(ware(i.ware).name, i, 'gold');
            host.pose('interact');
          } else if (r === 'too-poor') {
            cue('shop.kazoo', i); // §9.2: can't afford it, a kazoo honk
            say('Not enough gold', i, 'hurt');
          } else {
            cue('ui.error', i);
            say('Sold out', i);
          }
          return;
        }
        const b = altarBoon(i);
        if (!b) return;
        const r = buyBoon(run, host.streams, b);
        if (r.ok) {
          cue('shop.buy', i);
          cue('ui.boon', i);
          host.event({ kind: 'vfx', id: 'shop.buy', ...at(i) });
          say(r.grant.replaced ? `${boon(b).name} · ${boon(r.grant.replaced).name} lost` : boon(b).name, i, 'gold');
          host.pose('interact');
        } else if (r.reason === 'too-poor') {
          cue('shop.kazoo', i);
          say('Not enough gold', i, 'hurt');
        } else {
          cue('ui.error', i);
          say('Taken', i);
        }
        return;
      }
      case 'fortune': {
        const r = pullFortune(run, host.streams);
        if (!r.ok) {
          cue(r.reason === 'too-poor' ? 'shop.kazoo' : 'ui.error', i);
          say(r.reason === 'too-poor' ? 'Not enough gold' : r.reason === 'pulled' ? 'One pull per shop' : 'Nothing left to win', i, r.reason === 'too-poor' ? 'hurt' : undefined);
          if (r.reason === 'pulled') i.used = true;
          return;
        }
        i.used = true;
        cue('reel.pull', i);
        host.pose('interact');
        const data: FortuneData = {
          reels: [r.boon, r.boon, r.boon], result: r.boon, price: FORTUNE_PRICE, jackpot: r.jackpot,
          ...(r.grant.replaced ? { replaced: r.grant.replaced } : {}),
        };
        host.event({ kind: 'overlay', id: 'fortune', data });
        return;
      }
      case 'fountain': {
        const r = drinkFountain(run);
        host.pose('drink');
        if (r.kind === 'gulp') {
          // §10: heal 5 (to max), a deep gulp + choir, gold motes, a "+N" pop; the water drains (one use).
          i.used = true;
          cue('fountain.gulp', i);
          host.event({ kind: 'vfx', id: 'fountain.gulp', ...at(i) });
          say(`+${r.healed}`, i, 'heal');
        } else {
          // §10: at full, a wimpy sip and a deflating whistle; the fountain is not used up.
          cue('fountain.sip', i);
          say('…already full.', i);
        }
        return;
      }
      case 'chest': {
        const r = openChest(run, host.streams);
        i.used = true;
        cue('sanctum.chest', i);
        host.event({ kind: 'vfx', id: 'chest.open', ...at(i) });
        host.pose('interact');
        say(`+${r.gold} gold${r.ware ? ` · ${ware(r.ware).name}` : ''}`, i, 'gold');
        return;
      }
      case 'tablet': {
        cue('level.tablet', i);
        const data: TabletData = { text: i.text ?? '…', ...(i.title ? { title: i.title } : {}) };
        host.event({ kind: 'overlay', id: 'tablet', data });
        return;
      }
    }
  };

  const LABEL: Readonly<Record<InteractKind, string>> = { pedestal: 'Buy', fortune: 'Pull', fountain: 'Drink', chest: 'Open', tablet: 'Read' };

  return {
    state,
    step(pressed, inPlay) {
      if (!inPlay) {
        state.focus = -1;
        return;
      }
      refocus();
      if (pressed && state.focus >= 0) {
        fire(list[state.focus]!);
        refocus();
      }
    },
    prompt() {
      const i = list[state.focus];
      return i ? { label: LABEL[i.kind], x: i.x + 0.5, y: i.y } : null;
    },
    tooltip() {
      const i = list[state.focus];
      return i?.kind === 'pedestal' ? pedestalInfo(i) : null;
    },
    tooltipFor: (i) => (i.kind === 'pedestal' ? pedestalInfo(i) : null),
  };
}
