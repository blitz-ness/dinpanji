import { lazy, Suspense } from 'react';
import { View } from 'react-native';

import type { PetArtProps } from './PetArt';

// The only import() of the drawing: anything several lazy chunks share would land in every web page's first load.
const LivePet = lazy(() => import('./LivePet').then((m) => ({ default: m.LivePet })));

/** The pet, holding its place until the drawing has loaded. Always use this, not LivePet or PetArt. */
export function Pet(props: PetArtProps) {
  return (
    <Suspense fallback={<View style={{ width: props.size, height: props.size }} />}>
      <LivePet {...props} />
    </Suspense>
  );
}
