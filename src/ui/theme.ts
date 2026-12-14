import { useColorScheme } from 'react-native';

import { elevation, palette, type Colors } from './tokens';

/** Colours for the current light or dark mode. */
export function useColors(): Colors {
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}

/** The shadow, or in dark mode the hairline border, for a card (`raised`) or the tab bar (`float`). */
export function useElevation(level: 'raised' | 'float' = 'raised') {
  const colors = useColors();
  return elevation(level, colors === palette.dark, colors.border);
}
