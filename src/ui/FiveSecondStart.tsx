import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from './components';
import { useFormat } from './format';
import { tick } from './motion';
import { useColors } from './theme';

/**
 * The 5 second rule (Mel Robbins): count down 5, 4, 3, 2, 1 and move before
 * the mind talks you out of it. One tap starts the count; at zero it says
 * what to do first.
 */
export function FiveSecondStart({ first, onGo }: { first: string; onGo?: () => void }) {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    if (left === null || left === 0) return;
    const id = setTimeout(() => {
      tick();
      setLeft(left - 1);
      if (left === 1) onGo?.();
    }, 1000);
    return () => clearTimeout(id);
  }, [left, onGo]);

  if (left === null) return <Button kind="quiet" label={t('detail.fiveStart')} onPress={() => setLeft(5)} />;
  return (
    <Text accessibilityLiveRegion="assertive" style={[styles.count, { color: left === 0 ? colors.accent : colors.text }]}>
      {left === 0 ? t('detail.go', { first }) : f.number(left)}
    </Text>
  );
}

const styles = StyleSheet.create({
  count: { fontSize: 40, fontWeight: '700', textAlign: 'center' },
});
