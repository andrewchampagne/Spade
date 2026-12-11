/**
 * The plain HUD (overlay id `hud`; DESIGN_BIBLE §17.2), 8 px margins on the 640×360 grid:
 * top-left hearts, Death Defiance, coin + gold; top-right the card badge, n/54, tier pips, the objective chip and
 * the seal arrow; top-centre the boss bar; bottom-left the void bar over Q/E/R, potions (key 1), the weapon;
 * bottom-right the boons.
 * Reads `store.hud` and `store.bossBar` only. UIAUDIO may replace it by registering `hud`.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { AbilityKey, AbilitySlot, HudState } from './store.ts';
import { store } from './store.ts';
import { badgeUrl } from './icons.ts';
import { Bar, Chip, Icon, IconSlot, KeyCap } from './kit.tsx';
import './hud.css';

/** Hearts: gilded when full; a lost heart flashes, cracks and stays as an empty socket. */
function Hearts(props: { hearts: number; max: number }) {
  const prev = useRef(props.hearts);
  const [breaking, setBreaking] = useState<readonly number[]>([]);
  useEffect(() => {
    const before = prev.current;
    prev.current = props.hearts;
    if (props.hearts >= before) return;
    const lost: number[] = [];
    for (let i = props.hearts; i < before; i++) lost.push(i);
    setBreaking(lost);
    const t = setTimeout(() => setBreaking([]), 260);
    return () => clearTimeout(t);
  }, [props.hearts]);
  const out = [];
  for (let i = 0; i < props.max; i++) {
    const id = breaking.includes(i) ? 'heart-break' : i < props.hearts ? 'heart-full' : 'heart-empty';
    out.push(<Icon key={i} id={id} class={breaking.includes(i) ? 'heart-shake' : ''} />);
  }
  return <div class="hud-hearts">{out}</div>;
}

/** The 16×22 mini card for the card being played. */
function CardBadge(props: { id: NonNullable<HudState['card']>; voidIndex: number | null }) {
  return <img class="px hud-badge" src={badgeUrl(props.id, props.voidIndex)} width={16} height={22} alt="" draggable={false} />;
}

function TierPips(props: { tier: number }) {
  return (
    <div class="hud-tier">
      {[1, 2, 3].map((t) => (
        <Icon key={t} id={t <= props.tier ? 'tier-on' : 'tier-off'} />
      ))}
    </div>
  );
}

/** The seal arrow: one of 8 drawn directions (no runtime rotation). */
function SealArrow(props: { angle: number }) {
  // Screen angle (y down) → index counter-clockwise from east.
  const i = ((Math.round(-props.angle / (Math.PI / 4)) % 8) + 8) % 8;
  return <Icon id={`arrow-${i}`} class="hud-arrow" />;
}

function AbilityCard(props: { k: AbilityKey; slot: AbilitySlot }) {
  const { k, slot } = props;
  // Q/E show whichever boon the run slotted there (the user, 2026-12-05); R is Ra.
  const icon = slot.state === 'unclaimed' || !slot.boon ? 'card-back' : `slot-${slot.boon}`;
  const label = slot.state === 'cooling' ? String(slot.secs) : undefined;
  return (
    <IconSlot
      icon={icon}
      k={k.toUpperCase()}
      cooldown={slot.state === 'cooling' ? slot.cooldown : 0}
      state={slot.state}
      {...(label ? { label } : {})}
    />
  );
}

function BossBar() {
  const b = store.bossBar.value;
  if (!b) return null;
  const god = b.phases.length > 0;
  return (
    <div class="hud-boss">
      <div class="hud-boss-name f-title">{b.name}</div>
      <Bar w={god ? 220 : 160} h={god ? 7 : 5} value={b.hp} max={b.max} notches={b.phases} />
    </div>
  );
}

/**
 * The weapon's special on L: its card icon and name (the Edge's Whirling Blade, the Staff's Stun Grenade, the Hammer's
 * Red Laser, the Shotgun's Cannonball, the Razor Deck's Trump Card).
 */
