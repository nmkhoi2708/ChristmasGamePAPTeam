import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { CHINH_KEY, CHINH_PORTRAIT } from '../gfx/chinh';
import { CHINH_STORY } from '../story/chinh';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture, outlineCanvas } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';

const GAME_ID = 'bird-photo';
const DURATION = 40_000; // ms
const FILM = 8;

// Layout (screen px)
const GROUND = 468; // snow line in front of the library
const VF = { w: 220, h: 150, minY: 84, maxY: GROUND - 20, speed: 520 };
const SKY = { top: 96, bottom: 380 }; // where birds fly
const CHINH = { x: 92, y: 532, scale: 6 };
const MAX_BIRDS = 7;

type Quality = 'perfect' | 'good' | 'blurry' | 'miss';
const QUALITY: Record<Exclude<Quality, 'miss'>, { mul: number; label: string; color: string }> = {
  perfect: { mul: 1.5, label: 'PERFECT', color: '#f2c14e' },
  good: { mul: 1, label: 'GOOD', color: '#9be37a' },
  blurry: { mul: 0.5, label: 'BLURRY', color: '#dbe9f7' },
};

interface Species {
  key: string;
  name: string;
  points: number;
  speed: [number, number];
  scale: [number, number];
  weight: number;
  flap: number; // ms per wing frame
  amp: [number, number]; // vertical bob
}

const SPECIES: Species[] = [
  { key: 'sparrow', name: 'Sparrow', points: 100, speed: [90, 150], scale: [3, 4], weight: 40, flap: 110, amp: [6, 16] },
  { key: 'pigeon', name: 'Pigeon', points: 100, speed: [70, 110], scale: [4, 5], weight: 30, flap: 170, amp: [4, 10] },
  { key: 'magpie', name: 'Magpie', points: 200, speed: [110, 170], scale: [3.5, 4.5], weight: 20, flap: 140, amp: [10, 24] },
  { key: 'kingfisher', name: 'Kingfisher', points: 500, speed: [280, 360], scale: [3, 3], weight: 10, flap: 70, amp: [24, 44] },
];
const ROBIN: Species = { key: 'robin', name: 'Santa Robin', points: 1000, speed: [170, 200], scale: [3.5, 3.5], weight: 0, flap: 90, amp: [30, 40] };

interface Bird {
  s: Species;
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  baseY: number;
  amp: number;
  freq: number;
  phase: number;
  t: number;
  startled: boolean;
  trail?: Phaser.GameObjects.Particles.ParticleEmitter;
}

interface Photo {
  key: string | null; // texture key of the snapshot
  points: number;
  quality: Quality;
  name: string;
}

/** Bird photo: aim the viewfinder at birds flying past the library and snap. 40 seconds, 8 shots. */
export class BirdPhotoScene extends Phaser.Scene {
  private phase: 'countdown' | 'play' | 'over' = 'countdown';
  private birds: Bird[] = [];
  private photos: Photo[] = [];
  private shots = FILM;
  private score = 0;
  private endsAt = 0;
  private startedAt = 0;
  private nextSpawn = 0;
  private robinAt = 0;
  private robinSpawned = false;
  private lastSecond = 0;
  private busy = false; // waiting for a snapshot
  private vf = { x: 480, y: 220 };
  private target = { x: 480, y: 220 };
  private photoSeq = 0;

  private overlay!: Phaser.GameObjects.Graphics;
  private chinh!: Phaser.GameObjects.Sprite;
  private filmIcons: Phaser.GameObjects.Image[] = [];
  private scoreText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;

  constructor() {
    super(SCENES.birdPhoto);
  }

  create(): void {
    this.phase = 'countdown';
    this.birds = [];
    this.photos = [];
    this.filmIcons = [];
    this.shots = FILM;
    this.score = 0;
    this.robinSpawned = false;
    this.lastSecond = 0;
    this.busy = false;
    this.vf = { x: 480, y: 220 };
    this.target = { ...this.vf };
    makeTextures(this);

    const { width } = this.scale;
    this.drawBackdrop();

    // Chinh in the snow, bottom left
    this.add.image(CHINH.x, CHINH.y - 2, 'shadow').setScale(CHINH.scale * 0.9).setDepth(30);
    this.chinh = this.add.sprite(CHINH.x, CHINH.y, CHINH_KEY, 0).setOrigin(0.5, 1).setScale(CHINH.scale).setDepth(31);
    this.tweens.add({ targets: this.chinh, scaleY: CHINH.scale * 1.03, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.easeInOut' });

    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-60, 24, 0, 0, 16, 0, -10, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 240 } }).setOrigin(0.5);
    this.bubble = this.add.container(CHINH.x + 110, CHINH.y - 222, [bubbleBg, tail, this.bubbleText]).setDepth(80).setAlpha(0);

    this.overlay = this.add.graphics().setDepth(60);

