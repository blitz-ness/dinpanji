/**
 * The sound of the intro clip: music, effects and the pet's voice, mixed into one track for each
 * language so nothing can drift apart. How they were made is in assets/sounds/README.md.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const TRACKS = {
  en: require('../../../assets/sounds/intro-en.m4a') as number,
  bn: require('../../../assets/sounds/intro-bn.m4a') as number,
};

export interface IntroSound {
  setOn(on: boolean): void;
  stop(): void;
}

const NONE: IntroSound = { setOn: () => undefined, stop: () => undefined };

/**
 * Plays along with the clip.
 * @param clipSeconds how far the clip is, so a track that starts late still starts at the right place
 * @param onBlocked the browser wants a tap before it plays anything
 */
export function playIntroSound(language: string, clipSeconds: () => number, onBlocked: () => void): IntroSound {
  let player: AudioPlayer;
  try {
    // Quiet when the phone is on silent, and beside whatever the person is already playing.
    void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
    player = createAudioPlayer(language.startsWith('bn') ? TRACKS.bn : TRACKS.en, { updateInterval: 250 });
  } catch {
    return NONE;
  }
  let on = true;
  let started = false;
  const start = () => {
    started = true;
    // Past the end there is nothing left to hear, and a browser would begin again.
    if (player.duration > 0 && clipSeconds() >= player.duration) return;
    void player
      .seekTo(clipSeconds())
      .catch(() => undefined)
      .then(() => on && player.play());
  };
  const sub = player.addListener('playbackStatusUpdate', (status) => {
    if (status.error) {
      on = false;
      onBlocked();
    } else if (status.isLoaded && !started) start();
  });
  if (player.isLoaded) start();
  return {
    setOn(next) {
      on = next;
      if (next) start();
      else player.pause();
    },
    stop() {
      on = false;
      sub.remove();
      try {
        player.pause();
        player.remove();
      } catch {
        // The player may already be gone; nothing to stop.
      }
    },
  };
}
