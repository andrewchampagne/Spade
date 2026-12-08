/**
 * The audio registry (ARCHITECTURE §4.3, §4.5, §9; a contract file, frozen at the `slice` tag). DOM-free.
 * Cues and songs come from the content packs (`ContentPack.cues/songs`, core first, streams override).
 * A cue id resolves through its family, then to silence:
 *   1. the id itself (camelCase segments also try kebab-case: `player.airJump` → `player.air-jump`);
 *   2. the family in place of the second segment: an enemy's role (`enemy.lantern-monk.tell` → `enemy.ranged.tell`),
 *      any weapon → the Edge (`weapon.hammer.hit` → `weapon.edge.hit`);
 *   3. the domain's generic: `<domain>.<last segment>` (`enemy.tell`);
 *   4. the id with its trailing segments dropped (`player.slash.up` → `player.slash`).
 * At every step an audio file `assets/<pack>/audio/<cueId>.ogg` beats a synth cue of the same id.
 */
import type { CueDef, SongDef } from '../schema/index.ts';

/** Where cue and song defs come from (the content registry satisfies it). */
export interface AudioSource {
  cue(id: string): CueDef | undefined;
  song(id: string): SongDef | undefined;
}

/** The family that stands in for an id's second segment, e.g. ('enemy', 'lantern-monk') → 'ranged'. */
export type FamilyOf = (domain: string, id: string) => string | undefined;

/** A resolved cue: a synth def or an audio file (url), under the id that matched. */
export type ResolvedCue =
  | { readonly kind: 'synth'; readonly id: string; readonly def: CueDef }
  | { readonly kind: 'file'; readonly id: string; readonly url: string };

const kebab = (s: string): string => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** The lookup chain for a cue id (see the file header), without duplicates. */
export function cueCandidates(id: string, familyOf?: FamilyOf): string[] {
  const out: string[] = [];
  const add = (c: string): void => {
    if (c && !out.includes(c)) out.push(c);
  };
  add(id);
  const k = kebab(id);
  add(k);
  const seg = k.split('.');
  const domain = seg[0]!;
  if (seg.length >= 3) {
    const fam = familyOf?.(domain, seg[1]!);
    if (fam && fam !== seg[1]) add([domain, fam, ...seg.slice(2)].join('.'));
    add(`${domain}.${seg[seg.length - 1]!}`);
  }
  for (let n = seg.length - 1; n >= 2; n--) add(seg.slice(0, n).join('.'));
  return out;
}

/** Maps override files to cue ids: 'assets/<pack>/audio/<cueId>.ogg' (any leading path) → url. */
export function overrideFiles(files: Readonly<Record<string, string>>): Map<string, string> {
  const out = new Map<string, string>();
  for (const [path, url] of Object.entries(files)) {
    const m = /assets\/[^/]+\/audio\/([^/]+)\.ogg$/.exec(path);
    if (m) out.set(m[1]!, url);
  }
  return out;
}

export class AudioRegistry {
  private readonly cache = new Map<string, ResolvedCue | null>();

  constructor(
    private readonly source: AudioSource,
    private readonly opts: {
      readonly familyOf?: FamilyOf;
      /** Cue id → audio file url (from `overrideFiles`). */
      readonly files?: ReadonlyMap<string, string>;
      /** Every registered id, for listing (`__SPADE__.cues()`). */
      readonly ids?: { readonly cues: readonly string[]; readonly songs: readonly string[] };
    } = {},
  ) {}

  /** The cue for an id through its family, or null (silence). Memoised. */
  cue(id: string): ResolvedCue | null {
    const hit = this.cache.get(id);
    if (hit !== undefined) return hit;
    let found: ResolvedCue | null = null;
    for (const c of cueCandidates(id, this.opts.familyOf)) {
      const url = this.opts.files?.get(c);
      if (url) {
        found = { kind: 'file', id: c, url };
        break;
      }
      const def = this.source.cue(c);
      if (def) {
        found = { kind: 'synth', id: c, def };
        break;
      }
    }
    this.cache.set(id, found);
    return found;
  }

  /** A song by id, or null. */
  song(id: string): SongDef | null {
    return this.source.song(id) ?? null;
  }

  /** The combat layer of a song: `<x>.explore` → `<x>.combat`, if registered (DESIGN_BIBLE §16.2). */
  combatOf(songId: string): SongDef | null {
    return songId.endsWith('.explore') ? this.song(`${songId.slice(0, -'.explore'.length)}.combat`) : null;
  }

  /** Registered cue ids plus override files, sorted. */
  cueIds(): string[] {
    return [...new Set([...(this.opts.ids?.cues ?? []), ...(this.opts.files?.keys() ?? [])])].sort();
  }

  /** Registered song ids, sorted. */
  songIds(): string[] {
    return [...(this.opts.ids?.songs ?? [])].sort();
  }
}
