import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { FONT, SCENES, loadBest, saveBest } from './keys';

const ROUND_SECONDS = 30;
const THROW_COOLDOWN = 300; // ms
const BALL_SPEED = 1300; // screen px per second

/** Lanes from far (small, fast, valuable) to near (big, slow, cheap). */
const LANES = [
  { y: 200, scale: 2, speed: 210, points: 3, count: 2 },
  { y: 290, scale: 2.5, speed: 150, points: 2, count: 2 },
  { y: 385, scale: 3, speed: 100, points: 1, count: 3 },
];

interface Target {
  img: Phaser.GameObjects.Image;
  dir: number;
  speed: number;
  points: number;
  down: boolean;
}

export class SnowballTossScene extends Phaser.Scene {
  private targets: Target[] = [];
  private score = 0;
  private timeLeft = ROUND_SECONDS;
  private lastThrow = 0;
  private over = false;
  private scoreText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private thrower!: Phaser.GameObjects.Image;

  constructor() {
    super(SCENES.snowballToss);
  }

  create(): void {
    this.targets = [];
    this.score = 0;
    this.timeLeft = ROUND_SECONDS;
    this.lastThrow = 0;
    this.over = false;
    const { width, height } = this.scale;

    this.drawBackdrop(width, height);

    LANES.forEach((lane, li) => {
      for (let i = 0; i < lane.count; i++) {
        const img = this.add.image(((i + 0.5) / lane.count) * width + li * 60, lane.y, 'target').setOrigin(0.5, 1).setScale(lane.scale);
        img.setDepth(lane.y);
        this.targets.push({ img, dir: li % 2 === 0 ? 1 : -1, speed: lane.speed, points: lane.points, down: false });
      }
    });

    this.thrower = this.add.image(width / 2, height - 8, 'player', 3).setOrigin(0.5, 1).setScale(5).setDepth(1000);

    const style = { fontFamily: FONT, fontSize: '24px', color: '#ffffff', fontStyle: 'bold' };
    this.scoreText = this.add.text(20, 16, 'Score 0', style).setDepth(2000).setShadow(2, 2, C.night, 0, true, true);
    this.timeText = this.add.text(width - 20, 16, `${ROUND_SECONDS}s`, style).setOrigin(1, 0).setDepth(2000).setShadow(2, 2, C.night, 0, true, true);
    const hint = this.add
      .text(width / 2, 60, 'Click or tap to throw. Far targets score more. Esc to leave.', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(2000).setShadow(1, 1, C.night, 0, true, true);
    this.tweens.add({ targets: hint, alpha: 0, delay: 3500, duration: 800 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.throwAt(p.x, p.y));
    this.input.keyboard!.on('keydown-SPACE', () => {
      const p = this.input.activePointer;
      this.throwAt(p.x, Math.min(p.y, height - 120));
    });
    this.input.keyboard!.on('keydown-ESC', () => this.backToHub());

    this.time.addEvent({
      delay: 1000,
      repeat: ROUND_SECONDS - 1,
      callback: () => {
        this.timeLeft--;
        this.timeText.setText(`${this.timeLeft}s`).setColor(this.timeLeft <= 5 ? '#ff8080' : '#ffffff');
        if (this.timeLeft <= 0) this.endRound();
      },
    });

    this.cameras.main.fadeIn(350, 11, 22, 38);
  }

  private drawBackdrop(width: number, height: number): void {
    const g = this.add.graphics();
    // Sky bands
    const sky = [0x0b1626, 0x14284a, 0x1e3a66, 0x2b4f80];
    sky.forEach((c, i) => g.fillStyle(c).fillRect(0, i * 30, width, 30));
    // Distant hills and pines
    g.fillStyle(0xc5d8ec).fillRect(0, 120, width, height - 120);
    g.fillStyle(0xdbe8f6).fillEllipse(200, 135, 520, 70).fillEllipse(760, 130, 620, 80);
    for (let x = 10; x < width; x += 38) {
      const h = 40 + ((x * 37) % 25);
      g.fillStyle(0x1f6b3a).fillTriangle(x, 125, x + 15, 125 - h, x + 30, 125);
      g.fillStyle(0xffffff).fillTriangle(x + 10, 125 - h + 14, x + 15, 125 - h, x + 20, 125 - h + 14);
    }
    // Snow field with lane tracks
    g.fillStyle(0xe8f1fb).fillRect(0, 130, width, height - 130);
    LANES.forEach((l) => g.fillStyle(0xd1e0f0).fillRect(0, l.y - 4, width, 8));
    // Snow bank the player stands behind
    g.fillStyle(0xffffff).fillEllipse(width / 2, height + 10, width * 1.2, 110);
  }

  private throwAt(x: number, y: number): void {
    if (this.over) return;
    const now = this.time.now;
    if (now - this.lastThrow < THROW_COOLDOWN) return;
    this.lastThrow = now;

    const sx = this.thrower.x;
    const sy = this.thrower.y - 70;
    const dist = Phaser.Math.Distance.Between(sx, sy, x, y);
    const duration = Math.max(150, (dist / BALL_SPEED) * 1000);
    // Shrinks as it flies away to fake depth
    const endScale = Phaser.Math.Linear(1.5, 3.5, Phaser.Math.Clamp((y - 150) / 300, 0, 1));
    const ball = this.add.image(sx, sy, 'snowball').setScale(4).setDepth(1500);
    this.tweens.add({
      targets: ball,
      x, y,
      scale: endScale,
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => {
        ball.destroy();
        this.resolveHit(x, y);
      },
    });
    this.tweens.add({ targets: this.thrower, scaleY: 4.6, yoyo: true, duration: 80 });
  }

  private resolveHit(x: number, y: number): void {
    // Hit test against the bullseye part only (top 14 of 24 px)
    const hit = this.targets.find((t) => {
      if (t.down) return false;
      const b = t.img.getBounds();
      const face = new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height * (14 / 24));
      return face.contains(x, y);
    });
    this.splat(x, y, !!hit);
    if (!hit) return;

    hit.down = true;
    this.score += hit.points;
    this.scoreText.setText(`Score ${this.score}`);
    const pop = this.add.text(x, y - 20, `+${hit.points}`, { fontFamily: FONT, fontSize: '22px', color: '#f2c14e', fontStyle: 'bold' })
      .setOrigin(0.5).setDepth(1800).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: pop, y: y - 60, alpha: 0, duration: 700, onComplete: () => pop.destroy() });

