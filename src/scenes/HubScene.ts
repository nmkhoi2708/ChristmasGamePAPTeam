import Phaser from 'phaser';
import { OVERWORLD_SCALE, Player } from '../objects/Player';
import { CAMPUS_TILES_KEY, T } from '../gfx/campusTiles';
import { TREE_FOOT, TREE_KEYS, makeTreeTextures } from '../gfx/campusTrees';
import { buildingTexture } from '../gfx/buildings';
import { GATE } from '../gfx/campusProps';
import { SCENES, saveBest } from './keys';
import { makeCanvasTexture } from '../gfx/pixels';
import { JIMMY_KEY } from '../gfx/jimmy';
import { HUY_KEY } from '../gfx/huy';
import { CHINH_KEY } from '../gfx/chinh';
import { DUY_KEY } from '../gfx/duy';
import { CHIANH_KEY } from '../gfx/chianh';
import { DUYD_KEY } from '../gfx/duyd';
import { NAM_KEY } from '../gfx/nam';
import { LONG_KEY } from '../gfx/long';
import { KIET_KEY, itemKey } from '../gfx/kiet';
import { BACH_KEY } from '../gfx/bach';
import { CHAU_KEY, CHAU_PROPS } from '../gfx/chau';
import { QUAN_KEY } from '../gfx/quan';
import { KHOI_KEY, KHOI_PROPS, foodKey } from '../gfx/khoi';
import { HIEU_FRAME, HIEU_KEY } from '../gfx/hieu';
import { sfx } from '../audio/sfx';
import { KIET_STORY } from '../story/kiet';
import {
  HUNT_ITEMS, type HuntState, allFound, foundCount, itemDef, loadHunt, newHunt, pickSpots, saveHunt,
} from '../game/kietHunt';
import { BOARD_KEY } from '../gfx/polaroids';
import { type GuideScreen, openGuide, takeItemGuide } from './GuideScene';
import { type Polaroid, loadBoard, refreshBoard, setLoreFlag, unseenCount } from '../game/polaroids';
import { epicQuests } from '../game/epicQuests';
import { PARTY_PEOPLE, invitedCount, partyReady } from '../game/partyQuest';
import { PARTY_STORY } from '../story/party';
import { FRIEND_GAME, FRIEND_GIFT, FRIEND_ITEM, PRESENT_COUNT, addFriend, dinnerReady, loadFriends, saveFriends } from '../game/friendship';
import { FRIEND_STORY } from '../story/friends';
import { PRESENT_KEY } from '../gfx/present';
import { ZEREF_STORY } from '../story/zeref';
import {
  CREWS, NPC_NAMES, QUIZ_NEEDS_RARES, TOKENS, type TokenDef, crewDone, finaleReady, isEarned, loadZeref, saveZeref,
  type ZerefState,
} from '../game/zerefLore';

/**
 * Hidden spots (rare polaroids, "Zeref's facts"). `at` is a rough world point; the spot snaps to the nearest
 * walkable tile. Pressing E there sets the lore flag `rare-N` and tears open its pack.
 */
const SECRETS: { n: number; at: [number, number]; prop?: string }[] = [
  { n: 1, at: [600, 1780] }, // just outside the main gate arch
  { n: 2, at: [730, 830] }, // A Building (library), east windows
  { n: 3, at: [600, 1540] }, // the fountain's Apollo statue, from the stage side of the basin
  { n: 4, at: [536, 1086] }, // foot of the I tower, left of the door
  { n: 5, at: [684, 1000] }, // I Building east side: the cafe
  { n: 6, at: [904, 700] }, // B Building (Auditorium), east side
  { n: 7, at: [1494, 300] }, // J dorm, by the round hall
  { n: 8, at: [542, 1150] }, // behind the Memory Board
];
/** The Auditorium steps, where Zeref's last tutor session (the quiz, epic 4) happens. */
const QUIZ_AT: [number, number] = [792, 812];

const NPC_KEYS: Record<string, string> = {
  jimmy: JIMMY_KEY, huy: HUY_KEY, chinh: CHINH_KEY, duy: DUY_KEY, chianh: CHIANH_KEY, duyd: DUYD_KEY, nam: NAM_KEY, long: LONG_KEY, kiet: KIET_KEY, bach: BACH_KEY, chau: CHAU_KEY, quan: QUAN_KEY, khoi: KHOI_KEY, hieu: HIEU_KEY,
};
/** How close (px, feet to item) you have to walk to pick up one of Kiet's things. */
const PICKUP = 11;

const ZOOM = 2;
/** How close (px) you must be to any side of a building to see its description. */
const NEAR_BUILDING = 14;
const STEP = 7; // px walked between footprints
const MAX_PRINTS = 600;
const PRINT_LIFE = 20000; // ms a footprint stays before fading
const PASS_FADE = 250; // ms to fade out at one door and back in at the other
const PASS_WALK = 600; // ms spent "inside" the building in between

interface Portal {
  zone: Phaser.GameObjects.Zone;
  kind: 'game' | 'info' | 'npc' | 'board' | 'secret' | 'quiz' | 'party' | 'dinner';
  /** For hidden spots: which rare card. */
  secret?: number;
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

/** One end of a way through a building: stand at (x, y), come out at `to`. Every way has two ends. */
interface Passage {
  zone: Phaser.Geom.Rectangle;
  to: { x: number; y: number };
  title: string;
}

export type PromptEvent = { kind: 'game' | 'info' | 'npc' | 'board' | 'secret' | 'quiz' | 'party' | 'dinner'; title: string; info: string; ready: boolean } | null;
export type TalkEvent = { npc: string; scene: string };
/** Emitted whenever Kiet's hunt changes; `found` is set when an item was just picked up. */
export type HuntEvent = { found?: string };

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
  private passages: Passage[] = [];
  private activePassage: Passage | null = null;
  private buildings: { img: Phaser.GameObjects.Image; bottom: number }[] = [];
  /** Walk-under trees by their trunk tile (ty * mapWidth + tx). */
  private trees = new Map<number, Phaser.GameObjects.Image>();
  private shadedBy = new Set<Phaser.GameObjects.Image>();
  private treeSnow!: Phaser.GameObjects.Particles.ParticleEmitter;
  private ground!: Phaser.Tilemaps.TilemapLayer;
  private prints: Phaser.GameObjects.Image[] = [];
  private lastPrint = new Phaser.Math.Vector2();
  private printSide = 1;
  private playerShadow!: Phaser.GameObjects.Image;
  /** True while a dialogue box is open; the HUD drives the conversation. */
  talking = false;
  /** Kiet's Lost & Found hunt (saved in localStorage, lives across minigames). */
  hunt: HuntState = loadHunt();
  private huntSprites = new Map<string, Phaser.GameObjects.Image>();
  private spawnTile = { x: 0, y: 0 };
  private keepClear: { x: number; y: number; r: number }[] = [];
  private namedBuildings: { title: string; rect: Phaser.Geom.Rectangle }[] = [];
  private blockedLayer!: Phaser.Tilemaps.TilemapLayer;
  private boardBubble: Phaser.GameObjects.Text | null = null;
  /** Campus Tour check areas (epic 6), in world pixels; only the spots not visited yet. */
  private tourZones: { id: string; rect: Phaser.Geom.Rectangle }[] = [];
  /** Where the party side quest starts: in front of the A Building (set from the map). */
  private partyAt = { x: 600, y: 904 };
  /** Where the evening dinner starts: in front of the T Building, left of Chi Anh (set from the map). */
  private dinnerAt = { x: 0, y: 0 };
  /** Who Zeref is talking to (for the +30 friendship when he plays their game). */
  private talkNpc: string | null = null;
  private presentSprites = new Map<number, Phaser.GameObjects.Image>();
  /** Zeref's story progress (game/zerefLore.ts). */
  lore: ZerefState = loadZeref();

