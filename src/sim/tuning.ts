/**
 * The game's numbers, each citing its DESIGN_BIBLE §. Once a number is here, the code owns it: tuning
 * changes are logged in PROGRESS.md decisions, not re-edited into the bible. Pure data.
 * Time is in ticks at 120 Hz unless the name says seconds.
 */
export const TICK_HZ = 120;
/** Seconds → ticks (rounded). */
export const secs = (s: number): number => Math.round(s * TICK_HZ);

/**
 * §3.1: Nil's movement, the demo's `FEEL` ported unchanged (seconds and tiles; ticks converted once).
 * The validator runs this exact controller, so a change here can change every level's reachability.
 * Attack and hurt values are the demo's placeholders until P2-T05/T06 move them to the weapon defs (§7.2).
 */
export const FEEL = {
  hitboxW: 0.7,
  hitboxH: 1.3,
  run: 9,
  accelGround: 90,
  accelAir: 60,
  decelGround: 110,
  decelAir: 60,
  jumpHeight: 4.2,
  jumpTime: 0.36,
  fallMult: 1.6,
  maxFall: 26,
  jumpCut: 0.45,
  apexThreshold: 2,
  apexMult: 0.5,
  coyoteTicks: secs(0.1),
  bufferTicks: secs(0.12),
  cornerCorrection: 0.3,
  dropThroughTicks: 10,
  landAirTicks: 6,
  attackTicks: secs(0.28),
  attackActiveTicks: 7,
  slashW: 1.6,
  slashH: 1.0,
  damage: 10,
  pogoVy: 18,
  iframesTicks: secs(1.0),
  knockVx: 8,
  knockVy: 10,
  knockTicks: secs(0.12),
  hitStopHit: 6,
  hitStopKill: 10,
  hitStopParry: 18,
  hitStopHurt: 10,
  dashTicks: secs(0.16),
  dashDistance: 6.5,
  dashCooldownTicks: secs(0.5),
  bounceVy: 30,
  updraftAccel: 150,
  updraftMax: 14,
  // P2-T16.2, the user's ask ("the user can wall jump, and crouch"), Hollow Knight style:
  /** Airborne and holding into a wall while falling: Nil slides down it at most this fast (tiles/s). */
  wallSlideMax: 6,
  /** A wall jump: a full jump, kicked off the wall at this speed (tiles/s)… */
  wallJumpVx: 8,
  /** …steering locked away from the wall this long (then holding toward it climbs back, so one wall can be scaled). */
  wallJumpLockTicks: secs(0.1),
  /** A jump still counts as a wall jump this long after leaving a wall (wall coyote, §1.2 rule 1). */
  wallCoyoteTicks: secs(0.08),
  /** How near a wall counts as touching it (px). */
  wallReachPx: 2,
  /** Hold S on the ground: Nil crouches in place (turning only), his body this tall (tiles) to duck shots. */
  crouchH: 0.8,
  /** Crouched with no room to stand (S let go under something low): Nil crawls at this share of `run`, never stuck. */
  crouchCrawl: 0.4,
} as const;

/**
 * §12 (the biomes' traversal mechanics), §15.2 (the Flip), §3.3 (interact): the framework's movement mechanics and
 * interactables (P2-T08), built once so the streams only skin them. Bounce and updraft live in `FEEL` (§3.1);
 * crumble timing per biome in `BiomeDef.crumble` (BIOME_KIT §2).
 */
