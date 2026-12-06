import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { HIEU_FRAME, HIEU_KEY, HIEU_PORTRAIT } from '../gfx/hieu';
import { CHIBI_H, CHIBI_W, LOOKS, type Pose, drawChibi } from '../gfx/chibi';
import { HIEU_STORY } from '../story/hieu';
import { sfx } from '../audio/sfx';
import { makeCanvasTexture } from '../gfx/pixels';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'mirror-check';
const HEARTS = 3;
/** Rounds in a full set. Round r is r + 2 poses long (3 .. 14). */
const MAX_ROUNDS = 12;
const FIRST_LEN = 3;
/** Points: every right pose, plus a speed bonus; every cleared round. A replayed round (after a miss) pays half. */
const POSE_PTS = 40;
const SPEED_PTS = 30;
const ROUND_PTS = 60;
const PERFECT_PTS = 500;

type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
const MIRROR: Record<Dir, Dir> = { up: 'up', down: 'down', left: 'right', right: 'left' };
/** One note per pose (Simon style): the sequence has a tune you can remember. */
const NOTE: Record<Dir, number> = { up: 1046.5, left: 659.25, right: 783.99, down: 523.25 };
const ARROW_ANGLE: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 };
const DIR_COLOR: Record<Dir, number> = { up: 0xf2c14e, left: 0x4fa3e0, right: 0x7fd18b, down: 0xe0607a };

// Layout (screen px): we are looking into the locker-room mirror, Hieu on the left, Zeref on the right
const MIRROR_BOX = { x: 70, y: 70, w: 820, h: 360 };
const FLOOR = 404;
const HIEU = { x: 330, y: 404, scale: 7 };
const ZEREF = { x: 630, y: 404, scale: 7 };
const PADS = { y: 488, size: 58, gap: 14 };

/** Zeref's poses (the player look, with his tee print), drawn here: idle + the four Mirror Check poses. */
const ZEREF_POSES_KEY = 'mc-zeref';
const ZEREF_FRAME: Record<Dir | 'idle', number> = { idle: 0, up: 1, left: 2, right: 3, down: 4 };

/** Mirror Check: Hieu strikes a growing sequence of gym poses in the J dorm locker-room mirror; copy them. */
export class MirrorCheckScene extends Phaser.Scene {
  /** Level 2 = mirror mode: no arrows, and left/right are swapped (game/levels.ts). */
  private lv2 = false;
  private phase: 'countdown' | 'show' | 'input' | 'wait' | 'over' = 'countdown';
  private seq: Dir[] = [];
  private round = 1;
  private idx = 0;
  private score = 0;
  private hearts = HEARTS;
  private replay = false;
  private misses = 0;
  private poses = 0;
  private lastInputAt = 0;
  private deadline = 0;
  private perfect = false;

  private hieu!: Phaser.GameObjects.Sprite;
  private zeref!: Phaser.GameObjects.Sprite;
  private cue!: Phaser.GameObjects.Image;
  private pads!: Record<Dir, Phaser.GameObjects.Container>;
  private dots: Phaser.GameObjects.Rectangle[] = [];
  private heartIcons: Phaser.GameObjects.Image[] = [];
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private stateText!: Phaser.GameObjects.Text;
  private timerBar!: Phaser.GameObjects.Rectangle;

  constructor() {
    super(SCENES.mirrorCheck);
  }

  /** Show speed (ms per pose) and time allowed per input; both get tighter every round. */
  private get showGap() { return Math.max(this.lv2 ? 300 : 380, (this.lv2 ? 560 : 700) - (this.round - 1) * 28); }
  private get inputTime() { return this.lv2 ? 2400 : 3000; }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'countdown';
    this.seq = [];
    this.round = 1;
    this.idx = 0;
    this.score = 0;
    this.hearts = HEARTS;
    this.replay = false;
    this.misses = 0;
    this.poses = 0;
    this.perfect = false;
    this.dots = [];
    this.heartIcons = [];
    makeTextures(this);

    const { width } = this.scale;
    this.drawLockerRoom();

