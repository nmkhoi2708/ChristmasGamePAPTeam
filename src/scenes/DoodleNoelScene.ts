import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { DUYD_KEY, DUYD_PORTRAIT } from '../gfx/duyd';
import { DUYD_STORY } from '../story/duyd';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture, outlineCanvas } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { type Pt, type Sym, recognise } from '../game/gesture';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'doodle-noel';
const DURATION = 60_000;
const HEARTS = 3;

// Layout (screen px)
const GROUND = 250; // where the snowy plaza starts (D Building above)
const DUY = { x: 480, y: 420, scale: 3.5 };
/** Snowmen stop (and hit) when they get this close to Duy. */
const REACH = 44;

interface Snowman {
  body: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  signs: Phaser.GameObjects.Container;
  syms: Sym[];
  icons: Phaser.GameObjects.Image[];
  speed: number;
  dead: boolean;
}

/** How hard each moment of the run is: spawn gap (ms), walk speed (px/s), signs per snowman, which signs. */
function difficulty(t: number): { gap: number; speed: number; maxSigns: number; pool: Sym[] } {
  if (t < 12_000) return { gap: 2000, speed: 38, maxSigns: 1, pool: ['h', 'v'] };
  if (t < 25_000) return { gap: 1700, speed: 44, maxSigns: 2, pool: ['h', 'v', 'u', 'n'] };
  if (t < 40_000) return { gap: 1450, speed: 50, maxSigns: 2, pool: ['h', 'v', 'u', 'n', 'star'] };
  if (t < 50_000) return { gap: 1250, speed: 56, maxSigns: 3, pool: ['h', 'v', 'u', 'n', 'star'] };
  return { gap: 1050, speed: 62, maxSigns: 3, pool: ['h', 'v', 'u', 'n', 'star'] };
}
const WAVES = [12_000, 25_000, 40_000];

