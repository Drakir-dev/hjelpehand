// Skjemaet for teamets arrangementer og fravær (AddForm), brukt i Plan › Team og i chatten.
// Selve teamkalender-visningen er slått sammen med Min plan i Plan › Team (Rikard 11. des).
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { CheckRow } from '@/components/CheckRow';
import { DateRangePicker } from '@/components/DateRangePicker';
import { Dropdown } from '@/components/Dropdown';
import { BigButton, colors, radius } from '@/components/ui';
import {
  EVENT_DURATIONS,
  EVENT_HOURS,
  EVENT_PRESETS,
  EVENT_QUARTERS,
  MAX_TITLE,
  titleProblem,
  type TeamEvent,
} from '@/lib/calendar';
import {
  ABSENCE_TYPES,
  MAX_ABSENCE_NOTE,
  addDays,
  dayLabel,
  isSingleDay,
  nextDays,
  type Absence,
} from '@/lib/chat';
import { RANGE_DAYS_AHEAD, type DateRange } from '@/lib/dateRange';
import { durationText } from '@/lib/plan';
import { privacyProblem } from '@/lib/privacy';
import { font } from '@/config/typography';

/** Det som endres i skjemaet (samme skjema som da det ble laget). */
export type Editing = { type: 'event'; event: TeamEvent } | { type: 'away'; abs: Absence };

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Skjema for arrangement eller eget fravær, brukt i Plan. Chatten bruker det samme til fravær
 * (`plain`: uten strek over, fordi det står alene i et kort).
 */
