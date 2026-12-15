import Phaser from 'phaser';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { CARD_H, CARD_W, PACK_BODY_KEY, PACK_H, PACK_TEAR_Y, PACK_TOP_KEY, PACK_W } from '../gfx/polaroids';
import { polaroidBack, polaroidFace, polaroidReal, preloadReal, prepareReal } from '../gfx/polaroidCard';
import { type FreshCard, POLAROIDS, RARITIES, RARITY_ORDER, type Polaroid, loadBoard, refreshBoard, upgradeHint } from '../game/polaroids';
import { sfx } from '../audio/sfx';
import { loadZeref, saveZeref } from '../game/zerefLore';
import { openGuide, takeItemGuide } from './GuideScene';

const PACK_SCALE = 2;
const CARD_SCALE = 2.4;
const hex = (c: string) => Phaser.Display.Color.HexStringToColor(c).color;

/**
 * Call when a minigame ends (after its best score is saved). If that unlocked any polaroids, a card pack
 * drops in over the results and the player tears it open; `onDone` runs once it is closed. If nothing new
 * was unlocked, `onDone` just runs after a short delay (so a late key press doesn't skip the results).
 */
export function openPackIfEarned(scene: Phaser.Scene, onDone: () => void, delay = 700): void {
  const fresh = refreshBoard(loadBoard());
  // a level 1 clear also hands Zeref an item: the guide screens follow the pack (scenes/GuideScene.ts)
  const lore = loadZeref();
  const guide = takeItemGuide(lore);
  if (guide.length) saveZeref(lore);
  const then = () => openGuide(scene, guide, onDone);
  if (!fresh.length) {
    scene.time.delayedCall(guide.length ? Math.max(delay, 1100) : delay, then);
    return;
  }
  scene.time.delayedCall(Math.max(delay, 1100), () => {
    scene.scene.launch(SCENES.pack, { cards: fresh, onDone: then });
    scene.scene.bringToTop(SCENES.pack);
  });
}

/**
 * The pack opening: a foil pack drops in, you drag across the top (or press E / click) to tear the strip off,
 * the polaroid slides out, flips over, and shows its rarity. One card at a time if the pack holds several.
 */
export class PackOpenScene extends Phaser.Scene {
  private cards: FreshCard[] = [];
  private onDone: () => void = () => undefined;
  private phase: 'drop' | 'tear' | 'reveal' | 'shown' | 'leaving' = 'drop';
  private progress = 0;
  private lastRip = 0;
  private pack!: Phaser.GameObjects.Container;
  private top!: Phaser.GameObjects.Image;
  private body!: Phaser.GameObjects.Image;
  private ripLine!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  private dragStartX: number | null = null;
  private idx = 0;
  private shown: Phaser.GameObjects.GameObject[] = [];
  private readyAt = 0;

  constructor() {
    super(SCENES.pack);
  }

  init(data: { cards: FreshCard[]; onDone?: () => void }): void {
    this.cards = data.cards;
    this.onDone = data.onDone ?? (() => undefined);
    this.phase = 'drop';
    this.progress = 0;
    this.lastRip = 0;
    this.idx = 0;
    this.shown = [];
    this.dragStartX = null;
  }

  /** The real photo pages of the cards inside (revealed when each card flips over). */
  preload(): void {
    preloadReal(this, this.cards);
    preloadReal(this, this.cards.flatMap((c) => (c.before ? [c.before] : [])));
  }

  /** The rarest card in the pack decides the glow. */
  private get bestRarity() {
    return RARITY_ORDER[Math.max(...this.cards.map((c) => RARITY_ORDER.indexOf(c.rarity)))];
  }

