import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card, MenuRow } from '../components';
import { useColors } from '../theme';
import { Icon, type IconName } from './Icon';

const ROWS: { icon: IconName; title: string; href: Href }[] = [
  { icon: 'bolt', title: 'settings.adhd', href: '/prefs/focus-support' },
  { icon: 'balance', title: 'settings.work', href: '/prefs/work-life' },
  { icon: 'paw', title: 'settings.pet', href: '/prefs/pet' },
  { icon: 'sprout', title: 'settings.habits', href: '/prefs/habits' },
  { icon: 'data', title: 'settings.dataRow', href: '/prefs/data' },
  { icon: 'help', title: 'settings.help', href: '/prefs/help' },
];

/** The settings pages, one drawn icon and a short name each. */
export function SettingsMenu() {
  const { t } = useTranslation();
  const colors = useColors();
  return (
    <Card>
      {ROWS.map((row) => (
        <MenuRow
          key={row.title}
          icon={<Icon name={row.icon} color={colors.accent} size={24} />}
          title={t(row.title)}
          onPress={() => router.push(row.href)}
        />
      ))}
    </Card>
  );
}
