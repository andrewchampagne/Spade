/**
 * HUD glue (ARCHITECTURE §4.4, DESIGN_BIBLE §17.2): copies `RunState` and the level sim's objective into
 * `store.hud`. The loop calls `syncHud` every render; it builds a small object and writes the signal only when
 * something changed, so it is cheap. Gold and heart gains pop "+9" / "+5" floaters by the counters.
 */
import type { CardId, RunState } from '../schema/index.ts';
import { cardLabel, parseCard, SUIT_BIOME } from '../sim/cards.ts';
import { SUB } from '../sim/platformer/collide.ts';
import { idleSlot, type AbilityKey } from '../sim/level/abilities.ts';
import type { LevelSim } from '../sim/level/sim.ts';
import { idleSpecial } from '../sim/level/whirl.ts';
import { tier } from '../sim/run.ts';
import { RAGE } from '../sim/tuning.ts';
import { floater, showBanner, store, type AbilitySlot, type HudState } from '../ui/store.ts';

/** A Q/E/R slot (§17.2): the level's boon runtime when a level is up (cooldown, seal), else owned = ready. */
const slotFor = (run: RunState, sim: LevelSim | null, key: AbilityKey): AbilitySlot => (sim ? sim.boons.slot(key) : idleSlot(run, key));

/**
 * The objective chip text for a level with `total` seals (DESIGN_BIBLE §6.2, §17.2): "Seals 3/7", "Wave 1/2" while an
 * arena holds Nil (P2-T08), then "The way is open".
 */
export function objectiveChip(total: number, left: number, open: boolean, arena?: { wave: number; waves: number } | null): HudState['objective'] {
  if (arena) return { text: `Wave ${arena.wave}/${arena.waves}`, open: false };
  if (total === 0) return null;
  return open ? { text: 'The way is open', open: true } : { text: `Seals ${total - left}/${total}`, open: false };
}

/** The chip while Nil stands in the open gate. */
export const EXIT_CHIP: NonNullable<HudState['objective']> = { text: 'Press W to leave', open: true };

/** Direction (radians, y down) from Nil to the nearest standing seal when 1–2 remain, snapped to 45°; else null. */
export function sealArrow(sim: LevelSim): number | null {
  const o = sim.state.objective;
  if (o.exitOpen || o.sealsLeft < 1 || o.sealsLeft > 2) return null;
  const p = sim.state.player;
  const px = (p.x + p.w / 2) / SUB;
  const py = (p.y + p.h / 2) / SUB;
  let best: { dx: number; dy: number; d: number } | null = null;
  // Live cells: a Pip-Bearer carries its seal, a dropped seal lies where its bearer fell (P2-T08).
  o.sealPos.forEach((s, i) => {
    if (!sim.state.sealsStanding[i]) return;
    const dx = s.x + 0.5 - px;
    const dy = s.y + 0.5 - py;
    const d = dx * dx + dy * dy;
    if (!best || d < best.d) best = { dx, dy, d };
  });
  if (!best) return null;
  const { dx, dy } = best;
  const step = Math.PI / 4;
  return Math.round(Math.atan2(dy, dx) / step) * step;
}

/** The HUD for a run (and the level being played, if any). Pure: tests call it. */
export function hudFromRun(run: RunState, sim: LevelSim | null): HudState {
  const card: CardId | null = sim ? sim.level.card.id : run.deck.current;
  const c = card ? parseCard(card) : null;
  return {
    hearts: run.hearts,
    maxHearts: run.maxHearts,
    gold: run.gold,
    gems: run.gems,
    card,
    voidIndex: c?.kind === 'void' ? run.voidIndex : null,
    n: run.n,
    tier: tier(run) + 1,
    potions: run.potions,
    deathDefiance: run.deathDefiance,
    weapon: run.weapon,
    boons: run.boons,
    cooldowns: { q: slotFor(run, sim, 'q'), e: slotFor(run, sim, 'e'), r: slotFor(run, sim, 'r') },
    special: sim ? sim.special() : idleSpecial(run.weapon),
    rage: run.rage ?? 0,
    unleash: sim && sim.state.rage.left > 0 ? sim.state.rage.left / RAGE.ticks : null,
    // In the open gate the chip says how to leave (the user, 2026-12-09: W, not a touch), even where there are no seals.
    objective: !sim ? null : sim.state.atExit ? EXIT_CHIP
      : objectiveChip(sim.level.seals.length, sim.state.objective.sealsLeft, sim.state.objective.exitOpen, sim.state.objective.arena),
    sealArrow: sim ? sealArrow(sim) : null,
  };
}

