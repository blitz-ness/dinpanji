import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TimeOfDay } from '@/core/habits/types';

import { Circle, G, Path, Svg } from '../pet/svg';
import { useColors } from '../theme';
import { minTouchTarget, radius, skies, space, type, world } from '../tokens';

const SKY: Record<TimeOfDay, string> = { morning: skies.dawn[1], afternoon: skies.day[1], evening: skies.night[1], anytime: world.shade };

/** Where the day stands: the sun coming up, high, the moon, or all of it for any time. */
function Sun({ part }: { part: TimeOfDay }) {
  const sun = world.moon;
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      {part === 'evening' ? (
        <Path d="M20 14.5A8.5 8.5 0 1 1 10 4a7 7 0 0 0 10 10.5z" fill={sun} />
      ) : part === 'anytime' ? (
        <Path
          d="M12 12c-2-3-3.5-4.5-5.5-4.5a4.5 4.5 0 0 0 0 9c2 0 3.5-1.5 5.5-4.5zM12 12c2-3 3.5-4.5 5.5-4.5a4.5 4.5 0 0 1 0 9c-2 0-3.5-1.5-5.5-4.5z"
          stroke={sun}
          strokeWidth={2.6}
          fill="none"
        />
      ) : part === 'morning' ? (
        <G>
          <Path d="M5 17a7 7 0 0 1 14 0z" fill={sun} />
          <Path d="M2 20.5h20M12 3v3.5M4 7.5l2 2M20 7.5l-2 2" stroke={sun} strokeWidth={2.4} strokeLinecap="round" fill="none" />
        </G>
      ) : (
        <G>
          <Circle cx={12} cy={12} r={5.5} fill={sun} />
          <Path
            d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.7 1.7M17.7 17.7l1.7 1.7M4.6 19.4l1.7-1.7M17.7 6.3l1.7-1.7"
            stroke={sun}
            strokeWidth={2.2}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      )}
    </Svg>
  );
}

/** The heading over one part of the day on Today. The part it is now is marked; the first one has the key to move habits. */
export function PartTitle({ part, now = false, onArrange }: { part: TimeOfDay; now?: boolean; onArrange?: () => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <View style={styles.row}>
      <View style={[styles.sky, { backgroundColor: SKY[part] }]}>
        <Sun part={part} />
      </View>
      <Text accessibilityRole="header" style={[type.heading, styles.name, { color: colors.text }]}>
        {t(`time.${part}`)}
      </Text>
      {now ? (
        <Text style={[type.caption, styles.now, { color: colors.warmText, backgroundColor: colors.warmSoft }]}>{t('today.now')}</Text>
      ) : null}
      {onArrange ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('today.arrange')}
          onPress={onArrange}
          style={({ pressed }) => [styles.arrange, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path
              d="M8 19V5M4.5 8.500L8 5l3.500 3.500M16 5v14M12.500 15.500L16 19l3.500-3.500"
              stroke={colors.accent}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  sky: { width: 30, height: 30, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  name: { flexShrink: 1 },
  arrange: { marginLeft: 'auto', width: minTouchTarget, height: minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  now: { borderRadius: radius.sm, overflow: 'hidden', paddingHorizontal: space.sm, paddingVertical: 2 },
});
