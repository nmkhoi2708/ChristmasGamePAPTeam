import Phaser from 'phaser';
import type { HubScene, HuntEvent, PromptEvent, TalkEvent } from './HubScene';
import { FONT, SCENES, TITLE_FONT, loadBest } from './keys';
import { T } from '../gfx/campusTiles';
import { JIMMY_PORTRAIT } from '../gfx/jimmy';
import { JIMMY_STORY } from '../story/jimmy';
import { HUY_PORTRAIT } from '../gfx/huy';
import { HUY_STORY } from '../story/huy';
import { CHINH_PORTRAIT } from '../gfx/chinh';
import { CHINH_STORY } from '../story/chinh';
import { DUY_PORTRAIT } from '../gfx/duy';
import { DUY_STORY } from '../story/duy';
import { CHIANH_PORTRAIT } from '../gfx/chianh';
import { CHIANH_STORY } from '../story/chianh';
import { DUYD_PORTRAIT } from '../gfx/duyd';
import { DUYD_STORY } from '../story/duyd';
import { NAM_PORTRAIT } from '../gfx/nam';
import { NAM_STORY } from '../story/nam';
import { LONG_PORTRAIT } from '../gfx/long';
import { LONG_STORY } from '../story/long';
import { KIET_PORTRAIT, ITEM_SIZE, itemKey } from '../gfx/kiet';
import { KIET_STORY } from '../story/kiet';
import { BACH_PORTRAIT } from '../gfx/bach';
import { BACH_STORY } from '../story/bach';
import { CHAU_PORTRAIT } from '../gfx/chau';
import { CHAU_STORY } from '../story/chau';
import { QUAN_PORTRAIT } from '../gfx/quan';
import { QUAN_STORY } from '../story/quan';
import { KHOI_PORTRAIT } from '../gfx/khoi';
import { KHOI_STORY } from '../story/khoi';
import { HIEU_PORTRAIT } from '../gfx/hieu';
import { HIEU_STORY } from '../story/hieu';
import { allFound, foundCount } from '../game/kietHunt';
import { ZEREF_PORTRAIT } from '../gfx/sprites';
import { ZEREF_STORY } from '../story/zeref';
import {
  CHIANH_LEVEL2_DELIVERIES, CREWS, DELIVERIES, NPC_NAMES, type TokenDef, allCrewsDone, bag, crewDone, crewTokens, deliveredCount,
  incomingFor, level2Open, tokenFor, NPC_SPOTS,
} from '../game/zerefLore';
import { POLAROIDS, loadBoard } from '../game/polaroids';
import { epicQuests } from '../game/epicQuests';
import { partyLog, partyOffer, partyUnlocked } from '../game/partyQuest';
import { PARTY_STORY } from '../story/party';
import { FRIEND_GIFT, FRIEND_MAX, friendLog, friendOf, loadFriends } from '../game/friendship';
import { FRIEND_STORY } from '../story/friends';
import { CLEAR_SCORE, LEVEL2_TWIST, clearedLevel, setPlayLevel } from '../game/levels';

/** What every NPC's story file provides (Kiet's has more: his hunt lines are handled in hubTalk()). */
interface Story {
  name: string;
  intro: string[];
  introWithBest?: string;
  choices: { yes: string; no: string };
  declined: string;
}
/** Who you can talk to on campus: their lines, portrait and which high score they quote. */
const NPCS: Record<string, { story: Story; portrait: string; game: string }> = {
  jimmy: { story: JIMMY_STORY, portrait: JIMMY_PORTRAIT, game: 'bench-press' },
  huy: { story: HUY_STORY, portrait: HUY_PORTRAIT, game: 'six-seven' },
  chinh: { story: CHINH_STORY, portrait: CHINH_PORTRAIT, game: 'bird-photo' },
  duy: { story: DUY_STORY, portrait: DUY_PORTRAIT, game: 'snowman-dash' },
  chianh: { story: CHIANH_STORY, portrait: CHIANH_PORTRAIT, game: 'gift-drop' },
  duyd: { story: DUYD_STORY, portrait: DUYD_PORTRAIT, game: 'doodle-noel' },
  nam: { story: NAM_STORY, portrait: NAM_PORTRAIT, game: 'aura-farm' },
  long: { story: LONG_STORY, portrait: LONG_PORTRAIT, game: 'hype-night' },
  kiet: { story: KIET_STORY, portrait: KIET_PORTRAIT, game: 'kiet-hunt' },
  bach: { story: BACH_STORY, portrait: BACH_PORTRAIT, game: 'block-exam' },
  chau: { story: CHAU_STORY, portrait: CHAU_PORTRAIT, game: 'postcards' },
  quan: { story: QUAN_STORY, portrait: QUAN_PORTRAIT, game: 'snow-forecast' },
  khoi: { story: KHOI_STORY, portrait: KHOI_PORTRAIT, game: 'feast-fall' },
  hieu: { story: HIEU_STORY, portrait: HIEU_PORTRAIT, game: 'mirror-check' },
};
import { sfx } from '../audio/sfx';

const MAP_SCALE = 1; // minimap pixels per tile