  constructor() {
    super(SCENES.hub);
  }

  create(): void {
    this.portals = [];
    this.buildings = [];
    this.tourZones = [];
    this.activePortal = null;
    this.entering = false;
    this.talking = false;
    this.prints = [];
    this.huntSprites = new Map();
    this.keepClear = [];
    this.namedBuildings = [];
    this.hunt = loadHunt();
    this.lore = loadZeref();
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
    this.plantTrees(map.createLayer('decor', tiles, 0, 0)!.setDepth(1));
    const blocked = map.createLayer('blocked', tiles, 0, 0)!.setVisible(false);
    blocked.setCollisionByProperty({ collides: true });
    this.blockedLayer = blocked;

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
      // the Memory Board stands on the plaza just left of the tree
      const bx = tree.x! - 58;
      this.addMemoryBoard(bx, tree.y!);
      solid(bx - 15, tree.y! - 6, 30, 6);
    }
    // Landmarks Kiet can use in his hints, alongside the buildings
    for (const [name, title, w, h] of [['giant-tree', 'giant Christmas tree', 3, 2], ['fountain', 'fountain', 7, 4], ['gate', 'main gate', 9, 2]] as const) {
      const o = byName(name);
      if (o) this.namedBuildings.push({ title, rect: new Phaser.Geom.Rectangle(o.x! / 16 - w / 2, o.y! / 16 - h, w, h) });
    }
    for (const o of objects.filter((o) => o.type === 'stage')) {
      this.namedBuildings.push({ title: 'Christmas stage', rect: new Phaser.Geom.Rectangle(o.x! / 16, o.y! / 16, o.width! / 16, o.height! / 16) });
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
      const sprite = this.add.sprite(o.x!, o.y! - lift, NPC_KEYS[npc] ?? JIMMY_KEY, 0).setOrigin(0.5, 1).setScale(OVERWORLD_SCALE).setDepth(o.y! + (lift ? 0.5 : 0));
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
      } else if (npc === 'kiet') {
        // shy: glances left and right now and then (checking nobody is coming), and a little "..." or a "!" when
        // you have found everything and should bring it back
        this.time.addEvent({
          delay: 3800, loop: true,
          callback: () => { sprite.setFrame(1); this.time.delayedCall(700, () => sprite.setFrame(2)); this.time.delayedCall(1400, () => sprite.setFrame(0)); },
        });
        const bubble = this.add.text(o.x!, o.y! - 22, '', { fontFamily: 'monospace', fontSize: '8px', color: '#ffffff', backgroundColor: '#0b1626cc', padding: { x: 1, y: 0 } })
          .setOrigin(0.5, 1).setDepth(o.y! + 1).setResolution(4).setAlpha(0);
        this.time.addEvent({
          delay: 2600, loop: true,
          callback: () => {
            const ready = this.hunt.status === 'active' && allFound(this.hunt);
            bubble.setText(ready ? '!' : this.hunt.status === 'active' ? '?' : '...').setColor(ready ? '#f2c14e' : '#ffffff');
            this.tweens.add({ targets: bubble, alpha: 1, yoyo: true, hold: ready ? 1600 : 900, duration: 200 });
          },
        });
      } else if (npc === 'khoi') {
        // a little table of Christmas food beside him (blocked in the map); every few seconds a gingerbread man
        // drops out of the sky, he side-eyes it and catches it
        this.add.image(o.x! + 16, o.y! + 1, KHOI_PROPS).setOrigin(0.5, 1).setDepth(o.y! - 0.1);
        this.time.addEvent({
          delay: 4200, loop: true,
          callback: () => {
            sprite.setFrame(1);
            const food = this.add.image(o.x! + 2, o.y! - 70, foodKey('gingerbread')).setScale(0.6).setDepth(o.y! + 1);
            this.tweens.add({
              targets: food, y: o.y! - 30, angle: 180, duration: 700, ease: 'Quad.easeIn',
              onComplete: () => { sprite.setFrame(2); food.destroy(); this.time.delayedCall(700, () => sprite.setFrame(0)); },
            });
          },
        });
      } else if (npc === 'chau') {
        // her suitcase and a signpost of Christmas destinations on the tile beside her (blocked in the map);
        // every few seconds she looks off into the distance, like in her photo, and a paper plane drifts away
        this.add.image(o.x! + 15, o.y! + 1, CHAU_PROPS).setOrigin(0.5, 1).setDepth(o.y! - 0.1);
        this.time.addEvent({
          delay: 3600, loop: true,
          callback: () => {
            sprite.setFrame(1);
            const plane = this.add.text(o.x! - 4, o.y! - 26, '✈', { fontFamily: 'monospace', fontSize: '9px', color: '#ffffff' })
              .setOrigin(0.5).setDepth(o.y! + 1).setResolution(4);
            this.tweens.add({ targets: plane, x: plane.x - 26, y: plane.y - 16, alpha: 0, duration: 1500, ease: 'Sine.easeOut', onComplete: () => plane.destroy() });
            this.time.delayedCall(1500, () => sprite.setFrame(0));
          },
        });
      } else if (npc === 'hieu') {
        // checks his arms every few seconds: a mirror selfie (the phone flash pops), then a quick flex
        this.time.addEvent({
          delay: 3700, loop: true,
          callback: () => {
            sprite.setFrame(HIEU_FRAME.down);
            this.time.delayedCall(400, () => {
              const f = this.add.circle(o.x! + 2, o.y! - 18, 4, 0xffffff, 0.95).setDepth(o.y! + 1);
              this.tweens.add({ targets: f, scale: 2.2, alpha: 0, duration: 240, onComplete: () => f.destroy() });
            });
            this.time.delayedCall(1000, () => sprite.setFrame(HIEU_FRAME.up));
            this.time.delayedCall(1700, () => sprite.setFrame(HIEU_FRAME.idle));
          },
        });
      } else if (npc === 'quan') {
        // throws his paper up like in his photo every few seconds, and a little chart icon floats up
        this.time.addEvent({
          delay: 3500, loop: true,
          callback: () => {
            sprite.setFrame(1);
            const c = this.add.text(o.x! - 8, o.y! - 30, 'p<.05', { fontFamily: 'monospace', fontSize: '7px', color: '#2f6fd6', fontStyle: 'bold' })
              .setOrigin(0.5).setDepth(o.y! + 1).setResolution(4);
            this.tweens.add({ targets: c, y: c.y - 14, alpha: 0, delay: 300, duration: 900, onComplete: () => c.destroy() });
            this.time.delayedCall(1300, () => sprite.setFrame(0));
          },
        });
      } else if (npc === 'bach') {
        // strikes his photo pose every few seconds (finger on the cheek, pointing at you), and an A+ floats up
        this.time.addEvent({
          delay: 3300, loop: true,
          callback: () => {
            sprite.setFrame(1);
            const a = this.add.text(o.x! + 8, o.y! - 26, 'A+', { fontFamily: 'monospace', fontSize: '8px', color: '#e23b3b', fontStyle: 'bold' })
              .setOrigin(0.5).setDepth(o.y! + 1).setResolution(4);
            this.tweens.add({ targets: a, y: a.y - 14, alpha: 0, delay: 300, duration: 900, onComplete: () => a.destroy() });
            this.time.delayedCall(1300, () => sprite.setFrame(0));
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
      this.keepClear.push({ x: o.x! / 16, y: o.y! / 16, r: npc === 'kiet' ? 12 : 5 });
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
      this.namedBuildings.push({ title: String(prop(o, 'title')), rect: new Phaser.Geom.Rectangle(o.x! / 16, o.y! / 16, o.width! / 16, o.height! / 16) });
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

    this.addPassages(objects);

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    const spawn = objects.find((o) => o.type === 'spawn')!;
    this.spawnTile = { x: Math.floor(spawn.x! / 16), y: Math.floor((spawn.y! - 1) / 16) };
    this.keepClear.push({ ...this.spawnTile, r: 8 });
    for (const o of objects.filter((o) => o.type === 'landmark' || o.type === 'snowman')) this.keepClear.push({ x: o.x! / 16, y: o.y! / 16, r: o.type === 'snowman' ? 2 : 6 });
    this.spawnHuntItems();
    const returning = this.registry.get('hubReturnPoint') as { x: number; y: number } | undefined;
    this.player = new Player(this, returning?.x ?? spawn.x!, returning?.y ?? spawn.y!);
    this.playerShadow = this.add.image(this.player.x, this.player.y, 'shadow').setScale(0.75).setDepth(0.6);
    this.physics.add.collider(this.player, blocked);
    this.physics.add.collider(this.player, solids);
    this.addSecrets();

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
    kb.on('keydown-F', this.passThrough, this);

    this.addTourZones(objects);
    const libA = objects.find((o) => o.type === 'building' && String(prop(o, 'key')) === 'A');
    if (libA) this.partyAt = { x: libA.x! + libA.width! / 2, y: libA.y! + libA.height! + 8 };
    this.addPartyPortal();
    // Khoi 2026-12-16: dinner moved from the E canteen to the T Building; shifted left so it never covers Chi Anh at the door
    const dorm = objects.find((o) => o.type === 'building' && String(prop(o, 'key')) === 'T');
    if (dorm) this.dinnerAt = { x: dorm.x! + dorm.width! / 2 - 64, y: dorm.y! + dorm.height! + 8 };
    const played = this.registry.get('friendPlay') as string | undefined;
    if (played) { this.registry.remove('friendPlay'); addFriend(played, FRIEND_GAME); }
    this.talkNpc = null;
    this.spawnPresents();
    this.addDinnerPortal();

    this.scene.launch(SCENES.hud, { hub: this });
    this.scene.bringToTop(SCENES.hud);
    this.checkNewPolaroids(900);
    this.storyOnArrival();
    // a message left by whatever restarted the campus (e.g. the Memory Board's reset)
    const note = this.registry.get('hubToast') as string | undefined;
    if (note) {
      this.registry.remove('hubToast');
      this.time.delayedCall(600, () => this.events.emit('toast', note));
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.scene.stop(SCENES.hud); this.scene.stop(SCENES.board); this.scene.stop(SCENES.pack); this.scene.stop(SCENES.quiz); });
  }

  // ---- Memory Board (polaroids, beside the giant tree) -----------------------------------

  /** The cork board on two posts, with a "!" over it while there are polaroids you haven't looked at. */
  private addMemoryBoard(x: number, y: number): void {
    this.add.image(x, y - 1, 'shadow').setScale(1.1, 0.75).setDepth(0.6);
    this.add.image(x, y, BOARD_KEY).setOrigin(0.5, 1).setDepth(y);
    const bubble = this.add.text(x, y - 42, '!', { fontFamily: 'monospace', fontSize: '9px', color: '#f2c14e', backgroundColor: '#0b1626cc', padding: { x: 2, y: 0 } })
      .setOrigin(0.5, 1).setDepth(y + 1).setResolution(4).setVisible(false);
    this.tweens.add({ targets: bubble, y: y - 45, yoyo: true, repeat: -1, duration: 450, ease: 'Sine.easeInOut' });
    this.boardBubble = bubble;
    this.refreshBoardBubble();
    this.keepClear.push({ x: x / 16, y: y / 16, r: 3 });
    this.portals.push({
      zone: this.add.zone(x, y - 4, 52, 40), kind: 'board', title: 'Memory Board', info: '', ready: true, priority: -1,
    });
  }

  private refreshBoardBubble(): void {
    this.boardBubble?.setVisible(unseenCount(loadBoard()) > 0);
  }

  /** Collects any polaroid whose condition is now met (e.g. a game was just cleared) and says so. */
  private checkNewPolaroids(delay = 0): void {
    const fresh = refreshBoard(loadBoard());
    this.refreshBoardBubble();
    if (!fresh.length) return;
    const msg = fresh.length === 1
      ? `${fresh[0].before ? 'Polaroid upgraded' : 'New polaroid'}: "${fresh[0].title}"! See it on the Memory Board by the Christmas tree`
      : `${fresh.length} new polaroids! See them on the Memory Board by the Christmas tree`;
    this.time.delayedCall(delay, () => { sfx.good(); this.events.emit('toast', msg); });
  }

  openBoard(): void {
    this.talking = true;
    this.player.setVelocity(0, 0);
    this.player.anims.stop();
    this.events.emit('prompt', null);
    this.scene.launch(SCENES.board, { hub: this });
    this.scene.bringToTop(SCENES.board);
  }

  /** Called by the board view when it closes. */
  closeBoard(): void {
    this.refreshBoardBubble();
    this.endTalk(undefined);
  }

  /** Called by the HUD when the on-screen prompt is tapped. */
  tryEnter(): void {
    const portal = this.activePortal;
    if (!portal || this.entering || this.talking || portal.kind === 'info') return;
    if (portal.kind === 'board') {
      this.openBoard();
      return;
    }
    if (portal.kind === 'secret') {
      this.findSecret(portal);
      return;
    }
    if (portal.kind === 'quiz') {
      this.openQuiz();
      return;
    }
    if (portal.kind === 'party') {
      this.startMinigame(SCENES.lastClass, { x: this.player.x, y: this.player.y });
      return;
    }
    if (portal.kind === 'dinner') {
      this.startMinigame(SCENES.dinner, { x: this.player.x, y: this.player.y });
      return;
    }
    if (portal.kind === 'npc') {
      this.talking = true;
      this.player.setVelocity(0, 0);
      this.player.anims.stop();
      this.talkNpc = portal.npc!;
      if (!this.lore.talkedTo.includes(portal.npc!)) {
        this.lore.talkedTo.push(portal.npc!);
        saveZeref(this.lore);
      }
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
      // a finished epic quest (e.g. the 13th person just said hi) drops its pack before Zeref walks on
      const fresh = this.checkEpics();
      if (fresh.length) { this.openPackHere(fresh, 300); return; }
      // small delay so the closing key press doesn't reopen the dialogue
      this.time.delayedCall(200, () => {
        this.talking = false;
        this.activePortal = null; // re-show the "Talk to" prompt
      });
      return;
    }
    // playing someone's game: +30 friendship once Zeref is back (game/friendship.ts)
    if (this.talkNpc) this.registry.set('friendPlay', this.talkNpc);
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
    this.checkPickups();
    this.checkTour();
    this.checkPresents();

    this.walkUnderTrees();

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
    this.activePassage = this.passages.find((w) => Phaser.Geom.Intersects.RectangleToRectangle(feet, w.zone)) ?? null;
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

  // ---- Walking through buildings ------------------------------------------------------

  /**
   * Every building with a door can be crossed: go straight in from the door and come out of the opposite wall.
   * Buildings that touch (I, A and G) are crossed in one go. A doormat marks both ends, and it works both ways.
   */
  private addPassages(objects: TiledObj[]): void {
    this.passages = [];
    this.activePassage = null;
    if (!this.textures.exists('doormat')) {
      makeCanvasTexture(this, 'doormat', 16, 10, (c) => {
        c.fillStyle = '#7a1f2b'; c.fillRect(0, 0, 16, 10);
        c.fillStyle = '#c8323c'; c.fillRect(1, 1, 14, 8);
        c.fillStyle = '#f2c14e'; c.fillRect(3, 3, 10, 1); c.fillRect(3, 6, 10, 1);
      });
    }
    const blds = objects.filter((o) => o.type === 'building').map((o) => ({
      name: o.name, title: String(prop(o, 'title') ?? ''), x: o.x! / 16, y: o.y! / 16, w: o.width! / 16, h: o.height! / 16,
    }));
    const at = (x: number, y: number) => blds.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    for (const b of blds) {
      const door = objects.find((o) => o.type === 'info' && o.name === b.name);
      if (!door) continue;
      // the door's zone is 2 x 1.25 tiles around the tile in front of the door (see gen-campus-map.mjs)
      const dx = Math.floor(door.x! / 16 + 0.5), dy = Math.floor(door.y! / 16 + 0.25);
      const [sx, sy] = dy >= b.y + b.h ? [0, -1] : dy < b.y ? [0, 1] : dx < b.x ? [1, 0] : [-1, 0];
      const titles: string[] = [];
      let x = dx + sx, y = dy + sy;
      for (let inside = at(x, y); inside; inside = at(x, y)) {
        if (inside.title && !titles.includes(inside.title)) titles.push(inside.title);
        x += sx; y += sy;
      }
      if (!titles.length || !this.ground.getTileAt(x, y) || this.blockedLayer.getTileAt(x, y)) continue;
      const short = titles.map((t) => t.replace(/ Buildings?$/, ''));
      const title = titles.length === 1 ? titles[0] : `${short.slice(0, -1).join(', ')} & ${short[short.length - 1]} Buildings`;
      const front = { x: dx * 16 + 8, y: dy * 16 + 12 }, back = { x: x * 16 + 8, y: y * 16 + 12 };
      for (const [from, to] of [[front, back], [back, front]]) {
        this.add.image(from.x, from.y - 3, 'doormat').setDepth(0.4);
        this.passages.push({ zone: new Phaser.Geom.Rectangle(from.x - 14, from.y - 14, 28, 24), to, title });
      }
    }
  }

  /** The building you could walk through from where you stand, for the HUD's button. */
  passageTitle(): string | null {
    return this.entering || this.talking ? null : this.activePassage?.title ?? null;
  }

  /** F, or the HUD's button: fade out at this door, a moment inside, and out on the other side. */
  passThrough(): void {
    const way = this.activePassage;
    if (!way || this.entering || this.talking) return;
    this.entering = true;
    this.player.halt();
    this.events.emit('prompt', null);
    this.events.emit('toast', `Walking through the ${way.title}...`);
    sfx.door();
    const cam = this.cameras.main;
    cam.fadeOut(PASS_FADE, 11, 22, 38);
    this.time.delayedCall(PASS_FADE + PASS_WALK, () => {
      this.player.halt();
      (this.player.body as Phaser.Physics.Arcade.Body).reset(way.to.x, way.to.y);
      this.player.setDepth(way.to.y);
      this.playerShadow.setPosition(way.to.x, way.to.y - 1);
      this.lastPrint.set(way.to.x, way.to.y);
      cam.centerOn(way.to.x, way.to.y);
      cam.fadeIn(PASS_FADE, 11, 22, 38);
      sfx.door();
      this.activePortal = null; // show the prompt for this side
      this.entering = false;
    });
  }

  // ---- Zeref's story (game/zerefLore.ts) ----------------------------------------------

  /**
   * Swaps the tree tiles of the decor layer for full-size tree sprites, sorted by depth with the player,
   * so the canopy stands over you. Trees don't block: you can walk right under them.
   */
  private plantTrees(decor: Phaser.Tilemaps.TilemapLayer): void {
    makeTreeTextures(this);
    this.trees.clear();
    this.shadedBy.clear();
    const W = decor.layer.width;
    decor.forEachTile((t) => {
      const kind = t.index - 1;
      if (kind !== T.ROUND_TREE && kind !== T.PINE) return;
      const r = ((t.x * 73856093) ^ (t.y * 19349663)) >>> 0;
      const key = kind === T.PINE ? TREE_KEYS.pine : r % 3 === 0 ? TREE_KEYS.broadB : TREE_KEYS.broadA;
      const foot = t.y * 16 + 15;
      const img = this.add.image(t.x * 16 + 8 + ((r >> 4) % 3) - 1, foot + TREE_FOOT, key)
        .setOrigin(0.5, 1).setDepth(foot).setFlipX(((r >> 8) & 1) === 1);
      this.trees.set(t.y * W + t.x, img);
      decor.removeTileAt(t.x, t.y);
    });
    this.treeSnow = this.add.particles(0, 0, 'snowflake', {
      emitting: false, lifespan: 900, speedX: { min: -12, max: 12 }, speedY: { min: 5, max: 25 }, gravityY: 50,
      scale: { start: 0.9, end: 0.3 }, alpha: { start: 1, end: 0 },
    });
  }

  /** Canopies you stand under turn see-through, and shake a little snow onto you as you step in. */
  private walkUnderTrees(): void {
    const p = this.player;
    const W = this.ground.layer.width;
    const tx = Math.floor(p.x / 16), ty = Math.floor(p.y / 16);
    const now = new Set<Phaser.GameObjects.Image>();
    for (let j = 0; j <= 3; j++) for (let i = -1; i <= 1; i++) {
      const tree = this.trees.get((ty + j) * W + tx + i);
      if (!tree) continue;
      const foot = tree.depth;
      // feet behind the trunk and head inside the crown
      if (p.y < foot && p.y > foot - tree.height + 8 && Math.abs(p.x - tree.x) < tree.width / 2 - 2) now.add(tree);
    }
    for (const tree of now) {
      if (this.shadedBy.has(tree)) continue;
      tree.setAlpha(0.5);
      this.tweens.add({ targets: tree, angle: { from: -2, to: 2 }, yoyo: true, duration: 90, repeat: 1, onComplete: () => tree.setAngle(0) });
      this.treeSnow.setDepth(p.y + 1);
      this.treeSnow.explode(5, p.x, p.y - 20);
    }
    for (const tree of this.shadedBy) if (!now.has(tree)) tree.setAlpha(1);
    this.shadedBy = now;
  }

  /** Nearest walkable tile centre to a world point (for hidden spots and props). */
  private snapToWalkable(x: number, y: number): { x: number; y: number } {
    const W = this.ground.layer.width, H = this.ground.layer.height;
    const tx0 = Math.floor(x / 16), ty0 = Math.floor(y / 16);
    for (let r = 0; r < 12; r++) {
      let best: { x: number; y: number; d: number } | null = null;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const tx = tx0 + i, ty = ty0 + j;
        if (tx < 0 || ty < 0 || tx >= W || ty >= H || this.blockedLayer.getTileAt(tx, ty)) continue;
        const d = Math.hypot(i, j);
        if (!best || d < best.d) best = { x: tx * 16 + 8, y: ty * 16 + 12, d };
      }
      if (best) return best;
    }
    return { x, y };
  }

  /** Props for the hidden spots, a zone for each spot not found yet, and the quiz zone on the Auditorium steps. */
  private addSecrets(): void {
    const board = loadBoard();
    for (const sct of SECRETS) {
      const at = this.snapToWalkable(sct.at[0], sct.at[1]);
      if (sct.prop) {
        this.add.image(at.x + 12, at.y + 2, 'shadow').setDepth(0.6);
        this.add.image(at.x + 12, at.y + 4, sct.prop).setOrigin(0.5, 1).setScale(0.75).setDepth(at.y + 4);
      }
      if (board.collected.includes(`rare-${sct.n}`)) continue;
      const zone = this.add.zone(at.x, at.y, 22, 22);
      this.portals.push({ zone, kind: 'secret', secret: sct.n, title: ZEREF_STORY.secretPrompt, info: '', ready: true, priority: -2 });
      // a faint glint now and then, so a sharp eye can spot it
      this.time.addEvent({
        delay: 3000 + Math.random() * 2500, loop: true,
        callback: () => {
          if (!zone.active) return;
          const s = this.add.image(at.x + Phaser.Math.Between(-4, 4), at.y - 6, 'aura-spark').setTint(0xd6ffe2).setDepth(at.y + 1).setScale(0.5).setAlpha(0.8);
          this.tweens.add({ targets: s, scale: 1.3, alpha: 0, angle: 45, duration: 700, onComplete: () => s.destroy() });
        },
      });
    }
    if (!board.collected.includes('epic-4')) {
      const q = this.snapToWalkable(QUIZ_AT[0], QUIZ_AT[1]);
      this.portals.push({ zone: this.add.zone(q.x, q.y, 30, 24), kind: 'quiz', title: ZEREF_STORY.quizPrompt, info: '', ready: true, priority: -2 });
    }
  }

  private findSecret(portal: Portal): void {
    const fresh = [...setLoreFlag(`rare-${portal.secret}`), ...this.checkEpics()];
    this.portals = this.portals.filter((p) => p !== portal);
    portal.zone.destroy();
    this.activePortal = null;
    this.events.emit('prompt', null);
    sfx.good();
    this.events.emit('toast', ZEREF_STORY.secretFound);
    this.openPackHere(fresh);
  }

  private openQuiz(): void {
    const rares = loadBoard().collected.filter((id) => id.startsWith('rare-')).length;
    if (rares < QUIZ_NEEDS_RARES) {
      this.events.emit('toast', ZEREF_STORY.quizLocked.replace('{n}', String(QUIZ_NEEDS_RARES - rares)));
      return;
    }
    this.talking = true;
    this.player.setVelocity(0, 0);
    this.player.anims.stop();
    this.events.emit('prompt', null);
    this.scene.launch(SCENES.quiz, { hub: this });
    this.scene.bringToTop(SCENES.quiz);
  }

  /** Called by the quiz when it closes; `passed` unlocks epic 4. */
  closeQuiz(passed: boolean): void {
    if (passed) {
      const fresh = setLoreFlag('epic-4');
      this.portals = this.portals.filter((p) => { if (p.kind !== 'quiz') return true; p.zone.destroy(); return false; });
      if (fresh.length) { this.openPackHere(fresh, 300); return; }
    }
    this.endTalk(undefined);
  }

  /** Tears open a pack of freshly unlocked cards right on campus, then any guide screens (no-op if both empty). */
  openPackHere(fresh: Polaroid[], delay = 900, guide: GuideScreen[] = []): void {
    this.refreshBoardBubble();
    if (!fresh.length && !guide.length) return;
    this.talking = true;
    this.player.setVelocity(0, 0);
    this.player.anims.stop();
    this.time.delayedCall(delay, () => {
      // (a dialogue closing in the meantime may have let go of the player: hold them again)
      this.talking = true;
      this.player.setVelocity(0, 0);
      this.player.anims.stop();
      this.events.emit('prompt', null);
      const done = () => { this.refreshBoardBubble(); this.endTalk(undefined); this.events.emit('story', {}); };
      const then = () => openGuide(this, guide, done);
      if (!fresh.length) { then(); return; }
      this.scene.launch(SCENES.pack, { cards: fresh, onDone: then });
      this.scene.bringToTop(SCENES.pack);
    });
  }

  /** Every time Zeref is back on campus: the opening card once, new tokens, the Wrap Party achievement. */
  private storyOnArrival(): void {
    const s = this.lore;
    if (!s.introSeen) {
      s.introSeen = true;
      saveZeref(s);
      this.time.delayedCall(700, () => this.events.emit('narrate', { lines: ZEREF_STORY.opening, after: ZEREF_STORY.openingHint }));
    }
    const fresh = TOKENS.filter((t) => isEarned(t) && !s.announced.includes(t.id) && !s.delivered.includes(t.id));
    if (fresh.length) {
      // marked as announced only once it actually shows (the hub can restart before a delayed call fires)
      fresh.forEach((t, i) => this.time.delayedCall(1200 + i * 2600, () => {
        if (s.announced.includes(t.id)) return;
        s.announced.push(t.id);
        saveZeref(s);
        sfx.good();
        const toast = t.to
          ? ZEREF_STORY.gotToken.replace('{from}', NPC_NAMES[t.from]).replace('{token}', t.name).replace('{to}', NPC_NAMES[t.to])
          : ZEREF_STORY.gotGuidebook;
        // the giver hands it over in their own words (Kiet's notebook is part of his hunt talk); no toast when the
        // guide screen after the game already said what it is and where it goes
        const guided = s.guided.includes(t.id);
        const lines = ZEREF_STORY.handoff[t.id];
        if (lines && i === 0 && !this.talking) this.events.emit('handoff', { npc: t.from, lines, after: guided ? undefined : toast });
        else if (!guided) this.events.emit('toast', toast);
        this.events.emit('story', {});
      }));
    }
    // epic quests finished in a game (Warm-Up, All-Nighter) or kept done across a polaroid reset
    this.openPackHere(this.checkEpics(), 2600);
  }

  /** Unlocks every epic polaroid whose quest is done (game/epicQuests.ts). Returns the new cards for a pack. */
  checkEpics(): Polaroid[] {
    const fresh: Polaroid[] = [];
    for (const q of epicQuests(this.lore)) if (q.ready && !q.done) fresh.push(...setLoreFlag(q.id));
    return fresh;
  }

  /** Campus Tour (epic 6): an area around each of the five spots. */
  private addTourZones(objects: TiledObj[]): void {
    const at = (id: string, x: number, y: number, w: number, h: number) => {
      if (!this.lore.toured.includes(id)) this.tourZones.push({ id, rect: new Phaser.Geom.Rectangle(x - w / 2, y - h / 2, w, h) });
    };
    const tree = objects.find((o) => o.name === 'giant-tree');
    if (tree) at('tree', tree.x!, tree.y!, 200, 140);
    const stage = objects.find((o) => o.type === 'stage');
    if (stage) at('stage', stage.x! + stage.width! / 2, stage.y! + stage.height!, stage.width! + 120, 120);
    const gate = objects.find((o) => o.name === 'gate');
    if (gate) at('gate', gate.x!, gate.y!, 200, 120);
    const duy = objects.find((o) => o.type === 'npc' && String(prop(o, 'npc')) === 'duy'); // at the stadium entrance
    if (duy) at('stadium', duy.x!, duy.y! - 40, 200, 160);
    const lib = objects.find((o) => o.type === 'building' && String(prop(o, 'key')) === 'A');
    if (lib) at('library', lib.x! + lib.width! / 2, lib.y! + lib.height! / 2, lib.width! + 96, lib.height! + 96);
  }

  private checkTour(): void {
    if (!this.tourZones.length) return;
    const { x, y } = this.player;
    const hit = this.tourZones.find((z) => z.rect.contains(x, y));
    if (!hit) return;
    this.tourZones = this.tourZones.filter((z) => z !== hit);
    if (!this.lore.toured.includes(hit.id)) this.lore.toured.push(hit.id);
    saveZeref(this.lore);
    this.events.emit('story', {});
    this.openPackHere(this.checkEpics());
  }

  /** Zeref hands over a token. Returns the lore talk it unlocks. Crew epics open after the talk (afterDelivery). */
  deliver(t: TokenDef): string[] {
    const s = this.lore;
    if (!s.delivered.includes(t.id)) {
      s.delivered.push(t.id);
      if (t.to) addFriend(t.to, FRIEND_ITEM);
      this.addDinnerPortal();
    }
    saveZeref(s);
    sfx.good();
    this.events.emit('story', {});
    return ZEREF_STORY.lore[t.id] ?? [];
  }

  /** After a delivery's lore talk: a note when that finished a crew; endTalk then drops any epic pack (First Delivery). */
  afterDelivery(t: TokenDef): void {
    const crew = CREWS.find((c) => c.id === t.crew);
    if (crew && crewDone(this.lore, crew.id)) this.events.emit('toast', ZEREF_STORY.crewDone.replace('{crew}', crew.name));
    this.endTalk(undefined);
  }

  /** Side quest (game/partyQuest.ts): Khoi plans the party with Zeref, or someone says yes. Returns the toast. */
  partyYes(npc: string): string {
    const s = this.lore;
    if (npc === 'khoi' && !s.partyPlanned) s.partyPlanned = true;
    if (!s.invited.includes(npc)) s.invited.push(npc);
    saveZeref(s);
    sfx.good();
    this.events.emit('story', {});
    this.addPartyPortal();
    if (partyReady(s)) return PARTY_STORY.allInvited;
    if (npc === 'khoi') return PARTY_STORY.planDone;
    return PARTY_STORY.invited.replace('{name}', NPC_NAMES[npc]).replace('{n}', String(invitedCount(s))).replace('{total}', String(PARTY_PEOPLE.length));
  }

  /**
   * Once everyone said yes: the last class (and party) starts at the A Building, in front of its middle.
   * After it is done the spot stays as a replay (Khoi 2026-12-16), at a lower priority so people nearby still win.
   */
  private addPartyPortal(): void {
    const replay = this.lore.partyDone;
    if ((!replay && !partyReady(this.lore)) || this.portals.some((p) => p.kind === 'party')) return;
    const at = this.snapToWalkable(this.partyAt.x, this.partyAt.y);
    this.portals.push({
      zone: this.add.zone(at.x, at.y, 30, 24), kind: 'party', title: replay ? PARTY_STORY.replayPrompt : PARTY_STORY.partyPrompt,
      info: '', ready: true, priority: replay ? -0.5 : -2,
    });
  }

  // ---- Friendship & the evening dinner (game/friendship.ts) ---------------------------

  /** Presents hidden around campus: spots picked once (saved), each picked up once. */
  private spawnPresents(): void {
    this.presentSprites.clear();
    const f = loadFriends();
    if (!f.spots.length || f.spots.some((p) => this.blockedLayer.getTileAt(p.x, p.y))) {
      f.spots = pickSpots(this.huntCandidates(), PRESENT_COUNT);
      f.found = f.found.filter((i) => i < f.spots.length);
      saveFriends(f);
    }
    f.spots.forEach((p, i) => {
      if (f.found.includes(i)) return;
      const x = p.x * 16 + 8, y = p.y * 16 + 13;
      const shadow = this.add.image(x, y - 1, 'shadow').setScale(0.45).setAlpha(0.8).setDepth(0.6);
      const img = this.add.image(x, y, PRESENT_KEY).setOrigin(0.5, 1).setDepth(y);
      img.once(Phaser.GameObjects.Events.DESTROY, () => shadow.destroy());
      this.tweens.add({ targets: img, y: y - 1.5, yoyo: true, repeat: -1, duration: 900 + Math.random() * 300, ease: 'Sine.easeInOut' });
      this.presentSprites.set(i, img);
    });
  }

  private checkPresents(): void {
    if (!this.presentSprites.size) return;
    const px = this.player.x, py = this.player.y - 3;
    for (const [i, img] of this.presentSprites) {
      if (Phaser.Math.Distance.Between(px, py, img.x, img.y - 4) > PICKUP) continue;
      this.presentSprites.delete(i);
      const f = loadFriends();
      if (!f.found.includes(i)) { f.found.push(i); f.held++; }
      saveFriends(f);
      this.tweens.killTweensOf(img);
      this.tweens.add({ targets: img, y: img.y - 14, scale: 1.3, alpha: 0, duration: 500, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
      sfx.dashCoin(f.held);
      this.events.emit('toast', FRIEND_STORY.foundPresent.replace('{n}', String(f.held)));
    }
  }

  /** Zeref hands someone a present: +10 friendship (the HUD shows their thank-you line). */
  givePresent(npc: string): void {
    const f = loadFriends();
    if (f.held <= 0) return;
    f.held--;
    saveFriends(f);
    addFriend(npc, FRIEND_GIFT);
    sfx.good();
    this.events.emit('story', {});
    this.addDinnerPortal();
  }

  /** Everyone at 50+: dinner starts in front of the T Building. Once done it stays there as a replay. */
  private addDinnerPortal(): void {
    const f = loadFriends();
    const replay = f.dinnerDone;
    if (!this.dinnerAt.x || (!replay && !dinnerReady(f)) || this.portals.some((p) => p.kind === 'dinner')) return;
    const at = this.snapToWalkable(this.dinnerAt.x, this.dinnerAt.y);
    this.portals.push({
      zone: this.add.zone(at.x, at.y, 30, 24), kind: 'dinner', title: replay ? FRIEND_STORY.replayPrompt : FRIEND_STORY.dinnerPrompt,
      info: '', ready: true, priority: replay ? -0.5 : -2,
    });
  }

  /** Kiet agrees to come to the show (he joins the finale crowd). */
  kietComes(): void {
    this.lore.kietComing = true;
    saveZeref(this.lore);
    this.events.emit('toast', ZEREF_STORY.kietYes);
    this.endTalk(undefined);
  }

  /** Marks an act's talk as done (Chau's cover story, Khoi's to-do list). */
  markMet(who: 'chau' | 'khoi'): void {
    if (who === 'chau') this.lore.metChau = true; else this.lore.metKhoi = true;
    saveZeref(this.lore);
    this.events.emit('story', {});
  }

  finaleReady(): boolean {
    return finaleReady(this.lore);
  }

  /** Long calls Zeref up: the Christmas Stage finale. */
  startFinale(): void {
    this.startMinigame(SCENES.finale, { x: this.player.x, y: this.player.y });
  }

  // ---- Kiet's Lost & Found ------------------------------------------------------------

  /**
   * Hiding spots: snowy lawn tiles you can actually walk to from the gate, tucked next to something
   * (a tree, shrub, booth, bench, fence or wall), and not right on top of an NPC, landmark or the spawn.
   */
  private huntCandidates(): { x: number; y: number }[] {
    const W = this.ground.layer.width, H = this.ground.layer.height;
    const open = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && !this.blockedLayer.getTileAt(x, y);
    const seen = new Uint8Array(W * H);
    const queue = [this.spawnTile];
    seen[this.spawnTile.y * W + this.spawnTile.x] = 1;
    const out: { x: number; y: number }[] = [];
    while (queue.length) {
      const { x, y } = queue.pop()!;
      const g = this.ground.getTileAt(x, y)?.index ?? 0;
      let cover = false;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && !open(x + i, y + j)) cover = true;
      if (g >= 1 && g <= 4 && cover && this.keepClear.every((k) => Math.hypot(k.x - x - 0.5, k.y - y - 0.5) > k.r)) out.push({ x, y });
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!open(nx, ny) || seen[ny * W + nx]) continue;
        seen[ny * W + nx] = 1;
        queue.push({ x: nx, y: ny });
      }
    }
    return out;
  }

  /** Draws every item still out there. Also re-hides any item whose saved tile is no longer reachable (map changed). */
  private spawnHuntItems(): void {
    for (const img of this.huntSprites.values()) img.destroy();
    this.huntSprites.clear();
    if (this.hunt.status !== 'active') return;
    const lost = this.hunt.items.filter((i) => !i.found);
    if (lost.some((i) => this.blockedLayer.getTileAt(i.tx, i.ty))) {
      const free = this.huntCandidates().filter((c) => !this.hunt.items.some((i) => i.tx === c.x && i.ty === c.y));
      const spots = pickSpots(free, lost.length);
      lost.forEach((i, k) => { if (this.blockedLayer.getTileAt(i.tx, i.ty) && spots[k]) { i.tx = spots[k].x; i.ty = spots[k].y; } });
      saveHunt(this.hunt);
    }
    for (const it of lost) {
      const x = it.tx * 16 + 8, y = it.ty * 16 + 13;
      const shadow = this.add.image(x, y - 1, 'shadow').setScale(0.45).setAlpha(0.8).setDepth(0.6);
      const img = this.add.image(x, y, itemKey(it.id)).setOrigin(0.5, 1).setScale(0.75).setDepth(y);
      img.once(Phaser.GameObjects.Events.DESTROY, () => shadow.destroy());
      this.tweens.add({ targets: img, y: y - 1.5, yoyo: true, repeat: -1, duration: 900 + Math.random() * 300, ease: 'Sine.easeInOut' });
      // a twinkle now and then, so a sharp eye can spot it from a distance
      this.time.addEvent({
        delay: 2200 + Math.random() * 1600, loop: true,
        callback: () => {
          if (!img.active) return;
          const s = this.add.image(x + Phaser.Math.Between(-3, 3), y - 9, 'aura-spark').setTint(0xfff3b0).setDepth(y + 1).setScale(0.6);
          this.tweens.add({ targets: s, scale: 1.6, alpha: 0, angle: 45, duration: 600, onComplete: () => s.destroy() });
        },
      });
      this.huntSprites.set(it.id, img);
    }
  }

  private checkPickups(): void {
    if (this.hunt.status !== 'active' || !this.huntSprites.size) return;
    const px = this.player.x, py = this.player.y - 3;
    for (const [id, img] of this.huntSprites) {
      if (Phaser.Math.Distance.Between(px, py, img.x, img.y - 4) > PICKUP) continue;
      this.huntSprites.delete(id);
      const item = this.hunt.items.find((i) => i.id === id)!;
      item.found = true;
      saveHunt(this.hunt);
      this.tweens.killTweensOf(img);
      this.tweens.add({ targets: img, y: img.y - 14, scale: 1.2, alpha: 0, duration: 500, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
      const n = foundCount(this.hunt), total = this.hunt.items.length;
      sfx.dashCoin(n);
      this.events.emit('toast', KIET_STORY.found.replace('{item}', itemDef(id).name).replace('{n}', String(n)).replace('{total}', String(total)));
      if (id === this.hunt.hintId && !allFound(this.hunt)) {
        this.time.delayedCall(2300, () => this.events.emit('toast', KIET_STORY.hintFound));
      }
      if (allFound(this.hunt)) {
        sfx.good();
        this.time.delayedCall(2300, () => this.events.emit('toast', KIET_STORY.allFoundToast));
      }
      this.events.emit('hunt', { found: id });
    }
  }

  /** Kiet asked for help (or for help again): hide everything in new random spots around campus. */
  startHunt(): void {
    const spots = pickSpots(this.huntCandidates(), HUNT_ITEMS.length);
    this.hunt = newHunt(this.hunt, spots);
    saveHunt(this.hunt);
    this.spawnHuntItems();
    this.events.emit('toast', KIET_STORY.started);
    this.events.emit('hunt', {});
  }

  /** Everything handed back to Kiet. */
  completeHunt(): void {
    this.hunt.status = 'done';
    this.hunt.completed++;
    saveHunt(this.hunt);
    addFriend('kiet', FRIEND_GAME);
    this.addDinnerPortal();
    saveBest('kiet-hunt', this.hunt.completed); // first hunt = level 1 (his notebook token); level 2 is BackpackScene
    sfx.fanfare();
    this.events.emit('toast', KIET_STORY.thanks);
    this.events.emit('hunt', {});
    // his polaroid pack, then the guide for his notebook (marked announced here, so storyOnArrival skips it)
    const guide = takeItemGuide(this.lore);
    saveZeref(this.lore);
    this.openPackHere(refreshBoard(loadBoard()), 2000, guide);
    this.storyOnArrival();
  }

  /**
   * Kiet's hint: one missing item at a time. He keeps hinting at the same item until it is picked up,
   * then moves on to the missing item closest to where you are standing. Saved with the hunt.
   */
  huntHint(): { item: string; place: string; repeat: boolean } | null {
    const lost = this.hunt.items.filter((i) => !i.found);
    if (!lost.length) return null;
    let it = lost.find((i) => i.id === this.hunt.hintId);
    const repeat = !!it;
    if (!it) {
      const px = this.player.x / 16, py = this.player.y / 16;
      it = lost.reduce((a, b) => (Math.hypot(b.tx - px, b.ty - py) < Math.hypot(a.tx - px, a.ty - py) ? b : a));
      this.hunt.hintId = it.id;
      saveHunt(this.hunt);
      this.events.emit('hunt', {});
    }
    return { item: itemDef(it.id).name, place: this.describeSpot(it.tx + 0.5, it.ty + 0.5), repeat };
  }

  /** Kiet's current hint without picking a new one (for the HUD tracker); null if none or already found. */
  activeHint(): { id: string; item: string; place: string } | null {
    const it = this.hunt.items.find((i) => i.id === this.hunt.hintId && !i.found);
    return it ? { id: it.id, item: itemDef(it.id).name, place: this.describeSpot(it.tx + 0.5, it.ty + 0.5) } : null;
  }

  /** "north-east of the A Building", from the closest building or landmark to a tile. */
  private describeSpot(x: number, y: number): string {
    let best: { title: string; rect: Phaser.Geom.Rectangle; d: number } | null = null;
    for (const b of this.namedBuildings) {
      const r = b.rect;
      const d = Math.hypot(Math.max(r.x - x, 0, x - r.right), Math.max(r.y - y, 0, y - r.bottom));
      if (!best || d < best.d) best = { ...b, d };
    }
    if (!best) return 'somewhere on campus';
    const r = best.rect;
    // which side of it, on screen: up is north
    const ns = y < r.y ? 'north' : y > r.bottom ? 'south' : '';
    const ew = x < r.x ? 'west' : x > r.right ? 'east' : '';
    if (!ns && !ew) return `right by the ${best.title}`;
    const side = ns && ew ? `${ns}-${ew}` : ns || ew;
    if (best.d < 3) return `${side} side of the ${best.title}, right next to it`;
    if (best.d < 10) return `${side} of the ${best.title}`;
    return `${side} of the ${best.title}, a fair walk out`;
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
