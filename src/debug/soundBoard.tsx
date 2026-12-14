/**
 * The sound board (P4-SFX, dev only): `?sounds` replaces the game with a page of play buttons, one per cue, grouped
 * as the sound pass works through them (damage, weapons, the adrenaline rush, each boss). Each row shows the id the
 * cue resolves to (amber "fallback" when it borrows another cue's sound) and its measured peak and loudness from an
 * offline render through the same buses. "Music" starts the game's loop underneath, to hear the duck and the muffle.
 */
import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { audio } from '../audio/api.ts';
import { audioRegistry } from '../audio/engine.ts';
import { registry as content } from '../content/packs.ts';

interface Group {
  readonly title: string;
  readonly note?: string;
  readonly ids: readonly string[];
}

/** Every registered id under any of these prefixes (an exact id or `<prefix>.…`). */
const under = (all: readonly string[], ...prefixes: string[]): string[] =>
  all.filter((id) => prefixes.some((p) => id === p || id.startsWith(`${p}.`)));

/** The ids a boss emits from the shared machine (`src/sim/level/boss.ts`, `actors.ts`; a roar only with phases) plus its registered ones. */
function bossIds(all: readonly string[], id: string, extra: readonly string[] = []): string[] {
  const def = content.boss(id);
  const machine = def
    ? [...Object.keys(def.attacks).flatMap((a) => [`boss.${id}.${a}.tell`, `boss.${id}.${a}.attack`]), ...(def.phases.length > 1 ? [`boss.${id}.roar`] : []), `boss.${id}.defeat`, `boss.${id}.shatter`]
    : [];
  return [...new Set([...machine, ...under(all, `boss.${id}`, ...extra)])];
}

function groups(): Group[] {
  const all = audioRegistry().cueIds();
  const boss = (title: string, id: string, ...extra: string[]): Group => ({ title, ids: bossIds(all, id, extra) });
  return [
    { title: 'Damage', note: 'hurt = 1 heart, heavy = 2+; play with Music on to hear the world muffle', ids: ['player.hurt', 'player.hurt.heavy', 'player.hazard', 'player.death', 'player.revive'] },
    { title: 'Edge', ids: ['player.slash', 'player.slash.2', 'player.slash.3', 'player.hit', 'player.kill', 'player.pogo', ...under(all, 'weapon.edge')] },
    { title: 'Lantern Hammer', ids: under(all, 'weapon.hammer') },
    { title: 'Heartwood Staff', ids: under(all, 'weapon.staff') },
    { title: 'Diamondback Shotgun', ids: under(all, 'weapon.shotgun') },
    { title: 'Razor Deck', ids: under(all, 'weapon.cards') },
    { title: 'Adrenaline rush (the void bar)', ids: under(all, 'rage') },
    boss('The Shade (the 7s)', 'limbo-shade'),
    boss('Queen of Lanterns', 'queen-of-lanterns'),
    boss('Queen of Mourning', 'queen-of-mourning'),
    boss('Queen of Thorns', 'queen-of-thorns'),
    boss('Queen of Wolves', 'queen-of-wolves'),
    boss('King Beneath', 'king-beneath'),
    boss('King of the Pale Throne', 'king-of-the-pale-throne'),
    boss('Iron Oak King', 'iron-oak-king'),
    boss('Heartwood King', 'heartwood-king'),
    boss('Void Cultist', 'v-cultist', 'void.cultist'),
    boss('Void Horror', 'v-horror', 'void.horror'),
    boss('Void Bishop', 'v-bishop', 'void.bishop'),
    boss('The God of Spades', 'god', 'void.god'),
  ];
}

const kebab = (s: string): string => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** 'own', 'silent', or the id it falls back to. */
function resolution(id: string): string {
  const r = audioRegistry().cue(id);
  if (!r) return 'silent';
  return r.id === id || r.id === kebab(id) ? 'own' : r.id;
}

interface Meter {
  readonly peakDb: number;
  readonly loudDb: number;
  readonly clipped: number;
}

