import Phaser from 'phaser';
import { makeCanvasTexture } from './pixels';

export const PRESENT_KEY = 'friend-present';

/** A small wrapped present (12x12) for the presents hidden around campus. */
export function generatePresent(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, PRESENT_KEY, 12, 12, (ctx) => {
    ctx.fillStyle = '#3a1020'; ctx.fillRect(0, 3, 12, 9); // outline
    ctx.fillStyle = '#d23b5a'; ctx.fillRect(1, 4, 10, 7); // box
    ctx.fillStyle = '#a82a45'; ctx.fillRect(1, 9, 10, 2); // shade
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(5, 4, 2, 7); ctx.fillRect(1, 6, 10, 1); // ribbon
    ctx.fillRect(3, 1, 2, 3); ctx.fillRect(7, 1, 2, 3); ctx.fillRect(5, 2, 2, 2); // bow
  });
}
