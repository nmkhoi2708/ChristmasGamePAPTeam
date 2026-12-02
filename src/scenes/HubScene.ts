import Phaser from 'phaser';
import { OVERWORLD_SCALE, Player } from '../objects/Player';
import { CAMPUS_TILES_KEY } from '../gfx/campusTiles';
import { buildingTexture } from '../gfx/buildings';
import { GATE } from '../gfx/campusProps';
import { SCENES } from './keys';
import { makeCanvasTexture } from '../gfx/pixels';
import { JIMMY_KEY } from '../gfx/jimmy';
import { HUY_KEY } from '../gfx/huy';
import { CHINH_KEY } from '../gfx/chinh';
import { DUY_KEY } from '../gfx/duy';
import { CHIANH_KEY } from '../gfx/chianh';
import { DUYD_KEY } from '../gfx/duyd';
import { NAM_KEY } from '../gfx/nam';
import { LONG_KEY } from '../gfx/long';

const ZOOM = 2;
/** How close (px) you must be to any side of a building to see its description. */
const NEAR_BUILDING = 14;
const STEP = 7; // px walked between footprints
const MAX_PRINTS = 600;
const PRINT_LIFE = 20000; // ms a footprint stays before fading

interface Portal {
  zone: Phaser.GameObjects.Zone;
  kind: 'game' | 'info' | 'npc';
  scene?: string;
  npc?: string;
  title: string;
  info: string;
  ready: boolean;
  /** Doors win over "near a building" zones; lower is preferred. */
  priority: number;
  /** For building zones: the footprint, to pick the closest building. */
  footprint?: Phaser.Geom.Rectangle;
}