    // HUD
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.add.rectangle(width / 2, 18, 520, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(70);
    this.timeBar = this.add.rectangle(width / 2 - 256, 22, 512, 14, 0x2ecc71).setOrigin(0, 0).setDepth(71);
    this.timeText = this.add.text(width / 2 + 276, 22, (DURATION / 1000).toFixed(1), hud).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width / 2, 50, '0', { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' })
      .setOrigin(0.5, 0).setDepth(70).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(20, 18, `BEST ${loadBest(GAME_ID)}`, hud).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 44, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#0b1626' }).setDepth(70);
    this.add.text(width - 20, 50, 'FILM', { ...hud, fontSize: '8px' }).setOrigin(1, 0).setDepth(70).setShadow(1, 1, C.night, 0, true, true);
    for (let i = 0; i < FILM; i++) {
      this.filmIcons.push(this.add.image(width - 28 - i * 22, 74, 'film').setScale(2).setDepth(70));
    }

    // controls
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.wasd = kb.addKeys('W,A,S,D') as Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
    kb.on('keydown-SPACE', () => this.shoot());
    kb.on('keydown-ESC', () => this.backToHub());
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { this.target.x = p.x; this.target.y = p.y; });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.target.x = p.x; this.target.y = p.y; this.shoot(); });
    this.input.setDefaultCursor('none');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.setDefaultCursor('default'));

    // a few birds already in the sky so it isn't empty during the countdown
    for (let i = 0; i < 3; i++) this.spawnBird(undefined, Phaser.Math.Between(120, width - 120));
    this.nextSpawn = this.time.now + 900;

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width, height } = this.scale;
    const steps = ['3', '2', '1', 'GO!'];
    this.say('Ready? Quiet now...', 1800);
    steps.forEach((s, i) => this.time.delayedCall(500 + i * 650, () => {
      const go = i === steps.length - 1;
      sfx.countdown(go);
      const t = this.add.text(width / 2, height / 2 - 40, s, { fontFamily: TITLE_FONT, fontSize: go ? '64px' : '56px', color: go ? '#f2c14e' : '#ffffff' })
        .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true).setScale(1.6);
      this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 420, duration: 200, onComplete: () => t.destroy() });
      if (go) {
        this.phase = 'play';
        this.startedAt = this.time.now;
        this.endsAt = this.time.now + DURATION;
        this.robinAt = this.startedAt + Phaser.Math.Between(10_000, 26_000);
      }
    }));
  }

  update(_t: number, dtMs: number): void {
    const dt = dtMs / 1000;
    const now = this.time.now;
    this.moveViewfinder(dt);
    this.updateBirds(dt);

    if (this.phase === 'over') { this.overlay.clear(); return; }
    if (now >= this.nextSpawn && this.birds.filter((b) => !b.startled).length < MAX_BIRDS) {
      this.spawnBird();
      this.nextSpawn = now + Phaser.Math.Between(550, 1150);
    }
    this.drawViewfinder();
    if (this.phase !== 'play') return;

    if (!this.robinSpawned && now >= this.robinAt) {
      this.robinSpawned = true;
      this.spawnBird(ROBIN);
      this.say(CHINH_STORY.robinAppears, 1600);
      sfx.chirp(1.3);
      this.time.delayedCall(120, () => sfx.chirp(1.5));
    }

    const left = Math.max(0, this.endsAt - now);
    this.timeText.setText((left / 1000).toFixed(1));
    this.timeBar.setSize(512 * (left / DURATION), 14);
    this.timeBar.setFillStyle(left < 8000 ? 0xd23b3b : left < 18000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 5 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left <= 0 && !this.busy) this.finish("TIME'S UP!");
  }

  private moveViewfinder(dt: number): void {
    const c = this.cursors, w = this.wasd;
    const dx = (c?.right.isDown || w?.D.isDown ? 1 : 0) - (c?.left.isDown || w?.A.isDown ? 1 : 0);
    const dy = (c?.down.isDown || w?.S.isDown ? 1 : 0) - (c?.up.isDown || w?.W.isDown ? 1 : 0);
    if (dx || dy) {
      this.target.x += dx * VF.speed * dt;
      this.target.y += dy * VF.speed * dt;
    }
    const { width } = this.scale;
    this.target.x = Phaser.Math.Clamp(this.target.x, VF.w / 2, width - VF.w / 2);
    this.target.y = Phaser.Math.Clamp(this.target.y, VF.minY + VF.h / 2, VF.maxY - VF.h / 2);
    // a touch of lag, like a real camera on a strap
    const k = 1 - Math.pow(0.0005, dt);
    this.vf.x += (this.target.x - this.vf.x) * k;
    this.vf.y += (this.target.y - this.vf.y) * k;
  }

  private shoot(): void {
    if (this.phase !== 'play' || this.busy || this.shots <= 0) return;
    this.busy = true;
    this.shots--;
    this.filmIcons[this.shots]?.setTexture('film-used');
    sfx.shutter();

    // judge the shot: every bird whose centre is in the frame; the best one is the subject
    const x0 = Math.round(this.vf.x - VF.w / 2), y0 = Math.round(this.vf.y - VF.h / 2);
    const halfDiag = Math.hypot(VF.w / 2, VF.h / 2);
    const hits = this.birds
      .filter((b) => !b.startled && Math.abs(b.sprite.x - this.vf.x) < VF.w / 2 - 4 && Math.abs(b.sprite.y - this.vf.y) < VF.h / 2 - 4)
      .map((b) => {
        const d = Phaser.Math.Distance.Between(b.sprite.x, b.sprite.y, this.vf.x, this.vf.y) / halfDiag;
        const q: Exclude<Quality, 'miss'> = d < 0.2 ? 'perfect' : d < 0.5 ? 'good' : 'blurry';
        const closeness = 0.6 + 0.12 * b.sprite.scale; // bigger (closer) birds are worth a bit more
        return { b, q, pts: Math.round((b.s.points * QUALITY[q].mul * closeness) / 10) * 10 };
      })
      .sort((a, b) => b.pts - a.pts);
    const main = hits[0];
    const extra = hits.slice(1).reduce((s, h) => s + Math.round(h.pts / 4 / 10) * 10, 0); // group-shot bonus
    const points = main ? main.pts + extra : 0;
    const quality: Quality = main ? main.q : 'miss';
    const name = main ? (hits.length > 1 ? `${main.b.s.name} +${hits.length - 1}` : main.b.s.name) : 'Snow';

    // snapshot exactly what's inside the frame (overlay hidden for that one frame)
    const key = `bird-photo-${this.photoSeq++}`;
    this.overlay.setVisible(false);
    this.bubble.setVisible(false);
    this.game.renderer.snapshotArea(x0, y0, VF.w, VF.h, (img) => {
      if (img instanceof HTMLImageElement) {
        if (this.textures.exists(key)) this.textures.remove(key);
        this.textures.addImage(key, img);
      }
      this.overlay.setVisible(true);
      this.bubble.setVisible(true);
      this.afterShot({ key: this.textures.exists(key) ? key : null, points, quality, name }, hits.map((h) => h.b), main?.b);
    });
  }

  private afterShot(photo: Photo, hit: Bird[], subject?: Bird): void {
    if (!this.scene.isActive()) return;
    this.photos.push(photo);
    this.score += photo.points;
    this.scoreText.setText(String(this.score));
    this.tweens.add({ targets: this.scoreText, scale: { from: 1.3, to: 1 }, duration: 160 });

    // flash inside the frame, then a little "print" of the shot
    const flash = this.add.rectangle(this.vf.x, this.vf.y, VF.w, VF.h, 0xffffff, 0.9).setDepth(65);
    this.tweens.add({ targets: flash, alpha: 0, duration: 220, onComplete: () => flash.destroy() });
    if (photo.key) {
      const print = this.add.container(this.vf.x, this.vf.y, [
        this.add.rectangle(0, 6, VF.w * 0.42 + 10, VF.h * 0.42 + 22, 0xffffff).setStrokeStyle(2, 0x2b1b3d),
        this.add.image(0, 0, photo.key).setScale(0.42),
      ]).setDepth(66).setAngle(-6);
      this.tweens.add({ targets: print, x: 900, y: 110, scale: 0.4, alpha: 0, angle: 8, delay: 350, duration: 520, ease: 'Cubic.easeIn', onComplete: () => print.destroy() });
    }

    // points popup
    const label = photo.quality === 'miss' ? 'MISS' : `${QUALITY[photo.quality].label} +${photo.points}`;
    const pop = this.add.text(this.vf.x, this.vf.y - VF.h / 2 - 8, label, {
      fontFamily: TITLE_FONT, fontSize: '16px', color: photo.quality === 'miss' ? '#dbe9f7' : QUALITY[photo.quality].color,
    }).setOrigin(0.5, 1).setDepth(75).setShadow(2, 2, C.night, 0, true, true);
    if (subject) this.add.text(this.vf.x, this.vf.y - VF.h / 2 + 10, photo.name.toUpperCase(), { fontFamily: FONT, fontSize: '14px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5, 0).setDepth(75).setShadow(1, 1, C.night, 0, true, true).setData('pop', true);
    this.tweens.add({ targets: pop, y: pop.y - 30, alpha: 0, delay: 500, duration: 500, onComplete: () => pop.destroy() });
    this.children.list.filter((o) => o.getData?.('pop')).forEach((o) => this.tweens.add({ targets: o, alpha: 0, delay: 500, duration: 400, onComplete: () => o.destroy() }));

    // Chinh reacts
    if (subject?.s === ROBIN) { this.say(CHINH_STORY.robinCaught, 1500); sfx.sixSeven(); }
    else if (this.shots === 1) this.say(CHINH_STORY.lastShot, 1300);
    else this.say(Phaser.Utils.Array.GetRandom(CHINH_STORY.shot[photo.quality]), 1000);
    if (photo.quality === 'perfect') sfx.excellent();
    else if (photo.quality === 'good') sfx.good();
    if (photo.quality === 'perfect' || photo.quality === 'good') {
      this.tweens.add({ targets: this.chinh, y: CHINH.y - 14, yoyo: true, duration: 120, repeat: 1 });
    }

    // the birds in the shot get startled and fly off (no farming the same pigeon)
    for (const b of hit) this.startle(b);

    this.busy = false;
    if (this.shots <= 0) this.time.delayedCall(500, () => this.finish('OUT OF FILM!'));
    else if (this.time.now >= this.endsAt) this.finish("TIME'S UP!");
  }

  private finish(title: string): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.overlay.clear();
    this.input.setDefaultCursor('default');
    this.timeBar.setSize(Math.max(0, 512 * ((this.endsAt - this.time.now) / DURATION)), 14);
    const { width, height } = this.scale;
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...CHINH_STORY.ranks].reverse().find((r) => this.score >= r.min)!;

    const banner = this.add.text(width / 2, height / 2 - 40, title, { fontFamily: TITLE_FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true);

    this.time.delayedCall(1000, () => {
      banner.destroy();
      sfx.fanfare();
      const pw = 860, ph = 470, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(90);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(91);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' }).setDepth(92);

      txt(x0 + 24, y0 + 22, 'BIRD ALBUM', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + pw - 24, y0 + 22, `${this.score}`, 24, '#f2c14e').setFontFamily(TITLE_FONT).setFontStyle('normal').setOrigin(1, 0);
      const hitsN = this.photos.filter((p) => p.points > 0).length;
      txt(x0 + 24, y0 + 58, `${hitsN} of ${this.photos.length} shots had a bird   ${isBest ? 'NEW BEST!' : `Best: ${best}`}`, 18, isBest ? '#f2c14e' : '#dbe9f7', false);

      // best three shots as polaroids
      const top = [...this.photos].sort((a, b) => b.points - a.points).slice(0, 3);
      [-1, 0, 1].forEach((slot, i) => this.polaroid(width / 2 + slot * 270, y0 + 198, top[i], [-4, 2, 5][i], 200 + i * 150));

      this.add.rectangle(x0 + 24, y0 + 332, 104, 104, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(92);
      this.add.image(x0 + 26, y0 + 334, CHINH_PORTRAIT).setOrigin(0).setScale(4.2).setDepth(93);
      txt(x0 + 148, y0 + 336, `Rank: ${rank.title}`, 22, '#9be37a');
      txt(x0 + 148, y0 + 370, `${CHINH_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 180);
      txt(x0 + 148, y0 + ph - 36, 'Enter: back to campus     R: shoot again', 16, '#f2c14e');

      this.time.delayedCall(700, () => {
        const kb = this.input.keyboard!;
        kb.once('keydown-ENTER', () => this.backToHub());
        kb.once('keydown-R', () => this.scene.restart());
        this.input.once('pointerdown', () => this.backToHub());
      });
    });
  }

  private polaroid(x: number, y: number, p: Photo | undefined, angle: number, delay: number): void {
    const s = 0.9, w = VF.w * s, h = VF.h * s;
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(4, 6, w + 20, h + 56, 0x000000, 0.35),
      this.add.rectangle(0, 0, w + 20, h + 56, 0xfbf8f0).setStrokeStyle(2, 0x2b1b3d),
    ];
    const py = -h / 2 - 28 + 10 + h / 2;
    if (p?.key) parts.push(this.add.image(0, py, p.key).setScale(s));
    else parts.push(this.add.rectangle(0, py, w, h, 0x26304a), this.add.text(0, py, 'no photo', { fontFamily: FONT, fontSize: '16px', color: '#8d96aa' }).setOrigin(0.5));
    const cap = p
      ? p.quality === 'miss' ? 'Just snow' : `${p.name.replace(/ \+\d+$/, '')}  ${QUALITY[p.quality].label} +${p.points}`
      : '';
    parts.push(this.add.text(0, h / 2 + 12, cap, { fontFamily: FONT, fontSize: '14px', color: '#2b1b3d', fontStyle: 'bold', align: 'center', wordWrap: { width: w } }).setOrigin(0.5));
    const card = this.add.container(x, y + 40, parts).setDepth(94).setAngle(angle).setAlpha(0);
    this.tweens.add({ targets: card, y, alpha: 1, delay, duration: 260, ease: 'Back.easeOut' });
  }

  private backToHub(): void {
    this.phase = 'over';
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.input.setDefaultCursor('default');
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }

  // ---- birds ---------------------------------------------------------------------------
  private spawnBird(force?: Species, atX?: number): void {
    const { width } = this.scale;
    let s = force;
    if (!s) {
      let r = Math.random() * SPECIES.reduce((a, b) => a + b.weight, 0);
      s = SPECIES.find((sp) => (r -= sp.weight) < 0) ?? SPECIES[0];
    }
    const dir = Math.random() < 0.5 ? 1 : -1;
    const scale = Phaser.Math.FloatBetween(s.scale[0], s.scale[1]);
    const x = atX ?? (dir > 0 ? -30 : width + 30);
    const baseY = Phaser.Math.Between(SKY.top + 20, SKY.bottom - 20);
    const sprite = this.add.sprite(x, baseY, `bird-${s.key}`, 0).setScale(scale).setFlipX(dir < 0).setDepth(32 + scale); // over Chinh so a shot never hides the bird
    const b: Bird = {
      s, sprite, vx: dir * Phaser.Math.Between(s.speed[0], s.speed[1]), vy: 0, baseY,
      amp: Phaser.Math.Between(s.amp[0], s.amp[1]), freq: Phaser.Math.FloatBetween(1.2, 2.4), phase: Math.random() * Math.PI * 2, t: 0, startled: false,
    };
    if (s === ROBIN) {
      b.trail = this.add.particles(0, 0, 'snowflake', {
        follow: sprite, lifespan: 600, speed: { min: 4, max: 20 }, scale: { start: 2, end: 0 }, tint: [0xf2c14e, 0xffffff], frequency: 50,
      }).setDepth(32);
    }
    this.birds.push(b);
    if (Math.random() < 0.3) sfx.chirp(Phaser.Math.FloatBetween(0.85, 1.2));
  }

  private startle(b: Bird): void {
    b.startled = true;
    b.vx *= 1.8;
    b.vy = -Phaser.Math.Between(160, 240);
    sfx.chirp(1.4);
    const mark = this.add.text(b.sprite.x, b.sprite.y - 20, '!', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(40).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: mark, y: mark.y - 18, alpha: 0, duration: 500, onComplete: () => mark.destroy() });
  }

  private updateBirds(dt: number): void {
    const { width } = this.scale;
    for (const b of this.birds) {
      b.t += dt;
      const sp = b.sprite;
      sp.x += b.vx * dt;
      if (b.startled) { b.baseY += b.vy * dt; b.vy -= 120 * dt; }
      sp.y = b.baseY + Math.sin(b.t * b.freq * Math.PI * 2 * 0.5 + b.phase) * b.amp;
      const flap = b.startled ? b.s.flap * 0.5 : b.s.flap;
      sp.setFrame(Math.floor((b.t * 1000) / flap) % 2);
    }
    const gone = this.birds.filter((b) => b.sprite.x < -60 || b.sprite.x > width + 60 || b.sprite.y < -60);
    for (const b of gone) { b.trail?.destroy(); b.sprite.destroy(); }
    if (gone.length) this.birds = this.birds.filter((b) => !gone.includes(b));
  }

  // ---- viewfinder ----------------------------------------------------------------------
  private drawViewfinder(): void {
    const g = this.overlay;
    g.clear();
    const { width, height } = this.scale;
    const x0 = this.vf.x - VF.w / 2, y0 = this.vf.y - VF.h / 2, x1 = x0 + VF.w, y1 = y0 + VF.h;
    // dim everything outside the frame, like looking through the camera
    g.fillStyle(0x0b1626, 0.28);
    g.fillRect(0, 0, width, y0).fillRect(0, y1, width, height - y1).fillRect(0, y0, x0, VF.h).fillRect(x1, y0, width - x1, VF.h);
    // corner brackets
    const L = 26, T = 4;
    g.fillStyle(0xffffff);
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
      g.fillRect(sx > 0 ? cx : cx - L, sy > 0 ? cy : cy - T, L, T);
      g.fillRect(sx > 0 ? cx : cx - T, sy > 0 ? cy : cy - L, T, L);
    }
    // centre focus box: turns gold when a bird is in the perfect zone
    const halfDiag = Math.hypot(VF.w / 2, VF.h / 2);
    const locked = this.birds.some((b) => !b.startled && Phaser.Math.Distance.Between(b.sprite.x, b.sprite.y, this.vf.x, this.vf.y) / halfDiag < 0.2);
    g.lineStyle(2, locked ? 0xf2c14e : 0xffffff, locked ? 1 : 0.7);
    g.strokeRect(this.vf.x - 22, this.vf.y - 16, 44, 32);
    g.fillStyle(locked ? 0xf2c14e : 0xffffff).fillRect(this.vf.x - 2, this.vf.y - 2, 4, 4);
    // REC-style dot + shots left
    g.fillStyle(0xd23b3b).fillCircle(x0 + 14, y0 + 14, 4);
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

  // ---- scenery -------------------------------------------------------------------------
  /** A bright snowy morning in front of the I Building, the stepped tower at the heart of campus. */
  private drawBackdrop(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    const rnd = new Phaser.Math.RandomDataGenerator(['bird-photo']);
    // sky bands, pale toward the horizon
    const sky = [0x7fb6e0, 0x8cc0e6, 0x9acaeb, 0xa9d3ef, 0xb9dcf3, 0xc9e5f6, 0xd8edf9];
    sky.forEach((c, i) => g.fillStyle(c).fillRect(0, i * 56, width, 56));
    // pixel clouds
    for (let i = 0; i < 6; i++) {
      const cx = rnd.between(0, width) & ~3, cy = rnd.between(90, 300) & ~3, w = rnd.between(10, 22) * 4;
      g.fillStyle(0xffffff, 0.85).fillRect(cx, cy, w, 12).fillRect(cx + 8, cy - 8, w - 24, 8).fillRect(cx + 20, cy - 14, w / 3, 6);
      g.fillStyle(0xe1eef8, 0.85).fillRect(cx, cy + 12, w, 4);
    }
    // far snowy hills
    g.fillStyle(0xc6dbec);
    for (let x = 0; x < width; x += 8) g.fillRect(x, 392 - Math.round(Math.sin(x / 90) * 10 + Math.sin(x / 37) * 4), 8, 40);
    this.drawTower(g);

    // pines on the left, framing the plaza
    for (const [px, h] of [[10, 150], [150, 118]] as const) {
      for (let j = 0; j < h; j += 6) {
        const half = Math.round(((j / h) * 46) / 2) * 2 + 4;
        g.fillStyle(j % 18 < 6 ? 0x2f8f4e : 0x1f6b3a).fillRect(px + 30 - half, GROUND - h + j, half * 2, 6);
        if (j % 18 === 0) g.fillStyle(0xffffff).fillRect(px + 30 - half, GROUND - h + j, half * 2, 2);
      }
      g.fillStyle(0x6b4329).fillRect(px + 26, GROUND - 6, 8, 10);
    }

    // snow in front
    g.fillStyle(0xe8f1fb).fillRect(0, GROUND, width, height - GROUND);
    g.fillStyle(0xffffff).fillRect(0, GROUND, width, 4);
    g.fillStyle(0xd1e0f0);
    for (let i = 0; i < 24; i++) g.fillRect(rnd.between(0, width) & ~3, rnd.between(GROUND + 10, height - 8) & ~3, rnd.between(2, 6) * 4, 4);

    // gentle snowfall (in front of everything but the HUD)
    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 20, max: 45 }, speedX: { min: -10, max: 10 },
      scale: { min: 1, max: 2.5 }, alpha: { min: 0.5, max: 0.9 }, frequency: 120,
    }).setDepth(50);
  }

  /**
   * The I Building as seen from the plaza: long wings with corner pavilions, a central block that
   * steps up in tiers to a tall shaft, a columned lantern and the spire with its gold star.
   */
  private drawTower(g: Phaser.GameObjects.Graphics): void {
    const CX = 560;
    const CREAM = 0xf1e8d4, SHADE = 0xdccfb4, DEEP = 0xc4b494, WIN = 0x5d6f88, WIN_L = 0x8fa8c6, SNOW = 0xffffff;
    // facade block lit from the left: right edge in shade, snow along the top ledge
    const block = (x: number, y: number, w: number, h: number, ledge = 4) => {
      g.fillStyle(DEEP).fillRect(x - ledge, y - 4, w + ledge * 2, 6); // cornice
      g.fillStyle(CREAM).fillRect(x, y + 2, w, h - 2);
      g.fillStyle(SHADE).fillRect(x + w - Math.max(6, Math.round(w * 0.14)), y + 2, Math.max(6, Math.round(w * 0.14)), h - 2);
      g.fillStyle(SNOW).fillRect(x - ledge, y - 7, w + ledge * 2, 3);
    };
    const windows = (x0: number, x1: number, y: number, rows: number, dx = 14, w = 6, h = 10, dy = 24) => {
      for (let r = 0; r < rows; r++) for (let x = x0; x + w <= x1; x += dx) {
        g.fillStyle(WIN).fillRect(x, y + r * dy, w, h);
        g.fillStyle(WIN_L).fillRect(x, y + r * dy, w, 3);
        g.fillStyle(SNOW).fillRect(x - 1, y + r * dy + h, w + 2, 2); // snow on the sill
      }
    };

    // wings and corner pavilions
    block(240, 352, 640, GROUND - 352, 2);
    windows(252, 446, 368, 4, 14, 6, 10, 24);
    windows(676, 868, 368, 4, 14, 6, 10, 24);
    for (const px of [292, 778]) {
      block(px, 316, 60, GROUND - 316);
      windows(px + 8, px + 56, 330, 5, 14, 6, 12, 26);
      block(px + 18, 292, 24, 24, 2); // small tower on the pavilion
      g.fillStyle(WIN).fillRect(px + 27, 298, 6, 12);
      g.fillStyle(DEEP).fillRect(px + 24, 280, 12, 10);
      g.fillStyle(SNOW).fillRect(px + 22, 278, 16, 3);
      g.fillStyle(DEEP).fillRect(px + 29, 270, 2, 8);
    }

    // central block and the tiers stepping up
    block(CX - 110, 296, 220, GROUND - 296, 6);
    windows(CX - 98, CX + 104, 312, 4, 16, 6, 12, 22);
    block(CX - 86, 266, 172, 30, 6);
    windows(CX - 74, CX + 80, 274, 1, 16, 6, 12);
    // rooftop shrubs on the tier ledges, dusted with snow
    for (const sx of [CX - 104, CX + 88]) { g.fillStyle(0x2f6b45).fillRect(sx, 284, 16, 10); g.fillStyle(SNOW).fillRect(sx, 283, 16, 3); }
    block(CX - 64, 236, 128, 30, 6);
    windows(CX - 54, CX + 58, 244, 1, 16, 6, 12);
    for (const sx of [CX - 80, CX + 66]) { g.fillStyle(0x2f6b45).fillRect(sx, 254, 14, 10); g.fillStyle(SNOW).fillRect(sx, 253, 14, 3); }
    block(CX - 42, 186, 84, 50, 4);
    windows(CX - 32, CX + 36, 196, 2, 16, 6, 10, 20);
    block(CX - 30, 150, 60, 36, 4);
    // arched window on the upper shaft
    g.fillStyle(WIN).fillRect(CX - 7, 160, 14, 20).fillRect(CX - 5, 157, 10, 3);
    g.fillStyle(WIN_L).fillRect(CX - 5, 160, 10, 4);
    // columned lantern
    g.fillStyle(DEEP).fillRect(CX - 22, 146, 44, 4);
    g.fillStyle(CREAM).fillRect(CX - 18, 118, 36, 28);
    for (let x = CX - 14; x < CX + 14; x += 8) g.fillStyle(0x8a99b0).fillRect(x, 122, 4, 20);
    g.fillStyle(SHADE).fillRect(CX + 12, 118, 6, 28);
    g.fillStyle(SNOW).fillRect(CX - 24, 143, 48, 3);
    // cap, drum, spire and the gold star
    g.fillStyle(DEEP).fillRect(CX - 20, 112, 40, 6);
    g.fillStyle(SNOW).fillRect(CX - 20, 109, 40, 3);
    g.fillStyle(CREAM).fillRect(CX - 12, 96, 24, 13);
    g.fillStyle(SHADE).fillRect(CX + 6, 96, 6, 13);
    g.fillStyle(SNOW).fillRect(CX - 14, 93, 28, 3);
    g.fillStyle(CREAM).fillRect(CX - 5, 70, 10, 23);
    g.fillStyle(SHADE).fillRect(CX + 2, 70, 3, 23);
    g.fillStyle(DEEP).fillRect(CX - 2, 54, 4, 16);
    g.fillStyle(0xf2c14e).fillRect(CX - 6, 46, 12, 6).fillRect(CX - 3, 42, 6, 12).fillRect(CX - 1, 40, 2, 16);
    g.fillStyle(0xfff3c4).fillRect(CX - 2, 46, 2, 2);

    // entrance portico: columns, a Christmas wreath, campus banners, snowy steps
    g.fillStyle(DEEP).fillRect(CX - 56, 398, 112, 6);
    g.fillStyle(SNOW).fillRect(CX - 56, 395, 112, 3);
    g.fillStyle(0x3a4a66).fillRect(CX - 48, 404, 96, GROUND - 404 - 10);
    for (let x = CX - 48; x <= CX + 44; x += 23) g.fillStyle(0xfffaf0).fillRect(x, 404, 6, GROUND - 404 - 10);
    g.fillStyle(0x2f8f4e).fillCircle(CX, 380, 11);
    g.fillStyle(CREAM).fillCircle(CX, 380, 6);
    g.fillStyle(0xd23b3b).fillRect(CX - 4, 388, 8, 4).fillRect(CX - 7, 370, 3, 3).fillRect(CX + 5, 374, 3, 3).fillRect(CX - 9, 382, 3, 3);
    [[CX - 92, 0xf2c14e], [CX - 74, 0x3d7fc2], [CX + 66, 0xd23b3b], [CX + 84, 0x2fa3a0]].forEach(([x, c]) => {
      g.fillStyle(c).fillRect(x, 404, 10, 36);
      g.fillStyle(0xffffff, 0.5).fillRect(x + 2, 410, 6, 3);
    });
    for (let i = 0; i < 3; i++) {
      g.fillStyle(i % 2 ? 0xd8e4f0 : 0xeef4fb).fillRect(CX - 60 - i * 8, GROUND - 10 + i * 4, 120 + i * 16, 4);
    }

    // festive lights along the wing rooflines
    const bulbs = [0xd23b3b, 0xf2c14e, 0x2fa35a, 0x5aa9e6];
    for (let x = 246, i = 0; x < 876; x += 12, i++) {
      if (x > CX - 116 && x < CX + 116) continue;
      g.fillStyle(bulbs[i % 4]).fillRect(x, 352 + (i % 2) * 2, 3, 3);
    }

    // cypress trees in front of the wings, like the real plaza
    for (const x of [372, 396, 420, 446, 666, 692, 716, 742]) {
      const h = 46 + ((x * 7) % 16);
      g.fillStyle(0x1f5a38).fillRect(x - 6, GROUND - h + 8, 12, h - 8).fillRect(x - 4, GROUND - h + 2, 8, 6).fillRect(x - 2, GROUND - h - 2, 4, 4);
      g.fillStyle(0x2f8f4e).fillRect(x - 6, GROUND - h + 8, 4, h - 12);
      g.fillStyle(SNOW).fillRect(x - 2, GROUND - h - 2, 4, 2).fillRect(x - 4, GROUND - h + 2, 8, 2).fillRect(x - 6, GROUND - h + 16, 5, 2);
    }
  }
}

/** Bird sprite sheets (2 wing frames each, facing right) and the film roll icons. */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('bird-sparrow')) return;
  type Pal = { body: string; light: string; wing: string; head: string; belly: string; beak: string; tail?: 'long'; breast?: string; hat?: boolean; patch?: string };
  const pals: Record<string, Pal> = {
    sparrow: { body: '#8a5a3b', light: '#b98a5f', wing: '#5e3a22', head: '#7a4a2e', belly: '#ecdcc6', beak: '#f2c14e' },
    pigeon: { body: '#8d96aa', light: '#aab3c4', wing: '#6f7890', head: '#5e6873', belly: '#c3c9d6', beak: '#e8d6bf', breast: '#5aa9a0' },
    magpie: { body: '#1a1a24', light: '#33334a', wing: '#2b3a66', head: '#111118', belly: '#f4f4f4', beak: '#3a3a46', tail: 'long', patch: '#f4f4f4' },
    kingfisher: { body: '#1f8fd0', light: '#4fc0f0', wing: '#2fb5e8', head: '#1a6fb0', belly: '#f08a2e', beak: '#15141c' },
    robin: { body: '#7a5a3e', light: '#9a7454', wing: '#5e4430', head: '#6b4c33', belly: '#ecdcc6', beak: '#f2c14e', breast: '#e2483b', hat: true },
  };
  const W = 18, H = 14;
  for (const [key, p] of Object.entries(pals)) {
    const tex = makeCanvasTexture(scene, `bird-${key}`, W * 2, H, (c) => {
      for (let f = 0; f < 2; f++) {
        const o = f * W;
        const r = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(o + x, y, w, h); };
        // tail
        if (p.tail === 'long') r(0, 7, 6, 2, p.body); else r(2, 7, 3, 2, p.body);
        // body + belly
        r(5, 6, 8, 5, p.body); r(6, 5, 6, 7, p.body); r(5, 6, 3, 2, p.light);
        r(7, 10, 6, 2, p.belly);
        if (p.breast) r(11, 8, 3, 3, p.breast);
        // head + eye + beak
        r(11, 4, 5, 5, p.head); r(12, 5, 1, 1, p.light);
        r(14, 5, 1, 1, '#ffffff'); r(14, 6, 1, 1, '#15141c');
        r(16, 6, 2, 1, p.beak);
        if (p.hat) { r(11, 2, 5, 2, '#d23b3b'); r(10, 1, 3, 1, '#d23b3b'); r(9, 0, 2, 2, '#ffffff'); r(11, 4, 5, 1, '#ffffff'); }
        // wing up / down
        if (f === 0) { r(6, 1, 5, 5, p.wing); r(7, 0, 3, 1, p.wing); if (p.patch) r(7, 3, 3, 2, p.patch); }
        else { r(6, 9, 5, 4, p.wing); r(7, 13, 3, 1, p.wing); if (p.patch) r(7, 10, 3, 2, p.patch); }
      }
      outlineCanvas(c, W * 2, H);
    });
    // the outline pass may bleed 1px between frames; frames stay 18 px wide
    tex.add(0, 0, 0, 0, W, H);
    tex.add(1, 0, W, 0, W, H);
  }
  const film = (used: boolean) => (c: CanvasRenderingContext2D) => {
    c.fillStyle = used ? '#5e6873' : '#f2c14e'; c.fillRect(1, 2, 7, 8);
    c.fillStyle = used ? '#3a3f4a' : '#d23b3b'; c.fillRect(1, 4, 7, 4);
    c.fillStyle = '#d8dee8'; c.fillRect(3, 0, 3, 2); c.fillRect(3, 10, 3, 2);
    outlineCanvas(c, 9, 12);
  };
  makeCanvasTexture(scene, 'film', 9, 12, film(false));
  makeCanvasTexture(scene, 'film-used', 9, 12, film(true));
}
