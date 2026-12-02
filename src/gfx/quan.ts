import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';
import { CHIBI_H, CHIBI_W, HEADROOM, LOOKS, drawChibi, type Look } from './chibi';

export const QUAN_KEY = 'quan';
export const QUAN_PORTRAIT = 'quan-portrait';
/** His swept-up hair rises above the normal 32 px box, so his sprite has a few rows of headroom. */
export const QUAN_H = CHIBI_H + HEADROOM;
export const ELF_KEY = 'elf-reviewer';

/** An elf peer reviewer: green hat, red scarf, three slightly different elves (frames 0-2). */
const ELF: Look = {
  skin: ['#ffe2c4', '#ffcfa3', '#eaa47c'],
  hair: ['#e0b070', '#c08a48', '#8f6330'],
  hairStyle: 'santaHat',
  top: ['#4fbf6b', '#2f9a52', '#1f6b3a'],
  sleeves: 'long',
  legs: ['#e23b3b', '#a8253a'],
  shoes: ['#6b3a22', '#4a2414'],
  eyes: '#2b1b3d',
  hat: { red: ['#4fbf6b', '#2f9a52', '#1f6b3a'], fur: ['#ffffff', '#cdd9ee'] },
  coatTrim: '#f2c14e',
};

/**
 * Quan in the shared chibi style, from Khoi's photo.
 * Frame 0 idle, frame 1 his photo pose (paper thrown up in the air), frame 2 cheering.
 */
export function generateQuan(scene: Phaser.Scene): void {
  const poses = ['idle', 'paper', 'sixA'] as const;
  const tex = makeCanvasTexture(scene, QUAN_KEY, CHIBI_W * poses.length, QUAN_H, (ctx) => {
    poses.forEach((p, i) => drawChibi(ctx, LOOKS.quan, 'down', p, CHIBI_W * i, HEADROOM));
  });
  poses.forEach((_, i) => tex.add(i, 0, CHIBI_W * i, 0, CHIBI_W, QUAN_H));
  makeCanvasTexture(scene, QUAN_PORTRAIT, CHIBI_W, 24, (ctx) => drawChibi(ctx, LOOKS.quan, 'down', 'idle', 0, 2));

  const looks: Look[] = [ELF, { ...ELF, hair: ['#8a5a3b', '#6b4329', '#4a2c1a'], glasses: { rim: '#2b2b38', bottom: '#2b2b38', lens: '#dce9f5' } },
    { ...ELF, hair: ['#f4e0a0', '#e0c070', '#b8964a'], top: ['#ff6a5c', '#e23b3b', '#a8253a'], legs: ['#2f9a52', '#1f6b3a'] }];
  const elf = makeCanvasTexture(scene, ELF_KEY, CHIBI_W * 3, CHIBI_H, (ctx) => looks.forEach((l, i) => drawChibi(ctx, l, 'down', 'idle', CHIBI_W * i, 0)));
  looks.forEach((_, i) => elf.add(i, 0, CHIBI_W * i, 0, CHIBI_W, CHIBI_H));
}
