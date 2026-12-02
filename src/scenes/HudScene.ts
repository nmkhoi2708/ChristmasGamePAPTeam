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
import { allFound, foundCount } from '../game/kietHunt';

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
};
import { sfx } from '../audio/sfx';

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
    /** Instead of starting a minigame, "yes" runs this (Kiet's hunt). */
    onYes?: () => void;
  } | null = null;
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
      .text(16, 38, `Arrows/WASD or tap to walk · Shift to run · M for map\nBench press PR: ${best}`, {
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

    this.toast = this.add
      .text(width / 2, height - 100, '', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', align: 'center' })
      .setOrigin(0.5)
      .setShadow(1, 1, '#0b1626', 0, true, true)
      .setAlpha(0);

    this.buildMinimap();
    this.buildTracker();
    this.input.keyboard!.on('keydown-M', () => this.mapLayer.setVisible(!this.mapLayer.visible));

    this.hub.events.on('prompt', this.onPrompt, this);
    this.hub.events.on('toast', this.onToast, this);
    this.hub.events.on('talk', this.onTalk, this);
    this.hub.events.on('hunt', this.onHunt, this);
    const kb = this.input.keyboard!;
    for (const k of ['E', 'SPACE', 'ENTER']) kb.on(`keydown-${k}`, () => this.advanceTalk());
    kb.on('keydown-ESC', () => this.closeTalk());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hub.events.off('talk', this.onTalk, this);
      this.hub.events.off('hunt', this.onHunt, this);
      this.hub.events.off('prompt', this.onPrompt, this);
      this.hub.events.off('toast', this.onToast, this);
    });
  }

  update(_t: number, dt: number): void {
    this.typeTalk(dt);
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
    else if (evt.kind === 'npc') text = `[E] Talk to ${evt.title}`;
    else if (evt.kind === 'board') text = `[E] Look at the ${evt.title}`;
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
    this.prompt.setVisible(false);
    const npc = NPCS[evt.npc] ?? NPCS.jimmy;
    const story = npc.story;
    let lines = [...story.intro];
    let choiceLabels = story.choices;
    let onYes: (() => void) | undefined;
    if (evt.npc === 'kiet') {
      ({ lines, choices: choiceLabels, onYes } = this.kietTalk());
    } else {
      const best = loadBest(npc.game);
      if (best > 0 && story.introWithBest) lines.push(story.introWithBest.replace('{best}', String(best)));
    }

    const { width, height } = this.scale;
    const bw = Math.min(760, width - 40), bh = 150;
    const x0 = (width - bw) / 2, y0 = height - bh - 16;
    const bg = this.add.rectangle(0, 0, bw, bh, 0x0b1626, 0.92).setOrigin(0).setStrokeStyle(3, 0xf2c14e);
    const frame = this.add.rectangle(14, 14, 124, 124, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff);
    const face = this.add.image(16, 16, npc.portrait).setOrigin(0).setScale(5);
    const name = this.add.text(152, 14, story.name, { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' });
    const text = this.add.text(152, 42, '', { fontFamily: FONT, fontSize: '18px', color: '#ffffff', wordWrap: { width: bw - 170 } });
    const more = this.add.triangle(bw - 22, bh - 18, 0, 0, 12, 0, 6, 8, 0xf2c14e);
    this.tweens.add({ targets: more, alpha: 0.2, yoyo: true, repeat: -1, duration: 350 });

    const btn = (label: string, bx: number, onClick: () => void) => {
      const r = this.add.rectangle(bx, 0, 170, 34, 0x2f8f4e).setOrigin(0).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
      const t = this.add.text(bx + 85, 17, label, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
      r.on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); onClick(); });
      return [r, t];
    };
    const choices = this.add.container(152, bh - 48, [
      ...btn(`[E] ${choiceLabels.yes}`, 0, () => this.finishTalk(true)),
      ...btn(`[Esc] ${choiceLabels.no}`, 186, () => this.closeTalk()),
    ]);
    (choices.list[2] as Phaser.GameObjects.Rectangle).setFillStyle(0x9e2a2a);
    choices.setVisible(false);

    bg.setInteractive().on('pointerdown', (_p: unknown, _x: number, _y: number, e: Phaser.Types.Input.EventData) => { e.stopPropagation(); this.advanceTalk(true); });
    const box = this.add.container(x0, y0, [bg, frame, face, name, text, more, choices]).setDepth(50);
    box.setData('more', more);
    this.talk = { box, text, choices, lines, i: 0, shown: 0, scene: evt.scene, npc: evt.npc, openedAt: this.time.now, onYes };
  }

  /** Kiet's lines depend on where his Lost & Found hunt is at. */
  private kietTalk(): { lines: string[]; choices: { yes: string; no: string }; onYes?: () => void } {
    const S = KIET_STORY;
    const h = this.hub.hunt;
    if (h.status === 'idle') return { lines: [...S.intro], choices: S.choices, onYes: () => this.hub.startHunt() };
    if (h.status === 'done') {
      const lines = [...S.done];
      if (h.completed > 1) lines.splice(1, 0, S.doneWithCount.replace('{count}', String(h.completed)));
      return { lines, choices: S.doneChoices, onYes: () => this.hub.startHunt() };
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
    const line = t.lines[t.i];
    if (t.shown >= line.length) return;
    const before = Math.floor(t.shown);
    t.shown = Math.min(line.length, t.shown + dt * 0.06);
    if (Math.floor(t.shown) !== before && Math.floor(t.shown) % 3 === 0) sfx.talk();
    t.text.setText(line.slice(0, Math.floor(t.shown)));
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
    if (t.shown < line.length) {
      t.shown = line.length;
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

  private closeTalk(): void {
    if (!this.talk) return;
    const { story } = NPCS[this.talk.npc] ?? NPCS.jimmy;
    const keepQuiet = this.talk.npc === 'kiet' && this.hub.hunt.status !== 'idle';
    this.finishTalk(false);
    if (keepQuiet) return;
    this.onToast(`${story.name}: "${story.declined}"`);
  }

  private finishTalk(play: boolean): void {
    const t = this.talk;
    if (!t) return;
    this.talk = null;
    t.box.destroy();
    if (play && t.onYes) {
      t.onYes();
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
