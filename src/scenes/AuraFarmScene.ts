import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { NAM_KEY, NAM_PORTRAIT, makeAuraTextures } from '../gfx/nam';
import { I_NIGHT, drawIBuilding } from '../gfx/iBuilding';
import { NAM_STORY } from '../story/nam';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture, outlineCanvas } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'aura-farm';
const DURATION = 30_000;

// Layout (screen px)
const GROUND = 440; // plaza snow line, I Building above
const NAM = { x: 480, y: 476, scale: 3.5 };
/** Where orbs may appear: the whole screen minus the HUD strip, the legend and Nam himself. */
const FIELD = { x0: 60, x1: 900, y0: 115, y1: 470 };
const NAM_BOX = new Phaser.Geom.Rectangle(NAM.x - 70, NAM.y - 150, 140, 160);
/** Click radius around an orb or yap bubble (generous, it's a reflex game). */
const HIT_R = 30;

/** Aura tiers: [min aura, name, colour, score multiplier]. */
const TIERS: [number, string, number, number][] = [
  [0, 'FAINT', 0xdbe9f7, 1],
  [20, 'BLUE', 0x5aa9e6, 1.5],
  [40, 'PURPLE', 0xb07af5, 2],
  [62, 'GOLD', 0xf2c14e, 2.5],
  [85, 'MAX', 0xfff3c4, 3],
];
const tierOf = (aura: number) => TIERS.reduce((t, row, i) => (aura >= row[0] ? i : t), 0);

interface Target {
  kind: 'orb' | 'yap';
  body: Phaser.GameObjects.Container;
  ring?: Phaser.GameObjects.Arc;
  born: number;
  life: number;
  dead: boolean;
}

/** How hard each moment of the round is: spawn gap (ms), orb lifetime (ms), max targets on screen, yap chance. */
function difficulty(t: number): { gap: number; life: number; max: number; yap: number } {
  if (t < 8_000) return { gap: 640, life: 1500, max: 2, yap: 0 };
  if (t < 16_000) return { gap: 540, life: 1300, max: 3, yap: 0.16 };
  if (t < 24_000) return { gap: 460, life: 1150, max: 4, yap: 0.2 };
  return { gap: 400, life: 1000, max: 4, yap: 0.24 };
}

