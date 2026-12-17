/**
 * The sound scene row on a running focus block (borrowed from Calm): Rain,
 * Forest, Waves or Off. The choice is kept, and the sound plays only while the
 * block runs. Loaded with import(), so the audio code loads only here.
 */
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useValue } from 'tinybase/ui-react';

import { useAppStore } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { Choice } from '../components';
import { isScene, playScene, SCENES, stopScene, type Scene } from './sound';

// Loaded from here too, so that on the web the sound library sits in this one chunk and not in the first load.
export { playIntroSound } from '../guide/introSound';

export function FocusScenes({ running }: { running: boolean }) {
  const { t } = useTranslation();
  const store = useAppStore();
  const saved = useValue(VALUES.focusSound);
  const scene: Scene = isScene(saved) ? saved : 'off';

  useEffect(() => {
    if (running) playScene(scene);
    else stopScene();
  }, [running, scene]);
  useEffect(() => stopScene, []);

  return (
    <Choice
      label={t('focusSound.sound')}
      options={SCENES.map((s) => ({ value: s, label: t(`focusSound.scene.${s}`) }))}
      value={scene}
      onChange={(s) => store.setValue(VALUES.focusSound, s)}
    />
  );
}
