/**
 * The overlay registry (ARCHITECTURE §4.5; a contract file, frozen at the `slice` tag). Overlays by id, fed by
 * `ViewPack.overlays` (`src/schema/pack.ts`). Phase 2 ships a plain version of every id (`src/ui/plain/`);
 * a pack registering an id overrides it (logged once). Two packs registering the same id is an error.
 *
 * The game opens one with `store.overlay.value = { id, data }`; `hud` is always drawn while `store.hud` is set.
 * The data each id receives is typed below: streams build fancy versions against these shapes.
 */
import type { BoonId, CardId, PackId, ViewPack, WeaponId, WareId } from '../schema/index.ts';

/** Every overlay id. UIAUDIO: hud … credits, tablet; BAZAAR: shop.tooltip, fortune, prism-reel; core: reward (2026-12-09). */
export const OVERLAY_IDS = [
  'hud', 'pause', 'settings', 'summary', 'title-card', 'rules-face', 'status', 'credits', 'tablet',
  'shop.tooltip', 'fortune', 'prism-reel', 'reward',
] as const;
export type OverlayId = (typeof OVERLAY_IDS)[number];

/** Props every overlay gets. `close()` calls `actions.closeOverlay()`. */
export interface OverlayProps<D = unknown> {
  readonly data?: D;
  readonly close: () => void;
}

/**
 * An overlay component (Preact). Typed loosely in `ViewPack` (`OverlayComponent`) to keep the schema Preact-free;
 * `D` defaults to `never` so a component typed for its own data shape fits any slot.
 */
export type Overlay<D = never> = (props: OverlayProps<D>) => unknown;

// ── Data shapes per id ─────────────────────────────────────────────────────────────────────────────────────

/** `summary`: the run summary (DESIGN_BIBLE §17.3). Built by `src/game/menus.ts` (`buildSummary`). */
export interface SummaryData {
  /** True: "THE DEALER FALLS"; false: "THE HOUSE WINS". */
  readonly won: boolean;
  /** Playing cards drawn (of 54). */
  readonly n: number;
  /** Void cards cleared (of 4). */
  readonly voidCleared: number;
  /** Cleared cards, in order (the strip). */
  readonly cleared: readonly CardId[];
  readonly boons: readonly BoonId[];
  /** Gold held at the end, and earned over the run. */
  readonly gold: number;
  readonly goldEarned: number;
  /** Gems won this run (the ♣ reward; banked into the profile). Absent: none. */
  readonly gems?: number;
  readonly kills: number;
  /** Run time in seconds. */
  readonly seconds: number;
  readonly seed: number;
  /** "Felled by the Lantern Monk on IV ♣", "Abandoned on IV ♣", or the win line. */
  readonly cause: string;
  /** A closing line. */
  readonly epitaph: string;
}

/** `status`: the Tab run-status panel (DESIGN_BIBLE §17.3). Never the hidden order. */
export interface StatusData {
  /** Cards left to draw in the deck. */
  readonly cardsLeft: number;
  /** The card being played, if any. */
  readonly card: CardId | null;
  readonly n: number;
  readonly tier: number;
  readonly gold: number;
  readonly hearts: number;
  readonly maxHearts: number;
  readonly potions: number;
  readonly deathDefiance: boolean;
  readonly weapon: WeaponId;
  readonly weaponName: string;
  /** Owned boons with their rule and live state (`ready`, `4 s`, `sealed`, `spent`, or '' for passives). */
  readonly boons: readonly { readonly id: BoonId; readonly name: string; readonly rule: string; readonly state: string }[];
  /** Cards the Norns moved to the top that are still to come (in order), else empty. */
  readonly norns: readonly CardId[];
}

/** `title-card`: a boss's title card (DESIGN_BIBLE §17.3); the game closes it when the intro ends. */
export interface TitleCardData {
  readonly title: string;
  readonly sub?: string;
}

/** `tablet`: a lore tablet read with F (P2-T08); the level pauses until it closes. */
export interface TabletData {
  readonly title?: string;
  readonly text: string;
}

/** `shop.tooltip`: a ware or boon on its pedestal (DESIGN_BIBLE §9.2). */
export interface ShopTooltipData {
  readonly kind: 'ware' | 'boon';
  readonly id: WareId | BoonId;
  readonly name: string;
  readonly rule: string;
  readonly price: number;
  readonly affordable: boolean;
  /** "Sold out", "Taken", or absent. */
  readonly unavailable?: string;
  /** A warning before buying, e.g. a third Q/E active swapping one out ("Replaces Boon of Zeus (E)"). */
  readonly warn?: string;
  /**
   * Where the pedestal is on screen (grid px, set by the game; P2-T16.0): its centre `x`, the `top` the tooltip
   * sits above (over the F cap and Nil's head) and the `bottom` it drops under when there is no room above.
   * Absent: the tooltip sits low and centred.
   */
  readonly at?: { readonly x: number; readonly top: number; readonly bottom: number };
}

