/**
 * Sound scenes for the focus timer: rain, forest wind or waves, looped quietly
 * while a block runs, or none. The loops are 30-second noise made for
 * Dinpanji (assets/sounds), so nothing is downloaded and nothing is licensed.
 * They mix with other audio, so music the person plays keeps playing.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export const SCENES = ['rain', 'forest', 'waves', 'off'] as const;
export type Scene = (typeof SCENES)[number];

export function isScene(value: unknown): value is Scene {
  return typeof value === 'string' && (SCENES as readonly string[]).includes(value);
}

const SOURCES: Record<Exclude<Scene, 'off'>, number> = {
  rain: require('../../../assets/sounds/rain.m4a'),
  forest: require('../../../assets/sounds/forest.m4a'),
  waves: require('../../../assets/sounds/waves.m4a'),
};

let player: AudioPlayer | null = null;
let playing: Scene = 'off';

/** Plays a scene on a loop, or stops with 'off'. Calling it again with the same scene does nothing. */
export function playScene(scene: Scene): void {
  if (scene === playing) return;
  stopScene();
  if (scene === 'off') return;
  try {
    void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
    player = createAudioPlayer(SOURCES[scene]);
    player.loop = true;
    player.volume = 0.6;
    player.play();
    playing = scene;
  } catch {
    player = null;
    playing = 'off';
  }
}

export function stopScene(): void {
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {
      // The player may already be gone; nothing to stop.
    }
  }
  player = null;
  playing = 'off';
}
