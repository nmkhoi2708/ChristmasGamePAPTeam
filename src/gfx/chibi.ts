/**
 * Chibi character renderer: big heads (~2 heads tall), 3-tone shading lit from the top-left,
 * and a coloured (not pure black) outline added in a final pass. Every character in the game
 * goes through this so they share one look.
 */
export type Dir = 'down' | 'up' | 'side';
/** sixA / sixB: the "6 7" hand-scale gesture, palms up, left hand high then right hand high. */
export type Pose = 'idle' | 'stepA' | 'stepB' | 'flex' | 'noArms' | 'sixA' | 'sixB' | 'shoot' | 'pockets' | 'mic' | 'micHype' | 'point' | 'paper'
  | 'flexL' | 'flexR' | 'selfie';
// flexL / flexR: one arm up in a biceps flex (the arm on the left / right of the picture), the other hanging down
// selfie: the right hand holds a phone up at chest height, screen toward the mirror (Hieu's photo pose)
// paper: left arm thrown up holding a folded sheet of paper (Quan's photo pose)
// point: one finger at the cheek, the other hand pointing straight at you (Bach's photo pose)
// mic: right hand holds a mic up to the mouth; micHype: same, plus the left fist punched up in the air
// pockets: arms straight down, hands hidden in the pockets
// shoot: camera raised to the face with both hands (needs look.camera)

export interface Look {
  skin: [string, string, string]; // light, base, shade
  hair: [string, string, string];
  hairStyle: 'spiky' | 'santaHat' | 'messy' | 'long' | 'quiff';
  top: [string, string, string]; // shirt / coat
  /** none = tank top: bare shoulders and arms. */
  sleeves: 'long' | 'short' | 'none';
  /** Gym arms: a wider upper arm and a bicep bump on the bare arms. */
  buff?: boolean;
  /** Phone colour for the 'selfie' pose: [case, case shade]. */
  phone?: [string, string];
  legs: [string, string];
  shoes: [string, string];
  eyes: string;
  glasses?: { rim: string; bottom: string; lens: string };
  chain?: string;
  scarf?: [string, string];
  hat?: { red: [string, string, string]; fur: [string, string] };
  coatTrim?: string;
  belt?: [string, string];
  /** Hoodie: the hood bunched round the neck, plus drawstrings. */
  hood?: { strings: string };
  /** Tongue sticking out (a la selfie). */
  tongue?: boolean;
  /** Big toothy grin. */
  grin?: boolean;
  /** Polo collar colour. */
  collar?: string;
  /** Backpack straps over the shoulders. */
  straps?: string;
  /** Camera on a neck strap (hangs on the chest; raised to the face in the 'shoot' pose). */
  camera?: { body: [string, string]; lens: string; strap: string };
  /** Baseball cap over the hair: [light, base, shade] + brim colour. */
  cap?: { color: [string, string, string]; brim: string };
  /** Open jacket (look.top) over a tee with a two-colour chest print (e.g. VIN in red, UNI in white). */
  openJacket?: { tee: [string, string]; lining: string; print: [string, string] };
  /** Shorts: look.legs is the shorts colour and bare skin shows below the knee. */
  shorts?: boolean;
  /** Socks colour (shown above the shoes, with shorts). */
  socks?: string;
  /** Dark sunglasses: [lens, lens highlight]. Hides the eyes. */
  shades?: [string, string];
  /** Calm, unbothered: small flat mouth and no blush. */
  stoic?: boolean;
  /** Small two-colour print on the left sleeve (e.g. a cloud motif): [main, accent]. */
  sleevePrint?: [string, string];
  /** Horizontal stripes on the shirt (and short sleeves): [stripe, stripe shade]. */
  stripes?: [string, string];
  /** Rows from one stripe to the next (default 2: stripe, gap, stripe...). */
  stripeGap?: number;
  /** Crossbody bag strap running from the right shoulder down to the left hip. */
  sling?: string;
  /** School tie down the chest: [stripe, stripe 2]. */
  tie?: [string, string];
  /** Coloured trim on the edge of short sleeves. */
  cuffs?: string;
  /** Confident little one-sided smirk instead of the open smile. */
  smirk?: boolean;
  /** A single drawstring cord hanging down the chest from the neckline. */
  cord?: string;
}

export const CHIBI_W = 24;
export const CHIBI_H = 32;
const OUTLINE_BASE = '#2b1b3d';

type Grid = (string | null)[][];

/** Rows above the 32 px box that tall hair (the quiff) may grow into; drawn above `oy`. */
export const HEADROOM = 4;

function grid(): Grid {
  return Array.from({ length: CHIBI_H + HEADROOM }, () => Array<string | null>(CHIBI_W).fill(null));
}

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Outline colour: the neighbour's colour pushed hard toward a deep purple. */
function outlineOf(c: string): string {
  const [r, g, b] = hexToRgb(c);
  const [or, og, ob] = hexToRgb(OUTLINE_BASE);
  const m = (a: number, o: number) => Math.round(a * 0.28 + o * 0.72);
  return `rgb(${m(r, or)},${m(g, og)},${m(b, ob)})`;
}

