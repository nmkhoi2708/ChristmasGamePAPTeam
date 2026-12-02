import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';

/** Postcard art size (shown at 2x in the game). */
export const CARD_W = 96;
export const CARD_H = 64;
export const cardKey = (id: string) => `postcard-${id}`;

/**
 * Tiny crisp-pixel painter: every shape fills whole pixels (no canvas anti-aliasing),
 * so the cards stay sharp when scaled up.
 */
class Painter {
  constructor(private c: CanvasRenderingContext2D, private seed = 1) {}
  rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  r(x: number, y: number, w: number, h: number, col: string): void { this.c.fillStyle = col; this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  p(x: number, y: number, col: string): void { this.r(x, y, 1, 1, col); }
  /** Horizontal bands from top to `bottom`. */
  sky(cols: string[], bottom = CARD_H): void { const h = bottom / cols.length; cols.forEach((col, i) => this.r(0, Math.floor(i * h), CARD_W, Math.ceil(h) + 1, col)); }
  /** Filled triangle by scanline. */
  tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, col: string): void {
    const minY = Math.floor(Math.min(y1, y2, y3)), maxY = Math.ceil(Math.max(y1, y2, y3));
    const e = [[x1, y1, x2, y2], [x2, y2, x3, y3], [x3, y3, x1, y1]];
    for (let y = minY; y < maxY; y++) {
      const yc = y + 0.5, xs: number[] = [];
      for (const [ax, ay, bx, by] of e) if ((ay > yc) !== (by > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      if (xs.length < 2) continue;
      const a = Math.round(Math.min(...xs)), b = Math.round(Math.max(...xs));
      if (b > a) this.r(a, y, b - a, 1, col);
    }
  }
  circ(cx: number, cy: number, rad: number, col: string): void {
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rad * rad) this.p(x, y, col);
    }
  }
  /** Ellipse (filled). */
  oval(cx: number, cy: number, rx: number, ry: number, col: string): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.p(x, y, col);
    }
  }
  stars(n: number, maxY: number, col = '#ffffff'): void { for (let i = 0; i < n; i++) this.p(this.rnd() * CARD_W, this.rnd() * maxY, col); }
  snowfall(n: number, col = '#ffffff'): void { for (let i = 0; i < n; i++) this.p(this.rnd() * CARD_W, this.rnd() * CARD_H, col); }
  /** A row of coloured bulbs along a sagging wire. */
  lights(x1: number, y1: number, x2: number, sag: number, every = 3): void {
    const cols = ['#ff5a5a', '#ffd84a', '#6fe08a', '#6fc3ff'];
    for (let x = x1, i = 0; x <= x2; x++) {
      const t = (x - x1) / Math.max(1, x2 - x1);
      const y = Math.round(y1 + Math.sin(t * Math.PI) * sag);
      this.p(x, y, '#2b1b3d');
      if ((x - x1) % every === 0) this.p(x, y + 1, cols[i++ % cols.length]);
    }
  }
  /** A pine with snow on its tiers; optional lights and star. */
  pine(cx: number, base: number, h: number, w: number, opts: { lights?: boolean; star?: boolean; snow?: boolean; col?: [string, string] } = {}): void {
    const [g1, g2] = opts.col ?? ['#2f8f4e', '#1f6b3a'];
    this.r(cx - 1, base - 3, 2, 3, '#6b4329');
    const tiers = 3;
    for (let t = 0; t < tiers; t++) {
      const top = base - 3 - h + (t * h) / tiers * 0.85;
      const bot = base - 3 - ((tiers - 1 - t) * h) / tiers * 0.35;
      const half = (w / 2) * (0.55 + (t / (tiers - 1)) * 0.45);
      this.tri(cx - half, bot, cx + half, bot, cx, top, g1);
      this.tri(cx, bot, cx + half, bot, cx, top, g2);
      if (opts.snow) this.tri(cx - 2, top + 3, cx + 2, top + 3, cx, top, '#f4f8ff');
    }
    if (opts.lights) {
      const cols = ['#ff5a5a', '#ffd84a', '#6fc3ff', '#ffffff'];
      for (let i = 0; i < h * w * 0.12; i++) {
        const y = base - 4 - this.rnd() * (h - 3);
        const span = ((base - 3 - y) / h) * (w / 2) * 0.9;
        this.p(cx + (this.rnd() * 2 - 1) * span, y, cols[i % cols.length]);
      }
    }
    if (opts.star) { const ty = base - 3 - h; this.p(cx, ty - 1, '#ffe27a'); this.r(cx - 1, ty, 3, 1, '#ffe27a'); this.p(cx, ty + 1, '#ffe27a'); this.p(cx, ty, '#ffffff'); }
  }
  /** Five-point star outline-ish filled. */
  star5(cx: number, cy: number, R: number, col: string, inner = 0.45): void {
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * inner : R;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    for (let i = 0; i < 10; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 10]; this.tri(cx, cy, ax, ay, bx, by, col); }
  }
  /** Windows grid lit at random. */
  windows(x: number, y: number, w: number, h: number, lit: string, dark: string, gx = 3, gy = 3): void {
    for (let j = y + 1; j < y + h - 1; j += gy) for (let i = x + 1; i < x + w - 1; i += gx) this.p(i, j, this.rnd() < 0.6 ? lit : dark);
  }
  aurora(y: number, cols: string[], amp = 4): void {
    for (let x = 0; x < CARD_W; x++) {
      const yy = y + Math.sin(x / 9) * amp + Math.sin(x / 4.3) * 1.5;
      cols.forEach((col, i) => this.r(x, yy + i * 2, 1, 2, col));
    }
  }
}

