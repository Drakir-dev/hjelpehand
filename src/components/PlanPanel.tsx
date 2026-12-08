// «📅 Min plan» (valgt 8. des): ligger i bakgrunnen bak 📅 i toppen. Legg inn møter, poliklinikk
// og fleks med få trykk (ingen fritekst). Påminnelsene vises på hovedskjermen (PlanPrompt).
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlaceButtons } from '@/components/PlaceButtons';
import { BigButton, SectionLabel, colors, radius, shadow } from '@/components/ui';
import {
  PLAN_DURATIONS,
  PLAN_HOURS,
  PLAN_QUARTERS,
  PLAN_TYPES,
  WEEKDAY_NAMES,
  clock,
  durationText,
  expiredItems,
  occursOn,
  repeatText,
  typeName,
  weekdayOf,
  type PlanItem,
  type PlanType,
  type Repeat,
} from '@/lib/plan';
import { addPlanItem, removePlanItem } from '@/lib/planStore';
import { placeNameFrom, type Place } from '@/lib/places';

type Props = {
  team: string;
  uid: string;
  /** Mine avtaler (alle dager). */
  items: PlanItem[];
  places: Place[];
  /** Dagens arbeidsdag (YYYY-MM-DD). */
  today: string;
  myPlace: string;
  onAddPlace: (name: string) => Promise<string>;
  onClose: () => void;
};

type Draft = {
  type: PlanType | null;
  place: string;
  hour: number | null;
  quarter: number;
  minutes: number;
  repeat: Repeat;
};