    const baseScale = hit.img.scaleX;
    this.tweens.add({
      targets: hit.img, scaleY: 0, duration: 120,
      onComplete: () => {
        this.time.delayedCall(900, () => {
          this.tweens.add({ targets: hit.img, scaleY: baseScale, duration: 160, onComplete: () => (hit.down = false) });
        });
      },
    });
  }

  private splat(x: number, y: number, hit: boolean): void {
    for (let i = 0; i < 8; i++) {
      const bit = this.add.image(x, y, 'snowflake').setScale(hit ? 3 : 2).setDepth(1600);
      const a = (i / 8) * Math.PI * 2;
      this.tweens.add({
        targets: bit, x: x + Math.cos(a) * 24, y: y + Math.sin(a) * 16, alpha: 0, duration: 350,
        onComplete: () => bit.destroy(),
      });
    }
    if (!hit) this.cameras.main.shake(60, 0.002);
  }

  update(_t: number, dtMs: number): void {
    const dt = dtMs / 1000;
    const w = this.scale.width;
    for (const t of this.targets) {
      t.img.x += t.dir * t.speed * dt;
      if (t.img.x < 30 && t.dir < 0) t.dir = 1;
      if (t.img.x > w - 30 && t.dir > 0) t.dir = -1;
    }
  }

  private endRound(): void {
    this.over = true;
    const { width, height } = this.scale;
    const isBest = saveBest('snowball-toss', this.score);
    const best = loadBest('snowball-toss');

    this.add.rectangle(width / 2, height / 2, 460, 220, 0x0b1626, 0.88).setStrokeStyle(3, 0xf2c14e).setDepth(3000);
    this.add.text(width / 2, height / 2 - 60, "Time's up!", { fontFamily: FONT, fontSize: '32px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(3001);
    this.add.text(width / 2, height / 2, `Score: ${this.score}${isBest ? '   NEW BEST!' : `   Best: ${best}`}`, {
      fontFamily: FONT, fontSize: '22px', color: isBest ? '#f2c14e' : '#dbe9f7',
    }).setOrigin(0.5).setDepth(3001);
    this.add.text(width / 2, height / 2 + 60, 'Enter / tap: back to village    R: play again', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5).setDepth(3001);

    // Small delay so a throw-click at the buzzer doesn't immediately exit
    this.time.delayedCall(600, () => {
      this.input.once('pointerdown', () => this.backToHub());
      this.input.keyboard!.once('keydown-ENTER', () => this.backToHub());
      this.input.keyboard!.once('keydown-R', () => this.scene.restart());
    });
  }

  private backToHub(): void {
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }
}
