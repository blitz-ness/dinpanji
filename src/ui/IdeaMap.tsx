import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { bestIdea, type Level, type PlacedIdea } from '@/core/habits/ideas';
import { Emblem } from '@/ui/icons/Emblem';

import { Button, Card } from './components';
import { useColors } from './theme';
import { Fold } from './today/Fold';
import { radius, space, type } from './tokens';

const LEVELS: Level[] = [1, 2, 3];

/** Tiny Habits' focus map: one tap places each idea by how much it helps and how easy it is, and the best one fills the form. */
export function IdeaMap({ ideas, onPick }: { ideas: { name: string; emoji: string }[]; onPick: (name: string) => void }) {
  const { t } = useTranslation();
  const colors = useColors();
  const [placed, setPlaced] = useState<PlacedIdea[]>([]);
  const next = ideas[placed.length];
  const best = bestIdea(placed);
  const emojiOf = (name: string) => ideas.find((i) => i.name === name)?.emoji ?? '';
  const muted = [type.caption, { color: colors.textMuted }];

  return (
    <Fold label={t('ideaMap.title')}>
      <Card>
        <Text accessibilityLiveRegion="polite" style={[type.bodyStrong, { color: colors.text }]}>
          {next ? t('ideaMap.where', { name: next.name }) : t('ideaMap.best', { name: best?.name ?? '' })}
        </Text>
        <Text style={muted}>{t('ideaMap.helpAxis')}</Text>
        <View style={styles.map}>
          {[...LEVELS].reverse().map((help) => (
            <View key={help} style={styles.row}>
              {LEVELS.map((ease) => {
                const here = placed.filter((p) => p.help === help && p.ease === ease);
                return (
                  <Pressable
                    key={ease}
                    accessibilityRole="button"
                    accessibilityLabel={[
                      t('ideaMap.cell', { help: t(`ideaMap.help${help}`), ease: t(`ideaMap.ease${ease}`) }),
                      ...here.map((p) => p.name),
                    ].join(', ')}
                    disabled={!next}
                    onPress={() => next && setPlaced([...placed, { name: next.name, help, ease }])}
                    style={({ pressed }) => [
                      styles.cell,
                      { backgroundColor: help * ease >= 6 ? colors.accentSoft : colors.surfaceMuted, opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    {here.map((p) => (
                      <View
                        key={p.name}
                        style={[styles.idea, { borderColor: !next && p.name === best?.name ? colors.accent : 'transparent' }]}
                      >
                        <Emblem emoji={emojiOf(p.name)} size={26} />
                      </View>
                    ))}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <Text style={[...muted, styles.right]}>{t('ideaMap.easeAxis')}</Text>
        {!next && best ? <Button label={t('ideaMap.use')} onPress={() => onPick(best.name)} /> : null}
        {placed.length > 0 ? <Button kind="quiet" label={t('ideaMap.again')} onPress={() => setPlaced([])} /> : null}
      </Card>
    </Fold>
  );
}

const styles = StyleSheet.create({
  map: { gap: space.xs },
  row: { flexDirection: 'row', gap: space.xs },
  cell: {
    flex: 1,
    minHeight: 72,
    borderRadius: radius.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  idea: { borderWidth: 2, borderRadius: radius.full, padding: 2 },
  right: { textAlign: 'right' },
});