export const MECHANICS = {
  /** §12.4 vines: W/S climb 4 tiles/s; Space jumps off (a full jump + 6 tiles/s sideways). */
  climbSpeed: 4,
  vineJumpVx: 6,
  /** Ticks before a vine or rope can be grabbed again after leaving one (a jump-off never re-grabs at once). */
  regrabTicks: 16,
  /**
   * Ladders ('H'; the user, 2026-12-05: the chains were "too slow … something more like a ladder"): W/S climb this
   * fast (tiles/s; the run is 9, a vine 4); Space jumps off (a full jump, this sideways toward the input).
   */
  ladderUp: 8,
  ladderDown: 12,
  ladderJumpVx: 6,
  /** §12.4 ropes: 3–6 tiles; A/D pump +15° per half-swing up to 60°; Space jumps off with the swing + 80% of a jump. */
  ropeMin: 3,
  ropeMax: 6,
  ropeDefault: 4,
  ropePumpDeg: 15,
  ropeMaxDeg: 60,
  ropeJump: 0.8,
  /** The rope's grab box around its end, in tiles: generous (§1.2 rule 1). */
  ropeGrabW: 1.2,
  ropeGrabH: 1.6,
  /** Nil's hands hang this far below his body top (tiles) on a rope; his centre sits on a vine. */
  ropeHands: 0.2,
  /** A rope nobody holds settles back to rest (ω × this per tick). */
  ropeDamp: 0.994,
  /** §12.5 gusts: every 4 s, 0.8 s of telegraph streaks, then a 1.5 s push of 12 tiles/s² up to 6 tiles/s. */
  gustPeriod: secs(4),
  gustTell: secs(0.8),
  gustBlow: secs(1.5),
  gustAccel: 12,
  gustMax: 6,
  /** The gust's push on Nil decays this fast (tiles/s²) once it stops blowing. */
  gustDecay: 24,
  /** §12.2 glowbloom: a strike lights 7 tiles around it for 6 s and turns its '+' cells into one-ways. */
  bloomRadius: 7,
  bloomTicks: secs(6),
  /** The lit bridge blinks this long before it goes out (fair warning, §1.2 rule 3). */
  bloomWarn: secs(1),
  /** §15.2: the Flip lands with a jolt (the deep bell is the cue `level.flip`). */
  flipTrauma: 0.3,
  /** §3.3: interact radius; the nearest target in front wins. */
  interactRadius: 1.5,
} as const;

/** §4.5: the deck and its tiers. */
export const DECK = {
  size: 54,
  /** Cards per HP tier; `tier = floor((n − 1) / 18)`. */
  tierSize: 18,
  /** Enemy and court HP multiplier per tier. */
  hpMults: [1.0, 1.5, 2.0] as const,
  /** Every card rolls holo at build, opening the Prism Reel when drawn (the user, 2026-12-10: 25% of every card; ≈ 13 per run). */
  holoChance: 0.25,
  /** Norns moves this many cards to the top. */
  nornsCards: 3,
} as const;

/**
 * §2.1, §3.3: Nil's hearts. The cap was 14; the ♥ reward (+1 max heart per ♥ room, the user 2026-12-09) raised it to
 * 24, room for all twelve ♥ rooms, so the reward always gives (the HUD wraps the hearts at 12 a row).
 */
export const HEARTS = {
  start: 10,
  cap: 24,
} as const;

/**
 * The level-exit rewards (src/sim/rewards.ts; the user, 2026-12-09: Hades's room rewards, taken at the exit gate with W).
 * ♣ spoils: hearts healed, gold, gems. ♥: max hearts (the new heart comes full; at the cap it heals `capHeal` instead).
 * ♠: new boons to choose between. ♦: owned boons to choose one to upgrade. Neither ♠ nor ♦ possible: `fallbackGold`.
 */
export const REWARD = {
  clubs: { hearts: 3, gold: 20, gems: 10 },
  hearts: { maxHearts: 1, capHeal: 3 },
  spadesChoices: 2,
  diamondsChoices: 3,
  fallbackGold: 50,
} as const;

/**
 * §3.3 (hurt, hazards, death), §2.1 (the drop-in), §9.2 (potion, Death Defiance): Nil in a level.
 * Knockback and i-frames are `FEEL.knock*` / `FEEL.iframesTicks` (the controller applies them).
 */
export const NIL = {
  /** §3.3 feedback: Nil is hurt → white 10 ticks, trauma 0.45 (heavy 0.6), hit-stop `FEEL.hitStopHurt`. */
  flashTicks: 10,
  hurtTrauma: 0.45,
  heavyTrauma: 0.6,
  /** §3.3: a hazard costs 1 heart, then a 0.35 s fade and a respawn at the last safe ground. */
  hazardHearts: 1,
  hazardFade: secs(0.35),
  /** §3.3: safe ground is solid, not crumbling, at least 1 tile from a hazard. */
  safeMargin: 1,
  /** §2.1 death 8 frames (shatters into card shards); then the level reports 'dead'. */
  deathTicks: secs(1.25),
  /** The death frame at which the card shards burst (the `nil.shatter` VFX). P3-AN-T03: 10 frames, the break on 6. */
  shatterFrame: 6,
  /** §2.1 drop-in: Nil forms from card dust (frames 0–2, frozen), falls (3), lands (4–5). */
  dropInFormTicks: 18,
  dropInLandTicks: 14,
  /** §9.2 Invincibility Potion: 5 s; Death Defiance: revive at 3 hearts with 2 s of invulnerability. */
  potionTicks: secs(5),
  defyHearts: 3,
  defyTicks: secs(2),
  /** §2.1 land 2 frames (dust puff): ticks the land clip plays when Nil lands standing still. */
  landTicks: 10,
  /** §2.1 double jump 4 frames (gilt card-flash). */
  airJumpTicks: 16,
} as const;

