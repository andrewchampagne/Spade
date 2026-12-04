/** The localStorage SaveStore, used only behind `?save=local` (ARCHITECTURE §4.6). */
import type { Profile, SaveStore } from '../schema/index.ts';

const KEY = 'spade.v2.profile';

export class LocalSaveStore implements SaveStore {
  async load(): Promise<Profile | null> {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Profile) : null;
    } catch {
      return null;
    }
  }

  async save(profile: Profile): Promise<void> {
    try {
      localStorage.setItem(KEY, JSON.stringify(profile));
    } catch {
      // Storage blocked or full: the run still works from memory.
    }
  }

  async clear(): Promise<void> {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing to clear.
    }
  }
}
