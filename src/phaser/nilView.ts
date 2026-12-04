/**
 * Nil in the level view (DESIGN_BIBLE §2.1, §3.3): the `nil` atlas frame `${clip}/${frame}` the sim picked, flipped
 * by facing, placed at the interpolated-then-snapped feet. Hurt: a white flash and a 1-px chromatic split; i-frames
 * blink; the potion and Death Defiance show a gilt rim; the dash leaves three ink afterimages; a hazard respawn fades
 * the screen. Reads the sim only.
 */
import Phaser from 'phaser';
import type { NilState } from '../sim/level/nil.ts';
import type { PlayerState } from '../sim/platformer/controller.ts';
import { NIL, NIL_CLIPS } from '../sim/tuning.ts';

const SHEET = 'nil';
const GHOSTS = 3;
/** Render frames between afterimages. */
const GHOST_GAP = 3;

export class NilView {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly real: boolean;
  private readonly ghosts: Phaser.GameObjects.Sprite[] = [];
  private readonly aura: Phaser.GameObjects.Sprite[] = [];
  private readonly split: Phaser.GameObjects.Sprite[] = [];
  private readonly fade: Phaser.GameObjects.Rectangle;
  private trail: { x: number; y: number; frame: string; flip: boolean }[] = [];
  private ghostLife = 0;
  private t = 0;

  constructor(scene: Phaser.Scene, placeholder: string) {
    this.real = scene.textures.exists(SHEET);
    const key = this.real ? SHEET : placeholder;
    const first = this.real ? 'idle/0' : undefined;
    const make = (depth: number): Phaser.GameObjects.Sprite => scene.add.sprite(0, 0, key, first).setOrigin(0.5, 1).setDepth(depth).setVisible(false);
    for (let i = 0; i < GHOSTS; i++) this.ghosts.push(make(59).setTintFill(0x3e3a48));
    for (let i = 0; i < 4; i++) this.aura.push(make(59).setTintFill(0xf0d38a));
    this.split.push(make(61).setTintFill(0xff3a3a).setBlendMode(Phaser.BlendModes.ADD), make(61).setTintFill(0x3affff).setBlendMode(Phaser.BlendModes.ADD));
    this.sprite = make(60).setVisible(true);
    this.fade = scene.add.rectangle(0, 0, scene.scale.width, scene.scale.height, 0x0d0a10, 1).setOrigin(0).setScrollFactor(0).setDepth(125).setAlpha(0);
  }

  /** x = Nil's centre, feet = his feet (px, already snapped). */
  update(n: NilState, p: PlayerState, x: number, feet: number, dt: number): void {
    this.t += dt;
    const frame = `${n.clip}/${Math.min(n.frame, NIL_CLIPS[n.clip].frames - 1)}`;
    const flip = p.facing < 0;
    const s = this.sprite;
    // The God's Flip (P2-T08): upside down, hanging from the body's top (its "feet" under inverted gravity).
    const inv = p.grav < 0;
    s.setOrigin(0.5, inv ? 0 : 1).setFlipY(inv).setPosition(x, inv ? feet - Math.round((p.h / 32) * 16) : feet).setFlipX(flip);
    if (this.real) s.setFrame(frame);

    // Visibility: i-frames blink; hidden in the dark half of a hazard fade; gone once the shatter has played.
    let visible = p.iframes === 0 || Math.floor(p.iframes / 6) % 2 === 0;
    const half = Math.floor(NIL.hazardFade / 2);
    if (n.phase === 'respawn') visible = n.phaseTick < 4 || n.phaseTick >= half;
    if (n.phase === 'dead') visible = n.phaseTick < NIL_CLIPS.death.frames * NIL_CLIPS.death.ticks;
    s.setVisible(visible);

    // Hurt: white flash, chromatic split.
    if (n.flash > 0) s.setTintFill(0xffffff);
    else s.clearTint();
    this.split.forEach((c, i) => {
      c.setVisible(visible && n.flash > 0 && this.real).setPosition(x + (i === 0 ? -1 : 1), feet).setFlipX(flip).setAlpha(0.5);
      if (this.real) c.setFrame(frame);
    });

    // Invulnerable (potion, Death Defiance): a pulsing gilt rim, one pixel around the silhouette.
    const rim = visible && n.invuln > 0 && n.phase === 'play' && Math.floor(this.t * 8) % 3 !== 0;
    this.aura.forEach((a, i) => {
      a.setVisible(rim && this.real).setPosition(x + [1, -1, 0, 0][i]!, feet + [0, 0, 1, -1][i]!).setFlipX(flip);
      if (this.real) a.setFrame(frame);
    });

    // Dash afterimages: the last positions, every GHOST_GAP render frames, fading out after the dash.
    if (n.clip === 'dash') {
      if (this.ghostLife <= 0) this.trail = [];
      this.ghostLife = 0.12;
      this.trail.unshift({ x, y: feet, frame, flip });
      this.trail.length = Math.min(this.trail.length, GHOSTS * GHOST_GAP + 1);
    } else this.ghostLife = Math.max(0, this.ghostLife - dt);
    this.ghosts.forEach((g, i) => {
      const h = this.trail[(i + 1) * GHOST_GAP];
      const on = !!h && this.ghostLife > 0 && this.real;
      g.setVisible(on);
      if (!on) return;
      g.setPosition(h.x, h.y).setFlipX(h.flip).setFrame(h.frame).setAlpha([0.75, 0.5, 0.25][i]! * Math.min(1, this.ghostLife / 0.12));
    });

    // Hazard respawn: the screen dips to ink and back in quarter steps (0.35 s).
    if (n.phase === 'respawn') {
      const k = 1 - Math.abs(n.phaseTick - half) / half;
      this.fade.setAlpha(Math.min(1, Math.round(k * 4) / 4));
    } else this.fade.setAlpha(0);
  }
}
