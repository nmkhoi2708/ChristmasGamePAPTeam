/**
 * Rope physics for Chi Anh's gift drop puzzle. Pure TypeScript (no Phaser) so the level
 * solver script can run it in Node: Verlet points + one-sided distance links (ropes go slack,
 * never push). Fixed step of 1/60 s; call step() once per tick.
 */
export interface Vec { x: number; y: number }

export interface LevelDef {
  name: string;
  /** Where the gift starts. */
  gift: Vec;
  /** Rope anchors tied to the gift at the start. len = rope length (default: straight distance). */
  ropes: { x: number; y: number; len?: number }[];
  /** Holly hooks: when the gift comes within r, a new rope snaps on from the hook. */
  hooks?: { x: number; y: number; r: number }[];
  /** Balloons: touch one and it lifts the gift; tap to pop. */
  balloons?: Vec[];
  /** Bouncy pillows: centre, width, angle in degrees (0 = flat). */
  pillows?: { x: number; y: number; w: number; angle: number }[];
  /** Icicle rows hanging from y (or pointing up if up=true): touching one breaks the gift. */
  icicles?: { x: number; y: number; w: number; up?: boolean }[];
  /** Exactly three snowflakes. */
  flakes: Vec[];
  /** Centre of the stocking's opening. */
  stocking: Vec;
  /** Short tip shown at the start of the level (first time a mechanic appears). */
  hint?: string;
}

export const W = 960;
export const H = 540;
export const GIFT_R = 17;
export const FLAKE_R = 15;
export const BALLOON_R = 26;
export const ICICLE_H = 26;
const SEG = 16; // rope segment length
const GRAV = 0.36; // px / tick^2
const DAMP = 0.996;
const ITER = 18;
const GIFT_INV = 0.08; // the gift is much heavier than a rope bead
const BALLOON_LIFT = -0.62; // gravity multiplier while a balloon holds the gift

export interface Pt { x: number; y: number; px: number; py: number; inv: number }
export interface Link { a: number; b: number; len: number; rope: number; k: number }

export type SimEvent =
  | { type: 'flake'; i: number }
  | { type: 'hook'; i: number }
  | { type: 'balloon'; i: number }
  | { type: 'pop'; i: number }
  | { type: 'bounce'; i: number }
  | { type: 'cut'; rope: number }
  | { type: 'win' }
  | { type: 'lose'; why: 'fell' | 'icicle' };

export class RopeSim {
  pts: Pt[] = [];
  links: Link[] = [];
  /** rope id -> anchor point index */
  ropeAnchor: number[] = [];
  /** rope id -> how many links it was made of */
  ropeLinks: number[] = [];
  flakes: boolean[];
  hooksUsed: boolean[];
  balloonState: ('idle' | 'held' | 'popped')[];
  state: 'play' | 'won' | 'lost' = 'play';
  tick = 0;
  events: SimEvent[] = [];

  constructor(readonly lv: LevelDef) {
    this.pts.push({ x: lv.gift.x, y: lv.gift.y, px: lv.gift.x, py: lv.gift.y, inv: GIFT_INV });
    for (const r of lv.ropes) this.addRope(r.x, r.y, r.len);
    this.flakes = lv.flakes.map(() => false);
    this.hooksUsed = (lv.hooks ?? []).map(() => false);
    this.balloonState = (lv.balloons ?? []).map(() => 'idle');
  }

  get gift(): Pt {
    return this.pts[0];
  }
  get flakeCount(): number {
    return this.flakes.filter(Boolean).length;
  }
  /** Index of the balloon currently lifting the gift, or -1. */
  get heldBalloon(): number {
    return this.balloonState.indexOf('held');
  }

  private addRope(ax: number, ay: number, len?: number): number {
    const g = this.gift;
    const dist = Math.hypot(g.x - ax, g.y - ay);
    const L = Math.max(len ?? dist, 1);
    const n = Math.max(2, Math.ceil(L / SEG));
    const rope = this.ropeAnchor.length;
    const first = this.pts.length;
    for (let i = 0; i < n; i++) {
      // beads laid out on the straight line; a longer rope just starts slack and sags
      const t = i / n;
      const x = ax + (g.x - ax) * t, y = ay + (g.y - ay) * t;
      this.pts.push({ x, y, px: x, py: y, inv: i === 0 ? 0 : 1 });
    }
    this.ropeAnchor.push(first);
    this.ropeLinks.push(n);
    for (let i = 0; i < n; i++) {
      const a = first + i, b = i === n - 1 ? 0 : first + i + 1;
      this.links.push({ a, b, len: L / n, rope, k: i });
    }
    return rope;
  }

