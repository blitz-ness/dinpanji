import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from './components';
import { Sheet } from './Sheet';
import { useColors } from './theme';
import { type } from './tokens';

/** The sheet behind an ⓘ: a title, the explanation and one way out. `art` is a picture above the title. */
export default function InfoSheet({ title, text, onClose, art }: { title: string; text: string; onClose: () => void; art?: ReactNode }) {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Sheet onClose={onClose} footer={<Button kind="primary" label={t('common.ok')} onPress={onClose} />}>
      {art ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.art}>
          {art}
        </View>
      ) : null}
      <Text accessibilityRole="header" style={[type.title, { color: colors.text }]}>
        {title}
      </Text>
      <Text style={[type.body, { color: colors.text }]}>{text}</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({ art: { alignItems: 'center' } });