export function drawChibi(ctx: CanvasRenderingContext2D, look: Look, dir: Dir, pose: Pose, ox = 0, oy = 0, flipX = false): void {
  const g = grid();
  // only the quiff may poke above the box (other spiky hair stays clipped as before)
  const minY = look.hairStyle === 'quiff' ? -HEADROOM : 0;
  const get = (x: number, y: number) => g[y + HEADROOM]?.[x] ?? null;
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= minY && x < CHIBI_W && y < CHIBI_H) g[y + HEADROOM][x] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const step = pose === 'stepA' ? 1 : pose === 'stepB' ? -1 : 0;

  // ---- long hair, behind everything: falls past the shoulders, framing the body ------
  if (look.hairStyle === 'long' && dir !== 'up') {
    const [, hb, hs] = look.hair;
    if (dir === 'down') {
      for (let y = 12; y <= 23; y++) {
        const inset = y >= 22 ? 1 + (y - 22) : 0; // the ends taper a little
        for (let x = 2 + inset; x <= 21 - inset; x++) set(x, y, x > 15 ? hs : hb);
      }
    } else {
      for (let y = 10; y <= 23; y++) for (let x = 3 + (y >= 22 ? 1 : 0); x <= 10; x++) set(x, y, x < 5 ? hs : hb);
    }
  }

  // ---- legs + shoes ---------------------------------------------------------------
  const [leg, legShade] = look.legs;
  const [shoe, shoeShade] = look.shoes;
  const legAt = (x: number, lift: number) => {
    rect(x, 25 - lift, 3, 4, leg);
    set(x + 2, 25 - lift, legShade); set(x + 2, 26 - lift, legShade); set(x + 2, 27 - lift, legShade);
    if (look.shorts) {
      rect(x, 27 - lift, 3, 2, look.skin[1]); set(x + 2, 27 - lift, look.skin[2]);
      if (look.socks) rect(x, 28 - lift, 3, 1, look.socks);
    }
    rect(x - (dir === 'side' ? 0 : 0), 29 - lift, dir === 'side' ? 4 : 3, 2, shoe);
    set(x + (dir === 'side' ? 3 : 2), 30 - lift, shoeShade);
  };
  if (dir === 'side') {
    legAt(9 - step * 2, 0);
    legAt(12 + step * 2, step !== 0 ? 1 : 0);
  } else {
    legAt(8, step > 0 ? 1 : 0);
    legAt(13, step < 0 ? 1 : 0);
  }

  // ---- torso ----------------------------------------------------------------------
  const [tl, tb, ts] = look.top;
  const tx = dir === 'side' ? 7 : 6, tw = dir === 'side' ? 10 : 12;
  for (let y = 17; y <= 25; y++) {
    for (let x = tx; x < tx + tw; x++) {
      if ((y === 25) && (x === tx || x === tx + tw - 1)) continue; // rounded hem
      let c = tb;
      if (x >= tx + tw - 3 || y >= 24) c = ts;
      else if (x === tx + 1 && y < 22) c = tl;
      set(x, y, c);
    }
  }
  if (look.sleeves === 'none' && dir !== 'up') {
    // tank top: bare shoulders either side and a scooped neckline
    rect(tx, 17, 2, 2, look.skin[1]); rect(tx + tw - 2, 17, 2, 2, look.skin[2]);
    if (dir === 'down') { rect(10, 17, 4, 1, look.skin[1]); set(11, 18, look.skin[1]); set(12, 18, look.skin[2]); }
  }
  if (look.stripes) {
    for (let y = 18; y <= 24; y += look.stripeGap ?? 2) for (let x = tx; x < tx + tw; x++) {
      if (!get(x, y)) continue;
      set(x, y, x >= tx + tw - 3 ? look.stripes[1] : look.stripes[0]);
    }
  }
  if (look.openJacket && dir !== 'up') {
    const { tee: [tb2, ts2], lining, print: [p1, p2] } = look.openJacket;
    if (dir === 'down') {
      rect(9, 17, 6, 8, tb2); rect(13, 17, 2, 8, ts2);
      set(8, 18, lining); set(8, 19, lining); // white lining peeking out on his right
      rect(9, 21, 2, 1, p1); rect(11, 21, 3, 1, p2);
    } else {
      rect(tx + tw - 3, 17, 3, 8, tb2); set(tx + tw - 1, 20, ts2); set(tx + tw - 1, 21, ts2);
      set(tx + tw - 2, 21, p1); set(tx + tw - 1, 21, p2);
      rect(tx + tw - 4, 17, 1, 8, lining);
    }
  }
  if (look.coatTrim) {
    rect(tx, 25, tw, 1, look.coatTrim);
    set(tx, 25, look.coatTrim); set(tx + tw - 1, 25, look.coatTrim);
    if (dir === 'down') rect(11, 19, 2, 6, look.coatTrim);
  }
  if (look.belt && dir !== 'up') {
    rect(tx, 22, tw, 1, look.belt[0]);
    if (dir === 'down') { set(11, 22, look.belt[1]); set(12, 22, look.belt[1]); }
    else set(tx + tw - 3, 22, look.belt[1]);
  }
  if (look.chain && dir === 'down') {
    // neckline + silver chain hanging in a V
    rect(10, 17, 4, 1, look.skin[1]);
    set(11, 18, look.skin[1]); set(12, 18, look.skin[1]);
    for (const [x, y] of [[9, 17], [9, 18], [10, 19], [11, 20], [12, 20], [13, 19], [14, 18], [14, 17]]) set(x, y, look.chain);
  }
  if (look.scarf && dir !== 'up') {
    rect(tx, 17, tw, 2, look.scarf[0]);
    rect(tx + tw - 3, 17, 3, 2, look.scarf[1]);
    if (dir === 'down') { rect(14, 19, 2, 3, look.scarf[0]); set(15, 21, look.scarf[1]); }
  }

  if (look.hood && dir !== 'up') {
    // hood bunched behind the neck: shows as bumps either side of the head, strings down the chest
    rect(tx, 15, tw, 3, ts);
    rect(tx + 1, 15, 3, 2, tb);
    if (dir === 'down') { rect(10, 18, 1, 3, look.hood.strings); rect(13, 18, 1, 3, look.hood.strings); }
  }

  if (look.collar && dir !== 'up') {
    // polo collar: two little flaps either side of a placket
    rect(8, 17, 3, 1, look.collar); rect(13, 17, 3, 1, look.collar);
    if (dir === 'down') { set(9, 18, look.collar); set(14, 18, look.collar); rect(11, 17, 2, 3, look.top[2]); }
  }
  if (look.tie && dir === 'down') {
    const [t1, t2] = look.tie;
    // knot, then a slightly widening blade with diagonal stripes, pointed tip
    rect(11, 17, 2, 1, t1);
    for (let y = 18; y <= 23; y++) {
      const x0 = y >= 21 ? 10 : 11, w = y >= 21 ? 4 : 2;
      for (let x = x0; x < x0 + w; x++) set(x, y, (x + y) % 3 === 0 ? t2 : t1);
    }
    rect(11, 24, 2, 1, t1);
  }
  if (look.cord && dir === 'down') {
    rect(12, 17, 1, 6, look.cord); set(12, 23, look.cord); set(13, 23, look.cord);
  }
  if (look.straps && dir !== 'up') {
    if (dir === 'down') { rect(tx, 17, 2, 7, look.straps); rect(tx + tw - 2, 17, 2, 7, look.straps); }
    else rect(tx + 1, 17, 2, 7, look.straps);
  }
  if (look.sling && dir === 'down') {
    for (let i = 0; i < 8; i++) set(8 + i, 17 + Math.floor(i * 0.85), look.sling);
  } else if (look.sling && dir === 'side') {
    for (let i = 0; i < 7; i++) set(tx + 2 + i, 17 + i, look.sling);
  }
  if (look.camera && dir === 'down' && pose !== 'shoot') {
    const { body: [cb, cs], lens, strap } = look.camera;
    for (const [x, y] of [[9, 17], [9, 18], [10, 19], [14, 17], [14, 18], [13, 19]]) set(x, y, strap);
    rect(9, 20, 6, 4, cb); rect(9, 23, 6, 1, cs); rect(13, 20, 2, 4, cs);
    rect(10, 21, 3, 2, lens); set(10, 21, '#ffffff');
    set(9, 20, '#d8dee8');
  }

  // ---- arms -----------------------------------------------------------------------
  const [sl, sb, ss] = look.top;
  void sl;
  const armLen = 6;
  const sleeveLen = look.sleeves === 'long' ? 5 : look.sleeves === 'short' ? 2 : 0;
  const [skL, skB, skS] = look.skin;
  void skL;
  const arm = (x: number, y: number, shade: boolean) => {
    for (let j = 0; j < armLen; j++) {
      let c = j < sleeveLen ? (shade ? ss : sb) : shade ? skS : skB;
      if (look.stripes && j < sleeveLen && (y + j - 18) % (look.stripeGap ?? 2) === 0) c = look.stripes[shade ? 1 : 0];
      if (look.cuffs && j === sleeveLen - 1) c = look.cuffs;
      rect(x, y + j, 2, 1, c);
    }
  };
  /** One arm up in a biceps flex: side -1 = the arm on the left of the picture. */
  const flexArm = (side: -1 | 1) => {
    const x0 = side < 0 ? 1 : 18;
    const b = side < 0 ? sb : ss, k = side < 0 ? skB : skS;
    const up = look.sleeves === 'none' ? k : b;
    rect(x0, 18, 5, 2, up);
    rect(side < 0 ? x0 : x0 + 3, 13, 2, 5, k);
    rect(side < 0 ? x0 : x0 + 3, 12, 2, 2, skB); // fist
    set(x0 + 2, 17, k); // bicep bump
    if (look.buff) { set(x0 + 1, 17, k); set(side < 0 ? x0 + 3 : x0 + 1, 17, k); if (side < 0) set(x0 + 2, 16, look.skin[0]); else set(x0 + 2, 16, skB); }
    if (look.sleeves === 'short') rect(side < 0 ? x0 + 3 : x0, 18, 2, 2, b);
    else if (look.sleeves === 'long') rect(x0, 18, 5, 2, b);
  };
  /** A bare gym arm hanging down (wider upper arm). */
  const buffArm = (x: number, shade: boolean) => {
    arm(x, 18, shade);
    if (look.buff) {
      const out = x < 12 ? x - 1 : x + 2;
      for (let j = 0; j < 3; j++) set(out, 18 + j, shade ? skS : skB);
    }
  };
  if (pose === 'flexL' || pose === 'flexR') {
    flexArm(pose === 'flexL' ? -1 : 1);
    if (pose === 'flexL') buffArm(18, true); else buffArm(4, false);
  } else if (pose === 'selfie' && dir === 'down') {
    // left arm hangs, the right forearm comes up across the chest (phone drawn after the face)
    buffArm(4, false);
    rect(18, 18, 2, 3, skS); rect(16, 19, 2, 2, skS);
  } else if (pose === 'flex') {
    // double biceps: upper arms out, forearms up
    flexArm(-1); flexArm(1);
  } else if (pose === 'sixA' || pose === 'sixB') {
    // weighing the air: forearms out to the sides, palms up, one hand high and one low
    for (const side of [-1, 1] as const) {
      const up = (side < 0) === (pose === 'sixA');
      const sx = side < 0 ? 3 : 19, hx = side < 0 ? 1 : 20, hy = up ? 15 : 21;
      rect(sx, up ? 16 : 18, 2, 3, side < 0 ? sb : ss);
      rect(hx, hy, 3, 2, side < 0 ? skB : skS);
      rect(hx, hy, 3, 1, side < 0 ? look.skin[0] : skB); // palm facing up catches the light
    }
  } else if (pose === 'shoot') {
    // upper arms angled up toward the face; the hands are drawn on the camera after the face
    rect(3, 16, 2, 4, sb); rect(4, 14, 2, 2, sb);
    rect(19, 16, 2, 4, ss); rect(18, 14, 2, 2, ss);
  } else if (pose === 'pockets' && dir === 'down') {
    // straight arms, all sleeve, hands tucked into the pockets at the hips
    rect(4, 18, 2, 6, sb); set(5, 23, ss); set(5, 24, ss);
    rect(18, 18, 2, 6, ss); set(18, 23, ss); set(18, 24, ss);
  } else if (pose === 'mic' || pose === 'micHype') {
    // right arm bent up to the mouth (the hand + mic are drawn after the face)
    rect(18, 17, 2, 4, ss); rect(17, 15, 2, 2, ss);
    if (pose === 'micHype') {
      // left fist up in the air
      rect(3, 11, 2, 7, sb); rect(2, 8, 3, 3, skB); set(2, 8, look.skin[0]);
      if (look.sleevePrint) { set(3, 13, look.sleevePrint[0]); set(4, 14, look.sleevePrint[1]); }
    } else {
      arm(4, 18, false);
      if (look.sleevePrint) { set(4, 20, look.sleevePrint[0]); set(5, 21, look.sleevePrint[1]); set(4, 21, look.sleevePrint[0]); }
    }
  } else if (pose === 'paper' && dir === 'down') {
    // left arm thrown up in the air (the paper is drawn after the head), right arm relaxed
    rect(3, 11, 2, 7, sb); rect(2, 8, 3, 3, skB); set(2, 8, look.skin[0]);
    arm(18, 18, true);
  } else if (pose === 'point' && dir === 'down') {
    // left: upper arm bent up toward the cheek; right: short sleeve reaching forward (hands drawn after the face)
    rect(3, 16, 2, 3, sb); if (look.cuffs) rect(3, 16, 2, 1, look.cuffs);
    rect(18, 17, 2, 2, ss); if (look.cuffs) rect(17, 18, 2, 1, look.cuffs);
  } else if (pose === 'noArms') {
    // arms drawn separately (e.g. the bench press lifter)
  } else if (dir === 'side') {
    arm(11 + step, 18, false);
  } else {
    arm(4, 18 + (step > 0 ? -1 : 0), false);
    arm(18, 18 + (step < 0 ? -1 : 0), true);
    if (look.buff) for (let j = 0; j < 3; j++) { set(3, 18 + j + (step > 0 ? -1 : 0), skB); set(20, 18 + j + (step < 0 ? -1 : 0), skS); }
    if (look.sleevePrint) { const y0 = 20 + (step > 0 ? -1 : 0); set(4, y0, look.sleevePrint[0]); set(5, y0 + 1, look.sleevePrint[1]); set(4, y0 + 1, look.sleevePrint[0]); }
  }

  // ---- head -----------------------------------------------------------------------
  const cx = 11.5, cy = 9.5, rx = 8.7, ry = 8.2;
  const inHead = (x: number, y: number) => ((x + 0.5 - cx - 0.5) / rx) ** 2 + ((y + 0.5 - cy - 0.5) / ry) ** 2 <= 1;
  const [hl, hb, hs] = look.hair;
  for (let y = 0; y < 19; y++) {
    for (let x = 0; x < CHIBI_W; x++) {
      if (!inHead(x, y)) continue;
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      let c = skB;
      if (nx > 0.5 || ny > 0.72) c = skS;
      set(x, y, c);
      // hair coverage
      let hair = false;
      if (dir === 'up') hair = y < 16;
      else if (dir === 'side') hair = y < 7 || x < 9 || (x < 12 && y < 10);
      else hair = y < 7 || ((x < 5 || x > 18) && y < 12) || (look.hairStyle === 'spiky' && y === 7 && (x === 7 || x === 10 || x === 15))
        || (look.hairStyle === 'messy' && ((y === 7 && x > 4 && x < 19 && x !== 8 && x !== 13) || (y === 8 && (x === 6 || x === 11 || x === 16)) || ((x < 6 || x > 17) && y < 13)))
        || (look.hairStyle === 'long' && (((x < 6 || x > 17) && y < 19) || (y === 7 && x > 3 && x < 20 && x !== 12) || (y === 8 && (x < 9 || x > 16))));
      if (look.hairStyle === 'long' && dir === 'side') hair = hair || x < 10 || (y < 9 && x < 21);
      if (hair) {
        let hc = hb;
        if (nx > 0.45 || (dir === 'up' && ny > 0.4)) hc = hs;
        else if (nx < -0.2 && ny < -0.35) hc = hl;
        set(x, y, hc);
      }
    }
  }
  if (look.hairStyle === 'spiky') {
    // spikes poking up through the top
    for (const [x0, h] of [[5, 1], [7, 2], [10, 3], [13, 3], [16, 2], [18, 1]] as const) {
      const x = x0 + (dir === 'side' ? -1 : 0);
      let top = 0;
      while (top < 10 && !inHead(x, top)) top++;
      for (let j = 1; j <= h; j++) set(x, top - j, j === h ? hl : hb);
      if (h > 1) set(x + 1, top - 1, hb);
    }
  }
  if (look.hairStyle === 'messy') {
    // short, slightly fluffy tufts on top
    for (const [x0, h] of [[6, 1], [9, 1], [11, 2], [14, 1], [17, 1]] as const) {
      const x = x0 + (dir === 'side' ? -1 : 0);
      let top = 0;
      while (top < 10 && !inHead(x, top)) top++;
      for (let j = 1; j <= h; j++) set(x, top - j, j === h ? hl : hb);
    }
  }
  if (look.hairStyle === 'quiff') {
    // tall, voluminous hair swept up and back off the forehead
    const lift = [0, 0, 0, 0, 1, 2, 3, 3, 4, 4, 4, 4, 4, 3, 3, 2, 2, 1, 0, 0, 0, 0, 0, 0];
    for (let x = 0; x < CHIBI_W; x++) {
      const x2 = x + (dir === 'side' ? -1 : 0);
      if (!lift[x2]) continue;
      let top = 0;
      while (top < 10 && !inHead(x, top)) top++;
      if (top >= 10) continue;
      for (let j = 1; j <= lift[x2]; j++) set(x, top - j, j === lift[x2] ? (x2 < 12 ? hl : hb) : x2 > 15 ? hs : hb);
    }
    if (dir === 'down') {
      // forehead showing under the swept-up front, a few strands curling down at the sides
      for (let x = 8; x <= 15; x++) set(x, 6, x > 13 ? skS : skB);
      for (let x = 10; x <= 13; x++) set(x, 5, skB);
      set(7, 6, hs); set(16, 6, hs); set(9, 5, hs); set(14, 5, hs);
      // the front lifts up and sweeps back: a taller crest on the left, light streaks running back
      set(6, -2, hb); set(7, -3, hb); set(8, -4, hl); set(9, -4, hl); set(10, -4, hb);
      for (const [x, y] of [[7, 0], [8, -1], [9, -2], [10, 2], [11, 1], [12, 0], [13, -1], [9, 3], [10, 4]]) set(x, y, hl);
      for (const [x, y] of [[15, 1], [16, 2], [14, 3]]) set(x, y, hs);
    }
  }
  if (look.cap) {
    const [cl, cb, cs] = look.cap.color;
    for (let y = 0; y < 7; y++) for (let x = 0; x < CHIBI_W; x++) {
      if (!inHead(x, y)) continue;
      const nx = (x - cx) / rx;
      set(x, y, nx > 0.4 ? cs : nx < -0.3 && y < 4 ? cl : cb);
    }
    set(11, 0, cl); set(12, 0, cl); // button on top
    if (dir === 'down') { rect(4, 6, 16, 2, look.cap.brim); rect(5, 7, 14, 1, cs); }
    else if (dir === 'side') { rect(14, 5, 9, 2, look.cap.brim); rect(15, 6, 8, 1, cs); }
  }
  if (look.hat) {
    const [rl, rb, rs] = look.hat.red;
    const [fur, furS] = look.hat.fur;
    for (let y = 0; y < 6; y++) {
      for (let x = 3; x < 21; x++) {
        if (!inHead(x, y) && y > 1) continue;
        const nx = (x - cx) / rx;
        if (y < 2 && (x < 6 + y * 0 || x > 17)) continue;
        set(x, y, nx > 0.4 ? rs : nx < -0.3 && y < 4 ? rl : rb);
      }
    }
    // floppy tip and pompom
    rect(17, 0, 3, 2, rs); rect(19, 1, 2, 2, rs);
    rect(20, 2, 3, 3, fur); set(22, 4, furS);
    rect(3, 5, 18, 2, fur);
    rect(3, 6, 18, 1, furS);
    set(4, 5, fur);
  }

  if (look.hairStyle === 'long' && dir === 'up') {
    // seen from behind: the hair covers the back down to the waist
    for (let y = 16; y <= 23; y++) for (let x = 4 + (y >= 22 ? 1 : 0); x <= 19 - (y >= 22 ? 1 : 0); x++) set(x, y, x > 15 ? hs : hb);
  }

  // ---- face -----------------------------------------------------------------------
  if (dir !== 'up') {
    const eyes = dir === 'side' ? [16] : [7, 15];
    for (const ex of eyes) {
      rect(ex, 10, 2, 3, look.eyes);
      set(ex, 10, '#ffffff');
    }
    const blush = '#ff8f9c';
    if (look.stoic) {
      if (dir === 'side') set(18, 14, '#8a4a4a');
      else { set(11, 14, '#a8605a'); set(12, 14, '#a8605a'); }
    } else if (look.smirk && dir === 'down') {
      set(5, 13, blush); set(17, 13, blush);
      set(11, 14, '#a8605a'); set(12, 14, '#a8605a'); set(13, 13, '#a8605a');
    } else if (dir === 'side') { set(18, 13, blush); set(19, 13, blush); set(19, 14, '#b8505a'); set(10, 11, skS); set(10, 12, skS); }
    else {
      set(5, 13, blush); set(6, 13, blush); set(17, 13, blush); set(18, 13, blush);
      set(11, 14, '#b8505a'); set(12, 14, '#b8505a');
      if (look.grin) { set(9, 14, '#7a2e3a'); set(14, 14, '#7a2e3a'); rect(10, 14, 4, 1, '#ffffff'); rect(10, 15, 4, 1, '#7a2e3a'); }
      if (look.tongue) { set(10, 14, '#b8505a'); set(13, 14, '#b8505a'); set(11, 15, '#ff8fb0'); set(12, 15, '#ff8fb0'); set(12, 16, '#e0688f'); }
    }
    if (look.glasses) {
      const { rim, bottom, lens } = look.glasses;
      const lensAt = (x: number) => {
        rect(x, 9, 4, 1, rim);
        set(x - 1, 10, rim);
        for (let i = 0; i < 4; i++) for (let j = 10; j < 13; j++) if (get(x + i, j) === skB || get(x + i, j) === skS) set(x + i, j, lens);
        rect(x, 13, 4, 1, bottom);
      };
      if (dir === 'side') { lensAt(15); rect(11, 9, 4, 1, rim); }
      else { lensAt(6); lensAt(14); rect(10, 9, 4, 1, bottom); rect(3, 9, 3, 1, rim); rect(18, 9, 3, 1, rim); }
      // re-draw pupils over the lens tint
      for (const ex of eyes) { rect(ex, 10, 2, 3, look.eyes); set(ex, 10, '#ffffff'); }
    }
    if (look.shades) {
      const [lens, shine] = look.shades;
      if (dir === 'side') { rect(14, 10, 6, 3, lens); set(15, 10, shine); rect(9, 10, 5, 1, lens); }
      else {
        rect(5, 10, 6, 3, lens); rect(13, 10, 6, 3, lens); rect(11, 10, 2, 1, lens);
        rect(3, 10, 2, 1, lens); rect(19, 10, 2, 1, lens);
        set(6, 10, shine); set(7, 10, shine); set(14, 10, shine); set(15, 10, shine);
      }
    }
  }

  if (pose === 'shoot' && look.camera && dir === 'down') {
    // camera up in front of the eyes, lens toward us, flash bump on top
    const { body: [cb, cs], lens } = look.camera;
    rect(5, 9, 14, 6, cb); rect(5, 14, 14, 1, cs); rect(16, 9, 3, 6, cs);
    rect(7, 8, 3, 1, cs); rect(15, 8, 3, 1, '#d8dee8');
    rect(10, 9, 5, 5, '#15141c'); rect(11, 10, 3, 3, lens); set(11, 10, '#ffffff');
    rect(3, 11, 2, 3, skB); rect(19, 11, 2, 3, skS); // hands gripping the sides
  }

  if ((pose === 'mic' || pose === 'micHype') && dir === 'down') {
    // hand gripping a black mic, the grille right under the mouth
    rect(14, 15, 3, 2, skB); set(16, 16, skS);
    rect(13, 16, 1, 3, '#15141c'); set(14, 17, '#15141c');
    rect(12, 14, 3, 2, '#8a93a6'); set(12, 14, '#d8dee8');
  }

  if (pose === 'paper' && dir === 'down') {
    // a folded sheet of paper in the raised fist, flapping out to the side
    rect(0, 3, 4, 5, '#f4ead2'); rect(0, 7, 4, 1, '#d8c8a2'); set(3, 3, '#d8c8a2'); rect(1, 5, 2, 1, '#b8a88a');
    rect(2, 8, 3, 3, skB); set(2, 8, look.skin[0]);
  }
  if (pose === 'selfie' && dir === 'down') {
    // phone held up in front of the chest, back toward us: red case, camera lenses in the corner
    const [pc, ps] = look.phone ?? ['#d23b3b', '#9a2530'];
    rect(13, 12, 5, 8, pc); rect(17, 12, 1, 8, ps); rect(13, 19, 5, 1, ps);
    rect(14, 13, 2, 2, '#15141c'); set(14, 13, '#8a93a6');
    rect(15, 19, 3, 2, look.skin[1]); set(17, 20, look.skin[2]); // fingers round the bottom
  }
  if (pose === 'point' && dir === 'down') {
    // index finger resting on the cheek
    rect(3, 13, 2, 3, skB); set(4, 12, skB); set(3, 15, skS);
    // fist pointed at the viewer, finger tip toward us
    rect(15, 17, 3, 3, skB); set(17, 19, skS); set(16, 18, look.skin[0]); set(15, 17, skS);
  }

  // ---- outline pass ---------------------------------------------------------------
  const out: Grid = g.map((r) => r.slice());
  for (let y = minY; y < CHIBI_H; y++) {
    for (let x = 0; x < CHIBI_W; x++) {
      if (get(x, y)) continue;
      const n = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => get(x + dx, y + dy)).find((c) => c);
      if (n) out[y + HEADROOM][x] = outlineOf(n);
    }
  }

  for (let y = minY; y < CHIBI_H; y++) {
    for (let x = 0; x < CHIBI_W; x++) {
      const c = out[y + HEADROOM][x];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(ox + (flipX ? CHIBI_W - 1 - x : x), oy + y, 1, 1);
    }
  }
}

