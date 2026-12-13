import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { MAX_PET_NAME_LENGTH, PET_COLORS, type PetColor } from '@/core/pet';
import { setPetColor, setPetHidden, setPetName } from '@/store/actions';
import { useAppStore, usePetSettings } from '@/store/hooks';
import { Card, Choice, Field, Screen, Toggle } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { type } from '@/ui/tokens';

export default function PetPrefs() {
  const { t } = useTranslation();
  const colors = useColors();
  const store = useAppStore();
  const pet = usePetSettings();
  const [petName, setPetNameText] = useState(pet.name);
  return (
    <Screen back title={t('settings.pet')}>
      <Card>
        <Field
          label={t('settings.petName')}
          placeholder={t('pet.defaultName')}
          value={petName}
          maxLength={MAX_PET_NAME_LENGTH}
          onChangeText={(v) => {
            setPetNameText(v);
            setPetName(store, v);
          }}
        />
        <Choice<PetColor>
          label={t('settings.petColor')}
          options={PET_COLORS.map((c) => ({ value: c, label: t(`petColor.${c}`) }))}
          value={pet.color}
          onChange={(c) => setPetColor(store, c)}
        />
        <Toggle label={t('settings.petShow')} value={!pet.hidden} onChange={(on) => setPetHidden(store, !on)} />
        <Text style={[type.caption, { color: colors.textMuted }]}>{t('settings.petHint')}</Text>
      </Card>
    </Screen>
  );
}
