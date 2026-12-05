/**
 * The content registry (ARCHITECTURE §4.3; a contract file, frozen at the `slice` tag). Pure.
 * `core` registers first and its ids are defaults: a stream pack may override a core id (logged once).
 * Two stream packs registering the same id is an error. Missing content resolves to the fallbacks of §4.3:
 * graybox levels here; placeholder enemies, the test boss and the rest as their systems land.
 */
import type {
  BiomeDef, BossDef, CardId, ContentPack, CueDef, EnemyDef, EnemyRole, EntityProps, LevelDef, PackId, PropDef,
  SizeClass, SongDef, WeaponDef,
} from '../schema/index.ts';
import { parseCard } from '../sim/cards.ts';
import { makeGraybox } from '../sim/level/graybox.ts';
import { ENEMY_ROSTER, THREAT_COST, type RosterEntry } from './roster.ts';

/**
 * Framework entities (`FrameworkEntityId`, src/schema/level.ts). `mob` is not listed: the builder rolls it into the
 * suit's enemy, and a suitless one stays `mob` with its `role`, which must resolve as that role's placeholder.
 */
export const FRAMEWORK_ENTITIES: ReadonlySet<string> = new Set([
  'seal', 'nest', 'urn', 'dummy', 'glowbloom', 'lantern', 'rope', 'gust', 'pedestal', 'fortune', 'fountain', 'chest', 'tablet',
]);

type Kind = 'level' | 'enemy' | 'boss' | 'weapon' | 'biome' | 'prop' | 'cue' | 'song';

interface Entry<V> {
  readonly value: V;
  readonly pack: PackId;
}

/** What an entity id resolves to, for the builder's consumers and `levels:check`. */
export interface EntityInfo {
  readonly kind: 'framework' | 'enemy' | 'boss' | 'prop' | 'unknown';
  readonly role?: EnemyRole;
  readonly size?: SizeClass;
  /** Threat-budget cost (DESIGN_BIBLE §6.1, §13.1). */
  readonly threat: number;
  /** True when the id is not registered and a fallback (placeholder, inert marker) stands in. */
  readonly fallback: boolean;
}

export class Registry {
  private readonly tables: { [K in Kind]: Map<string, Entry<unknown>> } = {
    level: new Map(), enemy: new Map(), boss: new Map(), weapon: new Map(), biome: new Map(), prop: new Map(), cue: new Map(), song: new Map(),
  };
  private readonly grayboxes = new Map<string, LevelDef>();
  private readonly logged = new Set<string>();
  /** Notices (overrides, fallbacks), each logged once. */
  readonly log: string[] = [];

  constructor(private readonly onLog: (msg: string) => void = () => {}) {}

  private note(msg: string): void {
    if (this.logged.has(msg)) return;
    this.logged.add(msg);
    this.log.push(msg);
    this.onLog(msg);
  }

  private put<V>(kind: Kind, id: string, value: V, pack: PackId): void {
    const table = this.tables[kind];
    const prev = table.get(id);
    if (prev) {
      if (prev.pack !== 'core' || pack === 'core')
        throw new Error(`[registry] ${kind} '${id}' registered by both ${prev.pack} and ${pack}`);
      this.note(`[registry] ${pack} overrides core ${kind} '${id}'`);
    }
    table.set(id, { value, pack });
  }

  private get<V>(kind: Kind, id: string): V | undefined {
    return this.tables[kind].get(id)?.value as V | undefined;
  }

  /** Registers a pack. Register `core` first. */
  register(pack: ContentPack): void {
    for (const l of pack.levels ?? []) this.put('level', l.id, l, pack.id);
    for (const e of pack.enemies ?? []) this.put('enemy', e.id, e, pack.id);
    for (const b of pack.bosses ?? []) this.put('boss', b.id, b, pack.id);
    for (const w of pack.weapons ?? []) this.put('weapon', w.id, w, pack.id);
    for (const b of pack.biomes ?? []) this.put('biome', b.id, b, pack.id);
    for (const p of pack.props ?? []) this.put('prop', p.id, p, pack.id);
    for (const c of pack.cues ?? []) this.put('cue', c.id, c, pack.id);
    for (const s of pack.songs ?? []) this.put('song', s.id, s, pack.id);
  }

  /**
   * The level for a card (ARCHITECTURE §4.3 "Level lookup"): its own id; courts `J*`/`Q*`/`K*`; Aces `A*`;
   * Jokers `JK*`; else a graybox.
   */
  level(card: CardId): LevelDef {
    const packed = this.packLevel(card);
    if (packed) return packed;
    let g = this.grayboxes.get(card);
    if (!g) {
      g = makeGraybox(parseCard(card));
      this.grayboxes.set(card, g);
    }
    return g;
  }

  /** The pack-supplied level for a card (own id, then template), or undefined (a graybox stands in). */
  packLevel(card: CardId): LevelDef | undefined {
    const own = this.get<LevelDef>('level', card);
    if (own) return own;
    const c = parseCard(card);
    const template = c.kind === 'face' || c.kind === 'ace' ? `${String(c.rank)}*` : c.kind === 'joker' ? 'JK*' : null;
    return template ? this.get<LevelDef>('level', template) : undefined;
  }

  enemy(id: string): EnemyDef | undefined {
    return this.get<EnemyDef>('enemy', id);
  }

  boss(id: string): BossDef | undefined {
    return this.get<BossDef>('boss', id);
  }

  weapon(id: string): WeaponDef | undefined {
    return this.get<WeaponDef>('weapon', id);
  }

  biome(id: string): BiomeDef | undefined {
    return this.get<BiomeDef>('biome', id) ?? this.get<BiomeDef>('biome', 'graybox');
  }

  prop(id: string): PropDef | undefined {
    return this.get<PropDef>('prop', id);
  }

  cue(id: string): CueDef | undefined {
    return this.get<CueDef>('cue', id);
  }

  song(id: string): SongDef | undefined {
    return this.get<SongDef>('song', id);
  }

  /** The roster row for an enemy or hazard id (every bible id), if any. */
  roster(id: string): RosterEntry | undefined {
    return ENEMY_ROSTER.find((r) => r.id === id);
  }

  /** Resolves an entity id: registered def, else the roster, else `props.role`, else unknown (inert marker). */
  entityInfo(id: string, props: EntityProps = {}): EntityInfo {
    if (FRAMEWORK_ENTITIES.has(id)) return { kind: 'framework', threat: 0, fallback: false };
    const def = this.enemy(id);
    if (def) return { kind: 'enemy', role: def.role, size: def.size, threat: def.threat, fallback: false };
    if (this.boss(id)) return { kind: 'boss', threat: 0, fallback: false };
    if (this.prop(id)) return { kind: 'prop', threat: 0, fallback: false };
    const r = this.roster(id);
    if (r) return { kind: 'enemy', role: r.role, size: r.size, threat: THREAT_COST[r.role], fallback: true };
    const role = props['role'];
    if (typeof role === 'string' && role in THREAT_COST) {
      const rr = role as EnemyRole;
      return { kind: 'enemy', role: rr, size: 'M', threat: THREAT_COST[rr], fallback: true };
    }
    return { kind: 'unknown', threat: 0, fallback: true };
  }
}

/** A registry with the given packs (core first). Node tools and tests build their own; the browser uses `packs.ts`. */
export function createRegistry(packs: readonly ContentPack[], onLog?: (msg: string) => void): Registry {
  const reg = new Registry(onLog);
  const sorted = [...packs].sort((a, b) => (a.id === 'core' ? -1 : b.id === 'core' ? 1 : 0));
  for (const p of sorted) reg.register(p);
  return reg;
}
