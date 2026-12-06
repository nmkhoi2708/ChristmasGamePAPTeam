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
import { LONG_KEY } from '../gfx/long';
import { KIET_KEY } from '../gfx/kiet';
import { BACH_KEY } from '../gfx/bach';
import { CHAU_KEY } from '../gfx/chau';
import { QUAN_KEY } from '../gfx/quan';
import { KHOI_KEY, KHOI_PORTRAIT } from '../gfx/khoi';
import { setLoreFlag } from '../game/polaroids';
import { loadZeref, saveZeref } from '../game/zerefLore';
import { PARTY_STORY } from '../story/party';
import { sfx } from '../audio/sfx';

const S = 2.5; // chibi scale
const EVERYONE = [JIMMY_KEY, HUY_KEY, CHINH_KEY, DUY_KEY, CHIANH_KEY, DUYD_KEY, NAM_KEY, LONG_KEY, KIET_KEY, BACH_KEY, CHAU_KEY, QUAN_KEY, KHOI_KEY];

/**
 * Side quest "Last Class & Christmas Party" (legendary 1, game/partyQuest.ts): Zeref's last class in the
 * Auditorium, then everyone at the giant tree for the party. Ends with the Legendary 1 pack. E / click advances.
 */
export class LastClassScene extends Phaser.Scene {
  private steps: (() => void)[] = [];
  private box: Phaser.GameObjects.Container | null = null;
  private lines: string[] = [];
  private lineIdx = 0;
  private busy = false;
  private layer!: Phaser.GameObjects.Container;
  private crowd: Phaser.GameObjects.Sprite[] = [];

  constructor() {
    super(SCENES.lastClass);
  }

  create(): void {
    this.box = null;
    this.busy = true;
    this.crowd = [];
    this.steps = [
      () => this.say('Zeref', ZEREF_PORTRAIT, PARTY_STORY.lesson),
      () => this.toParty(),
      () => this.say('Khoi', KHOI_PORTRAIT, PARTY_STORY.partyKhoi),
      () => this.say('Chi Anh', CHIANH_PORTRAIT, PARTY_STORY.partyChianh),
      () => this.say('Zeref', ZEREF_PORTRAIT, PARTY_STORY.partyZeref),
      () => this.finish(),
    ];
    this.classroom();
    const kb = this.input.keyboard!;
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.advance());
    this.input.on('pointerdown', () => this.advance());
    this.cameras.main.fadeIn(600, 11, 22, 38);
    this.time.delayedCall(2200, () => { this.busy = false; this.next(); });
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

  private title(text: string): void {
    const t = this.add.text(this.scale.width / 2, 40, text, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5).setAlpha(0).setDepth(45);
    this.tweens.add({ targets: t, alpha: 1, duration: 700, hold: 1500, yoyo: true, onComplete: () => t.destroy() });
  }

