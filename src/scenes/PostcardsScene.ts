import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { CHAU_KEY, CHAU_PORTRAIT, WORLD_MAP } from '../gfx/chau';
import { CARD_H, CARD_W, cardKey } from '../gfx/postcards';
import { CHAU_STORY } from '../story/chau';
import { sfx } from '../audio/sfx';
import {
  MAP_H, MAP_W, PERFECT_KM, ROUNDS, ROUND_MS, deal, distanceKm, pointsFor, toCell, toLatLon, type Postcard,
} from '../game/postcards';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'postcards';

// Layout (screen px)
const MAP = { x: 30, y: 196 }; // the world map is drawn 1:1 (one cell = one pixel = 0.4 degrees)
const CARD = { x: 36, y: 62, scale: 2 }; // postcard art top-left
const TEXT_X = 262;
const CHAU = { x: 872, y: 186, scale: 3 };
const SEND = { x: MAP.x + 104, y: MAP.y + MAP_H - 34 }; // over the empty South Pacific, bottom-left of the map

interface Result { card: Postcard; km: number | null; points: number }

/** How close a pin was, for Chau's comment and the colour of the stamp. */
function band(km: number | null): 'perfect' | 'close' | 'near' | 'far' | 'lost' {
  if (km === null) return 'lost';
  return km <= PERFECT_KM ? 'perfect' : km <= 600 ? 'close' : km <= 1800 ? 'near' : km <= 5000 ? 'far' : 'lost';
}
const BAND_COLOR = { perfect: 0x2f9a52, close: 0x2f9a52, near: 0xd98a1e, far: 0xd23b3b, lost: 0xd23b3b };
const fmtKm = (km: number) => `${Math.round(km).toLocaleString('en-US')} km`;

