import Phaser from 'phaser';
import type { HubScene } from './HubScene';
import { FONT, SCENES, TITLE_FONT } from './keys';
import { QUIZ, QUIZ_PASS } from '../story/zeref';
import { sfx } from '../audio/sfx';

/**
 * Zeref's last tutor session (epic 4), on the Auditorium steps: the freshmen turn the tables and quiz him on
 * the campus facts from the hidden spots. Overlay over the campus; 1/2/3 or click to answer, Esc to leave.
 */
export class TutorQuizScene extends Phaser.Scene {
  private hub!: HubScene;
  private idx = 0;
  private right = 0;
  private locked = false;
  private layer!: Phaser.GameObjects.Container;

  constructor() {
    super(SCENES.quiz);
  }

  init(data: { hub: HubScene }): void {
    this.hub = data.hub;
    this.idx = 0;
    this.right = 0;
    this.locked = false;
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x0b1626, 0.8).setOrigin(0).setInteractive();
    this.add.text(width / 2, 50, "ZEREF'S LAST TUTOR SESSION", { fontFamily: TITLE_FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5);
    this.add.text(width / 2, 78, `The freshmen ask the questions this time. Get ${QUIZ_PASS} of ${QUIZ.length} right.  [Esc] leave`, { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' }).setOrigin(0.5);
    this.layer = this.add.container(0, 0);
    const kb = this.input.keyboard!;
    ['ONE', 'TWO', 'THREE'].forEach((k, i) => kb.on(`keydown-${k}`, () => this.answer(i)));
    kb.on('keydown-ESC', () => this.leave(false));
    this.showQuestion();
  }

  private showQuestion(): void {
    this.layer.removeAll(true);
    const { width } = this.scale;
    const q = QUIZ[this.idx];
    this.layer.add(this.add.text(width / 2, 140, `Question ${this.idx + 1}/${QUIZ.length}`, { fontFamily: FONT, fontSize: '16px', color: '#f2c14e' }).setOrigin(0.5));
    this.layer.add(this.add.text(width / 2, 180, q.q, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', align: 'center', wordWrap: { width: 760 } }).setOrigin(0.5));
    q.options.forEach((opt, i) => {
      const y = 260 + i * 64;
      const r = this.add.rectangle(width / 2, y, 460, 48, 0x1e3a66).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
      r.on('pointerdown', () => this.answer(i));
      r.setData('i', i);
      this.layer.add(r);
      this.layer.add(this.add.text(width / 2, y, `[${i + 1}] ${opt}`, { fontFamily: FONT, fontSize: '20px', color: '#ffffff' }).setOrigin(0.5));
    });
    this.locked = false;
  }

  private answer(i: number): void {
    if (this.locked || this.idx >= QUIZ.length) return;
    this.locked = true;
    const q = QUIZ[this.idx];
    const ok = i === q.answer;
    if (ok) { this.right++; sfx.good(); } else sfx.wrong();
    for (const o of this.layer.list) {
      if (!(o instanceof Phaser.GameObjects.Rectangle) || o.getData('i') === undefined) continue;
      const k = o.getData('i') as number;
      if (k === q.answer) o.setFillStyle(0x2f8f4e);
      else if (k === i) o.setFillStyle(0x9e2a2a);
    }
    this.time.delayedCall(900, () => {
      this.idx++;
      if (this.idx < QUIZ.length) this.showQuestion();
      else this.showResult();
    });
  }

  private showResult(): void {
    this.layer.removeAll(true);
    const { width } = this.scale;
    const passed = this.right >= QUIZ_PASS;
    if (passed) sfx.fanfare();
    this.layer.add(this.add.text(width / 2, 220, `${this.right}/${QUIZ.length}`, { fontFamily: TITLE_FONT, fontSize: '40px', color: passed ? '#7fd18b' : '#ff6a5c' }).setOrigin(0.5));
    this.layer.add(this.add.text(width / 2, 290, passed ? 'Still top of the class.' : 'Have a look around campus and come back.', { fontFamily: FONT, fontSize: '22px', color: '#ffffff' }).setOrigin(0.5));
    this.layer.add(this.add.text(width / 2, 340, '[E] continue', { fontFamily: FONT, fontSize: '16px', color: '#dbe9f7' }).setOrigin(0.5));
    const go = () => this.leave(passed);
    this.time.delayedCall(500, () => {
      const kb = this.input.keyboard!;
      for (const k of ['E', 'SPACE', 'ENTER']) kb.once(`keydown-${k}`, go);
      this.input.once('pointerdown', go);
    });
  }

  private leave(passed: boolean): void {
    if (!this.scene.isActive()) return;
    this.scene.stop();
    this.hub.closeQuiz(passed);
  }
}