  /** Part 1: the Auditorium. Zeref at the board, everyone in three rows of seats. */
  private classroom(): void {
    const { width: W, height: H } = this.scale;
    const g = this.add.graphics();
    g.fillStyle(0x2a1a2e).fillRect(0, 0, W, H); // walls
    g.fillStyle(0x4a2b3a).fillRect(0, 300, W, H - 300); // floor
    // the board
    g.fillStyle(0x6b4a2b).fillRect(W / 2 - 230, 150, 460, 150);
    g.fillStyle(0x1f4a3a).fillRect(W / 2 - 220, 158, 440, 134);
    const board = this.add.text(W / 2, 225, PARTY_STORY.board, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#eef4fb', align: 'center', lineSpacing: 10 }).setOrigin(0.5);
    // spotlights
    g.fillStyle(0xfff3c4, 0.07).fillTriangle(W / 2 - 40, 0, W / 2 - 260, 360, W / 2 + 180, 360);
    // garland over the board
    for (let i = 0; i < 12; i++) {
      const x = W / 2 - 220 + i * 40;
      this.add.circle(x, 150, 5, [0xe23b3b, 0xf2c14e, 0x7fd18b][i % 3]);
    }
    const zeref = this.add.sprite(W / 2 + 170, 330, PLAYER_KEY, 0).setOrigin(0.5, 1).setScale(S);
    this.tweens.add({ targets: zeref, scaleY: S * 1.03, yoyo: true, repeat: -1, duration: 500 });
    // seats: three rows, backs towards us, everyone's head over them
    const parts: Phaser.GameObjects.GameObject[] = [g, board, zeref];
    EVERYONE.forEach((k, i) => {
      const row = i < 5 ? 0 : i < 9 ? 1 : 2;
      const inRow = row === 0 ? 5 : 4;
      const col = row === 0 ? i : row === 1 ? i - 5 : i - 9;
      const x = W / 2 + (col - (inRow - 1) / 2) * 150 + (row === 1 ? 20 : 0);
      const y = 420 + row * 50;
      const sp = this.add.sprite(x, y, k, 0).setOrigin(0.5, 1).setScale(S * (1 + row * 0.08));
      const seat = this.add.rectangle(x, y - 14, 70, 34, 0x8a2b3a).setStrokeStyle(2, 0x3a1020);
      parts.push(sp, seat);
      this.crowd.push(sp);
    });
    this.layer = this.add.container(0, 0, parts);
    this.title(PARTY_STORY.classTitle);
  }

  /** Part 2: fade to the giant tree, everyone around it, confetti and lights. */
  private toParty(): void {
    this.busy = true;
    const cam = this.cameras.main;
    cam.fadeOut(500, 11, 22, 38);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.layer.destroy();
      this.crowd = [];
      const { width: W, height: H } = this.scale;
      this.add.rectangle(0, 0, W, H, 0x0b1626).setOrigin(0);
      for (let i = 0; i < 40; i++) {
        const st = this.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(0, 220), 2, 2, 0xffffff, Phaser.Math.FloatBetween(0.3, 0.9));
        this.tweens.add({ targets: st, alpha: 0.1, yoyo: true, repeat: -1, duration: Phaser.Math.Between(700, 1600) });
      }
      this.add.rectangle(0, 400, W, H - 400, 0xeef4fb).setOrigin(0);
      this.add.image(W / 2, 430, 'xmas-tree').setOrigin(0.5, 1).setScale(2.4);
      this.add.particles(W / 2, 200, 'snowflake', { tint: [0xf2c14e, 0xffffff], lifespan: 1200, speed: { min: 10, max: 40 }, scale: { start: 2, end: 0 }, frequency: 90 });
      this.add.particles(0, -10, 'snowflake', { x: { min: 0, max: W }, lifespan: 9000, speedY: { min: 25, max: 60 }, speedX: { min: -15, max: 15 }, scale: { min: 1, max: 2.5 }, alpha: { min: 0.5, max: 0.95 }, frequency: 70 }).setDepth(40);
      // everyone in a half-ring around the tree, Zeref in the middle front
      const all = [...EVERYONE.slice(0, 7), PLAYER_KEY, ...EVERYONE.slice(7)];
      all.forEach((k, i) => {
        const a = Math.PI * (0.08 + (0.84 * i) / (all.length - 1));
        const x = W / 2 - Math.cos(a) * 400;
        const y = 440 + Math.sin(a) * 80;
        const sp = this.add.sprite(x, y, k, 0).setOrigin(0.5, 1).setScale(S).setDepth(y);
        this.crowd.push(sp);
      });
      this.add.particles(W / 2, 120, 'snowflake', {
        tint: [0xf2c14e, 0xff6a5c, 0x7fd18b, 0x5ab3e8, 0xb07af5], speed: { min: 120, max: 320 }, angle: { min: 200, max: 340 },
        gravityY: 260, lifespan: 2600, scale: { min: 2, max: 3.5 }, quantity: 4, frequency: 40, duration: 2200,
      }).setDepth(35);
      this.crowd.forEach((sp, i) => this.tweens.add({ targets: sp, y: sp.y - 14, yoyo: true, repeat: 5, duration: 220, delay: i * 40, ease: 'Quad.easeOut' }));
      sfx.fanfare();
      cam.fadeIn(500, 11, 22, 38);
      this.title(PARTY_STORY.partyTitle);
      this.time.delayedCall(2200, () => { this.busy = false; this.next(); });
    });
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
    const lore = loadZeref();
    lore.partyDone = true;
    saveZeref(lore);
    const fresh = setLoreFlag('legendary-1');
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
