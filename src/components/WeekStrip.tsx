// Ukestripe (skisse A, Rikard 11. des): kort med «Uke 50 / 7.–13. des», piler og én knapp per dag
// med fargeprikker under. Brukes i Min plan (kalenderen i chatten har sin egen, likt utseende).
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, colors, radius } from '@/components/ui';
import { font } from '@/config/typography';
import { addDays } from '@/lib/chat';
import { longDay, weekOf, weekTitle } from '@/lib/calendar';

const LETTERS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];

export function WeekStrip({
  monday,
  thisMonday,
  lastMonday,
  today,
  selected,
  dotsFor,
  onPick,
  onWeek,
}: {
  monday: string;
  thisMonday: string;
  lastMonday: string;
  today: string;
  selected: string;
  /** Fargene på prikkene under dagen (høyst tre vises). */
  dotsFor: (day: string) => string[];
  onPick: (day: string) => void;
  onWeek: (monday: string) => void;
}) {
  const [title, range] = weekTitle(monday).split(' · ');
  return (
    <Card style={styles.card}>
      <View style={styles.nav}>
        <Arrow
          label="‹"
          a11y="Forrige uke"
          disabled={monday <= thisMonday}
          onPress={() => onWeek(addDays(monday, -7))}
        />
        <View style={styles.center}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {monday !== thisMonday ? (
            <Pressable accessibilityRole="button" onPress={() => onWeek(thisMonday)}>
              <Text style={styles.link}>Tilbake til i dag</Text>
            </Pressable>
          ) : (
            <Text style={styles.range}>{range}</Text>
          )}
        </View>
        <Arrow
          label="›"
          a11y="Neste uke"
          disabled={monday >= lastMonday}
          onPress={() => onWeek(addDays(monday, 7))}
        />
      </View>
      <View style={styles.days} accessibilityRole="tablist">
        {weekOf(monday).map((d, i) => {
          const on = d === selected;
          const dots = dotsFor(d).slice(0, 3);
          return (
            <Pressable
              key={d}
              accessibilityRole="tab"
              aria-selected={on}
              accessibilityLabel={`${longDay(d)}${d === today ? ', i dag' : ''}${dots.length ? '' : ', ingenting'}`}
              onPress={() => onPick(d)}
              style={({ pressed }) => [styles.day, pressed && styles.pressed]}>
              <View
                style={[styles.pill, on && styles.pillOn, !on && d === today && styles.pillToday]}>
                <Text style={[styles.letter, on && styles.onText]}>{LETTERS[i]}</Text>
                <Text
                  style={[
                    styles.num,
                    (i >= 5 || d < today) && styles.dim,
                    d === today && styles.todayText,
                    on && styles.onText,
                  ]}>
                  {Number(d.slice(8))}
                </Text>
              </View>
              <View style={styles.dots}>
                {dots.map((c, n) => (
                  <View key={n} style={[styles.dot, { backgroundColor: c }]} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function Arrow({
  label,
  a11y,
  disabled,
  onPress,
}: {
  label: string;
  a11y: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.arrow,
        disabled && { opacity: 0.3 },
        pressed && styles.pressed,
      ]}>
      <Text style={styles.arrowText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, paddingHorizontal: 10 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  center: { flex: 1, alignItems: 'center' },
  arrow: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  arrowText: { fontSize: 28, fontWeight: '800', color: colors.link, marginTop: -3 },
  title: { ...font.heading, color: colors.heading, textAlign: 'center' },
  range: { ...font.small, color: colors.muted },
  link: { ...font.small, fontWeight: '700', color: colors.link, paddingVertical: 4 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, maxWidth: 52, minHeight: 64, alignItems: 'center', gap: 5 },
  pill: {
    alignSelf: 'stretch',
    minHeight: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: colors.brand },
  pillToday: { borderWidth: 1.5, borderColor: colors.primary },
  letter: { ...font.small, fontWeight: '700', color: colors.muted },
  num: { ...font.heading, fontWeight: '800', color: colors.text },
  dim: { color: colors.muted },
  todayText: { color: colors.link },
  onText: { color: colors.onPrimary },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  pressed: { opacity: 0.8 },
});
