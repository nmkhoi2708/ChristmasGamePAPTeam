import Phaser from 'phaser';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { ITEM_SIZE, itemKey } from '../gfx/items';
import {
  CHIANH_LEVEL2_DELIVERIES, NPC_NAMES, NPC_SPOTS, TOKENS, type ZerefState, incomingFor, isEarned, level2Open, loadZeref, tokenDef,
} from '../game/zerefLore';
import { sfx } from '../audio/sfx';

/*
 * The guide after a game (Khoi, 2026-12-15): right after the polaroid pack, tell the player what just happened.
 *   item screen    the item they were handed, glowing, and who to give it to
 *   level 2 screen whether that person's level 2 is open, or which item from whom it is waiting for
 * One item screen + one level 2 screen per item earned (a level 1 clear). E / Space / click goes on.
 */

export type GuideScreen = { kind: 'item'; token: string } | { kind: 'level2'; npc: string; game: string };

/**
 * The guide for every item earned since the last check (level 1 clears), marking them `guided` in `s` so the campus
 * skips its toast (the giver still hands it over in their own words there). The caller saves `s`.
 */
export function takeItemGuide(s: ZerefState): GuideScreen[] {
  const out: GuideScreen[] = [];
  for (const t of TOKENS) {
    if (!isEarned(t) || s.guided.includes(t.id) || s.announced.includes(t.id) || s.delivered.includes(t.id)) continue;
    s.guided.push(t.id);
    out.push({ kind: 'item', token: t.id }, { kind: 'level2', npc: t.from, game: t.game });
  }
  return out;
}

/** Shows the guide over `scene`, then runs `onDone` (straight away if there is nothing to show). */
export function openGuide(scene: Phaser.Scene, screens: GuideScreen[], onDone: () => void): void {
  if (!screens.length) { onDone(); return; }
  scene.scene.launch(SCENES.guide, { screens, onDone });
  scene.scene.bringToTop(SCENES.guide);
}

const W = 960, H = 540;
const GOLD = '#f2c14e';

export class GuideScene extends Phaser.Scene {
  private screens: GuideScreen[] = [];
  private onDone: () => void = () => undefined;
  private idx = 0;
  private layer!: Phaser.GameObjects.Container;
  private readyAt = 0;
  private leaving = false;

  constructor() {
    super(SCENES.guide);
  }

  init(data: { screens: GuideScreen[]; onDone?: () => void }): void {
    this.screens = data.screens;
    this.onDone = data.onDone ?? (() => undefined);
    this.idx = 0;
    this.leaving = false;
  }

  create(): void {
    const dim = this.add.rectangle(0, 0, W, H, 0x0b1626, 0).setOrigin(0).setInteractive();
    this.tweens.add({ targets: dim, fillAlpha: 0.9, duration: 250 });
    dim.on('pointerdown', () => this.next());
    for (const k of ['E', 'SPACE', 'ENTER']) this.input.keyboard!.on(`keydown-${k}`, () => this.next());
    this.show();
  }

  private next(): void {
    if (this.leaving || this.time.now < this.readyAt) return;
    if (this.idx < this.screens.length - 1) {
      this.idx++;
      const old = this.layer;
      this.tweens.add({ targets: old, alpha: 0, x: -60, duration: 200, onComplete: () => old.destroy() });
      this.show();
      return;
    }
    this.leaving = true;
    this.tweens.add({ targets: this.children.list, alpha: 0, duration: 250, onComplete: () => { this.scene.stop(); this.onDone(); } });
  }

  private show(): void {
    const s = this.screens[this.idx];
    this.layer = this.add.container(0, 0).setAlpha(0);
    this.tweens.add({ targets: this.layer, alpha: 1, duration: 220 });
    if (s.kind === 'item') this.itemScreen(s.token);
    else this.level2Screen(s.npc);
    const more = this.idx < this.screens.length - 1;
    this.layer.add(this.add.text(W / 2, H - 16, more ? 'E / click: next' : 'E / click: continue', {
      fontFamily: FONT, fontSize: '16px', color: '#dbe9f7',
    }).setOrigin(0.5, 1));
    this.readyAt = this.time.now + 600;
  }

  // ---- screen 1: the item (kept simple, Khoi: "dont need to be too complicated") -------------

