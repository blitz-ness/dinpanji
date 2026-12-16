import { lazy, Suspense } from 'react';
import { View } from 'react-native';

import type { PetArtProps } from './PetArt';

// The only import() of the drawing: anything several lazy chunks share would land in every web page's first load.
const PetArt = lazy(() => import('./PetArt').then((m) => ({ default: m.PetArt })));

/** The pet, holding its place until the drawing has loaded. Always use this, not PetArt. */
export function Pet(props: PetArtProps) {
  return (
    <Suspense fallback={<View style={{ width: props.size, height: props.size }} />}>
      <PetArt {...props} />
    </Suspense>
  );
}
