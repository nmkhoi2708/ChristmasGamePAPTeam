import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { HubScene } from './scenes/HubScene';
import { HudScene } from './scenes/HudScene';
import { BenchPressScene } from './scenes/BenchPressScene';
import { SixSevenScene } from './scenes/SixSevenScene';
import { BirdPhotoScene } from './scenes/BirdPhotoScene';
import { SnowmanDashScene } from './scenes/SnowmanDashScene';
import { GiftDropScene } from './scenes/GiftDropScene';
import { DoodleNoelScene } from './scenes/DoodleNoelScene';
import { AuraFarmScene } from './scenes/AuraFarmScene';
import { BlockExamScene } from './scenes/BlockExamScene';
import { SnowForecastScene } from './scenes/SnowForecastScene';
import { PostcardsScene } from './scenes/PostcardsScene';
import { FeastFallScene } from './scenes/FeastFallScene';
import { MirrorCheckScene } from './scenes/MirrorCheckScene';
import { HypeNightScene } from './scenes/HypeNightScene';
import { MemoryBoardScene } from './scenes/MemoryBoardScene';
import { PackOpenScene } from './scenes/PackOpenScene';
import { TutorQuizScene } from './scenes/TutorQuizScene';
import { DinnerScene } from './scenes/DinnerScene';
import { LastClassScene } from './scenes/LastClassScene';
import { FinaleScene } from './scenes/FinaleScene';
import { BackpackScene } from './scenes/BackpackScene';
import { GuideScene } from './scenes/GuideScene';

export const GAME_W = 960;
export const GAME_H = 540;

// Phaser renders text to canvases once, so the pixel fonts must be ready before the first scene.
async function loadFonts(): Promise<void> {
  const fonts = ['16px "Pixelify Sans"', 'bold 16px "Pixelify Sans"', '16px "Press Start 2P"'];
  const timeout = new Promise<void>((r) => setTimeout(r, 3000));
  await Promise.race([Promise.all(fonts.map((f) => document.fonts.load(f))).then(() => undefined), timeout]).catch(() => undefined);
}
await loadFonts();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#0b1626',
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, HubScene, HudScene, BenchPressScene, SixSevenScene, BirdPhotoScene, SnowmanDashScene, GiftDropScene, DoodleNoelScene, AuraFarmScene, HypeNightScene, BlockExamScene, PostcardsScene, SnowForecastScene, FeastFallScene, MirrorCheckScene, MemoryBoardScene, PackOpenScene, TutorQuizScene, FinaleScene, BackpackScene, LastClassScene, DinnerScene, GuideScene],
});

// Handy for poking at scenes from the browser console during development
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