const sameSlot = (a: AbilitySlot, b: AbilitySlot): boolean => a.state === b.state && a.secs === b.secs && Math.abs(a.cooldown - b.cooldown) < 1 / 48;
/** The void bar redraws when it moves a pixel of its 80 (or fills, or starts or stops burning). */
const sameVoid = (a: HudState, b: HudState): boolean =>
  (a.unleash === null) === (b.unleash === null) && Math.abs((a.unleash ?? 0) - (b.unleash ?? 0)) < 1 / 80 &&
  Math.abs(a.rage - b.rage) < 1 / 160 && (a.rage >= 1) === (b.rage >= 1);

/** True when two HUD states draw the same. */
export function sameHud(a: HudState, b: HudState): boolean {
  return a.hearts === b.hearts && a.maxHearts === b.maxHearts && a.gold === b.gold && a.gems === b.gems && a.card === b.card && a.voidIndex === b.voidIndex &&
    a.n === b.n && a.tier === b.tier && a.potions === b.potions && a.deathDefiance === b.deathDefiance && a.weapon === b.weapon &&
    a.boons.length === b.boons.length && a.boons.every((x, i) => x === b.boons[i]) &&
    sameSlot(a.cooldowns.q, b.cooldowns.q) && sameSlot(a.cooldowns.e, b.cooldowns.e) && sameSlot(a.cooldowns.r, b.cooldowns.r) && sameSlot(a.special, b.special) &&
    a.objective?.text === b.objective?.text && a.objective?.open === b.objective?.open && a.sealArrow === b.sealArrow && sameVoid(a, b);
}

/** Hearts per HUD row (`.hud-hearts` wraps at 119 px: 12 hearts of 9 px, 1 px apart). */
export const HEART_ROW = 12;

let last: HudState | null = null;

/**
 * Copies the run into `store.hud` (call every render, or on change). `run` null hides the HUD (the table).
 * Gains pop floaters by the counters: gold "+9" right of the purse, hearts "+5" right of the hearts.
 */
export function syncHud(run: RunState | null, sim: LevelSim | null): void {
  syncBossBar(run ? sim : null);
  if (!run) {
    if (store.hud.value) store.hud.value = null;
    last = null;
    return;
  }
  const next = hudFromRun(run, sim);
  if (last && sameHud(last, next)) return;
  if (last) {
    // The hearts wrap at HEART_ROW a row, pushing the purse down a row.
    const rows = Math.ceil(next.maxHearts / HEART_ROW);
    const goldY = 20 + 9 * (rows - 1);
    if (next.gold > last.gold) floater('gold', `+${next.gold - last.gold}`, 8 + 7 + 3 + 6 * String(next.gold).length + 4, goldY);
    if (next.gems > last.gems) floater('gold', `+${next.gems - last.gems}`, 8 + 7 + 3 + 6 * String(next.gems).length + 4, goldY + 11);
    if (next.hearts > last.hearts) floater('heal', `+${next.hearts - last.hearts}`, 8 + 10 * Math.min(HEART_ROW, next.maxHearts) + (next.deathDefiance ? 11 : 0) + 3, 8);
  }
  last = next;
  store.hud.value = next;
}

/** The level banner (1.5 s): "IV ♣ · The Ambush", with the biome under it. */
export function levelBanner(card: CardId, levelName: string, ms?: number): void {
  const c = parseCard(card);
  showBanner(levelName ? `${cardLabel(card)} · ${levelName}` : cardLabel(card), c.suit ? SUIT_BIOME[c.suit] : undefined, ms);
}

/** P2-T07: mirrors the live boss (`sim.state.boss`) into `store.bossBar` (the wide bar gets its phase notches). */
function syncBossBar(sim: LevelSim | null): void {
  const b = sim?.state.boss ?? null;
  const cur = store.bossBar.value;
  if (!b) {
    if (cur) store.bossBar.value = null;
    return;
  }
  if (cur && cur.hp === b.hp && cur.name === b.name && cur.max === b.max) return;
  store.bossBar.value = { name: b.name, hp: b.hp, max: b.max, phases: b.bar === 'wide' ? b.notches : [] };
}
