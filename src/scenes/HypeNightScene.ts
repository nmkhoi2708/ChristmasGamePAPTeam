import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { LONG_KEY, LONG_PORTRAIT } from '../gfx/long';
import { makeAuraTextures } from '../gfx/nam';
import { pixelText, pixelTextW } from '../gfx/market';
import { CHIBI_H, CHIBI_W, drawChibi, type Look } from '../gfx/chibi';
import { LONG_STORY } from '../story/long';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture, outlineCanvas } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'hype-night';
const BPM = 124;
const BEAT = 60_000 / BPM;
const BARS = 23; // ~45 s of song
const DURATION = BARS * 4 * BEAT + 600;

// Background is painted on a 240x135 canvas and scaled x4.
const S = 4;
const DECK_Y = 94 * S; // where people stand on the stage
const LONG = { x: 74 * S, y: DECK_Y, scale: 3.5 };
// The note highway on the right
const LANES = [660, 750, 840];
const LANE_W = 78;
const TOP_Y = 70;
const HIT_Y = 452;
const TRAVEL = 1500; // ms a note takes from the top to the hit line
const PERFECT = 60;
const GOOD = 135;
const LANE_COLORS = [0xd23b3b, 0xf2c14e, 0x2fbf5a];
const KEY_LABELS = ['← A', '↓ S', '→ D'];

/** Hype tiers: [min hype, name, colour]. Each one switches on more of the party. */
const TIERS: [number, string, number][] = [
  [0, 'QUIET', 0x8aa0c0],
  [20, 'WARM', 0xf2c14e],
  [45, 'LIVELY', 0xff8a3d],
  [70, 'ROCKING', 0xff4f6d],
  [90, 'CHRISTMAS!', 0x7fe0ff],
];
const tierOf = (h: number) => TIERS.reduce((t, row, i) => (h >= row[0] ? i : t), 0);

// An original little tune: I - vi - IV - V, the melody walks the chord tones (lane 0 low, 1 mid, 2 high).
const HZ = (n: number) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [
  { tones: [72, 76, 79], bass: 48 }, // C
  { tones: [69, 72, 76], bass: 45 }, // Am
  { tones: [69, 72, 77], bass: 41 }, // F
  { tones: [71, 74, 79], bass: 43 }, // G
];

interface Note { t: number; lane: number; freq: number; sprite?: Phaser.GameObjects.Image; done: boolean }

/** Same chart every time (seeded), so best scores are fair. Gets busier as the song goes on. */
function buildChart(): Note[] {
  const rnd = new Phaser.Math.RandomDataGenerator(['hype-night-chart']);
  const notes: Note[] = [];
  let lane = 1, same = 0;
  for (let bar = 1; bar < BARS; bar++) {
    const chord = CHORDS[bar % 4];
    const halves: number[] = [];
    for (let h = 0; h < 8; h++) {
      const onBeat = h % 2 === 0;
      let p: number;
      if (bar < 4) p = h === 0 || h === 4 ? 1 : 0;
      else if (bar < 8) p = onBeat ? 1 : 0;
      else if (bar < 14) p = onBeat ? 1 : 0.3;
      else if (bar < 20) p = onBeat ? 1 : 0.55;
      else p = onBeat ? 1 : 0.8;
      if (rnd.frac() < p) halves.push(h);
    }
    for (const h of halves) {
      let next = Phaser.Math.Clamp(lane + rnd.between(-1, 1), 0, 2);
      if (next === lane && ++same > 1) { next = lane === 1 ? (rnd.frac() < 0.5 ? 0 : 2) : 1; same = 0; } else if (next !== lane) same = 0;
      lane = next;
      notes.push({ t: (bar * 4 + h / 2) * BEAT, lane, freq: HZ(chord.tones[lane]), done: false });
    }
  }
  return notes;
}