export function PlanPanel({
  team,
  uid,
  items,
  places,
  today,
  myPlace,
  onAddPlace,
  onClose,
}: Props) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const weekday = weekdayOf(today);

  // Rydd bort gamle «Bare i dag»-avtaler når planen åpnes (noen få slettinger, aldri i løkke).
  useEffect(() => {
    for (const old of expiredItems(items, today)) removePlanItem(team, old.id).catch(() => {});
    // Bare når panelet åpnes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todays = items.filter((i) => occursOn(i, today)).sort((a, b) => a.start - b.start);
  const repeating = items
    .filter((i) => i.repeat !== 'once' && !occursOn(i, today))
    .sort((a, b) => (a.weekday ?? 0) - (b.weekday ?? 0) || a.start - b.start);

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await action();
      return true;
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
      return false;
    } finally {
      setBusy(null);
    }
  }

  function row(i: PlanItem) {
    return (
      <View key={i.id} style={styles.item}>
        <View style={styles.flex}>
          <Text style={styles.itemTime}>
            {clock(i.start)}–{clock(i.start + i.minutes)} {typeName(i.type)}
          </Text>
          <Text style={styles.itemSub}>
            {[i.place ? placeNameFrom(places, i.place) : null, repeatText(i)]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Fjern ${typeName(i.type)} ${clock(i.start)}`}
          disabled={busy === i.id}
          onPress={() => run(i.id, () => removePlanItem(team, i.id))}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>{busy === i.id ? '…' : 'Fjern'}</Text>
        </Pressable>
      </View>
    );
  }

  function chips<T extends string | number>(
    values: { id: T; label: string }[],
    chosen: T | null,
    onPick: (v: T) => void,
  ) {
    return (
      <View style={styles.chips}>
        {values.map((v) => {
          const on = v.id === chosen;
          return (
            <Pressable
              key={String(v.id)}
              accessibilityRole="button"
              aria-selected={on}
              onPress={() => onPick(v.id)}
              style={({ pressed }) => [
                styles.chip,
                on && styles.chipOn,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{v.label}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  function form(d: Draft) {
    const set = (p: Partial<Draft>) => setDraft({ ...d, ...p });
    const ready = d.type !== null && d.hour !== null;
    const start = (d.hour ?? 0) * 60 + d.quarter;
    async function save() {
      if (!ready || !d.type) return;
      const ok = await run('lagre', () =>
        addPlanItem(team, uid, {
          type: d.type!,
          place: d.type === 'fleks' ? undefined : d.place,
          start,
          minutes: d.minutes,
          repeat: d.repeat,
          date: d.repeat === 'once' ? today : undefined,
          weekday: d.repeat === 'weekly' ? weekday : undefined,
        }),
      );
      if (ok) setDraft(null);
    }
    return (
      <View style={styles.form}>
        <Text style={styles.step}>Hva?</Text>
        {chips(
          PLAN_TYPES.map((t) => ({ id: t.id, label: `${t.emoji} ${t.navn}` })),
          d.type,
          (type) => set({ type }),
        )}

        <Text style={styles.step}>Starter kl.</Text>
        {chips(
          PLAN_HOURS.map((h) => ({ id: h, label: String(h).padStart(2, '0') })),
          d.hour,
          (hour) => set({ hour }),
        )}
        {chips(
          PLAN_QUARTERS.map((q) => ({ id: q, label: `:${String(q).padStart(2, '0')}` })),
          d.quarter,
          (quarter) => set({ quarter }),
        )}

        <Text style={styles.step}>Hvor lenge?</Text>
        {chips(
          PLAN_DURATIONS.map((m) => ({ id: m, label: durationText(m) })),
          d.minutes,
          (minutes) => set({ minutes }),
        )}

        <Text style={styles.step}>Når?</Text>
        {chips<Repeat>(
          [
            { id: 'once', label: 'Bare i dag' },
            { id: 'weekly', label: `Hver ${WEEKDAY_NAMES[weekday - 1]}` },
            { id: 'weekdays', label: 'Hver hverdag' },
          ],
          d.repeat,
          (repeat) => set({ repeat }),
        )}

        {d.type !== 'fleks' && (
          <>
            <Text style={styles.step}>Hvor?</Text>
            <PlaceButtons
              places={places}
              current={d.place}
              onSelect={(place) => set({ place })}
              onAdd={async (name) => {
                const id = await onAddPlace(name);
                setDraft((cur) => (cur ? { ...cur, place: id } : cur));
              }}
            />
          </>
        )}

        <Pressable
          accessibilityRole="button"
          disabled={!ready || busy === 'lagre'}
          onPress={save}
          style={({ pressed }) => [
            styles.save,
            (!ready || busy === 'lagre') && styles.disabled,
            pressed && { opacity: 0.85 },
          ]}>
          <Text style={styles.saveText}>
            {busy === 'lagre'
              ? 'Lagrer …'
              : !d.type
                ? 'Velg hva først'
                : d.hour === null
                  ? 'Velg klokkeslett'
                  : `Lagre ${typeName(d.type).toLowerCase()} ${clock(start)}–${clock(start + d.minutes)}`}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setDraft(null)}
          style={({ pressed }) => [styles.link, styles.center, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>Avbryt</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={[styles.title, styles.flex]} accessibilityRole="header">
          📅 Min plan
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>Lukk</Text>
        </Pressable>
      </View>
      <Text style={styles.help}>
        Du får påminnelse 10 min før, og appen foreslår riktig status når det starter. Kollegene ser
        f.eks. «Møte til 10:00» ved navnet ditt.
      </Text>

      {error && <Text style={styles.error}>{error}</Text>}

      {draft ? (
        form(draft)
      ) : (
        <BigButton
          title="+ Legg til i planen"
          onPress={() =>
            setDraft({
              type: null,
              place: myPlace,
              hour: null,
              quarter: 0,
              minutes: 60,
              repeat: 'once',
            })
          }
        />
      )}

      <SectionLabel>I dag</SectionLabel>
      {todays.length === 0 ? (
        <Text style={styles.empty}>Ingenting i planen i dag.</Text>
      ) : (
        todays.map(row)
      )}
      {repeating.length > 0 && (
        <>
          <SectionLabel>Andre faste dager</SectionLabel>
          {repeating.map(row)}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
    backgroundColor: colors.card,
    ...shadow,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  help: { fontSize: 15, color: colors.muted },
  error: { fontSize: 16, color: colors.danger },
  empty: { fontSize: 15, color: colors.muted },
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  itemTime: { fontSize: 17, fontWeight: '700', color: colors.text },
  itemSub: { fontSize: 14, color: colors.muted },
  form: { gap: 10 },
  step: { fontSize: 16, fontWeight: '800', color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    minWidth: 52,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 17, fontWeight: '700', color: colors.text },
  chipTextOn: { color: '#FFFFFF' },
  pressed: { opacity: 0.75 },
  save: {
    minHeight: 60,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  saveText: { color: '#FFFFFF', fontSize: 19, fontWeight: '800', textAlign: 'center' },
  disabled: { opacity: 0.45 },
});