/**
 * §2.1: Nil's clips (frame counts) and their timing in ticks per frame. The sheet (`assets/core/grids/nil.grid.ts`,
 * drawn from the rig in `src/content/core/nilRig.ts`) must match these counts (a unit test checks). `run` advances by
 * distance (one cycle per 2 tiles), the attack clips are locked to the swing's ticks, and `fall` loops.
 * P3-AN-T03 (the user, 2026-12-06: "more fluid animations ... smooth attacks"): more in-betweens everywhere; every pose
 * clip keeps its length in ticks (interact 21, drink 36, casts 18/12/72), so the sim's timing is unchanged; `climb`
 * (ladders, vines and ropes) replaces the borrowed apex frames.
 */
export const NIL_CLIPS = {
  idle: { frames: 8, ticks: 13 },
  run: { frames: 10, ticks: 0 },
  rise: { frames: 3, ticks: 4 },
  apex: { frames: 3, ticks: 0 },
  fall: { frames: 4, ticks: 6 },
  land: { frames: 3, ticks: 4 },
  airjump: { frames: 4, ticks: 4 },
  dash: { frames: 4, ticks: 0 },
  side1: { frames: 8, ticks: 0 },
  side2: { frames: 8, ticks: 0 },
  side3: { frames: 8, ticks: 0 },
  up: { frames: 8, ticks: 0 },
  down: { frames: 8, ticks: 0 },
  hurt: { frames: 2, ticks: 6 },
  death: { frames: 10, ticks: 8 },
  dropin: { frames: 6, ticks: 6 },
  interact: { frames: 7, ticks: 3 },
  drink: { frames: 6, ticks: 6 },
  castQ: { frames: 6, ticks: 3 },
  castE: { frames: 4, ticks: 3 },
  castR: { frames: 6, ticks: 12 },
  /** P2-T16.2: crouching (in, then held), and sliding down a wall (drawn facing away from it). */
  crouch: { frames: 2, ticks: 5 },
  wall: { frames: 2, ticks: 8 },
  /** P3-AN-T03: hand over hand on ladders (by distance climbed); vines and ropes hold frame 0. */
  climb: { frames: 4, ticks: 0 },
} as const;

/** §2.1 run: one cycle (10 frames) per 2 tiles. Frames 0 and 5 plant a foot (the `player.step` cue). */
export const NIL_RUN_CYCLE_TILES = 2;
/**
 * §7.2 the Edge: active ticks 0–6 of a 34-tick cycle. P3-AN-T03: 8 attack frames start at these fractions of the swing
 * (ticks 0, 2, 4, 7, 11, 16, 22, 28 of 34): the strike, its end, the follow-through, then an eased return to guard.
 */
export const NIL_ATTACK_FRAMES = [0, 2 / 34, 4 / 34, 7 / 34, 11 / 34, 16 / 34, 22 / 34, 28 / 34] as const;

/**
 * §7.1, §3.3, §1.2: combat (Nil → targets). Each swing's timing, boxes, knockback and hit-stop live in its weapon def
 * (`src/content/core/weapons.ts` for the Edge); these are the shared rules.
 */
export const COMBAT = {
  /** §1.2 forgiving inputs: an attack press is remembered this long, so a press anywhere in the recovery queues the next swing. */
  bufferTicks: secs(0.25),
  /**
   * §3.3 feedback. Hit and kill trauma raised from 0.12 / 0.25 (P2-T06 tuning): at 4 px × trauma² a hit moved the
   * camera 0.06 px, which never shows on the pixel grid; with the camera's curve (`src/phaser/camera.ts`) a hit now
   * jolts 1 px for about 0.06 s and a kill 1–2 px for about 0.16 s.
   */
  hitTrauma: 0.25,
  killTrauma: 0.4,
  /** §3.3: a kill freezes 10 ticks (a hit uses its swing's `hitstop`, the Edge 6). */
  killHitstop: 10,
  /** §3.3: the target flashes white 10 ticks. */
  flashTicks: 10,
  /** §7.1: a side hit pushes Nil back 4 tiles/s for 3 ticks. */
  recoilVx: 4,
  recoilTicks: 3,
  /** §7.1: knockback dealt by size: S full and 10 ticks of stagger, M half, L and XL none. */
  staggerTicks: 10,
  sizeKnock: { S: 1, M: 0.5, L: 0, XL: 0 },
  /** P2-T16.2 (the user's ask): a swing that cuts a light shot freezes this long (a hit's beat, a touch shorter). */
  cutHitstop: 4,
  /** §1.2 rule 6: the last seal is a big moment (P2-T08 adds the rest of it). */
  lastSealTrauma: 0.5,
  lastSealHitstop: 14,
  /** The training dummy (`src/sim/level/dummy.ts`): hurtbox px (bottom-centre), sway after a hit. */
  dummyBox: { x: -7, y: -26, w: 14, h: 26 },
  dummySwayTicks: secs(0.3),
} as const;

