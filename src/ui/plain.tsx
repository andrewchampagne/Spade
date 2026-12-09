/**
 * Phase 2's plain overlays (ARCHITECTURE §4.5): simple but tidy versions of every overlay id, so the game works
 * before UIAUDIO and BAZAAR make them fancy. Each reads its typed data (`src/ui/registry.ts`) and the store;
 * UI → game only through `actions`.
 */
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { BoonId, Settings } from '../schema/index.ts';
import { cardName } from '../sim/cards.ts';
import { boon } from '../sim/boons.ts';
import { badgeUrl } from './icons.ts';
import { CardButton, CardTitle, Icon, KeyCap, Panel, Prompt, Slider, SuitText, Toggle, useMenuNav } from './kit.tsx';
import type {
  FortuneData, OverlayId, OverlayProps, PrismReelData, ShopTooltipData, StatusData, SummaryData, TabletData, TitleCardData,
} from './registry.ts';
import { Hud } from './hud.tsx';
import { Reward } from './reward.tsx';
import { actions, store } from './store.ts';
import './screens.css';

/** `pause` data: a line naming where the run stands ("IV ♣ · The Ambush"). */
export interface PauseData {
  readonly line?: string;
  readonly seed?: number;
}

// ── Pause ──────────────────────────────────────────────────────────────────────────────────────────────────

function Pause(props: OverlayProps<PauseData>) {
  const [confirm, setConfirm] = useState(false);
  const items = [
    { label: 'Resume', k: 'Esc', run: () => actions.resume() },
    { label: 'Settings', run: () => actions.openSettings() },
    {
      label: confirm ? 'Abandon? Confirm' : 'Abandon run',
      run: () => (confirm ? actions.abandon() : setConfirm(true)),
      danger: true,
    },
  ];
  const [sel, setSel] = useMenuNav(items.length, (i) => items[i]!.run());
  return (
    <div class="screen dim">
      <Panel class="pause-panel">
        <div class="screen-title f-title2">Paused</div>
        <div class="screen-rule" />
        <div class="menu">
          {items.map((it, i) => (
            <CardButton
              key={it.label}
              label={it.label}
              {...(it.k ? { k: it.k } : {})}
              wide
              hot={sel === i}
              danger={!!it.danger}
              onHover={() => setSel(i)}
              onPress={it.run}
            />
          ))}
        </div>
        {props.data?.line ? (
          <div class="pause-line f-caps">
            <SuitText text={props.data.line} />
          </div>
        ) : null}
        {props.data?.seed !== undefined ? <div class="pause-seed f-caps">Seed {props.data.seed}</div> : null}
      </Panel>
    </div>
  );
}

// ── Settings ───────────────────────────────────────────────────────────────────────────────────────────────

type SliderKey = 'master' | 'music' | 'sfx' | 'shake';
const SETTING_ROWS: readonly { key: keyof Settings | 'back'; label: string }[] = [
  { key: 'master', label: 'Master' },
  { key: 'music', label: 'Music' },
  { key: 'sfx', label: 'Sound' },
  { key: 'shake', label: 'Screen shake' },
  { key: 'reducedMotion', label: 'Reduced motion' },
  { key: 'fullscreen', label: 'Fullscreen' },
  { key: 'hair', label: 'Hair instead of hood' },
  { key: 'back', label: 'Back' },
];

