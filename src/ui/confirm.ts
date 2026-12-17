import { Alert, Platform } from 'react-native';

import { lockState } from '@/store/appLock';

/** Asks before something that can't be undone. Resolves true on yes, unless the app has locked meanwhile: the question stays above the lock screen. */
export function confirm(title: string, message: string, yes: string, no: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: no, style: 'cancel', onPress: () => resolve(false) },
      { text: yes, style: 'destructive', onPress: () => resolve(!lockState().locked) },
    ]);
  });
}
