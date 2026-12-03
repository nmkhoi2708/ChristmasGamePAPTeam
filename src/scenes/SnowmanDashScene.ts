import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { PLAYER_KEY } from '../gfx/sprites';
import { DUY_KEY, DUY_PORTRAIT } from '../gfx/duy';
import { DUY_STORY } from '../story/duy';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture, outlineCanvas } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'snowman-dash';
const DURATION = 30_000; // ms
/** World speed in px/s: ramps from START to END over the round. */
const SPEED = { start: 460, end: 900 };
/** After a crash you drop to this fraction of full speed, then recover over RECOVER ms. */
const CRASH = { factor: 0.3, recover: 1500, invuln: 1100 };
const JUMP = { ms: 520, height: 110 };
/** Score needed for each grade, lowest first (F is anything below D). Tuned with autopilot runs: a perfect bot scores ~5900, a slower-reacting one 3300-4200. */
export const GRADE_AT = { D: 1200, C: 2200, B: 3300, A: 4500 };

// Layout (screen px)
const TRACK_TOP = 262;
const TRACK_BOTTOM = 508;
const LANES = [326, 404, 482]; // feet y of each lane, back to front
/** White lines between lanes (top edge, two dividers, bottom edge). */
const LANE_EDGES = [TRACK_TOP + 8, 365, 443, TRACK_BOTTOM - 6];
const LANE_SCALE = [3.3, 3.6, 3.9];
const RUNNER_X = 230;
const PICKUPS = {
  cane: { points: 10, tex: 'dash-cane' },
  gift: { points: 30, tex: 'dash-gift' },
  star: { points: 100, tex: 'dash-star' },
} as const;
type PickupKind = keyof typeof PICKUPS;

interface Thing {
  kind: 'small' | 'tall' | PickupKind;
  lane: number;
  x: number; // world-ish screen x, moves left
  air: number; // height above the track (pickups only)
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  done: boolean;
}