  create(): void {
    for (const p of this.cards) { prepareReal(this, p); if (p.before) prepareReal(this, p.before); }
    const { width, height } = this.scale;
    const dim = this.add.rectangle(0, 0, width, height, 0x0b1626, 0).setOrigin(0).setInteractive();
    this.tweens.add({ targets: dim, fillAlpha: 0.82, duration: 300 });

    // the pack: body + the strip you tear off, origin at the top-left of the strip
    const pw = PACK_W * PACK_SCALE, ph = PACK_H * PACK_SCALE;
    this.body = this.add.image(-pw / 2, -ph / 2 + PACK_TEAR_Y * PACK_SCALE, PACK_BODY_KEY).setOrigin(0).setScale(PACK_SCALE);
    // the strip pivots on its right end as it peels away
    this.top = this.add.image(pw / 2, -ph / 2, PACK_TOP_KEY).setOrigin(1, 0).setScale(PACK_SCALE);
    this.ripLine = this.add.graphics();
    const label = this.add.text(0, -ph / 2 + 115 * PACK_SCALE, 'MEMORY PACK', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#5a1020' }).setOrigin(0.5);
    const sub = this.add.text(0, -ph / 2 + 132 * PACK_SCALE, `${this.cards.length} polaroid${this.cards.length > 1 ? 's' : ''} inside`, { fontFamily: FONT, fontSize: '16px', color: '#fff3d6' })
      .setOrigin(0.5).setShadow(1, 1, '#5a1020', 0, true, true);
    this.pack = this.add.container(width / 2, -ph, [this.body, label, sub, this.top, this.ripLine]).setDepth(5);

    this.hint = this.add.text(width / 2, height - 34, '', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', backgroundColor: '#0b1626cc', padding: { x: 10, y: 4 } })
      .setOrigin(0.5).setDepth(20);

    sfx.bells(0.1);
    this.tweens.add({
      targets: this.pack, y: height / 2 - 6, duration: 650, ease: 'Back.easeOut',
      onComplete: () => {
        this.phase = 'tear';
        this.hint.setText('Drag across the top to tear it open!   (or press E)');
        this.tweens.add({ targets: this.hint, alpha: 0.55, yoyo: true, repeat: -1, duration: 700 });
        // idle wobble so it feels like it's in your hands
        this.tweens.add({ targets: this.pack, angle: { from: -1.5, to: 1.5 }, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.easeInOut' });
        this.pointAtTear();
      },
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onDrag(p));
    this.input.on('pointerup', () => this.onUp());
    const kb = this.input.keyboard!;
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.onKey());
  }

  /** A little finger-swipe arrow along the tear line, once. */
  private pointAtTear(): void {
    const { x, y } = this.packTearWorld(0);
    const arrow = this.add.text(x, y - 18, '→', { fontFamily: TITLE_FONT, fontSize: '24px', color: '#f2c14e' }).setOrigin(0.5).setDepth(10);
    this.tweens.add({ targets: arrow, x: x + PACK_W * PACK_SCALE, duration: 900, repeat: 2, onComplete: () => arrow.destroy() });
  }

  /** Screen position of the tear line at progress t (0 = left edge, 1 = right edge). */
  private packTearWorld(t: number): { x: number; y: number } {
    const pw = PACK_W * PACK_SCALE, ph = PACK_H * PACK_SCALE;
    return { x: this.pack.x - pw / 2 + t * pw, y: this.pack.y - ph / 2 + PACK_TEAR_Y * PACK_SCALE };
  }

  // ---- tearing ---------------------------------------------------------------------------
  private onDown(p: Phaser.Input.Pointer): void {
    if (this.phase === 'tear') { this.dragStartX = p.x; return; }
    this.onKey();
  }

  private onDrag(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'tear' || this.dragStartX === null || !p.isDown) return;
    const left = this.packTearWorld(0).x;
    this.setProgress(Math.max(this.progress, (p.x - left) / (PACK_W * PACK_SCALE)));
  }

  private onUp(): void {
    if (this.phase !== 'tear' || this.dragStartX === null) return;
    this.dragStartX = null;
    // a tap (or a half-hearted drag) finishes the tear for you
    if (this.progress < 0.9) this.autoTear();
  }

  private onKey(): void {
    if (this.phase === 'tear') this.autoTear();
    else if (this.phase === 'shown' && this.time.now > this.readyAt) this.next();
  }

  private autoTear(): void {
    if (this.phase !== 'tear') return;
    const o = { t: this.progress };
    this.tweens.add({ targets: o, t: 1, duration: 520 * (1 - this.progress) + 80, ease: 'Sine.easeIn', onUpdate: () => this.setProgress(o.t) });
  }

  private setProgress(t: number): void {
    if (this.phase !== 'tear') return;
    this.progress = Phaser.Math.Clamp(t, 0, 1);
    // the strip peels up from the left as the rip runs right
    this.top.setAngle(-this.progress * 9);
    const pw = PACK_W * PACK_SCALE, ph = PACK_H * PACK_SCALE;
    const y = -ph / 2 + PACK_TEAR_Y * PACK_SCALE;
    this.ripLine.clear().fillStyle(0xfff6e6);
    for (let x = 0; x < this.progress * pw; x += 4) this.ripLine.fillRect(-pw / 2 + x, y + ((x / 4) % 3) * 2, 4, 2);
    if (this.progress - this.lastRip > 0.08) {
      this.lastRip = this.progress;
      sfx.rip(this.progress);
      const at = this.packTearWorld(this.progress);
      for (let i = 0; i < 2; i++) {
        const f = this.add.rectangle(at.x, at.y, 3, 3, 0xfff6e6).setDepth(10);
        this.tweens.add({ targets: f, x: f.x + Phaser.Math.Between(-12, 12), y: f.y + Phaser.Math.Between(-16, 4), alpha: 0, duration: 380, onComplete: () => f.destroy() });
      }
    }
    if (this.progress >= 1) this.torn();
  }

  private torn(): void {
    this.phase = 'reveal';
    this.tweens.killTweensOf(this.hint);
    this.hint.setAlpha(0);
    this.tweens.killTweensOf(this.pack);
    this.pack.setAngle(0);
    // the torn paper edge stays along the top of the body
    const pw = PACK_W * PACK_SCALE, ph = PACK_H * PACK_SCALE, ry = -ph / 2 + PACK_TEAR_Y * PACK_SCALE;
    this.ripLine.clear().fillStyle(0xfff6e6);
    for (let x = 0; x < pw; x += 4) this.ripLine.fillRect(-pw / 2 + x, ry + ((x / 4) % 3) * 2, 4, 2);
    sfx.tear();
    this.cameras.main.shake(120, 0.004);
    // the strip flies off, spinning
    const strip = this.top;
    this.tweens.add({ targets: strip, x: strip.x + 260, y: strip.y - 200, angle: 140, alpha: 0, duration: 700, ease: 'Quad.easeOut' });

    // light pouring out of the opening, in the colour of the rarest card inside
    const col = hex(RARITIES[this.bestRarity].stripe);
    const open = this.packTearWorld(0.5);
    const rays = this.add.graphics({ x: open.x, y: open.y + 10 }).setDepth(1).setBlendMode(Phaser.BlendModes.ADD).setScale(0.2).setAlpha(0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rays.fillStyle(i % 2 ? col : 0xffffff, i % 2 ? 0.5 : 0.25);
      rays.fillTriangle(0, 0, Math.cos(a - 0.12) * 420, Math.sin(a - 0.12) * 420, Math.cos(a + 0.12) * 420, Math.sin(a + 0.12) * 420);
    }
    this.tweens.add({ targets: rays, scale: 1, alpha: 1, duration: 500, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: rays, angle: 360, duration: 14000, repeat: -1 });

    this.time.delayedCall(250, () => this.revealCard());
  }

  // ---- the card ---------------------------------------------------------------------------
  private revealCard(): void {
    const { width, height } = this.scale;
    const p = this.cards[this.idx];
    const n = POLAROIDS.findIndex((q) => q.id === p.id);
    // the card starts inside the pack (behind the body) and slides up out of the opening: face down, or for an upgrade
    // showing the version it replaces
    const start = p.before ? this.front(p.before, n) : [polaroidBack(this, p, true)];
    const card = this.add.container(this.pack.x, this.pack.y + 20, start).setDepth(4).setScale(PACK_SCALE * 0.75);
    this.shown.push(card);
    sfx.flip();
    this.tweens.add({
      targets: card, y: this.packTearWorld(0).y - CARD_H * 0.55, duration: 550, ease: 'Cubic.easeOut',
      onComplete: () => {
        card.setDepth(6);
        // pack drops away, card comes to the middle and grows
        this.tweens.add({ targets: this.pack, y: height + PACK_H * PACK_SCALE, angle: 8, duration: 500, ease: 'Quad.easeIn' });
        this.tweens.add({
          targets: card, x: width / 2, y: height / 2 - 14, scale: CARD_SCALE, duration: 450, ease: 'Back.easeOut',
          onComplete: () => this.flip(card, p, n),
        });
      },
    });
  }

  /** A card face up: the real photo page if there is one (the board only ever shows the pixel example), with its shadow. */
  private front(p: Polaroid, n: number): Phaser.GameObjects.GameObject[] {
    const real = polaroidReal(this, p, CARD_H, CARD_SCALE);
    const w = real ? real.displayWidth : CARD_W;
    return [this.add.rectangle(3, 4, w, CARD_H, 0x2b1b3d, 0.35), real ?? polaroidFace(this, p, n, true)];
  }

  private flip(card: Phaser.GameObjects.Container, p: Polaroid, n: number): void {
    this.tweens.add({
      targets: card, scaleX: 0, duration: 170, ease: 'Quad.easeIn', delay: 250,
      onStart: () => sfx.flip(),
      onComplete: () => {
        card.removeAll(true);
        card.add(this.front(p, n));
        this.tweens.add({ targets: card, scaleX: CARD_SCALE, duration: 170, ease: 'Quad.easeOut', onComplete: () => this.celebrate(card, p) });
      },
    });
  }

  private celebrate(card: Phaser.GameObjects.Container, p: FreshCard): void {
    const { width, height } = this.scale;
    const r = RARITIES[p.rarity];
    sfx.good();
    if (p.rarity !== 'common') sfx.fanfare();
    // sparkles in the rarity colour
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, d = 130 + Math.random() * 150;
      const s = this.add.rectangle(card.x, card.y, 5, 5, i % 3 ? hex(r.stripe) : 0xffffff).setDepth(7).setAngle(45);
      this.tweens.add({ targets: s, x: card.x + Math.cos(a) * d, y: card.y + Math.sin(a) * d, alpha: 0, scale: 0.3, duration: 700 + Math.random() * 400, ease: 'Quad.easeOut', onComplete: () => s.destroy() });
    }
    this.tweens.add({ targets: card, angle: { from: -3, to: 2 }, duration: 260, yoyo: true, ease: 'Sine.easeInOut' });

    const top = card.y - (CARD_H * CARD_SCALE) / 2;
    const banner = this.add.text(width / 2, top - 30, p.before ? 'POLAROID UPGRADED!' : 'NEW POLAROID!', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(8).setShadow(2, 2, '#2b1b3d', 0, true, true).setScale(0.4).setAlpha(0);
    const pill = this.add.text(width / 2 + 200, height / 2 - 40, r.label.toUpperCase(), {
      fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff', backgroundColor: r.back, padding: { x: 10, y: 8 },
    }).setOrigin(0.5).setDepth(8).setAngle(10).setScale(2).setAlpha(0);
    this.tweens.add({ targets: banner, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: pill, scale: 1, alpha: 1, duration: 220, delay: 180, ease: 'Back.easeOut', onComplete: () => { sfx.stamp(); this.cameras.main.shake(90, 0.003); } });
    this.shown.push(banner, pill);

    const more = this.idx < this.cards.length - 1;
    // a level 1 snapshot points at its level 2 memory (the hint for that card is "Clear level 2 of ...")
    // a first version says how to upgrade it
    const orig = POLAROIDS.find((q) => q.id === p.id);
    const up = orig ? upgradeHint(orig, loadBoard()) : undefined;
    const tip = up ? `${up}  ·  ` : '';
    const look = !more && !tip && p.image ? 'read it up close on the Memory Board  ·  ' : '';
    this.hint.setText(more ? `${tip}E / click: next card` : `${tip}${look}E / click: continue`).setAlpha(1);
    this.phase = 'shown';
    this.readyAt = this.time.now + 500;
  }

  private next(): void {
    if (this.idx < this.cards.length - 1) {
      // slide the current card away and pull the next one out of the (now offscreen) pack
      this.idx++;
      const old = this.shown;
      this.shown = [];
      this.tweens.add({ targets: old, x: '-=600', alpha: 0, duration: 350, ease: 'Quad.easeIn', onComplete: () => old.forEach((o) => o.destroy()) });
      this.hint.setText('');
      this.phase = 'reveal';
      const { height } = this.scale;
      this.tweens.add({
        targets: this.pack, y: height / 2 - 6, angle: 0, duration: 400, ease: 'Quad.easeOut', onComplete: () => this.revealCard(),
      });
      return;
    }
    this.phase = 'leaving';
    this.tweens.add({
      targets: this.children.list, alpha: 0, duration: 300,
      onComplete: () => { this.scene.stop(); this.onDone(); },
    });
  }
}