export function AddForm({
  day: startDay,
  today,
  mode,
  plain,
  announceAway = false,
  edit,
  onCancel,
  onEvent,
  onAway,
}: {
  day: string;
  today: string;
  mode: 'event' | 'away';
  plain?: boolean;
  /** «Si fra i chatten» er krysset av på forhånd for nytt fravær (når man står i chatten). */
  announceAway?: boolean;
  /** Endre noe som finnes: skjemaet fylles ut og får «Lagre endring». */
  edit?: Editing;
  onCancel: () => void;
  onEvent: (
    e: {
      title: string;
      day: string;
      start?: number;
      minutes?: number;
      to?: string;
    },
    announce: boolean,
  ) => Promise<void>;
  /**
   * `sub` er fraværstypen, eller 'syk'. `note` er frivillig, og bare med på nytt fravær.
   * `inChat` = vis det i chatten (Rikard 31. des: valgfritt for planlagt fravær).
   */
  onAway?: (sub: string, range: DateRange, note: string, inChat: boolean) => Promise<void>;
}) {
  const ev = edit?.type === 'event' ? edit.event : undefined;
  const abs = edit?.type === 'away' ? edit.abs : undefined;
  const [day, setDay] = useState(startDay);
  const [title, setTitle] = useState(ev?.title ?? '');
  const [hour, setHour] = useState<number | null>(
    ev?.start !== undefined ? Math.floor(ev.start / 60) : null,
  );
  const [quarter, setQuarter] = useState(ev?.start !== undefined ? ev.start % 60 : 0);
  const [minutes, setMinutes] = useState(ev?.minutes ?? 60);
  const [lastDay, setLastDay] = useState(ev?.to ?? startDay);
  const [sub, setSub] = useState<string>(
    abs ? (abs.kind === 'syk' ? 'syk' : (abs.sub ?? 'annet')) : 'ferie',
  );
  const [range, setRange] = useState<DateRange>({ from: startDay, to: abs?.to ?? startDay });
  const [note, setNote] = useState('');
  /** F1 og F2 er én dag; ferie, kurs osv. har fra- og til-dato. */
  const single = isSingleDay(sub);
  /** Siste dag man kan velge; ved endring kan fraværet allerede vare lenger. */
  const lastChoice = (() => {
    const last = addDays(today, RANGE_DAYS_AHEAD);
    return abs && abs.to > last ? abs.to : last;
  })();
  /**
   * «Si fra i chatten»: på for nytt arrangement (Rikard 18. des), av for planlagt fravær
   * (31. des) når det legges inn fra Plan. Ved endring: slik det er nå.
   */
  const [announce, setAnnounce] = useState(
    abs ? !abs.quiet : mode === 'away' ? announceAway : true,
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Arrangement i to steg: 1 Hva skjer, 2 Når (Rikard 10. des). Ved endring vises alt med en gang. */
  const [step, setStep] = useState<1 | 2>(ev ? 2 : 1);
  /** Dager å velge mellom når man endrer dag: fra i dag (og dagen det står på nå, om den er passert). */
  const dayOptions = (current: string) =>
    [...(current < today ? [current] : []), ...nextDays(today, 60)].map((d) => ({
      value: d,
      label: short(d),
    }));
  const short = (d: string) =>
    dayLabel(d, today).replace(/\. (jan|feb|mar|apr|mai|jun|jul|aug|sep|okt|nov|des)$/, '.');

  function next() {
    const p = titleProblem(title);
    if (p) {
      setProblem(p);
      return;
    }
    setStep(2);
  }

  async function save() {
    setProblem(null);
    if (mode === 'event') {
      const p = titleProblem(title);
      if (p) {
        setProblem(p);
        return;
      }
    } else {
      const p = note.trim() ? privacyProblem(note) : null;
      if (p) {
        setProblem(p);
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === 'event')
        await onEvent(
          hour === null
            ? { title, day, to: lastDay > day ? lastDay : undefined }
            : { title, day, start: hour * 60 + quarter, minutes },
          !edit && announce,
        );
      else
        await onAway?.(
          sub,
          single ? { from: range.from, to: range.from } : range,
          note,
          sub === 'syk' || announce,
        );
    } catch {
      setProblem('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.form, plain && styles.formPlain]}>
      {edit ? (
        <Text style={styles.formTitle}>{ev ? 'Endre arrangement' : 'Endre fravær'}</Text>
      ) : (
        <Text style={styles.formTitle}>{mode === 'away' ? 'Fravær' : 'Nytt arrangement'}</Text>
      )}

      {mode === 'event' && step === 1 && (
        <>
          {/* Steg 1: hva. Trykk på et forslag går rett videre (Rikard 10. des: «knotete»). */}
          <Text style={styles.formLabel}>Hva skjer?</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {EVENT_PRESETS.map((p) => (
              <Chip
                key={p}
                label={p}
                selected={title === p}
                onPress={() => {
                  setTitle(p);
                  setProblem(null);
                  setStep(2);
                }}
              />
            ))}
          </View>
          <TextInput
            value={EVENT_PRESETS.includes(title) ? '' : title}
            onChangeText={(t) => {
              setTitle(t);
              setProblem(null);
            }}
            placeholder="Eller skriv kort selv"
            placeholderTextColor={colors.muted}
            maxLength={MAX_TITLE}
            style={styles.input}
            accessibilityLabel="Hva skjer"
            returnKeyType="next"
            onSubmitEditing={next}
          />
          <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
          {title.trim().length > 0 && !EVENT_PRESETS.includes(title) && (
            <BigButton title="Neste: Når? ›" onPress={next} />
          )}
        </>
      )}

      {mode === 'event' && step === 2 && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Hva: ${title}. Trykk for å endre.`}
            onPress={() => setStep(1)}
            style={({ pressed }) => [styles.doneRow, pressed && styles.pressed]}>
            <Text style={styles.formLabel}>Hva</Text>
            <Text style={[styles.doneValue]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.addText}>Endre</Text>
          </Pressable>

          <Text style={styles.formLabel}>Når?</Text>
          {edit && (
            <Dropdown
              label="Dag"
              value={day}
              options={dayOptions(ev?.day ?? day)}
              onChange={(d) => {
                setDay(d);
                if (lastDay < d) setLastDay(d);
              }}
            />
          )}
          <View style={styles.chips} accessibilityRole="radiogroup">
            <Chip label="Hele dagen" selected={hour === null} onPress={() => setHour(null)} />
            <Chip
              label="Klokkeslett"
              selected={hour !== null}
              onPress={() => hour === null && setHour(10)}
            />
          </View>
          {hour !== null ? (
            <View style={styles.whenRow}>
              <View style={styles.whenCell}>
                <Text style={styles.small}>Fra kl.</Text>
                <Dropdown
                  label="Fra klokka"
                  value={hour * 60 + quarter}
                  options={EVENT_HOURS.flatMap((h) =>
                    EVENT_QUARTERS.map((q) => ({
                      value: h * 60 + q,
                      label: `${String(h).padStart(2, '0')}:${String(q).padStart(2, '0')}`,
                    })),
                  )}
                  onChange={(m) => {
                    setHour(Math.floor(m / 60));
                    setQuarter(m % 60);
                  }}
                />
              </View>
              <View style={styles.whenCell}>
                <Text style={styles.small}>Varighet</Text>
                <Dropdown
                  label="Varighet"
                  value={minutes}
                  options={EVENT_DURATIONS.map((m) => ({ value: m, label: durationText(m) }))}
                  onChange={setMinutes}
                />
              </View>
            </View>
          ) : (
            <View style={[styles.whenCell, styles.whenAlone]}>
              <Text style={styles.small}>Til og med</Text>
              <Dropdown
                label="Til og med"
                value={lastDay < day ? day : lastDay}
                options={nextDays(day, 14).map((d) => ({
                  value: d,
                  label: d === day ? 'Bare denne dagen' : short(d),
                }))}
                onChange={setLastDay}
              />
            </View>
          )}
          {!edit && (
            <CheckRow
              label="Si fra i chatten"
              checked={announce}
              onChange={setAnnounce}
              help={
                announce
                  ? 'Teamet får en melding og varsel.'
                  : 'Bare i kalenderen. Ingen melding eller varsel.'
              }
            />
          )}
        </>
      )}

      {mode === 'away' && (
        <>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {/* «Syk» legges inn fra chatten; ved endring kan man bytte mellom Syk og fravær. */}
            {abs && <Chip label="Syk" selected={sub === 'syk'} onPress={() => setSub('syk')} />}
            {ABSENCE_TYPES.map((t) => (
              <Chip
                key={t.id}
                label={t.navn}
                selected={sub === t.id}
                onPress={() => {
                  setSub(t.id);
                  if (isSingleDay(t.id)) setRange((r) => ({ from: r.from, to: r.from }));
                }}
              />
            ))}
          </View>
          {single && (
            <Text style={styles.muted}>
              Fri før eller etter helgevakt. Velg dagen i kalenderen.
            </Text>
          )}
          <DateRangePicker
            range={range}
            onChange={setRange}
            min={abs && abs.from < today ? abs.from : today}
            max={lastChoice}
            today={today}
            single={single}
          />
          {!edit && (
            <>
              <TextInput
                value={note}
                onChangeText={(t) => {
                  setNote(t);
                  setProblem(null);
                }}
                placeholder="Kommentar (frivillig)"
                placeholderTextColor={colors.muted}
                maxLength={MAX_ABSENCE_NOTE}
                style={styles.input}
                accessibilityLabel="Kommentar"
              />
              <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
            </>
          )}
          {sub !== 'syk' && (
            <CheckRow
              label={edit ? 'Vis i chatten' : 'Si fra i chatten'}
              checked={announce}
              onChange={setAnnounce}
              help={
                edit
                  ? 'Det vises uansett i Plan. Endringer gir ikke varsel.'
                  : announce
                    ? 'Teamet får en melding og varsel.'
                    : 'Vises bare i Plan. Ingen melding eller varsel.'
              }
            />
          )}
        </>
      )}

      {problem && <Text style={styles.error}>{problem}</Text>}
      {(mode === 'away' || step === 2) && (
        <BigButton title={edit ? 'Lagre endring' : 'Lagre'} busy={busy} onPress={save} />
      )}
      <BigButton title="Avbryt" variant="secondary" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({
  weekCard: { gap: 10, paddingHorizontal: 10 },
  weekNav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nav: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  navText: { fontSize: 28, fontWeight: '800', color: colors.link, marginTop: -3 },
  weekTitle: { ...font.heading, color: colors.heading, textAlign: 'center' },
  weekRange: { ...font.small, color: colors.muted },
  link: { ...font.small, fontWeight: '700', color: colors.link, paddingVertical: 4 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  dayBtn: { flex: 1, maxWidth: 52, minHeight: 64, alignItems: 'center', gap: 5 },
  dayPill: {
    alignSelf: 'stretch',
    minHeight: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnOn: { backgroundColor: colors.brand },
  dayBtnToday: { borderWidth: 1.5, borderColor: colors.primary },
  dayLetter: { ...font.small, fontWeight: '700', color: colors.muted },
  dayNum: { ...font.heading, fontWeight: '800', color: colors.text },
  dayNumDim: { color: colors.muted },
  dayNumToday: { color: colors.link },
  onText: { color: colors.onPrimary },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  awayCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatars: { flexDirection: 'row' },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...font.small, fontWeight: '800' },
  awayTitle: { ...font.body, fontWeight: '700', color: colors.text },
  awayText: { ...font.small, color: colors.muted },
  day: { gap: 0, paddingVertical: 6 },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 4,
  },
  dayTitle: { flex: 1, ...font.body, fontWeight: '700', color: colors.muted },
  add: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { ...font.body, fontWeight: '700', color: colors.link },
  empty: { ...font.body, color: colors.muted },
  entry: { minHeight: 48, justifyContent: 'center', paddingVertical: 10 },
  entrySep: { borderTopWidth: 1, borderTopColor: colors.border },
  line: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  time: { width: 46, ...font.small, fontWeight: '700', color: colors.muted, paddingTop: 2 },
  timeSmall: { ...font.label, lineHeight: 16 },
  bar: { width: 5, borderRadius: 3, minHeight: 36 },
  lineText: { ...font.body, fontWeight: '700', color: colors.text },
  lineTextDim: { fontWeight: '600', color: colors.muted },
  lineSub: { ...font.small, color: colors.muted },
  entryMore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 4,
    paddingBottom: 4,
  },
  delete: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.redBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: { ...font.body, fontWeight: '700', color: colors.danger },
  editBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: { ...font.body, fontWeight: '700', color: colors.link },
  form: { gap: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border },
  formPlain: { borderTopWidth: 0, paddingTop: 0 },
  formTitle: { ...font.title, color: colors.text },
  formLabel: { ...font.small, fontWeight: '700', color: colors.primaryDark },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primary },
  chipText: { ...font.body, fontWeight: '700', color: colors.text },
  chipTextOn: { color: '#FFFFFF' },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
  },
  doneValue: { ...font.body, fontWeight: '700', color: colors.text, flex: 1 },
  whenRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  whenCell: { flexGrow: 1, flexBasis: 120, minWidth: 120, gap: 4 },
  /** Alene i en kolonne: ellers blir flexBasis 120 px tom høyde over neste felt. */
  whenAlone: { flexGrow: 0, flexBasis: 'auto' },
  small: { ...font.small, fontWeight: '700', color: colors.muted },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    ...font.body,
    color: colors.text,
    backgroundColor: colors.input,
  },
  warn: { ...font.small, fontWeight: '700', color: colors.danger },
  info: { ...font.body, fontWeight: '700', color: colors.green },
  error: { ...font.body, fontWeight: '700', color: colors.danger },
  muted: { ...font.body, color: colors.muted },
  footer: { ...font.small, color: colors.muted, textAlign: 'center' },
  pressed: { opacity: 0.8 },
});
