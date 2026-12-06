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
import { HIEU_KEY } from '../gfx/hieu';
import { setLoreFlag } from '../game/polaroids';
import { loadZeref, saveZeref } from '../game/zerefLore';
import { PARTY_STORY } from '../story/party';
import { sfx } from '../audio/sfx';

const S = 2.5; // chibi scale
const EVERYONE = [JIMMY_KEY, HUY_KEY, CHINH_KEY, DUY_KEY, CHIANH_KEY, DUYD_KEY, NAM_KEY, LONG_KEY, KIET_KEY, BACH_KEY, CHAU_KEY, QUAN_KEY, KHOI_KEY, HIEU_KEY];

/**
 * Side quest "Last Class & Christmas Party" (legendary 1, game/partyQuest.ts): Zeref's last class in a white
 * VinUni classroom in the A Building, then the party right there. Ends with the Legendary 1 pack. E / click advances.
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
      () => this.partyHere(),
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

  /** A standard white VinUni classroom: white walls, navy stripe, whiteboard, ceiling lights, rows of desks. */
  private classroom(): void {
    const { width: W, height: H } = this.scale;
    const g = this.add.graphics();
    g.fillStyle(0xf3f5f8).fillRect(0, 0, W, H); // white walls
    g.fillStyle(0xdfe4ea).fillRect(0, 0, W, 34); // ceiling
    for (let x = 60; x < W; x += 180) g.fillStyle(0xffffff).fillRect(x, 10, 120, 10).lineStyle(2, 0xc9d1db).strokeRect(x, 10, 120, 10); // lights
    g.fillStyle(0x1d3a7a).fillRect(0, 300, W, 10); // navy stripe
    g.fillStyle(0xc8102e).fillRect(0, 310, W, 4); // red line under it
    g.fillStyle(0xd9dde3).fillRect(0, 314, W, H - 314); // light grey floor
    g.lineStyle(1, 0xc5cad2);
    for (let x = 0; x < W; x += 64) g.lineBetween(x, 314, x, H);
    // windows on the left, the door on the right
    for (const wy of [70, 170]) {
      g.fillStyle(0xbcd9f0).fillRect(30, wy, 110, 80).lineStyle(4, 0xffffff).strokeRect(30, wy, 110, 80).lineBetween(85, wy, 85, wy + 80);
    }
    g.fillStyle(0xb7c1cc).fillRect(W - 120, 120, 80, 180).fillStyle(0x6b7785).fillCircle(W - 56, 215, 4);
    // the whiteboard
    g.fillStyle(0xaeb6c0).fillRect(W / 2 - 240, 70, 480, 190);
    g.fillStyle(0xffffff).fillRect(W / 2 - 232, 78, 464, 174);
    g.fillStyle(0x9aa3ae).fillRect(W / 2 - 240, 258, 480, 8); // marker tray
    g.fillStyle(0x1d3a7a).fillRect(W / 2 - 120, 254, 24, 6).fillStyle(0xc8102e).fillRect(W / 2 - 90, 254, 24, 6);
    const board = this.add.text(W / 2, 165, PARTY_STORY.board, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#1d3a7a', align: 'center', lineSpacing: 10 }).setOrigin(0.5);
    const logo = this.add.text(W - 150, 60, 'VinUni', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#1d3a7a' }).setOrigin(0.5);
    const zeref = this.add.sprite(W / 2 + 190, 330, PLAYER_KEY, 0).setOrigin(0.5, 1).setScale(S);
    this.tweens.add({ targets: zeref, scaleY: S * 1.03, yoyo: true, repeat: -1, duration: 500 });
    // three rows of white desks, everyone sitting behind one
    const parts: Phaser.GameObjects.GameObject[] = [g, board, logo, zeref];
    EVERYONE.forEach((k, i) => {
      const row = i < 5 ? 0 : i < 10 ? 1 : 2;
      const inRow = row === 2 ? 4 : 5;
      const col = row === 0 ? i : row === 1 ? i - 5 : i - 10;
      const x = W / 2 + (col - (inRow - 1) / 2) * 150 + (row === 1 ? 20 : 0);
      const y = 400 + row * 56;
      const sp = this.add.sprite(x, y, k, 0).setOrigin(0.5, 1).setScale(S * (1 + row * 0.08));
      const desk = this.add.rectangle(x, y - 12, 86, 26, 0xffffff).setStrokeStyle(2, 0x9aa3ae);
      const legs = this.add.rectangle(x, y + 8, 70, 14, 0x9aa3ae);
      parts.push(sp, legs, desk);
      this.crowd.push(sp);
    });
    this.layer = this.add.container(0, 0, parts);
    this.title(PARTY_STORY.classTitle);
  }

  /** The party, right there in the classroom: confetti, a "party time" board, everyone jumping. */
  private partyHere(): void {
    const W = this.scale.width;
    const board = this.layer.list.find((o) => o instanceof Phaser.GameObjects.Text && o.text === PARTY_STORY.board) as Phaser.GameObjects.Text | undefined;
    board?.setText(PARTY_STORY.boardParty).setColor('#c8102e');
    this.add.particles(W / 2, 40, 'snowflake', {
      tint: [0xf2c14e, 0xff6a5c, 0x7fd18b, 0x5ab3e8, 0xb07af5], speed: { min: 120, max: 320 }, angle: { min: 20, max: 160 },
      gravityY: 260, lifespan: 2600, scale: { min: 2, max: 3.5 }, quantity: 4, frequency: 40, duration: 2400,
    }).setDepth(35);
    this.crowd.forEach((sp, i) => this.tweens.add({ targets: sp, y: sp.y - 14, yoyo: true, repeat: 5, duration: 220, delay: i * 40, ease: 'Quad.easeOut' }));
    sfx.fanfare();
    this.busy = true;
    this.time.delayedCall(1800, () => { this.busy = false; this.next(); });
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