/** Doodle Noel: snowmen walk in from both sides with signs over their heads. Draw a sign anywhere to pop it. */
export class DoodleNoelScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private phase: 'countdown' | 'play' | 'over' = 'countdown';
  private startedAt = 0;
  private nextSpawn = 0;
  private hearts = HEARTS;
  private score = 0;
  private melted = 0;
  private bestCombo = 0;
  private wave = 0;
  private warned = false;
  private lastSecond = 0;
  private snowmen: Snowman[] = [];
  private stroke: Pt[] | null = null;

  private ink!: Phaser.GameObjects.Graphics;
  private duy!: Phaser.GameObjects.Sprite;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private heartIcons: Phaser.GameObjects.Image[] = [];

  constructor() {
    super(SCENES.doodleNoel);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'countdown';
    this.hearts = HEARTS;
    this.score = 0;
    this.melted = 0;
    this.bestCombo = 0;
    this.wave = 0;
    this.warned = false;
    this.lastSecond = 0;
    this.snowmen = [];
    this.stroke = null;
    this.heartIcons = [];
    makeTextures(this);

    const { width } = this.scale;
    this.drawPlaza();

    // Duy (D) in the middle, the snowmen's target
    this.add.image(DUY.x, DUY.y - 2, 'shadow').setScale(DUY.scale * 0.9).setDepth(DUY.y - 1);
    this.duy = this.add.sprite(DUY.x, DUY.y, DUYD_KEY, 0).setOrigin(0.5, 1).setScale(DUY.scale).setDepth(DUY.y);
    this.tweens.add({ targets: this.duy, scaleY: DUY.scale * 1.03, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.easeInOut' });

    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-20, 24, 0, 0, 16, 0, 4, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 260 } }).setOrigin(0.5);
    this.bubble = this.add.container(DUY.x + 60, DUY.y - 36 * DUY.scale - 40, [bubbleBg, tail, this.bubbleText]).setDepth(900).setAlpha(0);

    // HUD
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.add.rectangle(width / 2, 14, 420, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.timeBar = this.add.rectangle(width / 2 - 206, 18, 412, 14, 0x2ecc71).setOrigin(0, 0).setDepth(1001);
    this.timeText = this.add.text(width / 2 + 222, 18, '60', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 14, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(1000).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 46, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px', color: '#dbe9f7' }).setOrigin(1, 0).setDepth(1000);
    for (let i = 0; i < HEARTS; i++) this.heartIcons.push(this.add.image(24 + i * 34, 26, 'dn-heart').setScale(3).setDepth(1000));
    this.add.text(20, 46, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setDepth(1000);
    // the cheat sheet of signs along the bottom
    const legend: [Sym, string][] = [['h', 'line'], ['v', 'line'], ['u', 'curve'], ['n', 'curve'], ['star', 'star']];
    this.add.rectangle(width / 2, 516, 520, 36, 0x0b1626, 0.6).setDepth(1000);
    legend.forEach(([s, name], i) => {
      const x = width / 2 - 208 + i * 104;
      this.add.image(x, 516, `sym-${s}`).setScale(2).setDepth(1001);
      this.add.text(x + 16, 516, name, { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setOrigin(0, 0.5).setDepth(1001);
    });

    // drawing: anywhere on screen
    this.ink = this.add.graphics().setDepth(950);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.penDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.penMove(p));
    this.input.on('pointerup', () => this.penUp());
    this.input.on('pointerupoutside', () => this.penUp());
    this.input.keyboard!.on('keydown-ESC', () => this.backToHub());

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width, height } = this.scale;
    const steps = ['3', '2', '1', 'DRAW!'];
    this.say(DUYD_STORY.start, 1800);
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
        this.nextSpawn = this.time.now + 300;
      }
    }));
  }

  update(_t: number, dtMs: number): void {
    if (this.phase !== 'play') return;
    const elapsed = this.time.now - this.startedAt;
    const left = Math.max(0, DURATION - elapsed);
    this.timeText.setText(String(Math.ceil(left / 1000)));
    this.timeBar.setSize(412 * (left / DURATION), 14);
    this.timeBar.setFillStyle(left < 10_000 ? 0xd23b3b : left < 25_000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 5 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left < 10_000 && !this.warned) { this.warned = true; this.say(DUYD_STORY.lastSeconds, 1400); }
    if (this.wave < WAVES.length && elapsed >= WAVES[this.wave]) {
      this.say(DUYD_STORY.wave[Math.min(this.wave, DUYD_STORY.wave.length - 1)], 1400);
      this.wave++;
    }
    if (left <= 0) return this.finish(true);

    if (this.time.now >= this.nextSpawn) {
      const d = difficulty(elapsed);
      if (this.lv2) { d.gap *= 0.8; d.speed *= 1.25; d.maxSigns = Math.min(3, d.maxSigns + 1); d.pool = ['h', 'v', 'u', 'n', 'star']; }
      this.spawn(d);
      this.nextSpawn = this.time.now + d.gap * Phaser.Math.FloatBetween(0.8, 1.2);
    }

    const dt = dtMs / 1000;
    for (const s of this.snowmen) {
      if (s.dead) continue;
      const dx = DUY.x - s.body.x, dy = DUY.y - s.body.y;
      const dist = Math.hypot(dx, dy);
      if (dist < REACH) { this.reach(s); continue; }
      s.body.x += (dx / dist) * s.speed * dt;
      s.body.y += (dy / dist) * s.speed * dt;
      s.body.setDepth(s.body.y);
      s.shadow.setPosition(s.body.x, s.body.y - 1).setDepth(s.body.y - 1);
      // waddle
      s.sprite.setAngle(Math.sin(this.time.now / 140 + s.speed) * 6);
    }
    this.snowmen = this.snowmen.filter((s) => !s.dead);
  }

  private spawn(d: ReturnType<typeof difficulty>): void {
    const { width } = this.scale;
    const left = Math.random() < 0.5;
    const x = left ? -30 : width + 30;
    const y = Phaser.Math.Between(GROUND + 60, 470);
    const n = Phaser.Math.Between(1, d.maxSigns);
    const syms: Sym[] = [];
    for (let i = 0; i < n; i++) {
      // stars stay rare: at most one per snowman, and only half the time they're rolled
      let s = Phaser.Utils.Array.GetRandom(d.pool) as Sym;
      if (s === 'star' && (syms.includes('star') || Math.random() < 0.5)) s = Phaser.Utils.Array.GetRandom(['h', 'v', 'u', 'n']) as Sym;
      syms.push(s);
    }
    const shadow = this.add.image(x, y - 1, 'shadow').setScale(4);
    const sprite = this.add.image(0, 0, 'dn-snowman').setOrigin(0.5, 1).setScale(4).setFlipX(!left);
    const icons = syms.map((s, i) => this.add.image((i - (n - 1) / 2) * 30, 0, `sym-${s}`).setScale(2));
    const board = this.add.rectangle(0, 0, n * 30 + 10, 32, 0xfdf8ec).setStrokeStyle(3, 0x2b1b3d);
    const signs = this.add.container(0, -122, [board, ...icons]);
    const body = this.add.container(x, y, [sprite, signs]).setDepth(y);
    this.snowmen.push({ body, sprite, shadow, signs, syms, icons, speed: d.speed * Phaser.Math.FloatBetween(0.9, 1.15), dead: false });
  }

  /** A finished stroke: read it, and pop that sign off every snowman whose next sign it is. */
  private cast(sym: Sym | null, at: Pt): void {
    if (!sym) {
      this.floatText(at.x, at.y, '?', '#dbe9f7');
      return;
    }
    const hits = this.snowmen.filter((s) => !s.dead && s.syms[0] === sym);
    this.flashSym(sym, at);
    if (!hits.length) {
      sfx.wrong();
      if (Math.random() < 0.4) this.say(Phaser.Utils.Array.GetRandom(DUYD_STORY.miss), 900);
      return;
    }
    sfx.dashCoin(hits.length);
    let meltedNow = 0;
    for (const s of hits) {
      s.syms.shift();
      const icon = s.icons.shift()!;
      this.tweens.add({ targets: icon, y: icon.y - 30, alpha: 0, scale: 3, duration: 250, onComplete: () => icon.destroy() });
      // knock it back a little
      const dx = s.body.x - DUY.x;
      this.tweens.add({ targets: s.body, x: s.body.x + Math.sign(dx) * 18, duration: 120, ease: 'Quad.easeOut' });
      if (!s.syms.length) { this.melt(s); meltedNow++; }
      else {
        const board = s.signs.list[0] as Phaser.GameObjects.Rectangle;
        board.setSize(s.syms.length * 30 + 10, 32).setOrigin(0.5);
        s.icons.forEach((ic, i) => this.tweens.add({ targets: ic, x: (i - (s.icons.length - 1) / 2) * 30, duration: 120 }));
      }
    }
    if (meltedNow) {
      this.bestCombo = Math.max(this.bestCombo, meltedNow);
      if (meltedNow > 1) {
        this.floatText(at.x, at.y - 30, `COMBO x${meltedNow}`, '#f2c14e');
        this.say(Phaser.Utils.Array.GetRandom(DUYD_STORY.multi), 900);
        sfx.combo(meltedNow);
        this.addScore((meltedNow - 1) * 150);
      } else if (Math.random() < 0.35) this.say(Phaser.Utils.Array.GetRandom(DUYD_STORY.melt), 800);
    }
  }

  private melt(s: Snowman): void {
    s.dead = true;
    this.melted++;
    this.addScore(100 + 50 * Math.min(this.wave, 3));
    sfx.dashCrash();
    s.signs.destroy();
    this.tweens.add({ targets: s.sprite, scaleY: 0.4, scaleX: 5.2, alpha: 0, duration: 380, ease: 'Quad.easeIn', onComplete: () => s.body.destroy() });
    // a little puddle left behind
    const puddle = this.add.image(s.body.x, s.body.y - 2, 'shadow').setScale(5, 2.5).setTint(0x9fd6f2).setAlpha(0.8).setDepth(s.body.y - 2);
    this.tweens.add({ targets: [puddle, s.shadow], alpha: 0, delay: 1200, duration: 800, onComplete: () => { puddle.destroy(); s.shadow.destroy(); } });
    for (let i = 0; i < 12; i++) {
      const f = this.add.image(s.body.x, s.body.y - 50, 'snowflake').setScale(Phaser.Math.Between(3, 5)).setDepth(s.body.y + 1);
      this.tweens.add({ targets: f, x: f.x + Phaser.Math.Between(-70, 70), y: f.y + Phaser.Math.Between(-70, 30), alpha: 0, duration: Phaser.Math.Between(350, 600), onComplete: () => f.destroy() });
    }
  }

  /** A snowman made it to Duy: lose a heart. */
  private reach(s: Snowman): void {
    s.dead = true;
    this.hearts--;
    sfx.bad();
    this.cameras.main.shake(200, 0.01);
    this.say(Phaser.Utils.Array.GetRandom(DUYD_STORY.hit), 1000);
    this.duy.setTint(0x9fd6f2);
    this.time.delayedCall(400, () => this.duy.clearTint());
    const h = this.heartIcons[this.hearts];
    if (h) { h.setTexture('dn-heart-empty'); this.tweens.add({ targets: h, scale: 4.5, yoyo: true, duration: 120 }); }
    s.signs.destroy();
    this.tweens.add({ targets: [s.body, s.shadow], alpha: 0, duration: 250, onComplete: () => { s.body.destroy(); s.shadow.destroy(); } });
    for (let i = 0; i < 14; i++) {
      const f = this.add.image(s.body.x, s.body.y - 50, 'snowflake').setScale(Phaser.Math.Between(3, 5)).setDepth(s.body.y + 1);
      this.tweens.add({ targets: f, x: f.x + Phaser.Math.Between(-60, 60), y: f.y + Phaser.Math.Between(-60, 40), alpha: 0, duration: 500, onComplete: () => f.destroy() });
    }
    if (this.hearts <= 0) this.finish(false);
  }

  private addScore(n: number): void {
    if (!n) return;
    this.score += n;
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.25);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 120 });
  }

  private finish(survived: boolean): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.penUp(true);
    const { width, height } = this.scale;
    if (survived) this.addScore(this.hearts * 250);
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...DUYD_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    if (survived) {
      // whoever is still walking melts away (no points), Duy cheers
      for (const s of this.snowmen) if (!s.dead) { s.dead = true; s.signs.destroy(); this.tweens.add({ targets: [s.body, s.shadow], alpha: 0, duration: 400 }); }
      this.cheer();
    }

    const banner = this.add.text(width / 2, height / 2 - 80, survived ? 'SAFE!' : 'SNOWED IN!', { fontFamily: TITLE_FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true);
    this.time.delayedCall(1100, () => {
      banner.destroy();
      sfx.fanfare();
      const pw = 620, ph = 320, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(1200);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(1201);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(1202);
      txt(x0 + 24, y0 + 24, survived ? 'HELD THEM OFF!' : 'SNOWED IN', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + 24, y0 + 66, `Score: ${this.score}`, 24);
      txt(x0 + 24, y0 + 100, `Melted: ${this.melted}   Best combo: x${Math.max(1, this.bestCombo)}${survived ? `   Hearts: ${this.hearts}` : ''}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 128, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
      txt(x0 + 24, y0 + 158, `Rank: ${rank.title}`, 22, '#9be37a');
      this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(1202);
      this.add.image(x0 + pw - 148, y0 + 26, DUYD_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(1203);
      txt(x0 + 24, y0 + 204, `${DUYD_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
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

  // ---- drawing -------------------------------------------------------------------------
  private penDown(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play') return;
    this.stroke = [{ x: p.x, y: p.y }];
    this.tweens.killTweensOf(this.ink);
    this.ink.clear().setAlpha(1);
  }

  private penMove(p: Phaser.Input.Pointer): void {
    if (!this.stroke || this.phase !== 'play') return;
    const last = this.stroke[this.stroke.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 3) return;
    // glowing chalk line: wide soft gold under a thin white core
    this.ink.lineStyle(12, 0xf2c14e, 0.35).lineBetween(last.x, last.y, p.x, p.y);
    this.ink.lineStyle(5, 0xffffff, 1).lineBetween(last.x, last.y, p.x, p.y);
    this.stroke.push({ x: p.x, y: p.y });
  }

  private penUp(silent = false): void {
    const s = this.stroke;
    this.stroke = null;
    if (!s) return;
    this.tweens.add({ targets: this.ink, alpha: 0, duration: 300 });
    if (silent || this.phase !== 'play' || s.length < 2) return;
    const c = s.reduce((a, q) => ({ x: a.x + q.x / s.length, y: a.y + q.y / s.length }), { x: 0, y: 0 });
    this.cast(recognise(s), c);
  }

  // ---- feedback ------------------------------------------------------------------------
  private flashSym(sym: Sym, at: Pt): void {
    const i = this.add.image(at.x, at.y, `sym-${sym}`).setScale(3).setDepth(960).setAlpha(0.9);
    this.tweens.add({ targets: i, scale: 6, alpha: 0, duration: 350, onComplete: () => i.destroy() });
  }

  private floatText(x: number, y: number, s: string, color: string): void {
    const t = this.add.text(x, y, s, { fontFamily: TITLE_FONT, fontSize: '16px', color }).setOrigin(0.5).setDepth(960).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  private cheer(): void {
    [1, 2, 1, 2, 1, 2, 0].forEach((f, i) => this.time.delayedCall(i * 160, () => this.duy.setFrame(f)));
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(110, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** Evening in front of the D Building: the building across the top, snowy plaza below. */
  private drawPlaza(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    // sky
    [0x10203a, 0x162a4a, 0x1d3660].forEach((c, i) => g.fillStyle(c).fillRect(0, i * 22, width, 22));
    const rnd = new Phaser.Math.RandomDataGenerator(['doodle-noel']);
    for (let i = 0; i < 30; i++) g.fillStyle(0xffffff, rnd.realInRange(0.3, 0.9)).fillRect(rnd.between(0, width) & ~1, rnd.between(0, 60) & ~1, 2, 2);
    // the D Building: long cream classroom block with rows of lit windows
    const top = 54, bot = GROUND;
    g.fillStyle(0xe9e2d0).fillRect(0, top, width, bot - top);
    g.fillStyle(0xd6ccb4).fillRect(0, top, width, 10);
    g.fillStyle(0xf4f4f8).fillRect(0, top - 6, width, 8); // snow on the roof edge
    for (let fl = 0; fl < 3; fl++) {
      const y = top + 20 + fl * 50;
      for (let x = 14; x < width - 20; x += 44) {
        if (fl === 2 && x > 380 && x < 560) continue;
        g.fillStyle(0x2b3a5c).fillRect(x, y, 32, 30);
        g.fillStyle(rnd.frac() < 0.55 ? 0xf2c14e : 0x3a4f78).fillRect(x + 3, y + 3, 26, 24);
        g.fillStyle(0xd6ccb4).fillRect(x + 15, y, 2, 30);
        g.fillStyle(0xf4f4f8).fillRect(x - 2, y + 30, 36, 3);
      }
    }
    // entrance with a big D over the door
    g.fillStyle(0x6b4329).fillRect(426, bot - 66, 108, 66);
    g.fillStyle(0x9fd6f2).fillRect(434, bot - 58, 44, 58).fillRect(482, bot - 58, 44, 58);
    g.fillStyle(0xd4f0ff).fillRect(438, bot - 54, 8, 40).fillRect(486, bot - 54, 8, 40);
    g.fillStyle(0x2b1b3d).fillRect(456, bot - 100, 48, 30);
    g.fillStyle(0xf2c14e).fillRect(459, bot - 97, 42, 24);
    this.add.text(480, bot - 85, 'D', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#2b1b3d' }).setOrigin(0.5).setDepth(1);
    // a wreath on each side of the door
    for (const wx of [404, 556]) {
      g.fillStyle(0x1f6b3a).fillCircle(wx, bot - 40, 12);
      g.fillStyle(0xe9e2d0).fillCircle(wx, bot - 40, 5);
      g.fillStyle(0xd23b3b).fillRect(wx - 4, bot - 30, 8, 5);
    }
    // plaza: snow with a paved path to the door
    g.fillStyle(0xe8f1fb).fillRect(0, bot, width, height - bot);
    g.fillStyle(0xd1e0f0);
    for (let i = 0; i < 40; i++) g.fillRect(rnd.between(0, width) & ~3, rnd.between(bot + 8, height - 8) & ~3, rnd.between(2, 7) * 4, 4);
    g.fillStyle(0xc7d3e0).fillRect(430, bot, 100, height - bot);
    g.fillStyle(0xaebdcd);
    for (let y = bot + 16; y < height; y += 22) g.fillRect(430, y, 100, 2);
    g.fillStyle(0xffffff).fillRect(0, bot, width, 4);
    // a few pines at the edges
    for (const [px, py] of [[40, 300], [920, 310], [70, 490], [900, 495]] as const) {
      g.fillStyle(0x6b4329).fillRect(px - 3, py, 6, 10);
      for (let j = 0; j < 40; j += 4) { const half = Math.round(((j / 40) * 20) / 2) * 2 + 2; g.fillStyle(0x1f6b3a).fillRect(px - half, py - 40 + j, half * 2, 4); }
      g.fillStyle(0xf4f4f8).fillRect(px - 2, py - 42, 4, 4);
    }
    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 20, max: 50 }, speedX: { min: -12, max: 12 },
      scale: { min: 1, max: 3 }, alpha: { min: 0.5, max: 1 }, frequency: 110,
    }).setDepth(940);
  }
}

/** Snowman, the five signs and hearts. */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('dn-snowman')) return;
  makeCanvasTexture(scene, 'dn-snowman', 18, 26, (c) => {
    const ball = (cx: number, cy: number, r: number) => {
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        if (x * x + y * y > r * r + r * 0.6) continue;
        c.fillStyle = x + y > r * 0.6 ? '#b9cde3' : x + y < -r * 0.8 ? '#ffffff' : '#e8f1fb';
        c.fillRect(cx + x, cy + y, 1, 1);
      }
    };
    ball(9, 19, 6); ball(9, 9, 4);
    c.fillStyle = '#2b1b3d'; c.fillRect(7, 8, 1, 1); c.fillRect(10, 8, 1, 1); // eyes
    c.fillRect(7, 11, 1, 1); c.fillRect(8, 12, 2, 1); c.fillRect(10, 11, 1, 1); // grin
    c.fillStyle = '#f08a2a'; c.fillRect(9, 9, 3, 1); // carrot
    c.fillStyle = '#2f8f4e'; c.fillRect(5, 13, 9, 2); c.fillRect(11, 14, 2, 3); // scarf
    c.fillStyle = '#2b1b3d'; c.fillRect(9, 18, 1, 1); c.fillRect(9, 21, 1, 1);
    c.fillStyle = '#26252e'; c.fillRect(5, 4, 9, 1); c.fillRect(6, 0, 7, 4); // top hat
    c.fillStyle = '#d23b3b'; c.fillRect(6, 3, 7, 1);
    c.fillStyle = '#6b4329'; for (let i = 0; i < 3; i++) { c.fillRect(2 - i, 17 - i, 1, 1); c.fillRect(15 + i, 17 - i, 1, 1); }
    outlineCanvas(c, 18, 26);
  });
  const sym = (key: string, draw: (c: CanvasRenderingContext2D) => void) => makeCanvasTexture(scene, key, 13, 13, (c) => {
    c.fillStyle = '#2b1b3d'; draw(c);
  });
  sym('sym-h', (c) => c.fillRect(1, 5, 11, 3));
  sym('sym-v', (c) => c.fillRect(5, 1, 3, 11));
  sym('sym-u', (c) => { c.fillRect(1, 2, 2, 6); c.fillRect(10, 2, 2, 6); c.fillRect(2, 8, 2, 2); c.fillRect(9, 8, 2, 2); c.fillRect(3, 10, 7, 2); });
  sym('sym-n', (c) => { c.fillRect(1, 5, 2, 6); c.fillRect(10, 5, 2, 6); c.fillRect(2, 3, 2, 2); c.fillRect(9, 3, 2, 2); c.fillRect(3, 1, 7, 2); });
  sym('sym-star', (c) => {
    c.fillStyle = '#e0a020';
    c.fillRect(6, 0, 1, 2); c.fillRect(5, 2, 3, 2); c.fillRect(0, 4, 13, 2); c.fillRect(2, 6, 9, 2); c.fillRect(3, 8, 7, 1);
    c.fillRect(2, 9, 3, 2); c.fillRect(8, 9, 3, 2); c.fillRect(1, 11, 2, 1); c.fillRect(10, 11, 2, 1);
  });
  const heart = (key: string, fill: string, shine: boolean) => makeCanvasTexture(scene, key, 9, 8, (c) => {
    c.fillStyle = fill; c.fillRect(1, 0, 3, 1); c.fillRect(5, 0, 3, 1); c.fillRect(0, 1, 9, 3); c.fillRect(1, 4, 7, 1); c.fillRect(2, 5, 5, 1); c.fillRect(3, 6, 3, 1); c.fillRect(4, 7, 1, 1);
    if (shine) { c.fillStyle = '#ffffff'; c.fillRect(2, 1, 1, 1); }
    outlineCanvas(c, 9, 8);
  });
  heart('dn-heart', '#d23b3b', true);
  heart('dn-heart-empty', '#3a4f78', false);
}
