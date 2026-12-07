import { describe, expect, it } from 'vitest';
import { BTN, GamepadBridge, PAD, type PadContext, type PadLike } from '../../src/core/gamepad.ts';
import { Rumble, type RumblePad } from '../../src/core/haptics.ts';

/** A pad whose motors record every call. */
function fakeMotor() {
  const calls: { kind: 'play' | 'reset'; s?: number; w?: number; ms?: number }[] = [];
  const pad: RumblePad = {
    vibrationActuator: {
      playEffect: (_t, p) => {
        calls.push({ kind: 'play', s: p.strongMagnitude, w: p.weakMagnitude, ms: p.duration });
        return Promise.resolve('complete');
      },
      reset: () => {
        calls.push({ kind: 'reset' });
        return Promise.resolve('complete');
      },
    },
  };
  return { pad, calls };
}

/** The mixer's magnitude steps (1/32). */
const q = (v: number): number => Math.round(v * 32) / 32;

function mixer() {
  let t = 1000;
  const m = fakeMotor();
  const r = new Rumble(() => [m.pad], () => t);
  return { r, calls: m.calls, at: (ms: number) => void (t = ms), advance: (ms: number) => void (t += ms) };
}

describe('rumble mixer (P3-PX-T04)', () => {
  it('plays a request at once for its length', () => {
    const { r, calls } = mixer();
    r.rumble(0.5, 0.25, 120);
    expect(calls).toEqual([{ kind: 'play', s: 0.5, w: 0.25, ms: 120 }]);
  });

  it('mixes overlaps by the strongest per motor, never the sum, and lowers as requests end', () => {
    const { r, calls, advance } = mixer();
    r.rumble(0.2, 0.8, 300);
    r.rumble(0.9, 0.1, 50);
    expect(calls.at(-1)).toEqual({ kind: 'play', s: q(0.9), w: q(0.8), ms: 300 });
    advance(60);
    r.update();
    expect(calls.at(-1)).toEqual({ kind: 'play', s: q(0.2), w: q(0.8), ms: 240 });
    const n = calls.length;
    advance(10);
    r.update();
    expect(calls.length).toBe(n); // unchanged mix: no re-issue
    advance(300);
    r.update();
    expect(r.now).toEqual({ strong: 0, weak: 0 });
  });

  it('starts delayed requests later and keeps them through a silence (a heartbeat)', () => {
    const { r, calls, advance } = mixer();
    r.pattern([[0, 0.6, 0.2, 60], [180, 0.35, 0.1, 60]]);
    expect(calls).toHaveLength(1);
    advance(100);
    r.update();
    expect(r.now).toEqual({ strong: 0, weak: 0 });
    advance(90);
    r.update();
    expect(calls.at(-1)).toMatchObject({ kind: 'play', s: q(0.35), w: q(0.1) });
  });

  it('scales by the setting, ignores silence, clamps to 5 s', () => {
    const { r, calls } = mixer();
    r.scale = 0.5;
    r.rumble(1, 0.5, 9000);
    expect(calls.at(-1)).toEqual({ kind: 'play', s: 0.5, w: 0.25, ms: 5000 });
    r.scale = 0;
    r.rumble(1, 1, 100);
    expect(calls).toHaveLength(1);
  });

  it('stops at once when muted and refuses requests until unmuted', () => {
    const { r, calls } = mixer();
    r.rumble(0.8, 0.8, 500);
    r.muted = true;
    expect(calls.at(-1)).toEqual({ kind: 'reset' });
    r.rumble(1, 1, 100);
    expect(calls).toHaveLength(2);
    r.muted = false;
    r.rumble(0.4, 0.4, 100);
    expect(calls.at(-1)).toMatchObject({ kind: 'play', s: q(0.4) });
  });
});

/** A standard pad we can press. */
function fakePad(index = 0): PadLike & { press(b: number, v?: number): void; release(b: number): void; stick(x: number, y: number): void } {
  const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
  const axes = [0, 0, 0, 0];
  return {
    index, mapping: 'standard', connected: true, buttons, axes,
    press(b, v = 1) {
      buttons[b] = { pressed: v > 0.1, value: v };
    },
    release(b) {
      buttons[b] = { pressed: false, value: 0 };
    },
    stick(x, y) {
      axes[0] = x;
      axes[1] = y;
    },
  };
}