function SettingsScreen(props: OverlayProps) {
  const s = store.settings.value;
  const isSlider = (k: string): k is SliderKey => k === 'master' || k === 'music' || k === 'sfx' || k === 'shake';
  const adjust = (i: number, dir: -1 | 1): void => {
    const k = SETTING_ROWS[i]!.key;
    if (isSlider(k)) actions.setSettings({ [k]: Math.round(Math.max(0, Math.min(1, s[k] + dir * 0.1)) * 10) / 10 });
    else if (k === 'reducedMotion' || k === 'fullscreen' || k === 'hair') actions.setSettings({ [k]: dir > 0 });
  };
  const activate = (i: number): void => {
    const k = SETTING_ROWS[i]!.key;
    if (k === 'back') props.close();
    else if (k === 'reducedMotion' || k === 'fullscreen' || k === 'hair') actions.setSettings({ [k]: !s[k] });
  };
  const [sel, setSel] = useMenuNav(SETTING_ROWS.length, activate, adjust);
  return (
    <div class="screen dim">
      <Panel class="settings-panel">
        <div class="screen-title f-title2">Settings</div>
        <div class="screen-rule" />
        <div class="settings-rows">
          {SETTING_ROWS.map((row, i) => {
            const hot = sel === i;
            if (row.key === 'back') {
              return (
                <div class="settings-back" key="back">
                  <CardButton label="Back" k="Esc" hot={hot} onHover={() => setSel(i)} onPress={props.close} />
                </div>
              );
            }
            const k = row.key;
            return (
              <div class={`settings-row ${hot ? 'hot' : ''}`} key={k} onPointerEnter={() => setSel(i)}>
                <span class="f-caps settings-label">{row.label}</span>
                {isSlider(k) ? (
                  <>
                    <Slider value={s[k]} hot={hot} onChange={(v) => actions.setSettings({ [k]: v })} />
                    <span class="f-caps settings-value">{Math.round(s[k] * 100)}%</span>
                  </>
                ) : (
                  <Toggle on={!!s[k as 'reducedMotion' | 'fullscreen' | 'hair']} hot={hot} onChange={(on) => actions.setSettings({ [k]: on })} />
                )}
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

// ── Run status (Tab) ───────────────────────────────────────────────────────────────────────────────────────

const TIER_ROMAN = ['', 'I', 'II', 'III'];

function Status(props: OverlayProps<StatusData>) {
  const d = props.data;
  const count = Math.max(1, d?.boons.length ?? 0);
  const [sel, setSel] = useMenuNav(count, () => {});
  if (!d) return null;
  const pick = d.boons[Math.min(sel, d.boons.length - 1)];
  return (
    <div class="screen dim">
      <Panel class="status-panel">
        <div class="screen-title f-title2">The Run</div>
        <div class="screen-rule" />
        <div class="status-cols">
          <div class="status-left">
            <div class="status-card">
              {d.card ? <img class="px" src={badgeUrl(d.card)} width={32} height={44} alt="" draggable={false} /> : <Icon id="card-back" scale={2} />}
              <div class="status-card-label f-title">{d.card ? cardName(d.card) : 'Between cards'}</div>
            </div>
            <dl class="status-stats f-caps">
              <dt>Cards left</dt><dd>{d.cardsLeft}</dd>
              <dt>Drawn</dt><dd>{d.n}/54</dd>
              <dt>Tier</dt><dd>{TIER_ROMAN[d.tier] ?? d.tier}</dd>
              <dt>Hearts</dt><dd>{d.hearts}/{d.maxHearts}</dd>
              <dt>Gold</dt><dd class="gold">{d.gold}</dd>
              <dt>Potions</dt><dd>{d.potions}</dd>
              <dt>Defiance</dt><dd>{d.deathDefiance ? 'Held' : '—'}</dd>
            </dl>
            <div class="status-weapon">
              <Icon id={`weapon-${d.weapon}`} />
              <span class="f-caps">{d.weaponName}</span>
            </div>
          </div>
          <div class="status-right">
            <div class="status-head f-caps">Boons</div>
            {d.boons.length === 0 ? <div class="status-empty f-body">No boons yet. Motley sells them.</div> : null}
            <div class="status-boons">
              {d.boons.map((b, i) => (
                <div class={`status-boon ${i === sel ? 'hot' : ''}`} key={b.id} onPointerEnter={() => setSel(i)}>
                  <Icon id={`boon-${b.id}`} />
                  <span class="f-caps status-boon-name">{b.name.replace(/^Boon of (the )?/, '')}</span>
                  {b.state ? <span class="f-caps status-boon-state">{b.state}</span> : null}
                </div>
              ))}
            </div>
            {pick ? (
              <div class="status-rule">
                <div class="f-title status-rule-name">{pick.name}</div>
                <div class="f-body">{pick.rule}</div>
              </div>
            ) : null}
            {d.norns.length ? (
              <div class="status-norns">
                <span class="f-caps">Fate woven</span>
                {d.norns.map((c) => (
                  <img key={c} class="px" src={badgeUrl(c)} width={16} height={22} alt="" draggable={false} />
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <div class="screen-foot">
          <Prompt k="Tab" label="Close" />
        </div>
      </Panel>
    </div>
  );
}

// ── Run summary ────────────────────────────────────────────────────────────────────────────────────────────

const pad2 = (n: number): string => String(n).padStart(2, '0');
const clock = (s: number): string => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${pad2(m)}:${pad2(sec)}` : `${m}:${pad2(sec)}`;
};

function Summary(props: OverlayProps<SummaryData>) {
  const d = props.data;
  useMenuNav(1, () => actions.continue());
  if (!d) return null;
  const strip = d.cleared.slice(-30);
  return (
    <div class="screen summary">
      <div class={`summary-title f-title2 ${d.won ? 'won' : 'lost'}`}>{d.won ? 'The Dealer Falls' : 'The House Wins'}</div>
      <div class="summary-cause f-body">
        <SuitText text={d.cause} />
      </div>
      <div class="screen-rule wide" />
      <div class="summary-stats">
        {[
          ['Cards', `${d.n}/54`],
          ['Void', `${d.voidCleared}/4`],
          ['Gold', String(d.gold)],
          ['Earned', String(d.goldEarned)],
          ...(d.gems ? [['Gems', String(d.gems)]] : []),
          ['Kills', String(d.kills)],
          ['Time', clock(d.seconds)],
          ['Seed', String(d.seed)],
        ].map(([k, v]) => (
          <div class="summary-stat" key={k}>
            <div class="f-caps summary-k">{k}</div>
            <div class="f-caps summary-v">{v}</div>
          </div>
        ))}
      </div>
      <div class="summary-strip">
        {strip.length === 0 ? <span class="f-caps summary-none">No card cleared</span> : null}
        {strip.map((c, i) => (
          <img key={`${c}${i}`} class="px" src={badgeUrl(c)} width={16} height={22} alt="" draggable={false} style={{ zIndex: i }} />
        ))}
      </div>
      {d.boons.length ? (
        <div class="summary-boons">
          {d.boons.map((b: BoonId) => (
            <Icon key={b} id={`boon-${b}`} />
          ))}
        </div>
      ) : null}
      <div class="summary-epitaph f-title">“{d.epitaph}”</div>
      <div class="summary-continue">
        <CardButton label="Continue" k="Space" hot onPress={() => actions.continue()} />
      </div>
    </div>
  );
}

// ── Title card, RULES face, credits ────────────────────────────────────────────────────────────────────────

function TitleCard(props: OverlayProps<TitleCardData>) {
  const d = props.data;
  if (!d) return null;
  return (
    <div class="screen title-card">
      <div class="title-band">
        <div class="title-band-rule" />
        <div class="title-card-title crisp">
          <CardTitle text={d.title} />
        </div>
        {d.sub ? <div class="f-body title-card-sub">{d.sub}</div> : null}
        <div class="title-band-rule" />
      </div>
    </div>
  );
}

const RULES_LINES: readonly string[] = [
  'Every card is a level. Break its pip seals, then press W in the corner gate to leave.',
  'Faces are duels. Aces hold a fountain. Jokers keep a shop.',
  'Clear the deck, then the Void hand, then the God of Spades.',
];
const RULES_KEYS: readonly [string, string][] = [
  ['A D', 'Move'], ['Space', 'Jump'], ['J', 'Attack'], ['W S', 'Aim'], ['Shift', 'Dash'],
  ['F', 'Interact'], ['1', 'Potion'], ['Q E R', 'Abilities'], ['Tab', 'The run'], ['Esc', 'Pause'],
];

function RulesFace(props: OverlayProps) {
  useMenuNav(1, () => props.close());
  return (
    <div class="screen dim">
      <Panel class="rules-panel">
        <div class="screen-title f-title2">The Rules</div>
        <div class="screen-rule" />
        {RULES_LINES.map((l) => (
          <div class="f-body rules-line" key={l}>
            {l}
          </div>
        ))}
        <div class="rules-keys">
          {RULES_KEYS.map(([k, v]) => (
            <div class="rules-key" key={v}>
              {k.split(' ').map((kk) => (
                <KeyCap key={kk} k={kk} />
              ))}
              <span class="f-caps">{v}</span>
            </div>
          ))}
        </div>
        <div class="screen-foot">
          <Prompt k="Space" label="Begin" />
        </div>
      </Panel>
    </div>
  );
}

const CREDITS: readonly [string, string][] = [
  ['Made with', 'Phaser, three.js, Rapier and Preact'],
  ['Art packs', 'Remapped and redrawn from the sample packs'],
  ['Forest', '"Free Pixel Art Forest" by Eder Muniz'],
  ['Mountains', '"Glacial Mountains: Parallax Background" by Vicente Nitti (@vnitti), CC BY 4.0, modified'],
  ['Thanks', 'Ansimuz, Free Pixel Effects Pack, Pixel Fantasy Caves'],
  ['Fonts', 'Jacquarda Bastarda 9, Pixelify Sans, Silkscreen (OFL)'],
];

function Credits(props: OverlayProps) {
  useMenuNav(1, () => props.close());
  return (
    <div class="screen dim">
      <Panel class="credits-panel">
        <div class="screen-title f-title2">Credits</div>
        <div class="screen-rule" />
        {CREDITS.map(([k, v]) => (
          <div class="credits-row" key={k}>
            <span class="f-caps credits-k">{k}</span>
            <span class="f-body">{v}</span>
          </div>
        ))}
        <div class="screen-foot">
          <Prompt k="Esc" label="Close" />
        </div>
      </Panel>
    </div>
  );
}

// ── Tablet (P2-T08) ─────────────────────────────────────────────────────────────────────────────────────────

function Tablet(props: OverlayProps<TabletData>) {
  useMenuNav(1, () => props.close());
  const d = props.data;
  if (!d) return null;
  return (
    <div class="screen dim">
      <Panel class="tablet-panel">
        {d.title ? <div class="screen-title f-title2">{d.title}</div> : null}
        {d.title ? <div class="screen-rule" /> : null}
        <div class="f-body tablet-text">{d.text}</div>
        <div class="screen-foot">
          <Prompt k="F" label="Close" />
        </div>
      </Panel>
    </div>
  );
}

// ── BAZAAR's plain overlays ────────────────────────────────────────────────────────────────────────────────

/** Screen margin (grid px) a shop tooltip keeps; above a pedestal it also stays under the HUD's top rows (≤ 49 px). */
const TIP_MARGIN = 4;
const TIP_HUD = 52;

/**
 * Places an anchored tooltip: centred over the pedestal, above its `top` (clear of the F cap and Nil), clamped
 * on screen; under its `bottom` when there is no room above. Whole pixels; measured after layout, set in place.
 */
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
  const at = d?.at;
  useLayoutEffect(() => {
    if (ref.current && at) placeTip(ref.current, at);
  });
  if (!d) return null;
  const icon = d.kind === 'boon' ? `boon-${d.id}` : `ware-${d.id}`;
  const panel = (
    <Panel class="tooltip">
      <div class="tooltip-head">
        <Icon id={icon} />
        <span class="f-title">{d.name}</span>
      </div>
      <div class="f-body tooltip-body">{d.rule}</div>
      {d.warn && !d.unavailable ? <div class="f-body tooltip-warn">{d.warn}</div> : null}
      <div class="tooltip-foot">
        {d.unavailable ? (
          <span class="f-caps sold">{d.unavailable}</span>
        ) : (
          <>
            <Icon id="coin" />
            <span class={`f-caps price ${d.affordable ? '' : 'poor'}`}>{d.price}</span>
            <span class="tooltip-spacer" />
            <Prompt k="F" label="Buy" />
          </>
        )}
      </div>
    </Panel>
  );
  return at ? (
    <div class="screen shop-tip anchored">
      <div class="tip-anchor" ref={ref}>
        {panel}
      </div>
    </div>
  ) : (
    <div class="screen shop-tip">{panel}</div>
  );
}

function Fortune(props: OverlayProps<FortuneData>) {
  const d = props.data;
  useMenuNav(1, () => props.close());
  if (!d) return null;
  return (
    <div class="screen dim">
      <Panel class="fortune-panel">
        <div class="screen-title f-title2">Fool's Fortune</div>
        <div class="screen-rule" />
        <div class="fortune-reels">
          {d.reels.map((b, i) => (
            <div class="fortune-reel" key={i}>
              <Icon id={`emblem-${b}`} scale={2} />
            </div>
          ))}
        </div>
        <div class={`f-caps fortune-result ${d.jackpot ? 'won' : ''}`}>{d.jackpot ? 'Jackpot!' : 'The house smiles.'}</div>
        {d.replaced ? <div class="f-body tooltip-warn">Replaces {boon(d.replaced).name}</div> : null}
        <div class="screen-foot">
          <Prompt k="F" label="Take it" />
        </div>
      </Panel>
    </div>
  );
}

function PrismReel(props: OverlayProps<PrismReelData>) {
  const d = props.data;
  useMenuNav(1, () => props.close());
  if (!d) return null;
  return (
    <div class="screen dim">
      <Panel class="prism-panel">
        <div class="screen-title f-title2">The Prism turns</div>
        <div class="screen-rule" />
        <div class="prism-row">
          <Icon id={`weapon-${d.from}`} scale={2} class="prism-from" />
          <span class="f-caps prism-arrow">to</span>
          <Icon id={`weapon-${d.to}`} scale={2} />
        </div>
        <div class="f-title prism-name">{d.toName}</div>
        <div class="screen-foot">
          <Prompt k="Space" label="Onward" />
        </div>
      </Panel>
    </div>
  );
}

/** The plain overlay for every id. */
export const PLAIN: Readonly<Record<OverlayId, (p: OverlayProps<never>) => unknown>> = {
  hud: () => <Hud />,
  pause: Pause,
  settings: SettingsScreen,
  summary: Summary,
  'title-card': TitleCard,
  'rules-face': RulesFace,
  status: Status,
  credits: Credits,
  tablet: Tablet,
  'shop.tooltip': ShopTooltip,
  fortune: Fortune,
  'prism-reel': PrismReel,
  reward: Reward,
};
