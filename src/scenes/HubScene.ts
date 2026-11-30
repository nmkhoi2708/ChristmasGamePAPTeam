import Phaser from 'phaser';
import { Player } from '../objects/Player';
import { TILESET_KEY } from '../gfx/tileset';
import { SCENES } from './keys';

const ZOOM = 3;

interface Portal {
  zone: Phaser.GameObjects.Zone;
  scene: string;
  title: string;
  ready: boolean;
}

export type PromptEvent = { title: string; ready: boolean } | null;

export class HubScene extends Phaser.Scene {
  private player!: Player;
  private portals: Portal[] = [];
  private activePortal: Portal | null = null;
  private entering = false;

  constructor() {
    super(SCENES.hub);
  }

  create(): void {
    this.portals = [];
    this.activePortal = null;
    this.entering = false;

    const map = this.make.tilemap({ key: 'village' });
    // 'village' is the tileset name inside the Tiled file; TILESET_KEY is the generated texture
    const tiles = map.addTilesetImage('village', TILESET_KEY)!;
    map.createLayer('ground', tiles, 0, 0)!;
    const decor = map.createLayer('decor', tiles, 0, 0)!;
    decor.setCollisionByProperty({ collides: true });

    const objects = map.getObjectLayer('objects')!.objects;
    const spawn = objects.find((o) => o.type === 'spawn')!;
    const treeObj = objects.find((o) => o.name === 'giant-tree');

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);

    const returning = this.registry.get('hubReturnPoint') as { x: number; y: number } | undefined;
    this.player = new Player(this, returning?.x ?? spawn.x!, returning?.y ?? spawn.y!);
    this.player.setDepth(10);
    this.physics.add.collider(this.player, decor);

    if (treeObj) {
      const tree = this.physics.add.staticImage(treeObj.x!, treeObj.y!, 'giant-tree').setOrigin(0.5, 1);
      tree.setDepth(treeObj.y!);
      (tree.body as Phaser.Physics.Arcade.StaticBody).setSize(12, 6).setOffset(18, 56);
      this.physics.add.collider(this.player, tree);
      // Gentle twinkle on the star
      this.tweens.add({ targets: tree, alpha: { from: 1, to: 0.92 }, yoyo: true, repeat: -1, duration: 900 });
    }

    for (const o of objects.filter((o) => o.type === 'portal')) {
      const prop = (name: string) => (o.properties as { name: string; value: unknown }[] | undefined)?.find((p) => p.name === name)?.value;
      const zone = this.add.zone(o.x! + o.width! / 2, o.y! + o.height! / 2, o.width!, o.height!);
      this.physics.add.existing(zone, true);
      this.portals.push({ zone, scene: String(prop('scene')), title: String(prop('title')), ready: Boolean(prop('ready')) });
    }

    const cam = this.cameras.main;
    cam.setZoom(ZOOM);
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    cam.fadeIn(400, 11, 22, 38);

    const kb = this.input.keyboard!;
    kb.on('keydown-E', this.tryEnter, this);
    kb.on('keydown-SPACE', this.tryEnter, this);
    kb.on('keydown-ENTER', this.tryEnter, this);

    this.scene.launch(SCENES.hud, { hub: this });
    this.scene.bringToTop(SCENES.hud);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.stop(SCENES.hud));
  }

  /** Called by the HUD when the on-screen prompt is tapped. */
  tryEnter(): void {
    const portal = this.activePortal;
    if (!portal || this.entering) return;
    if (!portal.ready) {
      this.events.emit('toast', `${portal.title} is still being built. Check back soon!`);
      return;
    }
    this.entering = true;
    // Come back to the spot just outside the door
    this.registry.set('hubReturnPoint', { x: portal.zone.x, y: portal.zone.y + portal.zone.height / 2 + 8 });
    this.cameras.main.fadeOut(350, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(portal.scene));
  }

  update(): void {
    if (this.entering) {
      this.player.setVelocity(0, 0);
      return;
    }
    this.player.update();

    const b = this.player.body as Phaser.Physics.Arcade.Body;
    const feet = new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height);
    const hit = this.portals.find((p) => Phaser.Geom.Intersects.RectangleToRectangle(feet, p.zone.getBounds())) ?? null;
    if (hit !== this.activePortal) {
      this.activePortal = hit;
      const evt: PromptEvent = hit ? { title: hit.title, ready: hit.ready } : null;
      this.events.emit('prompt', evt);
    }
  }
}