  private itemScreen(id: string): void {
    const t = tokenDef(id);
    const L = this.layer;
    L.add(this.add.text(W / 2, 70, 'YOU GOT AN ITEM!', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5).setShadow(2, 2, '#2b1b3d', 0, true, true));

    // the item, glowing bright: turning rays, a pulsing halo, sparkles, and the icon dropping in
    const cx = W / 2, cy = 220;
    const rays = this.add.graphics({ x: cx, y: cy }).setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      rays.fillStyle(i % 2 ? 0xf2c14e : 0xfff3c4, i % 2 ? 0.35 : 0.18);
      rays.fillTriangle(0, 0, Math.cos(a - 0.1) * 230, Math.sin(a - 0.1) * 230, Math.cos(a + 0.1) * 230, Math.sin(a + 0.1) * 230);
    }
    this.tweens.add({ targets: rays, angle: 360, duration: 16000, repeat: -1 });
    const halo = [90, 66, 46].map((r, i) => this.add.circle(cx, cy, r, 0xfff3c4, [0.12, 0.2, 0.35][i]).setBlendMode(Phaser.BlendModes.ADD));
    this.tweens.add({ targets: halo, scale: 1.15, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
    const size = 6;
    const icon = this.add.image(cx, cy, itemKey(id)).setScale(0);
    this.tweens.add({ targets: icon, scale: size, duration: 420, ease: 'Back.easeOut', onComplete: () => this.tweens.add({ targets: icon, y: cy - 6, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' }) });
    const flash = this.add.circle(cx, cy, 30, 0xffffff, 0.9).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: flash, scale: 6, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    const sparkles = this.time.addEvent({
      delay: 140, loop: true, callback: () => {
        const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 40;
        const sp = this.add.rectangle(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 4, 4, Math.random() < 0.5 ? 0xffffff : 0xf2c14e).setAngle(45);
        L.add(sp);
        this.tweens.add({ targets: sp, y: sp.y - 20, alpha: 0, scale: 0.3, duration: 700, onComplete: () => sp.destroy() });
      },
    });
    L.once(Phaser.GameObjects.Events.DESTROY, () => sparkles.remove());
    L.add([rays, ...halo, icon, flash]);
    sfx.fanfare();

    L.add(this.add.text(W / 2, cy + (ITEM_SIZE * size) / 2 + 30, t.name, { fontFamily: TITLE_FONT, fontSize: '16px', color: GOLD }).setOrigin(0.5).setShadow(2, 2, '#2b1b3d', 0, true, true));
    const where = t.to ? `Give it to ${NPC_NAMES[t.to]} (${NPC_SPOTS[t.to] ?? ''})` : 'Keep it for the finale';
    L.add(this.add.text(W / 2, cy + (ITEM_SIZE * size) / 2 + 70, where, { fontFamily: FONT, fontSize: '22px', color: '#ffffff', stroke: '#0b1626', strokeThickness: 5 }).setOrigin(0.5));
  }

  // ---- screen 2: level 2 -------------------------------------------------------------------

  private level2Screen(npc: string): void {
    const L = this.layer;
    const lore = loadZeref();
    const name = NPC_NAMES[npc];
    const open = level2Open(lore, npc);
    const cx = W / 2, cy = 190;
    const glow = this.add.circle(cx, cy, 70, open ? 0x7fd18b : 0x5a7bd6, 0.25).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, scale: 1.12, yoyo: true, repeat: -1, duration: 800, ease: 'Sine.easeInOut' });
    L.add([glow, this.padlock(cx, cy, open)]);
    L.add(this.add.text(cx, 300, open ? 'LEVEL 2 IS OPEN!' : 'LEVEL 2 IS LOCKED', {
      fontFamily: TITLE_FONT, fontSize: '16px', color: open ? '#7fd18b' : '#ff9c7a',
    }).setOrigin(0.5).setShadow(2, 2, '#2b1b3d', 0, true, true));
    let line: string;
    if (open) {
      sfx.good();
      line = `Talk to ${name} again to play it.`;
    } else {
      sfx.wrong();
      const t = incomingFor(npc);
      line = t
        ? `Bring ${name} the ${t.name} from ${NPC_NAMES[t.from]}.`
        : `Opens after ${CHIANH_LEVEL2_DELIVERIES} deliveries (${lore.delivered.length} done).`; // Chi Anh: nobody brings him anything
    }
    L.add(this.add.text(cx, 350, line, { fontFamily: FONT, fontSize: '22px', color: '#ffffff', wordWrap: { width: 760 }, align: 'center' }).setOrigin(0.5));
  }

  /** A pixel padlock, shackle up and open when `open`. */
  private padlock(x: number, y: number, open: boolean): Phaser.GameObjects.Graphics {
    const g = this.add.graphics({ x, y });
    const body = open ? 0x7fd18b : 0xc7d3e0, dark = 0x2b1b3d;
    // shackle
    g.fillStyle(dark).fillRect(-26, -54 - (open ? 14 : 0), 52, 12).fillRect(-26, -54 - (open ? 14 : 0), 12, 44).fillRect(open ? 30 : 14, -54 - (open ? 14 : 0), 12, open ? 30 : 44);
    g.fillStyle(0xaebdcd).fillRect(-22, -50 - (open ? 14 : 0), 44, 6).fillRect(-22, -50 - (open ? 14 : 0), 6, 38).fillRect(open ? 34 : 16, -50 - (open ? 14 : 0), 6, open ? 26 : 38);
    // body
    g.fillStyle(dark).fillRect(-40, -14, 80, 64);
    g.fillStyle(body).fillRect(-36, -10, 72, 56);
    g.fillStyle(0xffffff, 0.35).fillRect(-36, -10, 72, 8);
    // keyhole
    g.fillStyle(dark).fillCircle(0, 12, 8).fillRect(-3, 14, 6, 16);
    return g;
  }
}
