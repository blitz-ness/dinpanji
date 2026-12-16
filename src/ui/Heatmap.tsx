import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { HeatCell } from '@/core/habits/stats';

import { useFormat } from './format';
import { useColors } from './theme';
import { maxContentWidth, radius, space, type } from './tokens';

/**
 * Weeks as columns, days as rows. One hue at four strengths, so it reads in
 * every kind of colour vision; tapping a day shows its exact numbers. Shows the newest weeks that fit.
 */
export function Heatmap({ weeks, weekStart }: { weeks: HeatCell[][]; weekStart: number }) {
  const colors = useColors();
  const { t } = useTranslation();
  const f = useFormat();
  const [selected, setSelected] = useState<HeatCell | null>(null);

  const room = Math.min(useWindowDimensions().width, maxContentWidth) - 4 * space.lg - LABEL;
  const shown = weeks.slice(-Math.max(1, Math.floor(room / (CELL + GAP))));

  const levelOpacity = (v: number) => (v >= 1 ? 1 : v >= 0.5 ? 0.6 : v > 0 ? 0.3 : 0);

  const describe = (c: HeatCell) => {
    if (c.value === null) return t('stats.cellOutside', { date: f.shortDate(c.day) });
    if (c.rest) return t('stats.cellRest', { date: f.shortDate(c.day) });
    return t('stats.cellValue', { date: f.shortDate(c.day), percent: f.percent(c.value) });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        <View style={styles.column}>
          {Array.from({ length: 7 }, (_, i) => (
            <Text
              key={i}
              style={[type.caption, styles.label, { color: colors.textMuted }]}
              importantForAccessibility="no"
              numberOfLines={1}
            >
              {i % 2 === 0 ? f.weekdayName((weekStart + i) % 7).slice(0, 2) : ''}
            </Text>
          ))}
        </View>
        {shown.map((week) => (
          <View key={week[0]!.day} style={styles.column}>
            {week.map((c) => (
              <Pressable
                key={c.day}
                accessibilityRole="button"
                accessibilityLabel={describe(c)}
                onPress={() => setSelected(c)}
                style={[
                  styles.cell,
                  { borderColor: colors.border },
                  c.value === null && { opacity: 0.25 },
                  selected?.day === c.day && { borderColor: colors.text, borderWidth: 2 },
                ]}
              >
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      borderRadius: 3,
                      backgroundColor: c.rest ? colors.warm : colors.accent,
                      opacity: c.rest ? 0.35 : levelOpacity(c.value ?? 0),
                    },
                  ]}
                />
              </Pressable>
            ))}
          </View>
        ))}
      </View>
      <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.textMuted }]}>
        {selected ? describe(selected) : t('stats.tapCell')}
      </Text>
    </View>
  );
}

const CELL = 14;
const GAP = 3;
const LABEL = 24;

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  grid: { flexDirection: 'row', gap: GAP },
  column: { gap: GAP },
  label: { height: CELL, lineHeight: CELL, fontSize: 10, width: LABEL },
  cell: { width: CELL, height: CELL, borderRadius: radius.sm / 2, borderWidth: 1 },
});
