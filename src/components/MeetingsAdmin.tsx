// Faste møter for hele teamet (Rikard 11. des), under Meny › Faste møter. Bare admin.
// Admin legger til, endrer og fjerner møtene; alle i teamet får dem i planen sin av seg selv.
// Skjemaet går ett steg om gangen (Rikard liker få valg om gangen): Navn → Dag → Tid → Sted.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Dropdown } from '@/components/Dropdown';
import { PlaceButtons } from '@/components/PlaceButtons';
import { Icon } from '@/components/icons';
import { BigButton, colors, radius } from '@/components/ui';
import { DEFAULT_MEETINGS } from '@/config/meetings';
import { font } from '@/config/typography';
import {
  MAX_MEETING_NAME,
  MEETING_WEEKDAYS,
  meetingNameProblem,
  meetingWhen,
  type Meeting,
} from '@/lib/meetings';
import {
  addDefaultMeetings,
  addMeeting,
  removeMeeting,
  updateMeeting,
  type MeetingInput,
} from '@/lib/meetingStore';
import { PLAN_DURATIONS, PLAN_STARTS, WEEKDAY_NAMES, clock, durationText } from '@/lib/plan';
import { placeNameFrom, type Place } from '@/lib/places';

type Props = {
  team: string;
  uid: string;
  meetings: Meeting[];
  places: Place[];
  onAddPlace: (name: string) => Promise<string>;
};

type Draft = MeetingInput & { id?: string; step: 1 | 2 | 3 | 4 };

const EMPTY: Draft = { name: '', weekday: 1, start: 14 * 60, minutes: 60, step: 1 };

