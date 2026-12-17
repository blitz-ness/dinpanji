import { Platform, Share } from 'react-native';

/** Opens the phone's share sheet. Browsers without one copy the text instead; true means it was copied. */
export async function shareText(message: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator.share !== 'function') {
    return navigator.clipboard.writeText(message).then(
      () => true,
      () => false,
    );
  }
  await Share.share({ message }).catch(() => undefined);
  return false;
}
