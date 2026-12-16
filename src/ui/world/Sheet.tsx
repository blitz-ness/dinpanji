import { StyleSheet, View } from 'react-native';

import { useColors } from '../theme';
import { radius } from '../tokens';

/** The page's own colour rising with round corners over the bottom of a scene. Put it last inside the scene. */
export function Sheet() {
  return <View style={[styles.sheet, { backgroundColor: useColors().background }]} />;
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 22,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
});
