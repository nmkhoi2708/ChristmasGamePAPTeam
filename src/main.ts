import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { HubScene } from './scenes/HubScene';
import { HudScene } from './scenes/HudScene';
import { SnowballTossScene } from './scenes/SnowballTossScene';

export const GAME_W = 960;
export const GAME_H = 540;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0b1626',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, HubScene, HudScene, SnowballTossScene],
});

// Handy for poking at scenes from the browser console during development
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
