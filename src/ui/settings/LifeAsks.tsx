import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { useValue } from 'tinybase/ui-react';

import { useLifeNow } from '@/reminders/lifeNow';
import { hasPermission, requestPermission, supported } from '@/reminders/notify';
import { useAppStore } from '@/store/hooks';
import { VALUES } from '@/store/rows';

import { Button, Card, SectionTitle, Toggle } from '../components';
import { useFormat } from '../format';
import { useColors } from '../theme';
import { space, type } from '../tokens';

/** Whether the app asks about the Life areas, and when it would ask about each today. */
export function LifeAsks() {
  const { t } = useTranslation();
  const f = useFormat();
  const colors = useColors();
  const store = useAppStore();
  const on = useValue(VALUES.lifeAsksOff) !== true;
  const times = [...useLifeNow().times].sort((a, b) => a.minute - b.minute);

  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    if (!supported) return;
    const check = () => void hasPermission().then(setAllowed, () => undefined);
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, []);
  const allow = async () => {
    const yes = await requestPermission().catch(() => false);
    setAllowed(yes);
    // Once refused, the phone no longer asks; only its settings can allow it.
    if (!yes) await Linking.openSettings().catch(() => undefined);
  };

  return (
    <>
      <SectionTitle info={t(supported ? 'asks.howPhone' : 'asks.howWeb')}>{t('asks.title')}</SectionTitle>
      <Card>
        <Toggle
          label={t('asks.on')}
          hint={t('asks.onHint')}
          value={on}
          onChange={(v) => (v ? store.delValue(VALUES.lifeAsksOff) : store.setValue(VALUES.lifeAsksOff, true))}
        />
        {on && !allowed ? <Button label={t('asks.allow')} onPress={() => void allow()} /> : null}
        {on
          ? times.map((x) => (
              <View key={x.key} style={styles.row}>
                <Text style={[type.body, styles.name, { color: colors.text }]}>
                  {t(x.key === 'intention' || x.key === 'attention' ? `asks.${x.key}.name` : `nav.${x.key}`)}
                </Text>
                <View style={styles.when}>
                  <Text style={[type.label, { color: colors.text }]}>{f.time(Math.floor(x.minute / 60), x.minute % 60)}</Text>
                  <Text style={[type.caption, { color: colors.textMuted }]}>{t(x.learned ? 'asks.learned' : 'asks.guess')}</Text>
                </View>
              </View>
            ))
          : null}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
  when: { alignItems: 'flex-end' },
});