/** Screen-space overlay for the campus: title, snowfall, prompts, toasts and the minimap. Not zoomed. */
export class HudScene extends Phaser.Scene {
  private hub!: HubScene;
  private prompt!: Phaser.GameObjects.Container;
  private promptBg!: Phaser.GameObjects.Rectangle;
  private promptText!: Phaser.GameObjects.Text;
  /** "Pass through the building" button, shown at doors above the normal prompt. */
  private passBtn!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private mapLayer!: Phaser.GameObjects.Container;
  private dot!: Phaser.GameObjects.Rectangle;
  private targets: Phaser.GameObjects.Arc[] = [];
  private targetKey = '';
  private mapOrigin = { x: 0, y: 0 };
  private talk: {
    box: Phaser.GameObjects.Container;
    text: Phaser.GameObjects.Text;
    choices: Phaser.GameObjects.Container;
    lines: string[];
    i: number;
    shown: number;
    scene: string;
    npc: string;
    openedAt: number;
    /**
     * Instead of starting a minigame, "yes" runs this. Return 'keep' when it replaced the dialogue's lines
     * (the box stays open), 'handled' when it already let go of the player itself.
     */
    onYes?: () => void | 'keep' | 'handled';
    /** No "declined" toast when closed (story dialogue, narration). */
    quiet?: boolean;
    /** Esc counts as "yes" (a lore talk whose follow-up must run either way). */
    escIsYes?: boolean;
    face: Phaser.GameObjects.Image;
    name: Phaser.GameObjects.Text;
    /** Labels of the two buttons; the second one is hidden when `no` is empty. */
    yesText: Phaser.GameObjects.Text;
    noBtn: Phaser.GameObjects.GameObject[];
    noText: Phaser.GameObjects.Text;
    /** The minigame these choices start, and which level "yes" plays (the third button, key 1, plays level 1). */
    game?: string;
    level?: 1 | 2;
    altBtn?: Phaser.GameObjects.GameObject[];
    /** What the third button (key 1) does when it isn't "play level 1". */
    onAlt?: () => void;
    /** Side-quest buttons above the box (keys 2 and 3): the party, presents. */
    extraBtns: Phaser.GameObjects.Container[];
    friendText?: Phaser.GameObjects.Text;
    onExtra: Record<number, () => void>;
  } | null = null;
  private questLog: Phaser.GameObjects.Container | null = null;
  /** Which page of the quest log is showing: the story, or the 6 epic polaroid quests (never shown on the main screen). */
  private questTab: 'story' | 'epic' | 'side' = 'story';
  private tracker!: Phaser.GameObjects.Container;
  private trackerTitle!: Phaser.GameObjects.Text;
  private trackerSlots: Phaser.GameObjects.GameObject[] = [];
  private trackerHint!: Phaser.GameObjects.Text;
  private trackerBg!: Phaser.GameObjects.Rectangle;

  constructor() {
    super(SCENES.hud);
  }

  init(data: { hub: HubScene }): void {
    this.hub = data.hub;
    // The HUD restarts with the hub after every minigame, but class fields keep last run's values:
    // a stale targetKey hid the gold delivery rings, a stale talk/questLog pointed at destroyed objects.
    this.talk = null;
    this.questLog = null;
    this.targets = [];
    this.targetKey = '';
    this.trackerSlots = [];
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
      .text(16, 14, 'SNOWFALL GAMES', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' })
      .setShadow(2, 2, '#0b1626', 0, true, true);
    const best = loadBest('bench-press');
    this.add
      .text(16, 38, `Arrows/WASD or tap to walk · Shift to run · M for map · Q for quests\nBench press PR: ${best}`, {
        fontFamily: FONT, fontSize: '16px', color: '#dbe9f7',
      })
      .setShadow(1, 1, '#0b1626', 0, true, true);
    this.add
      .text(width - 8, height - 6, 'Campus layout: © OpenStreetMap contributors', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' })
      .setOrigin(1, 1)
      .setAlpha(0.8);

    this.promptBg = this.add.rectangle(0, 0, 420, 44, 0x0b1626, 0.85).setStrokeStyle(2, 0xf2c14e);
    this.promptText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#ffffff', align: 'center' }).setOrigin(0.5);
    this.prompt = this.add.container(width / 2, height - 50, [this.promptBg, this.promptText]).setVisible(false);
    this.promptBg.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.hub.tryEnter();
    });

    this.passBtn = this.add
      .text(width / 2, height - 104, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', backgroundColor: '#f2c14e', padding: { x: 16, y: 7 } })
      .setOrigin(0.5)
      .setVisible(false)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        sfx.unlock();
        this.hub.passThrough();
      });

