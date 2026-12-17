/**
 * The tour: the pet goes from page to page and points at the real buttons, one sentence each. It
 * lights up what it talks about; when that can't be seen, the bubble stands in the middle instead.
 */
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bubbleSide, lightOn, TOUR, tourPlace, type Box } from '@/core/guide/guide';
import type { PetAct } from '@/core/pet/acts';
import { usePet, usePetSettings } from '@/store/hooks';

import { Button } from '../components';
import { useFormat } from '../format';
import { Pet } from '../pet/Pet';
import { Path, Svg } from '../pet/svg';
import { useColors } from '../theme';
import { maxContentWidth, radius, space, type } from '../tokens';
import { spotView, type Seen } from './guide';

const ACTS: readonly PetAct[] = ['wave', 'nod', 'think', 'look', 'hug', 'dance'];
const LOOK_EVERY = 120;
const LOOKS = 14;

const measure = (view: Seen) =>
  new Promise<Box>((ok) => view.measureInWindow((x, y, width, height) => ok({ x, y, width: width || 0, height: height || 0 })));

/** Everything but the lit-up box, as one shape. */
function shade({ x, y, width: w, height: h }: Box, width: number, height: number): string {
  const r = Math.min(24, w / 2, h / 2);
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return `M0 0H${width}V${height}H0z M${x + r} ${y}h${w - 2 * r}${arc(r, r)}v${h - 2 * r}${arc(-r, r)}h${2 * r - w}${arc(-r, -r)}v${2 * r - h}${arc(r, -r)}z`;
}

export function Tour({ hasHabits, onClose }: { hasHabits: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const pet = usePet();
  const settings = usePetSettings();
  const page = useRef<Seen>(null);
  const [at, setAt] = useState(0);
  const [light, setLight] = useState<{ at: number; box: Box | null } | null>(null);
  const step = TOUR[at]!;
  const end = at === TOUR.length - 1;
  const path = usePathname();
  const from = useRef(path);

  useEffect(() => {
    const place = tourPlace(from.current, path, step.path);
    if (place === 'there') from.current = path;
    else if (place === 'left') onClose();
  }, [onClose, path, step.path]);

  useEffect(() => {
    if (step.path === '/') router.dismissTo('/');
    else router.navigate(step.path);
    let alive = true;
    void (async () => {
      let last = '';
      // The page may still be sliding in, so it waits until the button has stopped moving.
      for (let i = 0; alive && step.spot && i < LOOKS; i++) {
        await new Promise((ok) => setTimeout(ok, LOOK_EVERY));
        const view = spotView(step.spot);
        if (!view || !page.current) continue;
        const [here, me] = await Promise.all([measure(view), measure(page.current)]);
        const box = lightOn({ ...here, x: here.x - me.x, y: here.y - me.y }, { width, height });
        if (box && JSON.stringify(box) === last) {
          if (alive) setLight({ at, box });
          return;
        }
        last = JSON.stringify(box);
      }
      if (alive) setLight({ at, box: null });
    })();
    return () => {
      alive = false;
    };
  }, [at, step, width, height]);

  const ready = light?.at === at;
  const box = ready ? light.box : null;
  const side = box ? bubbleSide(box, height) : null;
  const place =
    box && side === 'above'
      ? { bottom: height - box.y + space.md }
      : box
        ? { top: box.y + box.height + space.md }
        : { bottom: insets.bottom + height * 0.3 };
  const finish = () => {
    onClose();
    if (!hasHabits) router.push('/welcome');
  };

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View ref={page} collapsable={false} style={styles.page}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {box ? (
            <>
              <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                <Path d={shade(box, width, height)} fill="rgba(12,8,40,0.72)" fillRule="evenodd" />
              </Svg>
              <View style={[styles.ring, { left: box.x, top: box.y, width: box.width, height: box.height }]} />
            </>
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.dark]} />
          )}
        </View>
        {ready ? (
          <View style={[styles.holder, place]} pointerEvents="box-none">
            <View style={[styles.bubble, { backgroundColor: colors.surface }]}>
              <View style={styles.row}>
                {settings.hidden ? null : (
                  <Pet
                    stage={pet.stage}
                    mood="happy"
                    color={settings.color}
                    traits={[pet.trait, pet.secondTrait].filter((x) => x !== null)}
                    size={84}
                    cue={{ act: ACTS[at]!, n: at + 1 }}
                  />
                )}
                <Text accessibilityLiveRegion="polite" style={[type.bodyStrong, styles.grow, { color: colors.text }]}>
                  {t(`guide.tour.${step.key === 'main' && !hasHabits ? 'first' : step.key}`)}
                </Text>
              </View>
              <View style={[styles.row, styles.keys, (end || fontScale > 1) && styles.wrap]}>
                <Text
                  accessibilityLabel={t('guide.part', { n: f.number(at + 1), total: f.number(TOUR.length) })}
                  style={[type.caption, styles.fill, { color: colors.textMuted }]}
                >
                  {`${f.number(at + 1)}/${f.number(TOUR.length)}`}
                </Text>
                {end ? null : <Button kind="quiet" label={t('guide.skip')} onPress={onClose} />}
                {end ? (
                  <Button kind="primary" label={t(hasHabits ? 'guide.done' : 'guide.firstHabit')} onPress={finish} />
                ) : (
                  <Button kind="primary" label={t('guide.next')} onPress={() => setAt(at + 1)} />
                )}
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  dark: { backgroundColor: 'rgba(12,8,40,0.72)' },
  ring: { position: 'absolute', borderRadius: 24, borderWidth: 3, borderColor: '#FFFFFF' },
  holder: { position: 'absolute', left: 0, right: 0, paddingHorizontal: space.lg, alignItems: 'center' },
  bubble: { width: '100%', maxWidth: maxContentWidth, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  grow: { flex: 1 },
  fill: { flexGrow: 1 },
  keys: { gap: space.sm },
  wrap: { flexWrap: 'wrap', justifyContent: 'flex-end' },
});
