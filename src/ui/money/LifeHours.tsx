import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { lifeMinutes, normalisePay, parseAmount } from '@/core/money/money';
import { readPay, writePay } from '@/store/pay';

import { Button, Card, Field, SectionTitle } from '../components';
import { useDuration } from '../format';
import { useColors } from '../theme';
import { type } from '../tokens';

/** What something costs in hours of work (Your Money or Your Life). */
export function LifeHours() {
  const { t } = useTranslation();
  const colors = useColors();
  const duration = useDuration();
  const [pay, setPay] = useState(readPay);
  const [month, setMonth] = useState('');
  const [hours, setHours] = useState('');
  const [price, setPrice] = useState('');
  const [open, setOpen] = useState(false);
  const typed = normalisePay({ month: parseAmount(month), hours: parseAmount(hours) });
  const minutes = pay ? lifeMinutes(parseAmount(price), pay) : 0;

  return (
    <>
      <SectionTitle info={t('lifeHours.info')}>{t('lifeHours.title')}</SectionTitle>
      <Card>
        {pay ? (
          <>
            <Field label={t('lifeHours.price')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" maxLength={14} />
            {minutes > 0 ? (
              <Text accessibilityLiveRegion="polite" style={[type.heading, { color: colors.text }]}>
                {t('lifeHours.cost', { time: duration(minutes) })}
              </Text>
            ) : null}
            <View style={styles.row}>
              <Button
                kind="quiet"
                label={t('lifeHours.forget')}
                onPress={() => {
                  writePay(null);
                  setPay(null);
                  setOpen(true);
                  setPrice('');
                }}
              />
            </View>
          </>
        ) : !open ? (
          <Button label={t('lifeHours.start')} onPress={() => setOpen(true)} />
        ) : (
          <>
            <Field label={t('lifeHours.month')} value={month} onChangeText={setMonth} keyboardType="decimal-pad" maxLength={14} />
            <Field
              label={t('lifeHours.hours')}
              hint={t('lifeHours.hoursHint')}
              value={hours}
              onChangeText={setHours}
              keyboardType="decimal-pad"
              maxLength={5}
            />
            <Text style={[type.caption, { color: colors.textMuted }]}>{t('lifeHours.private')}</Text>
            <Button
              label={t('money.save')}
              disabled={!typed}
              onPress={() => {
                writePay(typed);
                setPay(typed);
                setMonth('');
                setHours('');
              }}
            />
          </>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
