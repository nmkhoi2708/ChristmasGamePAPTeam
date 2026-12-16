import Phaser from 'phaser';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { PLAYER_KEY, ZEREF_PORTRAIT } from '../gfx/sprites';
import { JIMMY_KEY, JIMMY_PORTRAIT } from '../gfx/jimmy';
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
import { HIEU_KEY, HIEU_PORTRAIT } from '../gfx/hieu';
import { setLoreFlag } from '../game/polaroids';
import { loadFriends, saveFriends } from '../game/friendship';
import { FRIEND_STORY } from '../story/friends';
import { sfx } from '../audio/sfx';

const S = 2.5; // chibi scale
const BACK_ROW = [JIMMY_KEY, HUY_KEY, CHINH_KEY, DUY_KEY, CHIANH_KEY, DUYD_KEY, NAM_KEY];
const FRONT_ROW = [LONG_KEY, KIET_KEY, BACH_KEY, CHAU_KEY, QUAN_KEY, KHOI_KEY, HIEU_KEY];
const PORTRAITS: Record<string, [string, string]> = {
  jimmy: ['Jimmy', JIMMY_PORTRAIT], chianh: ['Chi Anh', CHIANH_PORTRAIT], long: ['Long', LONG_PORTRAIT], khoi: ['Khoi', KHOI_PORTRAIT],
  hieu: ['Hieu', HIEU_PORTRAIT],
};

/**
 * Side quest "Evening Dinner" (legendary 2, game/friendship.ts): once everyone is at 50 friendship, the whole team
 * sits down for dinner at the T Building and Zeref pays, like always. Ends with the Legendary 2 pack.
 */
export class DinnerScene extends Phaser.Scene {
  private steps: (() => void)[] = [];
  private box: Phaser.GameObjects.Container | null = null;
  private lines: string[] = [];
  private lineIdx = 0;
  private busy = false;
  private crowd: Phaser.GameObjects.Sprite[] = [];

  constructor() {
    super(SCENES.dinner);
  }

