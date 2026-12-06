import Phaser from 'phaser';
import { generateCampusTiles } from '../gfx/campusTiles';
import { generateCampusProps } from '../gfx/campusProps';
import { generatePackArt, generatePolaroidArt } from '../gfx/polaroids';
import { generatePlayer, generateProps } from '../gfx/sprites';
import { generateJimmy } from '../gfx/jimmy';
import { generateHuy } from '../gfx/huy';
import { generateChinh } from '../gfx/chinh';
import { generateDuy } from '../gfx/duy';
import { generateChiAnh } from '../gfx/chianh';
import { generateDuyD } from '../gfx/duyd';
import { generateNam, makeAuraTextures } from '../gfx/nam';
import { generateLong } from '../gfx/long';
import { generateMarket } from '../gfx/market';
import { generateKiet } from '../gfx/kiet';
import { generatePresent } from '../gfx/present';
import { generateBach } from '../gfx/bach';
import { generateQuan } from '../gfx/quan';
import { generateChau } from '../gfx/chau';
import { generateKhoi } from '../gfx/khoi';
import { generateHieu } from '../gfx/hieu';
import { generateZerefProps } from '../gfx/zeref';
import { SCENES } from './keys';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.boot);
  }

  preload(): void {
    // VinUni campus Tiled map (public/assets/maps/campus.json). Regenerate with `npm run gen:map`.
    this.load.tilemapTiledJSON('campus', 'assets/maps/campus.json');
  }

  create(): void {
    generateCampusTiles(this);
    generateCampusProps(this);
    generatePolaroidArt(this);
    generatePackArt(this);
    generatePlayer(this);
    generateProps(this);
    generateJimmy(this);
    generateHuy(this);
    generateChinh(this);
    generateDuy(this);
    generateChiAnh(this);
    generateDuyD(this);
    generateNam(this);
    makeAuraTextures(this);
    generateLong(this);
    generateMarket(this);
    generateKiet(this);
    generatePresent(this);
    generateBach(this);
    generateQuan(this);
    generateChau(this);
    generateKhoi(this);
    generateHieu(this);
    generateZerefProps(this);
    this.scene.start(SCENES.hub);
  }
}
