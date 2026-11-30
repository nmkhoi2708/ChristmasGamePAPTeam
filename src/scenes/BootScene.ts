import Phaser from 'phaser';
import { generateTileset } from '../gfx/tileset';
import { generatePlayer, generateProps } from '../gfx/sprites';
import { SCENES } from './keys';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.boot);
  }

  preload(): void {
    // Tiled map (public/assets/maps/village.json). Regenerate with `npm run gen:map` or edit in Tiled.
    this.load.tilemapTiledJSON('village', 'assets/maps/village.json');
  }

  create(): void {
    generateTileset(this);
    generatePlayer(this);
    generateProps(this);
    this.scene.start(SCENES.hub);
  }
}
