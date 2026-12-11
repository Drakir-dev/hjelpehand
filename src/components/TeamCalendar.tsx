// Teamkalender (valgt 8. des): ligger inne i teamchatten (fanen «Kalender» i chatten), fordi
// papirkalenderen bare har slike beskjeder. Faste avtaler er i «Min plan».
// Viser én uke om gangen: felles arrangementer, hvem som er borte, kommer sent og vil bytte
// vakt. «+ Legg til» på en dag legger inn et arrangement eller eget fravær med få trykk.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Dropdown } from '@/components/Dropdown';
import { BigButton, Card, colors, radius, shadow } from '@/components/ui';
import {
  EVENT_DURATIONS,
  EVENT_HOURS,
  EVENT_PRESETS,
  EVENT_QUARTERS,
  MAX_TITLE,
  WEEKS_AHEAD,
  awayAllWeek,
  dayEntries,
  entryText,
  eventTime,
  expiredEvents,
  longDay,
  mondayOf,
  titleProblem,
  weekOf,
  weekTitle,
  type DayEntry,
  type TeamEvent,
} from '@/lib/calendar';
import { addEventAndAnnounce, removeEvent, updateEventAndAnnounce } from '@/lib/calendarStore';
import {
  ABSENCE_TYPES,
  absenceName,
  addDays,
  dayLabel,
  nextDays,
  type Absence,
  type ChatMsg,
} from '@/lib/chat';
import { durationText } from '@/lib/plan';
import { addAbsence, removeAbsence, updateAbsence } from '@/lib/chatStore';
import { font } from '@/config/typography';

type Props = {
  team: string;
  uid: string;
  name: string;
  isAdmin: boolean;
  today: string;
  events: TeamEvent[];
  /** Fravær som ikke er over. */
  absences: Absence[];
  /** Chatmeldinger (kommer sent, bytter vakt). */
  msgs: ChatMsg[];
};

type Adding = { day: string; mode: 'event' | 'away' } | null;

/** Det som endres i skjemaet (samme skjema som da det ble laget). */
export type Editing = { type: 'event'; event: TeamEvent } | { type: 'away'; abs: Absence };

