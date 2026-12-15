import Phaser from 'phaser';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { PLAYER_KEY, ZEREF_PORTRAIT } from '../gfx/sprites';
import { JIMMY_KEY } from '../gfx/jimmy';
import { HUY_KEY } from '../gfx/huy';
import { CHINH_KEY } from '../gfx/chinh';
import { DUY_KEY } from '../gfx/duy';
import { CHIANH_KEY, CHIANH_PORTRAIT } from '../gfx/chianh';
import { DUYD_KEY } from '../gfx/duyd';
import { NAM_KEY } from '../gfx/nam';
import { LONG_KEY, LONG_PORTRAIT } from '../gfx/long';
import { KIET_KEY } from '../gfx/kiet';
import { BACH_KEY } from '../gfx/bach';
import { CHAU_KEY } from '../gfx/chau';
import { QUAN_KEY } from '../gfx/quan';
import { KHOI_KEY, KHOI_PORTRAIT } from '../gfx/khoi';
import { HIEU_KEY } from '../gfx/hieu';
import { polaroidFace, polaroidReal, preloadReal, prepareReal } from '../gfx/polaroidCard';
import { CARD_H } from '../gfx/polaroids';
import { POLAROIDS, cardView, loadBoard, setLoreFlag } from '../game/polaroids';
import { loadZeref, saveZeref } from '../game/zerefLore';
import { ZEREF_STORY } from '../story/zeref';
import { openPackIfEarned } from './PackOpenScene';
import { sfx } from '../audio/sfx';

const S = 2.5; // chibi scale on stage

/**
 * The Christmas Stage finale: Long calls Zeref up, the "Christmas show" turns out to be for him, Chi Anh hands
 * over the guidebook (every polaroid collected so far, page by page), then the credits. E / click advances.
 */
export class FinaleScene extends Phaser.Scene {
  private steps: (() => void)[] = [];
  private box: Phaser.GameObjects.Container | null = null;
  private lines: string[] = [];
  private lineIdx = 0;
  private skip: (() => void) | null = null;
  private crowd: Phaser.GameObjects.Sprite[] = [];
  private zeref!: Phaser.GameObjects.Sprite;

  constructor() {
    super(SCENES.finale);
  }

  /** The real photo pages of every collected card, for the guidebook at the end. */
  preload(): void {
    const board = loadBoard();
    preloadReal(this, POLAROIDS.filter((p) => board.collected.includes(p.id)).map((p) => cardView(p, board)));
  }

  create(): void {
    const { width: W, height: H } = this.scale;
    this.box = null;
    this.skip = null;
    this.crowd = [];

    // night sky, a few stars, falling snow
    this.add.rectangle(0, 0, W, H, 0x0b1626).setOrigin(0);
    this.add.rectangle(0, H * 0.45, W, H * 0.55, 0x14284a).setOrigin(0);
    for (let i = 0; i < 40; i++) {
      const st = this.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(0, 200), 2, 2, 0xffffff, Phaser.Math.FloatBetween(0.3, 0.9));
      this.tweens.add({ targets: st, alpha: 0.1, yoyo: true, repeat: -1, duration: Phaser.Math.Between(700, 1600) });
    }
    this.add.rectangle(0, 440, W, H - 440, 0xeef4fb).setOrigin(0);
    this.add.particles(0, -10, 'snowflake', { x: { min: 0, max: W }, lifespan: 9000, speedY: { min: 25, max: 60 }, speedX: { min: -15, max: 15 }, scale: { min: 1, max: 2.5 }, alpha: { min: 0.5, max: 0.95 }, frequency: 60 }).setDepth(40);