  /**
   * Cuts every rope crossed by the swipe segment. The anchor side keeps hanging; the piece
   * between the cut and the gift is dropped (and reported in `cutBits` so it can fade out),
   * so a dangling tail never drags the gift around.
   */
  cut(ax: number, ay: number, bx: number, by: number): number {
    if (this.state !== 'play') return 0;
    const at = new Map<number, number>(); // rope -> lowest cut link index
    for (const l of this.links) {
      const p = this.pts[l.a], q = this.pts[l.b];
      if (segX(ax, ay, bx, by, p.x, p.y, q.x, q.y)) at.set(l.rope, Math.min(at.get(l.rope) ?? 1e9, l.k));
    }
    for (const [rope, k] of at) this.cutAt(rope, k);
    return at.size;
  }

  /** Solver helper: cuts rope `rope` right at its anchor. */
  cutRope(rope: number): boolean {
    if (this.state !== 'play' || !this.links.some((l) => l.rope === rope)) return false;
    this.cutAt(rope, 0);
    return true;
  }

  /** Segments removed by cuts since the renderer last cleared this list. */
  cutBits: [number, number, number, number][] = [];

  private cutAt(rope: number, k: number): void {
    this.links = this.links.filter((l) => {
      if (l.rope !== rope || l.k < k) return true;
      const p = this.pts[l.a], q = this.pts[l.b];
      this.cutBits.push([p.x, p.y, q.x, q.y]);
      return false;
    });
    this.events.push({ type: 'cut', rope });
  }

  /** Ropes that still connect an anchor to the gift. */
  attachedRopes(): number[] {
    const count = this.ropeLinks.map(() => 0);
    for (const l of this.links) count[l.rope]++;
    return this.ropeLinks.flatMap((n, r) => (count[r] === n ? [r] : []));
  }

  /** Pops the balloon under (x, y), or the held one if no position is given. */
  pop(x?: number, y?: number): boolean {
    if (this.state !== 'play') return false;
    const bs = this.lv.balloons ?? [];
    for (let i = 0; i < bs.length; i++) {
      if (this.balloonState[i] === 'popped') continue;
      const p = this.balloonPos(i);
      if (x === undefined || y === undefined ? this.balloonState[i] === 'held' : Math.hypot(x - p.x, y - p.y) < BALLOON_R + 14) {
        this.balloonState[i] = 'popped';
        this.events.push({ type: 'pop', i });
        return true;
      }
    }
    return false;
  }
  balloonPos(i: number): Vec {
    if (this.balloonState[i] === 'held') return { x: this.gift.x, y: this.gift.y - GIFT_R - BALLOON_R + 6 };
    return this.lv.balloons![i];
  }

