/**
 * The `reward` overlay (the user, 2026-12-09: Hades's room rewards, taken at the exit gate with W): the suit's
 * reward as a row of cards over the frozen level. ♠ two new boons, ♦ up to three boons to upgrade (with their
 * level pips), ♣ the spoils, ♥ a max heart, and a won court's four trophies before its suit's reward. A/D (or the
 * arrows, or the mouse) choose, F/Enter/Space take, 1–4 take a card at once. Keys are ignored for a beat after it opens, so the W that opened it (or a mashed key) never
 * picks by accident. UI → game only through `actions.takeReward`.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon, KeyCap, Panel, SuitText, uiCue } from './kit.tsx';
import type { OverlayProps, RewardData } from './registry.ts';
import { actions } from './store.ts';
import './reward.css';

/** Keys are ignored this long after the overlay opens (ms). */
const ARM_MS = 350;

const SUIT_GLYPH: Readonly<Record<RewardData['suit'], string>> = { C: '♣', S: '♠', D: '♦', H: '♥' };

export function Reward(props: OverlayProps<RewardData>) {
  const d = props.data;
  const n = d?.choices.length ?? 0;
  const [sel, setSel] = useState(0);
  const selRef = useRef(0);
  selRef.current = sel;
  const opened = useRef(performance.now());
  const taken = useRef(false);
  // A new offer in the same overlay (a court's trophy, then its suit's reward): a fresh pick, armed again.
  useEffect(() => {
    taken.current = false;
    opened.current = performance.now();
    setSel(0);
  }, [d]);

  const take = (i: number): void => {
    if (taken.current || i < 0 || i >= n) return;
    if (performance.now() - opened.current < ARM_MS) return;
    taken.current = true;
    uiCue('click');
    actions.takeReward(i);
  };

  useEffect(() => {
    const kd = (e: KeyboardEvent): void => {
      if (e.repeat) return;
      const move = (dir: number): void => {
        e.preventDefault();
        if (n < 2) return;
        setSel((s) => (s + dir + n) % n);
        uiCue('hover');
      };
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          return move(-1);
        case 'ArrowRight':
        case 'KeyD':
          return move(1);
        case 'Enter':
        case 'Space':
        case 'KeyF':
          e.preventDefault();
          return take(selRef.current);
        case 'Digit1':
        case 'Digit2':
        case 'Digit3':
        case 'Digit4':
          e.preventDefault();
          return take(Number(e.code.slice(5)) - 1);
      }
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [n]);

  if (!d) return null;
  return (
    <div class={`screen dim reward suit-${d.suit}`}>
      <div class="reward-head">
        <div class="screen-title f-title2">
          <SuitText text={`${SUIT_GLYPH[d.suit]} ${d.title}`} pip={7} gilt />
        </div>
        {d.sub ? <div class="f-caps reward-sub">{d.sub}</div> : null}
      </div>
      <div class={`reward-row n${n}`}>
        {d.choices.map((c, i) => (
          <div
            key={c.boon ?? c.name}
            class={`reward-slot ${sel === i ? 'hot' : ''}`}
            onPointerEnter={() => {
              if (sel !== i) uiCue('hover');
              setSel(i);
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              take(i);
            }}
          >
            {n > 1 && sel === i ? <span class="reward-mark" /> : null}
            <Panel class="reward-card">
              <div class="reward-art">
                {c.boon ? <Icon id={`slot-${c.boon}`} scale={2} /> : c.art ? <Icon id={c.art} scale={2} /> : <FixedArt lines={c.lines} />}
              </div>
              <div class="f-title reward-name">{c.name}</div>
              <div class="f-caps reward-tag">{c.tag}</div>
              {c.pips ? (
                <div class="reward-pips">
                  {Array.from({ length: c.pips.max }, (_, k) => (
                    <span key={k} class={`reward-pip ${k < c.pips!.level ? 'on' : k === c.pips!.level ? 'next' : ''}`} />
                  ))}
                </div>
              ) : null}
              <div class="reward-lines">
                {c.lines.map((l, k) => (
                  <div key={k} class={`f-body reward-line ${l.hot ? 'hot' : ''} ${l.icon ? 'iconed' : ''}`}>
                    {l.icon ? <Icon id={l.icon} /> : null}
                    <span>{l.text}</span>
                  </div>
                ))}
              </div>
              {c.warn ? <div class="f-body reward-warn">{c.warn}</div> : null}
              {n > 1 ? (
                <div class="reward-key">
                  <KeyCap k={String(i + 1)} dim={sel !== i} />
                </div>
              ) : null}
            </Panel>
          </div>
        ))}
      </div>
      <div class="reward-foot">
        {n > 1 ? (
          <span class="prompt-hint">
            <KeyCap k="A" />
            <KeyCap k="D" />
            <span class="f-caps">Choose</span>
          </span>
        ) : null}
        <span class="prompt-hint">
          <KeyCap k="F" />
          <span class="f-caps">Take</span>
        </span>
      </div>
    </div>
  );
}

/** A fixed reward's art: its icons in a row (three hearts, a coin, a gem), drawn at ×2 like the boon cards. */
function FixedArt(props: { lines: RewardData['choices'][number]['lines'] }) {
  const icons = props.lines.map((l) => l.icon).filter((x): x is string => !!x);
  return (
    <div class="reward-fixed">
      {icons.map((id, k) => (
        <Icon key={k} id={id} scale={2} />
      ))}
    </div>
  );
}