/**
 * The Edge's special, the Whirling Blade (the user, 2026-12-08: "a sweeping, whirling looking projectile"): a spinning
 * crescent thrown ahead that slows, hangs and swoops back to Nil's hand, grinding everything it crosses. Distances in
 * tiles, speeds tiles/s, times in ticks; damage goes through the §7.1 pipeline like every ability hit.
 */
export const WHIRL = {
  /** Ticks before it can be thrown again, counted from the catch (the user: 3 s; a level opens with it ready). */
  cooldown: secs(3),
  /**
   * Damage of one grind hit (a crit and the bonus bucket apply), and the ticks before the same target is hit again.
   * The user, 2026-12-08: "3 times as much damage, but only tick 2/3ds of the time": 2 → 6 a hit, every 0.12 s → 0.18 s.
   * 2026-12-14 (the user: "make the projectile do more damage"): 6 → 9 a grind hit, the blast 6 → 9.
   */
  damage: 9,
  rehit: secs(0.18),
  /** Hit radius (tiles, grown by Size Charms: 0.8 makes the blade about Nil's size, 26 px across) and the knock it deals (tiles/s, away from the blade). */
  radius: 0.8,
  knockback: 3,
  /**
   * The blast (the user: "an explosive area damage on impact"): the first impact of each leg, out and back, a wall
   * included, bursts in this radius (tiles, grown by Size Charms) for `damage` to everything hittable in it, a
   * shove away from the centre, and cuts light hostile shots. The blade flies on.
   */
  blast: { radius: 2.6, damage: 9, knockback: 7, hitstop: 5, trauma: 0.36 },
  /** Out: launch speed, deceleration, and the speed at which it gives up and hangs. */
  speed: 22,
  decel: 30,
  hangSpeed: 3,
  /** The hang before it turns (a held breath). */
  hang: secs(0.1),
  /** Back: it leaves at `backStart` heading 70° off the straight line home (it swoops under), then steers in. */
  backStart: 6,
  backSwing: 70,
  backAccel: 70,
  backMax: 26,
  /** Steering (rad/s) toward Nil's hand on the way back. */
  turn: 8,
  /** Caught within this many tiles of Nil's hand; it is called home after this many ticks whatever happens. */
  catchDist: 0.8,
  maxLife: secs(3),
  /** Where it leaves Nil's hand: tiles ahead, tiles above his feet. */
  ahead: 0.9,
  height: 0.95,
  /** The hit's beat: hit-stop ticks, trauma (a kill: the combat numbers). */
  hitstop: 2,
  trauma: 0.14,
  /** The pose Nil holds while he throws (ticks). */
  pose: 22,
} as const;

/**
 * The Staff's special, the Stun Grenade (the user, 2026-12-08: "a greenish stun grenade that stuns all nearby enemies
 * for 1 second"; 2026-12-09: "make the smoke bomb more of a fiery projectile rather than the flask", "stun for 2
 * seconds"): a fireball flung toward the cursor on a shallow arc, it bursts on the first stone or enemy it touches and
 * freezes every living enemy in its radius for 2 seconds, harmless meanwhile. Bosses and fixtures are not stunned. No
 * damage. Distances in tiles, speeds tiles/s, times in ticks.
 */