  step(): void {
    if (this.state !== 'play') return;
    this.tick++;
    const held = this.heldBalloon >= 0;
    for (let i = 0; i < this.pts.length; i++) {
      const p = this.pts[i];
      if (p.inv === 0) continue;
      let vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP;
      if (i === 0 && held) { vx *= 0.97; vy *= 0.97; } // the balloon drifts, it doesn't rocket
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + GRAV * (i === 0 && held ? BALLOON_LIFT : 1);
    }
    for (let it = 0; it < ITER; it++) {
      for (const l of this.links) {
        const a = this.pts[l.a], b = this.pts[l.b];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d <= l.len || d === 0) continue; // slack rope doesn't push
        const w = a.inv + b.inv;
        if (w === 0) continue;
        const k = (d - l.len) / d / w;
        a.x += dx * k * a.inv; a.y += dy * k * a.inv;
        b.x -= dx * k * b.inv; b.y -= dy * k * b.inv;
      }
    }
    this.collide();
  }

  private collide(): void {
    const g = this.gift;
    const lv = this.lv;
    (lv.pillows ?? []).forEach((pl, i) => {
      const [x1, y1, x2, y2] = pillowEnds(pl);
      const c = closest(g.x, g.y, x1, y1, x2, y2);
      const dx = g.x - c.x, dy = g.y - c.y, d = Math.hypot(dx, dy);
      const R = GIFT_R + 7;
      if (d >= R || d === 0) return;
      const nx = dx / d, ny = dy / d;
      let vx = g.x - g.px, vy = g.y - g.py;
      const vn = vx * nx + vy * ny;
      g.x += nx * (R - d); g.y += ny * (R - d);
      if (vn < 0) {
        // springy: bounce back out a little harder than it came in, with a minimum kick
        const out = Math.max(-vn * 1.05, 7);
        vx -= vn * nx; vy -= vn * ny;
        vx += nx * out; vy += ny * out;
        this.events.push({ type: 'bounce', i });
      }
      g.px = g.x - vx; g.py = g.y - vy;
    });
    for (const ic of lv.icicles ?? []) {
      const top = ic.up ? ic.y - ICICLE_H : ic.y, bot = ic.up ? ic.y : ic.y + ICICLE_H;
      const cx = Math.max(ic.x, Math.min(g.x, ic.x + ic.w)), cy = Math.max(top, Math.min(g.y, bot));
      if (Math.hypot(g.x - cx, g.y - cy) < GIFT_R - 3) return this.end('lose', 'icicle');
    }
    (lv.hooks ?? []).forEach((h, i) => {
      if (this.hooksUsed[i] || Math.hypot(g.x - h.x, g.y - h.y) > h.r) return;
      this.hooksUsed[i] = true;
      this.addRope(h.x, h.y);
      this.events.push({ type: 'hook', i });
    });
    (lv.balloons ?? []).forEach((b, i) => {
      if (this.balloonState[i] !== 'idle' || this.heldBalloon >= 0) return;
      if (Math.hypot(g.x - b.x, g.y - b.y) > GIFT_R + BALLOON_R - 4) return;
      this.balloonState[i] = 'held';
      // soak up most of the speed as the balloon catches it
      g.px = g.x - (g.x - g.px) * 0.25; g.py = g.y - (g.y - g.py) * 0.25;
      this.events.push({ type: 'balloon', i });
    });
    lv.flakes.forEach((f, i) => {
      if (!this.flakes[i] && Math.hypot(g.x - f.x, g.y - f.y) < GIFT_R + FLAKE_R) {
        this.flakes[i] = true;
        this.events.push({ type: 'flake', i });
      }
    });
    const s = lv.stocking;
    if (Math.abs(g.x - s.x) < 42 && g.y > s.y - 20 && g.y < s.y + 26 && g.y - g.py > -2) return this.end('win');
    if (g.y > H + 60 || g.y < -120 || g.x < -60 || g.x > W + 60) this.end('lose', 'fell');
  }

  private end(r: 'win' | 'lose', why: 'fell' | 'icicle' = 'fell'): void {
    this.state = r === 'win' ? 'won' : 'lost';
    this.events.push(r === 'win' ? { type: 'win' } : { type: 'lose', why });
  }
}

export function pillowEnds(pl: { x: number; y: number; w: number; angle: number }): [number, number, number, number] {
  const a = (pl.angle * Math.PI) / 180, hx = (Math.cos(a) * pl.w) / 2, hy = (Math.sin(a) * pl.w) / 2;
  return [pl.x - hx, pl.y - hy, pl.x + hx, pl.y + hy];
}

function closest(px: number, py: number, x1: number, y1: number, x2: number, y2: number): Vec {
  const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
  const t = L === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L));
  return { x: x1 + dx * t, y: y1 + dy * t };
}

/** Do segments AB and CD cross? */
function segX(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = o(cx, cy, dx, dy, ax, ay), d2 = o(cx, cy, dx, dy, bx, by);
  const d3 = o(ax, ay, bx, by, cx, cy), d4 = o(ax, ay, bx, by, dx, dy);
  // touching counts (a swipe point landing exactly on a rope still cuts it); parallel overlap doesn't
  if (d1 === 0 && d2 === 0) return false;
  return d1 * d2 <= 0 && d3 * d4 <= 0;
}
