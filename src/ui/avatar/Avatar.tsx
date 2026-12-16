import { useState } from 'react';
import { Image, View } from 'react-native';

import { AVATARS, type ShownAvatar } from '@/core/avatar/avatar';
import { Emblem } from '@/ui/icons/Emblem';
import { useColors } from '@/ui/theme';

import { photoUri } from './photo';
import { useAvatar } from './store';

/** A picture in a circle. Decorative: say whose it is beside it. A photo that can't be opened shows the default drawing. */
export function AvatarArt({ shown, size }: { shown: ShownAvatar; size: number }) {
  const colors = useColors();
  const [broken, setBroken] = useState<string | null>(null);
  const ref = shown.kind === 'image' && shown.ref !== broken ? shown.ref : null;
  const circle = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View
      style={[circle, { backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
    >
      {ref ? (
        <Image source={{ uri: photoUri(ref) }} style={circle} resizeMode="cover" resizeMethod="resize" onError={() => setBroken(ref)} />
      ) : (
        <Emblem emoji={shown.kind === 'drawing' ? shown.emoji : AVATARS[0]} size={Math.round(size * 0.66)} />
      )}
    </View>
  );
}

/** The person's own picture. */
export function Avatar({ size }: { size: number }) {
  return <AvatarArt shown={useAvatar().shown} size={size} />;
}
