import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { dayKey } from '@/core/dates';
import { LICENCE_URL, MAKER, makerPhotoUrl, REPO_URL } from '@/core/feedback';

import { Card, List, MenuRow, Screen, SectionTitle } from '../components';
import { useColors } from '../theme';
import { radius, space, type } from '../tokens';
import { Logo, type LogoName } from './Logos';

/** Shown under the picture from GitHub: while that loads, and when there is no connection. */
const PHOTO = require('../../../assets/brand/maker.jpg') as number;
const MADE_WITH: readonly LogoName[] = ['React Native', 'Expo', 'TypeScript', 'Kotlin'];
const ALSO = 'Rust, Tauri, TinyBase, i18next, SQLite';

/** Names stay as their makers write them; only what they gave is translated. */
const THANKS = [
  { name: 'Open Library', gave: 'credits.books', url: 'https://openlibrary.org' },
  { name: 'Kokoro · hexgrad', gave: 'credits.voiceEn', url: 'https://huggingface.co/hexgrad/Kokoro-82M' },
  { name: 'Svara-TTS · Kenpath', gave: 'credits.voiceBn', url: 'https://huggingface.co/kenpath/svara-tts-v1' },
] as const;

/** Who made Sirel, and whose open work it stands on. */
export function CreditsScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  // Four in a row, or two where long names wouldn't fit.
  const across = useWindowDimensions().width < 360 ? '45%' : '22%';
  const [photo] = useState(() => makerPhotoUrl(dayKey(new Date())));
  const open = (url: string) => () => void Linking.openURL(url);
  return (
    <Screen back title={t('settings.credits')} scene="people" say={t('credits.say')}>
      <Card>
        <View style={styles.photo} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={PHOTO} style={styles.picture} />
          <Image source={{ uri: photo }} style={[StyleSheet.absoluteFill, styles.picture]} />
        </View>
        <Text style={[type.caption, styles.center, { color: colors.textMuted }]}>{t('credits.made')}</Text>
        <Text accessibilityRole="header" style={[type.title, styles.name, { color: colors.text }]}>
          {MAKER.name}
        </Text>
        <MenuRow title={t('credits.profile')} detail={MAKER.url.replace('https://', '')} onPress={open(MAKER.url)} />
        <MenuRow title={t('credits.code')} detail={t('credits.codeHint')} onPress={open(REPO_URL)} />
        <MenuRow title={t('credits.licence')} detail="Apache 2.0" onPress={open(LICENCE_URL)} />
      </Card>
      <SectionTitle>{t('credits.with')}</SectionTitle>
      <Card>
        <View style={styles.logos}>
          {MADE_WITH.map((name) => (
            <View key={name} style={[styles.logo, { width: across }]} accessible accessibilityLabel={name}>
              <View style={styles.tile}>
                <Logo name={name} size={36} />
              </View>
              <Text style={[type.caption, styles.center, { color: colors.text }]}>{name}</Text>
            </View>
          ))}
        </View>
        <Text style={[type.body, styles.center, { color: colors.text }]}>{t('credits.also', { names: ALSO })}</Text>
        <Text style={[type.caption, styles.center, { color: colors.textMuted }]}>{t('credits.marks')}</Text>
      </Card>
      <SectionTitle>{t('credits.thanks')}</SectionTitle>
      <List>
        {THANKS.map((x) => (
          <MenuRow key={x.name} title={x.name} detail={t(x.gave)} onPress={open(x.url)} />
        ))}
      </List>
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { width: 96, height: 96, borderRadius: radius.full, overflow: 'hidden', alignSelf: 'center' },
  picture: { width: 96, height: 96 },
  center: { textAlign: 'center' },
  logos: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  logo: { alignItems: 'center', gap: space.xs },
  tile: { width: 64, height: 64, borderRadius: radius.lg, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  name: { textAlign: 'center', marginBottom: space.sm },
});