    // the two of them, reflected in the mirror
    this.add.image(HIEU.x, HIEU.y - 2, 'shadow').setScale(HIEU.scale * 0.9).setDepth(4);
    this.hieu = this.add.sprite(HIEU.x, HIEU.y, HIEU_KEY, HIEU_FRAME.idle).setOrigin(0.5, 1).setScale(HIEU.scale).setDepth(5);
    this.add.image(ZEREF.x, ZEREF.y - 2, 'shadow').setScale(ZEREF.scale * 0.9).setDepth(4);
    this.zeref = this.add.sprite(ZEREF.x, ZEREF.y, ZEREF_POSES_KEY, 0).setOrigin(0.5, 1).setScale(ZEREF.scale).setDepth(5);
    this.add.text(HIEU.x, FLOOR + 6, 'HIEU', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#dbe9f7' }).setOrigin(0.5, 0).setDepth(6);
    this.add.text(ZEREF.x, FLOOR + 6, 'ZEREF (YOU)', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#dbe9f7' }).setOrigin(0.5, 0).setDepth(6);

    // the pose cue: a big arrow over Hieu's head while he shows the sequence (level 1 only)
    this.cue = this.add.image(HIEU.x + 150, 190, 'mc-arrow').setScale(4).setDepth(30).setAlpha(0);

    // mirror glare on top of everything inside the frame
    this.drawGlare();

    // speech bubble over Hieu
    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(-30, 24, 0, 0, 16, 0, -6, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '18px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5);
    this.bubble = this.add.container(HIEU.x + 40, 128, [bubbleBg, tail, this.bubbleText]).setDepth(60).setAlpha(0);

    // HUD
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    for (let i = 0; i < HEARTS; i++) this.heartIcons.push(this.add.image(30 + i * 34, 28, 'mc-heart').setScale(3).setDepth(70));
    this.add.text(16, 46, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#dbe9f7' }).setDepth(70);
    this.roundText = this.add.text(width / 2, 12, '', hud).setOrigin(0.5, 0).setDepth(70).setShadow(2, 2, C.night, 0, true, true);
    this.stateText = this.add.text(width / 2, 36, '', { fontFamily: FONT, fontSize: '16px', color: '#f2c14e', fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(70)
      .setShadow(1, 1, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 12, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(70).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 44, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px' }).setOrigin(1, 0).setDepth(70);
    this.timerBar = this.add.rectangle(MIRROR_BOX.x, MIRROR_BOX.y + MIRROR_BOX.h + 2, 0, 6, 0x2ecc71).setOrigin(0, 0).setDepth(40);

    this.makePads();
    this.add.text(width / 2, height(this) - 12, this.lv2
      ? 'MIRROR MODE: no arrows, and his left is your right.'
      : 'Watch Hieu, then copy him: arrows / WASD, or tap the pads.', { fontFamily: FONT, fontSize: '15px', color: '#dbe9f7' })
      .setOrigin(0.5, 1).setDepth(70).setShadow(1, 1, C.night, 0, true, true);

    const kb = this.input.keyboard!;
    const keyDir: Record<string, Dir> = {
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    };
    kb.on('keydown', (e: KeyboardEvent) => {
      if (e.repeat) return;
      const d = keyDir[e.code];
      if (d) this.press(d);
    });
    kb.on('keydown-ESC', () => this.backToHub());

    // first sequence
    for (let i = 0; i < FIRST_LEN; i++) this.seq.push(this.nextPose());
    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.countdown();
  }

  // ---- flow ----------------------------------------------------------------------------
  private countdown(): void {
    const { width } = this.scale;
    this.say(this.lv2 ? HIEU_STORY.lv2 : HIEU_STORY.start, 2000);
    const steps = ['3', '2', '1', 'GO!'];
    steps.forEach((s, i) => this.time.delayedCall(500 + i * 650, () => {
      const go = i === steps.length - 1;
      sfx.countdown(go);
      const t = this.add.text(width / 2, 250, s, { fontFamily: TITLE_FONT, fontSize: go ? '64px' : '56px', color: go ? '#f2c14e' : '#ffffff' })
        .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true).setScale(1.6);
      this.tweens.add({ targets: t, scale: 1, duration: 180, ease: 'Back.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 420, duration: 200, onComplete: () => t.destroy() });
      if (go) this.time.delayedCall(500, () => this.showSequence());
    }));
  }

  /** A random pose, never three of the same in a row. */
  private nextPose(): Dir {
    const n = this.seq.length;
    const ban = n >= 2 && this.seq[n - 1] === this.seq[n - 2] ? this.seq[n - 1] : null;
    return Phaser.Utils.Array.GetRandom(DIRS.filter((d) => d !== ban));
  }

  private showSequence(): void {
    if (this.phase === 'over') return;
    this.phase = 'show';
    this.idx = 0;
    this.buildDots();
    this.updateHud();
    this.stateText.setText('WATCH');
    this.timerBar.setSize(0, 6);
    this.zeref.setFrame(ZEREF_FRAME.idle);
    this.say(Phaser.Utils.Array.GetRandom(HIEU_STORY.watch), 800);
    const gap = this.showGap;
    const lead = 700;
    this.seq.forEach((d, i) => {
      this.time.delayedCall(lead + i * gap, () => {
        if (this.phase !== 'show') return;
        this.strike(this.hieu, HIEU_FRAME[d]);
        sfx.hypeNote(NOTE[d]);
        // level 2 gives no colour hints (the pads' colours would point at the unmirrored side)
        this.dots[i]?.setFillStyle(this.lv2 ? 0xf4f6fb : DIR_COLOR[d]);
        if (!this.lv2) {
          this.cue.setAngle(ARROW_ANGLE[d]).setTint(DIR_COLOR[d]).setAlpha(1).setScale(4.6);
          this.tweens.add({ targets: this.cue, scale: 4, duration: 120 });
        }
      });
      this.time.delayedCall(lead + i * gap + gap * 0.72, () => {
        if (this.phase !== 'show') return;
        this.hieu.setFrame(HIEU_FRAME.idle);
        this.cue.setAlpha(0);
      });
    });
    this.time.delayedCall(lead + this.seq.length * gap + 150, () => {
      if (this.phase !== 'show') return;
      this.phase = 'input';
      this.dots.forEach((dot) => dot.setFillStyle(0x34495e));
      this.stateText.setText('YOUR TURN');
      this.say(Phaser.Utils.Array.GetRandom(HIEU_STORY.yourTurn), 700);
      this.lastInputAt = this.time.now;
      this.deadline = this.time.now + this.inputTime;
    });
  }

  update(): void {
    if (this.phase !== 'input') return;
    const left = this.deadline - this.time.now;
    const f = Phaser.Math.Clamp(left / this.inputTime, 0, 1);
    this.timerBar.setSize(MIRROR_BOX.w * f, 6).setFillStyle(f < 0.3 ? 0xd23b3b : f < 0.6 ? 0xf1c40f : 0x2ecc71);
    if (left <= 0) this.mistake(true);
  }

  private press(key: Dir): void {
    this.pushPad(key);
    if (this.phase !== 'input') return;
    // in mirror mode you face Hieu: the pose on the screen's left is your right
    const onScreen = this.lv2 ? MIRROR[key] : key;
    const want = this.seq[this.idx];
    if (onScreen !== want) {
      this.strike(this.zeref, ZEREF_FRAME[onScreen]);
      this.mistake(false);
      return;
    }
    const now = this.time.now;
    const dt = now - this.lastInputAt;
    const speed = Math.round(SPEED_PTS * Phaser.Math.Clamp((1800 - dt) / 1500, 0, 1));
    const pts = Math.round((POSE_PTS + speed) * (this.replay ? 0.5 : 1));
    this.score += pts;
    this.poses++;
    this.lastInputAt = now;
    this.deadline = now + this.inputTime;
    this.strike(this.zeref, ZEREF_FRAME[onScreen]);
    sfx.hypeNote(NOTE[onScreen]);
    this.dots[this.idx]?.setFillStyle(DIR_COLOR[key]);
    this.popText(ZEREF.x + 90, 230, `+${pts}`, '#ffffff');
    this.idx++;
    this.updateHud();
    if (this.idx >= this.seq.length) this.roundClear();
  }

  private roundClear(): void {
    this.phase = 'wait';
    this.timerBar.setSize(0, 6);
    const bonus = Math.round(ROUND_PTS * this.round * (this.replay ? 0.5 : 1));
    this.score += bonus;
    sfx.good();
    if (this.round % 3 === 0) sfx.combo(this.round / 3);
    this.strike(this.hieu, HIEU_FRAME.up);
    this.time.delayedCall(260, () => this.strike(this.zeref, ZEREF_FRAME.up));
    this.say(Phaser.Utils.Array.GetRandom(HIEU_STORY.good), 900);
    this.popText(this.scale.width / 2, 200, `ROUND ${this.round} CLEAR  +${bonus}`, '#f2c14e', 20);
    this.stateText.setText('NICE');
    this.updateHud();
    if (this.round >= MAX_ROUNDS) {
      this.perfect = true;
      this.score += PERFECT_PTS;
      this.time.delayedCall(900, () => this.finish());
      return;
    }
    this.round++;
    this.replay = false;
    this.seq.push(this.nextPose());
    this.time.delayedCall(1300, () => this.showSequence());
  }

  private mistake(timeout: boolean): void {
    this.phase = 'wait';
    this.misses++;
    this.hearts--;
    this.timerBar.setSize(0, 6);
    sfx.wrong();
    this.cameras.main.shake(160, 0.006);
    this.zeref.setTint(0xff9a9a);
    this.time.delayedCall(260, () => this.zeref.clearTint());
    const h = this.heartIcons[this.hearts];
    if (h) { h.setTexture('mc-heart-empty'); this.tweens.add({ targets: h, scale: 4.5, yoyo: true, duration: 120 }); }
    // show the right pose
    const want = this.seq[this.idx];
    if (want) {
      this.dots[this.idx]?.setFillStyle(0xd23b3b);
      this.strike(this.hieu, HIEU_FRAME[want]);
    }
    this.say(timeout ? HIEU_STORY.timeout : Phaser.Utils.Array.GetRandom(HIEU_STORY.miss), 1200);
    this.stateText.setText(timeout ? 'TOO SLOW' : 'MISSED');
    if (this.hearts <= 0) {
      this.time.delayedCall(1100, () => this.finish());
      return;
    }
    this.replay = true;
    this.time.delayedCall(1500, () => { this.hieu.setFrame(HIEU_FRAME.idle); this.showSequence(); });
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.cue.setAlpha(0);
    this.timerBar.setSize(0, 6);
    this.stateText.setText('');
    const { width, height } = this.scale;
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...HIEU_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    this.hieu.setFrame(this.perfect ? HIEU_FRAME.down : HIEU_FRAME.idle);
    const reached = this.perfect ? MAX_ROUNDS : this.round - 1;

    const head = this.add.text(width / 2, height / 2 - 60, this.perfect ? 'FULL SET!' : 'SET OVER', { fontFamily: TITLE_FONT, fontSize: '40px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(85).setShadow(4, 4, C.night, 0, true, true);
    if (this.perfect) this.say(HIEU_STORY.perfect, 2500);

    this.time.delayedCall(900, () => {
      head.destroy();
      sfx.fanfare();
      const pw = 620, ph = 310, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
      this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(90);
      this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(91);
      const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
        this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(92);

      txt(x0 + 24, y0 + 24, `SCORE ${this.score}`, 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
      txt(x0 + 24, y0 + 66, `Rounds cleared: ${reached}/${MAX_ROUNDS}   Longest set: ${reached ? reached + FIRST_LEN - 1 : 0} poses`, 20);
      txt(x0 + 24, y0 + 98, `Poses copied: ${this.poses}   Misses: ${this.misses}`, 18, '#dbe9f7', false);
      txt(x0 + 24, y0 + 126, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
      txt(x0 + 24, y0 + 156, `Rank: ${rank.title}`, 22, '#9be37a');
      this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(92);
      this.add.image(x0 + pw - 148, y0 + 26, HIEU_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(93);
      txt(x0 + 24, y0 + 200, `${HIEU_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
      txt(x0 + 24, y0 + ph - 36, 'Enter: back to campus     R: run it back', 16, '#f2c14e');

      openPackIfEarned(this, () => {
        const kb = this.input.keyboard!;
        kb.once('keydown-ENTER', () => this.backToHub());
        kb.once('keydown-R', () => this.scene.restart());
        this.input.once('pointerdown', () => this.backToHub());
      });
    });
  }

  private backToHub(): void {
    this.phase = 'over';
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }

  // ---- feedback ------------------------------------------------------------------------
  private strike(s: Phaser.GameObjects.Sprite, frame: number): void {
    const base = s === this.hieu ? HIEU.scale : ZEREF.scale;
    s.setFrame(frame);
    s.setScale(base * 1.05, base * 0.95);
    this.tweens.killTweensOf(s);
    this.tweens.add({ targets: s, scaleX: base, scaleY: base, duration: 110, ease: 'Back.easeOut' });
    if (s === this.zeref) {
      this.time.delayedCall(420, () => { if (Number(this.zeref.frame.name) === frame) this.zeref.setFrame(ZEREF_FRAME.idle); });
    }
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(110, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.8);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  private popText(x: number, y: number, s: string, color: string, size = 16): void {
    const t = this.add.text(x, y, s, { fontFamily: TITLE_FONT, fontSize: `${size}px`, color }).setOrigin(0.5).setDepth(80).setShadow(2, 2, C.night, 0, true, true);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, delay: 350, duration: 500, onComplete: () => t.destroy() });
  }

  private updateHud(): void {
    this.scoreText.setText(String(this.score));
    this.roundText.setText(`ROUND ${Math.min(this.round, MAX_ROUNDS)}/${MAX_ROUNDS}`);
  }

  /** One small square per pose in the sequence, under the mirror. */
  private buildDots(): void {
    this.dots.forEach((d) => d.destroy());
    const n = this.seq.length, s = 14, gap = 6;
    const x0 = this.scale.width / 2 - (n * s + (n - 1) * gap) / 2;
    this.dots = this.seq.map((_, i) => this.add.rectangle(x0 + i * (s + gap), MIRROR_BOX.y + MIRROR_BOX.h - 22, s, s, 0x34495e)
      .setOrigin(0, 0).setStrokeStyle(2, 0xffffff).setDepth(35));
  }

  // ---- pads ----------------------------------------------------------------------------
  private makePads(): void {
    const { width } = this.scale;
    const order: Dir[] = ['left', 'up', 'down', 'right'];
    const total = order.length * PADS.size + (order.length - 1) * PADS.gap;
    const pads = {} as Record<Dir, Phaser.GameObjects.Container>;
    order.forEach((d, i) => {
      const x = width / 2 - total / 2 + i * (PADS.size + PADS.gap) + PADS.size / 2;
      const base = this.add.rectangle(0, 0, PADS.size, PADS.size, 0x1d2f4a).setStrokeStyle(3, DIR_COLOR[d]);
      const arrow = this.add.image(0, 0, 'mc-arrow').setScale(2.2).setAngle(ARROW_ANGLE[d]).setTint(DIR_COLOR[d]);
      const c = this.add.container(x, PADS.y, [base, arrow]).setDepth(70);
      base.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.press(d));
      pads[d] = c;
    });
    this.pads = pads;
  }

  private pushPad(d: Dir): void {
    const p = this.pads[d];
    this.tweens.killTweensOf(p);
    p.setScale(0.88);
    this.tweens.add({ targets: p, scale: 1, duration: 120 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** The J dorm locker room seen in a big gym mirror: tiled wall, blue lockers with orange doors, a bench. */
  private drawLockerRoom(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x1b2a40).fillRect(0, 0, width, height);
    const { x, y, w, h } = MIRROR_BOX;
    // inside the mirror: pale tiled wall
    g.fillStyle(0xdfe6ee).fillRect(x, y, w, h);
    g.fillStyle(0xcdd6e0);
    for (let ty = y + 24; ty < y + h; ty += 24) g.fillRect(x, ty, w, 2);
    for (let ty = y; ty < y + h; ty += 24) for (let tx = x + ((ty - y) / 24 % 2 ? 12 : 0); tx < x + w; tx += 24) g.fillRect(tx, ty, 2, 24);
    // a row of lockers behind them (blue, a couple of orange ones like in Hieu's photo)
    const lockW = 52, lockTop = y + 30, lockBottom = FLOOR - 10;
    for (let i = 0, lx = x + 18; lx + lockW < x + w - 10; i++, lx += lockW + 4) {
      const orange = i === 2 || i === 9;
      const col = orange ? 0xe58a3a : 0x6fa7d8, dark = orange ? 0xb86a28 : 0x4f86b8, light = orange ? 0xf3a95c : 0x93c1ea;
      g.fillStyle(dark).fillRect(lx, lockTop, lockW, lockBottom - lockTop);
      g.fillStyle(col).fillRect(lx + 2, lockTop + 2, lockW - 4, (lockBottom - lockTop) / 2 - 4);
      g.fillStyle(col).fillRect(lx + 2, lockTop + (lockBottom - lockTop) / 2 + 2, lockW - 4, (lockBottom - lockTop) / 2 - 4);
      g.fillStyle(light).fillRect(lx + 4, lockTop + 4, 4, (lockBottom - lockTop) / 2 - 8);
      for (let v = 0; v < 4; v++) g.fillStyle(dark).fillRect(lx + 14, lockTop + 12 + v * 6, lockW - 28, 2);
      g.fillStyle(0xf4f6fb).fillRect(lx + lockW - 12, lockTop + (lockBottom - lockTop) / 4, 4, 10);
      g.fillStyle(0x2b1b3d).fillRect(lx + 18, lockTop + 6, 16, 8);
      g.fillStyle(0xf4f6fb).fillRect(lx + 20, lockTop + 8, 12, 4);
    }
    // blue bar along the lockers (the rail in the photo) and a Christmas garland on top
    g.fillStyle(0x2f6fd6).fillRect(x, lockBottom - 70, w, 8);
    for (let gx = x; gx < x + w; gx += 16) {
      g.fillStyle(0x2f7a4a).fillRect(gx, lockTop - 8, 16, 8);
      g.fillStyle(0x235c38).fillRect(gx + 8, lockTop - 4, 8, 4);
      if ((gx / 16) % 3 === 0) g.fillStyle(0xd23b3b).fillRect(gx + 6, lockTop - 2, 4, 4);
      if ((gx / 16) % 3 === 1) g.fillStyle(0xf2c14e).fillRect(gx + 6, lockTop - 6, 4, 4);
    }
    // floor
    g.fillStyle(0x9aa6b8).fillRect(x, FLOOR - 10, w, y + h - FLOOR + 10);
    g.fillStyle(0x8792a6);
    for (let fx = x; fx < x + w; fx += 40) g.fillRect(fx, FLOOR - 10, 2, y + h - FLOOR + 10);
    g.fillStyle(0xb7c2d2).fillRect(x, FLOOR - 10, w, 3);
    // dumbbells on the floor between them
    const bell = (bx: number) => {
      g.fillStyle(0x2b2b38).fillRect(bx, FLOOR - 4, 6, 14).fillRect(bx + 26, FLOOR - 4, 6, 14);
      g.fillStyle(0x8a93a6).fillRect(bx + 6, FLOOR + 1, 20, 4);
    };
    bell(470); bell(780);
    // the mirror frame
    g.fillStyle(0x8a93a6).fillRect(x - 14, y - 14, w + 28, 14).fillRect(x - 14, y + h, w + 28, 14).fillRect(x - 14, y, 14, h).fillRect(x + w, y, 14, h);
    g.fillStyle(0xc4ccd8).fillRect(x - 14, y - 14, w + 28, 4).fillRect(x - 14, y - 14, 4, h + 28);
    g.fillStyle(0x5e6778).fillRect(x - 14, y + h + 10, w + 28, 4).fillRect(x + w + 10, y - 14, 4, h + 28);
    // a sticky note on the frame
    g.fillStyle(0xf2e27a).fillRect(x + w - 70, y - 22, 54, 30);
    this.add.text(x + w - 43, y - 7, 'NO SKIP\nARM DAY', { fontFamily: FONT, fontSize: '10px', color: '#2b1b3d', align: 'center', fontStyle: 'bold' }).setOrigin(0.5).setDepth(50);
    this.add.text(x + 10, y + h - 20, 'J DORM GYM', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#5e6778' }).setDepth(1);
  }

  /** Diagonal glare stripes over the glass. */
  private drawGlare(): void {
    const { x, y, w, h } = MIRROR_BOX;
    const g = this.add.graphics().setDepth(20);
    const mask = this.make.graphics({}, false).fillRect(x, y, w, h);
    g.setMask(mask.createGeometryMask());
    for (const [sx, sw, a] of [[x + 40, 46, 0.12], [x + 110, 14, 0.1], [x + 560, 60, 0.08], [x + 640, 18, 0.1]] as const) {
      g.fillStyle(0xffffff, a);
      g.beginPath();
      g.moveTo(sx, y); g.lineTo(sx + sw, y); g.lineTo(sx + sw - 140, y + h); g.lineTo(sx - 140, y + h);
      g.closePath(); g.fillPath();
    }
  }
}

function height(scene: Phaser.Scene): number {
  return scene.scale.height;
}

function makeTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(ZEREF_POSES_KEY)) {
    const poses: Pose[] = ['idle', 'flex', 'flexL', 'flexR', 'selfie'];
    const look = { ...LOOKS.player, phone: ['#2b2b38', '#15141c'] as [string, string] };
    const tex = makeCanvasTexture(scene, ZEREF_POSES_KEY, CHIBI_W * poses.length, CHIBI_H, (ctx) => {
      poses.forEach((p, i) => drawChibi(ctx, look, 'down', p, CHIBI_W * i, 0));
      // the lime "anh Zeref" print on his tee (sprites.ts), where the pose leaves the chest clear
      for (let i = 0; i < poses.length; i++) {
        if (poses[i] === 'selfie') continue;
        ctx.fillStyle = '#b8f04a';
        ctx.fillRect(CHIBI_W * i + 13, 21, 1, 1); ctx.fillRect(CHIBI_W * i + 15, 21, 2, 1);
        ctx.fillStyle = '#8fd13a';
        ctx.fillRect(CHIBI_W * i + 14, 22, 3, 1);
      }
    });
    poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
  }
  if (scene.textures.exists('mc-heart')) return;
  const heart = (key: string, fill: string, shine: boolean) => makeCanvasTexture(scene, key, 9, 8, (c) => {
    c.fillStyle = '#2b1b3d';
    c.fillRect(1, 0, 3, 1); c.fillRect(5, 0, 3, 1); c.fillRect(0, 1, 9, 4); c.fillRect(1, 5, 7, 1); c.fillRect(2, 6, 5, 1); c.fillRect(3, 7, 3, 1);
    c.fillStyle = fill;
    c.fillRect(1, 1, 3, 1); c.fillRect(5, 1, 3, 1); c.fillRect(1, 2, 7, 2); c.fillRect(2, 4, 5, 1); c.fillRect(3, 5, 3, 1); c.fillRect(4, 6, 1, 1);
    if (shine) { c.fillStyle = '#ffffff'; c.fillRect(2, 2, 1, 1); }
  });
  heart('mc-heart', '#d23b3b', true);
  heart('mc-heart-empty', '#9aa6b8', false);
  // a chunky white arrow pointing up (tinted and rotated at runtime)
  makeCanvasTexture(scene, 'mc-arrow', 13, 13, (c) => {
    c.fillStyle = '#ffffff';
    for (let r = 0; r < 6; r++) c.fillRect(6 - r, 1 + r, 1 + r * 2, 1);
    c.fillRect(4, 7, 5, 5);
  });
}
