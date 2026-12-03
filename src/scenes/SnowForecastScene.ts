import Phaser from 'phaser';
import { C } from '../gfx/palette';
import { ELF_KEY, QUAN_KEY, QUAN_PORTRAIT } from '../gfx/quan';
import { QUAN_STORY } from '../story/quan';
import { sfx } from '../audio/sfx';
import {
  BAND_MAX, BAND_MIN, DAYS, GAUGES, HANDLE_DAYS, PAST, STUDIES, Y_MAX,
  curveAt, fitPct, gauss, read, review, rng,
  type Model, type Reading, type StudyResult, type Verdict,
} from '../game/forecast';
import { FONT, SCENES, TITLE_FONT, loadBest, saveBest } from './keys';
import { openPackIfEarned } from './PackOpenScene';
import { levelTag, playLevel } from '../game/levels';

const GAME_ID = 'snow-forecast';

// Layout (screen px)
const GROUND = 452;
const BOARD = { x: 28, y: 72, w: 680, h: 372 }; // the whiteboard
const PLOT = { x: 84, y: 104, w: 596, h: 280 }; // the chart area inside it
const QUAN = { x: 832, y: 470, scale: 3 };
const BAR_Y = 498; // action bar (instructions + button)

const dayX = (d: number) => PLOT.x + ((d - 1) / (DAYS - 1)) * PLOT.w;
const cmY = (cm: number) => PLOT.y + PLOT.h - (Math.max(0, Math.min(Y_MAX, cm)) / Y_MAX) * PLOT.h;
const yCm = (y: number) => Math.max(0, Math.min(Y_MAX, ((PLOT.y + PLOT.h - y) / PLOT.h) * Y_MAX));
const xDay = (x: number) => Math.round(1 + ((x - PLOT.x) / PLOT.w) * (DAYS - 1));
const FOG_X = (dayX(PAST) + dayX(PAST + 1)) / 2;

type Phase = 'intro' | 'hypo' | 'gauge' | 'fit' | 'forecast' | 'reveal' | 'reviewed' | 'over';
const VERDICT: Record<Verdict, { label: string; color: number }> = {
  accept: { label: 'ACCEPT', color: 0x2f9a52 },
  minor: { label: 'REVISE', color: 0xd98a1e },
  reject: { label: 'REJECT', color: 0xd23b3b },
};

/** Snow Forecast: hypothesis, experiment, data, conclusion, peer review. Three studies, no timer. */
export class SnowForecastScene extends Phaser.Scene {
  /** Level 2 = the harder version (game/levels.ts). */
  private lv2 = false;
  private phase: Phase = 'intro';
  private s = 0;
  private r: () => number = Math.random;
  private hypo: Model = 'line';
  private readings: Reading[] = [];
  private handles: number[] = [];
  private band = 4;
  private future: { day: number; cm: number }[] = [];
  private shownFuture = 0;
  private dragging: number | 'band' | null = null;
  private hoverDay = 0;
  private score = 0;
  private results: StudyResult[] = [];
  private temp: Phaser.GameObjects.GameObject[] = [];