type Art = (p: Painter) => void;

const ART: Record<string, Art> = {
  rovaniemi: (p) => {
    p.sky(['#0e1a3a', '#13244a', '#1a2f5c', '#22406e', '#2c5282']);
    p.stars(30, 30);
    p.aurora(10, ['#2ee59d55', '#4ff0b0', '#2ec48a', '#1f8f6a88'], 5);
    p.r(0, 44, CARD_W, 20, '#e8f1fb'); p.r(0, 44, CARD_W, 1, '#ffffff');
    // the Arctic Circle line across the snow
    for (let x = 0; x < CARD_W; x += 4) p.r(x, 55, 2, 1, '#5aa6e8');
    // log cabins
    for (const [x, w] of [[12, 22], [58, 26]] as const) {
      p.r(x, 34, w, 12, '#8a5a3b'); for (let y = 36; y < 46; y += 3) p.r(x, y, w, 1, '#6b4329');
      p.tri(x - 3, 35, x + w + 3, 35, x + w / 2, 25, '#f4f8ff'); p.tri(x - 1, 35, x + w + 1, 35, x + w / 2, 27, '#dfe9f6');
      p.r(x + 4, 38, 4, 4, '#ffd84a'); p.r(x + w - 8, 38, 4, 4, '#ffd84a'); p.r(x + w / 2 - 2, 39, 4, 7, '#4a2414');
      p.lights(x - 2, 35, x + w + 2, 1, 2);
    }
    p.pine(44, 46, 18, 12, { snow: true }); p.pine(90, 47, 14, 10, { snow: true }); p.pine(4, 47, 12, 9, { snow: true });
    // reindeer
    p.r(38, 49, 8, 4, '#7a4524'); p.r(38, 53, 1, 3, '#4a2414'); p.r(44, 53, 1, 3, '#4a2414'); p.r(45, 46, 3, 4, '#7a4524');
    p.p(48, 47, '#e23b3b'); p.r(45, 43, 1, 3, '#c8a06a'); p.r(47, 43, 1, 3, '#c8a06a'); p.p(44, 43, '#c8a06a'); p.p(48, 43, '#c8a06a');
    p.snowfall(25);
  },
  newyork: (p) => {
    p.sky(['#2a1f4e', '#3a2a66', '#53357a', '#71408a', '#8a4a8f']);
    const cols = ['#3d4866', '#2d3754', '#46527a', '#353f60'];
    for (let x = 0, i = 0; x < CARD_W; i++) {
      const w = 8 + Math.floor(p.rnd() * 8), h = 22 + Math.floor(p.rnd() * 26);
      p.r(x, 50 - h, w, h, cols[i % 4]); p.windows(x, 50 - h, w, h, '#ffe08a', '#1e2843', 3, 3);
      if (i === 2) { p.r(x + w / 2 - 1, 50 - h - 6, 2, 6, '#9aa6c0'); }
      x += w + 1;
    }
    p.r(0, 46, CARD_W, 18, '#e8f1fb');
    // the big tree
    p.pine(48, 48, 30, 22, { lights: true, star: true });
    // ice rink and skaters
    p.oval(48, 56, 34, 6, '#9fd8f5'); p.oval(48, 55.5, 31, 4.5, '#c8ecfb');
    for (const [x, c] of [[30, '#e23b3b'], [44, '#2f8f4e'], [58, '#f2c14e'], [67, '#5ab3e8']] as const) { p.r(x, 52, 2, 3, c); p.p(x, 51, '#f2bf98'); p.r(x, 55, 2, 1, '#2b1b3d'); }
    // golden statue
    p.r(74, 47, 6, 2, '#c48a2a'); p.r(76, 44, 2, 3, '#f2c14e');
    p.snowfall(18);
  },
  hanoi: (p) => {
    p.sky(['#f39a6b', '#f3b07a', '#f5c78e', '#f7d9a4'], 32);
    p.r(0, 30, CARD_W, 3, '#2f6b4a'); // far shore trees
    for (let x = 0; x < CARD_W; x += 5) p.oval(x + 2, 29, 3, 3, '#2f7a4e');
    p.r(0, 33, CARD_W, 31, '#3f8f8a');
    for (let i = 0; i < 40; i++) p.r(p.rnd() * CARD_W, 34 + p.rnd() * 28, 3, 1, '#5aa8a0');
    // Turtle Tower on its islet (right)
    p.oval(76, 42, 10, 2.5, '#5d7a3a');
    p.r(71, 31, 10, 10, '#d8c8a0'); p.r(72, 24, 8, 7, '#e0d2ac'); p.r(73, 19, 6, 5, '#e8dcb8');
    p.r(70, 30, 12, 1, '#9a8a6a'); p.r(71, 23, 10, 1, '#9a8a6a'); p.r(72, 18, 8, 1, '#9a8a6a');
    p.r(75, 34, 2, 4, '#5a4a3a'); p.r(74, 26, 1, 3, '#5a4a3a'); p.r(77, 26, 1, 3, '#5a4a3a');
    // the red The Huc bridge arching across from the left
    for (let x = 0; x < 52; x++) {
      const y = 44 - Math.sin((x / 51) * Math.PI) * 9;
      p.r(x, y, 1, 3, '#d8283a'); p.p(x, y - 1, '#ff5a5a');
      if (x % 6 === 0) p.r(x, y + 3, 1, 46 - y, '#a8253a');
      if (x % 4 === 0) p.p(x, y - 2, ['#ffd84a', '#ff5a5a', '#ffffff'][x % 3]);
    }
    for (let x = 2; x < 52; x++) p.p(x, 50 + Math.sin((x / 51) * Math.PI) * 6, '#a83a40'); // reflection
    // the red temple gate at the left end
    p.r(2, 30, 10, 3, '#a8253a'); p.r(3, 33, 2, 10, '#a8253a'); p.r(9, 33, 2, 10, '#a8253a'); p.r(1, 29, 12, 1, '#5a2a2a');
    p.lights(14, 26, 60, 3, 3);
  },
  strasbourg: (p) => {
    p.sky(['#1c2a52', '#263a68', '#33507e'], 40);
    p.stars(14, 18);
    // cathedral with its single spire
    p.r(58, 16, 16, 30, '#c98a8a'); p.r(70, 2, 4, 14, '#b87878'); p.tri(68, 4, 76, 4, 72, -6, '#b87878');
    p.oval(66, 24, 4, 4, '#7a3a4a'); p.windows(58, 30, 16, 14, '#ffe08a', '#8a4a5a', 4, 4);
    // half-timbered houses
    const house = (x: number, w: number, h: number, wall: string) => {
      const top = 50 - h;
      p.r(x, top, w, h, wall);
      p.r(x, top, w, 1, '#5a3a22'); p.r(x, top + Math.floor(h / 2), w, 1, '#5a3a22'); p.r(x, top, 1, h, '#5a3a22'); p.r(x + w - 1, top, 1, h, '#5a3a22');
      for (let i = 0; i < Math.floor(h / 2) - 1; i++) { p.p(x + 1 + i, top + 1 + i, '#5a3a22'); p.p(x + w - 2 - i, top + 1 + i, '#5a3a22'); }
      p.tri(x - 1, top, x + w + 1, top, x + w / 2, top - w * 0.8, '#8a3a2a');
      p.tri(x + 1, top, x + w - 1, top, x + w / 2, top - w * 0.7, '#f4f8ff');
      p.r(x + 2, top + Math.floor(h / 2) + 2, 3, 3, '#ffd84a'); p.r(x + w - 5, top + Math.floor(h / 2) + 2, 3, 3, '#ffd84a');
    };
    house(2, 14, 20, '#f2e2b8'); house(18, 12, 24, '#f5c8a0'); house(32, 14, 18, '#e8d8f0'); house(80, 14, 22, '#f2e2b8');
    p.r(0, 50, CARD_W, 14, '#e8f1fb');
    // market stalls
    for (const x of [6, 30, 54, 76]) {
      p.r(x, 50, 16, 7, '#8a5a3b'); p.r(x + 1, 51, 14, 3, '#ffe08a');
      for (let i = 0; i < 16; i += 2) p.r(x + i, 47, 2, 3, i % 4 ? '#ffffff' : '#e23b3b');
      p.tri(x - 1, 47, x + 17, 47, x + 8, 44, '#f4f8ff');
    }
    p.lights(0, 40, 95, 3, 3);
    p.snowfall(20);
  },
  sydney: (p) => {
    p.sky(['#5ab3e8', '#6fc0ec', '#86cdf0', '#9fd8f5'], 32);
    p.circ(82, 9, 5, '#ffe27a'); p.circ(82, 9, 3.5, '#fff3b0');
    // Opera House sails on the far headland
    p.r(4, 28, 34, 4, '#d8d0c0');
    for (const [x, h] of [[8, 9], [15, 12], [22, 10], [28, 7]] as const) { p.tri(x, 28, x + 8, 28, x + 6, 28 - h, '#ffffff'); p.tri(x + 4, 28, x + 8, 28, x + 6, 28 - h, '#d8dee8'); }
    // harbour bridge hint
    for (let x = 44; x < 70; x++) p.p(x, 26 - Math.sin(((x - 44) / 25) * Math.PI) * 5, '#5a6a7a');
    p.r(44, 26, 26, 1, '#5a6a7a');
    p.r(0, 32, CARD_W, 12, '#2a8fd0'); for (let x = 0; x < CARD_W; x += 6) p.r(x + (x % 12 ? 2 : 0), 40, 4, 1, '#ffffff');
    p.r(0, 44, CARD_W, 20, '#f2d8a0'); p.r(0, 44, CARD_W, 1, '#ffffff');
    for (let i = 0; i < 20; i++) p.p(p.rnd() * CARD_W, 46 + p.rnd() * 17, '#d8b878');
    // beach umbrella, surfboard wearing a Santa hat, tinsel tree
    p.r(26, 36, 1, 20, '#8a5a3b'); p.tri(14, 40, 40, 40, 27, 32, '#e23b3b'); for (let x = 16; x < 40; x += 6) p.tri(x, 40, x + 3, 40, 27, 32, '#ffffff');
    p.r(60, 34, 6, 22, '#ffd84a'); p.r(61, 35, 4, 20, '#ff9a3a'); p.tri(59, 36, 67, 36, 63, 28, '#e23b3b'); p.r(59, 35, 8, 2, '#ffffff'); p.circ(63, 28, 1.5, '#ffffff');
    p.pine(80, 58, 14, 10, { lights: true, star: true, col: ['#6fe08a', '#2fa35a'] });
    p.r(40, 52, 8, 3, '#5ab3e8'); p.r(40, 52, 8, 1, '#ffffff'); // beach towel
  },
  rio: (p) => {
    p.sky(['#ff8a6a', '#ff9f7a', '#ffb88f', '#ffd0a8'], 36);
    // Sugarloaf + Corcovado
    p.oval(16, 36, 12, 18, '#3f7a4a'); p.oval(30, 38, 9, 12, '#4f8a56');
    p.tri(48, 36, 96, 36, 76, 6, '#3a6e44'); p.tri(76, 6, 96, 36, 84, 36, '#2f5c3a');
    // the statue on the peak, arms open
    p.r(75, 0, 2, 7, '#f4f4f8'); p.r(71, 2, 10, 1, '#f4f4f8'); p.p(76, 0, '#ffffff');
    // the lagoon with the floating tree
    p.r(0, 36, CARD_W, 28, '#2f6f9a');
    for (let i = 0; i < 30; i++) p.r(p.rnd() * CARD_W, 38 + p.rnd() * 24, 3, 1, '#4f8fba');
    p.r(38, 50, 20, 3, '#5a5a6a');
    p.tri(36, 50, 60, 50, 48, 18, '#1f8f4e'); p.tri(48, 50, 60, 50, 48, 18, '#17703c');
    const cols = ['#ffd84a', '#ff5a5a', '#ffffff', '#6fc3ff'];
    for (let i = 0; i < 60; i++) { const y = 20 + p.rnd() * 29; const s = ((y - 18) / 32) * 11; p.p(48 + (p.rnd() * 2 - 1) * s, y, cols[i % 4]); }
    p.star5(48, 17, 3, '#ffe27a');
    for (let y = 54; y < 64; y += 2) p.r(48 - (64 - y) * 0.5, y, (64 - y), 1, '#7fd18b88'); // reflection
  },
  bethlehem: (p) => {
    p.sky(['#0e1430', '#141c40', '#1c2650', '#243260'], 40);
    p.stars(35, 36);
    // the big star with its long ray
    p.star5(70, 10, 5, '#ffe27a'); p.r(70, 15, 1, 12, '#ffe27a88'); p.p(70, 10, '#ffffff');
    // desert hills
    p.oval(20, 46, 30, 10, '#a8865a'); p.oval(80, 48, 30, 9, '#987a52');
    // Church of the Nativity: low stone basilica + bell tower
    p.r(30, 30, 40, 18, '#d8c098'); p.r(30, 30, 40, 2, '#b8a078'); p.tri(28, 30, 72, 30, 50, 22, '#c8b088');
    p.r(60, 16, 8, 14, '#d0b890'); p.tri(58, 16, 70, 16, 64, 10, '#b8a078'); p.r(63, 19, 2, 3, '#4a3a2a');
    p.r(47, 40, 5, 8, '#4a3a2a'); p.windows(32, 33, 14, 8, '#ffe08a', '#a89070', 4, 4);
    p.r(0, 48, CARD_W, 16, '#c8b088'); for (let x = 0; x < CARD_W; x += 8) p.r(x, 52 + (x % 16 ? 4 : 0), 6, 1, '#b8a078');
    // olive trees + the square's tree
    p.oval(12, 42, 6, 4, '#6b8a4a'); p.r(11, 45, 2, 4, '#6b4329'); p.oval(86, 44, 6, 4, '#6b8a4a'); p.r(85, 47, 2, 4, '#6b4329');
    p.pine(22, 60, 16, 12, { lights: true, star: true });
  },
  tokyo: (p) => {
    p.sky(['#0f1636', '#18204a', '#22305e', '#2c3f72'], 50);
    p.stars(14, 20);
    // city skyline
    for (let x = 0, i = 0; x < CARD_W; i++) { const w = 6 + Math.floor(p.rnd() * 7), h = 10 + Math.floor(p.rnd() * 18); p.r(x, 46 - h, w, h, i % 2 ? '#2a3354' : '#232b48'); p.windows(x, 46 - h, w, h, '#ffe08a', '#1a2038', 2, 3); x += w; }
    // Tokyo Tower: red and white lattice
    for (let y = 4; y < 46; y++) {
      const half = 1 + ((y - 4) / 42) ** 1.6 * 9;
      const col = Math.floor((y - 4) / 5) % 2 ? '#ffffff' : '#ff5a2a';
      p.r(48 - half, y, 1, 1, col); p.r(48 + half - 1, y, 1, 1, col);
      if (y % 5 === 0) p.r(48 - half, y, half * 2, 1, col);
    }
    p.r(43, 20, 10, 3, '#ff7a3a'); p.r(41, 32, 14, 2, '#ff7a3a'); p.r(47, 0, 2, 5, '#ffffff');
    // illuminated street of blue LED trees
    p.r(0, 46, CARD_W, 18, '#1a2038');
    for (const x of [6, 18, 30, 66, 78, 90]) { p.r(x, 50, 1, 6, '#3a2a2a'); p.oval(x, 48, 4, 5, '#4fa8ff'); for (let i = 0; i < 6; i++) p.p(x - 3 + p.rnd() * 6, 44 + p.rnd() * 8, '#cfeaff'); }
    // a striped bucket of Christmas fried chicken
    p.r(56, 52, 12, 10, '#ffffff'); for (let x = 56; x < 68; x += 3) p.r(x, 52, 1, 10, '#e23b3b');
    p.oval(62, 51, 6, 2, '#c8853a'); p.circ(59, 50, 2, '#d89a4a'); p.circ(64, 49.5, 2, '#c8853a');
  },
  london: (p) => {
    p.sky(['#3a3a6e', '#4a4a80', '#5d5a8f', '#77689a'], 50);
    // the clock tower
    p.r(10, 14, 12, 40, '#c8a868'); p.r(10, 14, 2, 40, '#e0c888'); for (let y = 30; y < 54; y += 4) p.r(10, y, 12, 1, '#a8884a');
    p.r(9, 12, 14, 3, '#a8884a'); p.tri(9, 12, 23, 12, 16, -2, '#5a6a5a'); p.r(15, -2, 2, 4, '#c8a868');
    p.circ(16, 20, 4.5, '#fff6d6'); p.circ(16, 20, 4.5 - 1, '#fff3b0'); p.r(16, 17, 1, 3, '#2b1b3d'); p.r(16, 20, 3, 1, '#2b1b3d');
    // Nelson's column
    p.r(84, 8, 3, 40, '#b8b8c8'); p.r(82, 46, 7, 4, '#9a9aaa'); p.r(84, 5, 3, 3, '#7a7a8a');
    p.r(0, 50, CARD_W, 14, '#d8dee8');
    // the Norway spruce with vertical strings of lights
    p.pine(52, 52, 34, 24, { col: ['#2a6a4a', '#1d5038'] });
    for (let x = 42; x <= 62; x += 3) for (let y = 22; y < 48; y += 2) {
      const s = ((y - 18) / 31) * 11; if (Math.abs(x - 52) <= s) p.p(x, y, '#fff3b0');
    }
    p.p(52, 15, '#ffffff');
    // the red bus
    p.r(26, 50, 22, 11, '#e23b3b'); p.r(26, 50, 22, 1, '#ff6a5c'); p.windows(26, 51, 22, 4, '#bfe6fa', '#bfe6fa', 3, 4); p.windows(26, 56, 22, 3, '#bfe6fa', '#bfe6fa', 3, 4);
    p.circ(30, 61, 2, '#2b1b3d'); p.circ(44, 61, 2, '#2b1b3d');
    p.snowfall(22);
  },
  reykjavik: (p) => {
    p.sky(['#0b1630', '#10203e', '#142a4e', '#1a365e'], 44);
    p.stars(24, 30);
    p.aurora(6, ['#6af0b088', '#8a6aff66', '#4fe0a0'], 4);
    // Hallgrimskirkja: stepped concrete wings and a tall spire
    for (let i = 0; i < 6; i++) { p.r(40 - i * 3, 44 - (6 - i) * 4, 3, (6 - i) * 4, '#d8dce4'); p.r(53 + i * 3, 44 - (6 - i) * 4, 3, (6 - i) * 4, '#c8ccd6'); }
    p.r(43, 6, 10, 38, '#e4e8f0'); p.tri(43, 6, 53, 6, 48, -4, '#c8ccd6'); p.r(47, 10, 2, 3, '#ffe08a'); for (let y = 16; y < 40; y += 4) p.r(45, y, 1, 3, '#a8b0c0');
    // colourful little houses
    for (const [x, c] of [[2, '#e23b3b'], [16, '#f2c14e'], [66, '#5ab3e8'], [80, '#2fa35a']] as const) {
      p.r(x, 38, 12, 10, c); p.tri(x - 1, 38, x + 13, 38, x + 6, 32, '#f4f8ff'); p.r(x + 3, 41, 3, 3, '#ffe08a'); p.r(x + 8, 42, 2, 6, '#2b1b3d');
    }
    p.r(0, 48, CARD_W, 16, '#e8f1fb');
    // the Yule Cat peeking over the hill
    p.oval(84, 58, 10, 7, '#1b1925'); p.tri(76, 54, 80, 54, 77, 48, '#1b1925'); p.tri(88, 54, 92, 54, 91, 48, '#1b1925');
    p.r(79, 55, 3, 2, '#ffe27a'); p.r(86, 55, 3, 2, '#ffe27a');
    p.snowfall(24);
  },
  mexico: (p) => {
    p.sky(['#1a2a6a', '#2a3a86', '#4a4aa0', '#7a5ab0'], 44);
    // cathedral: twin bell towers
    p.r(10, 24, 76, 20, '#c8a888'); p.r(10, 24, 76, 2, '#a88868');
    for (const x of [12, 70]) { p.r(x, 8, 14, 16, '#d0b090'); p.oval(x + 7, 8, 5, 4, '#b89878'); p.r(x + 5, 12, 4, 6, '#4a3a2a'); }
    p.r(40, 30, 16, 14, '#4a3a2a'); p.oval(48, 30, 8, 5, '#4a3a2a');
    // papel picado banners
    const pc = ['#ff5aa8', '#ffd84a', '#5ae0c8', '#ff7a3a', '#a86aff'];
    for (let i = 0; i < 16; i++) { const x = i * 6; p.r(x, 3, 5, 5, pc[i % 5]); p.p(x + 2, 5, '#1a2a6a'); }
    p.r(0, 2, CARD_W, 1, '#ffffff');
    p.r(0, 44, CARD_W, 20, '#8a7a6a'); for (let x = 0; x < CARD_W; x += 8) for (let y = 46; y < 64; y += 6) p.r(x + (y % 12 ? 4 : 0), y, 7, 5, '#9a8a7a');
    // giant tree
    p.pine(48, 50, 26, 20, { lights: true, star: true });
    // a seven-point pinata star
    p.circ(80, 34, 4, '#ff5aa8');
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; p.tri(80 + Math.cos(a + 0.4) * 3, 34 + Math.sin(a + 0.4) * 3, 80 + Math.cos(a - 0.4) * 3, 34 + Math.sin(a - 0.4) * 3, 80 + Math.cos(a) * 9, 34 + Math.sin(a) * 9, pc[i % 5]); }
    p.r(80, 26, 1, 4, '#ffffff');
    // poinsettias in the corner
    for (const [x, y] of [[6, 58], [14, 61], [88, 59]] as const) { p.star5(x, y, 4, '#e23b3b', 0.5); p.p(x, y, '#ffd84a'); }
  },
  manila: (p) => {
    p.sky(['#1a1440', '#2a1a5a', '#3a2070', '#5a2a80'], 46);
    p.stars(16, 20);
    // palm trees
    for (const x of [8, 86]) {
      for (let y = 18; y < 50; y++) p.p(x + Math.sin(y / 8) * 2, y, '#7a5a3a');
      for (const [dx, dy] of [[-8, 3], [8, 3], [-6, -2], [6, -2], [0, -4]] as const) p.tri(x, 18, x + dx, 18 + dy + 2, x + dx * 0.6, 18 + dy - 1, '#2f8f4e');
    }
    // parol star lanterns with tails
    const cols = ['#ff5a5a', '#ffd84a', '#5ae0ff', '#ff8af0'];
    [[30, 14], [50, 10], [70, 16], [40, 28], [62, 30]].forEach(([x, y], i) => {
      p.r(x, 0, 1, y - 5, '#8a8aa0');
      p.star5(x, y, 6, cols[i % 4]); p.star5(x, y, 3, '#ffffff');
      for (let t = 0; t < 3; t++) p.r(x - 2 + t * 2, y + 4, 1, 6, cols[(i + t) % 4]);
    });
    p.r(0, 46, CARD_W, 18, '#3a3a4a'); for (let x = 0; x < CARD_W; x += 10) p.r(x, 55, 6, 1, '#f2c14e');
    // a jeepney
    p.r(24, 44, 40, 12, '#e8e8f0'); p.r(24, 44, 40, 2, '#c8c8d0'); p.r(24, 50, 40, 2, '#e23b3b'); p.r(24, 52, 40, 1, '#2a6fe8');
    p.windows(26, 45, 30, 5, '#5a7aaa', '#5a7aaa', 4, 6); p.r(58, 46, 6, 4, '#bfe6fa'); p.r(64, 50, 4, 5, '#c8c8d0');
    p.r(30, 42, 24, 2, '#ffd84a'); p.circ(30, 57, 2.5, '#15141c'); p.circ(56, 57, 2.5, '#15141c');
  },
};

/** One 96x64 texture per postcard. */
export function generatePostcards(scene: Phaser.Scene): void {
  Object.entries(ART).forEach(([id, draw], i) => {
    if (scene.textures.exists(cardKey(id))) return;
    makeCanvasTexture(scene, cardKey(id), CARD_W, CARD_H, (ctx) => draw(new Painter(ctx, 7 + i * 101)));
  });
}
