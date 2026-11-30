import Phaser from 'phaser';
import { Player } from '../objects/Player';
import { CAMPUS_TILES_KEY } from '../gfx/campusTiles';
import { buildingTexture } from '../gfx/buildings';
import { GATE } from '../gfx/campusProps';
import { SCENES } from './keys';

const ZOOM = 2;

interface Portal {
  zone: Phaser.GameObjects.Zone;
  kind: 'game' | 'info';
  scene?: string;
  title: string;
  info: string;
  ready: boolean;
}

export type PromptEvent = { kind: 'game' | 'info'; title: string; info: string; ready: boolean } | null;

export interface MinimapData {
  width: number;
  height: number;
  ground: number[];
  buildings: { x: number; y: number; w: number; h: number }[];
}

type TiledObj = Phaser.Types.Tilemaps.TiledObject;
const prop = (o: TiledObj, name: string) =>
  (o.properties as { name: string; value: unknown }[] | undefined)?.find((p) => p.name === name)?.value;

/** The VinUni campus hub (map built by scripts/gen-campus-map.mjs). */
export class HubScene extends Phaser.Scene {
  player!: Player;
  minimap!: MinimapData;
  private portals: Portal[] = [];
  private activePortal: Portal | null = null;
  private entering = false;
  private buildings: { img: Phaser.GameObjects.Image; bottom: number }[] = [];

  constructor() {
    super(SCENES.hub);
  }

