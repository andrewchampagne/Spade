/**
 * The default SaveStore: in memory, as the user asked ("for now just do a save state in memory").
 * A reload is a fresh profile, so the RULES card shows again; that is expected (master plan, decisions).
 * The localStorage adapter (`?save=local`) lives in src/core/saveLocal.ts because it touches the DOM.
 */
import type { Profile, SaveStore } from '../schema/index.ts';

/** A fresh profile. */
export function newProfile(): Profile {
  return {
    version: 1,
    seenRules: false,
    runs: 0,
    wins: 0,
    gems: 0,
    settings: { master: 0.8, music: 0.7, sfx: 0.8, shake: 1, reducedMotion: false, fullscreen: false, hair: false },
  };
}

/** Keeps the profile in memory for the life of the page. */
export class MemorySaveStore implements SaveStore {
  private profile: Profile | null = null;

  async load(): Promise<Profile | null> {
    return this.profile ? structuredClone(this.profile) : null;
  }

  async save(profile: Profile): Promise<void> {
    this.profile = structuredClone(profile);
  }

  async clear(): Promise<void> {
    this.profile = null;
  }
}