export const GRENADE = {
  /** Ticks before it can be thrown again, counted from the burst (a level opens with it ready). */
  cooldown: secs(6),
  /** The stun every enemy in the burst takes (the user, 2026-12-09: 2 seconds). */
  stun: secs(2),
  /** The burst's radius (tiles, grown by Size Charms): "all nearby enemies". */
  radius: 3.6,
  /** The throw: farthest it lands from Nil's hand, its flight time bounds (s), and gravity (tiles/s²): quick and flat. */
  reach: 9,
  minFlight: 0.2,
  maxFlight: 0.45,
  speed: 24,
  gravity: 20,
  /** It bursts when this many ticks have passed, whatever happens (it bursts on stone or an enemy long before). */
  fuse: secs(1),
  /** Bursts on touching an enemy this close (tiles). */
  trigger: 0.5,
  /** Where it leaves Nil's hand: tiles ahead, tiles above his feet. */
  ahead: 0.6,
  height: 0.95,
  /** Nil's throw pose (ticks) and the burst's camera trauma. */
  pose: 20,
  trauma: 0.32,
} as const;

/**
 * The Hammer's special, the Red Laser (the user, 2026-12-08: "shoot a laser out of it every 10 seconds thats red (the
 * same red as the diamond world), and it deals 2 damage"): Nil raises the hammer, its head charges for a beat, and a
 * beam of Crimson Weald red fires from it toward the cursor (no cursor: ahead), through every enemy on its line until it
 * meets stone, hitting each once (24 since 2026-12-09: "80 percent of the attack") and cutting light hostile shots on its way. Distances in tiles, times in ticks.
 */
export const LASER = {
  /** Ticks before it can fire again, counted from the shot (a level opens with it ready). */
  cooldown: secs(10),
  /** The charge before the beam leaves the head, and how long the beam stays on screen. */
  charge: secs(0.14),
  life: secs(0.4),
  /** One hit per target (the user, 2026-12-09: "80 percent of the attack", the Hammer's 30; a crit and the bonus bucket apply) and its shove (tiles/s). */
  damage: 24,
  knockback: 2.5,
  /** Reach, and the beam's half-width for hits (tiles, grown by Size Charms). */
  range: 18,
  halfWidth: 0.22,
  /** Where the beam leaves: tiles ahead of Nil's centre and above his feet (the raised hammer's head). */
  ahead: 0.35,
  height: 2.45,
  /** The pose Nil holds while he fires (ticks) and the shot's camera trauma. */
  pose: 34,
  trauma: 0.28,
} as const;

/**
 * The Shotgun's special, the Cannonball (the user, 2026-12-11: "a special that fires a cannonball style shot that
 * knocks people back"): a short fuse at the barrels, then a hot iron ball toward the cursor (no cursor: ahead) that
 * drops a little as it flies, plows through every enemy on its way (one hit each, and a shove that sends small ones
 * flying; L, XL and bosses do not budge, §7.1) and bursts on stone, on a boss or at the end of its flight in a
 * shockwave that shoves everything near it away. The gun kicks Nil back. Distances in tiles, speeds tiles/s, ticks.
 */
export const CANNON = {
  /** Ticks before it can fire again, counted from the shot (a level opens with it ready). */
  cooldown: secs(6),
  /** The fuse before the ball leaves the barrels. */
  charge: secs(0.12),
  /** Flight: muzzle speed, gravity (a slight drop), and the ticks before it bursts in the air (~20 tiles). */
  speed: 24,
  gravity: 7,
  life: secs(0.85),
  /** Hit radius (tiles, grown by Size Charms). */
  radius: 0.5,
  /** One hit per enemy on its way (a crit and the bonus bucket apply), its shove (tiles/s, scaled by size) and the slide (ticks). */
  damage: 26,
  knockback: 60,
  daze: secs(0.35),
  /** The burst where it ends: radius (tiles, Size Charms), damage and shove to everything it did not strike in flight. */
  blast: { radius: 2.4, damage: 10, knockback: 44 },
  /** How long the burst's ring and smoke stay (the view). */
  burstLife: secs(0.45),
  /** Nil's kick back as it fires: speed (tiles/s, eased out) over `ticks`, against the ball's horizontal heading. */
  recoil: 13,
  recoilTicks: secs(0.18),
  /** Where it leaves: Nil's hand (tiles ahead of his centre, above his feet), then this far along the barrel (the tip of the shouldered gun, castE). */
  ahead: 0.35,
  height: 0.78,
  barrel: 0.9,
  /** The pose Nil holds (ticks), and the camera trauma of the shot and of the burst. */
  pose: 30,
  trauma: 0.4,
  burstTrauma: 0.45,
} as const;

