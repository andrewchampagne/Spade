/**
 * Debug URL flags (ARCHITECTURE §10), parsed once at boot and typed. Any combination; unknown flags warn.
 * `parseFlags` takes the query string so Node tests can call it; `flags` is the page's parse.
 */

export type VoidBossFlag = 'bishop' | 'cultist' | 'horror';

export interface Flags {
  /** `?card=7H`: skip the table and play that card (any id: `JH`, `AS`, `JK1`, `RULES`, `V-BISHOP`, `GOD`). */
  card: string | null;
  /** `?seed=N`: run seed. */
  seed: number | null;
  /** `?skipShuffle`: the table starts squared and auto-draws. */
  skipShuffle: boolean;
  /** `?fresh`: force a fresh profile (RULES). */
  fresh: boolean;
  /** `?boons=iris,fujin`: grant boons. */
  boons: string[];
  /** `?weapon=hammer`: start weapon. */
  weapon: string | null;
  /** `?hearts=`, `?gold=`: set values. */
  hearts: number | null;
  gold: number | null;
  /** `?tier=1..3`: `2` starts the run at n = 18, `3` at n = 36. */
  tier: 1 | 2 | 3 | null;
  /** `?void=bishop`: jump into a Void boss. */
  void: VoidBossFlag | null;
  /** `?god`: jump to the God (Nil invincible). */
  god: boolean;
  /** `?hitboxes`: draw hitboxes and hurtboxes. */
  hitboxes: boolean;
  /** `?overview`: the level camera shows the whole card. */
  overview: boolean;
  /** `?save=local`: the localStorage SaveStore. */
  save: 'memory' | 'local';
  /** `?hair`: start with Nil's hair instead of his hood (the Settings row). */
  hair: boolean;
  /** `?debug`: `window.__SPADE__` outside dev, and the tick/fps overlay. */
  debug: boolean;
  /** `?sounds`: the sound board instead of the game (P4-SFX). */
  sounds: boolean;
}

const KNOWN = new Set([
  'card', 'seed', 'skipShuffle', 'fresh', 'boons', 'weapon', 'hearts', 'gold', 'tier',
  'void', 'god', 'hitboxes', 'overview', 'save', 'hair', 'debug', 'sounds',
]);

/** Number cards 2–10, courts, Aces, Jokers (incl. Loki's), RULES, the Void hand. */
const CARD_RE = /^(?:(?:[2-9]|10|[JQKA])[CSDH]|JK[12]|JKL[1-9]\d*|RULES|V-BISHOP|V-CULTIST|V-HORROR|GOD)$/;

export function isCardIdString(s: string): boolean {
  return CARD_RE.test(s);
}

export function parseFlags(search: string, warn: (msg: string) => void = () => {}): Flags {
  const q = new URLSearchParams(search);
  for (const k of q.keys()) if (!KNOWN.has(k)) warn(`[flags] unknown flag ?${k} (ARCHITECTURE §10 lists them)`);

  const bool = (k: string): boolean => q.has(k) && q.get(k) !== '0' && q.get(k) !== 'false';
  const int = (k: string): number | null => {
    const raw = q.get(k);
    if (raw === null) return null;
    const v = Number(raw);
    if (raw.trim() === '' || !Number.isFinite(v)) {
      warn(`[flags] ?${k}=${raw} is not a number; ignored`);
      return null;
    }
    return Math.trunc(v);
  };

  let card = q.get('card')?.trim().toUpperCase() ?? null;
  if (card !== null && !isCardIdString(card)) {
    warn(`[flags] ?card=${card} is not a card id; ignored`);
    card = null;
  }

  const tierRaw = int('tier');
  let tier: Flags['tier'] = null;
  if (tierRaw !== null) {
    if (tierRaw === 1 || tierRaw === 2 || tierRaw === 3) tier = tierRaw;
    else warn(`[flags] ?tier=${tierRaw} must be 1, 2 or 3; ignored`);
  }

  const voidRaw = q.get('void')?.trim().toLowerCase() ?? null;
  let voidBoss: VoidBossFlag | null = null;
  if (voidRaw !== null) {
    if (voidRaw === 'bishop' || voidRaw === 'cultist' || voidRaw === 'horror') voidBoss = voidRaw;
    else warn(`[flags] ?void=${voidRaw} must be bishop, cultist or horror; ignored`);
  }

  const saveRaw = q.get('save');
  if (saveRaw !== null && saveRaw !== 'local' && saveRaw !== 'memory') warn(`[flags] ?save=${saveRaw} must be local or memory`);

  const seed = int('seed');
  return {
    card,
    seed: seed === null ? null : seed >>> 0,
    skipShuffle: bool('skipShuffle'),
    fresh: bool('fresh'),
    boons: (q.get('boons') ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    weapon: q.get('weapon')?.trim().toLowerCase() || null,
    hearts: int('hearts'),
    gold: int('gold'),
    tier,
    void: voidBoss,
    god: bool('god'),
    hitboxes: bool('hitboxes'),
    overview: bool('overview'),
    save: saveRaw === 'local' ? 'local' : 'memory',
    hair: bool('hair'),
    debug: bool('debug'),
    sounds: bool('sounds'),
  };
}

export const flags: Flags = parseFlags(
  typeof location !== 'undefined' ? location.search : '',
  (m) => console.warn(m),
);
