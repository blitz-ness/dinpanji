import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ICON_INSET, IconSquare, List, MenuRow } from '../components';
import { useSync } from '@/store/SyncProvider';

import { Avatar } from '../avatar/Avatar';
import type { Tint } from '../tokens';
import { Icon, type IconName } from './Icon';

const ROWS: { icon: IconName; tint: Tint; title: string; href: Href }[] = [
  { icon: 'bolt', tint: 'indigo', title: 'settings.adhd', href: '/prefs/focus-support' },
  { icon: 'balance', tint: 'blue', title: 'settings.work', href: '/prefs/work-life' },
  { icon: 'paw', tint: 'orange', title: 'settings.pet', href: '/prefs/pet' },
  { icon: 'sprout', tint: 'green', title: 'settings.habits', href: '/prefs/habits' },
  { icon: 'data', tint: 'teal', title: 'settings.dataRow', href: '/prefs/data' },
  { icon: 'help', tint: 'grey', title: 'settings.help', href: '/prefs/help' },
  { icon: 'health', tint: 'pink', title: 'settings.credits', href: '/prefs/credits' },
];

/** The person first, then the settings pages, one drawn icon and a short name each. */
export function SettingsMenu() {
  const { t } = useTranslation();
  const { view } = useSync();
  return (
    <List inset={ICON_INSET}>
      <MenuRow
        icon={<Avatar size={32} />}
        title={t('settings.profile')}
        detail={'email' in view ? view.email : undefined}
        onPress={() => router.push('/profile')}
      />
      {ROWS.map((row) => (
        <MenuRow
          key={row.title}
          icon={
            <IconSquare tint={row.tint}>
              <Icon name={row.icon} color="#FFFFFF" size={21} />
            </IconSquare>
          }
          title={t(row.title)}
          onPress={() => router.push(row.href)}
        />
      ))}
    </List>
  );
}