/**
 * The Razor Deck's special, the Trump Card (the user, 2026-12-11: "hold a charge of a card that becomes bigger and
 * bigger (like 3 stages) where the buildup is super big and the release determines the size, blast radius, and damage
 * of the projectile"). Hold L: Nil raises a card that grows through three stages (`stages[i].at` ticks into the hold);
 * let go and it flies at the cursor (no cursor: ahead), passes through every enemy on its way (one hit each for
 * `damage`) and bursts on stone or at the end of its flight: `blast.damage` to everything within `blast.radius` it did
 * not strike. `radius` is its hit radius (tiles). A hit that knocks Nil back drops the charge (nothing is spent). The
 * cooldown counts from the throw; a level opens with it ready. Distances in tiles, speeds tiles/s, times in ticks.
 */
export const TRUMP = {
  cooldown: secs(5),
  /** Nil walks at this share of his speed while he holds the card up. */
  slow: 0.55,
  /** Holding longer than this throws it anyway. */
  maxHold: secs(4),
  stages: [
    { at: 0, radius: 0.35, damage: 10, speed: 30, life: secs(0.5), blast: { radius: 1.4, damage: 5, knockback: 6 }, trauma: 0.2 },
    { at: secs(0.55), radius: 0.7, damage: 22, speed: 27, life: secs(0.6), blast: { radius: 2.6, damage: 11, knockback: 12 }, trauma: 0.4 },
    { at: secs(1.25), radius: 1.15, damage: 40, speed: 24, life: secs(0.7), blast: { radius: 4.2, damage: 22, knockback: 20 }, trauma: 0.75 },
  ],
  /** Where the card is held: above Nil's head (tiles above his feet), a little ahead. */
  height: 2.5,
  ahead: 0.25,
  /** How long the burst's rings stay (the view). */
  burstLife: secs(0.5),
  /** Nil's arms rise over this many ticks as he lifts the card (castR, held while he charges); the throw (castQ). */
  raise: 14,
  throwPose: 18,
} as const;

/**
 * The courts' trophies (the user, 2026-12-11: "after every face card wins you can permanently upgrade your attack speed
 * (by 10 percent) your damage (by 10 percent each time), special damage, or special cooldown"): a pick of each adds
 * once more. Attack speed and damage are the user's 10%; special damage and cooldown are ours (+20%, −10% compounding),
 * since every special already rides the damage bonus. `src/sim/trophies.ts`.
 */
export const TROPHY = {
  attackSpeed: 0.1,
  damage: 0.1,
  specialDamage: 0.2,
  specialCooldown: 0.1,
} as const;

/**
 * The void bar (the user, 2026-12-11: "after the user takes damage or hits enemies enough times the bar fills up with
 * void energy"; "make a damage hit raise the bar by around 5 percent, and have every 1 point of damage you deal raise
 * the bar by 0.1 percent"). Full, X unleashes it: Nil is untouchable for `ticks` while it drains (the user: 15 s) and
 * fights with void claws (the attack key) and a void beam (L, every `beam.cooldown`). `src/sim/level/rage.ts`.
 */
export const RAGE = {
  /** Fill per hit taken, and per point of damage dealt to an enemy or boss. */
  perHit: 0.05,
  perDamage: 0.001,
  /** The unleash: how long it lasts, the roar's hit-stop and its shove (tiles/s) on everything within `roarRadius`. */
  ticks: secs(15),
  roarHitstop: 18,
  roarRadius: 5,
  roarKnockback: 16,
  /** The roar's own sting (it shoves; bosses only take the sting). */
  roarDamage: 5,
  /** I-frames after it ends. */
  grace: secs(0.5),
  /**
   * The rush's heartbeat (P4-SFX, the user 2026-12-12: "sound effects the adreneline rush"): a `rage.heartbeat` cue every
   * `beat` ticks while it lasts, every `beatFast` in its last `fastLast` (the drain is nearly out), the first `firstBeat`
   * after the roar.
   */
  beat: secs(0.6),
  beatFast: secs(0.4),
  fastLast: secs(2),
  firstBeat: secs(0.5),
  /**
   * The claws (the attack key): fiery slashes from his hands, alternating, every `cycle` ticks; each tears a disc
   * `radius` tiles round a point `reach` tiles ahead of his chest, `damage` to each target in it (active `active` ticks).
   */
  claw: { cycle: 22, startup: 3, active: 6, radius: 3.1, reach: 1.1, damage: 14, knockback: 9, hitstop: 4 },
  /**
   * The void beam (L; the user: "a large void beam that comes from the users hands (that they aim like Sova ult from
   * valorant) and it will deal 15 damage in a large blast"): `charge` ticks of gathering at his hands, then a beam
   * `halfWidth` tiles thick runs `range` tiles toward the cursor through stone and every target on it (each once, for
   * `damage`); it holds `life` ticks on screen. Every `cooldown`, counted from the shot.
   */
  beam: { cooldown: secs(3), charge: secs(0.35), life: secs(0.7), range: 44, halfWidth: 1.35, damage: 15, knockback: 12, hitstop: 8 },
} as const;