/** `fortune`: Fool's Fortune after its pull (DESIGN_BIBLE §9.3); the result is rolled first. */
export interface FortuneData {
  /** What each reel stops on (all three equal the result). */
  readonly reels: readonly [BoonId, BoonId, BoonId];
  readonly result: BoonId;
  readonly price: number;
  /** A third Q/E active won: the boon it swapped out (the overlay says so). */
  readonly replaced?: BoonId;
  /** Worth at least the price. */
  readonly jackpot: boolean;
}

/** One card on the `reward` overlay: a boon to take or upgrade, or the fixed reward. */
export interface RewardChoiceData {
  /** The boon (its card art), absent for the fixed rewards. */
  readonly boon?: BoonId;
  /** Another card's art by icon id, drawn ×2 like a boon's (a court trophy's `trophy-<id>`). */
  readonly art?: string;
  /** "Boon of Zeus", "Spoils of the Grove". */
  readonly name: string;
  /** A small line over the rule: "Lv 2 → Lv 3", "New boon · Q/E". */
  readonly tag: string;
  /** The body: the rule, or the upgrade's "Damage per hit 12 → 17"; an icon id leads a line (`heart-full`, `coin`, `gem`). */
  readonly lines: readonly { readonly text: string; readonly icon?: string; readonly hot?: boolean }[];
  /** "Replaces Boon of Zeus" (a third Q/E active). */
  readonly warn?: string;
  /** ♦: the boon's level track as pips (`level` lit, the next one marked, of `max`). */
  readonly pips?: { readonly level: number; readonly max: number };
}

/**
 * `reward`: the exit gate's reward (the user, 2026-12-09: Hades's room rewards, taken as Nil leaves by W). ♠ a new
 * boon (2 to choose from), ♦ a boon upgraded (up to 3), ♣ spoils, ♥ a max heart; a court first offers its trophy (4
 * to choose from, 2026-12-11). The overlay calls
 * `actions.takeReward(i)` with the chosen card; the game closes it.
 */
export interface RewardData {
  readonly suit: 'C' | 'S' | 'D' | 'H';
  readonly title: string;
  /** A line under the title (a fallback says why). */
  readonly sub?: string;
  readonly choices: readonly RewardChoiceData[];
}

/** `prism-reel`: a holo card's weapon swap (DESIGN_BIBLE §7.3). */
export interface PrismReelData {
  readonly from: WeaponId;
  readonly to: WeaponId;
  readonly toName: string;
}

// ── The registry ───────────────────────────────────────────────────────────────────────────────────────────

export interface OverlayRegistry {
  /** The component for an id (a pack's, else the plain one), or null for an unknown id. */
  get(id: string): Overlay | null;
  /** Registers a view pack's overlays. */
  register(pack: ViewPack): void;
  /** Which pack provides each id ('core' = the plain fallback). */
  owners(): Readonly<Record<string, PackId>>;
}

export function createOverlayRegistry(
  plain: Readonly<Record<OverlayId, Overlay>>,
  log: (msg: string) => void = () => {},
): OverlayRegistry {
  const table = new Map<string, { pack: PackId; c: Overlay }>();
  for (const id of OVERLAY_IDS) table.set(id, { pack: 'core', c: plain[id] });
  return {
    get: (id) => table.get(id)?.c ?? null,
    register(pack) {
      for (const [id, c] of Object.entries(pack.overlays ?? {})) {
        const prev = table.get(id);
        if (prev && prev.pack !== 'core' && prev.pack !== pack.id) {
          throw new Error(`[overlays] '${id}' registered by both ${prev.pack} and ${pack.id}`);
        }
        if (!OVERLAY_IDS.includes(id as OverlayId)) log(`[overlays] ${pack.id} adds overlay '${id}' (not a Phase 2 id)`);
        else if (prev?.pack === 'core') log(`[overlays] ${pack.id} overrides '${id}'`);
        table.set(id, { pack: pack.id, c: c as Overlay });
      }
    },
    owners: () => Object.fromEntries([...table].map(([id, v]) => [id, v.pack])),
  };
}