  private plot!: Phaser.GameObjects.Graphics;
  private fog!: Phaser.GameObjects.Container;
  private quan!: Phaser.GameObjects.Sprite;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private meter!: Phaser.GameObjects.Container;
  private meterBar!: Phaser.GameObjects.Rectangle;
  private meterText!: Phaser.GameObjects.Text;
  private button!: Phaser.GameObjects.Container;
  private buttonLabel!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private studyText!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.snowForecast);
  }

  create(): void {
    this.lv2 = playLevel(GAME_ID) === 2;
    levelTag(this, GAME_ID);
    this.phase = 'intro';
    this.s = 0;
    this.score = 0;
    this.results = [];
    this.temp = [];
    this.dragging = null;
    this.r = rng((Date.now() ^ 0x5eed) >>> 0);

    const { width } = this.scale;
    this.drawBackdrop();
    this.drawBoard();
    this.plot = this.add.graphics().setDepth(20);

    // Quan beside his weather station
    this.add.image(QUAN.x, QUAN.y - 2, 'shadow').setScale(QUAN.scale * 0.9).setDepth(30);
    this.quan = this.add.sprite(QUAN.x, QUAN.y, QUAN_KEY, 0).setOrigin(0.5, 1).setScale(QUAN.scale).setDepth(31);
    this.tweens.add({ targets: this.quan, scaleY: QUAN.scale * 1.02, yoyo: true, repeat: -1, duration: 750, ease: 'Sine.easeInOut' });
    const bubbleBg = this.add.rectangle(0, 0, 220, 40, 0xffffff).setStrokeStyle(3, 0x0b1626);
    const tail = this.add.triangle(30, 24, 0, 0, 16, 0, 12, 14, 0xffffff);
    this.bubbleText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '16px', color: '#0b1626', fontStyle: 'bold', align: 'center', wordWrap: { width: 210 } }).setOrigin(0.5);
    this.bubble = this.add.container(QUAN.x - 40, QUAN.y - 36 * QUAN.scale - 50, [bubbleBg, tail, this.bubbleText]).setDepth(900).setAlpha(0);

    // action bar: instructions on the left, fit meter in the middle, the button on the right
    this.add.rectangle(BOARD.x, BAR_Y - 26, BOARD.w, 52, 0x0b1626, 0.72).setOrigin(0).setDepth(60);
    this.hint = this.add.text(BOARD.x + 14, BAR_Y, '', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold', wordWrap: { width: 318 } }).setOrigin(0, 0.5).setDepth(61);
    const mBg = this.add.rectangle(0, 0, 150, 16, 0x0b1626).setStrokeStyle(2, 0xffffff).setOrigin(0, 0.5);
    this.meterBar = this.add.rectangle(2, 0, 146, 12, 0x2ecc71).setOrigin(0, 0.5);
    this.meterText = this.add.text(75, -18, 'FIT', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#ffffff' }).setOrigin(0.5);
    this.meter = this.add.container(BOARD.x + 344, BAR_Y + 4, [mBg, this.meterBar, this.meterText]).setDepth(61).setVisible(false);
    const btn = this.add.rectangle(0, 0, 160, 38, 0xd23b3b).setStrokeStyle(3, 0xffffff);
    this.buttonLabel = this.add.text(0, -1, '', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
    this.button = this.add.container(BOARD.x + BOARD.w - 92, BAR_Y, [btn, this.buttonLabel]).setDepth(61).setVisible(false);
    btn.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.advance());

    // HUD
    const hud = { fontFamily: TITLE_FONT, fontSize: '16px', color: '#ffffff' };
    this.studyText = this.add.text(20, 16, '', hud).setDepth(1000).setShadow(2, 2, C.night, 0, true, true);
    this.add.text(20, 42, 'Esc to leave', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' }).setDepth(1000).setShadow(1, 1, C.night, 0, true, true);
    this.scoreText = this.add.text(width - 20, 14, '0', { ...hud, fontSize: '24px' }).setOrigin(1, 0).setDepth(1000).setShadow(3, 3, C.night, 0, true, true);
    this.add.text(width - 20, 46, `BEST ${loadBest(GAME_ID)}`, { ...hud, fontSize: '8px' }).setOrigin(1, 0).setDepth(1000).setShadow(1, 1, C.night, 0, true, true);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.pointerDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.pointerMove(p));
    this.input.on('pointerup', () => { this.dragging = null; });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.nudgeBand(dy > 0 ? 1 : -1));
    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') this.nudgeBand(1);
      else if (e.key === '-' || e.key === '_') this.nudgeBand(-1);
      else if (this.phase === 'hypo' && (e.key === '1' || e.key === '2')) this.pickHypo(e.key === '1' ? 'line' : 'curve');
    });
    kb.on('keydown-ENTER', () => this.advance());
    kb.on('keydown-ESC', () => this.backToHub());

    this.cameras.main.fadeIn(350, 11, 22, 38);
    this.time.delayedCall(400, () => this.startStudy(0));
  }

  // ---- flow ----------------------------------------------------------------------------
  /** Level 2: noisier gauges and a snowplow pile in every study. */
  private get study() {
    const st = STUDIES[this.s];
    return this.lv2 ? { ...st, noise: st.noise * 1.7, plowGauge: st.plowGauge ?? 3 } : st;
  }

  private startStudy(s: number): void {
    const { height } = this.scale;
    this.s = s;
    this.readings = [];
    this.handles = [];
    this.future = [];
    this.shownFuture = 0;
    this.band = 4;
    for (const o of this.temp) o.destroy();
    this.temp = [];
    this.fog.setAlpha(1);
    this.meter.setVisible(false);
    this.button.setVisible(false);
    this.studyText.setText(`STUDY ${s + 1}/${STUDIES.length}`);
    this.redraw();

    const banner = this.add.text(BOARD.x + BOARD.w / 2, height / 2 - 40, `STUDY ${s + 1}`, { fontFamily: TITLE_FONT, fontSize: '24px', color: '#ffffff' })
      .setOrigin(0.5).setDepth(1100).setShadow(4, 4, C.night, 0, true, true).setScale(1.5);
    const sub = this.add.text(BOARD.x + BOARD.w / 2, height / 2, `Snow depth at ${this.study.place}`, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5).setDepth(1100).setShadow(2, 2, C.night, 0, true, true);
    sfx.countdown(false);
    this.tweens.add({ targets: banner, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.tweens.add({ targets: [banner, sub], alpha: 0, delay: 1300, duration: 250, onComplete: () => { banner.destroy(); sub.destroy(); } });
    this.say(QUAN_STORY.studies[s] ?? '', 1800);
    this.quan.setFrame(1);
    this.time.delayedCall(1000, () => this.quan.setFrame(0));
    this.time.delayedCall(1600, () => this.showHypotheses());
  }

  /** Step 1: two hypothesis cards over the chart. */
  private showHypotheses(): void {
    if (this.phase === 'over') return;
    this.phase = 'hypo';
    this.say(QUAN_STORY.hypothesis, 1600);
    this.setHint('1. HYPOTHESIS: what shape will the snow follow?');
    const cx = BOARD.x + BOARD.w / 2, cy = BOARD.y + BOARD.h / 2;
    const dim = this.add.rectangle(BOARD.x, BOARD.y, BOARD.w, BOARD.h, 0x0b1626, 0.45).setOrigin(0).setDepth(70);
    this.temp.push(dim);
    const cards: Phaser.GameObjects.Container[] = [];
    (['line', 'curve'] as const).forEach((m, i) => {
      const bg = this.add.rectangle(0, 0, 250, 190, 0xfdfbf4).setStrokeStyle(4, 0x2a5d9e);
      const title = this.add.text(0, -70, m === 'line' ? 'STEADY\nBUILD-UP' : 'STORM\nCURVE', { fontFamily: TITLE_FONT, fontSize: '16px', color: '#2a5d9e', align: 'center', lineSpacing: 6 }).setOrigin(0.5, 0);
      const g = this.add.graphics();
      g.lineStyle(2, 0x9db4d2).strokeRect(-80, -8, 160, 70);
      g.lineStyle(5, 0xd23b3b);
      if (m === 'line') g.lineBetween(-74, 56, 74, -2);
      else {
        g.beginPath();
        for (let t = 0; t <= 20; t++) { const x = -74 + t * 7.4, y = 56 - Math.sin((t / 20) * Math.PI * 0.95) * 58; if (t) g.lineTo(x, y); else g.moveTo(x, y); }
        g.strokePath();
      }
      const desc = this.add.text(0, 74, m === 'line' ? 'a straight line (2 handles)' : 'rises then falls (3 handles)', { fontFamily: FONT, fontSize: '15px', color: '#26304a', fontStyle: 'bold' }).setOrigin(0.5);
      const key = this.add.text(-112, -84, String(i + 1), { fontFamily: TITLE_FONT, fontSize: '16px', color: '#d23b3b' });
      const card = this.add.container(cx + (i ? 150 : -150), cy, [bg, title, g, desc, key]).setDepth(71).setScale(0.6).setAlpha(0);
      this.tweens.add({ targets: card, scale: 1, alpha: 1, delay: i * 90, duration: 220, ease: 'Back.easeOut' });
      bg.setInteractive({ useHandCursor: true })
        .on('pointerover', () => card.setScale(1.05))
        .on('pointerout', () => card.setScale(1))
        .on('pointerdown', () => this.pickHypo(m));
      cards.push(card);
      this.temp.push(card);
    });
  }

  private pickHypo(m: Model): void {
    if (this.phase !== 'hypo') return;
    this.hypo = m;
    sfx.flip();
    // fade out the hypothesis cards (the last two temp objects + the dim)
    for (const o of this.temp.splice(0)) this.tweens.add({ targets: o, alpha: 0, duration: 180, onComplete: () => o.destroy() });
    const tag = this.add.text(PLOT.x + 8, PLOT.y + 6, `H: ${m === 'line' ? 'STEADY BUILD-UP' : 'STORM CURVE'}`, { fontFamily: TITLE_FONT, fontSize: '8px', color: '#2a5d9e' }).setDepth(25);
    this.temp.push(tag);
    this.phase = 'gauge';
    this.say(QUAN_STORY.gauges, 1600);
    this.updateGaugeHint();
  }

  private updateGaugeHint(): void {
    this.setHint(`2. EXPERIMENT: click a day (Dec 1-14) to place a snow gauge. ${GAUGES - this.readings.length} left`);
  }

  private placeGauge(day: number): void {
    if (this.readings.some((r) => r.day === day)) return;
    const rd = read(this.study, day, this.readings.length, this.r);
    this.readings.push(rd);
    sfx.blockPlace(this.readings.length % 6);
    // a gauge pole drops in, then the reading pops out of it
    const x = dayX(day);
    const pole = this.add.rectangle(x, PLOT.y - 30, 6, 26, 0xd23b3b).setStrokeStyle(2, 0x0b1626).setDepth(26);
    this.tweens.add({
      targets: pole, y: PLOT.y + PLOT.h - 13, duration: 220, ease: 'Bounce.easeOut',
      onComplete: () => {
        const label = this.add.text(x, cmY(rd.cm) - 18, `${rd.cm}`, { fontFamily: TITLE_FONT, fontSize: '8px', color: '#26304a' }).setOrigin(0.5).setDepth(27);
        this.temp.push(label);
        this.redraw();
      },
    });
    this.temp.push(pole);
    this.updateGaugeHint();
    if (this.readings.length >= GAUGES) {
      this.phase = 'fit';
      this.time.delayedCall(450, () => this.startFit());
    }
  }

  /** Step 3: drag the model's handles through the dots. */
  private startFit(): void {
    if (this.phase === 'over') return;
    const mean = this.readings.reduce((s, r) => s + r.cm, 0) / this.readings.length;
    this.handles = HANDLE_DAYS[this.hypo].map(() => Math.round(mean));
    this.setHint('3. DATA: drag the white handles to fit. Click a dot to leave it out.');
    this.meter.setVisible(true);
    this.setButton('LOCK FIT');
    if (this.study.plowGauge !== undefined) this.say(QUAN_STORY.plowHint, 2600);
    else this.say(QUAN_STORY.fit, 1500);
    this.redraw();
  }

  /** Step 4: the model runs on through the fog; set the error band and publish. */
  private startForecast(): void {
    this.phase = 'forecast';
    this.meter.setVisible(false);
    sfx.flip();
    this.redraw();
    this.setButton('PUBLISH');
    this.say(this.hypo === 'curve' ? QUAN_STORY.forecastCurve : QUAN_STORY.forecast, 2200);
    this.redraw();
  }

  /** Step 5: the fog lifts, the real days come in, the elves review. */
  private publish(): void {
    this.phase = 'reveal';
    this.button.setVisible(false);
    this.setHint('5. PEER REVIEW: the fog lifts...');
    this.say(QUAN_STORY.reveal, 1600);
    for (let d = PAST + 1; d <= DAYS; d++) this.future.push({ day: d, cm: Math.round(Math.max(0, this.study.truth(d) + gauss(this.r) * this.study.noise) * 10) / 10 });
    this.tweens.add({ targets: this.fog, alpha: 0, duration: 600 });
    this.time.addEvent({
      delay: 160, repeat: this.future.length - 1, startAt: -400,
      callback: () => { this.shownFuture++; sfx.tick(); this.redraw(); if (this.shownFuture === this.future.length) this.time.delayedCall(1500, () => this.showReviews()); },
    });
  }

  private showReviews(): void {
    if (this.phase === 'over') return;
    const actual = this.future[this.future.length - 1].cm;
    const res = review(this.study, this.hypo, this.handles, this.readings, this.band, actual);
    this.results.push(res);

    // how far off: a bracket between the forecast and the real Dec 24
    const x = dayX(DAYS) + 18;
    const g = this.add.graphics().setDepth(28);
    g.lineStyle(2, res.inBand ? 0x2f9a52 : 0xd23b3b).lineBetween(x, cmY(res.forecast), x, cmY(actual));
    g.lineBetween(x - 4, cmY(res.forecast), x + 4, cmY(res.forecast)).lineBetween(x - 4, cmY(actual), x + 4, cmY(actual));
    const off = this.add.text(dayX(DAYS) - 6, Math.min(cmY(res.forecast), cmY(actual)) - 24, `off by ${res.error} cm`, { fontFamily: FONT, fontSize: '15px', color: res.inBand ? '#2f9a52' : '#d23b3b', fontStyle: 'bold' }).setOrigin(1, 0.5).setDepth(28);
    this.temp.push(g, off);

    // three reviewer cards slide up over the lower half of the board
    const panel = this.add.rectangle(BOARD.x, BOARD.y + BOARD.h - 138, BOARD.w, 138, 0x0b1626, 0.82).setOrigin(0).setDepth(80).setAlpha(0);
    this.tweens.add({ targets: panel, alpha: 1, duration: 200 });
    this.temp.push(panel);
    const cw = 214;
    res.reviews.forEach((rv, i) => {
      const v = VERDICT[rv.verdict];
      const bg = this.add.rectangle(0, 0, cw, 124, 0xfdfbf4).setStrokeStyle(3, v.color).setOrigin(0);
      const elf = this.add.sprite(10, 4, ELF_KEY, i).setOrigin(0).setScale(1.4);
      const who = this.add.text(50, 8, `${rv.who.replace('Elf ', '')}`, { fontFamily: FONT, fontSize: '14px', color: '#5a6680', fontStyle: 'bold' });
      const topic = this.add.text(50, 26, rv.topic.toUpperCase(), { fontFamily: TITLE_FONT, fontSize: '8px', color: '#26304a' });
      const note = this.add.text(10, 54, rv.note, { fontFamily: FONT, fontSize: '14px', color: '#26304a', wordWrap: { width: cw - 20 } });
      const pts = this.add.text(cw - 10, 116, `${rv.points >= 0 ? '+' : ''}${rv.points}`, { fontFamily: TITLE_FONT, fontSize: '8px', color: '#26304a' }).setOrigin(1, 1);
      const stamp = this.add.text(cw - 12, 30, v.label, { fontFamily: TITLE_FONT, fontSize: '8px', color: Phaser.Display.Color.IntegerToColor(v.color).rgba, backgroundColor: '#ffffff', padding: { x: 4, y: 4 } })
        .setOrigin(1, 0.5).setAngle(-10).setAlpha(0).setScale(2.5);
      const card = this.add.container(BOARD.x + 12 + i * (cw + 11), BOARD.y + BOARD.h - 131 + 40, [bg, elf, who, topic, note, pts, stamp]).setDepth(81).setAlpha(0);
      this.temp.push(card);
      this.tweens.add({ targets: card, alpha: 1, y: card.y - 40, delay: 150 + i * 450, duration: 220, ease: 'Back.easeOut' });
      this.time.delayedCall(450 + i * 450, () => {
        sfx.stamp(rv.verdict === 'accept' ? 5 : rv.verdict === 'minor' ? 3 : 0);
        this.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 140, ease: 'Quad.easeIn', onComplete: () => this.cameras.main.shake(70, 0.003) });
        this.addScore(Math.max(0, rv.points));
      });
    });

    this.time.delayedCall(150 + 3 * 450 + 300, () => {
      if (this.phase === 'over') return;
      const accepts = res.reviews.filter((r) => r.verdict === 'accept').length;
      const rejects = res.reviews.filter((r) => r.verdict === 'reject').length;
      const mood = rejects >= 2 ? 0 : accepts === 3 ? 3 : accepts >= 2 ? 2 : 1;
      this.say(Phaser.Utils.Array.GetRandom(QUAN_STORY.reviewed[mood]), 2200);
      this.quan.setFrame(mood >= 2 ? 2 : 1);
      this.time.delayedCall(1400, () => this.quan.setFrame(0));
      if (mood >= 2) sfx.good(); else if (mood === 0) sfx.bad();
      this.phase = 'reviewed';
      this.setHint(`Study ${this.s + 1} reviewed: +${res.points}`);
      this.setButton(this.s + 1 < STUDIES.length ? 'NEXT' : 'RESULTS');
    });
  }

  /** Enter / the action button. */
  private advance(): void {
    sfx.unlock();
    if (this.phase === 'fit') this.startForecast();
    else if (this.phase === 'forecast') this.publish();
    else if (this.phase === 'reviewed') {
      if (this.s + 1 < STUDIES.length) this.startStudy(this.s + 1);
      else this.finish();
    }
  }

  private finish(): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.button.setVisible(false);
    const { width, height } = this.scale;
    const isBest = saveBest(GAME_ID, this.score);
    const best = loadBest(GAME_ID);
    const rank = [...QUAN_STORY.ranks].reverse().find((r) => this.score >= r.min)!;
    sfx.fanfare();
    const pw = 640, ph = 340, x0 = width / 2 - pw / 2, y0 = height / 2 - ph / 2;
    this.add.rectangle(0, 0, width, height, 0x0b1626, 0.55).setOrigin(0).setDepth(1200);
    this.add.rectangle(x0, y0, pw, ph, 0x0b1626, 0.95).setOrigin(0).setStrokeStyle(3, 0xf2c14e).setDepth(1201);
    const txt = (x: number, y: number, s: string, size: number, color = '#ffffff', bold = true) =>
      this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', wordWrap: { width: pw - 190 } }).setDepth(1202);
    txt(x0 + 24, y0 + 24, 'PUBLISHED', 24).setFontFamily(TITLE_FONT).setFontStyle('normal');
    this.results.forEach((r, i) => {
      const y = y0 + 66 + i * 26;
      const acc = r.reviews.filter((v) => v.verdict === 'accept').length;
      txt(x0 + 24, y, `Study ${i + 1}`, 18, '#dbe9f7', false);
      txt(x0 + 120, y, `${acc}/3 accept`, 18, acc === 3 ? '#9be37a' : acc >= 1 ? '#f2c14e' : '#ff8f7a');
      txt(x0 + 250, y, `off ${r.error} cm   +${r.points}`, 18, '#dbe9f7', false);
    });
    txt(x0 + 24, y0 + 150, `Score: ${this.score}`, 24);
    txt(x0 + 24, y0 + 184, isBest ? 'NEW BEST!' : `Best: ${best}`, 20, isBest ? '#f2c14e' : '#dbe9f7');
    txt(x0 + 24, y0 + 212, `Rank: ${rank.title}`, 22, '#9be37a');
    this.add.rectangle(x0 + pw - 150, y0 + 24, 126, 126, 0x1e3a66).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(1202);
    this.add.image(x0 + pw - 148, y0 + 26, QUAN_PORTRAIT).setOrigin(0).setScale(5.1).setDepth(1203);
    txt(x0 + 24, y0 + 252, `${QUAN_STORY.name}: "${rank.line}"`, 16, '#ffffff', false).setWordWrapWidth(pw - 48);
    txt(x0 + 24, y0 + ph - 36, 'Enter: back to campus     R: new research', 16, '#f2c14e');
    this.quan.setFrame(2);
    openPackIfEarned(this, () => {
      const kb = this.input.keyboard!;
      kb.once('keydown-ENTER', () => this.backToHub());
      kb.once('keydown-R', () => this.scene.restart());
    });
  }

  private backToHub(): void {
    this.phase = 'over';
    this.input.removeAllListeners();
    this.input.keyboard!.removeAllListeners();
    this.cameras.main.fadeOut(300, 11, 22, 38);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(SCENES.hub));
  }

  // ---- input ---------------------------------------------------------------------------
  private handleAt(x: number, y: number): number | 'band' | null {
    if (this.phase === 'fit') {
      const i = HANDLE_DAYS[this.hypo].findIndex((d, k) => Math.hypot(x - dayX(d), y - cmY(this.handles[k])) < 18);
      return i >= 0 ? i : null;
    }
    if (this.phase === 'forecast') {
      const f = curveAt(this.hypo, this.handles, DAYS);
      const top = cmY(f + this.band), bot = cmY(f - this.band);
      if (Math.abs(x - dayX(DAYS)) < 24 && (Math.abs(y - top) < 16 || Math.abs(y - bot) < 16)) return 'band';
    }
    return null;
  }

  private pointerDown(p: Phaser.Input.Pointer): void {
    sfx.unlock();
    if (this.phase === 'gauge') {
      const d = xDay(p.x);
      if (p.y > PLOT.y - 10 && p.y < PLOT.y + PLOT.h + 20 && d >= 1 && d <= PAST) this.placeGauge(d);
      return;
    }
    const h = this.handleAt(p.x, p.y);
    if (h !== null) { this.dragging = h; this.pointerMove(p); return; }
    if (this.phase === 'fit') {
      const rd = this.readings.find((r) => Math.hypot(p.x - dayX(r.day), p.y - cmY(r.cm)) < 13);
      if (rd) {
        rd.excluded = !rd.excluded;
        sfx.blockErase();
        this.redraw();
      }
    }
  }

  private pointerMove(p: Phaser.Input.Pointer): void {
    if (this.phase === 'gauge') {
      const d = xDay(p.x);
      const ok = p.y > PLOT.y - 10 && p.y < PLOT.y + PLOT.h + 20 && d >= 1 && d <= PAST && !this.readings.some((r) => r.day === d);
      const nd = ok ? d : 0;
      if (nd !== this.hoverDay) { this.hoverDay = nd; this.redraw(); }
      return;
    }
    if (this.hoverDay) { this.hoverDay = 0; this.redraw(); }
    this.input.setDefaultCursor(this.dragging !== null || this.handleAt(p.x, p.y) !== null ? 'ns-resize' : 'default');
    if (this.dragging === null || !p.isDown) return;
    if (this.dragging === 'band') {
      const f = curveAt(this.hypo, this.handles, DAYS);
      const b = Math.round(Math.abs(yCm(p.y) - f));
      this.band = Phaser.Math.Clamp(b, BAND_MIN, BAND_MAX);
    } else {
      this.handles[this.dragging] = Math.round(yCm(p.y) * 2) / 2;
    }
    this.redraw();
  }

  private nudgeBand(dir: number): void {
    if (this.phase !== 'forecast') return;
    const b = Phaser.Math.Clamp(this.band + dir, BAND_MIN, BAND_MAX);
    if (b !== this.band) { this.band = b; sfx.tick(); this.redraw(); }
  }

  // ---- drawing -------------------------------------------------------------------------
  /** Everything that changes on the chart: hover column, dots, curve, residuals, handles, band, revealed days. */
  private redraw(): void {
    const g = this.plot.clear();
    if (this.phase === 'gauge' && this.hoverDay) {
      g.fillStyle(0xf2c14e, 0.25).fillRect(dayX(this.hoverDay) - 11, PLOT.y, 22, PLOT.h);
    }
    const hasCurve = this.handles.length > 0;
    const showFit = this.phase === 'fit';
    const f = (d: number) => curveAt(this.hypo, this.handles, d);

    // residual sticks (only while fitting)
    if (hasCurve && showFit) {
      for (const r of this.readings) {
        if (r.excluded) continue;
        g.lineStyle(3, 0xd23b3b, 0.75).lineBetween(dayX(r.day), cmY(r.cm), dayX(r.day), cmY(f(r.day)));
      }
    }
    if (hasCurve) {
      // the model over the data (solid) and on into the future (dashed)
      g.lineStyle(4, 0x2a5d9e);
      this.strokeCurve(g, f, 1, PAST, false);
      if (this.phase !== 'fit') {
        g.lineStyle(3, 0x2a5d9e, 0.9);
        this.strokeCurve(g, f, PAST, DAYS, true);
        // the error band at Dec 24
        const x = dayX(DAYS), fc = f(DAYS), top = cmY(fc + this.band), bot = cmY(fc - this.band);
        g.fillStyle(0xf2c14e, 0.28).fillRect(x - 14, top, 28, bot - top);
        g.lineStyle(3, 0xc8932a).strokeRect(x - 14, top, 28, bot - top);
        g.fillStyle(0x2a5d9e).fillCircle(x, cmY(fc), 6);
        if (this.phase === 'forecast') {
          for (const y of [top, bot]) { g.fillStyle(0xf2c14e).fillRoundedRect(x - 16, y - 6, 32, 12, 4); g.lineStyle(2, 0x0b1626).strokeRoundedRect(x - 16, y - 6, 32, 12, 4); }
        }
      }
    }
    // the readings
    for (const r of this.readings) {
      const x = dayX(r.day), y = cmY(r.cm);
      if (r.excluded) {
        g.lineStyle(3, 0x8a93a6).strokeCircle(x, y, 7);
        g.lineBetween(x - 6, y - 6, x + 6, y + 6);
      } else {
        g.fillStyle(0x0b1626).fillCircle(x, y, 8);
        g.fillStyle(0xffffff).fillCircle(x, y, 5);
      }
    }
    // the revealed future
    for (const fr of this.future.slice(0, this.shownFuture)) {
      const x = dayX(fr.day), y = cmY(fr.cm), last = fr.day === DAYS;
      g.fillStyle(0x0b1626).fillCircle(x, y, last ? 10 : 7);
      g.fillStyle(last ? 0xf2c14e : 0x9fd6f2).fillCircle(x, y, last ? 7 : 4);
    }
    // handles
    if (hasCurve && showFit) {
      HANDLE_DAYS[this.hypo].forEach((d, i) => {
        const x = dayX(d), y = cmY(this.handles[i]);
        g.fillStyle(0x0b1626).fillCircle(x, y, 12);
        g.fillStyle(0xffffff).fillCircle(x, y, 9);
        g.fillStyle(0x2a5d9e).fillTriangle(x - 4, y - 2, x + 4, y - 2, x, y - 7).fillTriangle(x - 4, y + 2, x + 4, y + 2, x, y + 7);
      });
      const fit = fitPct(this.hypo, this.handles, this.readings);
      this.meterBar.setSize(146 * (fit / 100), 12).setFillStyle(fit >= 85 ? 0x2ecc71 : fit >= 60 ? 0xf1c40f : 0xd23b3b);
      this.meterText.setText(`FIT ${fit}%`);
    }
    if (this.phase === 'forecast') {
      const fc = Math.round(f(DAYS) * 10) / 10;
      this.setHint(`4. CONCLUSION: Dec 24 = ${fc} ± ${this.band} cm\nGold handles or +/- set the band`);
    }
  }

  private strokeCurve(g: Phaser.GameObjects.Graphics, f: (d: number) => number, d0: number, d1: number, dashed: boolean): void {
    const steps = Math.ceil((d1 - d0) * 4);
    let prev: [number, number] | null = null;
    for (let i = 0; i <= steps; i++) {
      const d = d0 + ((d1 - d0) * i) / steps;
      const pt: [number, number] = [dayX(d), cmY(f(d))];
      if (prev && (!dashed || i % 2 === 0)) g.lineBetween(prev[0], prev[1], pt[0], pt[1]);
      prev = pt;
    }
  }

  private setHint(s: string): void { this.hint.setText(s); }
  private setButton(label: string): void {
    this.buttonLabel.setText(label);
    this.button.setVisible(true).setScale(0.8);
    this.tweens.add({ targets: this.button, scale: 1, duration: 140, ease: 'Back.easeOut' });
  }

  private addScore(n: number): void {
    this.score += n;
    this.scoreText.setText(String(this.score));
    this.tweens.killTweensOf(this.scoreText);
    this.scoreText.setScale(1.25);
    this.tweens.add({ targets: this.scoreText, scale: 1, duration: 140 });
  }

  private say(text: string, ms = 1200): void {
    this.bubbleText.setText(text);
    const bg = this.bubble.list[0] as Phaser.GameObjects.Rectangle;
    bg.setSize(Math.max(80, this.bubbleText.width + 24), this.bubbleText.height + 16);
    bg.setOrigin(0.5);
    (this.bubble.list[1] as Phaser.GameObjects.Triangle).setY(bg.height / 2 + 4);
    this.tweens.killTweensOf(this.bubble);
    this.bubble.setAlpha(1).setScale(0.85);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.bubble, alpha: 0, delay: ms, duration: 250 });
  }

  // ---- scenery -------------------------------------------------------------------------
  /** A snowy afternoon in front of the S block: glass curtain wall, the big red S, Quan's weather station. */
  private drawBackdrop(): void {
    const { width, height } = this.scale;
    const g = this.add.graphics().setDepth(0);
    [0x8fc1e8, 0x9ccbec, 0xaad3ef, 0xb8dbf2].forEach((c, i) => g.fillStyle(c).fillRect(0, i * 18, width, 18));
    // the S block: pale stone frame round a glass curtain wall
    const top = 60;
    g.fillStyle(0xe9e4da).fillRect(0, top, width, GROUND - top);
    g.fillStyle(0xf3f6fb).fillRect(0, top - 6, width, 6);
    g.fillStyle(0x3e5a7a).fillRect(0, top + 14, width, GROUND - top - 40);
    for (let x = 0; x < width; x += 40) {
      g.fillStyle(0x5f86ad).fillRect(x + 4, top + 18, 32, GROUND - top - 48);
      g.fillStyle(0x8fb2d4).fillRect(x + 8, top + 22, 4, GROUND - top - 60);
      g.fillStyle(0xd9d0c1).fillRect(x, top + 14, 4, GROUND - top - 40);
    }
    for (let y = top + 80; y < GROUND - 30; y += 70) g.fillStyle(0xd9d0c1).fillRect(0, y, width, 4);
    g.fillStyle(0xd3cbbd).fillRect(0, GROUND - 26, width, 26);
    // the big red S over the door behind Quan, and the door itself
    const dx = QUAN.x - 10;
    g.fillStyle(0xe9e4da).fillRect(dx - 70, top + 14, 140, GROUND - top - 40);
    g.fillStyle(0x6fa3d6).fillRect(dx - 46, GROUND - 150, 92, 124);
    g.fillStyle(0x4b7fb5).fillRect(dx - 2, GROUND - 150, 4, 124);
    this.add.text(dx, top + 50, 'S', { fontFamily: TITLE_FONT, fontSize: '40px', color: '#c0392b' }).setOrigin(0.5).setDepth(1);
    // garland over the door
    for (let i = 0; i <= 12; i++) {
      const x = dx - 72 + i * 12, y = top + 92 + Math.sin((i / 12) * Math.PI) * 10;
      g.fillStyle(0x1f6b3a).fillCircle(x, y, 6);
      g.fillStyle([0xd23b3b, 0xf2c14e, 0x4fbf6b, 0x5ab3e8][i % 4]).fillCircle(x, y + 5, 2.5);
    }
    // snowy ground
    g.fillStyle(0xe8f1fb).fillRect(0, GROUND, width, height - GROUND);
    g.fillStyle(0xd1e0f0);
    const rnd = new Phaser.Math.RandomDataGenerator(['snow-forecast']);
    for (let i = 0; i < 24; i++) g.fillRect(rnd.between(720, width) & ~3, rnd.between(GROUND + 8, height - 8) & ~3, rnd.between(2, 6) * 4, 4);
    // Quan's weather station: a pole with a spinning cup anemometer and a snow gauge
    const wx = width - 44;
    g.fillStyle(0x8a93a6).fillRect(wx - 2, GROUND - 150, 5, 154);
    g.fillStyle(0xffffff).fillRect(wx - 14, GROUND - 70, 28, 40);
    g.lineStyle(2, 0x0b1626).strokeRect(wx - 14, GROUND - 70, 28, 40);
    for (let i = 0; i < 4; i++) g.fillStyle(0x2a5d9e).fillRect(wx - 10, GROUND - 64 + i * 9, 8, 2);
    const cups = this.add.graphics({ x: wx, y: GROUND - 152 }).setDepth(2);
    cups.lineStyle(2, 0x5e6873).lineBetween(-16, 0, 16, 0).lineBetween(0, -6, 0, 6);
    cups.fillStyle(0xd23b3b).fillCircle(-16, 0, 4).fillCircle(16, 0, 4);
    this.tweens.add({ targets: cups, scaleX: -1, yoyo: true, repeat: -1, duration: 420 });

    this.add.particles(0, -10, 'snowflake', {
      x: { min: 0, max: width }, lifespan: 7000, speedY: { min: 20, max: 45 }, speedX: { min: -10, max: 10 },
      scale: { min: 1, max: 2.5 }, alpha: { min: 0.5, max: 0.9 }, frequency: 160,
    }).setDepth(45);
  }

  /** The whiteboard with the chart axes, day labels and the fog over the future. */
  private drawBoard(): void {
    const g = this.add.graphics().setDepth(10);
    g.fillStyle(0x0b1626, 0.3).fillRect(BOARD.x + 6, BOARD.y + 6, BOARD.w, BOARD.h);
    g.fillStyle(0x8a93a6).fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12);
    g.fillStyle(0xfdfdfa).fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
    // grid
    for (let cm = 0; cm <= Y_MAX; cm += 5) {
      g.lineStyle(1, 0xc9d6ea, cm % 10 === 0 ? 1 : 0.5).lineBetween(PLOT.x, cmY(cm), PLOT.x + PLOT.w, cmY(cm));
      if (cm % 10 === 0) this.add.text(PLOT.x - 10, cmY(cm), String(cm), { fontFamily: TITLE_FONT, fontSize: '8px', color: '#5a6680' }).setOrigin(1, 0.5).setDepth(11);
    }
    for (let d = 1; d <= DAYS; d++) {
      g.lineStyle(1, 0xc9d6ea, 0.5).lineBetween(dayX(d), PLOT.y, dayX(d), PLOT.y + PLOT.h);
      if (d === 1 || d % 2 === 0 || d === DAYS) this.add.text(dayX(d), PLOT.y + PLOT.h + 10, String(d), { fontFamily: TITLE_FONT, fontSize: '8px', color: d === DAYS ? '#c0392b' : '#5a6680' }).setOrigin(0.5, 0).setDepth(11);
    }
    g.lineStyle(3, 0x26304a).lineBetween(PLOT.x, PLOT.y, PLOT.x, PLOT.y + PLOT.h).lineBetween(PLOT.x, PLOT.y + PLOT.h, PLOT.x + PLOT.w + 10, PLOT.y + PLOT.h);
    this.add.text(PLOT.x - 46, PLOT.y - 22, 'SNOW (cm)', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#26304a' }).setDepth(11);
    this.add.text(PLOT.x + PLOT.w / 2, PLOT.y + PLOT.h + 26, 'DECEMBER', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#26304a' }).setOrigin(0.5, 0).setDepth(11);
    this.add.text(dayX(DAYS), PLOT.y - 22, 'XMAS EVE', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#c0392b' }).setOrigin(0.7, 0).setDepth(11);
    this.add.text(PLOT.x + PLOT.w / 2 - 150, BOARD.y + 8, "QUAN'S SNOW FORECAST", { fontFamily: TITLE_FONT, fontSize: '8px', color: '#2a5d9e' }).setDepth(11);

    // fog over days 15-24 (the future)
    const fw = PLOT.x + PLOT.w + 22 - FOG_X;
    const fogBg = this.add.rectangle(0, 0, fw, PLOT.h + 6, 0xc6d6ea, 0.82).setOrigin(0);
    const puffs = this.add.graphics();
    puffs.fillStyle(0xe4edf8, 0.9);
    for (let i = 0; i < 9; i++) puffs.fillCircle(10 + (i % 3) * (fw / 3) + 30, 40 + Math.floor(i / 3) * 90, 26 + (i % 2) * 10);
    const label = this.add.text(fw / 2, PLOT.h / 2, 'THE FUTURE\n(foggy)', { fontFamily: TITLE_FONT, fontSize: '8px', color: '#5a6680', align: 'center', lineSpacing: 6 }).setOrigin(0.5);
    this.fog = this.add.container(FOG_X, PLOT.y - 3, [fogBg, puffs, label]).setDepth(15);
  }
}