export const LOOKS = {
  player: {
    // Zeref (the player), from Khoi's photo: straight black hair with a long fringe, warm grin,
    // black crew-neck tee with a lime "anh Zeref" print on the chest (drawn on top in sprites.ts)
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'messy',
    top: ['#3a3a46', '#22222c', '#15141c'],
    sleeves: 'short',
    legs: ['#3b4a6b', '#2a3552'],
    shoes: ['#ffffff', '#cdd5e3'],
    eyes: '#2b1b3d',
  },
  jimmy: {
    skin: ['#ffd9b5', '#f2bd92', '#d8956a'],
    hair: ['#4a4a5c', '#1d1c26', '#0f0e16'],
    hairStyle: 'spiky',
    top: ['#ff5a45', '#e8302a', '#a81f26'],
    sleeves: 'short',
    legs: ['#34384f', '#23263a'],
    shoes: ['#ffffff', '#c9d2e0'],
    eyes: '#2b1b3d',
    glasses: { rim: '#15141c', bottom: '#d8dee8', lens: '#d6e8f4' },
    chain: '#e4e9f2',
  },
  huy: {
    skin: ['#f7d2ad', '#e6ae84', '#c4845d'],
    hair: ['#4d3c3e', '#231a1f', '#120c10'],
    hairStyle: 'messy',
    top: ['#4b4759', '#2d2a39', '#1b1925'], // black hoodie
    sleeves: 'long',
    legs: ['#3d4a66', '#2b344d'],
    shoes: ['#ececf2', '#b8bcc8'],
    eyes: '#2b1b3d',
    hood: { strings: '#d9d9e6' },
    tongue: true,
  },
  chinh: {
    // from Khoi's photo: short spiky black hair standing up, big grin, dark navy polo, black backpack
    skin: ['#ffd9b8', '#f0ba90', '#cf9168'],
    hair: ['#45424f', '#1c1b24', '#0e0d14'],
    hairStyle: 'spiky',
    top: ['#3d4866', '#26304a', '#181f33'],
    sleeves: 'short',
    legs: ['#5b5f6e', '#43465a'],
    shoes: ['#2b2b38', '#1a1a24'],
    eyes: '#2b1b3d',
    grin: true,
    collar: '#323d5c',
    straps: '#111118',
    camera: { body: ['#3a3a46', '#24242e'], lens: '#6fb7e8', strap: '#d23b3b' },
  },
  duy: {
    // from Khoi's photo: black cap, black rectangular glasses, tongue out, open navy jacket over the navy VinUni tee
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#45424f', '#1c1b24', '#0e0d14'],
    hairStyle: 'messy',
    top: ['#4a5a82', '#2f3d60', '#1e2843'], // jacket
    sleeves: 'long',
    legs: ['#3a3d4c', '#272938'],
    shoes: ['#f4f4f8', '#bcc2d0'],
    eyes: '#2b1b3d',
    glasses: { rim: '#15141c', bottom: '#15141c', lens: '#d6e8f4' },
    tongue: true,
    cap: { color: ['#4a4856', '#26252e', '#15141c'], brim: '#1c1b22' },
    openJacket: { tee: ['#1f2440', '#161a30'], lining: '#e8ecf4', print: ['#e8433a', '#f4f4f8'] },
  },
  chianh: {
    // from Khoi's photo: thick fluffy black hair, calm look, navy tee, black shorts, white socks + white crocs
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'messy',
    top: ['#3f4f7e', '#283660', '#1a2444'],
    sleeves: 'short',
    legs: ['#26252e', '#15141c'],
    shoes: ['#f6f6fa', '#c3c8d6'],
    eyes: '#2b1b3d',
    shorts: true,
    socks: '#ffffff',
  },
  duyd: {
    // no photo (Khoi: "quite tall", drawn 4 px taller in gfx/duyd.ts). Placeholder: messy dark hair, red scarf, green sweater, tan pants
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#5a4646', '#2e2224', '#181214'],
    hairStyle: 'messy',
    top: ['#4fb06a', '#2f8f4e', '#1f6b3a'],
    sleeves: 'long',
    legs: ['#c9a777', '#a3845a'],
    shoes: ['#6b3a22', '#4a2414'],
    eyes: '#2b1b3d',
    scarf: ['#e23b3b', '#a8253a'],
    grin: true,
  },
  nam: {
    // from Khoi's photo: thick fluffy black hair with a fringe, calm closed-mouth look, khaki shirt worn open over a white tee.
    // The "sigma" shades are not part of his look: they only drop on when his aura hits gold (see gfx/nam.ts)
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'messy',
    top: ['#dcc890', '#bfa866', '#94804a'],
    sleeves: 'long',
    legs: ['#34384f', '#23263a'],
    shoes: ['#2b2b38', '#1a1a24'],
    eyes: '#2b1b3d',
    stoic: true,
    openJacket: { tee: ['#f6f6fa', '#d6dae4'], lining: '#cdb676', print: ['#f6f6fa', '#f6f6fa'] },
  },
  hieu: {
    // from Khoi's photo (gym mirror selfie): black hair with a fringe, black rectangular glasses, black tank top,
    // big arms, black shorts, phone in a red case
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'messy',
    top: ['#3a3a46', '#22222c', '#15141c'],
    sleeves: 'none',
    buff: true,
    legs: ['#2b2b38', '#1a1a24'],
    shorts: true,
    socks: '#f4f6fb',
    shoes: ['#f4f6fb', '#c4ccd8'],
    eyes: '#2b1b3d',
    stoic: true,
    glasses: { rim: '#15141c', bottom: '#15141c', lens: '#e4ecf6' },
    phone: ['#c8323c', '#8a1f2a'],
  },
  kiet: {
    // from Khoi's photo: black cap, big friendly smile, white tee with thin navy stripes, black crossbody
    // bag strap, navy shorts, black socks and black-and-white trainers
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#45424f', '#1c1b24', '#0e0d14'],
    hairStyle: 'messy',
    top: ['#ffffff', '#f2f3f8', '#c9cfdc'],
    sleeves: 'short',
    legs: ['#34508a', '#243a68'],
    shoes: ['#2b2b38', '#f4f4f8'],
    eyes: '#2b1b3d',
    grin: true,
    shorts: true,
    socks: '#15141c',
    stripes: ['#2c3a6e', '#1d2752'],
    sling: '#15141c',
    // the cap is black in the photo; a touch of blue keeps it from melting into his hair
    cap: { color: ['#5a6284', '#363c58', '#22263a'], brim: '#1a1d2e' },
  },
  long: {
    // from Khoi's photo: short black hair, black rectangular glasses, round face with a calm little smile,
    // black zip hoodie with white drawstrings and a pink-and-white cloud print on the sleeve
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#45424f', '#1c1b24', '#0e0d14'],
    hairStyle: 'messy',
    top: ['#3e3d4a', '#24232e', '#15141c'],
    sleeves: 'long',
    legs: ['#34384f', '#23263a'],
    shoes: ['#2b2b38', '#1a1a24'],
    eyes: '#2b1b3d',
    glasses: { rim: '#15141c', bottom: '#15141c', lens: '#d6e8f4' },
    hood: { strings: '#f4f4f8' },
    sleevePrint: ['#f2a6b8', '#ffffff'],
  },
  bach: {
    // from Khoi's photo: short black side-swept hair, smug smirk, white short-sleeve school shirt with
    // blue-striped collar and sleeve trim, blue-and-white striped tie, navy trousers
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'messy',
    top: ['#ffffff', '#eef1f7', '#c3cadb'],
    sleeves: 'short',
    legs: ['#2f3a62', '#1f2746'],
    shoes: ['#2b2b38', '#1a1a24'],
    eyes: '#2b1b3d',
    collar: '#5b80c9',
    tie: ['#3d5fae', '#a9c1ec'],
    cuffs: '#5b80c9',
    smirk: true,
  },
  chau: {
    // from Khoi's photo: long straight black hair past the shoulders, thin wire glasses, big warm smile,
    // loose black tee with thin white stripes and a single white drawstring cord
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'long',
    top: ['#3e3d4a', '#24232e', '#15141c'],
    sleeves: 'short',
    legs: ['#5b7fb8', '#43649a'],
    shoes: ['#f4f4f8', '#bcc2d0'],
    eyes: '#2b1b3d',
    glasses: { rim: '#5a4038', bottom: '#6a5048', lens: '#dce9f5' },
    stripes: ['#eef1f7', '#c3cadb'],
    stripeGap: 3,
    cord: '#f4f4f8',
  },
  quan: {
    // from Khoi's photo: tall swept-up black hair, thin dark rectangular glasses, smug half-smile,
    // black suit open over a white shirt, thin black tie
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'quiff',
    top: ['#3a3a48', '#22222c', '#14141a'],
    sleeves: 'long',
    legs: ['#26252e', '#15141c'],
    shoes: ['#2b2b38', '#1a1a24'],
    eyes: '#2b1b3d',
    glasses: { rim: '#2b2b38', bottom: '#2b2b38', lens: '#dce9f5' },
    openJacket: { tee: ['#ffffff', '#dfe3ec'], lining: '#ffffff', print: ['#ffffff', '#ffffff'] },
    tie: ['#15141c', '#2b2b38'],
    smirk: true,
  },
  khoi: {
    // from Khoi's photo: thick messy black hair with a heavy fringe, side-eye with pressed lips,
    // black suit jacket open over a white shirt, thin black tie, black trousers
    skin: ['#ffdcbc', '#f2bf98', '#d0946c'],
    hair: ['#4a4450', '#211c24', '#110d14'],
    hairStyle: 'messy',
    top: ['#3e3d4a', '#24232e', '#15141c'],
    sleeves: 'long',
    legs: ['#2b2b38', '#1a1a24'],
    shoes: ['#2b2b38', '#111118'],
    eyes: '#2b1b3d',
    stoic: true,
    openJacket: { tee: ['#ffffff', '#d6dae4'], lining: '#ffffff', print: ['#ffffff', '#d6dae4'] },
    tie: ['#15141c', '#2b2b38'],
  },
} satisfies Record<string, Look>;