/** §11.1: gold. */
export const GOLD = {
  /** Number card clear: `base + perRank × r` (9 … 25). */
  numberClearBase: 5,
  numberClearPerRank: 2,
  /** Court clear gold, and the court's heal. */
  courtClear: { J: 35, Q: 40, K: 45 } as const,
  courtHeal: 1,
  kill: 1,
  eliteKill: 3,
  seal: 1,
  /** Urns: 2–5 gold each. */
  urnMin: 2,
  urnMax: 5,
} as const;

/** §8.2: Fafnir multiplies level-clear gold, then adds. */
export const FAFNIR = { mult: 1.4, add: 5 } as const;

/** §5.4, §6.2, §6.3, §5.3: the objective kit (P2-T08, `src/sim/level/objectives.ts` and its parts). */
export const OBJECTIVES = {
  /** §6.2 arena lock: each spawn point glows 0.6 s before its enemy appears. */
  spawnGlowTicks: secs(0.6),
  /** §6.2 Pip-Bearer: flees Nil within 9 tiles; calms after 1 s out of sight; ground flee 4.5 tiles/s (Nil runs 9). */
  bearerFlee: 9,
  bearerCalmTicks: secs(1),
  bearerSpeed: 4.5,
  /** ARCHITECTURE §4.3: a flying bearer keeps 8 tiles away. */
  bearerFlyKeep: 8,
  /** §6.2 nest: hatches while Nil is within 10 tiles and < 2 hatchlings live, every 4 s after a 0.6 s wobble; 3 hits. */
  nestRange: 10,
  nestCap: 2,
  nestCadence: secs(4),
  nestWobble: secs(0.6),
  nestHits: 3,
  /** §6.2: hatchlings have half HP (and no gold or threat). */
  hatchlingHp: 0.5,
  /** The hatchling's little pop out of the pod (tiles/s up). */
  hatchPop: 7,
  /** §5.2 `%`: a breakable wall takes 3 hits (its 4-connected group breaks as one). */
  wallHits: 3,
  /** §6.3 the rank-7 threat: 8 tiles behind Nil, 2 s grace, 0.9 tiles/s, stops 4 short of an unbroken seal. */
  threatStart: 8,
  threatGrace: secs(2),
  threatSpeed: 0.9,
  threatSealGap: 4,
  /** §6.3: a touch respawns Nil at safe ground ≥ 4 tiles ahead, else the front recedes 6 tiles; 2 s recede at the end. */
  threatSafeAhead: 4,
  threatKnockBack: 6,
  threatRecedeTicks: secs(2),
  /** §6.3: ♣ Rising Dark and ♦ Wildfire rise from below; ♠ Cloudbank and ♥ Rockslide come from above. */
  threatFrom: { C: 'below', D: 'below', S: 'above', H: 'above' } as const,
} as const;

/** §10: the Ace sanctum. */
export const SANCTUM = {
  /** Fountain heal (to max), one use; at full it is not used up. */
  fountainHeal: 5,
  /** Chest purse `base + perTier × tier` (tier 0–2), plus one random eligible ware; none eligible: +fallback. */
  chestBase: 80,
  chestPerTier: 20,
  chestFallbackGold: 40,
} as const;

/** §4.6: each Void boss win heals. */
export const VOID = { winHeal: 3 } as const;

/** §9.2: ware caps. */
export const WARES = {
  maxPotions: 2,
  /** Size Charm (the user, 2026-12-05, replacing the Strength Draught): every weapon +15% larger per charm, no cap. */
  charmSize: 0.15,
  tonicHeal: 3,
} as const;

