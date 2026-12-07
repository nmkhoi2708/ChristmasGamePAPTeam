import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { KHOI_KEY, KHOI_PORTRAIT, PLATE_KEY, foodKey, type FoodId } from '../gfx/khoi';
import { KHOI_STORY } from '../story/khoi';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'feast-fall';
const DURATION = 45_000;
const HEARTS = 3;

// Layout (screen px)
const GROUND = 430; // snow line, the P Building above it
const PLATE_Y = 486; // top of the plate
const SCALE = 3; // pixel scale for food and the plate
const PLATE_HALF = 21 * SCALE; // plate texture is 42 px wide
const PLATE_MIN = 70, PLATE_MAX = 800;
const KHOI = { x: 892, y: 470, scale: 3 };
const PLATE_SPEED = 600; // px/s with the keys
const STACK_MAX = 6;

/** Points for each item; bad ones are handled separately. Weights pick what falls. */
const FOOD: Record<FoodId, { pts: number; weight: number; bad?: 'heart' | 'points' }> = {
  gingerbread: { pts: 10, weight: 30 },
  candycane: { pts: 10, weight: 30 },
  pie: { pts: 20, weight: 17 },
  chicken: { pts: 30, weight: 10 },
  banhchung: { pts: 30, weight: 8 },
  pudding: { pts: 50, weight: 5 },
  coal: { pts: 0, weight: 0, bad: 'heart' },
  burnt: { pts: -20, weight: 0, bad: 'points' },
};
const GOOD = (Object.keys(FOOD) as FoodId[]).filter((k) => !FOOD[k].bad);

interface Faller { id: FoodId; img: Phaser.GameObjects.Image; vy: number; sway: number; phase: number; dead: boolean }

/** How hard each moment of the round is: spawn gap (ms), fall speed (px/s) and the chance an item is bad. */
function difficulty(t: number): { gap: number; speed: number; bad: number } {
  const f = Math.min(1, t / DURATION);
  return { gap: 860 - 440 * f, speed: 170 + 240 * f, bad: 0.15 + 0.15 * f };
}

