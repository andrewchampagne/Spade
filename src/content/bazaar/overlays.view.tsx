/**
 * BAZAAR's overlays (ARCHITECTURE §4.5; DESIGN_BIBLE §9.2, §9.3, §17.3; P3-BZ-T01):
 * - `shop.tooltip`: a hanging price tag over the pedestal (icon, name, rule, price, F Buy); a price Nil can't pay is
 *   red, and the tag shakes when he presses F anyway; "Sold out" / "Taken" stamped across it.
 * - `fortune`: Fool's Fortune after the pull: Motley's cabinet with three reels that stop on the result at 1.6, 2.2
 *   and 2.8 s (a tick per symbol, a clunk per stop); a dud lets reel 3 creep onto the priciest boon and slip off it
 *   (the tease), then the deflating kazoo and the tragedy face; a jackpot gets the fanfare, the comedy face and gilt
 *   sparks. F during the spin skips to the landing; F after it takes the boon.
 * Pixel art comes from `icons.ts` (pure grids) painted at whole multiples; timings and the reel strips from
 * `reels.ts` (pure, tested).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { audio } from '../../audio/api.ts';
import { boon } from '../../sim/boons.ts';
import type { BoonId, OverlayComponent } from '../../schema/index.ts';
import { Icon, Panel, Prompt } from '../../ui/kit.tsx';
import type { FortuneData, OverlayProps, ShopTooltipData } from '../../ui/registry.ts';
import { store } from '../../ui/store.ts';
import { MASKS, type IconPix } from './icons.ts';
import { boonIcon, emblemIcon, wareIcon } from './icons.view.ts';
import { FORTUNE, fortuneStrips, reelOffset, teaseFor } from './reels.ts';
import './bazaar.css';

const urls = new Map<IconPix, string>();
/** An icon's data URL (painted once). */
export function pixUrl(icon: IconPix): string {
  let u = urls.get(icon);
  if (u) return u;
  const c = document.createElement('canvas');
  c.width = icon.w;
  c.height = icon.h;
  const g = c.getContext('2d')!;
  icon.px.forEach((col, i) => {
    if (!col) return;
    g.fillStyle = col;
    g.fillRect(i % icon.w, Math.floor(i / icon.w), 1, 1);
  });
  u = c.toDataURL();
  urls.set(icon, u);
  return u;
}

/** A pixel icon at a whole scale. */
export function Pix(props: { icon: IconPix; scale?: number; class?: string; style?: Record<string, string | number> }) {
  const s = props.scale ?? 1;
  return <img class={`px ${props.class ?? ''}`} src={pixUrl(props.icon)} width={props.icon.w * s} height={props.icon.h * s} draggable={false} alt="" style={props.style} />;
}

// ── shop.tooltip ───────────────────────────────────────────────────────────────────────────────────────────

const TIP_MARGIN = 4;
const TIP_HUD = 52;