/** §4.2 (the demo's timings, DEMO_FACTS), §17.2: flow timers in ticks. Space-hold runs table timers ×3. */
export const FLOW = {
  flip: secs(0.7),
  autoFlip: secs(0.62),
  banner: secs(1.5),
  dive: secs(1.05),
  dissolve: secs(0.3),
  cameraEase: secs(0.6),
  tally: secs(1.7),
  pullOut: secs(0.95),
  nextCard: secs(0.35),
  deathToSummary: secs(1.6),
  spaceHoldScale: 3,
  /** The dive starts this long after the reveal: the first draw, then the auto-flips (DEMO_FACTS Timings). */
  diveDelayFirst: secs(0.9),
  diveDelay: secs(0.45),
  /** The title banner: the first draw, then the auto-flips (ms; DEMO_FACTS Timings). */
  titleFirstMs: 1700,
  titleAutoMs: 1300,
  /** The miniature beat inside the dive delay: the face dithers into the level's miniature (§4.2, ARCH §6.1). */
  miniature: secs(0.25),
  /** The holo sweep plays before the Prism Reel opens (§4.5: 0.5 s). */
  holoSweep: secs(0.5),
  /** Void stub (§4.6): the four face-down cards are dealt this far apart; the flip of each Void card. */
  voidDealEach: secs(0.3),
  voidFlip: secs(0.62),
} as const;

/**
 * §13.1, `docs/BIOME_KIT.md` §5: the actor framework (P2-T07, `src/sim/level/actors.ts`). Per-enemy numbers live in
 * each enemy's content file; these are the shared rules and the placeholder defaults.
 */
export const ACTORS = {
  /** Body gravity for grounded actors (tiles/s²; Nil's rise is ≈ 65) and the max fall (FEEL.maxFall). */
  gravity: 60,
  maxFall: 26,
  /** §13.1: aware when Nil is in sight within 6 tiles (crawlers), 10 (others), 14 (Elites). */
  awareCrawler: 6,
  aware: 10,
  awareElite: 14,
  /** §13.1: loses interest after 4 s unseen and returns home. */
  loseInterestTicks: secs(4),
  /** BIOME_KIT §5: every attack's windup is ≥ 54 ticks with a glint; 2.5 s between attacks. */
  minWindup: 54,
  cooldownTicks: secs(2.5),
  /** BIOME_KIT §5: summons and spawned hazards cap at 3 alive (per summoner). */
  summonCap: 3,
  /** §13.1: the death clip (4 frames); the body lingers this long, unhittable, then goes. */
  deathTicks: 40,
  /** §13.1 base HP by role (× the tier multiplier, `DECK.hpMults`). Minions and hazards: BIOME_KIT §4–§5. */
  hp: { crawler: 20, flitter: 20, ranged: 30, sentinel: 40, warden: 60, brute: 80, elite: 150, minion: 10, hazard: 20 },
  /** Placeholder hurtboxes by size class (px, bottom-centre; §12.7: S ≤ 16, M 24–40, L 48–80, XL ≥ 96). */
  box: {
    S: { x: -7, y: -14, w: 14, h: 14 },
    M: { x: -10, y: -30, w: 20, h: 30 },
    L: { x: -24, y: -44, w: 48, h: 44 },
    XL: { x: -48, y: -64, w: 96, h: 64 },
  },
  /** `ProjectileSpec.gravity` 1 = this (tiles/s²): §13.6, the Lantern Monk's orb arcs at 30. */
  projectileGravity: 30,
} as const;

/** §14.2, the `boss-design` skill: the shared boss state machine (`src/sim/level/boss.ts`). */
export const BOSS = {
  /** The title card ≈ 1.8 s: the boss is inactive (no attacks, no contact damage, unhittable). */
  introTicks: 216,
  /** Every windup is at least this long, with a glint and an audio tell. */
  minWindup: 54,
  /** Default idle gap between attacks (`BossDef.gap` overrides). §14.1: lengthen idles before raising HP. */
  gapTicks: secs(0.6),
  /** Phase change: a 0.6 s invulnerable roar that knocks an adjacent Nil (≤ 3 tiles) back 3 tiles, trauma 0.5. */
  roarTicks: secs(0.6),
  roarReach: 3,
  roarPush: 3,
  roarTrauma: 0.5,
  /** Defeat: 0.5 s at ≈ 30% speed (each sim tick adds 2 ticks of hit-stop: 20 sim ticks = 60 real), then the shatter. */
  defeatTicks: 20,
  defeatSlow: 2,
  shatterTrauma: 0.6,
  /** §14.1, §15: HP by boss id (courts × tier; the Void three and the God fixed). The test boss uses its id's row. */
  hp: { knave: 300, matriarch: 360, sovereign: 420, 'v-bishop': 900, 'v-cultist': 900, 'v-horror': 900, god: 2700 } as Readonly<Record<string, number>>,
} as const;