/** Feast Fall: Christmas dinner is raining down outside the P Building canteen; slide the plate to catch it. */
export class FeastFallScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private phase: 'countdown' | 'play' | 'over' = 'countdown';
  private startedAt = 0;
  private nextSpawn = 0;
  private score = 0;
  private hearts = HEARTS;
  private combo = 0;
  private bestCombo = 0;
  private caught = 0;
  private puddings = 0;
  private warned = false;
  private lastSecond = 0;
  private fallers: Faller[] = [];
  private stack: { img: Phaser.GameObjects.Image; dx: number }[] = [];
  private dragging = false;
  private reactUntil = 0;

  private plate!: Phaser.GameObjects.Image;
  private khoi!: Phaser.GameObjects.Sprite;
  private keys!: Record<'left' | 'right' | 'a' | 'd', Phaser.Input.Keyboard.Key>;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private multText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private heartIcons: Phaser.GameObjects.Image[] = [];

  constructor() {
    super(SCENES.feastFall);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'countdown';
    this.score = 0;
    this.hearts = HEARTS;
    this.combo = 0;
    this.bestCombo = 0;
    this.caught = 0;
    this.puddings = 0;
    this.warned = false;
    this.lastSecond = 0;
    this.fallers = [];
    this.stack = [];
    this.dragging = false;
    this.reactUntil = 0;
    this.heartIcons = []; // kept last run's destroyed hearts otherwise: catching coal on a replay crashed
    makeTextures(this);

    const { width } = this.scale;
    this.drawCanteen();

    // Khoi watches from the right, in front of the canteen doors
    this.add.image(KHOI.x, KHOI.y - 2, 'shadow').setScale(KHOI.scale * 0.9).setDepth(74);
    this.khoi = this.add.sprite(KHOI.x, KHOI.y, KHOI_KEY, 0).setOrigin(0.5, 1).setScale(KHOI.scale).setDepth(75);
    this.tweens.add({ targets: this.khoi, scaleY: KHOI.scale * 1.02, yoyo: true, repeat: -1, duration: 1100, ease: 'Sine.easeInOut' });

    // the plate floats just above the snow (nobody holds it: it's Christmas magic)
    this.add.image(width / 2, PLATE_Y + 34, 'shadow').setScale(7, 2.5).setAlpha(0.7).setDepth(79).setName('plate-shadow');
    this.plate = this.add.image((PLATE_MIN + PLATE_MAX) / 2, PLATE_Y, PLATE_KEY).setOrigin(0.5, 0).setScale(SCALE).setDepth(80);
    this.tweens.add({ targets: this.plate, y: PLATE_Y + 3, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });

    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(30, 24, 0, 0, 16, 0, 12, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 240 } }).setOrigin(0.5);
    this.bubble = this.add.container(KHOI.x - 60, KHOI.y - 32 * KHOI.scale - 26, [bubbleBg, tail, this.bubbleText]).setDepth(900).setAlpha(0);

    // HUD: hearts on the left, time bar in the middle, score on the right
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    for (let i = 0; i < HEARTS; i++) this.heartIcons.push(this.add.image(28 + i * 34, 28, 'ff-heart').setScale(3).setDepth(1000));
    this.add.text(16, 50, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#0b1626' }).setDepth(1000);
    this.add.rectangle(width / 2, 14, 300, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.timeBar = this.add.rectangle(width / 2 - 146, 18, 292, 14, 0x2ecc71).setOrigin(0, 0).setDepth(1001);
    this.timeText = this.add.text(width / 2 + 162, 18, '45', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 14, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(1000).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 46, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px', color: '#0b1626' }).setOrigin(1, 0).setDepth(1000);
    this.multText = this.add.text(width - 20, 62, '', { ...hud, fontSize: '16px', color: '#f2c14e' }).setOrigin(1, 0).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);

    const kb = this.input.keyboard!;
    this.keys = {
      left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT), right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A), d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
    // drag the plate: press anywhere and it slides under the pointer
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.dragging = true; this.dragTo(p.x); });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (this.dragging && p.isDown) this.dragTo(p.x); });
    this.input.on('pointerup', () => { this.dragging = false; });
    kb.on('keydown-ESC', () => this.backToHub());

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width, height } = this.scale;
    const steps = ['3', '2', '1', 'EAT!'];
    this.say(KHOI_STORY.start, 1800);
    steps.forEach((s, i) => this.time.delayedCall(500 + i * 650, () => {
      const go = i === steps.length - 1;
      sfx.countdown(go);
      const t = this.add.text(width / 2, height / 2 - 80, s, { fontFamily: TITLE_FONT, fontSize: '56px', color: go ? '#f2c14e' : '#ffffff' })
        .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true).setScale(1.6);
      this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 420, duration: 200, onComplete: () => t.destroy() });
      if (go) {
        this.phase = 'play';
        this.startedAt = this.time.now;
        this.nextSpawn = this.time.now + 150;
      }
    }));
  }

  update(_t: number, dtMs: number): void {
    const dt = dtMs / 1000;
    if (this.phase !== 'over') {
      // keys (always allowed, even during the countdown, so you can line up)
      const dir = (this.keys.right.isDown || this.keys.d.isDown ? 1 : 0) - (this.keys.left.isDown || this.keys.a.isDown ? 1 : 0);
      if (dir) this.movePlate(this.plate.x + dir * PLATE_SPEED * dt);
    }
    // the food pile rides with the plate
    this.stack.forEach((s, i) => s.img.setPosition(this.plate.x + s.dx, this.plate.y - 4 - i * 6));
    (this.children.getByName('plate-shadow') as Phaser.GameObjects.Image).setX(this.plate.x);
    if (this.time.now > this.reactUntil && this.khoi.frame.name !== '0') this.khoi.setFrame(0);

    if (this.phase !== 'play') return;
    const elapsed = this.time.now - this.startedAt;
    const left = Math.max(0, DURATION - elapsed);
    this.timeText.setText(String(Math.ceil(left / 1000)));
    this.timeBar.setSize(292 * (left / DURATION), 14);
    this.timeBar.setFillStyle(left < 10_000 ? 0xd23b3b : left < 20_000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 5 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left < 10_000 && !this.warned) { this.warned = true; this.say(KHOI_STORY.lastSeconds, 1400); }
    if (left <= 0) return this.finish('time');

    const d = difficulty(elapsed);
    if (this.lv2) { d.gap *= 0.8; d.speed *= 1.25; d.bad += 0.1; }
    if (this.time.now >= this.nextSpawn) {
      this.spawn(d.speed, d.bad);
      this.nextSpawn = this.time.now + d.gap * Phaser.Math.FloatBetween(0.7, 1.25);
    }

    const catchY = this.plate.y - 4 - Math.min(this.stack.length, 3) * 4;
    for (const f of this.fallers) {
      if (f.dead) continue;
      const prevY = f.img.y;
      f.img.y += f.vy * dt;
      f.img.x += Math.sin(this.time.now / 300 + f.phase) * f.sway * dt;
      f.img.angle += Math.sin(this.time.now / 250 + f.phase) * 0.6;
      const bottom = f.img.y + 7 * SCALE;
      // crossed the plate's top this frame, and over the plate: caught
      if (prevY + 7 * SCALE <= catchY + 6 && bottom >= catchY && Math.abs(f.img.x - this.plate.x) <= PLATE_HALF + 6) this.catch(f);
      else if (f.img.y > GROUND + 120) this.miss(f);
    }
    this.fallers = this.fallers.filter((f) => !f.dead);
  }

  private spawn(speed: number, badChance: number): void {
    let id: FoodId;
    if (Math.random() < badChance) id = Math.random() < 0.55 ? 'coal' : 'burnt';
    else {
      let r = Math.random() * GOOD.reduce((s, k) => s + FOOD[k].weight, 0);
      id = GOOD.find((k) => (r -= FOOD[k].weight) < 0) ?? 'gingerbread';
    }
    const x = Phaser.Math.Between(PLATE_MIN - 20, PLATE_MAX + 20);
    const img = this.add.image(x, -30, foodKey(id)).setScale(SCALE).setDepth(85);
    // the pudding falls a little faster: it's heavy (and worth it)
    const vy = speed * Phaser.Math.FloatBetween(0.85, 1.15) * (id === 'pudding' ? 1.15 : 1);
    this.fallers.push({ id, img, vy, sway: Phaser.Math.Between(0, 40), phase: Math.random() * 10, dead: false });
  }

  private catch(f: Faller): void {
    f.dead = true;
    const info = FOOD[f.id];
    if (info.bad === 'heart') {
      // coal: lose a heart, combo gone, the plate shakes it off
      this.hearts--;
      this.combo = 0;
      sfx.bad();
      this.cameras.main.shake(200, 0.01);
      this.react(1, Phaser.Utils.Array.GetRandom(KHOI_STORY.coal));
      const h = this.heartIcons[this.hearts];
      if (h) { h.setTexture('ff-heart-empty'); this.tweens.add({ targets: h, scale: 4.5, yoyo: true, duration: 120 }); }
      this.puff(f.img.x, f.img.y, 0x2a2230);
      this.tweens.add({ targets: f.img, y: f.img.y - 50, x: f.img.x + Phaser.Math.Between(-90, 90), angle: 360, alpha: 0, duration: 450, onComplete: () => f.img.destroy() });
      this.floatText(f.img.x, f.img.y - 20, '-1 ♥', '#ff6a5c');
      this.updateMult();
      if (this.hearts <= 0) this.finish('hearts');
      return;
    }
    if (info.bad === 'points') {
      this.combo = 0;
      sfx.wrong();
      this.addScore(info.pts);
      this.react(1, Phaser.Utils.Array.GetRandom(KHOI_STORY.burnt));
      this.puff(f.img.x, f.img.y, 0x8a8a96);
      this.tweens.add({ targets: f.img, alpha: 0, scale: SCALE * 0.6, duration: 300, onComplete: () => f.img.destroy() });
      this.floatText(f.img.x, f.img.y - 20, String(info.pts), '#ff9c8f');
      this.updateMult();
      return;
    }
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.caught++;
    const mult = this.mult();
    const pts = info.pts * mult;
    this.addScore(pts);
    this.floatText(f.img.x, f.img.y - 20, `+${pts}`, mult === 3 ? '#f2c14e' : mult === 2 ? '#9be37a' : '#ffffff');
    if (f.id === 'pudding') { this.puddings++; sfx.excellent(); this.react(2, Phaser.Utils.Array.GetRandom(KHOI_STORY.pudding)); }
    else sfx.dashCoin(this.combo);
    if (this.combo === 5) { sfx.combo(3); this.react(2, KHOI_STORY.combo[0]); }
    if (this.combo === 10) { sfx.combo(6); this.react(2, KHOI_STORY.combo[1]); }
    this.updateMult();

    // onto the pile
    f.img.setAngle(0).setDepth(81 + this.stack.length * 0.01);
    this.stack.push({ img: f.img, dx: Phaser.Math.Clamp(f.img.x - this.plate.x + Phaser.Math.Between(-20, 20), -42, 42) });
    if (this.stack.length > STACK_MAX) {
      const old = this.stack.shift()!;
      this.tweens.add({ targets: old.img, alpha: 0, duration: 150, onComplete: () => old.img.destroy() });
    }
    this.tweens.add({ targets: this.plate, scaleY: SCALE * 0.8, yoyo: true, duration: 70 });
  }

  private miss(f: Faller): void {
    f.dead = true;
    if (!FOOD[f.id].bad && this.combo > 0) {
      if (this.combo >= 5) this.floatText(f.img.x, GROUND + 60, 'combo lost', '#dbe9f7');
      this.combo = 0;
      this.updateMult();
    }
    this.puff(f.img.x, GROUND + 100, 0xffffff);
    f.img.destroy();
  }

  private mult(): number {
    return this.combo >= 10 ? 3 : this.combo >= 5 ? 2 : 1;
  }

  private updateMult(): void {
    const m = this.mult();
    this.multText.setText(m > 1 ? `x${m}` : this.combo >= 2 ? `${this.combo} in a row` : '').setFontSize(m > 1 ? 16 : 8);
  }

  private movePlate(x: number): void {
    this.plate.x = Phaser.Math.Clamp(x, PLATE_MIN, PLATE_MAX);
  }

  private dragTo(x: number): void {
    if (this.phase === 'over') return;
    this.movePlate(x);
  }

  private addScore(n: number): void {
    if (!n) return;
    this.score = Math.max(0, this.score + n);
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.25);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 120 });
  }

  private finish(why: 'time' | 'hearts'): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.dragging = false;
    const { width, height } = this.scale;
    for (const f of this.fallers) if (!f.dead) { f.dead = true; this.tweens.add({ targets: f.img, alpha: 0, duration: 200 }); }
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...KHOI_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    this.khoi.setFrame(this.score >= 1400 ? 2 : 1);
    this.reactUntil = Number.POSITIVE_INFINITY;

    const banner = this.add.text(width / 2, height / 2 - 80, why === 'time' ? 'TIME!' : 'NO HEARTS!', { fontFamily: TITLE_FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true);
    this.time.delayedCall(1100, () => {
      banner.destroy();
      sfx.fanfare();
      const pw = 620, ph = 320, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(1200);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(1201);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(1202);
      txt(x0 + 24, y0 + 24, 'DINNER SERVED', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + 24, y0 + 66, `Score: ${this.score}`, 24);
      txt(x0 + 24, y0 + 100, `Caught: ${this.caught}   Best streak: ${this.bestCombo}   Puddings: ${this.puddings}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 128, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
      txt(x0 + 24, y0 + 158, `Rank: ${rank.title}`, 22, '#9be37a');
      this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(1202);
      this.add.image(x0 + pw - 148, y0 + 26, KHOI_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(1203);
      txt(x0 + 24, y0 + 204, `${KHOI_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
      txt(x0 + 24, y0 + ph - 36, 'Enter: back to campus     R: play again', 16, '#f2c14e');
      openPackIfEarned(this, () => {
        const kb = this.input.keyboard!;
        kb.once('keydown-ENTER', () => this.backToHub());
        kb.once('keydown-R', () => this.scene.restart());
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

  // ---- feedback ------------------------------------------------------------------------
  /** Khoi's frame for a moment (1 = side-eye, 2 = cheer) plus a line. */
  private react(frame: number, line: string): void {
    this.khoi.setFrame(frame);
    this.reactUntil = this.time.now + 900;
    this.say(line, 1000);
  }

  private puff(x: number, y: number, color: number): void {
    for (let i = 0; i < 8; i++) {
      const p = this.add.rectangle(x, y, 6, 6, color).setDepth(86);
      this.tweens.add({ targets: p, x: x + Phaser.Math.Between(-40, 40), y: y + Phaser.Math.Between(-40, 10), alpha: 0, duration: 400, onComplete: () => p.destroy() });
    }
  }

  private floatText(x: number, y: number, s: string, color: string): void {
    x = Phaser.Math.Clamp(x, 60, this.scale.width - 60);
    const t = this.add.text(x, y, s, { fontFamily: TITLE_FONT, fontSize: '16px', color }).setOrigin(0.5).setDepth(960).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(80, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    // keep the bubble on screen (it sits up and to the left of Khoi)
    this.bubble.setX(Math.min(KHOI.x - 30, this.scale.width - bg.width / 2 - 8));
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** A snowy afternoon outside the P Building: conference centre on top, the canteen's glass front below. */
  private drawCanteen(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    const rnd = new Phaser.Math.RandomDataGenerator(['feast-fall']);
    // pale winter sky
    [0x9cc4e8, 0xa7cbec, 0xb3d3ef, 0xbfdaf2, 0xcae1f4, 0xd5e7f6, 0xdeecf8].forEach((c, i) => g.fillStyle(c).fillRect(0, i * 50, width, 50));
    // far trees
    g.fillStyle(0x8fa9c4);
    for (let x = 0; x < width; x += 8) g.fillRect(x, GROUND - 210 - Math.round(Math.sin(x / 70) * 12 + Math.sin(x / 23) * 5), 8, 220);

    const CREAM = 0xf1e8d4, SHADE = 0xdccfb4, DEEP = 0xc4b494, STONE = 0xe6dccb, GLASS = 0x5d7a9c, GLASS_L = 0x9cc0e0, WARM = 0xffd77a;
    const b = this.add.graphics().setDepth(1);
    const x0 = 30, x1 = 930, top = GROUND - 230;
    // main block
    b.fillStyle(DEEP).fillRect(x0 - 6, top - 6, x1 - x0 + 12, 8);
    b.fillStyle(CREAM).fillRect(x0, top, x1 - x0, GROUND - top);
    b.fillStyle(SHADE).fillRect(x1 - 60, top, 60, GROUND - top);
    // parapet with a row of arched openings (the P render's signature)
    b.fillStyle(0xffffff).fillRect(x0 - 6, top - 40, x1 - x0 + 12, 4);
    b.fillStyle(STONE).fillRect(x0 - 2, top - 36, x1 - x0 + 4, 30);
    for (let ax = x0 + 14; ax < x1 - 30; ax += 40) {
      b.fillStyle(0x9aa6b5).fillRect(ax, top - 28, 20, 22);
      b.fillStyle(0x9aa6b5).fillCircle(ax + 10, top - 28, 10);
      b.fillStyle(0xffffff).fillRect(ax - 2, top - 8, 24, 3);
    }
    // conference floors: tall windows with snowy sills
    for (let r = 0; r < 3; r++) for (let wx = x0 + 22; wx < x1 - 30; wx += 34) {
      const wy = top + 16 + r * 44;
      b.fillStyle(GLASS).fillRect(wx, wy, 16, 30);
      b.fillStyle(GLASS_L).fillRect(wx, wy, 16, 6);
      b.fillStyle(0xffffff).fillRect(wx - 2, wy + 30, 20, 3);
    }
    // canteen: a band of warm glass along the ground floor, columns between
    const cTop = GROUND - 80;
    b.fillStyle(DEEP).fillRect(x0, cTop - 8, x1 - x0, 8);
    b.fillStyle(0xffffff).fillRect(x0, cTop - 11, x1 - x0, 3);
    for (let cx = x0 + 10; cx < x1 - 20; cx += 60) {
      b.fillStyle(0xe0a83e).fillRect(cx, cTop, 50, 80);
      b.fillStyle(WARM).fillRect(cx, cTop, 50, 18);
      b.fillStyle(0xc98a2e).fillRect(cx + 24, cTop, 2, 80);
      // diners' silhouettes and a garland across the top
      b.fillStyle(0x8a5a2a, 0.6).fillRect(cx + 8 + (cx % 3) * 6, cTop + 44, 10, 36).fillCircle(cx + 13 + (cx % 3) * 6, cTop + 40, 6);
      b.fillStyle(0x2f8f4e).fillRect(cx, cTop + 2, 50, 4);
      b.fillStyle(0xd23b3b).fillRect(cx + 10, cTop + 6, 3, 3).fillRect(cx + 36, cTop + 6, 3, 3);
      b.fillStyle(STONE).fillRect(cx + 50, cTop, 10, 80);
    }
    // the P sign and a canteen banner
    b.fillStyle(0x2f3a62).fillRect(64, top + 150, 40, 44);
    this.add.text(84, top + 172, 'P', { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(0.5).setDepth(2);
    b.fillStyle(0xd23b3b).fillRect(width / 2 - 140, cTop - 46, 280, 30);
    b.fillStyle(0xa8253a).fillRect(width / 2 - 140, cTop - 20, 280, 4);
    this.add.text(width / 2, cTop - 31, 'CHRISTMAS DINNER', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#fff6d6' }).setOrigin(0.5).setDepth(2);
    // snow on the roof edge
    b.fillStyle(0xffffff).fillRect(x0 - 6, top - 44, x1 - x0 + 12, 5);

    // snowy forecourt
    const p = this.add.graphics().setDepth(2);
    p.fillStyle(0xe8f1fb).fillRect(0, GROUND, width, height - GROUND);
    p.fillStyle(0xffffff).fillRect(0, GROUND, width, 4);
    p.fillStyle(0xd1e0f0);
    for (let i = 0; i < 26; i++) p.fillRect(rnd.between(0, width) & ~3, rnd.between(GROUND + 10, height - 8) & ~3, rnd.between(2, 6) * 4, 4);
    // warm light spilling from the canteen onto the snow
    p.fillStyle(0xf2c14e, 0.12).fillRect(x0, GROUND, x1 - x0, 24);

    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 25, max: 50 }, speedX: { min: -10, max: 10 },
      scale: { min: 1, max: 2.5 }, alpha: { min: 0.5, max: 0.9 }, frequency: 120,
    }).setDepth(50);
  }
}

/** Hearts for the HUD. (Food and the plate live in gfx/khoi.ts.) */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('ff-heart')) return;
  const heart = (key: string, fill: string, shine: boolean) => makeCanvasTexture(scene, key, 9, 8, (c) => {
    c.fillStyle = '#2b1b3d';
    c.fillRect(1, 0, 3, 1); c.fillRect(5, 0, 3, 1); c.fillRect(0, 1, 9, 4); c.fillRect(1, 5, 7, 1); c.fillRect(2, 6, 5, 1); c.fillRect(3, 7, 3, 1);
    c.fillStyle = fill;
    c.fillRect(1, 1, 3, 1); c.fillRect(5, 1, 3, 1); c.fillRect(1, 2, 7, 2); c.fillRect(2, 4, 5, 1); c.fillRect(3, 5, 3, 1); c.fillRect(4, 6, 1, 1);
    if (shine) { c.fillStyle = '#ffffff'; c.fillRect(2, 2, 1, 1); }
  });
  heart('ff-heart', '#d23b3b', true);
  heart('ff-heart-empty', '#9aa6b8', false);
}