/** Snowman Dash: run the stadium track for 30s, switch lanes and hop snowmen, grab points. Crashing slows you down. */
export class SnowmanDashScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private phase: 'countdown' | 'play' | 'over' = 'countdown';
  private endsAt = 0;
  private startedAt = 0;
  private score = 0;
  private crashes = 0;
  private grabbed = 0;
  private streak = 0;
  private mult = 1;
  private lane = 1;
  private laneY = LANES[1];
  private jumpAt = -1e9;
  private crashAt = -1e9;
  private dist = 0;
  private nextSpawn = 0;
  private lastSecond = 0;
  private lastPattern = '';
  private things: Thing[] = [];

  private runner!: Phaser.GameObjects.Sprite;
  private runnerShadow!: Phaser.GameObjects.Image;
  private duy!: Phaser.GameObjects.Sprite;
  private duyShadow!: Phaser.GameObjects.Image;
  private laneLines!: Phaser.GameObjects.TileSprite;
  private stands!: Phaser.GameObjects.TileSprite;
  private infield!: Phaser.GameObjects.TileSprite;
  private scoreText!: Phaser.GameObjects.Text;
  private multText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private speedText!: Phaser.GameObjects.Text;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private swipeFrom: { x: number; y: number } | null = null;

  constructor() {
    super(SCENES.snowmanDash);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    Object.assign(this, {
      phase: 'countdown', score: 0, crashes: 0, grabbed: 0, streak: 0, mult: 1, lane: 1, laneY: LANES[1],
      jumpAt: -1e9, crashAt: -1e9, dist: 0, nextSpawn: 900, lastSecond: 0, lastPattern: '', things: [], swipeFrom: null,
    });
    makeTextures(this);
    const { width } = this.scale;
    this.drawStadium();

    // Duy waits on the infield at the start line, then the track carries him away
    this.duyShadow = this.add.image(RUNNER_X + 150, TRACK_TOP - 4, 'shadow').setScale(3).setDepth(4);
    this.duy = this.add.sprite(RUNNER_X + 150, TRACK_TOP - 2, DUY_KEY, 0).setOrigin(0.5, 1).setScale(3.2).setDepth(5);

    this.runnerShadow = this.add.image(RUNNER_X, this.laneY, 'shadow').setScale(LANE_SCALE[1] * 0.9).setDepth(this.depthFor(1) - 0.5);
    this.runner = this.add.sprite(RUNNER_X, this.laneY, PLAYER_KEY, 6).setOrigin(0.5, 1).setScale(LANE_SCALE[1]).setDepth(this.depthFor(1) + 0.5);
    this.anims.create({ key: 'dash-run', frames: [7, 6, 8, 6].map((frame) => ({ key: PLAYER_KEY, frame })), frameRate: 14, repeat: -1 });

    // HUD: timer bar, score, multiplier, Duy's face + bubble
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.add.rectangle(width / 2, 14, 520, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(70);
    this.timeBar = this.add.rectangle(width / 2 - 256, 18, 512, 14, 0x2ecc71).setOrigin(0, 0).setDepth(71);
    this.timeText = this.add.text(width / 2 + 276, 18, '30.0', hud).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width / 2, 48, '0', { fontFamily: TITLE_FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5, 0).setDepth(70).setShadow(4, 4, C.night, 0, true, true);
    this.multText = this.add.text(width / 2, 96, '', { ...hud, color: '#f2c14e' }).setOrigin(0.5, 0).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 14, `BEST ${loadBest(GAME_ID)}`, hud).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 40, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setDepth(70).setShadow(1, 1, C.night, 0, true, true);
    this.speedText = this.add.text(20, 62, '', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setDepth(70).setShadow(1, 1, C.night, 0, true, true);
    this.add.rectangle(width - 84, 14, 70, 70, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(70);
    this.add.image(width - 83, 15, DUY_PORTRAIT).setOrigin(0).setScale(2.8).setDepth(71);
    const bubbleBg = this.add.rectangle(0, 0, 200, 36, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(0, 0, 0, 0, 14, 8, 0, 16, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
    this.bubble = this.add.container(width - 100, 49, [bubbleBg, tail, this.bubbleText]).setDepth(72).setAlpha(0);
    this.add.text(width / 2, 528, 'Up/Down: switch lane    Space: jump small snowmen    Tall ones: go round!', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(30).setShadow(1, 1, C.night, 0, true, true);

    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => {
      if (e.repeat || this.phase !== 'play') return;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') this.switchLane(-1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.switchLane(1);
      else if (e.code === 'Space') this.jump();
    });
    kb.addCapture('UP,DOWN,SPACE');
    kb.on('keydown-ESC', () => this.backToHub());
    // touch: swipe up/down to switch lane, tap to jump
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.swipeFrom = { x: p.x, y: p.y }; });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.swipeFrom || this.phase !== 'play') return;
      const dy = p.y - this.swipeFrom.y;
      this.swipeFrom = null;
      if (Math.abs(dy) > 30) this.switchLane(dy < 0 ? -1 : 1);
      else this.jump();
    });

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width, height } = this.scale;
    const steps = ['3', '2', '1', 'GO!'];
    this.say('On your marks...', 1800);
    this.time.addEvent({ delay: 140, repeat: 18, callback: () => this.duy.setFrame(this.duy.frame.name === '1' ? 2 : 1) });
    steps.forEach((s, i) => this.time.delayedCall(500 + i * 650, () => {
      const go = i === steps.length - 1;
      sfx.countdown(go);
      const t = this.add.text(width / 2, height / 2 - 70, s, { fontFamily: TITLE_FONT, fontSize: go ? '64px' : '56px', color: go ? '#f2c14e' : '#ffffff' })
        .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true).setScale(1.6);
      this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 420, duration: 200, onComplete: () => t.destroy() });
      if (go) {
        this.phase = 'play';
        this.startedAt = this.time.now;
        this.endsAt = this.time.now + DURATION;
        this.runner.play('dash-run');
        this.duy.setFrame(0);
      }
    }));
  }

  update(_t: number, dtMs: number): void {
    if (this.phase !== 'play') return;
    const now = this.time.now;
    const dt = Math.min(dtMs, 50) / 1000;
    const left = Math.max(0, this.endsAt - now);

    // speed: ramps over the round, knocked down by a crash and recovering
    const ramp = (SPEED.start + (SPEED.end - SPEED.start) * Math.min(1, (now - this.startedAt) / DURATION)) * (this.lv2 ? 1.2 : 1);
    const since = now - this.crashAt;
    const factor = since < CRASH.recover ? CRASH.factor + (1 - CRASH.factor) * (since / CRASH.recover) ** 1.5 : 1;
    const speed = ramp * factor;
    const dx = speed * dt;
    this.dist += dx;
    this.runner.anims.timeScale = 0.6 + speed / 600;
    this.speedText.setText(`${Math.round(speed / 20)} km/h`).setColor(factor < 1 ? '#ff8f8f' : '#ffffff');

    // scrolling backdrop
    this.laneLines.tilePositionX += dx;
    this.infield.tilePositionX += dx;
    this.stands.tilePositionX += dx * 0.35;
    this.duy.x -= dx; this.duyShadow.x -= dx;

    // runner: lane glide + jump arc
    const air = this.airHeight();
    this.runner.y = this.laneY - air;
    this.runnerShadow.y = this.laneY;
    this.runnerShadow.setScale((LANE_SCALE[this.lane] * 0.9) * (1 - air / (JUMP.height * 2.2)));
    this.runner.setAlpha(since < CRASH.invuln && Math.floor(since / 80) % 2 ? 0.35 : 1);

    // spawn by distance, so a slow runner meets fewer points
    while (this.dist >= this.nextSpawn) this.spawnPattern();

    for (const t of this.things) {
      t.x -= dx;
      t.sprite.x = t.x; t.shadow.x = t.x;
      if (t.kind === 'star' || t.kind === 'gift' || t.kind === 'cane') t.sprite.y = LANES[t.lane] - t.air - 4 + Math.sin(now / 160 + t.x / 50) * 4;
      if (!t.done && t.lane === this.lane && Math.abs(t.x - RUNNER_X) < (t.kind === 'small' || t.kind === 'tall' ? 34 : 38)) this.touch(t, air);
      if (t.x < -80) { t.sprite.destroy(); t.shadow.destroy(); t.done = true; }
    }
    this.things = this.things.filter((t) => t.x >= -80);

    // timer
    this.timeText.setText((left / 1000).toFixed(1));
    this.timeBar.setSize(512 * (left / DURATION), 14);
    this.timeBar.setFillStyle(left < 5000 ? 0xd23b3b : left < 12000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec !== this.lastSecond) {
      if (sec === 5) this.say(DUY_STORY.lastSeconds, 1400);
      if (sec <= 3 && left > 0) sfx.tick();
    }
    this.lastSecond = sec;
    if (left <= 0) this.finish();
  }

  private airHeight(): number {
    const p = (this.time.now - this.jumpAt) / JUMP.ms;
    return p >= 0 && p < 1 ? Math.sin(p * Math.PI) * JUMP.height : 0;
  }

  private switchLane(d: -1 | 1): void {
    const to = Phaser.Math.Clamp(this.lane + d, 0, 2);
    if (to === this.lane) return;
    this.lane = to;
    sfx.dashStep();
    this.tweens.killTweensOf(this);
    this.tweens.add({ targets: this, laneY: LANES[to], duration: 90, ease: 'Quad.easeOut' });
    this.runner.setScale(LANE_SCALE[to]).setDepth(this.depthFor(to) + 0.5);
    this.runnerShadow.setDepth(this.depthFor(to) - 0.5);
  }

  private jump(): void {
    if (this.airHeight() > 0) return;
    this.jumpAt = this.time.now;
    sfx.dashJump();
  }

  private touch(t: Thing, air: number): void {
    if (t.kind === 'small' || t.kind === 'tall') {
      if (t.kind === 'small' && air > 46) return; // cleared it
      if (this.time.now - this.crashAt < CRASH.invuln) return;
      t.done = true;
      this.crash(t);
      return;
    }
    // pickups: stars float high and need a jump, the rest are grabbed on the ground or mid-hop
    if (t.kind === 'star' ? air < 50 : air > 80) return;
    t.done = true;
    const pts = PICKUPS[t.kind].points * this.mult;
    this.score += pts;
    this.grabbed++;
    this.streak++;
    if (this.streak % 12 === 0 && this.mult < 4) {
      this.mult++;
      sfx.combo(this.mult);
      this.say(Phaser.Utils.Array.GetRandom(DUY_STORY.combo), 900);
    }
    if (t.kind === 'star') sfx.matcha(); else if (t.kind === 'gift') sfx.good(); else sfx.dashCoin(this.streak);
    const pop = this.add.text(t.x, t.sprite.y - 30, `+${pts}`, { fontFamily: TITLE_FONT, fontSize: t.kind === 'cane' ? '16px' : '24px', color: t.kind === 'star' ? '#f2c14e' : '#ffffff' })
      .setOrigin(0.5).setDepth(80).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: pop, y: pop.y - 40, alpha: 0, duration: 500, onComplete: () => pop.destroy() });
    this.tweens.add({ targets: t.sprite, scale: t.sprite.scale * 1.6, alpha: 0, duration: 140, onComplete: () => t.sprite.setVisible(false) });
    t.shadow.setVisible(false);
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.15);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 100 });
    this.multText.setText(this.mult > 1 ? `x${this.mult} STREAK` : '');
  }

  private crash(t: Thing): void {
    this.crashAt = this.time.now;
    this.crashes++;
    this.streak = 0;
    this.mult = 1;
    this.multText.setText('');
    sfx.dashCrash();
    this.cameras.main.shake(160, 0.008);
    this.say(Phaser.Utils.Array.GetRandom(DUY_STORY.hit), 900);
    // the snowman bursts into snow
    t.sprite.setVisible(false); t.shadow.setVisible(false);
    for (let i = 0; i < 18; i++) {
      const f = this.add.image(t.x, t.sprite.y - 40, 'snowflake').setScale(Phaser.Math.Between(3, 6)).setDepth(t.sprite.depth + 1);
      this.tweens.add({
        targets: f, x: t.x + Phaser.Math.Between(-30, 160), y: f.y + Phaser.Math.Between(-90, 50), alpha: 0,
        duration: Phaser.Math.Between(350, 650), ease: 'Cubic.easeOut', onComplete: () => f.destroy(),
      });
    }
    const hat = t.kind === 'tall' ? this.add.image(t.x, t.sprite.y - 110, 'dash-hat').setScale(3.4).setDepth(t.sprite.depth + 1) : null;
    if (hat) this.tweens.add({ targets: hat, x: hat.x + 120, y: hat.y - 70, angle: 260, alpha: 0, duration: 650, onComplete: () => hat.destroy() });
    this.runner.setAngle(-12);
    this.tweens.add({ targets: this.runner, angle: 0, duration: 400, ease: 'Back.easeOut' });
  }

  /**
   * Lays out the next stretch of track. Never blocks all three lanes at once.
   * Gaps shrink as speed rises, so it gets harder.
   */
  private spawnPattern(): void {
    const elapsed = this.phase === 'play' ? (this.time.now - this.startedAt) / DURATION : 0;
    const x = this.scale.width + 80;
    const r = Math.random();
    const free = Phaser.Math.Between(0, 2);
    const others = [0, 1, 2].filter((l) => l !== free);
    let pattern: string;
    if (r < 0.28) {
      // one snowman in a lane, trail of canes in the free one
      pattern = 'single';
      this.addThing(Math.random() < 0.55 ? 'small' : 'tall', Phaser.Utils.Array.GetRandom(others), x, 0);
      this.trail(free, x - 120, 5);
    } else if (r < 0.48 && elapsed > 0.12) {
      // wall of two: tall + small, the free lane has a gift
      pattern = 'wall';
      const [a, b] = Phaser.Utils.Array.Shuffle([...others]);
      this.addThing('tall', a, x, 0);
      this.addThing(Math.random() < 0.5 ? 'small' : 'tall', b, x, 0);
      this.addThing('gift', free, x, 0);
    } else if (r < 0.64) {
      // small snowman with a gold star floating over it: jump for it
      pattern = 'star';
      const l = Phaser.Math.Between(0, 2);
      this.addThing('small', l, x, 0);
      this.addThing(Math.random() < 0.6 ? 'star' : 'gift', l, x, 78);
      this.trail(l, x - 220, 2);
      this.trail(l, x + 110, 2);
      if (this.lastPattern !== 'star' && Math.random() < 0.4) this.say(DUY_STORY.star, 900);
    } else if (r < 0.82) {
      // slalom: snowmen in alternating lanes with canes weaving between
      pattern = 'slalom';
      const a = Phaser.Utils.Array.GetRandom(others);
      this.addThing('tall', a, x, 0);
      this.trail(free, x - 60, 3);
      this.addThing('small', free, x + 300, 0);
      this.trail(a, x + 240, 3);
    } else {
      // breather: a long cane run with a gift on the end
      pattern = 'trail';
      this.trail(free, x, 7);
      this.addThing('gift', free, x + 7 * 62, 0);
    }
    this.lastPattern = pattern;
    // distance until the next pattern: shorter gaps later on
    const gap = (Phaser.Math.Linear(600, 470, elapsed) + Phaser.Math.Between(0, 90)) * (this.lv2 ? 0.85 : 1);
    this.nextSpawn += pattern === 'slalom' || pattern === 'trail' ? gap + 300 : gap;
  }

  private trail(lane: number, x: number, n: number): void {
    for (let i = 0; i < n; i++) this.addThing('cane', lane, x + i * 62, 0);
  }

  addThing(kind: Thing['kind'], lane: number, x: number, air: number): void {
    const s = LANE_SCALE[lane];
    const isOb = kind === 'small' || kind === 'tall';
    const tex = isOb ? (kind === 'small' ? 'dash-snow-small' : 'dash-snow-tall') : PICKUPS[kind].tex;
    const sprite = this.add.image(x, LANES[lane] - air, tex).setOrigin(0.5, 1).setScale(isOb ? s : s * 0.9).setDepth(this.depthFor(lane) + (isOb ? 0.2 : 0.1));
    const shadow = this.add.image(x, LANES[lane], 'shadow').setScale(isOb ? s * 1.0 : s * 0.5).setDepth(this.depthFor(lane) - 0.6).setAlpha(isOb ? 1 : 0.7);
    this.things.push({ kind, lane, x, air, sprite, shadow, done: false });
  }

  private depthFor(lane: number): number {
    return 10 + lane * 5;
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.timeText.setText('0.0');
    this.timeBar.setSize(0, 14);
    this.runner.stop().setFrame(6).setAlpha(1);
    const { width, height } = this.scale;
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const g = gradeFor(this.score);
    const verdict = DUY_STORY.grades.find((x) => x.grade === g)!;

    const done = this.add.text(width / 2, height / 2 - 70, 'FINISH!', { fontFamily: TITLE_FONT, fontSize: '48px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true);

    this.time.delayedCall(900, () => {
      done.destroy();
      if (g === 'F') sfx.sad(); else sfx.fanfare();
      const pw = 640, ph = 320, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(90);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(91);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' }).setDepth(92);

      txt(x0 + 24, y0 + 24, 'SNOWMAN DASH', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + 24, y0 + 66, `Score: ${this.score}`, 26);
      txt(x0 + 24, y0 + 102, `Points grabbed: ${this.grabbed}   Crashes: ${this.crashes}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 130, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
      txt(x0 + 24, y0 + 162, verdict.title, 22, '#9be37a');
      // the big letter grade
      const gc = { A: '#f2c14e', B: '#9be37a', C: '#7fc8f8', D: '#f0a35e', F: '#ff6b6b' }[g];
      const gx = x0 + pw - 170, gy = y0 + 22;
      this.add.rectangle(gx, gy, 150, 150, 0x1e3a66).setOrigin(0).setStrokeStyle(3, 0xffffff).setDepth(92);
      const letter = this.add.text(gx + 75, gy + 80, g, { fontFamily: TITLE_FONT, fontSize: '96px', color: gc })
        .setOrigin(0.5).setDepth(93).setShadow(5, 5, C.night, 0, true, true).setScale(2.5).setAlpha(0);
      this.tweens.add({ targets: letter, scale: 1, alpha: 1, delay: 250, duration: 300, ease: 'Back.easeOut', onStart: () => sfx.clank() });
      this.add.text(gx + 75, gy + 10, 'GRADE', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#dbe9f7' }).setOrigin(0.5, 0).setDepth(93);
      this.add.rectangle(x0 + 24, y0 + 200, 50, 50, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(92);
      this.add.image(x0 + 25, y0 + 201, DUY_PORTRAIT).setOrigin(0).setScale(2).setDepth(93);
      txt(x0 + 86, y0 + 204, `${DUY_STORY.name}: "${verdict.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 110);
      txt(x0 + 24, y0 + ph - 36, 'Enter: back to campus     R: run it back', 16, '#f2c14e');

      openPackIfEarned(this, () => {
        const kb = this.input.keyboard!;
        kb.once('keydown-ENTER', () => this.backToHub());
        kb.once('keydown-R', () => this.scene.restart());
        this.input.removeAllListeners('pointerup');
        this.input.once('pointerup', () => this.backToHub());
      });
    });
  }

  private backToHub(): void {
    this.phase = 'over';
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    const w = Math.max(100, this.bubbleText.width + 24);
    bg.setSize(w, this.bubbleText.height + 14).setOrigin(0.5);
    // bubble sits left of Duy's portrait, tail pointing at him
    this.bubbleText.setX(-w / 2);
    bg.setX(-w / 2);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setPosition(1, -8);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** The VinUni stadium on a snowy afternoon: grandstand behind, red track with 3 lanes, snowy infield. */
  private drawStadium(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    const sky = [0x8fb8de, 0x9cc3e4, 0xaacdea, 0xb8d6ee, 0xc6dff2];
    sky.forEach((c, i) => g.fillStyle(c).fillRect(0, i * 26, width, 26));
    g.fillStyle(0xc6dff2).fillRect(0, 130, width, 40);
    // far city: VinUni tower silhouettes
    const rnd = new Phaser.Math.RandomDataGenerator(['snowman-dash']);
    for (let x = 0; x < width; x += rnd.between(40, 80)) {
      const h = rnd.between(20, 70);
      g.fillStyle(0xa9c3dc).fillRect(x, 150 - h, rnd.between(26, 50), h + 20);
    }
    // grandstand (tiles horizontally, scrolls slow)
    this.stands = this.add.tileSprite(0, 100, width, 140, 'dash-stands').setOrigin(0).setDepth(1);
    // snowy infield strip above the track
    this.infield = this.add.tileSprite(0, 222, width, 44, 'dash-infield').setOrigin(0).setDepth(2);
    // track
    const track = this.add.graphics().setDepth(3);
    track.fillStyle(0xc4523f).fillRect(0, TRACK_TOP, width, TRACK_BOTTOM - TRACK_TOP);
    track.fillStyle(0xb84a38).fillRect(0, LANE_EDGES[1], width, LANE_EDGES[2] - LANE_EDGES[1]);
    // snow drifting onto the track edges
    track.fillStyle(0xffffff).fillRect(0, TRACK_TOP, width, 4);
    this.laneLines = this.add.tileSprite(0, TRACK_TOP, width, TRACK_BOTTOM - TRACK_TOP, 'dash-lanes').setOrigin(0).setDepth(3.5);
    // snowy bank in front
    track.fillStyle(0xe8f1fb).fillRect(0, TRACK_BOTTOM, width, height - TRACK_BOTTOM);
    track.fillStyle(0xffffff).fillRect(0, TRACK_BOTTOM, width, 4);
    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width * 1.4 }, lifespan: 6000, speedY: { min: 40, max: 80 }, speedX: { min: -140, max: -60 },
      scale: { min: 1, max: 3 }, alpha: { min: 0.5, max: 1 }, frequency: 60,
    }).setDepth(40);
  }
}