export function TeamCalendar({
  team,
  uid,
  name,
  isAdmin,
  today,
  events,
  absences: current,
  msgs,
}: Props) {
  const thisMonday = mondayOf(today);
  const [monday, setMonday] = useState(thisMonday);
  const week = weekOf(monday);
  const [adding, setAdding] = useState<Adding>(null);
  const [selected, setSelected] = useState<string | null>(null);
  /** Linja som endres nå (nøkkel fra `dayEntries`). */
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const me = { team, uid, name };

  // Arrangementer som er over, slettes av den som la dem inn (og av admin). Én gang.
  const cleaned = useRef(false);
  useEffect(() => {
    if (cleaned.current || events.length === 0) return;
    cleaned.current = true;
    for (const e of expiredEvents(events, today))
      if (e.uid === uid || isAdmin) removeEvent(team, e.id).catch(() => {});
  }, [events, today, uid, isAdmin, team]);

  useEffect(() => {
    if (!info) return;
    const t = setTimeout(() => setInfo(null), 6000);
    return () => clearTimeout(t);
  }, [info]);

  const allWeek = awayAllWeek(current, monday);
  const skip = new Set(allWeek.map((a) => a.id));
  const lastMonday = addDays(thisMonday, 7 * WEEKS_AHEAD);

  async function remove(entry: DayEntry) {
    setSelected(null);
    setError(null);
    try {
      if (entry.type === 'event') await removeEvent(team, entry.event.id);
      if (entry.type === 'away') await removeAbsence(team, entry.abs.id);
    } catch {
      setError('Kunne ikke slette. Sjekk at du er på nett og prøv igjen.');
    }
  }

  return (
    <>
      <View style={styles.weekNav}>
        <NavButton
          label="‹"
          a11y="Forrige uke"
          disabled={monday <= thisMonday}
          onPress={() => setMonday(addDays(monday, -7))}
        />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.weekTitle} accessibilityRole="header">
            {weekTitle(monday)}
          </Text>
          {monday !== thisMonday && (
            <Pressable accessibilityRole="button" onPress={() => setMonday(thisMonday)}>
              <Text style={styles.link}>Tilbake til denne uka</Text>
            </Pressable>
          )}
        </View>
        <NavButton
          label="›"
          a11y="Neste uke"
          disabled={monday >= lastMonday}
          onPress={() => setMonday(addDays(monday, 7))}
        />
      </View>

      {info && <Text style={styles.info}>{info}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}

      {allWeek.length > 0 && (
        <Card style={styles.allWeek}>
          <Text style={styles.allWeekTitle}>Borte hele uka</Text>
          <Text style={styles.allWeekText}>
            {allWeek.map((a) => `${a.name} (${absenceName(a).toLowerCase()})`).join(', ')}
          </Text>
        </Card>
      )}

      {week.map((day) => {
        const entries = dayEntries(day, events, current, msgs, skip);
        const weekend = day >= addDays(monday, 5);
        const past = day < today;
        // Helgen vises bare når noe skjer, eller når man legger inn noe der.
        // Dager som er over, vises bare hvis noe skjedde.
        // Dager som er over i denne uka skjules helt (Rikard 10. des); eldre uker vises som før.
        if (past && monday >= thisMonday) return null;
        if ((weekend || past) && entries.length === 0 && adding?.day !== day) return null;
        return (
          <Card key={day} style={[styles.day, day === today && styles.dayToday]}>
            <View style={styles.dayHead}>
              <Text style={styles.dayTitle}>
                {longDay(day)}
                {day === today ? '  · I dag' : ''}
              </Text>
              {!past && adding?.day !== day && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Legg til ${longDay(day)}`}
                  onPress={() => {
                    setError(null);
                    setEditing(null);
                    setAdding({ day, mode: 'event' });
                  }}
                  style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
                  <Text style={styles.addText}>+ Legg til</Text>
                </Pressable>
              )}
            </View>

            {entries.length === 0 && adding?.day !== day && (
              <Text style={styles.empty}>Ingenting lagt inn.</Text>
            )}

            {entries.map((e) => {
              const owner = e.type === 'event' ? e.event.uid : e.type === 'away' ? e.abs.uid : '';
              const canDelete =
                (e.type === 'event' || e.type === 'away') && (owner === uid || isAdmin);
              const isSel = selected === e.key;
              if (editing === `${day}:${e.key}` && (e.type === 'event' || e.type === 'away'))
                return (
                  <AddForm
                    key={e.key}
                    day={e.type === 'event' ? e.event.day : e.abs.from}
                    today={today}
                    mode={e.type}
                    edit={
                      e.type === 'event'
                        ? { type: 'event', event: e.event }
                        : { type: 'away', abs: e.abs }
                    }
                    onCancel={() => setEditing(null)}
                    onEvent={async (v) => {
                      if (e.type !== 'event') return;
                      await updateEventAndAnnounce(me, e.event, v);
                      setEditing(null);
                      setSelected(null);
                      setInfo('Endret.');
                    }}
                    onAway={async (sub, to, from) => {
                      if (e.type !== 'away') return;
                      await updateAbsence(team, e.abs.id, {
                        kind: sub === 'syk' ? 'syk' : 'fravaer',
                        sub: sub === 'syk' ? undefined : sub,
                        from: from ?? e.abs.from,
                        to,
                      });
                      setEditing(null);
                      setSelected(null);
                      setInfo('Endret.');
                    }}
                  />
                );
              return (
                <View key={e.key}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={entryText(e)}
                    aria-expanded={isSel}
                    onPress={() => setSelected(isSel ? null : e.key)}
                    style={({ pressed }) => [styles.entry, pressed && styles.pressed]}>
                    <EntryLine entry={e} />
                  </Pressable>
                  {isSel && (
                    <View style={styles.entryMore}>
                      {e.type === 'event' && (
                        <Text style={styles.muted}>Lagt inn av {e.event.name}</Text>
                      )}
                      {(e.type === 'late' || e.type === 'swap') && (
                        <Text style={styles.muted}>Fra teamchatten</Text>
                      )}
                      {canDelete && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Endre ${entryText(e)}`}
                          onPress={() => {
                            setError(null);
                            setAdding(null);
                            setEditing(`${day}:${e.key}`);
                          }}
                          style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                          <Text style={styles.editText}>Endre</Text>
                        </Pressable>
                      )}
                      {canDelete && (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => remove(e)}
                          style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
                          <Text style={styles.deleteText}>Slett</Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                </View>
              );
            })}

            {adding?.day === day && (
              <AddForm
                day={day}
                today={today}
                mode={adding.mode}
                onMode={(mode) => setAdding({ day, mode })}
                onCancel={() => setAdding(null)}
                onEvent={async (e) => {
                  await addEventAndAnnounce(me, e);
                  setAdding(null);
                  setInfo('Lagt inn. Teamet får beskjed i chatten.');
                }}
                onAway={async (sub, to) => {
                  await addAbsence(me, { kind: 'fravaer', sub, from: day, to });
                  setAdding(null);
                  setInfo('Lagt inn. Teamet får beskjed i chatten.');
                }}
              />
            )}
          </Card>
        );
      })}

      <Text style={styles.footer}>
        Alle i teamet ser og kan legge inn. Det som er over, slettes av seg selv.
      </Text>
    </>
  );
}

function NavButton({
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
        styles.nav,
        disabled && { opacity: 0.3 },
        pressed && styles.pressed,
      ]}>
      <Text style={styles.navText}>{label}</Text>
    </Pressable>
  );
}