export type PromptEvent = { kind: 'game' | 'info' | 'npc'; title: string; info: string; ready: boolean } | null;
export type TalkEvent = { npc: string; scene: string };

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
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private prints: Phaser.GameObjects.Image[] = [];
  private lastPrint = new Phaser.Math.Vector2();
  private printSide = 1;
  private playerShadow!: Phaser.GameObjects.Image;
  /** True while a dialogue box is open; the HUD drives the conversation. */
  talking = false;

  constructor() {
    super(SCENES.hub);
  }

  create(): void {
    this.portals = [];
    this.buildings = [];
    this.activePortal = null;
    this.entering = false;
    this.talking = false;
    this.prints = [];
    if (!this.textures.exists('footprint')) {
      // a boot print: 3 px across, 5 px long (sole + heel), pressed-snow blue
      makeCanvasTexture(this, 'footprint', 3, 5, (c) => {
        c.fillStyle = '#9db4d0'; c.fillRect(0, 0, 3, 3); c.fillRect(0, 4, 3, 1);
        c.fillStyle = '#8199b8'; c.fillRect(1, 1, 1, 1); c.fillRect(1, 4, 1, 1);
      });
    }

    const map = this.make.tilemap({ key: 'campus' });
    const tiles = map.addTilesetImage('campus', CAMPUS_TILES_KEY)!;
    this.ground = map.createLayer('ground', tiles, 0, 0)!.setDepth(0);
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
    if (fountain) {
      this.add.image(fountain.x!, fountain.y!, 'fountain').setOrigin(0.5, 74 / 104).setDepth(fountain.y! + 24);
      // oval basin, roughly: a wide band plus a taller middle
      solid(fountain.x! - 56, fountain.y! - 12, 112, 26);
      solid(fountain.x! - 40, fountain.y! - 20, 80, 40);
    }
    const colL = byName('colonnade-left');
    if (colL) {
      this.add.image(colL.x!, colL.y!, 'colonnade').setOrigin(0.5, 1).setDepth(colL.y!);
      solid(colL.x! - 27, colL.y! - 8, 54, 8);
    }
    const colR = byName('colonnade-right');
    if (colR) {
      this.add.image(colR.x!, colR.y!, 'colonnade').setOrigin(0.5, 1).setFlipX(true).setDepth(colR.y!);
      solid(colR.x! - 27, colR.y! - 8, 54, 8);
    }
    const tree = byName('giant-tree');
    if (tree) {
      this.add.image(tree.x!, tree.y!, 'xmas-tree').setOrigin(0.5, 1).setDepth(tree.y!);
      solid(tree.x! - 26, tree.y! - 10, 52, 10);
      this.add.particles(tree.x!, tree.y! - 96, 'snowflake', {
        tint: [0xf2c14e, 0xffffff], lifespan: 900, speed: { min: 4, max: 14 }, scale: { start: 1, end: 0 }, frequency: 220,
      }).setDepth(tree.y! + 1);
    }
    // Christmas market: the red stage north of the fountain and the booths on the front lawns
    // (their tiles are already blocked in the map, so these are just the pictures)
    for (const o of objects.filter((o) => o.type === 'stage' || o.type === 'booth')) {
      const bottom = o.y! + o.height!;
      const key = o.type === 'stage' ? 'xmas-stage' : `booth-${Number(prop(o, 'kind') ?? 0)}`;
      this.add.image(o.x! + o.width! / 2, bottom, key).setOrigin(0.5, 1).setDepth(bottom);
    }

    // NPCs: a sprite, a small solid at the feet and a talk zone around them (wins over doors)
    for (const o of objects.filter((o) => o.type === 'npc')) {
      const npc = String(prop(o, 'npc'));
      // `lift` stands someone up on a raised floor (Long on the stage), drawn just over it
      const lift = Number(prop(o, 'lift') ?? 0);
      this.add.image(o.x!, o.y! - 1 - lift, 'shadow').setScale(0.75).setDepth(lift ? o.y! + 0.4 : 0.6);
      const sprite = this.add.sprite(o.x!, o.y! - lift, npc === 'long' ? LONG_KEY : npc === 'huy' ? HUY_KEY : npc === 'chinh' ? CHINH_KEY : npc === 'duy' ? DUY_KEY : npc === 'chianh' ? CHIANH_KEY : npc === 'duyd' ? DUYD_KEY : npc === 'nam' ? NAM_KEY : JIMMY_KEY, 0).setOrigin(0.5, 1).setScale(OVERWORLD_SCALE).setDepth(o.y! + (lift ? 0.5 : 0));
      this.tweens.add({ targets: sprite, scaleY: OVERWORLD_SCALE * 1.04, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.easeInOut' });
      if (npc === 'huy') {
        // every couple of seconds: a quick "6 7" hand scale
        this.time.addEvent({
          delay: 2600, loop: true,
          callback: () => [1, 2, 1, 2, 1, 2, 0].forEach((f, i) => this.time.delayedCall(i * 170, () => sprite.setFrame(f))),
        });
      } else if (npc === 'chianh' || npc === 'duyd') {
        // a little hands-up cheer every few seconds
        this.time.addEvent({
          delay: 2900, loop: true,
          callback: () => [1, 2, 1, 2, 0].forEach((f, i) => this.time.delayedCall(i * 200, () => sprite.setFrame(f))),
        });
      } else if (npc === 'duy') {
        // jogs on the spot every few seconds, warming up for the track
        this.time.addEvent({
          delay: 3000, loop: true,
          callback: () => [1, 2, 1, 2, 1, 2, 1, 2, 0].forEach((f, i) => this.time.delayedCall(i * 140, () => sprite.setFrame(f))),
        });
      } else if (npc === 'chinh') {
        // every few seconds he raises the camera and the flash pops
        this.time.addEvent({
          delay: 3400, loop: true,
          callback: () => {
            sprite.setFrame(1);
            this.time.delayedCall(450, () => {
              const f = this.add.circle(o.x! + 1, o.y! - 22, 5, 0xffffff, 0.95).setDepth(o.y! + 1);
              this.tweens.add({ targets: f, scale: 2.4, alpha: 0, duration: 260, onComplete: () => f.destroy() });
            });
            this.time.delayedCall(1100, () => sprite.setFrame(0));
          },
        });
      } else if (npc === 'long') {
        // hypes the market every few seconds: fist pumps, and a burst of music notes off the stage
        this.time.addEvent({
          delay: 2400, loop: true,
          callback: () => {
            [1, 0, 1, 0, 1, 0].forEach((f, i) => this.time.delayedCall(i * 180, () => sprite.setFrame(f)));
            for (let i = 0; i < 3; i++) {
              const n = this.add.text(o.x! + (i - 1) * 10, o.y! - lift - 30, '♪', { fontFamily: 'monospace', fontSize: '10px', color: ['#f2c14e', '#ff6a5c', '#7fd18b'][i] })
                .setOrigin(0.5).setDepth(o.y! + 1).setResolution(4);
              this.tweens.add({ targets: n, y: n.y - 22 - i * 4, x: n.x + (i - 1) * 8, alpha: 0, duration: 1100, delay: i * 150, onComplete: () => n.destroy() });
            }
          },
        });
      } else if (npc === 'nam') {
        // a faint purple aura breathing behind him, and every few seconds the shades go on and glint
        const glow = this.add.image(o.x!, o.y! - 14, 'aura-glow').setTint(0xb07af5).setBlendMode(Phaser.BlendModes.ADD).setScale(0.75).setAlpha(0.35).setDepth(o.y! - 0.5);
        this.tweens.add({ targets: glow, scale: 0.9, alpha: 0.55, yoyo: true, repeat: -1, duration: 1300, ease: 'Sine.easeInOut' });
        this.time.addEvent({
          delay: 3600, loop: true,
          callback: () => { sprite.setFrame(1); this.time.delayedCall(250, () => sprite.setFrame(2)); this.time.delayedCall(650, () => sprite.setFrame(1)); this.time.delayedCall(1300, () => sprite.setFrame(0)); },
        });
      } else {
        // Jimmy flexes every few seconds
        this.time.addEvent({
          delay: 3200, loop: true,
          callback: () => { sprite.setFrame(1); this.time.delayedCall(900, () => sprite.setFrame(0)); },
        });
      }
      solid(o.x! - 5, o.y! - 5, 10, 5);
      const zone = this.add.zone(o.x!, o.y!, 56, 48);
      this.portals.push({
        zone, kind: 'npc', npc, scene: prop(o, 'scene') as string | undefined,
        title: String(prop(o, 'title')), info: '', ready: true, priority: -1,
      });
    }
    objects.filter((o) => o.type === 'snowman').forEach((o) => {
      this.add.image(o.x!, o.y!, 'snowman').setOrigin(0.5, 1).setDepth(o.y!);
      solid(o.x! - 5, o.y! - 5, 10, 5);
    });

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
        priority: 0,
      });
    }
    // Every named building also shows its description when you are close to any of its sides
    for (const o of objects.filter((o) => o.type === 'building' && String(prop(o, 'title') ?? ''))) {
      const n = NEAR_BUILDING;
      const zone = this.add.zone(o.x! + o.width! / 2, o.y! + o.height! / 2, o.width! + n * 2, o.height! + n * 2);
      this.portals.push({
        zone,
        kind: 'info',
        title: String(prop(o, 'title')),
        info: String(prop(o, 'info') ?? ''),
        ready: false,
        priority: 1,
        footprint: new Phaser.Geom.Rectangle(o.x!, o.y!, o.width!, o.height!),
      });
    }

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    const spawn = objects.find((o) => o.type === 'spawn')!;
    const returning = this.registry.get('hubReturnPoint') as { x: number; y: number } | undefined;
    this.player = new Player(this, returning?.x ?? spawn.x!, returning?.y ?? spawn.y!);
    this.playerShadow = this.add.image(this.player.x, this.player.y, 'shadow').setScale(0.75).setDepth(0.6);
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
    if (!portal || this.entering || this.talking || portal.kind === 'info') return;
    if (portal.kind === 'npc') {
      this.talking = true;
      this.player.setVelocity(0, 0);
      this.player.anims.stop();
      const evt: TalkEvent = { npc: portal.npc!, scene: portal.scene! };
      this.events.emit('talk', evt);
      return;
    }
    if (!portal.ready || !portal.scene) {
      this.events.emit('toast', `${portal.title} is still being built. Check back soon!`);
      return;
    }
    // Come back to the spot just outside the door
    this.startMinigame(portal.scene, { x: portal.zone.x, y: portal.zone.y + portal.zone.height / 2 + 8 });
  }

  /** Called by the HUD when a conversation ends; `scene` set means the player agreed to play. */
  endTalk(scene?: string): void {
    if (!scene) {
      // small delay so the closing key press doesn't reopen the dialogue
      this.time.delayedCall(200, () => {
        this.talking = false;
        this.activePortal = null; // re-show the "Talk to" prompt
      });
      return;
    }
    this.startMinigame(scene, { x: this.player.x, y: this.player.y });
  }

  private startMinigame(target: string, returnPoint: { x: number; y: number }): void {
    this.entering = true;
    this.registry.set('hubReturnPoint', returnPoint);
    this.cameras.main.fadeOut(350, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(target));
  }

  update(): void {
    if (this.entering || this.talking) {
      this.player.setVelocity(0, 0);
      return;
    }
    this.player.update();
    this.player.setDepth(this.player.y);
    this.playerShadow.setPosition(this.player.x, this.player.y - 1);
    this.leaveFootprints();

    // See-through buildings when you walk behind them
    const pb = this.player.getBounds();
    for (const b of this.buildings) {
      const behind = this.player.y < b.bottom && Phaser.Geom.Intersects.RectangleToRectangle(pb, b.img.getBounds());
      b.img.setAlpha(behind ? 0.45 : 1);
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const feet = new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height);
    const fx = feet.centerX, fy = feet.centerY;
    const dist = (p: Portal) => {
      const r = p.footprint ?? p.zone.getBounds();
      return Math.hypot(Math.max(r.x - fx, 0, fx - r.right), Math.max(r.y - fy, 0, fy - r.bottom));
    };
    let hit: Portal | null = null;
    for (const p of this.portals) {
      if (!Phaser.Geom.Intersects.RectangleToRectangle(feet, p.zone.getBounds())) continue;
      if (!hit || p.priority < hit.priority || (p.priority === hit.priority && dist(p) < dist(hit))) hit = p;
    }
    if (hit !== this.activePortal) {
      this.activePortal = hit;
      const evt: PromptEvent = hit ? { kind: hit.kind, title: hit.title, info: hit.info, ready: hit.ready } : null;
      this.events.emit('prompt', evt);
    }
  }

  /** Stamps a trail of footprints while walking on snowy lawn; old prints fade away. */
  private leaveFootprints(): void {
    const p = this.player;
    const body = p.body as Phaser.Physics.Arcade.Body;
    const moving = body.velocity.lengthSq() > 1;
    if (!moving) {
      this.lastPrint.set(p.x, p.y);
      return;
    }
    if (Phaser.Math.Distance.Between(p.x, p.y, this.lastPrint.x, this.lastPrint.y) < STEP) return;
    this.lastPrint.set(p.x, p.y);

    const tile = this.ground.getTileAtWorldXY(p.x, p.y - 2);
    // Lawn tiles are gids 1-4 (LAWN, LAWN_TUFT, LAWN_SPARKLE, LAWN_SHADE)
    if (!tile || tile.index < 1 || tile.index > 4) return;

    const angle = Math.atan2(body.velocity.y, body.velocity.x);
    this.printSide = -this.printSide;
    const off = 2 * this.printSide;
    const x = p.x - Math.sin(angle) * off;
    const y = p.y - 1 + Math.cos(angle) * off;

    let print: Phaser.GameObjects.Image;
    if (this.prints.length >= MAX_PRINTS) {
      print = this.prints.shift()!;
      this.tweens.killTweensOf(print);
      print.setPosition(x, y);
    } else {
      print = this.add.image(x, y, 'footprint');
    }
    this.prints.push(print);
    print.setRotation(angle + Math.PI / 2).setDepth(0.5).setAlpha(0.9);
    this.tweens.add({ targets: print, alpha: 0, delay: PRINT_LIFE, duration: 4000 });
  }
}
