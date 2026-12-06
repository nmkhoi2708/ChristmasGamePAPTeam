import Phaser from 'phaser';
import { PLAYER_KEY } from '../gfx/sprites';

/** Characters on the campus are drawn at half size so they stand about as tall as a tree. */
export const OVERWORLD_SCALE = 0.5;

const SPEED = 90; // world px per second
const RUN = 160; // holding Shift

type Dir = 'down' | 'up' | 'side';

export class Player extends Phaser.Physics.Arcade.Sprite {
  private keys: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd' | 'shift', Phaser.Input.Keyboard.Key>;
  private facing: Dir = 'down';
  /** World-space point the player walks toward while the pointer/finger is held down. */
  private moveTarget: Phaser.Math.Vector2 | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, PLAYER_KEY, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    // 24x32 chibi at half scale = one tile tall, and crisp at the hub's 2x camera zoom
    this.setScale(OVERWORLD_SCALE);
    // Small hitbox at the feet so the player can walk "behind" the top of things
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(20, 10).setOffset(2, 22); // texture px; world size is half that
    this.setCollideWorldBounds(true);

    const kb = scene.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({
      up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, w: K.W, a: K.A, s: K.S, d: K.D, shift: K.SHIFT,
    }) as Player['keys'];

    scene.input.on('pointerdown', this.trackPointer, this);
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && this.trackPointer(p));
    scene.input.on('pointerup', () => (this.moveTarget = null));
  }

  private trackPointer(p: Phaser.Input.Pointer): void {
    const cam = this.scene.cameras.main;
    const wp = cam.getWorldPoint(p.x, p.y);
    this.moveTarget = new Phaser.Math.Vector2(wp.x, wp.y);
  }

  /** Stands still and forgets where a held tap was leading. */
  halt(): void {
    this.moveTarget = null;
    this.setVelocity(0, 0);
    this.anims.stop();
  }

  update(): void {
    const k = this.keys;
    let vx = (k.right.isDown || k.d.isDown ? 1 : 0) - (k.left.isDown || k.a.isDown ? 1 : 0);
    let vy = (k.down.isDown || k.s.isDown ? 1 : 0) - (k.up.isDown || k.w.isDown ? 1 : 0);

    if (vx === 0 && vy === 0 && this.moveTarget) {
      const dx = this.moveTarget.x - this.x;
      const dy = this.moveTarget.y - this.y;
      if (Math.hypot(dx, dy) > 4) {
        vx = Math.abs(dx) > 2 ? Math.sign(dx) : 0;
        vy = Math.abs(dy) > 2 ? Math.sign(dy) : 0;
      }
    }

    const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(k.shift.isDown ? RUN : SPEED);
    this.setVelocity(v.x, v.y);

    if (vx === 0 && vy === 0) {
      this.anims.stop();
      this.setFrame({ down: 0, up: 3, side: 6 }[this.facing]);
      return;
    }
    // Horizontal wins on diagonals so side-walking reads clearly
    if (vx !== 0) {
      this.facing = 'side';
      this.setFlipX(vx < 0);
    } else {
      this.facing = vy > 0 ? 'down' : 'up';
    }
    this.anims.play(`walk-${this.facing}`, true);
  }
}