/** Aura Farm: click the aura orbs popping up all over the screen to make Nam's aura bigger and brighter. */
export class AuraFarmScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private phase: 'countdown' | 'play' | 'over' = 'countdown';
  private startedAt = 0;
  private nextSpawn = 0;
  private aura = 0;
  private tier = 0;
  private peakTier = 0;
  private maxMs = 0;
  private score = 0;
  private hits = 0;
  private misses = 0;
  private combo = 0;
  private bestCombo = 0;
  private warned = false;
  private lastSecond = 0;
  private targets: Target[] = [];
  private glintUntil = 0;

  private nam!: Phaser.GameObjects.Sprite;
  private haloOuter!: Phaser.GameObjects.Image;
  private haloInner!: Phaser.GameObjects.Image;
  private beam!: Phaser.GameObjects.Image;
  private flames!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dim!: Phaser.GameObjects.Rectangle;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Rectangle;
  private auraBar!: Phaser.GameObjects.Rectangle;
  private auraLabel!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.auraFarm);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'countdown';
    this.aura = 0;
    this.tier = 0;
    this.peakTier = 0;
    this.maxMs = 0;
    this.score = 0;
    this.hits = 0;
    this.misses = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.warned = false;
    this.lastSecond = 0;
    this.targets = [];
    this.glintUntil = 0;
    makeAuraTextures(this);
    makeTextures(this);

    const { width, height } = this.scale;
    this.drawPlaza();
    // everything but Nam and his aura dims as the aura grows
    this.dim = this.add.rectangle(0, 0, width, height, 0x05080f, 0).setOrigin(0).setDepth(60);

    // the aura: a light beam (max tier only), two halos and rising sparks, all additive
    const cy = NAM.y - 16 * NAM.scale;
    this.beam = this.add.image(NAM.x, NAM.y - 20, 'aura-beam').setOrigin(0.5, 1).setDisplaySize(90, NAM.y).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(70);
    this.haloOuter = this.add.image(NAM.x, cy, 'aura-glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(71);
    this.haloInner = this.add.image(NAM.x, cy, 'aura-glow').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(72);
    this.flames = this.add.particles(0, 0, 'aura-spark', {
      x: { min: NAM.x - 40, max: NAM.x + 40 }, y: { min: NAM.y - 100, max: NAM.y - 4 },
      lifespan: { min: 500, max: 900 }, speedY: { min: -150, max: -60 }, speedX: { min: -10, max: 10 },
      scale: { start: 3, end: 0 }, alpha: { start: 1, end: 0 }, blendMode: Phaser.BlendModes.ADD, frequency: -1,
    }).setDepth(73);

    // Nam: never moves, never reacts (except the shades)
    this.add.image(NAM.x, NAM.y - 2, 'shadow').setScale(NAM.scale * 0.9).setDepth(74);
    this.nam = this.add.sprite(NAM.x, NAM.y, NAM_KEY, 0).setOrigin(0.5, 1).setScale(NAM.scale).setDepth(75);
    this.tweens.add({ targets: this.nam, scaleY: NAM.scale * 1.015, yoyo: true, repeat: -1, duration: 1400, ease: 'Sine.easeInOut' });

    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-20, 24, 0, 0, 16, 0, 4, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 260 } }).setOrigin(0.5);
    this.bubble = this.add.container(NAM.x + 110, NAM.y - 32 * NAM.scale - 24, [bubbleBg, tail, this.bubbleText]).setDepth(900).setAlpha(0);

    // HUD: time bar in the middle, score on the right, aura meter on the left
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.add.rectangle(width / 2, 14, 300, 22, 0x0b1626, 0.85).setOrigin(0.5, 0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.timeBar = this.add.rectangle(width / 2 - 146, 18, 292, 14, 0x2ecc71).setOrigin(0, 0).setDepth(1001);
    this.timeText = this.add.text(width / 2 + 162, 18, '30', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 14, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(1000).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 46, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px', color: '#dbe9f7' }).setOrigin(1, 0).setDepth(1000);
    this.comboText = this.add.text(width - 20, 62, '', { ...hud, fontSize: '8px', color: '#f2c14e' }).setOrigin(1, 0).setDepth(1000);
    this.add.text(20, 12, 'AURA', { ...hud, fontSize: '8px', color: '#dbe9f7' }).setDepth(1000);
    this.add.rectangle(20, 26, 220, 18, 0x0b1626, 0.85).setOrigin(0).setStrokeStyle(3, 0xffffff).setDepth(1000);
    this.auraBar = this.add.rectangle(24, 30, 0, 10, TIERS[0][2]).setOrigin(0).setDepth(1001);
    for (const [min] of TIERS.slice(1)) this.add.rectangle(24 + 212 * (min / 100), 30, 2, 10, 0xffffff, 0.5).setOrigin(0).setDepth(1002);
    this.auraLabel = this.add.text(250, 28, TIERS[0][1], { ...hud, fontSize: '8px', color: '#dbe9f7' }).setDepth(1000);
    this.add.text(20, 52, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setDepth(1000);
    // legend along the bottom
    this.add.rectangle(width / 2, 520, 470, 30, 0x0b1626, 0.6).setDepth(1000);
    this.add.image(width / 2 - 200, 520, 'aura-orb').setScale(2).setDepth(1001);
    this.add.text(width / 2 - 182, 520, 'click: +aura', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setOrigin(0, 0.5).setDepth(1001);
    this.add.image(width / 2 + 30, 520, 'yap').setScale(1.5).setDepth(1001);
    this.add.text(width / 2 + 56, 520, "don't: yapping costs aura", { fontFamily: FONT, fontSize: '14px', color: '#ff9c8f' }).setOrigin(0, 0.5).setDepth(1001);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x, p.y));
    this.input.keyboard!.on('keydown-ESC', () => this.backToHub());

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width, height } = this.scale;
    const steps = ['3', '2', '1', 'FARM!'];
    this.say(NAM_STORY.start, 1800);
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
        this.nextSpawn = this.time.now + 200;
      }
    }));
  }

  update(_t: number, dtMs: number): void {
    this.renderAura();
    if (this.phase !== 'play') return;
    const elapsed = this.time.now - this.startedAt;
    const left = Math.max(0, DURATION - elapsed);
    this.timeText.setText(String(Math.ceil(left / 1000)));
    this.timeBar.setSize(292 * (left / DURATION), 14);
    this.timeBar.setFillStyle(left < 10_000 ? 0xd23b3b : left < 20_000 ? 0xf1c40f : 0x2ecc71);
    const sec = Math.ceil(left / 1000);
    if (sec <= 5 && sec !== this.lastSecond && left > 0) sfx.tick();
    this.lastSecond = sec;
    if (left < 10_000 && !this.warned) { this.warned = true; this.say(NAM_STORY.lastSeconds, 1400); }
    if (left <= 0) return this.finish();

    // aura leaks away on its own, faster the bigger it is: you have to keep farming
    this.setAura(this.aura - (1.5 + this.aura * 0.03) * (dtMs / 1000));
    if (this.tier === TIERS.length - 1) this.maxMs += dtMs;

    const d = difficulty(elapsed);
    if (this.lv2) { d.gap *= 0.78; d.life *= 0.8; d.max += 1; d.yap = Math.min(0.35, d.yap + 0.1); }
    const live = this.targets.filter((t) => !t.dead && t.kind === 'orb').length;
    if (this.time.now >= this.nextSpawn && live < d.max) {
      this.spawn(Math.random() < d.yap ? 'yap' : 'orb', d.life);
      this.nextSpawn = this.time.now + d.gap * Phaser.Math.FloatBetween(0.75, 1.25);
    }

    for (const t of this.targets) {
      if (t.dead) continue;
      const k = (this.time.now - t.born) / t.life;
      if (t.ring) t.ring.setScale(2.6 - 1.6 * Math.min(1, k));
      if (k >= 1) this.expire(t);
    }
    this.targets = this.targets.filter((t) => !t.dead);
  }

  /** A spot on screen that's clear of Nam and of the other targets. */
  private freeSpot(): { x: number; y: number } {
    let best = { x: FIELD.x0, y: FIELD.y0 }, bestD = -1;
    for (let i = 0; i < 12; i++) {
      const x = Phaser.Math.Between(FIELD.x0, FIELD.x1), y = Phaser.Math.Between(FIELD.y0, FIELD.y1);
      if (NAM_BOX.contains(x, y)) continue;
      const d = Math.min(400, ...this.targets.filter((t) => !t.dead).map((t) => Math.hypot(t.body.x - x, t.body.y - y)));
      if (d > bestD) { best = { x, y }; bestD = d; }
      if (d > 140) break;
    }
    return best;
  }

  private spawn(kind: Target['kind'], life: number): void {
    const { x, y } = this.freeSpot();
    const color = TIERS[this.tier][2];
    let body: Phaser.GameObjects.Container, ring: Phaser.GameObjects.Arc | undefined;
    if (kind === 'orb') {
      const glow = this.add.image(0, 0, 'aura-glow').setScale(0.9).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7);
      const orb = this.add.image(0, 0, 'aura-orb').setScale(3);
      ring = this.add.circle(0, 0, 16).setStrokeStyle(3, color, 0.9).setScale(2.6);
      body = this.add.container(x, y, [glow, ring, orb]).setDepth(800);
      this.tweens.add({ targets: orb, angle: 90, duration: 1200, repeat: -1 });
    } else {
      // yap bubbles hang around a bit longer than orbs, wobbling like someone mid-rant
      life *= 1.4;
      const bubble = this.add.image(0, 0, 'yap').setScale(3);
      body = this.add.container(x, y, [bubble]).setDepth(800);
      this.tweens.add({ targets: bubble, angle: { from: -6, to: 6 }, yoyo: true, repeat: -1, duration: 160 });
    }
    body.setScale(0);
    this.tweens.add({ targets: body, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.targets.push({ kind, body, ring, born: this.time.now, life, dead: false });
  }

  private press(x: number, y: number): void {
    sfx.unlock();
    if (this.phase !== 'play') return;
    // nearest live target under the pointer (orbs win ties over yap bubbles)
    let hit: Target | null = null, hitD = HIT_R;
    for (const t of this.targets) {
      if (t.dead) continue;
      const d = Math.hypot(t.body.x - x, t.body.y - y) - (t.kind === 'orb' ? 2 : 0);
      if (d < hitD) { hit = t; hitD = d; }
    }
    if (!hit) {
      // clicking empty air: a little aura leaks and the combo breaks (no free spamming)
      this.breakCombo();
      this.setAura(this.aura - 3);
      this.misses++;
      const p = this.add.circle(x, y, 6).setStrokeStyle(2, 0xffffff, 0.6).setDepth(850);
      this.tweens.add({ targets: p, scale: 2, alpha: 0, duration: 220, onComplete: () => p.destroy() });
      return;
    }
    if (hit.kind === 'yap') return this.clickYap(hit);
    this.absorb(hit);
  }

  private absorb(t: Target): void {
    t.dead = true;
    const k = (this.time.now - t.born) / t.life;
    const quick = k < 0.4;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.hits++;
    const pts = Math.round((100 + (quick ? 50 : 0)) * TIERS[this.tier][3]) + Math.min(this.combo, 20) * 10;
    this.addScore(pts);
    this.setAura(this.aura + 5 + Math.min(this.combo, 10) * 0.3);
    sfx.auraHit(this.combo);
    this.floatText(t.body.x, t.body.y - 20, quick ? `+${pts} QUICK` : `+${pts}`, quick ? '#f2c14e' : '#ffffff');
    if (this.combo > 0 && this.combo % 10 === 0) this.say(Phaser.Utils.Array.GetRandom(NAM_STORY.combo), 900);

    // the orb streaks into Nam
    this.tweens.killTweensOf(t.body);
    const color = TIERS[this.tier][2];
    const streak = this.add.image(t.body.x, t.body.y, 'aura-spark').setScale(4).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(801);
    this.tweens.add({ targets: streak, x: NAM.x, y: NAM.y - 60, scale: 1, duration: 220, ease: 'Quad.easeIn', onComplete: () => streak.destroy() });
    this.tweens.add({ targets: t.body, scale: 1.6, alpha: 0, duration: 140, onComplete: () => t.body.destroy() });
    // a pulse of light from Nam
    const pulse = this.add.image(NAM.x, NAM.y - 56, 'aura-glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(1).setAlpha(0.8).setDepth(72);
    this.tweens.add({ targets: pulse, scale: 3 + this.aura / 30, alpha: 0, delay: 200, duration: 380, onComplete: () => pulse.destroy() });
  }

  private clickYap(t: Target): void {
    t.dead = true;
    this.breakCombo();
    this.setAura(this.aura - 14);
    this.misses++;
    sfx.yap();
    this.floatText(t.body.x, t.body.y - 20, '-AURA', '#ff6a5c');
    this.say(Phaser.Utils.Array.GetRandom(NAM_STORY.yap), 900);
    this.cameras.main.shake(120, 0.006);
    this.tweens.killTweensOf(t.body);
    this.tweens.add({ targets: t.body, scale: 0, angle: 30, duration: 160, onComplete: () => t.body.destroy() });
  }

  private expire(t: Target): void {
    t.dead = true;
    this.tweens.killTweensOf(t.body);
    this.tweens.add({ targets: t.body, scale: 0, alpha: 0, duration: 160, onComplete: () => t.body.destroy() });
    if (t.kind === 'yap') return; // ignoring the yapping is exactly right
    this.breakCombo();
    this.setAura(this.aura - 6);
    this.misses++;
    sfx.auraFade();
  }

  private breakCombo(): void {
    this.combo = 0;
    this.comboText.setText('');
  }

  private setAura(v: number): void {
    this.aura = Phaser.Math.Clamp(v, 0, 100);
    const tier = tierOf(this.aura);
    if (tier > this.tier && this.phase === 'play') this.tierUp(tier);
    this.tier = tier;
    this.auraBar.setSize(212 * (this.aura / 100), 10).setFillStyle(TIERS[tier][2]);
    this.auraLabel.setText(TIERS[tier][1]).setColor(Phaser.Display.Color.IntegerToColor(TIERS[tier][2]).rgba);
  }

  private tierUp(tier: number): void {
    sfx.auraTier(tier);
    // only climbing to a tier he hasn't reached yet this round gets a line, so it doesn't spam
    if (tier > this.peakTier) {
      this.peakTier = tier;
      this.say(NAM_STORY.tiers[tier - 1], 1200);
    }
    this.glint();
    const ring = this.add.circle(NAM.x, NAM.y - 56, 30).setStrokeStyle(4, TIERS[tier][2], 1).setDepth(76).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scale: 6, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
    if (tier === TIERS.length - 1) this.cameras.main.flash(180, 255, 243, 196);
  }

  /** Draws the halo, sparks and beam for the current aura. Called every frame, also after the round. */
  private renderAura(): void {
    const a = this.aura / 100;
    const color = TIERS[this.tier][2];
    const pulse = 1 + Math.sin(this.time.now / 180) * 0.05;
    this.haloOuter.setTint(color).setScale((1.4 + a * 4.6) * pulse).setAlpha(a < 0.02 ? 0 : 0.25 + a * 0.45);
    this.haloInner.setTint(0xffffff).setScale((0.9 + a * 2) * pulse).setAlpha(a < 0.02 ? 0 : 0.15 + a * 0.35);
    this.flames.particleTint = color;
    this.flames.frequency = a < 0.03 ? -1 : Math.max(8, 90 - a * 85);
    this.flames.quantity = 1 + Math.floor(a * 2);
    if (this.flames.frequency > 0 && !this.flames.emitting) this.flames.start();
    const max = this.tier === TIERS.length - 1;
    this.beam.setAlpha(max ? 0.55 + Math.sin(this.time.now / 90) * 0.15 : Math.max(0, this.beam.alpha - 0.05));
    this.dim.setAlpha(a * 0.5);
    // shades: on while glinting or at gold aura and above
    this.nam.setFrame(this.time.now < this.glintUntil ? 2 : this.tier >= 3 ? 1 : 0);
  }

  private addScore(n: number): void {
    if (!n) return;
    this.score += n;
    this.scoreText.setText(String(this.score));
    this.comboText.setText(this.combo >= 3 ? `COMBO x${this.combo}` : '');
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.25);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 120 });
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    const { width, height } = this.scale;
    for (const t of this.targets) if (!t.dead) { t.dead = true; this.tweens.add({ targets: t.body, alpha: 0, scale: 0, duration: 200 }); }
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...NAM_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    this.glint();

    const banner = this.add.text(width / 2, height / 2 - 80, 'TIME!', { fontFamily: TITLE_FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true);
    this.time.delayedCall(1100, () => {
      banner.destroy();
      sfx.fanfare();
      const pw = 620, ph = 320, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(1200);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(1201);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(1202);
      txt(x0 + 24, y0 + 24, 'AURA FARMED', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + 24, y0 + 66, `Score: ${this.score}`, 24);
      txt(x0 + 24, y0 + 100, `Orbs: ${this.hits}   Best combo: x${Math.max(1, this.bestCombo)}   Peak aura: ${TIERS[this.peakTier][1]}${this.maxMs > 0 ? ` (${(this.maxMs / 1000).toFixed(1)} s)` : ''}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 128, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
      txt(x0 + 24, y0 + 158, `Rank: ${rank.title}`, 22, '#9be37a');
      this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(1202);
      this.add.image(x0 + pw - 148, y0 + 26, NAM_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(1203);
      txt(x0 + 24, y0 + 204, `${NAM_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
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

  // ---- feedback ------------------------------------------------------------------------
  /** The one thing Nam's face ever does: the shades go on (they stay on from gold aura up) and catch the light. */
  private glint(): void {
    this.glintUntil = this.time.now + 420;
  }

  private floatText(x: number, y: number, s: string, color: string): void {
    x = Phaser.Math.Clamp(x, 90, this.scale.width - 90);
    const t = this.add.text(x, y, s, { fontFamily: TITLE_FONT, fontSize: '16px', color }).setOrigin(0.5).setDepth(960).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 700, onComplete: () => t.destroy() });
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
  /** A cold clear night on the plaza in front of the I Building, Nam right at the main door. */
  private drawPlaza(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    const rnd = new Phaser.Math.RandomDataGenerator(['aura-farm']);
    // night sky bands and stars
    [0x0a1222, 0x0d172b, 0x111d35, 0x15233f, 0x1a2a49, 0x1f3254, 0x243a5e, 0x2a4268].forEach((c, i) => g.fillStyle(c).fillRect(0, i * 50, width, 50));
    for (let i = 0; i < 60; i++) g.fillStyle(0xffffff, rnd.realInRange(0.3, 1)).fillRect(rnd.between(0, width) & ~1, rnd.between(0, 300) & ~1, 2, 2);
    // moon
    g.fillStyle(0xf4f1e0).fillCircle(150, 90, 26);
    g.fillStyle(0x0d172b).fillCircle(162, 82, 24);
    // the I Building, shifted so its door is right behind Nam
    const tower = this.add.graphics().setDepth(1).setX(NAM.x - 560);
    tower.fillStyle(0x34446a);
    for (let x = 0; x < width + 200; x += 8) tower.fillRect(x, GROUND - 48 - Math.round(Math.sin(x / 90) * 10 + Math.sin(x / 37) * 4), 8, 60);
    drawIBuilding(tower, GROUND, I_NIGHT);

    // snowy plaza, cool blue at night
    const p = this.add.graphics().setDepth(2);
    p.fillStyle(0xaebfd8).fillRect(0, GROUND, width, height - GROUND);
    p.fillStyle(0xc9d6ea).fillRect(0, GROUND, width, 4);
    p.fillStyle(0x9aadc9);
    for (let i = 0; i < 24; i++) p.fillRect(rnd.between(0, width) & ~3, rnd.between(GROUND + 10, height - 8) & ~3, rnd.between(2, 6) * 4, 4);
    // warm light spilling out of the door onto the snow
    p.fillStyle(0xf2c14e, 0.18).fillTriangle(NAM.x - 40, GROUND, NAM.x + 40, GROUND, NAM.x + 110, height).fillTriangle(NAM.x - 40, GROUND, NAM.x + 110, height, NAM.x - 110, height);

    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 20, max: 45 }, speedX: { min: -10, max: 10 },
      scale: { min: 1, max: 2.5 }, alpha: { min: 0.4, max: 0.8 }, frequency: 140,
    }).setDepth(50);
  }
}

