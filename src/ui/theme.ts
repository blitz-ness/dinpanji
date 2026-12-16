import { useColorScheme } from 'react-native';

import { palette, type Colors } from './tokens';

/** Colours for the current light or dark mode. */
export function useColors(): Colors {
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}