/** Hype Night: Long hypes the Christmas market crowd; hit the notes to fill the Hype meter and light the party up. */
export class HypeNightScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private get travel() { return this.lv2 ? 1_050 : TRAVEL; }
  private phase: 'countdown' | 'play' | 'over' = 'countdown';
  private songStart = 0;
  private notes: Note[] = [];
  private hype = 0;
  private tier = 0;
  private peakTier = 0;
  private score = 0;
  private perfects = 0;
  private goods = 0;
  private misses = 0;
  private combo = 0;
  private bestCombo = 0;
  private halfBeat = -1;
  private warned = false;
  private lastSecond = 0;
  private nextFirework = 0;

  private long!: Phaser.GameObjects.Sprite;
  private dim!: Phaser.GameObjects.Rectangle;
  private bulbs: { img: Phaser.GameObjects.Rectangle; glow: Phaser.GameObjects.Image; color: number }[] = [];
  private treeLights: { img: Phaser.GameObjects.Rectangle; color: number }[] = [];
  private treeGlows: Phaser.GameObjects.Image[] = [];
  private spots: Phaser.GameObjects.Image[] = [];
  private crowd: { sprite: Phaser.GameObjects.Sprite; baseY: number; from: number; phase: number; stick?: Phaser.GameObjects.Image }[] = [];
  private snow!: Phaser.GameObjects.Particles.ParticleEmitter;
  private confetti!: Phaser.GameObjects.Particles.ParticleEmitter;
  private targets: Phaser.GameObjects.Arc[] = [];
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private hypeBar!: Phaser.GameObjects.Rectangle;
  private hypeLabel!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.hypeNight);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'countdown';
    this.notes = buildChart();
    this.hype = 0;
    this.tier = 0;
    this.peakTier = 0;
    this.score = 0;
    this.perfects = 0;
    this.goods = 0;
    this.misses = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.halfBeat = -1;
    this.warned = false;
    this.lastSecond = 0;
    this.nextFirework = 0;
    this.bulbs = [];
    this.treeLights = [];
    this.treeGlows = [];
    this.spots = [];
    this.crowd = [];
    this.targets = [];
    makeAuraTextures(this);
    makeTextures(this);

    const { width, height } = this.scale;
    this.add.image(0, 0, 'hype-bg').setOrigin(0).setScale(S).setDepth(0);
    this.buildLights();

    // Long on the stage
    this.add.image(LONG.x, LONG.y - 2, 'shadow').setScale(LONG.scale * 0.9).setDepth(40);
    this.long = this.add.sprite(LONG.x, LONG.y, LONG_KEY, 0).setOrigin(0.5, 1).setScale(LONG.scale).setDepth(41);

    this.buildCrowd();
    // the dark: lifts as the hype builds
    this.dim = this.add.rectangle(0, 0, width, height, 0x04070f, 0.5).setOrigin(0).setDepth(30);

    this.snow = this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 6000, speedY: { min: 30, max: 60 }, speedX: { min: -12, max: 12 },
      scale: { min: 1.5, max: 3 }, alpha: { min: 0.5, max: 0.9 }, frequency: -1,
    }).setDepth(60);
    this.confetti = this.add.particles(0, 0, 'confetti', {
      x: { min: 0, max: 600 }, y: -10, lifespan: 3500, speedY: { min: 80, max: 160 }, speedX: { min: -40, max: 40 },
      rotate: { min: 0, max: 360 }, scale: { min: 2, max: 3 }, tint: [0xd23b3b, 0xf2c14e, 0x2fbf5a, 0x5ab3e8, 0xffffff], frequency: -1,
    }).setDepth(61);

    this.buildHighway();

    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-30, 24, 0, 0, 16, 0, 4, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 260 } }).setOrigin(0.5);
    this.bubble = this.add.container(LONG.x + 110, LONG.y - 32 * LONG.scale - 30, [bubbleBg, tail, this.bubbleText]).setDepth(900).setAlpha(0);

    // HUD
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.add.rectangle(width / 2 - 60, 14, 300, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.timeBar = this.add.rectangle(width / 2 - 206, 18, 292, 14, 0x2ecc71).setOrigin(0, 0).setDepth(1001);
    this.timeText = this.add.text(width / 2 + 102, 18, '45', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 14, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(1000).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 44, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px', color: '#dbe9f7' }).setOrigin(1, 0).setDepth(1000);
    this.comboText = this.add.text(LANES[1], HIT_Y + 44, '', { ...hud, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 12, 'HYPE', { ...hud, fontSize: '8px', color: '#dbe9f7' }).setDepth(1000);
    this.add.rectangle(20, 26, 220, 18, 0x0b1626, 0.85).setOrigin(0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.hypeBar = this.add.rectangle(24, 30, 0, 10, TIERS[0][2]).setOrigin(0).setDepth(1001);
    for (const [min] of TIERS.slice(1)) this.add.rectangle(24 + 212 * (min / 100), 30, 2, 10, 0xffffff, 0.5).setOrigin(0).setDepth(1002);
    this.hypeLabel = this.add.text(20, 50, TIERS[0][1], { ...hud, fontSize: '8px', color: '#dbe9f7' }).setDepth(1000);
    this.add.text(20, 66, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setDepth(1000);

    const kb = this.input.keyboard!;
    const bind = (keys: string[], lane: number) => keys.forEach((k) => kb.on(`keydown-${k}`, (e: KeyboardEvent) => { if (!e.repeat) this.press(lane); }));
    bind(['LEFT', 'A'], 0);
    bind(['DOWN', 'S', 'UP', 'W'], 1);
    bind(['RIGHT', 'D'], 2);
    kb.on('keydown-ESC', () => this.backToHub());
    // touch / mouse: tap a lane, or the left / middle / right third of the screen
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const onHighway = p.x > LANES[0] - LANE_W / 2 - 10;
      this.press(onHighway ? LANES.reduce((b, x, i) => (Math.abs(p.x - x) < Math.abs(p.x - LANES[b]) ? i : b), 0) : Math.min(2, Math.floor(p.x / (LANES[0] / 3))));
    });

    this.setHype(0);
    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width, height } = this.scale;
    const steps = ['3', '2', '1', 'GO!'];
    this.say(LONG_STORY.start, 1800);
    steps.forEach((s, i) => this.time.delayedCall(500 + i * BEAT, () => {
      const go = i === steps.length - 1;
      sfx.countdown(go);
      const t = this.add.text(width / 2 - 120, height / 2 - 80, s, { fontFamily: TITLE_FONT, fontSize: '56px', color: go ? '#f2c14e' : '#ffffff' })
        .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true).setScale(1.6);
      this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 320, duration: 160, onComplete: () => t.destroy() });
      if (go) {
        this.phase = 'play';
        // bar 0 is the intro: the first note lands one bar after GO
        this.songStart = this.time.now;
      }
    }));
  }

  private songPos(): number {
    return this.time.now - this.songStart;
  }

  update(_t: number, dtMs: number): void {
    this.renderParty();
    if (this.phase !== 'play') return;
    const pos = this.songPos();
    const left = Math.max(0, DURATION - pos);
    this.timeText.setText(String(Math.ceil(left / 1000)));
    this.timeBar.setSize(292 * (left / DURATION), 14);
    this.timeBar.setFillStyle(left < 10_000 ? 0xd23b3b : left < 20_000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 5 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left < 10_000 && !this.warned) { this.warned = true; this.say(LONG_STORY.lastSeconds, 1600); }
    if (left <= 0) return this.finish();

    // the band: more instruments join as the hype climbs
    const half = Math.floor(pos / (BEAT / 2));
    if (half !== this.halfBeat && pos < BARS * 4 * BEAT) {
      this.halfBeat = half;
      this.backing(half);
    }

    // the crowd cools off on its own
    this.setHype(this.hype - (1.2 + this.hype * 0.02) * (dtMs / 1000));

    for (const n of this.notes) {
      if (n.done) continue;
      const dt = n.t - pos;
      if (dt > this.travel) break;
      if (!n.sprite) {
        n.sprite = this.add.image(LANES[n.lane], TOP_Y, `hype-note-${n.lane}`).setScale(3).setDepth(820);
      }
      n.sprite.setY(HIT_Y - (dt / this.travel) * (HIT_Y - TOP_Y));
      n.sprite.setAlpha(Math.min(1, (this.travel - dt) / 200));
      if (dt < -GOOD) this.miss(n);
    }
    // keep the Long animation on the beat: a fist pump every beat once it's lively
    const beat = Math.floor(pos / BEAT);
    const pump = this.tier >= 2 && (pos % BEAT) < BEAT * 0.4 && beat % (this.tier >= 3 ? 1 : 2) === 0;
    this.long.setFrame(pump ? 1 : 0);
  }

  private backing(half: number): void {
    const beat = Math.floor(half / 2), bar = Math.floor(beat / 4), onBeat = half % 2 === 0;
    const chord = CHORDS[bar % 4];
    if (onBeat) sfx.bass(HZ(chord.bass + (beat % 2 ? 12 : 0)));
    if (this.tier >= 1 && onBeat && beat % 2 === 0) sfx.kick();
    if (this.tier >= 2 && onBeat && beat % 2 === 1) sfx.snare();
    if (this.tier >= 2 && !onBeat) sfx.hat(0.04 + this.tier * 0.01);
    if (this.tier >= 3 && onBeat) sfx.bells(0.05);
    if (this.tier >= 4 && half % 8 === 0) sfx.cheer(2);
    // the crowd and the lights pulse on every beat
    if (onBeat) for (const c of this.crowd) c.phase = this.time.now;
  }

  private press(lane: number): void {
    sfx.unlock();
    if (this.phase !== 'play') return;
    const pos = this.songPos();
    const target = this.targets[lane];
    target.setFillStyle(LANE_COLORS[lane], 0.6);
    this.time.delayedCall(90, () => target.setFillStyle(LANE_COLORS[lane], 0.15));
    let best: Note | null = null;
    for (const n of this.notes) {
      if (n.done || n.lane !== lane) continue;
      if (n.t - pos > GOOD) break;
      if (Math.abs(n.t - pos) <= GOOD) { best = n; break; }
    }
    if (!best) {
      // pressing with nothing there: a little hype leaks, but no combo break (be kind to button mashers... a bit)
      this.setHype(this.hype - 1.5);
      return;
    }
    const off = Math.abs(best.t - pos);
    this.hit(best, off <= PERFECT);
  }

  private hit(n: Note, perfect: boolean): void {
    n.done = true;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (perfect) this.perfects++; else this.goods++;
    const pts = Math.round((perfect ? 300 : 150) * (1 + this.tier * 0.25)) + Math.min(this.combo, 50) * 5;
    this.addScore(pts);
    this.setHype(this.hype + (perfect ? 5 : 3) + Math.min(this.combo, 20) * 0.1);
    sfx.hypeNote(n.freq, perfect);
    this.judge(n.lane, perfect ? 'PERFECT' : 'GOOD', perfect ? '#f2c14e' : '#ffffff');
    if (this.combo % 10 === 0) { this.say(Phaser.Utils.Array.GetRandom(LONG_STORY.combo), 900); sfx.cheer(1); }
    const s = n.sprite!;
    s.setY(HIT_Y);
    this.tweens.add({ targets: s, scale: 5, alpha: 0, duration: 160, onComplete: () => s.destroy() });
    const burst = this.add.image(LANES[n.lane], HIT_Y, 'aura-glow').setTint(LANE_COLORS[n.lane]).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8).setAlpha(0.9).setDepth(819);
    this.tweens.add({ targets: burst, scale: 2.2, alpha: 0, duration: 260, onComplete: () => burst.destroy() });
  }

  private miss(n: Note): void {
    n.done = true;
    this.misses++;
    if (this.combo >= 10) this.say(Phaser.Utils.Array.GetRandom(LONG_STORY.miss), 900);
    this.combo = 0;
    this.comboText.setText('');
    this.setHype(this.hype - 7);
    sfx.hypeMiss();
    this.judge(n.lane, 'MISS', '#ff6a5c');
    const s = n.sprite;
    if (s) this.tweens.add({ targets: s, alpha: 0, y: s.y + 30, duration: 200, onComplete: () => s.destroy() });
  }

  private judge(lane: number, s: string, color: string): void {
    const t = this.add.text(LANES[lane], HIT_Y - 46, s, { fontFamily: TITLE_FONT, fontSize: '8px', color }).setOrigin(0.5).setDepth(960).setScale(1.6).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: t, y: t.y - 26, alpha: 0, duration: 520, onComplete: () => t.destroy() });
  }

  private setHype(v: number): void {
    this.hype = Phaser.Math.Clamp(v, 0, 100);
    const tier = tierOf(this.hype);
    if (tier > this.tier && this.phase === 'play') this.tierUp(tier);
    this.tier = tier;
    this.hypeBar.setSize(212 * (this.hype / 100), 10).setFillStyle(TIERS[tier][2]);
    this.hypeLabel.setText(TIERS[tier][1]).setColor(Phaser.Display.Color.IntegerToColor(TIERS[tier][2]).rgba);
  }

  private tierUp(tier: number): void {
    sfx.auraTier(tier);
    sfx.cheer(tier);
    if (tier > this.peakTier) {
      this.peakTier = tier;
      this.say(LONG_STORY.tiers[tier - 1], 1300);
    }
    if (tier === TIERS.length - 1) { this.cameras.main.flash(200, 255, 246, 200); this.nextFirework = 0; }
  }

  /** Lights, crowd, tree, snow and fireworks follow the hype. Runs every frame, also after the round. */
  private renderParty(): void {
    const now = this.time.now;
    const tier = this.tier;
    this.dim.setAlpha(Math.max(0, 0.5 - this.hype / 100 * 0.5 - (tier >= 4 ? 0.05 : 0)));
    // string lights over the stage: on from WARM, twinkling
    this.bulbs.forEach((b, i) => {
      const on = tier >= 1 && (tier >= 3 || (Math.floor(now / 400) + i) % 3 !== 0);
      b.img.setFillStyle(on ? b.color : 0x3a3d4c);
      b.glow.setAlpha(on ? 0.45 + 0.15 * Math.sin(now / 150 + i) : 0);
    });
    // the two stage trees: light up from ROCKING
    this.treeLights.forEach((l, i) => l.img.setFillStyle(tier >= 3 && (Math.floor(now / 250) + i) % 4 !== 0 ? l.color : 0x1f5a34));
    this.treeGlows.forEach((g) => g.setAlpha(tier >= 3 ? 0.35 + 0.1 * Math.sin(now / 200) : 0));
    // spotlights from LIVELY, sweeping from ROCKING
    this.spots.forEach((s, i) => {
      s.setAlpha(tier >= 2 ? 0.22 : 0);
      s.setAngle(tier >= 3 ? Math.sin(now / 700 + i * 1.7) * 22 : (i - 1.5) * 8);
    });
    // crowd: more people turn up, then they bounce, then they jump with glow sticks
    const shown = [6, 12, 18, 24, 24][tier];
    this.crowd.forEach((c, i) => {
      const visible = i < shown;
      c.sprite.setAlpha(Phaser.Math.Linear(c.sprite.alpha, visible ? 1 : 0, 0.1));
      const k = Math.min(1, (now - c.phase) / BEAT);
      const amp = tier >= 3 ? 14 : tier >= 2 ? 6 : 0;
      c.sprite.setY(c.baseY - Math.sin(k * Math.PI) * amp * (0.7 + ((i * 7) % 5) / 10));
      c.sprite.setFrame(tier >= 3 || (tier >= 2 && i % 2 === 0) ? 1 : 0);
      c.stick?.setAlpha(c.sprite.alpha * (tier >= 2 ? 1 : 0)).setPosition(c.sprite.x + (c.from < 0 ? -10 : 10), c.sprite.y - 64);
    });
    // snow from ROCKING, confetti + fireworks at max
    this.snow.frequency = tier >= 3 ? 60 : tier >= 1 ? 400 : -1;
    if (this.snow.frequency > 0 && !this.snow.emitting) this.snow.start();
    this.confetti.frequency = tier >= 4 ? 40 : -1;
    if (tier >= 4 && !this.confetti.emitting) this.confetti.start();
    if (tier < 4 && this.confetti.emitting) this.confetti.stop();
    if (tier >= 4 && this.phase === 'play' && now >= this.nextFirework) {
      this.nextFirework = now + Phaser.Math.Between(500, 900);
      this.firework(Phaser.Math.Between(60, 560), Phaser.Math.Between(50, 170));
    }
  }

  private firework(x: number, y: number): void {
    sfx.firework();
    const color = Phaser.Utils.Array.GetRandom([0xff5a6e, 0xf2c14e, 0x7fe0ff, 0x7fd18b, 0xffffff]);
    const trail = this.add.image(x, 400, 'aura-spark').setScale(3).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(55);
    this.tweens.add({
      targets: trail, y, duration: 380, ease: 'Quad.easeOut',
      onComplete: () => {
        trail.destroy();
        const glow = this.add.image(x, y, 'aura-glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(1).setAlpha(0.7).setDepth(55);
        this.tweens.add({ targets: glow, scale: 3, alpha: 0, duration: 600, onComplete: () => glow.destroy() });
        const burst = this.add.particles(x, y, 'aura-spark', {
          speed: { min: 60, max: 170 }, lifespan: 900, scale: { start: 3, end: 0 }, tint: color, blendMode: Phaser.BlendModes.ADD,
          gravityY: 120, emitting: false,
        }).setDepth(56);
        burst.explode(36);
        this.time.delayedCall(1000, () => burst.destroy());
      },
    });
  }

  private addScore(n: number): void {
    this.score += n;
    this.scoreText.setText(String(this.score));
    this.comboText.setText(this.combo >= 3 ? `${this.combo} COMBO` : '');
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.2);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 120 });
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    const { width, height } = this.scale;
    for (const n of this.notes) if (n.sprite && !n.done) { n.done = true; this.tweens.add({ targets: n.sprite, alpha: 0, duration: 200 }); }
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...LONG_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    this.long.setFrame(1);
    sfx.cheer(Math.max(1, this.tier));

    const banner = this.add.text(width / 2, height / 2 - 80, "THAT'S A WRAP!", { fontFamily: TITLE_FONT, fontSize: '32px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true);
    this.time.delayedCall(1200, () => {
      banner.destroy();
      sfx.fanfare();
      const total = this.notes.length;
      const pw = 640, ph = 320, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(1200);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(1201);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(1202);
      txt(x0 + 24, y0 + 24, 'HYPE NIGHT', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + 24, y0 + 66, `Score: ${this.score}`, 24);
      txt(x0 + 24, y0 + 100, `Perfect ${this.perfects}  Good ${this.goods}  Miss ${total - this.perfects - this.goods}   Best combo: ${this.bestCombo}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 126, `Peak hype: ${TIERS[this.peakTier][1]}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 152, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
      txt(x0 + 24, y0 + 180, `Rank: ${rank.title}`, 22, '#9be37a');
      this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x7a1f2a).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(1202);
      this.add.image(x0 + pw - 148, y0 + 26, LONG_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(1203);
      txt(x0 + 24, y0 + 222, `${LONG_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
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

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(80, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  private buildLights(): void {
    const colors = [0xd23b3b, 0xf2c14e, 0x2fbf5a, 0x5ab3e8];
    // bulbs on a sagging wire under the truss beam
    for (let i = 0; i < 26; i++) {
      const x = (12 + i * 5.6) * S;
      const y = (21 + Math.sin((i % 13) / 12 * Math.PI) * 3) * S;
      const color = colors[i % 4];
      const glow = this.add.image(x, y, 'aura-glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(0.55).setAlpha(0).setDepth(32);
      const img = this.add.rectangle(x, y, 8, 8, 0x3a3d4c).setDepth(33);
      this.bulbs.push({ img, glow, color });
    }
    // lights on the two stage trees (tree tips at canvas x 14 / 134)
    for (const tx of [14, 134]) {
      const glow = this.add.image(tx * S, 78 * S, 'aura-glow').setTint(0xf2c14e).setBlendMode(Phaser.BlendModes.ADD).setScale(2.2).setAlpha(0).setDepth(31);
      this.treeGlows.push(glow);
      for (let i = 0; i < 12; i++) {
        const r = 4 + (i * 2.2);
        const x = (tx + Math.sin(i * 2.4) * (r / 2.6)) * S;
        const y = (64 + r) * S;
        this.treeLights.push({ img: this.add.rectangle(x, y, 6, 6, 0x1f5a34).setDepth(34), color: colors[i % 4] });
      }
    }
    // spotlights hanging from the truss
    for (let i = 0; i < 4; i++) {
      const x = (30 + i * 30) * S;
      this.spots.push(this.add.image(x, 22 * S, 'spot-cone').setOrigin(0.5, 0).setScale(4, 5.2).setTint(colors[(i + 1) % 4]).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(35));
    }
  }

  private buildCrowd(): void {
    // 24 people in three loose rows in front of the stage, filled in from the middle out
    const slots: { x: number; y: number }[] = [];
    for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
      const x = 40 + i * 70 + (row % 2) * 35 + ((i * 13 + row * 7) % 11);
      slots.push({ x, y: 500 + row * 22 });
    }
    slots.sort((a, b) => Math.abs(a.x - LONG.x) + (a.y - 500) * 2 - (Math.abs(b.x - LONG.x) + (b.y - 500) * 2));
    slots.forEach((s, i) => {
      const sprite = this.add.sprite(s.x, s.y, `crowd-${i % CROWD_LOOKS.length}`, 0).setOrigin(0.5, 1).setScale(3).setDepth(100 + s.y).setFlipX(i % 2 === 1).setAlpha(0);
      const stick = this.add.image(s.x, s.y - 60, 'glow-stick').setScale(3).setTint([0x7fe0ff, 0xff5a6e, 0x7fd18b, 0xf2c14e][i % 4]).setBlendMode(Phaser.BlendModes.ADD).setDepth(100 + s.y).setAlpha(0);
      this.crowd.push({ sprite, baseY: s.y, from: i % 2 ? 1 : -1, phase: 0, stick });
    });
  }

  private buildHighway(): void {
    const x0 = LANES[0] - LANE_W / 2, w = LANE_W * 3;
    this.add.rectangle(x0 - 6, TOP_Y - 30, w + 12, HIT_Y - TOP_Y + 70, 0x0b1626, 0.72).setOrigin(0).setStrokeStyle(3, 0xffffff, 0.8).setDepth(800);
    for (let i = 1; i < 3; i++) this.add.rectangle(x0 + i * LANE_W, TOP_Y - 30, 2, HIT_Y - TOP_Y + 70, 0xffffff, 0.15).setOrigin(0.5, 0).setDepth(801);
    this.add.rectangle(x0, HIT_Y, w, 4, 0xffffff, 0.7).setOrigin(0, 0.5).setDepth(801);
    LANES.forEach((x, i) => {
      this.targets.push(this.add.circle(x, HIT_Y, 26, LANE_COLORS[i], 0.15).setStrokeStyle(3, LANE_COLORS[i], 0.9).setDepth(802));
      this.add.image(x, HIT_Y, `hype-note-${i}`).setScale(3).setAlpha(0.25).setDepth(803);
      this.add.text(x, HIT_Y + 18 + 4, KEY_LABELS[i], { fontFamily: TITLE_FONT, fontSize: '8px', color: '#dbe9f7' }).setOrigin(0.5, 0).setDepth(803);
    });
    this.add.text(LANES[1], TOP_Y - 22, 'HIT ON THE LINE', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#f2c14e' }).setOrigin(0.5, 0).setDepth(803);
  }
}

// ---- textures ------------------------------------------------------------------------------
/** Crowd: chibi-style market-goers (from behind-ish, facing the stage = 'up'), arms down / arms up. */
const CROWD_LOOKS: Look[] = [
  { skin: ['#ffdcbc', '#f2bf98', '#d0946c'], hair: ['#45424f', '#1c1b24', '#0e0d14'], hairStyle: 'messy', top: ['#ff6a5c', '#e23b3b', '#a8253a'], sleeves: 'long', legs: ['#34384f', '#23263a'], shoes: ['#2b2b38', '#1a1a24'], eyes: '#2b1b3d' },
  { skin: ['#ffe2c4', '#ffcfa3', '#eaa47c'], hair: ['#4a4450', '#211c24', '#110d14'], hairStyle: 'santaHat', top: ['#4fb06a', '#2f8f4e', '#1f6b3a'], sleeves: 'long', legs: ['#3d4a66', '#2b344d'], shoes: ['#6b3a22', '#4a2414'], eyes: '#2b1b3d', hat: { red: ['#ff6a5c', '#e23b3b', '#a8253a'], fur: ['#ffffff', '#cdd9ee'] } },
  { skin: ['#f7d2ad', '#e6ae84', '#c4845d'], hair: ['#5a4646', '#2e2224', '#181214'], hairStyle: 'spiky', top: ['#5aa0e6', '#3b78c2', '#2a5690'], sleeves: 'long', legs: ['#34384f', '#23263a'], shoes: ['#f4f4f8', '#bcc2d0'], eyes: '#2b1b3d', scarf: ['#f2c14e', '#c99a2e'] },
  { skin: ['#ffdcbc', '#f2bf98', '#d0946c'], hair: ['#45424f', '#1c1b24', '#0e0d14'], hairStyle: 'messy', top: ['#f6f6fa', '#d6dae4', '#aab2c4'], sleeves: 'long', legs: ['#26252e', '#15141c'], shoes: ['#2b2b38', '#1a1a24'], eyes: '#2b1b3d', scarf: ['#e23b3b', '#a8253a'], cap: { color: ['#4a4856', '#26252e', '#15141c'], brim: '#1c1b22' } },
  { skin: ['#ffe2c4', '#ffcfa3', '#eaa47c'], hair: ['#7a4524', '#57301a', '#3a1f10'], hairStyle: 'santaHat', top: ['#f2c14e', '#d9a42e', '#a87a1c'], sleeves: 'long', legs: ['#3d4a66', '#2b344d'], shoes: ['#6b3a22', '#4a2414'], eyes: '#2b1b3d', hat: { red: ['#4fb06a', '#2f8f4e', '#1f6b3a'], fur: ['#ffffff', '#cdd9ee'] } },
  { skin: ['#f7d2ad', '#e6ae84', '#c4845d'], hair: ['#4d3c3e', '#231a1f', '#120c10'], hairStyle: 'messy', top: ['#4b4759', '#2d2a39', '#1b1925'], sleeves: 'long', legs: ['#5b5f6e', '#43465a'], shoes: ['#ececf2', '#b8bcc8'], eyes: '#2b1b3d', hood: { strings: '#d9d9e6' } },
];

function makeTextures(scene: Phaser.Scene): void {
  CROWD_LOOKS.forEach((look, i) => {
    const key = `crowd-${i}`;
    if (scene.textures.exists(key)) return;
    const tex = makeCanvasTexture(scene, key, CHIBI_W * 2, CHIBI_H, (ctx) => {
      drawChibi(ctx, look, 'up', 'idle', 0, 0);
      drawChibi(ctx, look, 'up', 'sixA', CHIBI_W, 0);
    });
    tex.add(0, 0, 0, 0, CHIBI_W, CHIBI_H);
    tex.add(1, 0, CHIBI_W, 0, CHIBI_W, CHIBI_H);
  });
  if (scene.textures.exists('hype-bg')) return;
  makeCanvasTexture(scene, 'hype-bg', 240, 135, drawBackground);
  // notes: red bauble (left), gold bell (down), green tree (right)
  makeCanvasTexture(scene, 'hype-note-0', 13, 14, (c) => {
    c.fillStyle = '#c99a2e'; c.fillRect(5, 0, 3, 2);
    c.fillStyle = '#d23b3b'; c.fillRect(3, 2, 7, 12); c.fillRect(1, 4, 11, 8); c.fillRect(2, 3, 9, 10);
    c.fillStyle = '#ff6a5c'; c.fillRect(3, 4, 3, 3);
    c.fillStyle = '#ffffff'; c.fillRect(3, 4, 1, 1);
    c.fillStyle = '#9e2a2a'; c.fillRect(9, 9, 2, 2); c.fillRect(6, 12, 3, 1);
    outlineCanvas(c, 13, 14);
  });
  makeCanvasTexture(scene, 'hype-note-1', 13, 14, (c) => {
    c.fillStyle = '#f2c14e'; c.fillRect(4, 1, 5, 2); c.fillRect(3, 3, 7, 4); c.fillRect(2, 7, 9, 3); c.fillRect(1, 10, 11, 2);
    c.fillStyle = '#fff2b8'; c.fillRect(4, 2, 2, 4);
    c.fillStyle = '#c99a2e'; c.fillRect(8, 4, 2, 6); c.fillRect(1, 11, 11, 1);
    c.fillStyle = '#9e6a1c'; c.fillRect(5, 12, 3, 2);
    c.fillStyle = '#d23b3b'; c.fillRect(5, 0, 3, 1);
    outlineCanvas(c, 13, 14);
  });
  makeCanvasTexture(scene, 'hype-note-2', 13, 14, (c) => {
    c.fillStyle = '#2fbf5a';
    for (let r = 0; r < 11; r++) c.fillRect(6 - Math.floor(r / 2), 1 + r, 1 + Math.floor(r / 2) * 2, 1);
    c.fillStyle = '#7fe08f'; c.fillRect(5, 4, 1, 2); c.fillRect(4, 7, 1, 2);
    c.fillStyle = '#6b4329'; c.fillRect(5, 12, 3, 2);
    c.fillStyle = '#f2c14e'; c.fillRect(6, 0, 1, 1);
    c.fillStyle = '#d23b3b'; c.fillRect(7, 6, 1, 1); c.fillRect(4, 10, 1, 1); c.fillRect(8, 9, 1, 1);
    outlineCanvas(c, 13, 14);
  });
  makeCanvasTexture(scene, 'glow-stick', 3, 9, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(0, 0, 3, 7);
    c.fillStyle = '#ffffff'; c.fillRect(1, 0, 1, 7);
    c.fillStyle = '#444'; c.fillRect(1, 7, 1, 2);
  });
  makeCanvasTexture(scene, 'confetti', 2, 1, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 2, 1); });
  // a soft light cone, pointing down from its top-centre
  makeCanvasTexture(scene, 'spot-cone', 24, 64, (c) => {
    for (let y = 0; y < 64; y++) {
      const half = 1 + (y / 64) * 11;
      for (let x = 0; x < 24; x++) {
        const d = Math.abs(x + 0.5 - 12) / half;
        if (d > 1) continue;
        const a = Math.round((1 - d * 0.7) * (1 - y / 90) * 4) / 4;
        c.fillStyle = `rgba(255,255,255,${a})`;
        c.fillRect(x, y, 1, 1);
      }
    }
  });
}

/** The market at night from the crowd: red stage with a Christmas backdrop, truss, trees, speakers, snowy ground. */
function drawBackground(c: CanvasRenderingContext2D): void {
  const px = (color: string, x: number, y: number, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // sky
  ['#0a1222', '#0d172b', '#111d35', '#15233f', '#1a2a49', '#1f3254', '#243a5e'].forEach((col, i) => px(col, 0, i * 14, 240, 14));
  const rnd = new Phaser.Math.RandomDataGenerator(['hype-bg']);
  for (let i = 0; i < 50; i++) px(rnd.frac() < 0.2 ? '#f2c14e' : '#ffffff', rnd.between(0, 239), rnd.between(0, 70));
  // the I tower far behind on the left of the stage, and a row of campus roofs
  px('#2a3a5c', 0, 78, 240, 30);
  for (let x = 0; x < 240; x += 4) px('#2a3a5c', x, 70 - Math.round(Math.sin(x / 17) * 4 + Math.sin(x / 7) * 2), 4, 10);
  px('#33466e', 176, 20, 14, 60); px('#3b5280', 176, 20, 3, 60); px('#f2c14e', 181, 14, 4, 4); px('#f2c14e', 182, 12, 2, 8);
  for (let y = 26; y < 76; y += 5) for (let x = 179; x < 188; x += 3) px(rnd.frac() < 0.5 ? '#f2d58a' : '#2a3a5c', x, y, 1, 2);
  // market booths glowing in the distance to the right of the stage
  for (let i = 0; i < 5; i++) {
    const bx = 158 + i * 17, by = 92;
    px(['#d23b3b', '#2f8f4e', '#3b78c2'][i % 3], bx, by, 14, 3);
    px('#ffffff', bx, by - 1, 14, 1);
    px('#6b4329', bx + 1, by + 3, 12, 8);
    px('#f2c14e', bx + 3, by + 5, 8, 3);
  }
  // snowy ground in front of the stage
  px('#aebfd8', 0, 106, 240, 29);
  px('#c9d6ea', 0, 106, 240, 2);
  for (let i = 0; i < 20; i++) px('#9aadc9', rnd.between(0, 236) & ~1, rnd.between(110, 132), rnd.between(2, 6), 1);

  // stage: truss towers + beam
  const L = 4, R = 146;
  for (const x of [L, R - 6]) {
    px('#8a93a6', x, 14, 6, 84);
    for (let y = 16; y < 96; y += 5) { px('#5e6678', x + 1, y, 4, 1); px('#5e6678', x + 1 + ((y / 5) % 2) * 3, y + 1, 1, 3); }
    px('#b9c1d2', x, 14, 1, 84);
  }
  px('#8a93a6', L, 12, R - L, 6);
  px('#b9c1d2', L, 12, R - L, 1);
  for (let x = L + 3; x < R - 2; x += 5) px('#5e6678', x, 14, 1, 3);
  // spot lamps on the beam
  for (let i = 0; i < 4; i++) { const x = 30 + i * 30; px('#2b2a33', x - 3, 18, 6, 4); px('#dfe6f2', x - 2, 21, 4, 1); }
  // backdrop: red curtain frame + night-sky Christmas panel
  const bx = 12, by = 26, bw = 126, bh = 64;
  px('#8f1f2a', bx, by, bw, bh);
  for (let x = bx; x < bx + bw; x += 4) px('#b02a35', x, by, 2, bh);
  const pxl = bx + 16, pyl = by + 4, pw = bw - 32, ph = bh - 6;
  px('#16294a', pxl, pyl, pw, ph);
  for (let i = 0; i < 26; i++) px(i % 4 === 0 ? '#f2c14e' : '#ffffff', pxl + 2 + ((i * 37) % (pw - 4)), pyl + 2 + ((i * 17) % (ph - 14)));
  for (let x = 0; x < pw; x++) { const hy = Math.round(5 + Math.sin(x / 11) * 3); px('#e8f1fb', pxl + x, pyl + ph - hy, 1, hy); }
  const t = 'MERRY XMAS!';
  const tw = pixelTextW(t);
  px('#f2c14e', pxl + (pw - tw * 2) / 2 - 4, pyl + 5, tw * 2 + 8, 14);
  px('#c99a2e', pxl + (pw - tw * 2) / 2 - 4, pyl + 18, tw * 2 + 8, 1);
  // double-size text: draw to a scratch canvas then scale
  const tmp = document.createElement('canvas'); tmp.width = tw; tmp.height = 5;
  const tc = tmp.getContext('2d')!;
  pixelText(tc, t, 0, 0, '#8f1f2a');
  c.imageSmoothingEnabled = false;
  c.drawImage(tmp, Math.round(pxl + (pw - tw * 2) / 2), pyl + 7, tw * 2, 10);
  const sub = 'CHRISTMAS MARKET';
  pixelText(c, sub, Math.round(pxl + (pw - pixelTextW(sub)) / 2), pyl + 24, '#dbe9f7');
  for (let r = 0; r < 14; r++) { px('#c92f3c', bx, by + r, 16 - r, 1); px('#c92f3c', bx + bw - 16 + r, by + r, 16 - r, 1); }
  for (let x = bx; x < bx + bw; x++) px('#2f8f4e', x, by - 1 + Math.round(Math.sin(x / 5)), 1, 2);
  // deck + skirt
  for (let y = 88; y < 98; y++) px(y % 4 === 3 ? '#a82432' : y < 92 ? '#c92f3c' : '#d93a46', 2, y, 148, 1);
  px('#e8f1fb', 2, 97, 148, 1);
  px('#9e2a35', 2, 98, 148, 9);
  px('#f2c14e', 2, 98, 148, 2);
  px('#c99a2e', 2, 100, 148, 1);
  for (let x = 6; x < 148; x += 5) px(['#d23b3b', '#f2c14e', '#4fbf6b', '#5ab3e8'][(x / 5 | 0) % 4], x, 102 + ((x / 5 | 0) % 2), 2, 2);
  // two Christmas trees on the stage corners (lights are added on top in the scene)
  for (const tx of [14, 134]) {
    for (let r = 0; r < 28; r++) {
      const w = 2 + Math.floor(r * 0.75) * 2 - (r % 7 === 6 ? 3 : 0);
      px(r % 7 < 3 ? '#2f8f4e' : '#1f6b3a', tx - w / 2, 62 + r, w, 1);
    }
    px('#6b4329', tx - 2, 90, 4, 4);
    px('#f2c14e', tx - 1, 59, 2, 4); px('#f2c14e', tx - 2, 60, 4, 2);
  }
  // speakers at the front
  for (const x of [26, 114]) {
    px('#2b2a33', x, 74, 12, 20);
    px('#4a4956', x + 1, 75, 10, 1);
    for (const [cy, r] of [[80, 3], [89, 2]] as const) {
      for (let y = -r; y <= r; y++) { const hw = Math.round(Math.sqrt(r * r - y * y)); px('#5e5d6c', x + 6 - hw, cy + y, hw * 2, 1); }
      px('#15141c', x + 5, cy - 1, 2, 2);
    }
  }
  // mic stand next to where Long stands
  px('#2b2a33', 84, 70, 1, 24); px('#2b2a33', 81, 93, 7, 1);
}
