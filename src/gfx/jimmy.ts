import Phaser from 'phaser';
import { drawPixels, makeCanvasTexture } from './pixels';

/** Jimmy: short spiky black hair, half-rim glasses (black top, silver bottom), red tee, silver chain. */
export const JIMMY = {
  hair: '#17171c',
  hairHi: '#34343f',
  skin: '#eab98e',
  skinShade: '#d39d72',
  brow: '#1c1a1f',
  rim: '#141418',
  silver: '#cfd5de',
  lens: '#dcebf5',
  eye: '#2a2230',
  mouth: '#b86a5c',
  tee: '#e2382b',
  teeDark: '#a92a20',
  pants: '#2b2f3a',
  shoe: '#f4f4f4',
} as const;

const P: Record<string, string> = {
  h: JIMMY.hair, H: JIMMY.hairHi, s: JIMMY.skin, S: JIMMY.skinShade, k: JIMMY.brow, g: JIMMY.rim,
  c: JIMMY.silver, l: JIMMY.lens, e: JIMMY.eye, m: JIMMY.mouth, r: JIMMY.tee, R: JIMMY.teeDark,
  p: JIMMY.pants, w: JIMMY.shoe,
};

// 16x16, same scale as the player sprite
const HEAD = [
  '................',
  '.....h.hh.h.....',
  '....hhhhhhhh....',
  '...hhhHhhhHhh...',
  '...hhhhhhhhhh...',
  '...hssssssssh...',
  '...hgggccgggh...',
  '...scecsscecs...',
  '....sssmmsss....',
];
const IDLE = [
  ...HEAD,
  '....rcsssscr....',
  '...rrrcsscrrr...',
  '..srrrrccrrrrs..',
  '..srrrrrrrrrrs..',
  '...RRRRRRRRRR...',
  '....ppp..ppp....',
  '....www..www....',
];
// Double-biceps flex
const FLEX = [
  ...HEAD.slice(0, 7),
  '.s.scecsscecs.s.',
  '.s..sssmmsss..s.',
  '.ssrrcsssscrrss.',
  '...rrrcsscrrr...',
  '...rrrrccrrrr...',
  '...rrrrrrrrrr...',
  '...RRRRRRRRRR...',
  '....ppp..ppp....',
  '....www..www....',
];

// 24x24 dialogue portrait
const PORTRAIT = [
  '.......h..h..hh..h......',
  '.....h.hhhhhhhhhhhh.....',
  '....hhhhhhhhhhhhhhhh....',
  '...hhhhhHhhhhhhHhhhhh...',
  '...hhhhhhhhhhhhhhhhhh...',
  '...hhhhhhhhhhhhhhhhhh...',
  '...hhhhsshhhhhhsshhhh...',
  '...hssssssssssssssssh...',
  '...hsskkksssssskkkssh...',
  '...gggggggsccsggggggg...',
  '...slleellsssslleells...',
  '...SccccccssssccccccS...',
  '...ssssssssSSssssssss...',
  '...sssssssSSSSsssssss...',
  '....ssssssssssssssss....',
  '....sssssmmmmmmsssss....',
  '....ssssssssssssssss....',
  '.....ssssssssssssss.....',
  '......ssssssssssss......',
  '........ssssssss........',
  '.........cssssc.........',
  '...rrrrrrrcsscrrrrrrr...',
  '.rrrrrrrrrrccrrrrrrrrrr.',
  'rrrrrrrrrrrrrrrrrrrrrrrr',
];

export const JIMMY_KEY = 'jimmy';
export const JIMMY_PORTRAIT = 'jimmy-portrait';

export function generateJimmy(scene: Phaser.Scene): void {
  const tex = makeCanvasTexture(scene, JIMMY_KEY, 32, 16, (ctx) => {
    drawPixels(ctx, IDLE, P, 0, 0);
    drawPixels(ctx, FLEX, P, 16, 0);
  });
  tex.add(0, 0, 0, 0, 16, 16);
  tex.add(1, 0, 16, 0, 16, 16);
  makeCanvasTexture(scene, JIMMY_PORTRAIT, 24, 24, (ctx) => drawPixels(ctx, PORTRAIT, P));
}