const SPECIALS: Readonly<Record<string, { icon: string; title: string }>> = {
  edge: { icon: 'slot-whirl', title: 'Whirling Blade' },
  staff: { icon: 'slot-grenade', title: 'Stun Grenade' },
  hammer: { icon: 'slot-laser', title: 'Red Laser' },
  shotgun: { icon: 'slot-cannon', title: 'Cannonball' },
  cards: { icon: 'slot-trump', title: 'Trump Card' },
};

/** The void bar's inner width (px). */
const VOID_W = 80;

/**
 * The void bar (`rage.ts`; the user, 2026-12-11): it fills violet from hits taken and damage dealt; full, it pulses
 * with its X; unleashed, it burns down over the 15 s.
 */
function VoidBar(props: { fill: number; unleash: number | null }) {
  const burning = props.unleash !== null;
  const v = Math.max(0, Math.min(1, burning ? props.unleash! : props.fill));
  const full = !burning && props.fill >= 1;
  return (
    <div class={`hud-void ${full ? 'full' : ''} ${burning ? 'burning' : ''}`} title="Void">
      <Icon id="void-horns" class="hud-void-mark" />
      <div class="hud-void-bar" style={{ width: `${VOID_W + 2}px` }}>
        <div class="hud-void-fill" style={{ width: `${Math.round(v * VOID_W)}px` }} />
      </div>
      {full ? <KeyCap k="X" /> : null}
    </div>
  );
}

export function Hud() {
  const h = store.hud.value;
  if (!h) return null;
  const obj = h.objective;
  return (
    <div class="hud">
      <div class="hud-tl">
        <div class="hud-row">
          <Hearts hearts={h.hearts} max={h.maxHearts} />
          {h.deathDefiance ? <Icon id="death-defiance" class="hud-dd" title="Death Defiance" /> : null}
        </div>
        <div class="hud-row hud-gold">
          <Icon id="coin" />
          <span class="f-caps">{h.gold}</span>
        </div>
        {h.gems > 0 ? (
          <div class="hud-row hud-gems" title="Gems">
            <Icon id="gem" />
            <span class="f-caps">{h.gems}</span>
          </div>
        ) : null}
      </div>

      <div class="hud-tr">
        <div class="hud-row">
          <div class="hud-count">
            <span class="f-caps">
              {h.n}/54
            </span>
            <TierPips tier={h.tier} />
          </div>
          {h.card ? <CardBadge id={h.card} voidIndex={h.voidIndex} /> : null}
        </div>
        {obj ? (
          <div class="hud-row hud-obj">
            {h.sealArrow !== null && !obj.open ? <SealArrow angle={h.sealArrow} /> : null}
            <Chip gilt={obj.open} class={obj.open ? 'open' : ''}>
              <span class="f-caps">{obj.text}</span>
            </Chip>
          </div>
        ) : null}
      </div>

      <BossBar />

      <VoidBar fill={h.rage} unleash={h.unleash} />

      <div class="hud-bl">
        {(['q', 'e', 'r'] as const).map((k) => (
          <AbilityCard key={k} k={k} slot={h.cooldowns[k]} />
        ))}
        {h.special.state !== 'unclaimed' ? (
          <IconSlot
            icon={(SPECIALS[h.weapon] ?? SPECIALS.edge!).icon}
            k="L"
            cooldown={h.special.state === 'cooling' ? h.special.cooldown : 0}
            state={h.special.state}
            title={(SPECIALS[h.weapon] ?? SPECIALS.edge!).title}
            {...(h.special.state === 'cooling' ? { label: String(h.special.secs) } : {})}
          />
        ) : null}
        {h.potions > 0 ? (
          <div class="hud-frame hud-potion" title="Invincibility Potion">
            <Icon id="ware-invincibility-potion" />
            {h.potions > 1 ? <span class="f-caps hud-frame-count">{h.potions}</span> : null}
            <div class="hud-frame-key">
              <KeyCap k="1" />
            </div>
          </div>
        ) : null}
        <div class="hud-frame hud-weapon">
          <Icon id={`weapon-${h.weapon}`} />
        </div>
      </div>

      {h.boons.length ? (
        <div class="hud-br">
          {h.boons.map((b) => (
            <Icon key={b} id={`boon-${b}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