  create(): void {
    this.box = null;
    this.busy = true;
    this.crowd = [];
    this.canteen();
    this.steps = [
      () => this.say('Zeref', ZEREF_PORTRAIT, FRIEND_STORY.dinnerOpen),
      ...FRIEND_STORY.dinnerTalk.map((t) => () => this.say(PORTRAITS[t.who][0], PORTRAITS[t.who][1], [t.line])),
      () => this.cheers(),
      () => this.say('Zeref', ZEREF_PORTRAIT, FRIEND_STORY.dinnerClose),
      () => this.finish(),
    ];
    const kb = this.input.keyboard!;
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.advance());
    this.input.on('pointerdown', () => this.advance());
    this.cameras.main.fadeIn(600, 11, 22, 38);
    const t = this.add.text(this.scale.width / 2, 40, FRIEND_STORY.dinnerTitle, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5).setAlpha(0).setDepth(45);
    this.tweens.add({ targets: t, alpha: 1, duration: 700, hold: 1300, yoyo: true, onComplete: () => t.destroy() });
    this.time.delayedCall(2300, () => { this.busy = false; this.next(); });
  }

  private next(): void {
    this.steps.shift()?.();
  }

  private advance(): void {
    if (this.busy || !this.box) return;
    this.lineIdx++;
    if (this.lineIdx < this.lines.length) {
      (this.box.getData('text') as Phaser.GameObjects.Text).setText(this.lines[this.lineIdx]);
      sfx.tick();
      return;
    }
    this.box.destroy();
    this.box = null;
    this.next();
  }

  /** The T Building dining room at night: warm lights, big windows, one long table, everyone around it, Zeref at the head. */
  private canteen(): void {
    const { width: W, height: H } = this.scale;
    const g = this.add.graphics();
    g.fillStyle(0xf1ebe0).fillRect(0, 0, W, H); // warm walls
    // night windows with snow
    for (let x = 40; x < W - 100; x += 170) {
      g.fillStyle(0x14284a).fillRect(x, 150, 130, 110).lineStyle(4, 0xffffff).strokeRect(x, 150, 130, 110).lineBetween(x + 65, 150, x + 65, 260);
    }
    this.add.particles(0, 150, 'snowflake', { x: { min: 0, max: W }, lifespan: 3000, speedY: { min: 15, max: 35 }, scale: { min: 0.6, max: 1.2 }, alpha: 0.7, frequency: 120, maxAliveParticles: 40 }).setDepth(1);
    g.fillStyle(0x1d3a7a).fillRect(0, 280, W, 8);
    g.fillStyle(0xcdbfa8).fillRect(0, 288, W, H - 288); // floor
    // hanging lamps
    for (let x = 160; x < W; x += 220) {
      g.lineStyle(2, 0x6b5a48).lineBetween(x, 0, x, 70);
      g.fillStyle(0xf2c14e).fillTriangle(x - 26, 96, x + 26, 96, x, 66);
      g.fillStyle(0xfff3c4, 0.12).fillTriangle(x - 26, 96, x + 26, 96, x, 66).fillCircle(x, 120, 60);
    }
    g.setDepth(0);
    const ty = 410;
    // back row sits behind the table, the front row in front of it (backs to us), Zeref at the head
    BACK_ROW.forEach((k, i) => {
      const x = 160 + i * 100;
      this.crowd.push(this.add.sprite(x, ty - 14, k, 0).setOrigin(0.5, 1).setScale(S).setDepth(2));
    });
    const table = this.add.graphics().setDepth(3);
    table.fillStyle(0x8a5a3a).fillRect(110, ty - 30, 740, 56);
    table.fillStyle(0xffffff).fillRect(116, ty - 26, 728, 48); // tablecloth
    table.fillStyle(0xc8102e).fillRect(116, ty - 4, 728, 4); // runner
    // food: plates, bowls, a hotpot in the middle
    for (let x = 150; x < 830; x += 50) {
      table.fillStyle(0xe8edf2).fillEllipse(x, ty - 14, 30, 12).fillStyle([0xf2c14e, 0x7fd18b, 0xd86b5f, 0xc89a6a][(x / 50) % 4 | 0]).fillEllipse(x, ty - 15, 16, 6);
      table.fillStyle(0xe8edf2).fillEllipse(x + 20, ty + 10, 26, 10);
    }
    table.fillStyle(0x3a3a3a).fillEllipse(480, ty - 4, 70, 26).fillStyle(0xd86b5f).fillEllipse(480, ty - 8, 56, 16);
    const steam = this.add.particles(480, ty - 14, 'snowflake', { speedY: { min: -30, max: -15 }, speedX: { min: -6, max: 6 }, lifespan: 1400, scale: { start: 1.5, end: 3 }, alpha: { start: 0.5, end: 0 }, frequency: 160 });
    steam.setDepth(4);
    FRONT_ROW.forEach((k, i) => {
      const x = 160 + i * 106;
      this.crowd.push(this.add.sprite(x, ty + 104, k, 0).setOrigin(0.5, 1).setScale(S * 1.08).setDepth(5));
    });
    this.add.sprite(70, ty + 20, PLAYER_KEY, 0).setOrigin(0.5, 1).setScale(S).setDepth(2);
  }

  private cheers(): void {
    this.busy = true;
    sfx.fanfare();
    this.crowd.forEach((sp, i) => this.tweens.add({ targets: sp, y: sp.y - 12, yoyo: true, repeat: 3, duration: 200, delay: i * 35, ease: 'Quad.easeOut' }));
    const W = this.scale.width;
    const t = this.add.text(W / 2, 220, 'CHEERS!', { fontFamily: TITLE_FONT, fontSize: '32px', color: '#c8102e', stroke: '#ffffff', strokeThickness: 6 }).setOrigin(0.5).setDepth(40).setScale(0.2);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.easeOut', hold: 900, yoyo: true, onComplete: () => t.destroy() });
    this.time.delayedCall(1900, () => { this.busy = false; this.next(); });
  }

  /** A dialogue box at the top. */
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

  private finish(): void {
    this.busy = true;
    const f = loadFriends();
    f.dinnerDone = true;
    saveFriends(f);
    const fresh = setLoreFlag('legendary-2');
    const back = () => {
      this.cameras.main.fadeOut(400, 11, 22, 38);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
    };
    if (!fresh.length) { this.time.delayedCall(300, back); return; }
    this.time.delayedCall(500, () => {
      this.scene.launch(SCENES.pack, { cards: fresh, onDone: back });
      this.scene.bringToTop(SCENES.pack);
    });
  }
}
