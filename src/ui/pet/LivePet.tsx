import { PetArt, type PetArtProps } from './PetArt';
import { usePetCondition } from './usePetCondition';

/** The pet, moving the way you feel today. */
export function LivePet(props: PetArtProps) {
  return <PetArt {...props} condition={usePetCondition()} />;
}
