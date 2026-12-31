// Fra- og til-dato i en vanlig månedskalender (Rikard 31. des). To felt viser datoene, og feltet
// med ramme er det neste trykk i kalenderen setter. `single` = bare én dag (F1 og F2).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { colors, radius } from '@/components/ui';
import { font, textScale } from '@/config/typography';
import { longDay, weekNumber } from '@/lib/calendar';
import { dayLabel, monthOf } from '@/lib/chat';
import {
  addMonths,
  monthTitle,
  monthWeeks,
  pickRange,
  rangeDays,
  type DateRange,
  type RangeEnd,
} from '@/lib/dateRange';

const LETTERS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];

export function DateRangePicker({
  range,
  onChange,
  min,
  max,
  today,
  single,
}: {
  range: DateRange;
  onChange: (r: DateRange) => void;
  /** Første og siste dag man kan velge. */
  min: string;
  max: string;
  today: string;
  single?: boolean;
}) {
  const [end, setEnd] = useState<RangeEnd>('from');
  const [month, setMonth] = useState(monthOf(range.from));
  const days = rangeDays(range);

  function pick(d: string) {
    if (single) {
      onChange({ from: d, to: d });
      return;
    }
    const r = pickRange(range, end, d);
    onChange(r.range);
    setEnd(r.next);
  }

  function field(which: RangeEnd, label: string) {
    const on = !single && end === which;
    const value = dayLabel(range[which], today);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}${on ? '. Velg dag i kalenderen.' : '. Trykk for å endre.'}`}
        onPress={() => {
          setEnd(which);
          setMonth(monthOf(range[which]));
        }}
        style={({ pressed }) => [styles.field, on && styles.fieldOn, pressed && styles.pressed]}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <Text style={styles.fieldValue}>{value}</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.fields}>
        {single ? (
          field('from', 'Dag')
        ) : (
          <>
            {field('from', 'Fra')}
            {field('to', 'Til og med')}
          </>
        )}
      </View>
      <View style={styles.nav}>
        <Arrow
          back
          label="Forrige måned"
          disabled={month <= monthOf(min)}
          onPress={() => setMonth(addMonths(month, -1))}
        />
        <Text style={styles.title} accessibilityRole="header">
          {monthTitle(month)}
        </Text>
        <Arrow
          label="Neste måned"
          disabled={month >= monthOf(max)}
          onPress={() => setMonth(addMonths(month, 1))}
        />
      </View>
      <View>
        <View style={styles.row} accessibilityElementsHidden aria-hidden>
          <Text style={[styles.week, styles.letter]}>Uke</Text>
          {LETTERS.map((l, i) => (
            <Text key={i} style={[styles.cell, styles.letter]}>
              {l}
            </Text>
          ))}
        </View>
        {monthWeeks(month).map((week) => {
          const first = week.find((d) => d !== null) as string;
          return (
            <View key={first} style={styles.row}>
              <Text style={[styles.week, styles.weekNum]} aria-hidden>
                {weekNumber(first)}
              </Text>
              {week.map((d, i) => {
                if (!d) return <View key={i} style={styles.cell} />;
                const isEnd = d === range.from || d === range.to;
                const inside = d >= range.from && d <= range.to;
                const off = d < min || d > max;
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityLabel={`${longDay(d)}${d === today ? ', i dag' : ''}${inside ? ', valgt' : ''}`}
                    disabled={off}
                    onPress={() => pick(d)}
                    style={({ pressed }) => [
                      styles.cell,
                      styles.day,
                      inside && !isEnd && styles.inside,
                      isEnd && styles.isEnd,
                      !inside && d === today && styles.today,
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      style={[
                        styles.num,
                        i >= 5 && styles.dim,
                        inside && styles.insideText,
                        isEnd && styles.endText,
                        off && styles.off,
                      ]}>
                      {Number(d.slice(8))}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </View>
      {days > 1 && <Text style={styles.count}>{days} dager, helger medregnet</Text>}
    </View>
  );
}

function Arrow({
  back,
  label,
  disabled,
  onPress,
}: {
  back?: boolean;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.arrow,
        back && styles.back,
        disabled && styles.arrowOff,
        pressed && styles.pressed,
      ]}>
      <Icon name="chevronRight" color={colors.link} size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  fields: { flexDirection: 'row', gap: 8 },
  field: {
    flex: 1,
    minWidth: 0,
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.input,
  },
  fieldOn: { borderColor: colors.primary },
  fieldLabel: { ...font.small, color: colors.muted },
  fieldValue: { ...font.body, fontWeight: '700', color: colors.text },
  nav: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, textAlign: 'center', ...font.heading, color: colors.heading },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  back: { transform: [{ rotate: '180deg' }] },
  arrowOff: { opacity: 0.3 },
  row: { flexDirection: 'row', alignItems: 'center' },
  week: { width: Math.round(30 * textScale), textAlign: 'center' },
  weekNum: { ...font.label, fontWeight: '500', color: colors.muted },
  letter: { ...font.label, color: colors.muted, textAlign: 'center' },
  cell: { flex: 1, minWidth: 0 },
  day: { height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  today: { borderWidth: 1.5, borderColor: colors.primary },
  inside: { backgroundColor: colors.primarySoft, borderRadius: 0 },
  isEnd: { backgroundColor: colors.primary },
  num: { ...font.body, fontWeight: '700', color: colors.text },
  dim: { color: colors.muted },
  insideText: { color: colors.primaryDark },
  endText: { color: colors.onPrimary },
  off: { opacity: 0.35 },
  count: { ...font.small, color: colors.muted, textAlign: 'center' },
  pressed: { opacity: 0.75 },
});
