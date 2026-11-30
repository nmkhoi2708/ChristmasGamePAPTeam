import Phaser from 'phaser';
import type { HubScene, PromptEvent } from './HubScene';
import { FONT, SCENES, loadBest } from './keys';

/** Screen-space overlay for the hub: title, snowfall, and "press E" prompts. Not zoomed. */
export class HudScene extends Phaser.Scene {
  private hub!: HubScene;
  private prompt!: Phaser.GameObjects.Container;
  private promptText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.hud);
  }

  init(data: { hub: HubScene }): void {
    this.hub = data.hub;
  }

  create(): void {
    const { width, height } = this.scale;

    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width },
      lifespan: 9000,
      speedY: { min: 25, max: 60 },
      speedX: { min: -15, max: 15 },
      scale: { min: 1, max: 2.5 },
      alpha: { min: 0.5, max: 0.95 },
      frequency: 70,
    });

    this.add
      .text(16, 12, 'SNOWFALL GAMES', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' })
      .setShadow(2, 2, '#0b1626', 0, true, true);
    const best = loadBest('snowball-toss');
    this.add
      .text(16, 40, `Arrows/WASD or tap to walk.  Best snowball score: ${best}`, {
        fontFamily: FONT, fontSize: '14px', color: '#dbe9f7',
      })
      .setShadow(1, 1, '#0b1626', 0, true, true);

    const bg = this.add.rectangle(0, 0, 420, 44, 0x0b1626, 0.8).setStrokeStyle(2, 0xf2c14e);
    this.promptText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#ffffff', align: 'center' }).setOrigin(0.5);
    this.prompt = this.add.container(width / 2, height - 50, [bg, this.promptText]).setVisible(false);
    bg.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.hub.tryEnter();
    });

    this.toast = this.add
      .text(width / 2, height - 100, '', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', align: 'center' })
      .setOrigin(0.5)
      .setShadow(1, 1, '#0b1626', 0, true, true)
      .setAlpha(0);

    this.hub.events.on('prompt', this.onPrompt, this);
    this.hub.events.on('toast', this.onToast, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hub.events.off('prompt', this.onPrompt, this);
      this.hub.events.off('toast', this.onToast, this);
    });
  }

  private onPrompt(evt: PromptEvent): void {
    if (!evt) {
      this.prompt.setVisible(false);
      return;
    }
    this.promptText.setText(evt.ready ? `[E] Enter ${evt.title}` : `${evt.title}: coming soon`);
    this.prompt.setVisible(true);
  }

  private onToast(msg: string): void {
    this.toast.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1800, duration: 500 });
  }
}