  create(): void {
    this.portals = [];
    this.buildings = [];
    this.activePortal = null;
    this.entering = false;

    const map = this.make.tilemap({ key: 'campus' });
    const tiles = map.addTilesetImage('campus', CAMPUS_TILES_KEY)!;
    map.createLayer('ground', tiles, 0, 0)!.setDepth(0);
    map.createLayer('decor', tiles, 0, 0)!.setDepth(1);
    const blocked = map.createLayer('blocked', tiles, 0, 0)!.setVisible(false);
    blocked.setCollisionByProperty({ collides: true });

    const objects = map.getObjectLayer('objects')!.objects;
    const byName = (n: string) => objects.find((o) => o.name === n);
    const solids = this.physics.add.staticGroup();
    const solid = (x: number, y: number, w: number, h: number) => {
      const z = this.add.zone(x + w / 2, y + h / 2, w, h);
      solids.add(z);
    };

    // Buildings: roof + facade texture standing on the footprint
    objects.filter((o) => o.type === 'building').forEach((o, i) => {
      const key = String(prop(o, 'key'));
      const tex = buildingTexture(this, key, o.width! / 16, o.height! / 16, i);
      const bottom = o.y! + o.height!;
      const img = this.add.image(o.x!, bottom, tex).setOrigin(0, 1).setDepth(bottom);
      this.buildings.push({ img, bottom });
    });

    // Landmarks
    const gate = byName('gate');
    if (gate) {
      this.add.image(gate.x!, gate.y!, 'gate').setOrigin(0.5, 1).setDepth(gate.y!);
      const half = GATE.opening / 2;
      solid(gate.x! - GATE.w / 2, gate.y! - 10, GATE.w / 2 - half, 10);
      solid(gate.x! + half, gate.y! - 10, GATE.w / 2 - half, 10);
    }
    const fountain = byName('fountain');
    if (fountain) this.add.image(fountain.x!, fountain.y!, 'fountain').setOrigin(0.5, 74 / 104).setDepth(fountain.y! + 24);
    const colL = byName('colonnade-left');
    if (colL) this.add.image(colL.x!, colL.y!, 'colonnade').setOrigin(0.5, 1).setDepth(colL.y!);
    const colR = byName('colonnade-right');
    if (colR) this.add.image(colR.x!, colR.y!, 'colonnade').setOrigin(0.5, 1).setFlipX(true).setDepth(colR.y!);
    const tree = byName('giant-tree');
    if (tree) {
      this.add.image(tree.x!, tree.y!, 'xmas-tree').setOrigin(0.5, 1).setDepth(tree.y!);
      solid(tree.x! - 26, tree.y! - 10, 52, 10);
      this.add.particles(tree.x!, tree.y! - 96, 'snowflake', {
        tint: [0xf2c14e, 0xffffff], lifespan: 900, speed: { min: 4, max: 14 }, scale: { start: 1, end: 0 }, frequency: 220,
      }).setDepth(tree.y! + 1);
    }
    const sled = byName('sled-hill');
    if (sled) this.add.image(sled.x!, sled.y!, 'sled-sign').setOrigin(0.5, 1).setDepth(sled.y!);
    const stadiumSign = byName('stadium-sign');
    if (stadiumSign) this.add.image(stadiumSign.x! + 40, stadiumSign.y! + 8, 'stadium-sign').setOrigin(0.5, 1).setDepth(stadiumSign.y! + 8);
    objects.filter((o) => o.type === 'snowman').forEach((o) => this.add.image(o.x!, o.y!, 'snowman').setOrigin(0.5, 1).setDepth(o.y!));

    // Doors: minigame portals and building info signs
    for (const o of objects.filter((o) => o.type === 'portal' || o.type === 'info')) {
      const zone = this.add.zone(o.x! + o.width! / 2, o.y! + o.height! / 2, o.width!, o.height!);
      this.portals.push({
        zone,
        kind: o.type === 'portal' ? 'game' : 'info',
        scene: prop(o, 'scene') as string | undefined,
        title: String(prop(o, 'title')),
        info: String(prop(o, 'info') ?? ''),
        ready: Boolean(prop(o, 'ready')),
      });
    }

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    const spawn = objects.find((o) => o.type === 'spawn')!;
    const returning = this.registry.get('hubReturnPoint') as { x: number; y: number } | undefined;
    this.player = new Player(this, returning?.x ?? spawn.x!, returning?.y ?? spawn.y!);
    this.physics.add.collider(this.player, blocked);
    this.physics.add.collider(this.player, solids);

    this.minimap = {
      width: map.width,
      height: map.height,
      ground: map.getLayer('ground')!.data.flat().map((t) => t.index),
      buildings: objects.filter((o) => o.type === 'building').map((o) => ({ x: o.x! / 16, y: o.y! / 16, w: o.width! / 16, h: o.height! / 16 })),
    };

    const cam = this.cameras.main;
    cam.setZoom(ZOOM);
    cam.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    cam.setBackgroundColor('#24533d');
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
    if (!portal || this.entering || portal.kind === 'info') return;
    if (!portal.ready || !portal.scene) {
      this.events.emit('toast', `${portal.title} is still being built. Check back soon!`);
      return;
    }
    this.entering = true;
    // Come back to the spot just outside the door
    this.registry.set('hubReturnPoint', { x: portal.zone.x, y: portal.zone.y + portal.zone.height / 2 + 8 });
    const target = portal.scene;
    this.cameras.main.fadeOut(350, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(target));
  }

  update(): void {
    if (this.entering) {
      this.player.setVelocity(0, 0);
      return;
    }
    this.player.update();
    this.player.setDepth(this.player.y);

    // See-through buildings when you walk behind them
    const pb = this.player.getBounds();
    for (const b of this.buildings) {
      const behind = this.player.y < b.bottom && Phaser.Geom.Intersects.RectangleToRectangle(pb, b.img.getBounds());
      b.img.setAlpha(behind ? 0.45 : 1);
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const feet = new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height);
    const hit = this.portals.find((p) => Phaser.Geom.Intersects.RectangleToRectangle(feet, p.zone.getBounds())) ?? null;
    if (hit !== this.activePortal) {
      this.activePortal = hit;
      const evt: PromptEvent = hit ? { kind: hit.kind, title: hit.title, info: hit.info, ready: hit.ready } : null;
      this.events.emit('prompt', evt);
    }
  }
}