/** Christmas Postcards: Chau shows a postcard from a Christmas trip, you pin where it came from. */
export class PostcardsScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private get roundMs() { return this.lv2 ? 12_000 : ROUND_MS; }
  private phase: 'intro' | 'pin' | 'reveal' | 'over' = 'intro';
  private hand: Postcard[] = [];
  private round = 0;
  private roundStart = 0;
  private lastSecond = 0;
  private warned = false;
  private score = 0;
  private results: Result[] = [];
  private guess: { x: number; y: number } | null = null;
  private roundObjs: Phaser.GameObjects.GameObject[] = [];
  private canNext = false;

  private chau!: Phaser.GameObjects.Sprite;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private card!: Phaser.GameObjects.Container;
  private cardArt!: Phaser.GameObjects.Image;
  private fromText!: Phaser.GameObjects.Text;
  private clueText!: Phaser.GameObjects.Text;
  private pin!: Phaser.GameObjects.Image;
  private cross!: Phaser.GameObjects.Graphics;
  private send!: Phaser.GameObjects.Container;
  private scoreText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;

  constructor() {
    super(SCENES.postcards);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'intro';
    this.round = 0;
    this.score = 0;
    this.results = [];
    this.roundObjs = [];
    this.guess = null;
    this.canNext = false;
    this.hand = deal();

    const { width } = this.scale;
    this.drawBackdrop();
    this.drawMap();
    this.drawCard();

    // Chau, top right, watching you guess
    this.add.image(CHAU.x, CHAU.y - 2, 'shadow').setScale(CHAU.scale * 0.9).setDepth(20);
    this.chau = this.add.sprite(CHAU.x, CHAU.y, CHAU_KEY, 0).setOrigin(0.5, 1).setScale(CHAU.scale).setDepth(21);
    this.tweens.add({ targets: this.chau, scaleY: CHAU.scale * 1.02, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.easeInOut' });
    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(0, 0, 0, 0, 14, 4, 0, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 200 } }).setOrigin(0.5);
    this.bubble = this.add.container(CHAU.x - 156, CHAU.y - 62, [bubbleBg, tail, this.bubbleText]).setDepth(900).setAlpha(0);

    // HUD: postcard count on the left, time bar in the middle, score on the right
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.roundText = this.add.text(20, 14, '', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 38, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setDepth(1000).setShadow(1, 1, C.night, 0, true, true);
    this.add.rectangle(width / 2, 12, 300, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.timeBar = this.add.rectangle(width / 2 - 146, 16, 292, 14, 0x2ecc71).setOrigin(0, 0).setDepth(1001);
    this.timeText = this.add.text(width / 2 + 162, 16, '20', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 12, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(1000).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 42, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px' }).setOrigin(1, 0).setDepth(1000).setShadow(1, 1, C.night, 0, true, true);

    // input
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.pointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.pointerMove(p));
    const kb = this.input.keyboard!;
    kb.on('keydown-ENTER', () => this.confirm());
    kb.on('keydown-SPACE', () => this.confirm());
    kb.on('keydown-ESC', () => this.backToHub());

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.time.delayedCall(400, () => this.startRound(0));
  }

  // ---- flow ----------------------------------------------------------------------------
  private startRound(r: number): void {
    const { height } = this.scale;
    this.round = r;
    this.guess = null;
    this.canNext = false;
    this.warned = false;
    this.lastSecond = 0;
    // kill tweens first: the ring's radius tween crashes Phaser if it's still running on a destroyed circle
    for (const o of this.roundObjs) { this.tweens.killTweensOf(o); o.destroy(); }
    this.roundObjs = [];
    this.pin.setVisible(false);
    this.send.setAlpha(0.4);
    const pc = this.hand[r];
    this.roundText.setText(`CARD ${r + 1}/${ROUNDS}`);
    this.fromText.setText('GREETINGS FROM ???').setColor('#ffffff');
    this.clueText.setText(`"${pc.clue}"`);

    // the new postcard slides in from the left, spinning a little
    this.cardArt.setTexture(cardKey(pc.id));
    this.card.setPosition(-260, CARD.y + 64).setAngle(-20);
    this.tweens.add({ targets: this.card, x: CARD.x + 96 + 6, angle: -2, duration: 420, ease: 'Back.easeOut' });
    sfx.flip();
    this.say(CHAU_STORY.deal[r] ?? CHAU_STORY.deal[0], 1600);
    this.chau.setFrame(1);
    this.time.delayedCall(900, () => this.chau.setFrame(0));

    const banner = this.add.text(MAP.x + MAP_W / 2, height / 2 + 100, `POSTCARD ${r + 1}`, { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true).setScale(1.5);
    sfx.countdown(false);
    this.tweens.add({ targets: banner, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: banner, alpha: 0, delay: 700, duration: 250, onComplete: () => banner.destroy() });
    this.time.delayedCall(800, () => {
      sfx.countdown(true);
      this.phase = 'pin';
      this.roundStart = this.time.now;
    });
  }

  update(): void {
    if (this.phase !== 'pin') return;
    const left = Math.max(0, this.roundMs - (this.time.now - this.roundStart));
    this.timeText.setText(String(Math.ceil(left / 1000)));
    this.timeBar.setSize(292 * (left / this.roundMs), 14);
    this.timeBar.setFillStyle(left < 5_000 ? 0xd23b3b : left < 10_000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 5 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left < 5_000 && !this.warned && !this.guess) { this.warned = true; this.say(CHAU_STORY.lastSeconds, 1400); }
    if (left <= 0) this.reveal();
  }

  /** Enter / Space / SEND: lock the pin in, or move on after a reveal. */
  private confirm(): void {
    sfx.unlock();
    if (this.phase === 'pin' && this.guess) this.reveal();
    else if (this.phase === 'reveal' && this.canNext) this.next();
  }

  private next(): void {
    if (this.phase !== 'reveal') return;
    this.canNext = false;
    if (this.round + 1 < ROUNDS) this.startRound(this.round + 1);
    else this.finish();
  }

  private reveal(): void {
    if (this.phase !== 'pin') return;
    this.phase = 'reveal';
    this.cross.setVisible(false);
    this.send.setAlpha(0.4);
    const pc = this.hand[this.round];
    const truth = toCell(pc.lat, pc.lon);
    const tx = MAP.x + truth.x, ty = MAP.y + truth.y;
    let km: number | null = null;
    if (this.guess) {
      const g = toLatLon(this.guess.x, this.guess.y);
      km = distanceKm(g.lat, g.lon, pc.lat, pc.lon);
    }
    const points = km === null ? 0 : pointsFor(km);
    const b = band(km);
    this.results.push({ card: pc, km, points });
    this.fromText.setText(`GREETINGS FROM ${pc.place.toUpperCase()}, ${pc.country.toUpperCase()}`).setColor('#f2c14e');

    // the star pops up on the real spot
    const star = this.add.image(tx, ty, 'map-star').setScale(0).setDepth(70);
    const ring = this.add.circle(tx, ty, 6).setStrokeStyle(2, 0xf2c14e).setDepth(69);
    this.roundObjs.push(star, ring);
    this.tweens.add({ targets: ring, radius: 26, alpha: 0, duration: 700, repeat: 1 });
    this.tweens.add({ targets: star, scale: 2, duration: 220, ease: 'Back.easeOut' });
    const labelY = ty < MAP.y + 40 ? ty + 22 : ty - 24;
    const label = this.add.text(tx, labelY, pc.place, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#0b1626cc', padding: { x: 4, y: 1 } })
      .setOrigin(0.5).setDepth(80);
    label.setX(Phaser.Math.Clamp(tx, MAP.x + label.width / 2 + 2, MAP.x + MAP_W - label.width / 2 - 2));
    this.roundObjs.push(label);

    let flight = 0;
    if (this.guess) {
      // a sleigh flies from your pin to the real place, leaving a dotted trail
      const sx = MAP.x + this.guess.x, sy = MAP.y + this.guess.y;
      const dist = Math.hypot(tx - sx, ty - sy);
      const mx = (sx + tx) / 2, my = (sy + ty) / 2 - Math.min(90, dist * 0.25);
      const curve = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(sx, sy), new Phaser.Math.Vector2(mx, my), new Phaser.Math.Vector2(tx, ty));
      const trail = this.add.graphics().setDepth(65);
      const sleigh = this.add.image(sx, sy, 'map-sleigh').setScale(2).setDepth(75).setFlipX(tx < sx);
      this.roundObjs.push(trail, sleigh);
      flight = Phaser.Math.Clamp(dist * 2.2, 450, 1300);
      const pts = curve.getSpacedPoints(Math.max(4, Math.floor(dist / 7)));
      sfx.bells(0.07);
      this.tweens.addCounter({
        from: 0, to: 1, duration: flight, ease: 'Sine.easeInOut',
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          const p = curve.getPoint(t);
          sleigh.setPosition(p.x, p.y - 4);
          trail.clear().fillStyle(0xffffff, 0.9);
          pts.forEach((q, i) => { if (i / pts.length <= t && i % 2 === 0) trail.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 3); });
        },
        onComplete: () => this.tweens.add({ targets: sleigh, alpha: 0, scale: 1, duration: 250 }),
      });
    } else {
      this.say(CHAU_STORY.timeUp, 1800);
    }

    this.time.delayedCall(flight + 120, () => {
      if (this.phase !== 'reveal') return;
      const color = BAND_COLOR[b];
      sfx.stamp(b === 'perfect' ? 5 : b === 'close' ? 4 : b === 'near' ? 3 : b === 'far' ? 1 : 0);
      this.addScore(points);
      // a postmark stamped on the postcard with the distance and points
      const cx = CARD.x + CARD_W * CARD.scale - 40, cy = CARD.y + CARD_H * CARD.scale - 34;
      const col = Phaser.Display.Color.IntegerToColor(color).rgba;
      const r1 = this.add.circle(0, 0, 36, 0xffffff, 0.85).setStrokeStyle(4, color);
      const pts = this.add.text(0, -6, `+${points}`, { fontFamily: TITLE_FONT, fontSize: '16px', color: col }).setOrigin(0.5);
      const d = this.add.text(0, 14, km === null ? 'NO PIN' : fmtKm(km), { fontFamily: FONT, fontSize: '13px', color: col, fontStyle: 'bold' }).setOrigin(0.5);
      const stamp = this.add.container(cx, cy, [r1, pts, d]).setDepth(960).setAngle(-14).setScale(3).setAlpha(0);
      this.roundObjs.push(stamp);
      this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 160, ease: 'Quad.easeIn', onComplete: () => this.cameras.main.shake(90, 0.004) });
      if (km !== null) {
        this.say(Phaser.Utils.Array.GetRandom(CHAU_STORY.reveal[b]), 2000);
        const dist = this.add.text(tx, labelY + (labelY > ty ? 18 : -18), b === 'perfect' ? 'PERFECT!' : fmtKm(km), {
          fontFamily: TITLE_FONT, fontSize: '8px', color: b === 'perfect' ? '#f2c14e' : '#ffffff', backgroundColor: '#0b1626cc', padding: { x: 3, y: 2 },
        }).setOrigin(0.5).setDepth(80);
        dist.setX(label.x);
        this.roundObjs.push(dist);
      }
      this.chau.setFrame(b === 'perfect' || b === 'close' ? 2 : 1);
      this.time.delayedCall(1300, () => this.chau.setFrame(0));
      this.time.delayedCall(500, () => {
        this.canNext = true;
        const last = this.round + 1 >= ROUNDS;
        const hint = this.add.text(SEND.x, SEND.y, last ? 'Enter: results' : 'Enter: next card', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#f2c14e' })
          .setOrigin(0.5).setDepth(1001).setShadow(1, 1, C.night, 0, true, true);
        this.roundObjs.push(hint);
        this.send.setAlpha(0);
      });
      // move on by itself after a while
      const r = this.round;
      this.time.delayedCall(4200, () => { if (this.phase === 'reveal' && this.round === r) this.next(); });
    });
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    const { width, height } = this.scale;
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...CHAU_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    sfx.fanfare();
    const pw = 660, ph = 400, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
    this.add.rectangle(0, 0, width, height, 0x0b1626, 0.6).setOrigin(0).setDepth(1200);
    this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(1201);
    const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(1202);
    txt(x0 + 24, y0 + 22, 'TRAVEL LOG', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
    this.results.forEach((r, i) => {
      const y = y0 + 62 + i * 25;
      const b = band(r.km);
      txt(x0 + 24, y, `${i + 1}. ${r.card.place}`, 18, '#dbe9f7', false);
      txt(x0 + 210, y, r.km === null ? 'no pin' : fmtKm(r.km), 18, b === 'perfect' || b === 'close' ? '#9be37a' : b === 'near' ? '#f2c14e' : '#ff8f7a');
      txt(x0 + 340, y, `+${r.points}`, 18, '#dbe9f7', false);
    });
    txt(x0 + 24, y0 + 222, `Score: ${this.score}`, 24);
    txt(x0 + 24, y0 + 256, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
    txt(x0 + 24, y0 + 284, `Rank: ${rank.title}`, 22, '#9be37a');
    this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(1202);
    this.add.image(x0 + pw - 148, y0 + 26, CHAU_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(1203);
    txt(x0 + 24, y0 + 318, `${CHAU_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
    txt(x0 + 24, y0 + ph - 34, 'Enter: back to campus     R: another trip', 16, '#f2c14e');
    openPackIfEarned(this, () => {
      const kb = this.input.keyboard!;
      kb.once('keydown-ENTER', () => this.backToHub());
      kb.once('keydown-R', () => this.scene.restart());
    });
  }

  private backToHub(): void {
    this.phase = 'over';
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }

  // ---- pinning -------------------------------------------------------------------------
  private mapCell(px: number, py: number): { x: number; y: number } | null {
    const x = px - MAP.x, y = py - MAP.y;
    return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? { x, y } : null;
  }

  private onSend(px: number, py: number): boolean {
    return Math.abs(px - SEND.x) < 80 && Math.abs(py - SEND.y) < 22;
  }

  private pointerDown(p: Phaser.Input.Pointer): void {
    sfx.unlock();
    if (this.phase === 'reveal' && this.canNext) { this.next(); return; }
    if (this.phase !== 'pin') return;
    if (this.onSend(p.x, p.y)) { if (this.guess) this.reveal(); return; }
    const c = this.mapCell(p.x, p.y);
    if (!c) return;
    this.guess = c;
    // the pin drops in, point first, at the clicked spot
    this.pin.setVisible(true).setPosition(MAP.x + c.x, MAP.y + c.y - 40).setAlpha(0.3);
    this.tweens.killTweensOf(this.pin);
    this.tweens.add({ targets: this.pin, y: MAP.y + c.y, alpha: 1, duration: 140, ease: 'Quad.easeIn' });
    sfx.blockPlace(3);
    this.send.setAlpha(1);
  }

  private pointerMove(p: Phaser.Input.Pointer): void {
    const c = this.phase === 'pin' && !this.onSend(p.x, p.y) ? this.mapCell(p.x, p.y) : null;
    this.cross.setVisible(!!c);
    if (c) this.cross.setPosition(MAP.x + c.x, MAP.y + c.y);
  }

  private addScore(n: number): void {
    this.score += n;
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.25);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 140 });
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    const w = Math.max(80, this.bubbleText.width + 24);
    bg.setSize(w, this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    // keep the bubble's right edge next to Chau and point the tail at her
    this.bubble.setX(CHAU.x - 44 - w / 2);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setPosition(w / 2 + 5, 0);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** An evening departures hall: deep blue, falling snow behind the big window. */
  private drawBackdrop(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    ['#0e1a36', '#122040', '#16274a', '#1a2e54', '#1e355e', '#223c68'].forEach((c, i) => g.fillStyle(Phaser.Display.Color.HexStringToColor(c).color).fillRect(0, i * 34, width, 34));
    g.fillStyle(0x223c68).fillRect(0, 204, width, height - 204);
    // a string of lights along the top
    for (let x = 6; x < width; x += 18) {
      const y = 58 + Math.sin(x / 40) * 3;
      g.fillStyle(0x2b1b3d).fillRect(x, y, 2, 2);
      g.fillStyle([0xd23b3b, 0xf2c14e, 0x4fbf6b, 0x5ab3e8][(x / 18) % 4 | 0]).fillCircle(x + 1, y + 5, 3);
    }
    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 20, max: 45 }, speedX: { min: -10, max: 10 },
      scale: { min: 1, max: 2.5 }, alpha: { min: 0.3, max: 0.7 }, frequency: 180,
    }).setDepth(1);
  }

  private drawMap(): void {
    const g = this.add.graphics().setDepth(10);
    g.fillStyle(0x000000, 0.3).fillRect(MAP.x + 6, MAP.y + 6, MAP_W, MAP_H);
    g.fillStyle(0xffffff).fillRect(MAP.x - 4, MAP.y - 4, MAP_W + 8, MAP_H + 8);
    this.add.image(MAP.x, MAP.y, WORLD_MAP).setOrigin(0).setDepth(11);

    // crosshair that follows the pointer over the map
    this.cross = this.add.graphics().setDepth(60).setVisible(false);
    this.cross.lineStyle(1, 0xffffff, 0.8);
    this.cross.lineBetween(-12, 0, -4, 0).lineBetween(4, 0, 12, 0).lineBetween(0, -12, 0, -4).lineBetween(0, 4, 0, 12);
    this.cross.fillStyle(0xf2c14e).fillRect(-1, -1, 2, 2);
    this.pin = this.add.image(0, 0, 'map-pin').setOrigin(0.5, 12 / 14).setScale(2).setDepth(66).setVisible(false);

    // the SEND button, floating over the empty South Pacific
    const btn = this.add.rectangle(0, 0, 160, 38, 0xd23b3b).setStrokeStyle(3, 0xffffff);
    const label = this.add.text(0, -1, 'SEND', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
    const sub = this.add.text(0, 28, 'Enter', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setOrigin(0.5).setShadow(1, 1, C.night, 0, true, true);
    this.send = this.add.container(SEND.x, SEND.y, [btn, label, sub]).setDepth(1000).setAlpha(0.4);
    btn.setInteractive({ useHandCursor: true });
  }

  /** The postcard: white border, the art at 2x, a little postage stamp; text to its right. */
  private drawCard(): void {
    const w = CARD_W * CARD.scale, h = CARD_H * CARD.scale;
    const shadow = this.add.rectangle(4, 4, w + 12, h + 12, 0x000000, 0.35);
    const border = this.add.rectangle(0, 0, w + 12, h + 12, 0xfdfaf2).setStrokeStyle(1, 0xc9bfa8);
    this.cardArt = this.add.image(0, 0, cardKey('rovaniemi')).setScale(CARD.scale);
    const stampBg = this.add.rectangle(w / 2 - 14, -h / 2 + 16, 24, 28, 0xfdfaf2).setStrokeStyle(2, 0xd23b3b);
    const stampTree = this.add.triangle(w / 2 - 14, -h / 2 + 16, -7, 8, 7, 8, 0, -9, 0x2f8f4e);
    this.card = this.add.container(CARD.x + w / 2 + 6, CARD.y + h / 2, [shadow, border, this.cardArt, stampBg, stampTree]).setDepth(50);

    this.fromText = this.add.text(TEXT_X, 74, '', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff', wordWrap: { width: 470 }, lineSpacing: 6 })
      .setDepth(50).setShadow(2, 2, C.night, 0, true, true);
    this.clueText = this.add.text(TEXT_X, 120, '', { fontFamily: FONT, fontSize: '19px', color: '#dbe9f7', wordWrap: { width: 330 }, lineSpacing: 2 })
      .setDepth(50).setShadow(1, 1, C.night, 0, true, true);
  }
}
