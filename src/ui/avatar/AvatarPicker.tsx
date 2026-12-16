import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AVATARS, type ShownAvatar } from '@/core/avatar/avatar';
import { Button } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { minTouchTarget, space, type } from '@/ui/tokens';

import { AvatarArt } from './Avatar';
import { chooseAvatar, uploadPhoto, useAvatar } from './store';

const SIZE = 52;

/** The Google photo, the person's own photo and the drawings, with a way to choose another photo. */
export function AvatarPicker() {
  const { t } = useTranslation();
  const colors = useColors();
  const { state, shown } = useAvatar();
  const [failed, setFailed] = useState(false);

  const same = (a: ShownAvatar) =>
    a.kind === 'image' ? shown.kind === 'image' && shown.ref === a.ref : shown.kind === 'drawing' && shown.emoji === a.emoji;
  const options: { choice: string; art: ShownAvatar; label: string }[] = [
    ...(state.google ? [{ choice: 'google', art: { kind: 'image', ref: state.google } as const, label: t('avatar.google') }] : []),
    ...(state.photo ? [{ choice: 'photo', art: { kind: 'image', ref: state.photo } as const, label: t('avatar.own') }] : []),
    ...AVATARS.map((emoji, i) => ({
      choice: emoji as string,
      art: { kind: 'drawing', emoji } as const,
      label: t('avatar.drawing', { n: i + 1 }),
    })),
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={t('avatar.change')}>
        {options.map((o) => (
          <Pressable
            key={o.choice}
            accessibilityRole="radio"
            accessibilityState={{ checked: same(o.art) }}
            aria-checked={same(o.art)}
            accessibilityLabel={o.label}
            onPress={() => chooseAvatar(o.choice)}
            style={[styles.option, { borderColor: same(o.art) ? colors.accent : 'transparent' }]}
          >
            <AvatarArt shown={o.art} size={SIZE} />
          </Pressable>
        ))}
      </View>
      <Button
        kind="secondary"
        label={t('avatar.upload')}
        onPress={() => {
          setFailed(false);
          uploadPhoto().catch(() => setFailed(true));
        }}
      />
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={[type.caption, { color: colors.danger }]}>
          {t('avatar.failed')}
        </Text>
      ) : null}
      <Text style={[type.caption, { color: colors.textMuted }]}>{t('avatar.stays')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md, alignSelf: 'stretch' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  option: { minWidth: minTouchTarget, minHeight: minTouchTarget, borderWidth: 3, borderRadius: SIZE, padding: 2 },
});
