import Phaser from 'phaser';
import type { HubScene, PromptEvent } from './HubScene';
import { FONT, SCENES, loadBest } from './keys';
import { T } from '../gfx/campusTiles';

const MAP_SCALE = 1; // minimap pixels per tile

/** Screen-space overlay for the campus: title, snowfall, prompts, toasts and the minimap. Not zoomed. */
export class HudScene extends Phaser.Scene {
  private hub!: HubScene;
  private prompt!: Phaser.GameObjects.Container;
  private promptBg!: Phaser.GameObjects.Rectangle;
  private promptText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private mapLayer!: Phaser.GameObjects.Container;
  private dot!: Phaser.GameObjects.Rectangle;
  private mapOrigin = { x: 0, y: 0 };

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
      .text(16, 12, 'SNOWFALL GAMES · VinUni', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' })
      .setShadow(2, 2, '#0b1626', 0, true, true);
    const best = loadBest('snowball-toss');
    this.add
      .text(16, 40, `Arrows/WASD or tap to walk · Shift to run · M for map\nBest snowball score: ${best}`, {
        fontFamily: FONT, fontSize: '14px', color: '#dbe9f7',
      })
      .setShadow(1, 1, '#0b1626', 0, true, true);
    this.add
      .text(width - 8, height - 6, 'Campus layout: © OpenStreetMap contributors', { fontFamily: FONT, fontSize: '10px', color: '#dbe9f7' })
      .setOrigin(1, 1)
      .setAlpha(0.8);

    this.promptBg = this.add.rectangle(0, 0, 420, 44, 0x0b1626, 0.85).setStrokeStyle(2, 0xf2c14e);
    this.promptText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '17px', color: '#ffffff', align: 'center' }).setOrigin(0.5);
    this.prompt = this.add.container(width / 2, height - 50, [this.promptBg, this.promptText]).setVisible(false);
    this.promptBg.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.hub.tryEnter();
    });

    this.toast = this.add
      .text(width / 2, height - 100, '', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', align: 'center' })
      .setOrigin(0.5)
      .setShadow(1, 1, '#0b1626', 0, true, true)
      .setAlpha(0);

    this.buildMinimap();
    this.input.keyboard!.on('keydown-M', () => this.mapLayer.setVisible(!this.mapLayer.visible));

    this.hub.events.on('prompt', this.onPrompt, this);
    this.hub.events.on('toast', this.onToast, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hub.events.off('prompt', this.onPrompt, this);
      this.hub.events.off('toast', this.onToast, this);
    });
  }

  update(): void {
    const p = this.hub.player;
    if (!p || !this.mapLayer.visible) return;
    this.dot.setPosition(this.mapOrigin.x + (p.x / 16) * MAP_SCALE, this.mapOrigin.y + (p.y / 16) * MAP_SCALE);
  }

  private buildMinimap(): void {
    const m = this.hub.minimap;
    const w = m.width * MAP_SCALE, h = m.height * MAP_SCALE;
    const key = 'minimap';
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.createCanvas(key, w, h)!;
    const ctx = tex.getContext();
    const color = (gid: number) => {
      const i = gid - 1;
      if (i >= T.TRACK_RING) return '#b8644f';
      if (i >= T.ICE) return '#8fc8ea';
      if (i >= T.PLAZA) return '#e6c98f';
      if (i >= T.ROAD) return '#8a919c';
      if (i >= T.PATH) return '#c9a77a';
      if (i === T.FOREST || i === T.FOREST2) return '#2a5e45';
      if (i === T.PITCH) return '#9cc99a';
      if (i === T.TRACK) return '#b8644f';
      return '#eef4fb';
    };
    m.ground.forEach((gid, k) => {
      ctx.fillStyle = color(gid);
      ctx.fillRect((k % m.width) * MAP_SCALE, Math.floor(k / m.width) * MAP_SCALE, MAP_SCALE, MAP_SCALE);
    });
    for (const b of m.buildings) {
      ctx.fillStyle = '#d86b5f';
      ctx.fillRect(b.x * MAP_SCALE, b.y * MAP_SCALE, b.w * MAP_SCALE, b.h * MAP_SCALE);
    }
    tex.refresh();

    const { width } = this.scale;
    this.mapOrigin = { x: width - w - 12, y: 12 };
    const frame = this.add.rectangle(this.mapOrigin.x - 3, this.mapOrigin.y - 3, w + 6, h + 6, 0x0b1626, 0.75).setOrigin(0).setStrokeStyle(2, 0xf2c14e);
    const img = this.add.image(this.mapOrigin.x, this.mapOrigin.y, key).setOrigin(0).setAlpha(0.95);
    this.dot = this.add.rectangle(0, 0, 4, 4, 0xd23b3b).setStrokeStyle(1, 0xffffff);
    this.tweens.add({ targets: this.dot, alpha: 0.3, yoyo: true, repeat: -1, duration: 400 });
    this.mapLayer = this.add.container(0, 0, [frame, img, this.dot]);
  }

  private onPrompt(evt: PromptEvent): void {
    if (!evt) {
      this.prompt.setVisible(false);
      return;
    }
    let text: string;
    if (evt.kind === 'info') text = `${evt.title}\n${evt.info}`;
    else text = evt.ready ? `[E] Play ${evt.title}` : `${evt.title}: coming soon`;
    this.promptText.setText(text);
    this.promptBg.setSize(Math.max(320, this.promptText.width + 32), this.promptText.height + 18);
    this.promptBg.setOrigin(0.5);
    this.prompt.setVisible(true);
  }

  private onToast(msg: string): void {
    this.toast.setText(msg).setAlpha(1);
    this.tweens.killTweensOf(this.toast);
    this.tweens.add({ targets: this.toast, alpha: 0, delay: 1800, duration: 500 });
  }
}