export function MeetingsAdmin({ team, uid, meetings, places, onAddPlace }: Props) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  /** Møtet som venter på «Ja, fjern for alle». */
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function run(key: string, action: () => Promise<unknown>, done: string) {
    setBusy(key);
    setError(null);
    setInfo(null);
    try {
      await action();
      setInfo(done);
      return true;
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett og at du er admin.');
      return false;
    } finally {
      setBusy(null);
    }
  }

  const placeText = (m: Pick<Meeting, 'place'>) =>
    m.place ? placeNameFrom(places, m.place) : 'Uten sted';

  if (draft) return meetingForm(draft);

  return (
    <View style={styles.wrap}>
      <Text style={styles.hint}>
        Møtene her kommer av seg selv i planen til alle i teamet, med påminnelse 10 min før. Hver
        kollega kan selv velge «Jeg deltar ikke» eller endre tid og sted for seg.
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
      {info && <Text style={styles.info}>{info}</Text>}

      <View style={styles.card}>
        {meetings.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.body}>Ingen faste møter ennå.</Text>
            <BigButton
              title={`Legg inn ${DEFAULT_MEETINGS.map((m) => m.name)
                .join(', ')
                .replace(/, ([^,]*)$/, ' og $1')}`}
              busy={busy === 'start'}
              onPress={() =>
                run('start', () => addDefaultMeetings(team, uid), 'Lagt inn for hele teamet.')
              }
            />
            <Text style={styles.small}>
              Samme tider som før (sted Møterom). Du kan endre dem etterpå.
            </Text>
          </View>
        )}
        {meetings.map((m, n) => {
          const open = picked === m.id;
          return (
            <View key={m.id} style={n > 0 && styles.divider}>
              <Pressable
                accessibilityRole="button"
                aria-expanded={open}
                accessibilityLabel={`${m.name}, ${meetingWhen(m)}, ${placeText(m)}`}
                onPress={() => {
                  setPicked(open ? null : m.id);
                  setConfirm(null);
                }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <View style={styles.iconCircle}>
                  <Icon name="people" color={colors.green} size={20} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.name}>{m.name}</Text>
                  <Text style={styles.small}>
                    {cap(meetingWhen(m))} · {placeText(m)}
                  </Text>
                </View>
                <Icon name="edit" color={colors.link} size={20} />
              </Pressable>
              {open && confirm !== m.id && (
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setError(null);
                      setInfo(null);
                      setDraft({ ...m, step: 4 });
                    }}
                    style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                    <Text style={styles.editText}>Endre</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setConfirm(m.id)}
                    style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
                    <Text style={styles.removeText}>Fjern</Text>
                  </Pressable>
                </View>
              )}
              {open && confirm === m.id && (
                <View style={styles.confirm}>
                  <Text style={styles.body}>Fjerne {m.name} fra planen til alle i teamet?</Text>
                  <View style={styles.actions}>
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy === m.id}
                      onPress={async () => {
                        if (
                          await run(
                            m.id,
                            () => removeMeeting(team, m.id),
                            `${m.name} er fjernet for alle.`,
                          )
                        )
                          setPicked(null);
                      }}
                      style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
                      <Text style={styles.removeText}>
                        {busy === m.id ? '…' : 'Ja, fjern for alle'}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setConfirm(null)}
                      style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                      <Text style={styles.editText}>Avbryt</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </View>

      <BigButton
        title="+ Nytt fast møte"
        variant={meetings.length === 0 ? 'secondary' : 'primary'}
        onPress={() => {
          setError(null);
          setInfo(null);
          setPicked(null);
          setDraft(EMPTY);
        }}
      />
    </View>
  );

  /** Skjemaet, ett steg om gangen. Valgene fra forrige steg står øverst og kan trykkes. */
  function meetingForm(d: Draft) {
    const set = (p: Partial<Draft>) => setDraft({ ...d, ...p });
    const nameProblem = meetingNameProblem(d.name);

    function done(step: Draft['step'], label: string, value: string) {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value}. Trykk for å endre.`}
          onPress={() => set({ step })}
          style={({ pressed }) => [styles.doneRow, pressed && styles.pressed]}>
          <Text style={styles.small}>{label}</Text>
          <Text style={[styles.name, styles.flex]} numberOfLines={1}>
            {value}
          </Text>
          <Text style={styles.link}>Endre</Text>
        </Pressable>
      );
    }

    async function save() {
      if (nameProblem) return set({ step: 1 });
      const input: MeetingInput = {
        name: d.name.trim(),
        weekday: d.weekday,
        start: d.start,
        minutes: d.minutes,
        place: d.place || undefined,
      };
      const ok = await run(
        'lagre',
        () => (d.id ? updateMeeting(team, uid, d.id, input) : addMeeting(team, uid, input)),
        d.id
          ? `${input.name} er endret for alle.`
          : `${input.name} er lagt inn i planen til alle i teamet.`,
      );
      if (ok) {
        setDraft(null);
        setPicked(null);
      }
    }

    return (
      <View style={styles.wrap}>
        <View style={styles.card}>
          <View style={styles.stepHead}>
            <Text style={[styles.title, styles.flex]}>
              {d.id ? 'Endre fast møte' : 'Nytt fast møte'}
            </Text>
            <Text style={styles.small}>Steg {d.step} av 4</Text>
          </View>

          {d.step > 1 && done(1, 'Navn', d.name.trim())}
          {d.step > 2 && done(2, 'Dag', cap(WEEKDAY_NAMES[d.weekday - 1]))}
          {d.step > 3 && done(3, 'Tid', `${clock(d.start)}–${clock(d.start + d.minutes)}`)}

          {d.step === 1 && (
            <>
              <Text style={styles.label}>Hva heter møtet?</Text>
              <TextInput
                style={styles.input}
                value={d.name}
                onChangeText={(name) => set({ name })}
                placeholder="f.eks. Fagmøte"
                placeholderTextColor={colors.muted}
                maxLength={MAX_MEETING_NAME}
                autoCorrect={false}
                accessibilityLabel="Hva heter møtet?"
              />
              <Text style={d.name.trim() && nameProblem ? styles.error : styles.warn}>
                {(d.name.trim() && nameProblem) ||
                  'Ikke skriv pasientinformasjon. Hele teamet ser navnet.'}
              </Text>
              <BigButton
                title="Neste: Hvilken dag? ›"
                disabled={!!nameProblem}
                onPress={() => set({ step: 2 })}
              />
            </>
          )}

          {d.step === 2 && (
            <>
              <Text style={styles.label}>Hvilken dag?</Text>
              <View style={styles.chips}>
                {MEETING_WEEKDAYS.map((wd) => {
                  const on = wd === d.weekday;
                  return (
                    <Pressable
                      key={wd}
                      accessibilityRole="radio"
                      aria-checked={on}
                      onPress={() => set({ weekday: wd, step: 3 })}
                      style={({ pressed }) => [
                        styles.chip,
                        on && styles.chipOn,
                        pressed && styles.pressed,
                      ]}>
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>
                        {cap(WEEKDAY_NAMES[wd - 1])}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.small}>Hver uke. Trykk på dagen for å gå videre.</Text>
            </>
          )}

          {d.step === 3 && (
            <>
              <Text style={styles.label}>Når?</Text>
              <View style={styles.whenRow}>
                <View style={styles.whenCell}>
                  <Text style={styles.small}>Fra kl.</Text>
                  <Dropdown
                    label="Fra klokka"
                    value={d.start}
                    options={withCurrent(PLAN_STARTS, d.start).map((m) => ({
                      value: m,
                      label: clock(m),
                    }))}
                    onChange={(start) => set({ start })}
                  />
                </View>
                <View style={styles.whenCell}>
                  <Text style={styles.small}>Varighet</Text>
                  <Dropdown
                    label="Varighet"
                    value={d.minutes}
                    options={withCurrent([15, 30, 45, ...PLAN_DURATIONS], d.minutes).map((m) => ({
                      value: m,
                      label: durationText(m),
                    }))}
                    onChange={(minutes) => set({ minutes })}
                  />
                </View>
              </View>
              <BigButton title="Neste: Hvor? ›" onPress={() => set({ step: 4 })} />
            </>
          )}

          {d.step === 4 && (
            <>
              <View style={styles.stepHead}>
                <Text style={[styles.label, styles.flex]}>Hvor?</Text>
                {!!d.place && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => set({ place: undefined })}
                    style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}>
                    <Text style={styles.link}>Uten sted</Text>
                  </Pressable>
                )}
              </View>
              <PlaceButtons
                places={places}
                current={d.place ?? null}
                rooms={false}
                onSelect={(place) => set({ place })}
                onAdd={async (name) => {
                  const place = await onAddPlace(name);
                  setDraft((cur) => (cur ? { ...cur, place } : cur));
                }}
              />
              <BigButton
                title={d.id ? 'Lagre endring for alle' : 'Lagre for hele teamet'}
                busy={busy === 'lagre'}
                onPress={save}
              />
            </>
          )}

          {error && <Text style={styles.error}>{error}</Text>}
          <Pressable
            accessibilityRole="button"
            onPress={() => setDraft(null)}
            style={({ pressed }) => [styles.linkBtn, styles.center, pressed && styles.pressed]}>
            <Text style={styles.link}>Avbryt</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);

/** Legg til verdien som finnes fra før, hvis den ikke er blant valgene. */
function withCurrent(list: number[], current: number): number[] {
  const all = list.includes(current) ? list : [...list, current];
  return [...new Set(all)].sort((a, b) => a - b);
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { borderRadius: radius.lg, padding: 16, gap: 12, backgroundColor: colors.card },
  hint: { ...font.small, color: colors.muted },
  body: { ...font.body, color: colors.text },
  small: { ...font.small, color: colors.muted },
  name: { ...font.body, fontWeight: '700', color: colors.text },
  title: { ...font.title, color: colors.text },
  label: { ...font.body, fontWeight: '700', color: colors.text },
  error: { ...font.small, color: colors.danger },
  warn: { ...font.small, color: colors.muted },
  info: { ...font.small, fontWeight: '700', color: colors.green },
  empty: { gap: 10 },
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.greenTint,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 8 },
  confirm: { gap: 8, paddingBottom: 4 },
  editBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: { ...font.body, fontWeight: '700', color: colors.link },
  removeBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.redBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { ...font.body, fontWeight: '700', color: colors.danger },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.band,
  },
  link: { ...font.body, fontWeight: '700', color: colors.link },
  linkBtn: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  input: {
    ...font.body,
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    color: colors.text,
    backgroundColor: colors.card,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...font.body, fontWeight: '600', color: colors.text },
  chipTextOn: { color: '#FFFFFF' },
  whenRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  whenCell: { flexGrow: 1, flexBasis: 130, gap: 4 },
  pressed: { opacity: 0.7 },
});
