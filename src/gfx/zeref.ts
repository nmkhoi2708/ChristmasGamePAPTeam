import Phaser from 'phaser';
import { drawPixels, makeCanvasTexture, outlineCanvas } from './pixels';

export const ICECREAM_CART_KEY = 'icecream-cart';
export const TRIPOD_KEY = 'team-tripod';

const PAL: Record<string, string> = {
  o: '#2b1b3d', w: '#ffffff', g: '#cdd5e3', p: '#ff8fb0', P: '#e06a90', m: '#a8e6cf', M: '#6fc2a0',
  y: '#f2c14e', Y: '#c48a2a', r: '#e23b3b', R: '#a8253a', k: '#2a2230', K: '#15111a', s: '#6f6878', b: '#7a4524',
};

/** Props for the story's hidden spots: the Ice-Cream Night cart by the T dorm and the team's tripod at the Club Fair. */
export function generateZerefProps(scene: Phaser.Scene): void {
  // a little pushcart with a striped umbrella and three scoops on the counter
  makeCanvasTexture(scene, ICECREAM_CART_KEY, 20, 24, (ctx) => {
    drawPixels(ctx, [
      '.......y............',
      '....rrwwrrwwrr......',
      '..rrwwrrwwrrwwrr....',
      '.rrrwwrrwwrrwwrrr...',
      '........s...........',
      '........s...........',
      '........s...........',
      '........s...........',
      '....pp.mm.yy........',
      '...pPppmMmyYy.......',
      '..wwwwwwwwwwwwwwww..',
      '..wggggggggggggggw..',
      '..wgppppppppppppgw..',
      '..wgpPPPPPPPPPPpgw..',
      '..wgppppppppppppgw..',
      '..wggggggggggggggw..',
      '..wwwwwwwwwwwwwwww..',
      '..s..............s..',
      '..s..............s..',
      '.kKk............kKk.',
      '.KkK............KkK.',
      '....................',
      '....................',
      '....................',
    ], PAL);
    outlineCanvas(ctx, 20, 24);
  });
  // a camera on a tripod, the team's own booth at the Club Fair
  makeCanvasTexture(scene, TRIPOD_KEY, 10, 20, (ctx) => {
    drawPixels(ctx, [
      '..........',
      '.kkkkkk...',
      '.kKKKKkkk.',
      '.kKwwKkKk.',
      '.kKKKKkkk.',
      '.kkkkkk...',
      '....s.....',
      '....s.....',
      '....s.....',
      '...sss....',
      '...s.s....',
      '..s...s...',
      '..s...s...',
      '.s.....s..',
      '.s.....s..',
      's.......s.',
      '..........',
      '..........',
      '..........',
      '..........',
    ], PAL);
    outlineCanvas(ctx, 10, 20);
  });
}