/** The aura orb and the yap bubble. (The glow, spark and beam textures live in gfx/nam.ts.) */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('aura-orb')) return;
  makeCanvasTexture(scene, 'aura-orb', 11, 11, (c) => {
    // a little four-point crystal of light
    c.fillStyle = '#dff3ff'; c.fillRect(5, 0, 1, 11); c.fillRect(0, 5, 11, 1);
    c.fillStyle = '#ffffff'; c.fillRect(4, 2, 3, 7); c.fillRect(2, 4, 7, 3); c.fillRect(3, 3, 5, 5);
    c.fillStyle = '#fff6d6'; c.fillRect(5, 5, 1, 1);
  });
  makeCanvasTexture(scene, 'yap', 22, 16, (c) => {
    c.fillStyle = '#d23b3b'; c.fillRect(2, 0, 18, 11); c.fillRect(0, 2, 22, 7); c.fillRect(4, 11, 4, 2); c.fillRect(3, 13, 2, 2);
    c.fillStyle = '#ff6a5c'; c.fillRect(2, 1, 8, 2);
    c.fillStyle = '#ffffff'; c.fillRect(5, 5, 3, 3); c.fillRect(10, 5, 3, 3); c.fillRect(15, 5, 3, 3);
    outlineCanvas(c, 22, 16);
  });
}