export function gradeFor(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score >= GRADE_AT.A) return 'A';
  if (score >= GRADE_AT.B) return 'B';
  if (score >= GRADE_AT.C) return 'C';
  if (score >= GRADE_AT.D) return 'D';
  return 'F';
}

/** Snowmen, pickups, grandstand and lane-marking textures. */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('dash-snow-small')) return;
  const snowBall = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r + r * 0.6) continue;
      c.fillStyle = i > r * 0.35 || j > r * 0.5 ? '#b9cde3' : i < -r * 0.3 && j < -r * 0.3 ? '#ffffff' : '#e8f1fb';
      c.fillRect(x + i, y + j, 1, 1);
    }
  };
  const face = (c: CanvasRenderingContext2D, x: number, y: number) => {
    c.fillStyle = '#2b1b3d'; c.fillRect(x - 3, y - 1, 2, 2); c.fillRect(x + 2, y - 1, 2, 2);
    c.fillStyle = '#f08a2a'; c.fillRect(x, y + 1, 4, 2); c.fillStyle = '#c4621a'; c.fillRect(x + 3, y + 2, 1, 1);
  };
  // small: two balls + scarf, about knee-to-chest height
  makeCanvasTexture(scene, 'dash-snow-small', 18, 18, (c) => {
    snowBall(c, 9, 12, 5); snowBall(c, 9, 5, 4);
    face(c, 9, 4);
    c.fillStyle = '#d23b3b'; c.fillRect(5, 8, 9, 2); c.fillRect(11, 9, 2, 4);
    outlineCanvas(c, 18, 18);
  });
  // tall: three balls, stick arms up, top hat: taller than you, can't be jumped
  makeCanvasTexture(scene, 'dash-snow-tall', 24, 36, (c) => {
    snowBall(c, 12, 29, 6); snowBall(c, 12, 19, 5); snowBall(c, 12, 11, 4);
    face(c, 12, 10);
    c.fillStyle = '#2b1b3d';
    for (const [x, y] of [[13, 21], [13, 25]]) c.fillRect(x - 2, y, 2, 2);
    c.fillStyle = '#6b4329';
    for (let i = 0; i < 5; i++) { c.fillRect(6 - i, 18 - i, 1, 1); c.fillRect(17 + i, 18 - i, 1, 1); }
    c.fillStyle = '#2f8f4e'; c.fillRect(7, 14, 10, 2); c.fillRect(14, 15, 2, 4);
    c.fillStyle = '#26252e'; c.fillRect(6, 6, 12, 2); c.fillRect(8, 0, 8, 6);
    c.fillStyle = '#d23b3b'; c.fillRect(8, 4, 8, 1);
    outlineCanvas(c, 24, 36);
  });
  makeCanvasTexture(scene, 'dash-hat', 12, 8, (c) => {
    c.fillStyle = '#26252e'; c.fillRect(0, 6, 12, 2); c.fillRect(2, 0, 8, 6);
    c.fillStyle = '#d23b3b'; c.fillRect(2, 4, 8, 1);
  });
  // candy cane
  makeCanvasTexture(scene, 'dash-cane', 10, 14, (c) => {
    const px: [number, number][] = [[3, 2], [4, 1], [5, 1], [6, 1], [7, 2], [7, 3], [3, 3], [3, 4], [3, 5], [3, 6], [3, 7], [3, 8], [3, 9], [3, 10], [3, 11], [3, 12]];
    px.forEach(([x, y], i) => { c.fillStyle = (i >> 1) % 2 ? '#d23b3b' : '#ffffff'; c.fillRect(x, y, 2, 1); });
    c.fillStyle = '#ffffff'; c.fillRect(7, 4, 1, 1);
    outlineCanvas(c, 10, 14);
  });
  makeCanvasTexture(scene, 'dash-gift', 12, 13, (c) => {
    c.fillStyle = '#2f8f4e'; c.fillRect(1, 3, 10, 9);
    c.fillStyle = '#1f6b3a'; c.fillRect(9, 3, 2, 9); c.fillRect(1, 11, 10, 1);
    c.fillStyle = '#f2c14e'; c.fillRect(5, 3, 2, 9); c.fillRect(1, 6, 10, 2); c.fillRect(3, 1, 2, 2); c.fillRect(7, 1, 2, 2);
    outlineCanvas(c, 12, 13);
  });
  makeCanvasTexture(scene, 'dash-star', 13, 13, (c) => {
    c.fillStyle = '#f2c14e';
    c.fillRect(6, 0, 1, 13); c.fillRect(5, 2, 3, 9); c.fillRect(0, 4, 13, 2); c.fillRect(2, 6, 9, 2); c.fillRect(3, 8, 3, 2); c.fillRect(7, 8, 3, 2);
    c.fillRect(2, 10, 2, 2); c.fillRect(9, 10, 2, 2);
    c.fillStyle = '#fff3c2'; c.fillRect(5, 4, 2, 2);
    c.fillStyle = '#c99526'; c.fillRect(7, 7, 2, 2);
    outlineCanvas(c, 13, 13);
  });
  // grandstand: a 240px-wide repeating slice of seats, snowy roof, crowd specks and floodlights
  makeCanvasTexture(scene, 'dash-stands', 240, 140, (c) => {
    c.fillStyle = '#5a6b8a'; c.fillRect(0, 20, 240, 120);
    c.fillStyle = '#e8f1fb'; c.fillRect(0, 12, 240, 10);
    c.fillStyle = '#ffffff'; c.fillRect(0, 12, 240, 3);
    c.fillStyle = '#44526e'; c.fillRect(0, 22, 240, 6);
    const seat = ['#2f6fb8', '#3a80cc', '#d23b3b'];
    let s = 7;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let row = 0; row < 9; row++) {
      const y = 32 + row * 11;
      c.fillStyle = '#3d4a66'; c.fillRect(0, y + 7, 240, 4);
      for (let x = 2; x < 240; x += 8) {
        c.fillStyle = row === 4 ? seat[2] : seat[(x / 8 + row) % 2];
        c.fillRect(x, y, 6, 7);
        if (r() < 0.35) { // fans in hats
          c.fillStyle = ['#ffcfa3', '#e6ae84', '#f2c49b'][Math.floor(r() * 3)]; c.fillRect(x + 1, y - 2, 4, 4);
          c.fillStyle = ['#d23b3b', '#2f8f4e', '#f2c14e', '#ffffff'][Math.floor(r() * 4)]; c.fillRect(x + 1, y - 3, 4, 2);
        }
      }
    }
    // banner on the stand front
    c.fillStyle = '#1f2440'; c.fillRect(60, 126, 120, 14);
    c.fillStyle = '#e8433a'; c.fillRect(70, 130, 22, 6);
    c.fillStyle = '#f4f4f8'; c.fillRect(96, 130, 74, 6);
    // floodlight
    c.fillStyle = '#3d4a66'; c.fillRect(210, 0, 4, 22);
    c.fillStyle = '#fff3c2'; c.fillRect(202, 0, 20, 8);
    c.fillStyle = '#d8dee8'; c.fillRect(202, 8, 20, 2);
  });
  makeCanvasTexture(scene, 'dash-infield', 160, 44, (c) => {
    c.fillStyle = '#e8f1fb'; c.fillRect(0, 0, 160, 44);
    c.fillStyle = '#d1e0f0'; c.fillRect(10, 30, 36, 4); c.fillRect(90, 14, 28, 4); c.fillRect(130, 34, 20, 4);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 160, 3);
    // little pine poking out of the snow
    c.fillStyle = '#1f6b3a'; c.fillRect(60, 8, 8, 4); c.fillRect(58, 12, 12, 4); c.fillRect(56, 16, 16, 4);
    c.fillStyle = '#ffffff'; c.fillRect(60, 8, 8, 2);
    c.fillStyle = '#6b4329'; c.fillRect(62, 20, 4, 4);
  });
  // white lane lines + dashed markings every 120px
  const LH = TRACK_BOTTOM - TRACK_TOP;
  makeCanvasTexture(scene, 'dash-lanes', 120, LH, (c) => {
    c.fillStyle = '#ffffff';
    for (const y of LANE_EDGES) c.fillRect(0, y - TRACK_TOP - 1, 120, 3);
    // little dash marks so the speed reads even on an empty lane
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 3; i++) c.fillRect(30, (LANE_EDGES[i] + LANE_EDGES[i + 1]) / 2 - TRACK_TOP, 18, 2);
  });
}

