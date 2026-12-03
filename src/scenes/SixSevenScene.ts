import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { HUY_KEY, HUY_PORTRAIT } from '../gfx/huy';
import { HUY_STORY } from '../story/huy';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture, outlineCanvas } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'six-seven';
const DURATION = 10_000; // ms
const MAGIC = 67;

// Layout (screen px)
const HORIZON = 196; // far bank meets the ice
const SHORE = 336; // ice meets the snowy bank in front
const HUY = { x: 340, y: 452, scale: 7 };
const PILE = { x: 128, y: 452, step: 24 };
const PILE_ROWS = [8, 7, 6, 5, 4, 3, 2, 1];
const KEYS = { y: 392, w: 140, h: 116, depth: 14, x6: 630, x7: 820 };

type Digit = 6 | 7;

interface KeyCap {
  root: Phaser.GameObjects.Container;
  cap: Phaser.GameObjects.Container;
  face: Phaser.GameObjects.Rectangle;
  glow: Phaser.GameObjects.Rectangle;
}

/** 6-7: alternate the 6 and 7 keys as fast as you can for 10 seconds. Same key twice = no count, combo gone. */
export class SixSevenScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  /** Level 2: 6.7 seconds. Obviously. */
  private get duration() { return this.lv2 ? 6_700 : DURATION; }
  private phase: 'countdown' | 'play' | 'over' = 'countdown';
  private count = 0;
  private combo = 0;
  private bestCombo = 0;
  private misses = 0;
  private last: Digit | null = null;
  private endsAt = 0;
  private hitMagic = false;
  private lastSecond = 0;
  private lastBrokeLine = 0;
  private nextMilestone = 0;

  private huy!: Phaser.GameObjects.Sprite;
  private huyIdle?: Phaser.Time.TimerEvent;
  private keys!: Record<Digit, KeyCap>;
  private pile: Phaser.GameObjects.Image[] = [];
  private countText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.sixSeven);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'countdown';
    this.count = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.misses = 0;
    this.last = null;
    this.hitMagic = false;
    this.lastSecond = 0;
    this.lastBrokeLine = 0;
    this.nextMilestone = 0;
    this.pile = [];
    makeTextures(this);

    const { width } = this.scale;
    this.drawLake();

    // Huy on the snowy bank
    this.add.image(HUY.x, HUY.y - 2, 'shadow').setScale(HUY.scale * 0.9).setDepth(4);
    this.huy = this.add.sprite(HUY.x, HUY.y, HUY_KEY, 0).setOrigin(0.5, 1).setScale(HUY.scale).setDepth(5);

    // speech bubble over Huy
    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-40, 24, 0, 0, 16, 0, -10, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 220 } }).setOrigin(0.5);
    this.bubble = this.add.container(HUY.x + 120, 168, [bubbleBg, tail, this.bubbleText]).setDepth(60).setAlpha(0);

    // the two giant keys
    this.keys = { 6: this.makeKey(KEYS.x6, 6), 7: this.makeKey(KEYS.x7, 7) };
    this.highlightNext();

    // HUD: timer bar, big count, combo
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.add.rectangle(width / 2, 18, 520, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(70);
    this.timeBar = this.add.rectangle(width / 2 - 256, 22, 512, 14, 0x2ecc71).setOrigin(0, 0).setDepth(71);
    this.timeText = this.add.text(width / 2 + 276, 22, (this.duration / 1000).toFixed(1), hud).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.countText = this.add.text(width / 2, 56, '0', { fontFamily: TITLE_FONT, fontSize: '48px', color: '#ffffff' })
      .setOrigin(0.5, 0).setDepth(70).setShadow(4, 4, C.night, 0, true, true);
    this.comboText = this.add.text(width / 2, 114, '', { ...hud, color: '#f2c14e' }).setOrigin(0.5, 0).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 18, `BEST ${loadBest(GAME_ID)}`, hud).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 44, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setDepth(70);
    this.add.text(width / 2, 520, 'Alternate 6 and 7. Same key twice does not count.  Hit 67!', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' })
      .setOrigin(0.5).setDepth(30).setShadow(1, 1, C.night, 0, true, true);

    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Digit6' || e.code === 'Numpad6' || e.key === '6') this.press(6);
      else if (e.code === 'Digit7' || e.code === 'Numpad7' || e.key === '7') this.press(7);
    });
    kb.on('keydown-ESC', () => this.backToHub());

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width, height } = this.scale;
    const steps = ['3', '2', '1', 'GO!'];
    this.say('Ready? Six... seven...', 1800);
    steps.forEach((s, i) => this.time.delayedCall(500 + i * 650, () => {
      const go = i === steps.length - 1;
      sfx.countdown(go);
      const t = this.add.text(width / 2, height / 2 - 60, s, { fontFamily: TITLE_FONT, fontSize: go ? '64px' : '56px', color: go ? '#f2c14e' : '#ffffff' })
        .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true).setScale(1.6);
      this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 420, duration: 200, onComplete: () => t.destroy() });
      if (go) {
        this.phase = 'play';
        this.endsAt = this.time.now + this.duration;
      }
    }));
  }

  update(): void {
    if (this.phase !== 'play') return;
    const left = Math.max(0, this.endsAt - this.time.now);
    this.timeText.setText((left / 1000).toFixed(1));
    this.timeBar.setSize(512 * (left / this.duration), 14);
    this.timeBar.setFillStyle(left < 3000 ? 0xd23b3b : left < 6000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 3 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left <= 0) this.finish();
  }

  private press(d: Digit): void {
    this.pushKey(d);
    if (this.phase !== 'play') return;

    if (this.last === d) {
      // same key twice: doesn't count, combo gone
      this.misses++;
      if (this.combo >= 6 && this.time.now - this.lastBrokeLine > 1200) {
        this.say(Phaser.Utils.Array.GetRandom(HUY_STORY.broke), 900);
        this.lastBrokeLine = this.time.now;
      }
      this.combo = 0;
      sfx.wrong();
      this.keys[d].face.setFillStyle(0xe06a6a);
      this.time.delayedCall(90, () => this.keys[d].face.setFillStyle(0xf4f6fb));
      this.cameras.main.shake(70, 0.003);
      this.updateHud();
      return;
    }

    this.last = d;
    this.count++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (d === 6) sfx.six(); else sfx.seven();
    if (this.combo > 0 && this.combo % 10 === 0) sfx.combo(this.combo / 10);
    this.highlightNext();
    this.animateHuy(d);
    if (this.count % 2 === 0) this.addToPile();

    const m = HUY_STORY.milestones[this.nextMilestone];
    if (m && this.count >= m.at) {
      this.nextMilestone++;
      if (m.at !== MAGIC) this.say(m.line, 900);
    }
    if (this.count === MAGIC && !this.hitMagic) this.sixSeven();
    this.tweens.killTweensOf(this.countText);
    this.countText.setScale(1.25);
    this.tweens.add({ targets: this.countText, scale: 1, duration: 90 });
    this.updateHud();
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.timeText.setText('0.0');
    this.timeBar.setSize(0, 14);
    const { width, height } = this.scale;
    const isBest = saveBest(GAME_ID, this.count);
    const best = loadBest(GAME_ID);
    const rank = [...HUY_STORY.ranks].reverse().find((r) => this.count >= r.min)!;

    const timeUp = this.add.text(width / 2, height / 2 - 60, "TIME'S UP!", { fontFamily: TITLE_FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true);
    this.huy.setFrame(0);

    this.time.delayedCall(900, () => {
      timeUp.destroy();
      if (this.count >= MAGIC) sfx.sixSeven();
      sfx.fanfare();
      const pw = 620, ph = 310, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(90);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(91);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(92);

      txt(x0 + 24, y0 + 24, this.count >= MAGIC ? '67 REACHED!' : 'TIME UP!', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + 24, y0 + 66, `Presses: ${this.count}   (${(this.count / (this.duration / 1000)).toFixed(1)}/s)`, 22);
      txt(x0 + 24, y0 + 98, `Best combo: ${this.bestCombo}   Doubles: ${this.misses}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 126, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
      txt(x0 + 24, y0 + 156, `Rank: ${rank.title}`, 22, '#9be37a');
      this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(92);
      this.add.image(x0 + pw - 148, y0 + 26, HUY_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(93);
      txt(x0 + 24, y0 + 200, `${HUY_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
      txt(x0 + 24, y0 + ph - 36, 'Enter: back to campus     R: run it back', 16, '#f2c14e');

      // short delay so a late 6/7 press doesn't skip the results
      openPackIfEarned(this, () => {
        const kb = this.input.keyboard!;
        kb.once('keydown-ENTER', () => this.backToHub());
        kb.once('keydown-R', () => this.scene.restart());
        this.input.once('pointerdown', () => this.backToHub());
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
  /** The big moment: 67 presses. */
  private sixSeven(): void {
    this.hitMagic = true;
    sfx.sixSeven();
    this.cameras.main.shake(450, 0.012);
    this.cameras.main.flash(200, 255, 240, 200);
    this.say(HUY_STORY.milestones.find((m) => m.at === MAGIC)?.line ?? '67!', 1600);
    const { width } = this.scale;
    const t = this.add.text(width / 2, 230, '6 7 !', { fontFamily: TITLE_FONT, fontSize: '72px', color: '#f2c14e' })
      .setOrigin(0.5).setDepth(88).setShadow(6, 6, C.night, 0, true, true).setScale(0.2).setAngle(-8);
    this.tweens.add({ targets: t, scale: 1.2, angle: 6, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, y: 190, delay: 900, duration: 400, onComplete: () => t.destroy() });
    for (let i = 0; i < 40; i++) {
      const f = this.add.image(width / 2, 230, 'snowflake').setScale(Phaser.Math.Between(2, 5)).setDepth(87).setTint(i % 2 ? 0xffffff : 0xf2c14e);
      const a = (i / 40) * Math.PI * 2;
      this.tweens.add({ targets: f, x: width / 2 + Math.cos(a) * 360, y: 230 + Math.sin(a) * 180, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => f.destroy() });
    }
  }

  private animateHuy(d: Digit): void {
    this.huy.setFrame(d === 6 ? 1 : 2);
    this.huy.setScale(HUY.scale * 1.04, HUY.scale * 0.96);
    this.tweens.killTweensOf(this.huy);
    this.tweens.add({ targets: this.huy, scaleX: HUY.scale, scaleY: HUY.scale, duration: 90 });
    this.huyIdle?.remove();
    this.huyIdle = this.time.delayedCall(350, () => this.huy.setFrame(0));
  }

  private addToPile(): void {
    const i = this.pile.length;
    let row = 0, inRow = i;
    while (row < PILE_ROWS.length && inRow >= PILE_ROWS[row]) inRow -= PILE_ROWS[row++];
    if (row >= PILE_ROWS.length) return; // pile is full (72+), it's fine
    const n = PILE_ROWS[row];
    const x = PILE.x + (inRow - (n - 1) / 2) * PILE.step;
    const y = PILE.y - row * 20;
    const key = i % 3 === 2 ? `gift-${(i / 3) % 3 | 0}` : 'snowball';
    const item = this.add.image(x, y - 90, key).setOrigin(0.5, 1).setScale(2.5).setDepth(6 + row * 0.1);
    this.tweens.add({ targets: item, y, duration: 220, ease: 'Bounce.easeOut' });
    this.pile.push(item);
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(110, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.8);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  private updateHud(): void {
    this.countText.setText(String(this.count)).setColor(this.count >= MAGIC ? '#f2c14e' : '#ffffff');
    this.comboText.setText(this.combo >= 4 ? `COMBO ${this.combo}` : '');
  }

  // ---- keys ----------------------------------------------------------------------------
  private makeKey(x: number, d: Digit): KeyCap {
    const { w, h, depth } = KEYS;
    const glow = this.add.rectangle(0, 0, w + 20, h + depth + 20, 0xf2c14e, 0).setStrokeStyle(4, 0xf2c14e).setOrigin(0.5);
    const base = this.add.rectangle(0, depth / 2, w, h + depth, 0x8d96aa).setStrokeStyle(4, 0x2b1b3d);
    const face = this.add.rectangle(0, 0, w - 4, h - 4, 0xf4f6fb);
    const shade = this.add.rectangle(w / 2 - 12, 0, 16, h - 4, 0xd4dae6);
    const light = this.add.rectangle(-w / 2 + 10, -h / 2 + 10, w - 36, 6, 0xffffff);
    const label = this.add.text(-6, 0, String(d), { fontFamily: TITLE_FONT, fontSize: '56px', color: '#2b1b3d' }).setOrigin(0.5);
    // a tiny holly sprig on each keycap
    const holly = this.add.image(w / 2 - 22, -h / 2 + 18, 'holly').setScale(2.5);
    const cap = this.add.container(0, 0, [face, shade, light, label, holly]);
    const root = this.add.container(x, KEYS.y, [glow, base, cap]).setDepth(10);
    base.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.press(d));
    this.add.image(x, KEYS.y + h / 2 + depth + 4, 'shadow').setScale(9, 3).setDepth(9).setAlpha(0.6);
    return { root, cap, face, glow };
  }

  private pushKey(d: Digit): void {
    const k = this.keys[d];
    this.tweens.killTweensOf(k.cap);
    k.cap.y = KEYS.depth - 2;
    this.tweens.add({ targets: k.cap, y: 0, duration: 80, delay: 30 });
  }

  /** Gold outline on the key you should press next. */
  private highlightNext(): void {
    const next: Digit | null = this.last === 6 ? 7 : this.last === 7 ? 6 : null;
    for (const d of [6, 7] as const) this.keys[d].glow.setVisible(next === null || next === d);
  }

  // ---- scenery -------------------------------------------------------------------------
  /** VinUni Lake at dusk, frozen over: far bank with pines and the I tower, ice, snowy bank in front. */
  private drawLake(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    // sky bands
    const sky = [0x10203a, 0x162a4a, 0x1d3660, 0x26457a, 0x30558e];
    sky.forEach((c, i) => g.fillStyle(c).fillRect(0, i * 36, width, 36));
    g.fillStyle(0x30558e).fillRect(0, 180, width, HORIZON - 180);
    // stars
    const rnd = new Phaser.Math.RandomDataGenerator(['six-seven']);
    for (let i = 0; i < 60; i++) {
      g.fillStyle(0xffffff, rnd.realInRange(0.3, 0.9)).fillRect(rnd.between(0, width) & ~1, rnd.between(0, 150) & ~1, 2, 2);
    }
    // far bank: the I tower on the left, pines along the shore
    g.fillStyle(0x223a5c).fillRect(150, 70, 56, HORIZON - 70);
    g.fillStyle(0x2b476e).fillRect(150, 70, 10, HORIZON - 70);
    for (let y = 84; y < HORIZON - 10; y += 14) for (let x = 162; x < 200; x += 12) g.fillStyle(0xf2c14e, rnd.frac() < 0.4 ? 0.9 : 0.15).fillRect(x, y, 6, 6);
    g.fillStyle(0x223a5c).fillRect(166, 52, 24, 18).fillRect(176, 36, 4, 16);
    g.fillStyle(0xd23b3b).fillRect(176, 32, 4, 4);
    g.fillStyle(0x1b3150).fillRect(0, HORIZON - 14, width, 14);
    for (let x = -10; x < width; x += rnd.between(22, 34)) {
      if (x > 130 && x < 220) continue;
      const h = rnd.between(30, 58);
      for (let j = 0; j < h; j += 4) {
        const half = Math.round(((j / h) * 14) / 2) * 2 + 2;
        g.fillStyle(0x163050).fillRect(x + 14 - half, HORIZON - 14 - h + j, half * 2, 4);
      }
      g.fillStyle(0xe8f1fb).fillRect(x + 12, HORIZON - 14 - h, 4, 4);
    }
    g.fillStyle(0xd1e0f0).fillRect(0, HORIZON - 6, width, 6);
    // ice
    g.fillStyle(0x9fd6f2).fillRect(0, HORIZON, width, SHORE - HORIZON);
    g.fillStyle(0x86c6e8);
    for (let y = HORIZON + 10; y < SHORE; y += 16) g.fillRect(0, y, width, 4);
    g.fillStyle(0xd4f0ff);
    for (let i = 0; i < 18; i++) g.fillRect(rnd.between(0, width) & ~3, rnd.between(HORIZON + 4, SHORE - 10) & ~3, rnd.between(4, 16) * 4, 4);
    // cracks
    g.fillStyle(0x5aa0c8);
    for (let c = 0; c < 5; c++) {
      let x = rnd.between(80, width - 80) & ~1, y = rnd.between(HORIZON + 20, SHORE - 30) & ~1;
      for (let s = 0; s < 14; s++) { g.fillRect(x, y, 2, 2); x += rnd.pick([-2, 0, 2, 2]); y += rnd.pick([0, 2, 2]); }
    }
    // reflections of the tower lights
    g.fillStyle(0xf2c14e, 0.35).fillRect(170, HORIZON + 6, 4, 20).fillRect(186, HORIZON + 14, 4, 14);
    // snowy bank in front, with a lumpy edge
    g.fillStyle(0xb9cde3).fillRect(0, SHORE, width, height - SHORE);
    for (let x = 0; x < width; x += 32) {
      const bump = (x / 32) % 3 === 0 ? 8 : (x / 32) % 3 === 1 ? 4 : 0;
      g.fillStyle(0xe8f1fb).fillRect(x, SHORE - bump, 32, height - SHORE + bump);
      g.fillStyle(0xffffff).fillRect(x, SHORE - bump, 32, 4);
    }
    g.fillStyle(0xd1e0f0);
    for (let i = 0; i < 26; i++) g.fillRect(rnd.between(0, width) & ~3, rnd.between(SHORE + 20, height - 8) & ~3, rnd.between(2, 6) * 4, 4);
    // a little sign: "VinUni Lake"
    g.fillStyle(0x6b4329).fillRect(886, 300, 6, 60);
    g.fillStyle(0x2b1b3d).fillRect(842, 286, 96, 32);
    g.fillStyle(0x8a5a3b).fillRect(846, 290, 88, 24);
    g.fillStyle(0xe8f1fb).fillRect(842, 282, 96, 6);
    this.add.text(890, 302, 'VINUNI LAKE', { fontFamily: FONT, fontSize: '12px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(1);

    // gentle snowfall
    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 20, max: 50 }, speedX: { min: -12, max: 12 },
      scale: { min: 1, max: 3 }, alpha: { min: 0.5, max: 1 }, frequency: 90,
    }).setDepth(40);
  }
}

/** Snowballs, small gifts for the pile and a holly sprig for the keycaps. */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('snowball')) return;
  makeCanvasTexture(scene, 'snowball', 12, 12, (c) => {
    c.fillStyle = '#e8f1fb'; c.fillRect(3, 1, 6, 10); c.fillRect(1, 3, 10, 6); c.fillRect(2, 2, 8, 8);
    c.fillStyle = '#b9cde3'; c.fillRect(7, 6, 3, 3); c.fillRect(4, 9, 5, 1);
    c.fillStyle = '#ffffff'; c.fillRect(3, 3, 2, 2);
    outlineCanvas(c, 12, 12);
  });
  const gifts: [string, string, string][] = [['#d23b3b', '#f2c14e', '#9e2a2a'], ['#2f8f4e', '#f4f4f4', '#1f6b3a'], ['#5aa9e6', '#d23b3b', '#3a7fb8']];
  gifts.forEach(([box, ribbon, dark], i) => makeCanvasTexture(scene, `gift-${i}`, 12, 13, (c) => {
    c.fillStyle = box; c.fillRect(1, 3, 10, 9);
    c.fillStyle = dark; c.fillRect(9, 3, 2, 9); c.fillRect(1, 11, 10, 1);
    c.fillStyle = ribbon; c.fillRect(5, 3, 2, 9); c.fillRect(1, 6, 10, 2); c.fillRect(3, 1, 2, 2); c.fillRect(7, 1, 2, 2);
    outlineCanvas(c, 12, 13);
  }));
  makeCanvasTexture(scene, 'holly', 9, 7, (c) => {
    c.fillStyle = '#2f8f4e'; c.fillRect(0, 2, 4, 3); c.fillRect(5, 2, 4, 3);
    c.fillStyle = '#1f6b3a'; c.fillRect(3, 4, 1, 1); c.fillRect(8, 4, 1, 1);
    c.fillStyle = '#d23b3b'; c.fillRect(3, 0, 2, 2); c.fillRect(5, 1, 2, 2);
    outlineCanvas(c, 9, 7);
  });
}
