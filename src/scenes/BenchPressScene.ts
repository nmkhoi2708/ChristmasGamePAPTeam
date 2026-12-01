import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { JIMMY_KEY, JIMMY_PORTRAIT } from '../gfx/jimmy';
import { JIMMY_STORY } from '../story/jimmy';
import { sfx } from '../audio/sfx';
import { CHIBI_W, LOOKS, drawChibi } from '../gfx/chibi';
import { makeCanvasTexture } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';

const GAME_ID = 'bench-press';
const REPS = 10;
const MAX_FAILS = 3;

type Grade = 'excellent' | 'good' | 'normal' | 'bad';
const POINTS: Record<Grade, number> = { excellent: 100, good: 60, normal: 30, bad: 0 };
const ZONE_COLORS: Record<Grade, number> = { bad: 0xc0392b, normal: 0xf1c40f, good: 0x2ecc71, excellent: 0xf2c14e };
const GRADE_TEXT: Record<Grade, string> = { excellent: 'EXCELLENT!', good: 'GOOD', normal: 'NORMAL', bad: 'BAD...' };

// Timing bar
const BAR_X = 100;
const BAR_W = 760;
const BAR_Y = 448;
const BAR_H = 34;

// Lifter geometry (screen px)
// Front view from the foot of the bench: the lifter's face at the far end, the bar across the screen.
const FLOOR_Y = 250; // where the back wall meets the floor
const CX = 480; // centre line of the bench
const LIFTER = { y: 196, scale: 6 }; // top of the lying chibi (head and torso; legs hidden by the bench)
const SHOULDER_DX = 34; // shoulders at CX +- this
const SHOULDER_Y = 318;
const HAND_DX = 128; // grip width from the centre
const BAR_HALF = 236; // half the bar length
const BAR_PX = CX;
const BAR_LOW = 312; // touching the chest
const BAR_HIGH = 206; // arms locked out
const ARM = 72; // upper arm and forearm length

/** Difficulty for rep `i` (0-based): faster pointer, narrower zones. */
function repTuning(i: number) {
  const t = i / (REPS - 1);
  const L = Phaser.Math.Linear;
  return {
    speed: L(430, 920, t), // px per second
    normal: L(300, 200, t),
    good: L(150, 88, t),
    excellent: L(56, 22, t),
    kg: Math.round(L(60, 140, t) / 5) * 5,
  };
}

/** Bench press: stop the sweeping pointer in the best zone, 10 reps, 3 fails and you're out. */
export class BenchPressScene extends Phaser.Scene {
  private rep = 0;
  private score = 0;
  private fails = 0;
  private streak = 0;
  private phase: 'intro' | 'lower' | 'aim' | 'lift' | 'over' = 'intro';

  // current rep
  private center = 0;
  private widths = { normal: 0, good: 0, excellent: 0 };
  private excellentMode: 'base' | 'wide' | 'gone' = 'base';
  private pointerX = 0;
  private pointerDir = 1;
  private speed = 0;
  private kitkatTimers: Phaser.Time.TimerEvent[] = [];
  private kitkats: Phaser.GameObjects.Image[] = [];

  // drawing
  private barY = BAR_HIGH;
  private lifter!: Phaser.GameObjects.Graphics;
  private zones!: Phaser.GameObjects.Graphics;
  private pointer!: Phaser.GameObjects.Container;
  private presents: Phaser.GameObjects.Image[] = [];
  private jimmy!: Phaser.GameObjects.Image;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private repText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private failText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private excellentTag!: Phaser.GameObjects.Text;
  private lastTick = 0;

  constructor() {
    super(SCENES.benchPress);
  }