    // the stage, Long with the mic on it, the whole team in the crowd (Kiet only if he agreed to come)
    this.add.image(W / 2, 400, 'xmas-stage').setOrigin(0.5, 1).setScale(3);
    this.add.sprite(W / 2 - 120, 330, LONG_KEY, 0).setOrigin(0.5, 1).setScale(S);
    const lore = loadZeref();
    const crowdKeys = [JIMMY_KEY, HUY_KEY, CHINH_KEY, DUY_KEY, CHIANH_KEY, DUYD_KEY, NAM_KEY, BACH_KEY, CHAU_KEY, QUAN_KEY, KHOI_KEY, HIEU_KEY, ...(lore.kietComing ? [KIET_KEY] : [])];
    crowdKeys.forEach((k, i) => {
      const x = 60 + (i * (W - 120)) / (crowdKeys.length - 1);
      const sp = this.add.sprite(x, 520 + (i % 2) * 8, k, 0).setOrigin(0.5, 1).setScale(S).setDepth(20);
      this.crowd.push(sp);
    });
    this.zeref = this.add.sprite(W + 40, 330, PLAYER_KEY, 6).setOrigin(0.5, 1).setScale(S).setFlipX(true);

    const title = this.add.text(W / 2, 40, 'CHRISTMAS EVE · THE CHRISTMAS STAGE', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: title, alpha: 1, duration: 800, hold: 1800, yoyo: true });

    const F = ZEREF_STORY.finale;
    this.steps = [
      () => this.say('Long', LONG_PORTRAIT, F.callUp),
      () => this.walkOn(),
      () => this.dropBanner(),
      () => this.say('Khoi', KHOI_PORTRAIT, F.reveal),
      () => this.say('Chi Anh', CHIANH_PORTRAIT, F.gift),
      () => this.guidebook(),
      () => this.say('Zeref', ZEREF_PORTRAIT, F.reply),
      () => this.credits(),
      () => this.finish(),
    ];
    const kb = this.input.keyboard!;
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.advance());
    this.input.on('pointerdown', () => this.advance());
    this.cameras.main.fadeIn(600, 11, 22, 38);
    this.time.delayedCall(2600, () => this.next());
  }

  private next(): void {
    const step = this.steps.shift();
    if (step) step();
  }

  private advance(): void {
    if (this.box) {
      this.lineIdx++;
      if (this.lineIdx < this.lines.length) {
        (this.box.getData('text') as Phaser.GameObjects.Text).setText(this.lines[this.lineIdx]);
        return;
      }
      this.box.destroy();
      this.box = null;
      this.next();
      return;
    }
    this.skip?.();
  }

  /** A dialogue box at the top (the crowd fills the bottom). */
  private say(name: string, portrait: string, lines: string[]): void {
    const W = this.scale.width;
    this.lines = lines;
    this.lineIdx = 0;
    const bw = 760, bh = 130;
    const bg = this.add.rectangle(0, 0, bw, bh, 0x0b1626, 0.92).setOrigin(0).setStrokeStyle(3, 0xf2c14e);
    const frame = this.add.rectangle(12, 12, 106, 106, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff);
    const face = this.add.image(14, 14, portrait).setOrigin(0).setScale(4.25);
    const nm = this.add.text(134, 12, name, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' });
    const text = this.add.text(134, 40, lines[0], { fontFamily: FONT, fontSize: '18px', color: '#ffffff', wordWrap: { width: bw - 150 } });
    const hint = this.add.text(bw - 12, bh - 10, '[E]', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setOrigin(1, 1);
    this.box = this.add.container((W - bw) / 2, 14, [bg, frame, face, nm, text, hint]).setDepth(50);
    this.box.setData('text', text);
    sfx.talk();
  }

  private walkOn(): void {
    this.zeref.play('walk-side');
    this.tweens.add({
      targets: this.zeref, x: this.scale.width / 2 + 40, duration: 1800,
      onComplete: () => { this.zeref.stop(); this.zeref.setFrame(0).setFlipX(false); this.time.delayedCall(400, () => this.next()); },
    });
  }

  private dropBanner(): void {
    const W = this.scale.width;
    sfx.fanfare();
    const banner = this.add.container(W / 2, -60, [
      this.add.rectangle(0, 0, 520, 56, 0xe23b3b).setStrokeStyle(4, 0xf2c14e),
      this.add.text(0, 0, ZEREF_STORY.finale.banner, { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(0.5),
    ]).setDepth(30);
    this.tweens.add({ targets: banner, y: 190, duration: 900, ease: 'Bounce.easeOut' });
    // confetti and a cheering crowd
    this.add.particles(W / 2, 150, 'snowflake', {
      tint: [0xf2c14e, 0xff6a5c, 0x7fd18b, 0x5ab3e8, 0xb07af5], speed: { min: 120, max: 320 }, angle: { min: 200, max: 340 },
      gravityY: 260, lifespan: 2600, scale: { min: 2, max: 3.5 }, quantity: 4, frequency: 40, duration: 2200,
    }).setDepth(35);
    this.crowd.forEach((sp, i) => this.tweens.add({ targets: sp, y: sp.y - 14, yoyo: true, repeat: 5, duration: 220, delay: i * 40, ease: 'Quad.easeOut' }));
    this.time.delayedCall(2400, () => this.next());
  }

  /** The guidebook: every polaroid collected so far, one page at a time (E skips ahead). */
  private guidebook(): void {
    const { width: W, height: H } = this.scale;
    const board = loadBoard();
    const pages = POLAROIDS.map((p, n) => ({ p: cardView(p, board), n })).filter(({ p }) => board.collected.includes(p.id));
    const dim = this.add.rectangle(0, 0, W, H, 0x0b1626, 0.85).setOrigin(0).setDepth(60);
    const head = this.add.text(W / 2, 40, 'THE GUIDEBOOK', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5).setDepth(61);
    const count = this.add.text(W / 2, H - 40, '', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' }).setOrigin(0.5).setDepth(61);
    let i = 0;
    let card: Phaser.GameObjects.Container | null = null;
    let timer: Phaser.Time.TimerEvent | null = null;
    const done = () => {
      timer?.remove();
      this.skip = null;
      [dim, head, count].forEach((o) => o.destroy());
      card?.destroy();
      this.next();
    };
    const show = () => {
      card?.destroy();
      if (i >= pages.length) { done(); return; }
      const { p, n } = pages[i];
      // the real photo page when there is one, else the pixel example
      prepareReal(this, p);
      const real = polaroidReal(this, p, CARD_H, 2.6);
      card = (real ? this.add.container(0, 0, [real]) : polaroidFace(this, p, n, true)).setPosition(W / 2, H / 2).setScale(2.6).setDepth(61).setAngle(Phaser.Math.Between(-4, 4)).setAlpha(0);
      this.tweens.add({ targets: card, alpha: 1, duration: 250 });
      count.setText(`Page ${i + 1} of ${pages.length}   [E] next`);
      sfx.tick();
      i++;
      timer?.remove();
      timer = this.time.delayedCall(1600, show);
    };
    this.skip = show;
    show();
  }

  private credits(): void {
    const { width: W, height: H } = this.scale;
    const F = ZEREF_STORY.finale;
    this.add.rectangle(0, 0, W, H, 0x0b1626).setOrigin(0).setDepth(70);
    const parts: Phaser.GameObjects.Text[] = [];
    let y = H + 20;
    for (const [role, names] of F.credits) {
      parts.push(this.add.text(W / 2, y, role, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5).setDepth(71));
      parts.push(this.add.text(W / 2, y + 30, names, { fontFamily: FONT, fontSize: '22px', color: '#ffffff', align: 'center' }).setOrigin(0.5, 0).setDepth(71));
      y += 110;
    }
    const last = this.add.text(W / 2, y + 60, F.closing, { fontFamily: FONT, fontSize: '28px', color: '#ffffff', align: 'center', wordWrap: { width: 800 } }).setOrigin(0.5).setDepth(71);
    parts.push(last);
    const dist = y + 60 - H / 2;
    const tween = this.tweens.add({ targets: parts, y: `-=${dist}`, duration: dist * 14, ease: 'Linear', onComplete: () => { this.skip = () => { this.skip = null; this.next(); }; } });
    this.skip = () => tween.seek(tween.duration - 1);
  }

  private finish(): void {
    const lore = loadZeref();
    lore.finaleSeen = true;
    saveZeref(lore);
    setLoreFlag('finale');
    openPackIfEarned(this, () => {
      this.cameras.main.fadeOut(400, 11, 22, 38);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
    }, 300);
  }
}
