import * as Phaser from 'phaser';
import { StageScene } from './scenes/StageScene';
import { SCREEN_H, SCREEN_W } from './sim/constants';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: SCREEN_W,
  height: SCREEN_H,
  backgroundColor: '#cfc6b2',
  pixelArt: true,
  roundPixels: true,
  scale: {
    // the largest whole-number zoom that fits the window: no blurred pixels
    mode: Phaser.Scale.NONE,
    zoom: Phaser.Scale.MAX_ZOOM,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [StageScene],
});