function bridge(pads: (PadLike | null)[], ctx: { c: PadContext } = { c: 'level' }) {
  const log: string[] = [];
  const b = new GamepadBridge({ context: () => ctx.c, pads: () => pads, emit: (t, code, rep) => void log.push(`${t === 'keydown' ? '+' : '-'}${code}${rep ? '*' : ''}`) });
  return { b, log, ctx };
}

describe('gamepad bridge (P3-PX-T04)', () => {
  it('turns presses and releases into key events by context', () => {
    const pad = fakePad();
    const { b, log, ctx } = bridge([pad]);
    pad.press(BTN.A);
    b.poll(0);
    pad.release(BTN.A);
    b.poll(10);
    ctx.c = 'table';
    pad.press(BTN.A);
    b.poll(20);
    pad.release(BTN.A);
    b.poll(30);
    ctx.c = 'menu';
    pad.press(BTN.B);
    b.poll(40);
    expect(log).toEqual(['+Space', '-Space', '+KeyD', '-KeyD', '+Escape']);
  });

  it('keeps a held button on its first code when the context changes', () => {
    const pad = fakePad();
    const { b, log, ctx } = bridge([pad]);
    pad.press(BTN.A);
    b.poll(0);
    ctx.c = 'menu';
    b.poll(10);
    pad.release(BTN.A);
    b.poll(20);
    expect(log).toEqual(['+Space', '-Space']);
  });

  it('shares a code between buttons (B and RT both dash) and the D-pad with the stick', () => {
    const pad = fakePad();
    const { b, log } = bridge([pad]);
    pad.press(BTN.B);
    b.poll(0);
    pad.press(BTN.RT, 0.9);
    b.poll(10);
    pad.release(BTN.B);
    b.poll(20);
    pad.release(BTN.RT);
    b.poll(30);
    pad.press(BTN.LEFT);
    pad.stick(-0.9, 0);
    b.poll(40);
    pad.release(BTN.LEFT);
    b.poll(50);
    pad.stick(0, 0);
    b.poll(60);
    expect(log).toEqual(['+KeyK', '-KeyK', '+ArrowLeft', '-ArrowLeft']);
  });

  it('presses the stick past 0.5 and lets go under 0.3; triggers by value', () => {
    const pad = fakePad();
    const { b, log } = bridge([pad]);
    pad.stick(0.45, 0);
    b.poll(0);
    pad.stick(0.6, 0);
    b.poll(10);
    pad.stick(0.35, 0);
    b.poll(20);
    pad.stick(0.2, 0);
    b.poll(30);
    pad.press(BTN.LT, 0.3);
    b.poll(40);
    pad.press(BTN.LT, 0.5);
    b.poll(50);
    expect(log).toEqual(['+ArrowRight', '-ArrowRight', '+KeyR']);
  });

  it('auto-repeats arrows for the menus', () => {
    const pad = fakePad();
    const { b, log } = bridge([pad], { c: 'menu' });
    pad.press(BTN.DOWN);
    for (let t = 0; t <= PAD.repeatDelay + PAD.repeatEvery * 2; t += 10) b.poll(t);
    expect(log.filter((l) => l === '+ArrowDown*').length).toBe(3);
    expect(log[0]).toBe('+ArrowDown');
  });

  it('drives with the last pad touched, letting the old one go', () => {
    const p0 = fakePad(0);
    const p1 = fakePad(1);
    const { b, log } = bridge([p0, p1]);
    p0.press(BTN.X);
    b.poll(0);
    p1.press(BTN.Y);
    b.poll(10);
    expect(log).toEqual(['+KeyJ', '-KeyJ', '+KeyF']);
  });

  it('rumbles only the pad in use, not after the keyboard', () => {
    const pad = fakePad();
    const { b } = bridge([pad]);
    expect(b.rumblePads()).toEqual([]);
    pad.press(BTN.A);
    b.poll(100);
    expect(b.rumblePads()).toEqual([pad]);
    b.keyboardUsed(200);
    expect(b.rumblePads()).toEqual([]);
    b.poll(300);
    expect(b.rumblePads()).toEqual([pad]);
  });

  it('lets every key go when the pad is unplugged', () => {
    const pad = fakePad();
    const pads: (PadLike | null)[] = [pad];
    const { b, log } = bridge(pads);
    pad.press(BTN.A);
    pad.press(BTN.RIGHT);
    b.poll(0);
    pads[0] = null;
    b.poll(10);
    expect(log).toEqual(['+Space', '+ArrowRight', '-Space', '-ArrowRight']);
  });
});