const CSS = `
.sb { position: fixed; inset: 0; overflow: auto; background: #0d0a10; color: #e8dcc4; font: 14px/1.4 'Pixelify Sans', system-ui, sans-serif; padding: 16px 24px 48px; box-sizing: border-box; }
.sb h1 { font: 28px 'Jacquarda Bastarda 9', serif; color: #c9a352; margin: 0 0 4px; }
.sb .top { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; position: sticky; top: -16px; background: #0d0a10; padding: 8px 0; z-index: 1; }
.sb button { font: inherit; background: #2a2030; color: #e8dcc4; border: 1px solid #4a3a50; border-radius: 3px; padding: 3px 10px; cursor: pointer; }
.sb button:hover { background: #3a2c44; border-color: #c9a352; }
.sb button.on { background: #c9a352; color: #0d0a10; }
.sb section { margin: 18px 0 6px; }
.sb h2 { font-size: 17px; color: #c9a352; margin: 0 0 2px; }
.sb .note { color: #9a8a9a; font-size: 12px; margin-bottom: 6px; }
.sb .rows { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 4px 12px; }
.sb .row { display: flex; gap: 8px; align-items: center; padding: 2px 4px; border-radius: 3px; }
.sb .row:hover { background: #1a1420; }
.sb .id { flex: 1; font-family: ui-monospace, Consolas, monospace; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sb .fb { color: #f0a33a; font-size: 11px; }
.sb .silent { color: #d05050; font-size: 11px; }
.sb .m { font-family: ui-monospace, Consolas, monospace; font-size: 11px; color: #8a7a8a; min-width: 92px; text-align: right; }
.sb .m.hot { color: #f05050; }
`;

function Row(props: { readonly id: string; readonly meter?: Meter }): preact.JSX.Element {
  const res = resolution(props.id);
  const m = props.meter;
  return (
    <div class="row">
      <button onClick={() => audio.play(props.id)}>▶</button>
      <span class="id" title={props.id}>
        {props.id}
        {res === 'own' ? null : res === 'silent' ? <span class="silent"> silent</span> : <span class="fb"> fallback → {res}</span>}
      </span>
      <span class={m && m.clipped > 0 ? 'm hot' : 'm'} title="peak / loudest 100 ms (dBFS), offline render at default volumes">
        {m ? `${m.peakDb.toFixed(1)} / ${m.loudDb.toFixed(1)}` : res === 'own' ? '…' : ''}
      </span>
    </div>
  );
}

function SoundBoard(): preact.JSX.Element {
  const [gs] = useState(groups);
  const [music, setMusic] = useState(false);
  const [meters, setMeters] = useState<Readonly<Record<string, Meter>>>({});
  useEffect(() => {
    let live = true;
    void (async () => {
      const off = await import('../audio/offline.ts');
      const seen = new Set<string>();
      for (const g of gs) {
        for (const id of g.ids) {
          if (!live) return;
          const r = audioRegistry().cue(id);
          if (!r || r.kind !== 'synth' || seen.has(id)) continue;
          seen.add(id);
          try {
            const lv = off.levels(await off.renderCue(id));
            setMeters((m) => ({ ...m, [id]: { peakDb: lv.peakDb, loudDb: lv.loudDb, clipped: lv.clipped } }));
          } catch {
            // a cue the offline path can't render: leave the meter blank
          }
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [gs]);
  const toggleMusic = (): void => {
    audio.unlock();
    const next = !music;
    setMusic(next);
    audio.music(next ? 'table' : null);
    audio.setVolumes({ music: next ? 0.7 : 0 });
  };
  return (
    <div class="sb">
      <style>{CSS}</style>
      <h1>SPADE · sound board</h1>
      <div class="top">
        <button class={music ? 'on' : ''} onClick={toggleMusic}>{music ? '♪ Music on' : '♪ Music off'}</button>
        <span class="note">Click ▶ to hear a cue. Meters: peak / loudest 100 ms in dBFS (hits ≈ −9, big moments −5 to −8).</span>
      </div>
      {gs.map((g) => (
        <section key={g.title}>
          <h2>{g.title}</h2>
          {g.note ? <div class="note">{g.note}</div> : null}
          <div class="rows">
            {g.ids.map((id) => <Row key={id} id={id} meter={meters[id]} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Mounts the board over the page (the game does not boot). */
export function mountSoundBoard(): void {
  const host = document.createElement('div');
  document.body.appendChild(host);
  audio.setVolumes({ music: 0 });
  render(<SoundBoard />, host);
}