function placeTip(el: HTMLElement, at: NonNullable<ShopTooltipData['at']>): void {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const left = Math.max(TIP_MARGIN, Math.min(640 - TIP_MARGIN - w, Math.round(at.x - w / 2)));
  const above = at.top - h;
  const top = above >= TIP_HUD ? above : Math.min(360 - TIP_MARGIN - h, at.bottom);
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function ShopTooltip(props: OverlayProps<ShopTooltipData>) {
  const d = props.data;
  const ref = useRef<HTMLDivElement>(null);
  const [shake, setShake] = useState(0);
  useLayoutEffect(() => {
    if (ref.current && d?.at) placeTip(ref.current, d.at);
  });
  // §9.2: can't afford it, the tag shakes (the sim plays the kazoo and Motley turns tragic).
  useEffect(() => {
    if (!d || d.affordable || d.unavailable) return;
    const kd = (e: KeyboardEvent): void => {
      if (e.code === 'KeyF' && !e.repeat) setShake((n) => n + 1);
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, [d?.id, d?.affordable, d?.unavailable]);
  if (!d) return null;
  const icon = d.kind === 'boon' ? boonIcon(d.id as BoonId) : wareIcon(d.id as Exclude<ShopTooltipData['id'], BoonId>);
  const rank = d.kind === 'boon' ? boon(d.id as BoonId).csvCard : null;
  const tag = (
    <div class={`bz-tag ${d.unavailable ? 'gone' : ''} ${shake % 2 ? 'shake-a' : shake ? 'shake-b' : ''}`}>
      <div class="bz-tag-string" />
      <Panel class="bz-tag-panel">
        <div class="bz-tag-head">
          <div class="bz-tag-icon">
            <Pix icon={icon} scale={icon.w <= 12 ? 2 : 1} />
          </div>
          <div class="bz-tag-names">
            <div class="f-title bz-tag-name">{d.name}</div>
            <div class="f-caps bz-tag-kind">{d.kind === 'boon' ? `Boon · ${rank}` : 'Ware'}</div>
          </div>
        </div>
        <div class="f-body bz-tag-rule">{d.rule}</div>
        <div class="bz-tag-foot">
          {d.unavailable ? (
            <span class="f-caps bz-tag-stamp">{d.unavailable}</span>
          ) : (
            <>
              <Icon id="coin" />
              <span class={`f-caps bz-tag-price ${d.affordable ? '' : 'poor'}`}>{d.price}</span>
              <span class="bz-spacer" />
              {d.affordable ? <Prompt k="F" label="Buy" /> : <span class="f-caps bz-tag-poor">Not enough gold</span>}
            </>
          )}
        </div>
      </Panel>
    </div>
  );
  return d.at ? (
    <div class="screen bz-tip anchored">
      <div class="bz-tip-anchor" ref={ref}>
        {tag}
      </div>
    </div>
  ) : (
    <div class="screen bz-tip">{tag}</div>
  );
}

// ── fortune ────────────────────────────────────────────────────────────────────────────────────────────────

/** Elapsed seconds since mount, on animation frames; `skip` jumps to a time. */
function useClock(end: number): [number, (t: number) => void] {
  const [t, setT] = useState(0);
  const base = useRef(performance.now());
  useEffect(() => {
    let raf = 0;
    const step = (): void => {
      const now = (performance.now() - base.current) / 1000;
      setT(now);
      if (now < end) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [end]);
  return [t, (to: number) => (base.current = performance.now() - to * 1000)];
}

const SYMBOL = 28; // px per reel symbol (an emblem ×2 is 20×24, plus a gap)

function Fortune(props: OverlayProps<FortuneData>) {
  const d = props.data;
  const owned = store.hud.value?.boons ?? [];
  const tease = d ? teaseFor(d.result, owned as readonly BoonId[]) : null;
  const strips = useRef(d ? fortuneStrips(d.result, d.jackpot ? null : tease) : []);
  const [t, skip] = useClock(FORTUNE.done + 0.2);
  const last = useRef({ ticks: [-1, -1, -1], stopped: [false, false, false], slipped: false, ended: false });
  const landed = t >= FORTUNE.stops[2];

  // Sounds follow the reels: a tick per symbol (≤ one per 40 ms), a clunk at each stop, the tease, the verdict.
  useEffect(() => {
    if (!d) return;
    const L = last.current;
    strips.current.forEach((strip, i) => {
      const pos = Math.floor(reelOffset(i, t, strip.length, !d.jackpot && i === 2));
      if (!L.stopped[i] && pos !== L.ticks[i]) {
        L.ticks[i] = pos;
        audio.play('reel.tick', { gain: 0.6 });
      }
      if (!L.stopped[i] && t >= FORTUNE.stops[i]!) {
        L.stopped[i] = true;
        audio.play('reel.stop');
      }
    });
    if (!d.jackpot && !L.slipped && t >= FORTUNE.slip) {
      L.slipped = true;
      audio.play('reel.tease');
    }
    if (!L.ended && landed) {
      L.ended = true;
      audio.play(d.jackpot ? 'reel.jackpot' : 'reel.dud');
    }
  }, [t]);

  useEffect(() => {
    const kd = (e: KeyboardEvent): void => {
      if (e.repeat || !['KeyF', 'Space', 'Enter'].includes(e.code)) return;
      e.preventDefault();
      if (!last.current.ended) skip(FORTUNE.stops[2]);
      else props.close();
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, []);

  if (!d) return null;
  const won = boon(d.result);
  const face = landed ? (d.jackpot ? MASKS.comedy : MASKS.tragedy) : MASKS.comedy;
  return (
    <div class="screen dim bz-fortune">
      <div class={`bz-cab ${landed ? (d.jackpot ? 'won' : 'lost') : 'spin'}`}>
        <div class="bz-cab-hat">
          <span class="bz-bell l" />
          <span class="bz-bell m" />
          <span class="bz-bell r" />
        </div>
        <div class="bz-cab-face">
          <Pix icon={face} scale={3} />
        </div>
        <div class="bz-cab-marquee f-title">Fool's Fortune</div>
        <div class="bz-cab-window">
          {strips.current.map((strip, i) => {
            const off = reelOffset(i, t, strip.length, !d.jackpot && i === 2);
            const y = Math.round(off * SYMBOL);
            return (
              <div class={`bz-reel ${t >= FORTUNE.stops[i]! ? 'stopped' : ''}`} key={i}>
                <div class="bz-reel-strip" style={{ transform: `translateY(${-y + SYMBOL}px)` }}>
                  {strip.map((b, k) => (
                    <div class="bz-reel-cell" key={k}>
                      <Pix icon={emblemIcon(b)} scale={2} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          <div class="bz-payline" />
        </div>
        <div class="bz-cab-foot">
          {landed ? (
            <div class="bz-verdict">
              <Pix icon={boonIcon(d.result)} scale={2} class="bz-verdict-card" />
              <div>
                <div class={`f-title bz-verdict-word ${d.jackpot ? 'won' : ''}`}>{d.jackpot ? 'Jackpot!' : 'The house smiles.'}</div>
                <div class="f-title bz-verdict-name">{won.name}</div>
                <div class="f-caps bz-verdict-worth">
                  Worth {won.price} · paid {d.price}
                </div>
              </div>
            </div>
          ) : (
            <div class="f-caps bz-cab-hint">The reels turn…</div>
          )}
        </div>
        <div class="bz-cab-prompt">{landed ? <Prompt k="F" label="Take it" /> : null}</div>
        {landed && d.jackpot ? <div class="bz-sparks" /> : null}
      </div>
    </div>
  );
}

export const BAZAAR_OVERLAYS: Readonly<Record<string, OverlayComponent>> = {
  'shop.tooltip': ShopTooltip as unknown as OverlayComponent,
  fortune: Fortune as unknown as OverlayComponent,
};