  create(): void {
    this.rep = 0;
    this.score = 0;
    this.fails = 0;
    this.streak = 0;
    this.phase = 'intro';
    this.kitkats = [];
    this.kitkatTimers = [];
    this.barY = BAR_HIGH;
    makeTextures(this);

    const { width } = this.scale;
    this.drawGym();

    // Jimmy spots from behind the head
    this.add.image(CX, FLOOR_Y + 8, 'shadow').setScale(7).setDepth(4);
    this.jimmy = this.add.image(CX, FLOOR_Y + 10, JIMMY_KEY, 0).setOrigin(0.5, 1).setScale(5).setDepth(5);
    this.drawBench();
    this.add.image(CX, LIFTER.y, 'lifter').setOrigin(0.5, 0).setScale(LIFTER.scale).setDepth(19);
    this.lifter = this.add.graphics().setDepth(20);
    this.presents = [-1, 1].map((side) => this.add.image(CX + side * (BAR_HALF - 34), this.barY, 'present-plate-0').setScale(4).setDepth(22));

    // speech bubble over Jimmy
    const bubbleBg = this.add.rectangle(0, 0, 250, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-60, 24, 0, 0, 16, 0, -10, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 236 } }).setOrigin(0.5);
    this.bubble = this.add.container(CX + 190, 130, [bubbleBg, tail, this.bubbleText]).setDepth(60).setAlpha(0);

    // timing bar
    this.add.rectangle(BAR_X - 8, BAR_Y - 8, BAR_W + 16, BAR_H + 16, 0x0b1626).setOrigin(0).setStrokeStyle(3, 0xffffff).setDepth(30);
    this.zones = this.add.graphics().setDepth(31);
    const ptrLine = this.add.rectangle(0, BAR_H / 2, 4, BAR_H + 18, 0xffffff).setStrokeStyle(1, 0x0b1626);
    const ptrHead = this.add.triangle(0, -14, -9, 0, 9, 0, 0, 12, 0xffffff).setStrokeStyle(2, 0x0b1626);
    this.pointer = this.add.container(BAR_X, BAR_Y, [ptrLine, ptrHead]).setDepth(33);
    this.excellentTag = this.add.text(0, BAR_Y + BAR_H + 14, '', { fontFamily: FONT, fontSize: '14px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(33);
    // tap the bar to press (touch screens)
    this.add.zone(BAR_X - 8, BAR_Y - 30, BAR_W + 16, BAR_H + 60).setOrigin(0).setInteractive().on('pointerdown', () => this.press());

    const legend = [['BAD', 'bad'], ['NORMAL', 'normal'], ['GOOD', 'good'], ['EXCELLENT', 'excellent']] as const;
    legend.forEach(([label, g], i) => {
      const x = BAR_X + i * 150;
      this.add.rectangle(x, 410, 14, 14, ZONE_COLORS[g]).setOrigin(0, 0.5).setStrokeStyle(1, 0xffffff).setDepth(30);
      this.add.text(x + 20, 410, label, { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0, 0.5).setDepth(30);
    });
    this.add.text(this.scale.width / 2, 516, 'SPACE to press  ·  click the matcha KitKat, dodge the chocolate ones', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' })
      .setOrigin(0.5).setDepth(30);

    // HUD
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.repText = this.add.text(20, 14, '', hud).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width / 2, 14, 'SCORE 0', hud).setOrigin(0.5, 0).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.failText = this.add.text(width - 20, 14, '', hud).setOrigin(1, 0).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.comboText = this.add.text(width / 2, 44, '', { ...hud, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5, 0).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 40, `PR ${loadBest(GAME_ID)} · Esc to leave`, { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setDepth(70);
    this.updateHud();

    const kb = this.input.keyboard!;
    kb.on('keydown-SPACE', () => this.press());
    kb.on('keydown-ESC', () => this.backToHub());

    this.drawLifter();
    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.say(JIMMY_STORY.reactions.excellent[0], 1400);
    this.time.delayedCall(900, () => this.startRep());
  }

  // ---- rep flow ------------------------------------------------------------------------
  private startRep(): void {
    if (this.phase === 'over') return;
    const tune = repTuning(this.rep);
    this.speed = tune.speed;
    this.widths = { normal: tune.normal, good: tune.good, excellent: tune.excellent };
    this.excellentMode = 'base';
    this.center = Phaser.Math.FloatBetween(tune.normal / 2 + 6, BAR_W - tune.normal / 2 - 6);
    this.pointerDir = Phaser.Math.RND.pick([1, -1]);
    this.pointerX = this.pointerDir > 0 ? 0 : BAR_W;
    this.presents.forEach((p) => p.setTexture(`present-plate-${this.rep % 3}`));
    this.updateHud();
    this.drawZones();
    this.pointer.setPosition(BAR_X + this.pointerX, BAR_Y);
    sfx.repStart();

    // unrack and lower to the chest, then aim
    this.phase = 'lower';
    this.tweens.add({
      targets: this, barY: BAR_LOW, duration: 520, ease: 'Sine.easeInOut',
      onComplete: () => {
        this.phase = 'aim';
        this.dropKitkats();
      },
    });
  }

  private press(): void {
    sfx.unlock();
    if (this.phase !== 'aim') return;
    this.phase = 'lift';
    this.clearKitkats();

    const grade = this.grade(this.pointerX);
    if (grade === 'excellent') this.streak++;
    else this.streak = 0;
    const mult = grade === 'excellent' ? Math.min(3, 1 + 0.5 * (this.streak - 1)) : 1;
    const pts = Math.round(POINTS[grade] * mult);
    this.score += pts;
    if (grade === 'bad') this.fails++;

    this.popGrade(grade, pts, mult);
    this.say(Phaser.Math.RND.pick(JIMMY_STORY.reactions[grade]));
    this.updateHud();
    this.animateLift(grade);
  }

  private grade(x: number): Grade {
    const d = Math.abs(x - this.center);
    const e = this.excellentWidth();
    if (e > 0 && d <= e / 2) return 'excellent';
    if (d <= this.widths.good / 2) return 'good';
    if (d <= this.widths.normal / 2) return 'normal';
    return 'bad';
  }

  private excellentWidth(): number {
    if (this.excellentMode === 'gone') return 0;
    if (this.excellentMode === 'wide') return Math.min(this.widths.excellent * 1.9, this.widths.good - 12);
    return this.widths.excellent;
  }

  private animateLift(grade: Grade): void {
    const next = () => {
      this.rep++;
      if (this.fails >= MAX_FAILS || this.rep >= REPS) this.time.delayedCall(450, () => this.finish());
      else this.time.delayedCall(350, () => this.startRep());
    };
    if (grade === 'bad') {
      sfx.bad();
      // stalls half way, shakes, Jimmy grabs it and racks it
      this.tweens.add({ targets: this, barY: BAR_LOW - 30, duration: 500, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: this.presents, angle: { from: -6, to: 6 }, yoyo: true, repeat: 4, duration: 60, delay: 300, onComplete: () => this.presents.forEach((p) => p.setAngle(0)) });
      this.jimmy.setFrame(1);
      this.tweens.add({ targets: this.jimmy, y: this.jimmy.y + 18, scale: 5.3, duration: 300, delay: 450, yoyo: true, hold: 500 });
      this.tweens.add({ targets: this, barY: BAR_HIGH, duration: 500, delay: 800, ease: 'Sine.easeInOut', onComplete: () => { this.jimmy.setFrame(0); next(); } });
      this.cameras.main.shake(180, 0.006);
      return;
    }
    const dur = { excellent: 260, good: 420, normal: 760 }[grade];
    this.tweens.add({
      targets: this, barY: BAR_HIGH, duration: dur, ease: grade === 'normal' ? 'Sine.easeInOut' : 'Cubic.easeOut',
      onComplete: () => {
        sfx.clank();
        if (grade === 'excellent') {
          sfx.excellent();
          if (this.streak > 1) sfx.combo(this.streak);
          this.snowBurst();
          this.jimmy.setFrame(1);
          this.time.delayedCall(600, () => this.jimmy.setFrame(0));
          this.cameras.main.shake(90, 0.004);
        } else if (grade === 'good') sfx.good();
        else sfx.normal();
        this.time.delayedCall(250, next);
      },
    });
    if (grade === 'normal') {
      this.tweens.add({ targets: this.presents, angle: { from: -3, to: 3 }, yoyo: true, repeat: 3, duration: 90, onComplete: () => this.presents.forEach((p) => p.setAngle(0)) });
    }
  }

  // ---- KitKats -------------------------------------------------------------------------
  private dropKitkats(): void {
    const kinds = Phaser.Utils.Array.Shuffle(['matcha', 'choco', 'choco'] as const);
    // spread over the first ~1.6 s of the rep, at least 300 ms apart
    let t = Phaser.Math.Between(80, 300);
    kinds.forEach((kind) => {
      this.kitkatTimers.push(this.time.delayedCall(t, () => this.spawnKitkat(kind)));
      t += Phaser.Math.Between(300, 650);
    });
  }

  private spawnKitkat(kind: 'matcha' | 'choco'): void {
    if (this.phase !== 'aim') return;
    const x = Phaser.Math.RND.pick([Phaser.Math.Between(110, 330), Phaser.Math.Between(630, 860)]);
    const k = this.add.image(x, -40, `kitkat-${kind}`).setScale(3).setDepth(40).setAngle(Phaser.Math.Between(-25, 25));
    k.setInteractive({ useHandCursor: true, pixelPerfect: false });
    k.input!.hitArea.setTo(-4, -4, k.width + 8, k.height + 8);
    this.kitkats.push(k);
    this.tweens.add({ targets: k, y: 400, angle: k.angle + Phaser.Math.Between(-90, 90), duration: Phaser.Math.Between(780, 980), ease: 'Quad.easeIn', onComplete: () => this.removeKitkat(k) });
    k.on('pointerdown', () => {
      if (this.phase !== 'aim') return;
      if (kind === 'matcha') {
        this.excellentMode = 'wide';
        sfx.matcha();
        this.floatText(k.x, k.y, 'ZONE UP!', '#9be37a');
      } else {
        this.excellentMode = 'gone';
        sfx.choco();
        this.floatText(k.x, k.y, 'NO EXCELLENT!', '#ff9c7a');
      }
      this.say(Phaser.Math.RND.pick(JIMMY_STORY.reactions[kind]), 1000);
      this.crumbs(k.x, k.y, kind === 'matcha' ? 0x8fd16a : 0x7a4a2a);
      this.drawZones();
      this.removeKitkat(k);
    });
  }

  private removeKitkat(k: Phaser.GameObjects.Image): void {
    this.tweens.killTweensOf(k);
    k.destroy();
    this.kitkats = this.kitkats.filter((o) => o !== k);
  }

  private clearKitkats(): void {
    this.kitkatTimers.forEach((t) => t.remove());
    this.kitkatTimers = [];
    [...this.kitkats].forEach((k) => {
      k.disableInteractive();
      this.tweens.killTweensOf(k);
      this.tweens.add({ targets: k, alpha: 0, duration: 150, onComplete: () => this.removeKitkat(k) });
    });
  }

  // ---- per-frame -----------------------------------------------------------------------
  update(_t: number, dtMs: number): void {
    if (this.phase === 'aim') {
      this.pointerX += this.pointerDir * this.speed * (dtMs / 1000);
      if (this.pointerX >= BAR_W) { this.pointerX = BAR_W; this.pointerDir = -1; }
      if (this.pointerX <= 0) { this.pointerX = 0; this.pointerDir = 1; }
      this.pointer.x = BAR_X + this.pointerX;
      if (this.time.now - this.lastTick > 140) { this.lastTick = this.time.now; sfx.tick(); }
    }
    this.drawLifter();
  }

  // ---- drawing -------------------------------------------------------------------------
  private drawZones(): void {
    const g = this.zones.clear();
    const seg = (w: number, color: number) => {
      const x0 = Phaser.Math.Clamp(this.center - w / 2, 0, BAR_W);
      const x1 = Phaser.Math.Clamp(this.center + w / 2, 0, BAR_W);
      g.fillStyle(color).fillRect(BAR_X + x0, BAR_Y, x1 - x0, BAR_H);
    };
    g.fillStyle(ZONE_COLORS.bad).fillRect(BAR_X, BAR_Y, BAR_W, BAR_H);
    seg(this.widths.normal, ZONE_COLORS.normal);
    seg(this.widths.good, ZONE_COLORS.good);
    const e = this.excellentWidth();
    if (e > 0) {
      seg(e, ZONE_COLORS.excellent);
      // candy-cane stripes on the excellent zone
      g.fillStyle(0xffffff, 0.45);
      for (let x = this.center - e / 2; x < this.center + e / 2 - 3; x += 8) g.fillRect(BAR_X + x, BAR_Y, 3, BAR_H);
    }
    // a little shine on top
    g.fillStyle(0xffffff, 0.18).fillRect(BAR_X, BAR_Y, BAR_W, 6);
    this.excellentTag.setPosition(BAR_X + this.center, BAR_Y + BAR_H + 12)
      .setText(this.excellentMode === 'wide' ? '+ MATCHA BOOST +' : this.excellentMode === 'gone' ? 'NO EXCELLENT!' : '')
      .setColor(this.excellentMode === 'wide' ? '#9be37a' : '#ff9c7a');
  }

  private drawGym(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    // back wall with panels and a skirting board
    g.fillStyle(0x3b4f7a).fillRect(0, 0, width, FLOOR_Y);
    for (let x = 0; x < width; x += 80) g.fillStyle(0x34466b).fillRect(x, 0, 4, FLOOR_Y);
    g.fillStyle(0x2b1b3d).fillRect(0, FLOOR_Y - 22, width, 22);
    g.fillStyle(0x4c566a).fillRect(0, FLOOR_Y - 18, width, 14);
    // floor: rubber tiles with lines converging toward the back wall
    g.fillStyle(0x2c303d).fillRect(0, FLOOR_Y, width, 392 - FLOOR_Y);
    g.lineStyle(2, 0x23262f);
    for (let i = -8; i <= 8; i++) g.lineBetween(CX + i * 60, FLOOR_Y, CX + i * 150, 392);
    for (const y of [272, 300, 336, 380]) g.lineBetween(0, y, width, y);
    g.fillStyle(0x0b1626).fillRect(0, 392, width, height - 392);

    // window with snowfall
    const win = { x: 676, y: 64, w: 240, h: 136 };
    g.fillStyle(0x2b1b3d).fillRect(win.x - 12, win.y - 12, win.w + 24, win.h + 24);
    g.fillStyle(0xd9dee8).fillRect(win.x - 8, win.y - 8, win.w + 16, win.h + 16);
    g.fillStyle(0x0d1b33).fillRect(win.x, win.y, win.w, win.h);
    g.fillStyle(0xe8f1fb).fillRect(win.x, win.y + win.h - 22, win.w, 22);
    for (let i = 0; i < 7; i++) {
      const tx = win.x + 8 + i * 34, th = 26 + ((i * 17) % 20), base = win.y + win.h - 18;
      g.fillStyle(0x1f6b3a).fillTriangle(tx, base, tx + 12, base - th, tx + 24, base);
      g.fillStyle(0xffffff).fillTriangle(tx + 8, base - th + 9, tx + 12, base - th, tx + 16, base - th + 9);
    }
    g.fillStyle(0xd9dee8).fillRect(win.x + win.w / 2 - 4, win.y, 8, win.h);
    this.add.particles(0, 0, 'snowflake', {
      x: { min: win.x + 6, max: win.x + win.w - 6 }, y: win.y + 4,
      lifespan: 2200, speedY: { min: 30, max: 55 }, speedX: { min: -8, max: 8 }, scale: { min: 1, max: 2 }, frequency: 90,
    }).setDepth(1);

    // sign
    g.fillStyle(0x2b1b3d).fillRect(40, 76, 228, 56);
    g.fillStyle(0xc7303a).fillRect(44, 80, 220, 48);
    g.fillStyle(0xf2c14e).fillRect(44, 80, 220, 4);
    this.add.text(154, 106, 'K GYM', { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(0.5).setDepth(2);

    // tinsel garland with bulbs
    const bulbs = [0xd23b3b, 0xf2c14e, 0x2f8f4e, 0x5aa9e6];
    for (let x = 0; x < width; x += 4) {
      const y = 22 + Math.abs(Math.sin(x / 80)) * 22;
      g.fillStyle(x % 8 ? 0x2f8f4e : 0x3fae62).fillRect(x, y, 4, 5);
    }
    for (let i = 0, x = 20; x < width; x += 40, i++) {
      const y = 28 + Math.abs(Math.sin(x / 80)) * 22;
      const b = this.add.rectangle(x, y, 7, 9, bulbs[i % bulbs.length]).setStrokeStyle(2, 0x2b1b3d).setDepth(2);
      this.tweens.add({ targets: b, alpha: 0.35, yoyo: true, repeat: -1, duration: 500 + (i % 3) * 200, delay: i * 90 });
    }

    // Christmas tree in the back-right corner
    const tx = 900, ty = FLOOR_Y + 30;
    box(g, tx - 6, ty - 16, 12, 16, ['#8a5a3b', '#6b4329', '#4a2e1c']);
    [[ty - 14, 40, 40], [ty - 42, 32, 34], [ty - 68, 22, 30]].forEach(([y, hw, h]) => {
      g.fillStyle(0x2b1b3d).fillTriangle(tx - hw - 4, y + 3, tx, y - h - 5, tx + hw + 4, y + 3);
      g.fillStyle(0x2f8f4e).fillTriangle(tx - hw, y, tx, y - h, tx + hw, y);
      g.fillStyle(0x1f6b3a).fillTriangle(tx, y - h, tx + hw, y, tx + 4, y);
    });
    box(g, tx - 4, ty - 106, 8, 8, ['#ffe08a', '#f2c14e', '#c8902a']);
    [[-16, -24, 0xd23b3b], [14, -34, 0x5aa9e6], [-6, -54, 0xf2c14e], [8, -72, 0xd23b3b], [-22, -12, 0xf2c14e]].forEach(([dx, dy, c]) => g.fillStyle(c).fillRect(tx + dx, ty + dy, 6, 6));
    box(g, 846, ty - 16, 24, 18, ['#ff6a5c', '#d23b3b', '#9e2a2a']);
    box(g, 852, ty - 16, 6, 18, ['#ffe08a', '#f2c14e', '#c8902a']);
    box(g, 932, ty - 12, 18, 14, ['#8fd0ff', '#5aa9e6', '#3a7fb8']);

    // dumbbell rack on the left
    box(g, 40, FLOOR_Y + 4, 190, 8, ['#9aa6b8', '#6f7b8f', '#4c566a']);
    box(g, 48, FLOOR_Y + 12, 8, 36, ['#9aa6b8', '#6f7b8f', '#4c566a']);
    box(g, 214, FLOOR_Y + 12, 8, 36, ['#9aa6b8', '#6f7b8f', '#4c566a']);
    for (let i = 0; i < 7; i++) {
      const x = 52 + i * 25;
      box(g, x, FLOOR_Y - 10, 6, 14, ['#4a4a5c', '#2b2f3a', '#1c1129']);
      box(g, x + 12, FLOOR_Y - 10, 6, 14, ['#4a4a5c', '#2b2f3a', '#1c1129']);
    }
  }

  private drawBench(): void {
    const g = this.add.graphics().setDepth(10);
    const steel = ['#9aa6b8', '#6f7b8f', '#4c566a'] as const;
    // rack uprights either side of the head, J-hooks at lockout height
    for (const side of [-1, 1]) {
      const x = CX + side * 196 - 6;
      box(g, x, BAR_HIGH - 40, 12, 300 - BAR_HIGH + 40, steel);
      box(g, x - 16, 296, 44, 8, steel);
      box(g, side < 0 ? x + 12 : x - 14, BAR_HIGH + 6, 14, 8, ['#c9d2e0', '#9aa6b8', '#6f7b8f']);
    }
    // bench pad in perspective: narrow at the head end, wide toward the camera
    const pad = (y0: number, y1: number, w0: number, w1: number, color: number) => {
      g.fillStyle(color).fillPoints([
        { x: CX - w0, y: y0 }, { x: CX + w0, y: y0 }, { x: CX + w1, y: y1 }, { x: CX - w1, y: y1 },
      ], true);
    };
    // dark leather pad so the red coat reads against it, steel frame under the near end
    pad(FLOOR_Y + 8, 392, 58, 76, 0x2b1b3d);
    pad(FLOOR_Y + 12, 372, 54, 66, 0x4a3f63);
    pad(FLOOR_Y + 12, 372, 54, 18, 0x645a80); // highlight on the left edge
    g.fillStyle(0x2b1b3d).fillRect(CX - 70, 372, 140, 6);
    box(g, CX - 10, 378, 20, 14, steel);

    // thighs running off the bottom edge of the view (the rest of the legs are "below the camera")
    const legs = this.add.graphics().setDepth(18);
    const BOTTOM = 392;
    for (const side of [-1, 1]) {
      const quad = (inTop: number, outTop: number, inBot: number, outBot: number, top: number, color: number) =>
        legs.fillStyle(color).fillPoints([
          { x: CX + side * inTop, y: top }, { x: CX + side * outTop, y: top },
          { x: CX + side * outBot, y: BOTTOM }, { x: CX + side * inBot, y: BOTTOM },
        ], true);
      quad(2, 48, 10, 74, 336, 0x2b1b3d); // outline
      quad(6, 44, 14, 70, 340, 0x5560a8); // pants
      quad(32, 44, 52, 70, 340, 0x3b3f6b); // outer shade
      quad(8, 16, 16, 26, 344, 0x7a84c8); // inner highlight
    }
  }

  /** Arms and bar, front view (the body is the chibi sprite lying on the pad). */
  private drawLifter(): void {
    const g = this.lifter.clear();
    const coat = ['#ff6a5c', '#e23b3b', '#a8253a'] as const;
    const skin = ['#ffe2c4', '#ffcfa3', '#eaa47c'] as const;
    const fur = ['#ffffff', '#ffffff', '#cdd9ee'] as const;
    const y = Math.round(this.barY);

    // bar across the screen, behind the hands
    box(g, CX - BAR_HALF, y - 4, BAR_HALF * 2, 8, ['#e4e9f2', '#b8c2d0', '#7d8894']);
    for (const side of [-1, 1]) {
      // 2-bone IK: shoulder -> elbow (out to the side) -> hand on the bar
      const sx = CX + side * SHOULDER_DX, sy = SHOULDER_Y;
      const hx = CX + side * HAND_DX, hy = y + 6;
      const dx = hx - sx, dy = hy - sy;
      const d = Math.min(Math.hypot(dx, dy), ARM * 2 - 0.01);
      const a = Math.atan2(dy, dx);
      const bend = Math.acos(d / (2 * ARM)) * side; // elbows flare out and down
      const ex = sx + Math.cos(a + bend) * ARM, ey = sy + Math.sin(a + bend) * ARM;
      pxLine(g, sx, sy, ex, ey, 20, coat);
      pxLine(g, ex, ey, hx, hy + 8, 18, coat);
      box(g, hx - 12, hy + 4, 24, 8, fur);
      box(g, hx - 10, y - 10, 20, 18, skin);
    }
    this.presents.forEach((p, i) => p.setPosition(CX + (i ? 1 : -1) * (BAR_HALF - 34), y));
  }

  // ---- feedback ------------------------------------------------------------------------
  private say(text: string, ms = 1300): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(120, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.8);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  private popGrade(grade: Grade, pts: number, mult: number): void {
    const color = '#' + ZONE_COLORS[grade].toString(16).padStart(6, '0');
    const label = `${GRADE_TEXT[grade]}  +${pts}${mult > 1 ? `  (x${mult})` : ''}`;
    this.floatText(BAR_X + this.pointerX, BAR_Y - 30, label, color, grade === 'excellent' ? 24 : 16);
  }

  private floatText(x: number, y: number, text: string, color: string, size = 16): void {
    y = Math.max(y, 110);
    const t = this.add.text(Phaser.Math.Clamp(x, 120, 840), y, text, { fontFamily: TITLE_FONT, fontSize: `${size}px`, color })
      .setOrigin(0.5).setDepth(80).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  private snowBurst(): void {
    for (let i = 0; i < 18; i++) {
      const f = this.add.image(BAR_PX, BAR_HIGH - 20, 'snowflake').setScale(Phaser.Math.Between(2, 4)).setDepth(50).setTint(i % 3 ? 0xffffff : 0xf2c14e);
      const a = (i / 18) * Math.PI * 2;
      this.tweens.add({ targets: f, x: BAR_PX + Math.cos(a) * 160, y: BAR_HIGH - 20 + Math.sin(a) * 60, alpha: 0, duration: 600, onComplete: () => f.destroy() });
    }
  }

  private crumbs(x: number, y: number, tint: number): void {
    for (let i = 0; i < 8; i++) {
      const f = this.add.image(x, y, 'snowflake').setScale(3).setDepth(45).setTint(tint);
      this.tweens.add({ targets: f, x: x + Phaser.Math.Between(-40, 40), y: y + Phaser.Math.Between(-30, 30), alpha: 0, duration: 400, onComplete: () => f.destroy() });
    }
  }

  private updateHud(): void {
    const tune = repTuning(Math.min(this.rep, REPS - 1));
    this.repText.setText(`REP ${Math.min(this.rep + 1, REPS)}/${REPS}  ${tune.kg}KG`);
    this.scoreText.setText(`SCORE ${this.score}`);
    this.failText.setText(`FAILS ${this.fails}/${MAX_FAILS}`).setColor(this.fails ? '#ff9c7a' : '#ffffff');
    const mult = Math.min(3, 1 + 0.5 * (this.streak - 1));
    this.comboText.setText(this.streak > 1 ? `COMBO x${mult}` : '');
  }

  // ---- end -----------------------------------------------------------------------------
  private finish(): void {
    this.phase = 'over';
    const { width, height } = this.scale;
    const failedOut = this.fails >= MAX_FAILS;
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...JIMMY_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    if (failedOut) sfx.sad();
    else sfx.fanfare();

    const pw = 620, ph = 300, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
    this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(90);
    this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(91);
    const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(92);

    txt(x0 + 24, y0 + 24, failedOut ? 'BAR RACKED!' : 'SET COMPLETE!', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
    txt(x0 + 24, y0 + 66, `Score: ${this.score}`, 24, '#ffffff');
    txt(x0 + 24, y0 + 98, isBest ? 'NEW PR!' : `PR: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
    txt(x0 + 24, y0 + 130, `Rank: ${rank.title}`, 22, '#9be37a');
    this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(92);
    this.add.image(x0 + pw - 148, y0 + 26, JIMMY_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(93);
    txt(x0 + 24, y0 + 178, `${JIMMY_STORY.name}: "${failedOut ? JIMMY_STORY.failedOut : rank.line}"`, 16, '#ffffff', false)
      .setWordWrapWidth(pw - 48);
    txt(x0 + 24, y0 + ph - 36, 'Enter: back to campus     R: lift again', 16, '#f2c14e');

    // short delay so a late Space press doesn't skip the results
    this.time.delayedCall(700, () => {
      const kb = this.input.keyboard!;
      kb.once('keydown-ENTER', () => this.backToHub());
      kb.once('keydown-R', () => this.scene.restart());
      this.input.once('pointerdown', () => this.backToHub());
    });
  }

  private backToHub(): void {
    this.phase = 'over';
    this.clearKitkats();
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }
}

/** KitKat bars (matcha + chocolate) and wrapped-present weight plates. */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('kitkat-matcha')) return;
  // the player chibi lying on the bench, seen from the feet: head and torso only (no arms, legs hidden)
  makeCanvasTexture(scene, 'lifter', CHIBI_W, 26, (ctx) => drawChibi(ctx, LOOKS.player, 'down', 'noArms'));
  const kitkat = (key: string, wrap: string, wrapDark: string, finger: string) => {
    const tex = scene.textures.createCanvas(key, 12, 20)!;
    const c = tex.getContext();
    c.translate(1, 1);
    // opened top: four wafer fingers poking out
    c.fillStyle = finger;
    for (let i = 0; i < 4; i++) c.fillRect(1 + i * 2, 0, 2, 5);
    c.fillStyle = '#00000033';
    for (let i = 0; i < 4; i++) c.fillRect(2 + i * 2, 0, 1, 5);
    // wrapper
    c.fillStyle = wrap; c.fillRect(0, 4, 10, 14);
    c.fillStyle = wrapDark; c.fillRect(0, 4, 10, 1); c.fillRect(0, 17, 10, 1); c.fillRect(9, 4, 1, 14);
    // white label oval
    c.fillStyle = '#ffffff'; c.fillRect(2, 8, 6, 5); c.fillRect(1, 9, 8, 3);
    c.fillStyle = wrap; c.fillRect(3, 10, 4, 1);
    outlineCanvas(c, 12, 20);
    tex.refresh();
  };
  kitkat('kitkat-matcha', '#6fbf4a', '#3f8a2a', '#cfe8a8');
  kitkat('kitkat-choco', '#c8102e', '#8a0b20', '#6b3a1e');

  const plates: [string, string, string][] = [['#d23b3b', '#f2c14e', '#9e2a2a'], ['#2f8f4e', '#f4f4f4', '#1f6b3a'], ['#5aa9e6', '#d23b3b', '#3a7fb8']];
  plates.forEach(([box, ribbon, dark], i) => {
    const tex = scene.textures.createCanvas(`present-plate-${i}`, 20, 22)!;
    const c = tex.getContext();
    c.translate(1, 1);
    c.fillStyle = box; c.fillRect(0, 3, 18, 17);
    c.fillStyle = dark; c.fillRect(0, 18, 18, 2); c.fillRect(16, 3, 2, 17);
    c.fillStyle = ribbon; c.fillRect(7, 3, 4, 17); c.fillRect(0, 10, 18, 3);
    // bow
    c.fillRect(4, 0, 4, 3); c.fillRect(10, 0, 4, 3);
    // bar end-cap through the middle
    c.fillStyle = '#c9ced6'; c.fillRect(7, 9, 4, 5);
    c.fillStyle = '#7d8894'; c.fillRect(8, 10, 2, 3);
    // highlight
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 3, 7, 1); c.fillRect(0, 3, 1, 7);
    outlineCanvas(c, 20, 22);
    tex.refresh();
  });
}

type Tones = readonly [string, string, string];
const OUTLINE = 0x2b1b3d;
const hex = (c: string) => parseInt(c.slice(1), 16);
/** Chunky box: dark outline, 3-tone shading (light top-left, shade right/bottom). */
function box(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, [light, base, shade]: Tones): void {
  g.fillStyle(OUTLINE).fillRect(x - 4, y - 4, w + 8, h + 8);
  g.fillStyle(hex(base)).fillRect(x, y, w, h);
  const s = Math.max(4, Math.round(Math.min(w, h) / 6 / 4) * 4);
  g.fillStyle(hex(shade)).fillRect(x + w - s, y, s, h).fillRect(x, y + h - s, w, s);
  if (w > 8 && h > 8) g.fillStyle(hex(light)).fillRect(x, y, w - s, 4).fillRect(x, y, 4, h - s);
}
/** Thick limb drawn as stepped squares on a 4 px grid, outlined, shaded on the underside. */
function pxLine(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, size: number, [, base, shade]: Tones): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
  const snap = (v: number) => Math.round(v / 4) * 4;
  const pts = Array.from({ length: n + 1 }, (_, i) => [snap(x0 + ((x1 - x0) * i) / n - size / 2), snap(y0 + ((y1 - y0) * i) / n - size / 2)]);
  g.fillStyle(OUTLINE);
  for (const [x, y] of pts) g.fillRect(x - 4, y - 4, size + 8, size + 8);
  g.fillStyle(hex(shade));
  for (const [x, y] of pts) g.fillRect(x, y, size, size);
  g.fillStyle(hex(base));
  for (const [x, y] of pts) g.fillRect(x, y, size - 4, size - 6);
}

/** Adds the shared 1 px dark-purple outline around everything opaque on a small canvas. */
function outlineCanvas(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const add: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y) && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) add.push(x, y);
  }
  c.fillStyle = '#2b1b3d';
  for (let i = 0; i < add.length; i += 2) c.fillRect(add[i], add[i + 1], 1, 1);
}
