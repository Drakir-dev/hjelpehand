// Teamkalender (valgt 8. des). Flyttet fra chatten til Plan › Team (Rikard 11. des), ved siden av
// Min plan (Plan › Meg). Faste teammøter vises dempet; poliklinikker er personlige og står i Meg.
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
  dayDots,
  dayEntries,
  entryParts,
  entryTone,
  initials,
  type EntryTone,
  entryText,
  eventTime,
  withTeamMeetings,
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
import type { Meeting } from '@/lib/meetings';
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
  /** Teamets faste møter (Rikard 11. des), vises dempet. */
  meetings?: Meeting[];
  /** Møtene jeg har sagt «Jeg deltar ikke» til. */
  skipped?: ReadonlySet<string>;
  /** «Jeg deltar ikke» (true) eller «Delta likevel» (false). */
  onSkip?: (meetingId: string, skip: boolean) => Promise<void>;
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
  meetings = [],
  skipped,
  onSkip,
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

  const lastMonday = addDays(thisMonday, 7 * WEEKS_AHEAD);
  // Valgt dag i ukestripa (skisse A, Rikard 11. des): i dag, eller mandag i en annen uke.
  const [pickedDay, setPickedDay] = useState(today);
  const day = week.includes(pickedDay) ? pickedDay : monday === thisMonday ? today : monday;
  const entries = withTeamMeetings(day, dayEntries(day, events, current, msgs), meetings, skipped);
  const away = entries.filter((e) => e.type === 'away');
  const past = day < today;

  function goWeek(m: string) {
    setMonday(m);
    setPickedDay(m === thisMonday ? today : m);
    setAdding(null);
    setEditing(null);
    setSelected(null);
  }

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
      <Card style={styles.weekCard}>
        <View style={styles.weekNav}>
          <NavButton
            label="‹"
            a11y="Forrige uke"
            disabled={monday <= thisMonday}
            onPress={() => goWeek(addDays(monday, -7))}
          />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.weekTitle} accessibilityRole="header">
              {weekTitle(monday).split(' · ')[0]}
            </Text>
            {monday !== thisMonday ? (
              <Pressable accessibilityRole="button" onPress={() => goWeek(thisMonday)}>
                <Text style={styles.link}>Tilbake til i dag</Text>
              </Pressable>
            ) : (
              <Text style={styles.weekRange}>{weekTitle(monday).split(' · ')[1]}</Text>
            )}
          </View>
          <NavButton
            label="›"
            a11y="Neste uke"
            disabled={monday >= lastMonday}
            onPress={() => goWeek(addDays(monday, 7))}
          />
        </View>
        <View style={styles.days} accessibilityRole="tablist">
          {week.map((d, i) => {
            const on = d === day;
            const dots = dayDots(dayEntries(d, events, current, msgs));
            const weekend = i >= 5;
            return (
              <Pressable
                key={d}
                accessibilityRole="tab"
                aria-selected={on}
                accessibilityLabel={`${longDay(d)}${d === today ? ', i dag' : ''}${dots.length ? '' : ', ingenting'}`}
                onPress={() => {
                  setPickedDay(d);
                  setAdding(null);
                  setEditing(null);
                  setSelected(null);
                }}
                style={({ pressed }) => [styles.dayBtn, pressed && styles.pressed]}>
                <View
                  style={[
                    styles.dayPill,
                    on && styles.dayBtnOn,
                    !on && d === today && styles.dayBtnToday,
                  ]}>
                  <Text style={[styles.dayLetter, on && styles.onText]}>{LETTERS[i]}</Text>
                  <Text
                    style={[
                      styles.dayNum,
                      (weekend || d < today) && styles.dayNumDim,
                      d === today && styles.dayNumToday,
                      on && styles.onText,
                    ]}>
                    {Number(d.slice(8))}
                  </Text>
                </View>
                <View style={styles.dots}>
                  {dots.map((t) => (
                    <View key={t} style={[styles.dot, { backgroundColor: TONE[t] }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {info && <Text style={styles.info}>{info}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}

      {away.length > 0 && (
        <Card style={styles.awayCard}>
          <View style={styles.avatars}>
            {away.slice(0, 3).map((e, i) => {
              const sick = e.type === 'away' && e.abs.kind === 'syk';
              return (
                <View
                  key={e.key}
                  style={[
                    styles.avatar,
                    i > 0 && { marginLeft: -8 },
                    { backgroundColor: sick ? colors.burgundyBg : colors.purpleBg },
                  ]}>
                  <Text
                    style={[styles.avatarText, { color: sick ? colors.burgundy : colors.purple }]}>
                    {e.type === 'away' ? initials(e.abs.name) : ''}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.awayTitle}>
              {away.length} borte{' '}
              {day === today ? 'i dag' : longDay(day).split(' ')[0].toLowerCase()}
            </Text>
            <Text style={styles.awayText}>
              {away
                .map((e) =>
                  e.type === 'away' ? `${e.abs.name} ${absenceName(e.abs).toLowerCase()}` : '',
                )
                .join(' · ')}
            </Text>
          </View>
        </Card>
      )}

      <View style={styles.dayHead}>
        <Text style={styles.dayTitle} accessibilityRole="header">
          {longDay(day)}
          {day === today ? ' · I dag' : ''}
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

      <Card style={styles.day}>
        {entries.length === 0 && adding?.day !== day && (
          <Text style={styles.empty}>Ingenting lagt inn.</Text>
        )}

        {entries.map((e, i) => {
          const owner = e.type === 'event' ? e.event.uid : e.type === 'away' ? e.abs.uid : '';
          const canDelete = (e.type === 'event' || e.type === 'away') && (owner === uid || isAdmin);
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
            <View key={e.key} style={i > 0 && styles.entrySep}>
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
                  {e.type === 'fixed' && (
                    <Text style={[styles.muted, { flex: 1 }]}>
                      {e.skipped
                        ? 'Du deltar ikke. Det står ikke i planen din.'
                        : 'Fast møte for hele teamet hver uke. Står i planen din.'}
                    </Text>
                  )}
                  {e.type === 'fixed' && onSkip && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${e.skipped ? 'Delta likevel på' : 'Jeg deltar ikke på'} ${e.meeting.name}`}
                      onPress={async () => {
                        setError(null);
                        try {
                          await onSkip(e.meeting.id, !e.skipped);
                          setSelected(null);
                          setInfo(
                            e.skipped
                              ? `${e.meeting.name} er tilbake i planen din.`
                              : `${e.meeting.name} er fjernet fra planen din. Bare for deg.`,
                          );
                        } catch {
                          setError('Kunne ikke lagre. Sjekk at du er på nett.');
                        }
                      }}
                      style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                      <Text style={styles.editText}>
                        {e.skipped ? 'Delta likevel' : 'Jeg deltar ikke'}
                      </Text>
                    </Pressable>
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

      <Text style={styles.footer}>
        Prikkene viser hva som skjer: blå arrangement, lilla borte, rød syk, oransje sent eller
        bytte. Grå er faste møter for hele teamet. Det som er over, slettes av seg selv.
      </Text>
    </>
  );
}

const LETTERS = ['M', 'T', 'O', 'T', 'F', 'L', 'S'];
const TONE: Record<EntryTone, string> = {
  event: colors.primary,
  away: colors.purple,
  sick: colors.burgundy,
  late: colors.urgent,
  fixed: colors.muted,
};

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
  const p = entryParts(e);
  const allDay = p.time === 'Hele dagen';
  // Faste teammøter er dempet, så det som er nytt denne uka (fravær, arrangementer) synes best.
  const dim = e.type === 'fixed';
  return (
    <View style={styles.line}>
      <Text style={[styles.time, allDay && styles.timeSmall]}>
        {allDay ? 'Hele\ndagen' : p.time}
      </Text>
      <View style={[styles.bar, { backgroundColor: TONE[entryTone(e)] }]} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.lineText, dim && styles.lineTextDim]}>{p.title}</Text>
        {p.sub !== '' && <Text style={styles.lineSub}>{p.sub}</Text>}
      </View>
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