    this.toast = this.add
      .text(width / 2, height - 100, '', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', align: 'center' })
      .setOrigin(0.5)
      .setShadow(1, 1, '#0b1626', 0, true, true)
      .setAlpha(0);

    this.buildMinimap();
    this.buildTracker();
    this.input.keyboard!.on('keydown-M', () => this.mapLayer.setVisible(!this.mapLayer.visible));
    this.input.keyboard!.on('keydown-Q', () => this.toggleQuestLog());

    this.hub.events.on('prompt', this.onPrompt, this);
    this.hub.events.on('toast', this.onToast, this);
    this.hub.events.on('talk', this.onTalk, this);
    this.hub.events.on('hunt', this.onHunt, this);
    this.hub.events.on('narrate', this.onNarrate, this);
    this.hub.events.on('handoff', this.onHandoff, this);
    this.hub.events.on('story', this.onStory, this);
    const kb = this.input.keyboard!;
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.advanceTalk());
    kb.on('keydown-ESC', () => { if (this.questLog) this.toggleQuestLog(); else this.closeTalk(); });
    kb.addCapture('TAB');
    kb.on('keydown-TAB', () => { if (this.questLog) this.switchQuestTab(); });
    kb.on('keydown-ONE', () => this.pickLevelOne());
    kb.on('keydown-TWO', () => this.pickExtra(2));
    kb.on('keydown-THREE', () => this.pickExtra(3));
    kb.on('keydown-FOUR', () => this.pickExtra(4));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hub.events.off('talk', this.onTalk, this);
      this.hub.events.off('hunt', this.onHunt, this);
      this.hub.events.off('narrate', this.onNarrate, this);
      this.hub.events.off('handoff', this.onHandoff, this);
      this.hub.events.off('story', this.onStory, this);
      this.hub.events.off('prompt', this.onPrompt, this);
      this.hub.events.off('toast', this.onToast, this);
    });
  }

  update(_t: number, dt: number): void {
    this.typeTalk(dt);
    const way = this.hub.passageTitle();
    if (way) this.passBtn.setText(`[F] Pass through the ${way}`);
    this.passBtn.setVisible(way !== null);
    this.toast.y = this.scale.height - (way ? 142 : 100); // keep messages clear of the button
    const p = this.hub.player;
    if (!p || !this.mapLayer.visible) return;
    this.dot.setPosition(this.mapOrigin.x + (p.x / 16) * MAP_SCALE, this.mapOrigin.y + (p.y / 16) * MAP_SCALE);
    this.refreshTargets();
  }

  /** Gold pulsing rings on the minimap at everyone Zeref is carrying something for. */
  private refreshTargets(): void {
    const to = bag(this.hub.lore).map((t) => t.to).filter((n): n is string => !!n);
    const key = to.join(',');
    if (key === this.targetKey) return;
    this.targetKey = key;
    this.targets.forEach((t) => t.destroy());
    const portals = (this.hub as unknown as { portals: { kind: string; npc?: string; zone: Phaser.GameObjects.Zone }[] }).portals;
    this.targets = to.flatMap((npc) => {
      const pz = portals.find((q) => q.kind === 'npc' && q.npc === npc);
      if (!pz) return [];
      const x = this.mapOrigin.x + (pz.zone.x / 16) * MAP_SCALE, y = this.mapOrigin.y + (pz.zone.y / 16) * MAP_SCALE;
      const ring = this.add.circle(x, y, 4, 0xf2c14e).setStrokeStyle(1.5, 0x0b1626);
      this.tweens.add({ targets: ring, scale: 1.8, alpha: 0.35, yoyo: true, repeat: -1, duration: 500 });
      this.mapLayer.add(ring);
      this.mapLayer.bringToTop(this.dot);
      return [ring];
    });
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
    // Everyone on campus: small white dots (delivery targets get the gold ring on top, see refreshTargets)
    const portals = (this.hub as unknown as { portals: { kind: string; npc?: string; zone: Phaser.GameObjects.Zone }[] }).portals;
    const people = portals.filter((q) => q.kind === 'npc').map((q) =>
      this.add.rectangle(this.mapOrigin.x + (q.zone.x / 16) * MAP_SCALE, this.mapOrigin.y + (q.zone.y / 16) * MAP_SCALE, 3, 3, 0xffffff).setStrokeStyle(1, 0x0b1626));
    this.mapLayer = this.add.container(0, 0, [frame, img, ...people, this.dot]);
  }

  private onPrompt(evt: PromptEvent): void {
    if (!evt) {
      this.prompt.setVisible(false);
      return;
    }
    let text: string;
    if (evt.kind === 'info') text = `${evt.title}\n${evt.info}`;
    else if (evt.kind === 'npc') text = `[E] Talk to ${evt.title}`;
    else if (evt.kind === 'board') text = `[E] Look at the ${evt.title}`;
    else if (evt.kind === 'secret') text = `[E] ${evt.title}`;
    else if (evt.kind === 'quiz' || evt.kind === 'party' || evt.kind === 'dinner') text = `[E] ${evt.title}`;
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

  // ---- NPC dialogue ------------------------------------------------------------------
  private onTalk(evt: TalkEvent): void {
    sfx.unlock();
    this.closeQuestLog();
    const npc = NPCS[evt.npc] ?? NPCS.jimmy;
    const story = npc.story;
    const base = { name: story.name, portrait: npc.portrait, scene: evt.scene, npc: evt.npc };
    const lore = this.hub.lore;

    // Zeref's story comes first when it has something for this person (game/zerefLore.ts)
    const token = tokenFor(lore, evt.npc);
    if (token) {
      this.openDialogue({
        ...base, quiet: true,
        lines: [ZEREF_STORY.deliverPrompt.replace('{token}', token.name).replace('{to}', story.name)],
        choices: ZEREF_STORY.deliverChoices,
        onYes: () => this.deliverTalk(token),
      });
      return;
    }
    // first time only: once the finale has played, Long's usual talk comes back (party invite, presents, level 2)
    // and the show is a replay tab on it
    if (evt.npc === 'long' && this.hub.finaleReady() && !lore.finaleSeen) {
      this.openDialogue({ ...base, quiet: true, lines: [...ZEREF_STORY.longFinale], choices: ZEREF_STORY.longFinaleChoices, onYes: () => { this.hub.startFinale(); return 'handled'; } });
      return;
    }
    if (evt.npc === 'kiet' && allCrewsDone(lore) && !lore.kietComing && this.hub.hunt.status !== 'active') {
      this.openDialogue({ ...base, quiet: true, lines: [...ZEREF_STORY.kietAsk], choices: ZEREF_STORY.kietChoices, onYes: () => { this.hub.kietComes(); return 'handled'; } });
      return;
    }

    let lines = [...story.intro];
    let choiceLabels = story.choices;
    let onYes: (() => void | 'handled') | undefined;
    let alt: { label: string; run: () => void } | undefined;
    let levels: { game: string; level: 1 | 2; alt: boolean } | undefined;
    if (evt.npc === 'kiet') {
      ({ lines, choices: choiceLabels, onYes, alt } = this.kietTalk());
    } else {
      const best = loadBest(npc.game);
      if (best > 0 && story.introWithBest) lines.push(story.introWithBest.replace('{best}', String(best)));
      // two levels per game (game/levels.ts): level 1 earns their item + polaroid, level 2 upgrades the polaroid
      const cleared = clearedLevel(npc.game);
      if (cleared === 0 || !level2Open(lore, evt.npc)) {
        // level 2 waits until Zeref has brought this person their item (zerefLore.level2Open)
        if (cleared >= 1) lines.push(this.lockedLine(evt.npc, story.name));
        choiceLabels = { yes: `${story.choices.yes} (Lv 1)`, no: story.choices.no };
        levels = { game: npc.game, level: 1, alt: false };
      } else {
        lines.push(cleared >= 2
          ? `(Both levels cleared. Level 2: ${LEVEL2_TWIST[npc.game]}.)`
          : `(Level 2 is open: ${LEVEL2_TWIST[npc.game]}. Clear it to upgrade ${story.name}'s polaroid.)`);
        choiceLabels = { yes: 'Level 2', no: story.choices.no };
        levels = { game: npc.game, level: 2, alt: true };
      }
    }
    // Act 1 and Act 3: Chau's cover story at the gate, Khoi's to-do list at P (once, before their usual lines)
    if (evt.npc === 'chau' && !lore.metChau) { lines = [...ZEREF_STORY.chauCover, ...lines]; this.hub.markMet('chau'); }
    if (evt.npc === 'khoi' && !lore.metKhoi) { lines = [...ZEREF_STORY.khoiList, ...lines]; this.hub.markMet('khoi'); }
    const offer = partyOffer(lore, evt.npc);
    const extras: { key: number; label: string; run: () => void }[] = [];
    if (offer) extras.push({ key: 2, label: offer === 'plan' ? PARTY_STORY.planLabel : PARTY_STORY.inviteLabel, run: () => this.partyTalk(evt.npc, offer) });
    const friends = loadFriends();
    if (friends.held > 0 && friendOf(friends, evt.npc) < FRIEND_MAX) extras.push({ key: 3, label: `${FRIEND_STORY.giftLabel} (${friends.held})`, run: () => this.giftTalk(evt.npc) });
    if (evt.npc === 'long' && lore.finaleSeen && this.hub.finaleReady()) extras.push({ key: 4, label: ZEREF_STORY.longReplayLabel, run: () => { const t = this.talk; this.talk = null; t?.box.destroy(); this.hub.startFinale(); } });
    this.openDialogue({ ...base, lines, choices: choiceLabels, onYes, levels, alt, extras });
  }

  /** Zeref handed something over: the box turns into that person's lore talk, then any crew epic. */
  private deliverTalk(token: TokenDef): 'keep' {
    const lines = this.hub.deliver(token);
    this.onToast(ZEREF_STORY.delivered.replace('{token}', token.name).replace('{to}', NPC_NAMES[token.to!]));
    this.replaceTalk(lines.length ? lines : ['...'], { yes: 'OK', no: '' }, () => { this.hub.afterDelivery(token); return 'handled'; });
    return 'keep';
  }

  /** "(Level 2 opens once you bring X the Y from Z.)" */
  private lockedLine(npc: string, name: string): string {
    const t = incomingFor(npc);
    if (!t) return ZEREF_STORY.level2LockedChianh.replace('{n}', String(CHIANH_LEVEL2_DELIVERIES)).replace('{done}', String(deliveredCount(this.hub.lore)));
    return ZEREF_STORY.level2Locked.replace('{name}', name).replace('{token}', t.name).replace('{from}', NPC_NAMES[t.from]);
  }

  /** Someone just handed Zeref their item (after he cleared level 1 of their game): a short talk in their voice. */
  private onHandoff(evt: { npc: string; lines: string[]; after?: string }): void {
    if (this.talk) { if (evt.after) this.onToast(evt.after); return; }
    const npc = NPCS[evt.npc];
    if (!npc) return;
    this.hub.talking = true;
    this.hub.player.setVelocity(0, 0);
    this.hub.player.anims.stop();
    this.openDialogue({
      name: npc.story.name, portrait: npc.portrait, lines: evt.lines, choices: { yes: 'Take it', no: '' }, scene: '', npc: evt.npc, quiet: true,
      onYes: () => { if (evt.after) this.time.delayedCall(300, () => this.onToast(evt.after!)); },
    });
    this.talk!.escIsYes = true;
  }

  /** Narration over the campus (the opening card). */
  private onNarrate(evt: { lines: string[]; after?: string }): void {
    if (this.talk) return;
    this.hub.talking = true;
    this.hub.player.setVelocity(0, 0);
    this.hub.player.anims.stop();
    this.openDialogue({
      name: 'Zeref', portrait: ZEREF_PORTRAIT, lines: evt.lines, choices: { yes: 'Start', no: '' }, scene: '', npc: 'zeref', quiet: true,
      onYes: () => { if (evt.after) this.time.delayedCall(400, () => this.onToast(evt.after!)); },
    });
  }

  private openDialogue(o: {
    name: string; portrait: string; lines: string[]; choices: { yes: string; no: string }; scene: string; npc: string;
    onYes?: () => void | 'keep' | 'handled'; quiet?: boolean; levels?: { game: string; level: 1 | 2; alt: boolean };
    alt?: { label: string; run: () => void };
    extras?: { key: number; label: string; run: () => void }[];
  }): void {
    this.prompt.setVisible(false);
    const { width, height } = this.scale;
    const bw = Math.min(760, width - 40), bh = 150;
    const x0 = (width - bw) / 2, y0 = height - bh - 16;
    const bg = this.add.rectangle(0, 0, bw, bh, 0x0b1626, 0.92).setOrigin(0).setStrokeStyle(3, 0xf2c14e);
    const frame = this.add.rectangle(14, 14, 124, 124, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff);
    const face = this.add.image(16, 16, o.portrait).setOrigin(0).setScale(5);
    const name = this.add.text(152, 14, o.name, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' });
    const text = this.add.text(152, 42, '', { fontFamily: FONT, fontSize: '18px', color: '#ffffff', wordWrap: { width: bw - 170 } });
    const more = this.add.triangle(bw - 22, bh - 18, 0, 0, 12, 0, 6, 8, 0xf2c14e);
    this.tweens.add({ targets: more, alpha: 0.2, yoyo: true, repeat: -1, duration: 350 });

    const btn = (label: string, bx: number, onClick: () => void) => {
      const r = this.add.rectangle(bx, 0, 170, 34, 0x2f8f4e).setOrigin(0).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
      const t = this.add.text(bx + 85, 17, label, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
      r.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); onClick(); });
      return [r, t] as const;
    };
    const yes = btn(`[E] ${o.choices.yes}`, 0, () => this.finishTalk(true));
    const no = btn(`[Esc] ${o.choices.no}`, 186, () => this.closeTalk());
    no[0].setFillStyle(0x9e2a2a);
    const alt = btn(`[1] ${o.alt?.label ?? 'Level 1'}`, 372, () => this.finishTalk(true, 1));
    alt[0].setFillStyle(0x2a5d9e);
    const choices = this.add.container(152, bh - 48, [...yes, ...no, ...alt]);
    choices.setVisible(false);
    for (const g of no) g.setVisible(!!o.choices.no);
    for (const g of alt) g.setVisible(!!o.levels?.alt || !!o.alt);

    bg.setInteractive().on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.advanceTalk(true); });
    // side-quest choices (the party, presents), on tabs above the box so the usual choices stay as they are
    const extraBtns: Phaser.GameObjects.Container[] = [];
    let right = bw;
    for (const ex of [...(o.extras ?? [])].reverse()) {
      const label = this.add.text(12, 7, `[${ex.key}] ${ex.label}`, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' });
      const r = this.add.rectangle(0, 0, label.width + 24, 34, ex.key === 3 ? 0x2f7a5a : ex.key === 4 ? 0x8a3a9e : 0xb83a5a).setOrigin(0).setStrokeStyle(2, 0xf2c14e).setInteractive({ useHandCursor: true });
      r.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.pickExtra(ex.key); });
      right -= r.width;
      extraBtns.push(this.add.container(right, -40, [r, label]));
      right -= 8;
    }
    // friendship with this person (game/friendship.ts), beside their name
    const friend = o.npc in NPC_NAMES
      ? [this.add.text(name.x + name.width + 14, 17, `Friendship ${friendOf(loadFriends(), o.npc)}/${FRIEND_MAX}`, { fontFamily: FONT, fontSize: '14px', color: '#ff9fb4' })]
      : [];
    const box = this.add.container(x0, y0, [bg, frame, face, name, ...friend, text, more, choices, ...extraBtns]).setDepth(50);
    box.setData('more', more);
    this.talk = {
      box, text, choices, lines: o.lines, i: 0, shown: 0, scene: o.scene, npc: o.npc, openedAt: this.time.now, onYes: o.onYes, quiet: o.quiet,
      face, name, yesText: yes[1], noBtn: [...no], noText: no[1],
      game: o.levels?.game, level: o.levels?.level, altBtn: [...alt], onAlt: o.alt?.run,
      extraBtns, friendText: friend[0], onExtra: Object.fromEntries((o.extras ?? []).map((e) => [e.key, e.run])),
    };
  }

  /** Swaps the open dialogue's lines and buttons (e.g. a delivery turning into its lore talk). */
  private replaceTalk(lines: string[], choices: { yes: string; no: string }, onYes?: () => void | 'keep' | 'handled'): void {
    const t = this.talk;
    if (!t) return;
    t.lines = lines;
    t.i = 0;
    t.shown = 0;
    t.text.setText('');
    t.onYes = onYes;
    t.quiet = true;
    t.escIsYes = !choices.no;
    t.openedAt = this.time.now;
    t.yesText.setText(`[E] ${choices.yes}`);
    t.noText.setText(`[Esc] ${choices.no}`);
    for (const g of t.noBtn) (g as Phaser.GameObjects.Rectangle).setVisible(!!choices.no);
    for (const g of t.altBtn ?? []) (g as Phaser.GameObjects.Rectangle).setVisible(false);
    t.game = undefined;
    for (const b of t.extraBtns) b.setVisible(false);
    t.onExtra = {};
    t.choices.setVisible(false);
  }

  // ---- Quest log (Q) ---------------------------------------------------------------------
  private onStory(): void {
    if (this.questLog) { this.closeQuestLog(); this.toggleQuestLog(); }
  }

  private closeQuestLog(): void {
    this.questLog?.destroy();
    this.questLog = null;
  }

  private toggleQuestLog(): void {
    if (this.questLog) { this.closeQuestLog(); return; }
    if (this.talk) return;
    this.openQuestLog();
  }

  private questTabs(): ('story' | 'epic' | 'side')[] {
    return ['story', 'epic', 'side'];
  }

  private switchQuestTab(tab?: 'story' | 'epic' | 'side'): void {
    const tabs = this.questTabs();
    this.questTab = tab ?? tabs[(tabs.indexOf(this.questTab) + 1) % tabs.length];
    this.closeQuestLog();
    this.openQuestLog();
  }

  private openQuestLog(): void {
    const { width, height } = this.scale;
    const w = 600, h = 400;
    const bg = this.add.rectangle(0, 0, w, h, 0x0b1626, 0.94).setOrigin(0).setStrokeStyle(3, 0xf2c14e);
    const title = this.add.text(20, 16, "ZEREF'S LAST LAP", { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' });
    const close = this.add.text(w - 16, 18, '[Q] close', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' }).setOrigin(1, 0);
    bg.setInteractive().on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.closeQuestLog(); });

    // tabs: Story | Epic quests (switch with Tab or a click)
    const epicsDone = loadBoard().collected.filter((id) => id.startsWith('epic-')).length;
    const tabs: Phaser.GameObjects.Text[] = [];
    let tx = 20;
    if (!this.questTabs().includes(this.questTab)) this.questTab = 'story';
    const labels = { story: 'Story', epic: `Epic quests ${epicsDone}/${POLAROIDS.filter((p) => p.rarity === 'epic').length}`, side: 'Side quests' };
    for (const id of this.questTabs()) {
      const label = labels[id];
      const on = this.questTab === id;
      const t = this.add.text(tx, 46, label, {
        fontFamily: FONT, fontSize: '16px', color: on ? '#0b1626' : '#dbe9f7',
        backgroundColor: on ? ({ story: '#f2c14e', epic: '#b98cf0', side: '#ffd84d' })[id] : '#1d2f4a', padding: { x: 8, y: 3 },
      });
      t.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        if (!on) this.switchQuestTab(id);
      });
      tabs.push(t);
      tx += t.width + 8;
    }
    const tabHint = this.add.text(tx + 4, 49, '[Tab]', { fontFamily: FONT, fontSize: '14px', color: '#7f93ad' });

    const parts: Phaser.GameObjects.GameObject[] = [];
    let bottom: number;
    if (this.questTab === 'side') {
      bottom = this.sideQuestPage(parts, w);
    } else if (this.questTab !== 'epic') {
      const body = this.add.text(20, 84, this.storyLines().join('\n'), { fontFamily: FONT, fontSize: '17px', color: '#ffffff', lineSpacing: 2, wordWrap: { width: w - 40 } });
      parts.push(body);
      bottom = body.y + body.height;
    } else {
      let y = 84;
      for (const q of epicQuests(this.hub.lore)) {
        const head = this.add.text(20, y, `${q.done ? '[x]' : '[ ]'} ${q.title}`, { fontFamily: FONT, fontSize: '17px', color: q.done ? '#c9a6ff' : '#ffffff' });
        const prog = this.add.text(w - 20, y + 1, q.done ? 'polaroid earned' : q.progress, { fontFamily: FONT, fontSize: '15px', color: q.done ? '#c9a6ff' : '#f2c14e' }).setOrigin(1, 0);
        const goal = this.add.text(48, y + 21, q.goal, { fontFamily: FONT, fontSize: '14px', color: q.done ? '#8a7aa8' : '#b7c7db', wordWrap: { width: w - 68 } });
        parts.push(head, prog, goal);
        y = goal.y + goal.height + 8;
      }
      bottom = y;
    }
    bg.setSize(w, Math.max(h, bottom + 20));
    this.questLog = this.add.container((width - w) / 2, Math.max(10, (height - bg.height) / 2), [bg, title, close, ...tabs, tabHint, ...parts]).setDepth(60);
  }

  /** Side quests page: the last class & party (legendary 1) and the evening dinner with the friendship grid (legendary 2). */
  private sideQuestPage(parts: Phaser.GameObjects.GameObject[], w: number): number {
    const lore = this.hub.lore;
    const small = { fontFamily: FONT, fontSize: '15px', color: '#ffffff', lineSpacing: 1, wordWrap: { width: w - 40 } };
    const party = partyUnlocked(lore) ? partyLog(lore) : ['LAST CLASS & CHRISTMAS PARTY', '[ ] ??? (talk to everyone on campus once)'];
    const t1 = this.add.text(20, 84, party.join('\n'), small);
    const f = friendLog(loadFriends());
    const t2 = this.add.text(20, t1.y + t1.height + 12, f.head.join('\n'), small);
    parts.push(t1, t2);
    let y = t2.y + t2.height + 4;
    f.grid.forEach((g, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      parts.push(this.add.text(36 + col * 185, y + row * 20, `${g.ok ? '*' : '-'} ${g.name} ${g.value}`, { fontFamily: FONT, fontSize: '15px', color: g.ok ? '#ff9fb4' : '#b7c7db' }));
    });
    y += Math.ceil(f.grid.length / 3) * 20 + 4;
    const t3 = this.add.text(20, y, f.foot, small);
    parts.push(t3);
    return t3.y + t3.height;
  }

  /** The story page: the five acts, crews, games, what Zeref is carrying. */
  private storyLines(): string[] {
    const lore = this.hub.lore;
    const board = loadBoard();
    const tick = (b: boolean) => (b ? '[x]' : '[ ]');
    const out: string[] = [];
    out.push(`${tick(lore.metChau)} Move-In Day: say hi to Chau at the main gate`);
    out.push(`${tick(this.hub.hunt.completed > 0)} Ice-Cream Night: help Kiet on the riverside walk behind J`);
    out.push(`${tick(lore.metKhoi)} Auditorium Session: see Khoi at the P Building`);
    out.push(`${tick(deliveredCount(lore) === DELIVERIES)} Club Fair: deliveries ${deliveredCount(lore)}/${DELIVERIES}`);
    for (const c of CREWS) {
      const done = crewTokens(c.id).filter((t) => lore.delivered.includes(t.id)).length;
      out.push(`      ${crewDone(lore, c.id) ? '*' : '-'} ${c.name} ${done}/${crewTokens(c.id).length}`);
    }
    const games = Object.keys(CLEAR_SCORE);
    const lv1 = games.filter((g) => clearedLevel(g) >= 1).length, lv2 = games.filter((g) => clearedLevel(g) >= 2).length;
    out.push('', `Games: level 1 cleared ${lv1}/${games.length} (items, polaroids) · level 2 cleared ${lv2}/${games.length} (upgrades)`);
    const carrying = bag(lore);
    if (carrying.length) {
      out.push('', 'Carrying:');
      for (const t of carrying) out.push(`      ${t.name}${t.to ? `  ->  ${NPC_NAMES[t.to]}, ${NPC_SPOTS[t.to] ?? ''}  (gold dot on map)` : '  (Chi Anh keeps it for the show)'}`);
    } else if (deliveredCount(lore) < DELIVERIES) {
      out.push('', 'Help people out (play their games) and they will give you things to pass on.');
    }
    out.push('', `${tick(lore.finaleSeen)} Christmas Stage: ${this.hub.finaleReady() ? 'talk to Long, the stage is ready!' : 'not ready yet'}`);
    const rares = board.collected.filter((id) => id.startsWith('rare-')).length;
    out.push('', `Hidden spots ${rares}/8`);
    return out;
  }

  /** Kiet's lines depend on where his Lost & Found hunt is at. */
  private kietTalk(): {
    lines: string[]; choices: { yes: string; no: string }; onYes?: () => void | 'handled'; alt?: { label: string; run: () => void };
  } {
    const S = KIET_STORY;
    const h = this.hub.hunt;
    if (h.status === 'idle') return { lines: [...S.intro], choices: S.choices, onYes: () => this.hub.startHunt() };
    if (h.status === 'done') {
      const lines = [...S.done];
      if (h.completed > 1) lines.splice(1, 0, S.doneWithCount.replace('{count}', String(h.completed)));
      if (!level2Open(this.hub.lore, 'kiet')) {
        lines.push(this.lockedLine('kiet', S.name));
        return { lines, choices: S.doneChoices, onYes: () => this.hub.startHunt() };
      }
      // level 2: his own game, packing his backpack (scenes/BackpackScene.ts); the hunt can still be replayed
      const packed = clearedLevel('kiet-hunt') >= 2;
      return {
        lines: packed ? [S.packAskDone] : [...S.packAsk],
        choices: S.packChoices,
        onYes: () => { this.hub.endTalk(SCENES.backpack); return 'handled'; },
        alt: { label: 'Hunt again', run: () => { this.hub.startHunt(); this.hub.endTalk(undefined); } },
      };
    }
    if (allFound(h)) return { lines: [...S.allFound], choices: S.allFoundChoices, onYes: () => this.hub.completeHunt() };
    const hint = this.hub.huntHint()!;
    return {
      lines: [
        S.progress.replace('{n}', String(foundCount(h))).replace('{total}', String(h.items.length)),
        (hint.repeat ? S.hintRepeat : S.hint).replace('{item}', hint.item).replace('{place}', hint.place),
      ],
      choices: S.progressChoices,
    };
  }

  // ---- Kiet's hunt tracker (top left, under the help text) ------------------------------
  private buildTracker(): void {
    this.trackerTitle = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e' }).setShadow(1, 1, '#0b1626', 0, true, true);
    const bg = this.add.rectangle(-6, -4, 10 * 26 + 10, 58, 0x0b1626, 0.6).setOrigin(0).setStrokeStyle(1, 0xf2c14e, 0.6);
    this.trackerBg = bg;
    this.trackerHint = this.add.text(0, 54, '', { fontFamily: FONT, fontSize: '15px', color: '#dbe9f7', wordWrap: { width: 10 * 26 } })
      .setShadow(1, 1, '#0b1626', 0, true, true);
    this.tracker = this.add.container(16, 84, [bg, this.trackerTitle, this.trackerHint]);
    this.refreshTracker();
  }

  private refreshTracker(found?: string): void {
    const h = this.hub.hunt;
    const show = h.status === 'active';
    this.tracker.setVisible(show);
    if (!show) return;
    for (const s of this.trackerSlots) s.destroy();
    this.trackerSlots = h.items.map((it, i) => {
      const img = this.add.image(4 + i * 26 + ITEM_SIZE, 34, it.found ? itemKey(it.id) : `${itemKey(it.id)}-dark`).setScale(2);
      this.tracker.add(img);
      if (it.id === found) this.tweens.add({ targets: img, scale: 3, yoyo: true, duration: 180, ease: 'Quad.easeOut' });
      return img;
    });
    // Kiet's current hint: ring the item's slot and spell out where to look
    const hint = this.hub.activeHint();
    const slot = hint ? h.items.findIndex((it) => it.id === hint.id) : -1;
    if (slot >= 0) {
      const ring = this.add.rectangle(4 + slot * 26 + ITEM_SIZE, 34, 24, 24).setStrokeStyle(2, 0xf2c14e);
      this.tweens.add({ targets: ring, alpha: 0.3, yoyo: true, repeat: -1, duration: 500 });
      this.tracker.add(ring);
      this.trackerSlots.push(ring);
    }
    this.trackerHint.setText(hint ? `Hint: ${hint.item}, ${hint.place}` : 'Ask Kiet for a hint');
    this.trackerBg.setSize(10 * 26 + 10, 62 + this.trackerHint.height);
    const n = foundCount(h);
    this.trackerTitle.setText(allFound(h) ? "Kiet's things: all found! Take them to Kiet" : `Kiet's lost things: ${n}/${h.items.length}`);
  }

  private onHunt(evt: HuntEvent): void {
    this.refreshTracker(evt.found);
  }

  private typeTalk(dt: number): void {
    const t = this.talk;
    if (!t) return;
    // by characters, not UTF-16 units, so an emoji never shows half-typed
    const line = Array.from(t.lines[t.i]);
    if (t.shown >= line.length) return;
    const before = Math.floor(t.shown);
    t.shown = Math.min(line.length, t.shown + dt * 0.06);
    if (Math.floor(t.shown) !== before && Math.floor(t.shown) % 3 === 0) sfx.talk();
    t.text.setText(line.slice(0, Math.floor(t.shown)).join(''));
    if (t.shown >= line.length) this.onLineDone();
  }

  private onLineDone(): void {
    const t = this.talk!;
    const last = t.i === t.lines.length - 1;
    t.choices.setVisible(last);
    (t.box.getData('more') as Phaser.GameObjects.Triangle).setVisible(!last);
  }

  private advanceTalk(fromClick = false): void {
    const t = this.talk;
    // ignore the same key press that opened the box
    if (!t || this.time.now - t.openedAt < 200) return;
    const line = t.lines[t.i];
    if (t.shown < Array.from(line).length) {
      t.shown = Array.from(line).length;
      t.text.setText(line);
      this.onLineDone();
      return;
    }
    if (t.i === t.lines.length - 1) {
      if (!fromClick) this.finishTalk(true);
      return;
    }
    t.i++;
    t.shown = 0;
    t.text.setText('');
    t.choices.setVisible(false);
  }

  /** Key 1 on a game offer that has level 2 open: replay level 1 instead. */
  private pickLevelOne(): void {
    const t = this.talk;
    if (!t || (!t.game && !t.onAlt) || !t.choices.visible || !(t.altBtn?.[0] as Phaser.GameObjects.Rectangle | undefined)?.visible) return;
    if (this.time.now - t.openedAt < 200) return;
    this.finishTalk(true, 1);
  }

  /** Key 2 / the tab above the box: the party side quest. */
  private pickExtra(key: number): void {
    const t = this.talk;
    if (!t?.onExtra[key] || this.time.now - t.openedAt < 200) return;
    t.onExtra[key]();
  }

  /** Zeref gives this person a present: their thank-you line, +10 friendship. */
  private giftTalk(npc: string): void {
    const before = friendOf(loadFriends(), npc);
    this.talk?.friendText?.setText(`Friendship ${Math.min(FRIEND_MAX, before + FRIEND_GIFT)}/${FRIEND_MAX} (+${FRIEND_GIFT})`);
    this.replaceTalk([FRIEND_STORY.gift[npc] ?? 'Thank you!'], { yes: FRIEND_STORY.giftYes, no: '' }, () => { this.hub.givePresent(npc); });
  }

  /** Khoi helps plan the party, or someone says yes to it: their lines replace the talk, then Zeref walks on. */
  private partyTalk(npc: string, kind: 'plan' | 'invite'): void {
    const lines = kind === 'plan' ? PARTY_STORY.plan : (PARTY_STORY.invite[npc] ?? ['Sure!']);
    this.replaceTalk(lines, { yes: kind === 'plan' ? 'Let\'s do it' : PARTY_STORY.inviteYes, no: '' }, () => {
      const msg = this.hub.partyYes(npc);
      this.time.delayedCall(300, () => this.onToast(msg));
    });
  }

  private closeTalk(): void {
    if (!this.talk) return;
    if (this.talk.escIsYes) { this.finishTalk(true); return; }
    const { story } = NPCS[this.talk.npc] ?? NPCS.jimmy;
    const keepQuiet = this.talk.quiet || (this.talk.npc === 'kiet' && this.hub.hunt.status !== 'idle');
    this.finishTalk(false);
    if (keepQuiet) return;
    this.onToast(`${story.name}: "${story.declined}"`);
  }

  private finishTalk(play: boolean, level?: 1 | 2): void {
    const t = this.talk;
    if (!t) return;
    if (play && level === 1 && t.onAlt) {
      this.talk = null;
      t.box.destroy();
      t.onAlt();
      return;
    }
    if (play && t.game) setPlayLevel(t.game, level ?? t.level ?? 1);
    if (play && t.onYes) {
      const r = t.onYes();
      if (r === 'keep') return;
      this.talk = null;
      t.box.destroy();
      if (r !== 'handled') this.hub.endTalk(undefined);
      return;
    }
    this.talk = null;
    t.box.destroy();
    if (!play && t.quiet && !t.scene) {
      this.hub.endTalk(undefined);
      return;
    }
    if (play && !t.onYes && t.npc === 'kiet') {
      this.hub.endTalk(undefined);
      return;
    }
    if (play) sfx.repStart();
    this.hub.endTalk(play ? t.scene : undefined);
  }
}