function EntryLine({ entry: e }: { entry: DayEntry }) {
  if (e.type === 'event') {
    return (
      <View style={styles.line}>
        <Text style={[styles.badge, styles.badgeEvent]}>{eventTime(e.event)}</Text>
        <Text style={styles.lineText}>{e.event.title}</Text>
      </View>
    );
  }
  if (e.type === 'away') {
    return (
      <View style={styles.line}>
        <Text style={[styles.badge, styles.badgeAway]}>{absenceName(e.abs)}</Text>
        <Text style={styles.lineText}>{e.abs.name}</Text>
      </View>
    );
  }
  if (e.type === 'late') {
    return (
      <View style={styles.line}>
        <Text style={[styles.badge, styles.badgeLate]}>{e.msg.sub}</Text>
        <Text style={styles.lineText}>{e.msg.name} kommer sent</Text>
      </View>
    );
  }
  return (
    <View style={styles.line}>
      <Text style={[styles.badge, styles.badgeLate]}>Bytte</Text>
      <Text style={styles.lineText}>{e.msg.name} vil bytte vakt</Text>
    </View>
  );
}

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
 * Skjema for arrangement eller eget fravær. I kalenderen er dagen valgt fra før. I chatten
 * («📌 Arrangement») vises bare arrangement, med dagvalg (`chooseDay`).
 */
export function AddForm({
  day: startDay,
  today,
  mode,
  onMode,
  chooseDay,
  edit,
  onCancel,
  onEvent,
  onAway,
}: {
  day: string;
  today: string;
  mode: 'event' | 'away';
  onMode?: (m: 'event' | 'away') => void;
  chooseDay?: boolean;
  /** Endre noe som finnes: skjemaet fylles ut og får «Lagre endring». */
  edit?: Editing;
  onCancel: () => void;
  onEvent: (e: {
    title: string;
    day: string;
    start?: number;
    minutes?: number;
    to?: string;
  }) => Promise<void>;
  /** `sub` er fraværstypen, eller 'syk'. `from` er med når man endrer. */
  onAway?: (sub: string, to: string, from?: string) => Promise<void>;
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
  const [to, setTo] = useState(abs?.to ?? day);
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
  // Fravær kan vare inntil 21 dager fra første dag; ved endring kan det allerede vare lenger.
  const toDays = (() => {
    const list = nextDays(day, 21);
    return abs && abs.to > list[list.length - 1] ? [...list, abs.to] : list;
  })();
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
    }
    setBusy(true);
    try {
      if (mode === 'event')
        await onEvent(
          hour === null
            ? { title, day, to: lastDay > day ? lastDay : undefined }
            : { title, day, start: hour * 60 + quarter, minutes },
        );
      else await onAway?.(sub, to < day ? day : to, edit ? day : undefined);
    } catch {
      setProblem('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
      setBusy(false);
    }
  }

  return (
    <View style={[styles.form, chooseDay && styles.formPlain]}>
      {edit ? (
        <Text style={styles.formTitle}>{ev ? 'Endre arrangement' : 'Endre fravær'}</Text>
      ) : onMode ? (
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip label="Arrangement" selected={mode === 'event'} onPress={() => onMode('event')} />
          <Chip label="Jeg er borte" selected={mode === 'away'} onPress={() => onMode('away')} />
        </View>
      ) : (
        <Text style={styles.formTitle}>Nytt arrangement</Text>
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
          {(chooseDay || edit) && (
            <Dropdown
              label="Dag"
              value={day}
              options={
                edit
                  ? dayOptions(ev?.day ?? day)
                  : nextDays(today, 60).map((d) => ({ value: d, label: short(d) }))
              }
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
            <View style={styles.whenCell}>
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
                onPress={() => setSub(t.id)}
              />
            ))}
          </View>
          {abs && (
            <>
              <Text style={styles.formLabel}>Fra</Text>
              <Dropdown
                label="Fra"
                value={day}
                options={dayOptions(abs.from)}
                onChange={(d) => {
                  setDay(d);
                  if (to < d) setTo(d);
                }}
              />
            </>
          )}
          <Text style={styles.formLabel}>Til og med</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            {toDays.map((d) => (
              <Chip
                key={d}
                label={d === day ? 'Bare denne dagen' : short(d)}
                selected={to === d}
                onPress={() => setTo(d)}
              />
            ))}
          </ScrollView>
          {!edit && <Text style={styles.muted}>Teamet får også beskjed i chatten.</Text>}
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
  weekNav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nav: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    ...shadow,
  },
  navText: { fontSize: 28, fontWeight: '800', color: colors.link, marginTop: -3 },
  weekTitle: { ...font.heading, color: colors.text, textAlign: 'center' },
  link: { ...font.body, fontWeight: '700', color: colors.link, paddingVertical: 4 },
  allWeek: { gap: 4, backgroundColor: colors.purpleBg },
  allWeekTitle: { ...font.small, fontWeight: '700', color: colors.purple },
  allWeekText: { ...font.body, color: colors.text },
  day: { gap: 6 },
  dayToday: { borderWidth: 2, borderColor: colors.primary },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dayTitle: { flex: 1, ...font.heading, color: colors.text },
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
  entry: { minHeight: 44, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  lineText: { flexShrink: 1, ...font.heading, fontWeight: '600', color: colors.text },
  badge: {
    ...font.small,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  badgeEvent: { backgroundColor: colors.primarySoft, color: colors.primaryDark },
  badgeAway: { backgroundColor: colors.purpleBg, color: colors.purple },
  badgeLate: { backgroundColor: colors.warningBg, color: colors.amber },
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
  chipRow: { gap: 8, paddingRight: 8 },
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
