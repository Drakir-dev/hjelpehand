// «📋 Min plan» (valgt 8. des): ligger i bakgrunnen bak 📋 i toppen. Legg inn møter, poliklinikk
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
  addDays,
  clock,
  dateText,
  durationText,
  expiredItems,
  occursOn,
  repeatText,
  itemName,
  typeName,
  weekdayOf,
  type PlanItem,
  type PlanType,
  type Repeat,
} from '@/lib/plan';
import { CLINICS, toMinutes, type Clinic } from '@/config/clinics';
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
  /** Dagen avtalen gjelder (engangs) eller ukedagen hentes fra (hver uke). */
  date: string;
};

/** Hvor langt frem man kan legge inn en engangsavtale. */
const DAYS_AHEAD = 14;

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
  /** «+ Legg til aktivitet» er åpnet (maler og egen avtale vises). */
  const [adding, setAdding] = useState(false);
  /** Forklaringen vises bare når planen er tom, ellers bak ⓘ (Rikard 9. des). */
  const [showHelp, setShowHelp] = useState(false);
  /** Poliklinikk fra arbeidsplanen som er åpnet for å velge dager. */
  const [clinicPick, setClinicPick] = useState<{ clinic: Clinic; days: number[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Rydd bort gamle «Bare i dag»-avtaler når planen åpnes (noen få slettinger, aldri i løkke).
  useEffect(() => {
    for (const old of expiredItems(items, today)) removePlanItem(team, old.id).catch(() => {});
    // Bare når panelet åpnes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todays = items.filter((i) => occursOn(i, today)).sort((a, b) => a.start - b.start);
  const later = items
    .filter((i) => i.repeat === 'once' && (i.date ?? '') > today)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.start - b.start);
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
          <TypeTag type={i.type} />
          <Text style={styles.itemTime}>
            {clock(i.start)}–{clock(i.start + i.minutes)} {itemName(i)}
          </Text>
          <Text style={styles.itemSub}>
            {[
              i.place ? placeNameFrom(places, i.place) : null,
              i.repeat === 'once' ? dateText(i.date ?? today, today) : repeatText(i),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Fjern ${itemName(i)} ${clock(i.start)}`}
          disabled={busy === i.id}
          onPress={() => run(i.id, () => removePlanItem(team, i.id))}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>{busy === i.id ? '…' : 'Fjern'}</Text>
        </Pressable>
      </View>
    );
  }

  /** Dager (1–5) jeg allerede har denne poliklinikken i planen. */
  const clinicDays = (c: Clinic) =>
    items.filter((i) => i.clinic === c.id && i.repeat === 'weekly').map((i) => i.weekday ?? 0);
  const SHORT_DAYS = ['man', 'tir', 'ons', 'tor', 'fre', 'lør', 'søn'];

  function clinicRow(c: Clinic) {
    const have = clinicDays(c);
    const open = clinicPick?.clinic.id === c.id;
    const missing = c.days.filter((d) => !have.includes(d));
    const all = missing.length === 0;
    return (
      <View key={c.id} style={[styles.clinic, open && styles.clinicOpen]}>
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          disabled={all}
          onPress={() => setClinicPick(open ? null : { clinic: c, days: missing })}
          style={({ pressed }) => [styles.clinicHead, pressed && styles.pressed]}>
          <View style={styles.flex}>
            <Text style={styles.itemTime}>{c.navn}</Text>
            <Text style={styles.itemSub}>
              {c.days.map((d) => SHORT_DAYS[d - 1]).join(', ')} · {c.start}–{c.end} ·{' '}
              {placeNameFrom(places, c.place)}
            </Text>
          </View>
          <Text style={[styles.clinicAction, all && styles.clinicDone]}>
            {all ? '✓ Lagt inn' : open ? 'Lukk' : '+ Legg til'}
          </Text>
        </Pressable>
        {open && clinicPick && (
          <View style={styles.form}>
            {c.days.length > 1 && (
              <>
                <Text style={styles.step}>Hvilke dager har du den?</Text>
                <View style={styles.chips}>
                  {missing.map((d) => {
                    const on = clinicPick.days.includes(d);
                    return (
                      <Pressable
                        key={d}
                        accessibilityRole="checkbox"
                        aria-checked={on}
                        onPress={() =>
                          setClinicPick({
                            clinic: c,
                            days: on
                              ? clinicPick.days.filter((x) => x !== d)
                              : [...clinicPick.days, d],
                          })
                        }
                        style={({ pressed }) => [
                          styles.chip,
                          on && styles.chipOn,
                          pressed && styles.pressed,
                        ]}>
                        <Text style={[styles.chipText, on && styles.chipTextOn]}>
                          {WEEKDAY_NAMES[d - 1]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            <BigButton
              title={
                clinicPick.days.length === 0
                  ? 'Velg minst én dag'
                  : `Legg inn ${c.navn} hver ${clinicPick.days
                      .slice()
                      .sort()
                      .map((d) => WEEKDAY_NAMES[d - 1])
                      .join(', ')
                      .replace(/, ([^,]*)$/, ' og $1')}`
              }
              disabled={clinicPick.days.length === 0}
              busy={busy === `klinikk-${c.id}`}
              onPress={async () => {
                const days = clinicPick.days;
                const start = toMinutes(c.start);
                const ok = await run(`klinikk-${c.id}`, () =>
                  Promise.all(
                    days.map((weekday) =>
                      addPlanItem(team, uid, {
                        type: c.type,
                        place: c.place,
                        start,
                        minutes: toMinutes(c.end) - start,
                        repeat: 'weekly',
                        weekday,
                        clinic: c.id,
                      }),
                    ),
                  ),
                );
                if (ok) setClinicPick(null);
              }}
            />
          </View>
        )}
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
          date: d.repeat === 'once' ? d.date : undefined,
          weekday: d.repeat === 'weekly' ? weekdayOf(d.date) : undefined,
        }),
      );
      if (ok) {
        setDraft(null);
        setAdding(false);
      }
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

        <Text style={styles.step}>Hvilken dag?</Text>
        {chips(
          Array.from({ length: DAYS_AHEAD }, (_, n) => addDays(today, n)).map((day) => ({
            id: day,
            label: dateText(day, today),
          })),
          d.date,
          (date) => set({ date }),
        )}
        <Text style={styles.step}>Gjentas?</Text>
        {chips<Repeat>(
          [
            { id: 'once', label: 'Bare denne dagen' },
            { id: 'weekly', label: `Hver ${WEEKDAY_NAMES[weekdayOf(d.date) - 1]}` },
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
          📋 Min plan
        </Text>
        {items.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Om påminnelser"
            aria-expanded={showHelp}
            onPress={() => setShowHelp((v) => !v)}
            style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
            <Text style={styles.linkText}>ⓘ</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>Lukk</Text>
        </Pressable>
      </View>
      {(items.length === 0 || showHelp) && (
        <Text style={styles.help}>
          Du får påminnelse 10 min før og når det starter, også på låst skjerm hvis du har slått på
          varsler. Appen foreslår riktig status. Kollegene ser f.eks. «Møte til 10:00» ved navnet
          ditt.
        </Text>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      <SectionLabel>I dag</SectionLabel>
      {todays.length === 0 ? (
        <Text style={styles.empty}>Ingenting i planen i dag.</Text>
      ) : (
        todays.map(row)
      )}
      {later.length > 0 && (
        <View style={styles.group}>
          <SectionLabel>Senere</SectionLabel>
          {later.map(row)}
        </View>
      )}
      {REPEAT_GROUPS.map((g) => {
        const list = repeating.filter((i) => g.types.includes(i.type));
        return list.length > 0 ? (
          <View key={g.title} style={styles.group}>
            <SectionLabel>{g.title}</SectionLabel>
            {list.map(row)}
          </View>
        ) : null;
      })}

      {draft ? (
        form(draft)
      ) : adding ? (
        <>
          <SectionLabel>Legg til aktivitet</SectionLabel>
          <BigButton
            title="+ Lag egen avtale"
            onPress={() =>
              setDraft({
                type: null,
                place: myPlace,
                hour: null,
                quarter: 0,
                minutes: 60,
                repeat: 'once',
                date: today,
              })
            }
          />
          <Text style={styles.help}>
            Eller trykk et fast møte eller en poliklinikk, så legges den inn hver uke.
          </Text>
          <SectionLabel>Faste møter</SectionLabel>
          {CLINICS.filter((c) => c.type === 'mote').map(clinicRow)}
          <SectionLabel>Poliklinikker</SectionLabel>
          {CLINICS.filter((c) => c.type !== 'mote').map(clinicRow)}
          <Pressable
            accessibilityRole="button"
            onPress={() => setAdding(false)}
            style={({ pressed }) => [styles.link, styles.center, pressed && { opacity: 0.6 }]}>
            <Text style={styles.linkText}>Ferdig</Text>
          </Pressable>
        </>
      ) : (
        <BigButton title="+ Legg til aktivitet" onPress={() => setAdding(true)} />
      )}
    </View>
  );
}

/** Faste avtaler andre dager, gruppert etter type (tilbakemelding 8. des: skill møter fra resten). */
const REPEAT_GROUPS: { title: string; types: PlanType[] }[] = [
  { title: 'Møter andre dager', types: ['mote'] },
  { title: 'Poliklinikker andre dager', types: ['poliklinikk'] },
  { title: 'Fleks og annet andre dager', types: ['fleks', 'annet'] },
];

const TAG_COLORS: Record<PlanType, { bg: string; fg: string }> = {
  mote: { bg: colors.purpleBg, fg: colors.purple },
  poliklinikk: { bg: colors.primarySoft, fg: colors.primaryDark },
  fleks: { bg: colors.neutralBg, fg: colors.text3 },
  annet: { bg: colors.warningBg, fg: colors.amber },
};

/** Lite merke med typen, så møter skiller seg fra poliklinikk og fleks. */
function TypeTag({ type }: { type: PlanType }) {
  const t = PLAN_TYPES.find((x) => x.id === type);
  const c = TAG_COLORS[type];
  return (
    <View style={[styles.tag, { backgroundColor: c.bg }]}>
      <Text style={[styles.tagText, { color: c.fg }]}>
        {t?.emoji} {t?.navn}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  tag: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 2,
  },
  tagText: { fontSize: 12, fontWeight: '700' },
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
  linkText: { fontSize: 16, fontWeight: '700', color: colors.link },
  clinic: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  clinicOpen: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  clinicHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  clinicAction: { fontSize: 16, fontWeight: '800', color: colors.link },
  clinicDone: { color: colors.green },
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
    backgroundColor: colors.card,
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
