// Faste dagsoppgaver på Hjem (Rikard 12. des): «Sjekke DIPS til 11:30», «Vaske kjøkken» …
// Ett trykk «Jeg tar den», så «Ferdig». Alle i teamet kan lage, endre og fjerne oppgavene
// («Endre» i kortet). Neste dag er alle ledige igjen.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Avatar, BigButton, Card, colors, radius } from '@/components/ui';
import { font } from '@/config/typography';
import {
  MAX_TASK_TITLE,
  MAX_TASKS,
  SUGGESTED_TASKS,
  TASK_TIMES,
  WEEKDAY_SHORT,
  WORK_WEEKDAYS,
  daysText,
  doneSummary,
  isLate,
  sortTasks,
  taskProblem,
  tasksForDay,
  type DailyTask,
  type TaskInput,
} from '@/lib/dailyTasks';
import {
  addTask,
  addTasks,
  removeTask,
  setTaskTake,
  updateTask,
  useDailyTasks,
  useTaskTakes,
} from '@/lib/dailyTaskStore';
import { personHex } from '@/lib/personColor';
import { osloMinutes } from '@/lib/workDay';
import type { Member } from '@/lib/members';

type Props = {
  team: string;
  uid: string;
  name: string;
  today: string;
  now: Date;
  members: Member[];
  /** Ventende medlem: kan ikke lese teamets data ennå. */
  enabled: boolean;
  /** Meny › Dagens oppgaver: vis alltid lista for å legge til og endre. */
  editOnly?: boolean;
};

type Draft = TaskInput & { id?: string };

export function DailyTasks({ team, uid, name, today, now, members, enabled, editOnly }: Props) {
  const tasks = useDailyTasks(team, enabled);
  const todays = tasksForDay(tasks, today);
  const takes = useTaskTakes(team, today, enabled && todays.length > 0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nowMin = osloMinutes(now);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  function take(t: DailyTask, next: 'tar' | 'ferdig' | null) {
    setError(null);
    setTaskTake(team, today, t.id, next ? { uid, name } : null, next === 'ferdig').catch(() =>
      setError('Kunne ikke lagre. Kanskje noen andre tok den først.'),
    );
  }

  async function save() {
    if (!draft) return;
    const p = taskProblem(draft.title);
    if (p) {
      setError(p);
      return;
    }
    const input: TaskInput = { title: draft.title, time: draft.time, days: draft.days };
    const ok = await run(() =>
      draft.id ? updateTask(team, draft.id, input) : addTask(team, uid, input),
    );
    if (ok) setDraft(null);
  }

  // Hjem: ingen oppgaver i dag (f.eks. helg) eller ingen oppgaver i det hele tatt (valgt 13. des):
  // ikke vis kortet. Oppgavene legges inn fra Meny › Dagens oppgaver.
  if (!editOnly && !editing && !draft && todays.length === 0) return null;

  if (draft) {
    const days = draft.days ?? WORK_WEEKDAYS;
    const toggleDay = (d: number) => {
      const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort();
      setDraft({ ...draft, days: next.length ? next : days });
    };
    return (
      <Card style={styles.card}>
        <Text style={styles.title}>{draft.id ? 'Endre oppgave' : 'Ny dagsoppgave'}</Text>
        <TextInput
          value={draft.title}
          onChangeText={(t) => {
            setDraft({ ...draft, title: t });
            setError(null);
          }}
          placeholder="F.eks. Vaske kjøkken"
          placeholderTextColor={colors.muted}
          maxLength={MAX_TASK_TITLE}
          style={styles.input}
          accessibilityLabel="Hva er oppgaven?"
        />
        <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
        <Text style={styles.label}>Gjøres innen</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {[undefined, ...TASK_TIMES].map((t) => (
            <Chip
              key={t ?? 'ingen'}
              label={t ? `kl. ${t}` : 'I løpet av dagen'}
              on={draft.time === t}
              onPress={() => setDraft({ ...draft, time: t })}
            />
          ))}
        </View>
        <Text style={styles.label}>Dager</Text>
        <View style={styles.chips}>
          {WEEKDAY_SHORT.map((d, i) => (
            <Chip
              key={d}
              label={d}
              on={days.includes(i + 1)}
              check
              onPress={() => toggleDay(i + 1)}
            />
          ))}
        </View>
        {error && <Text style={styles.error}>{error}</Text>}
        <BigButton title="Lagre" busy={busy} onPress={save} />
        <BigButton
          title="Avbryt"
          variant="secondary"
          onPress={() => {
            setDraft(null);
            setConfirm(false);
            setError(null);
          }}
        />
        {draft.id && (
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              if (!confirm) return setConfirm(true);
              const ok = await run(() => removeTask(team, draft.id!));
              if (ok) {
                setDraft(null);
                setConfirm(false);
              }
            }}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
            <Text style={styles.danger}>{confirm ? 'Ja, fjern for alle' : 'Fjern oppgaven'}</Text>
          </Pressable>
        )}
      </Card>
    );
  }

  if (editOnly || editing || tasks.length === 0) {
    const empty = tasks.length === 0;
    return (
      <Card style={styles.card}>
        <View style={styles.head}>
          <Text style={[styles.title, styles.flex]} accessibilityRole="header">
            {empty ? 'Faste dagsoppgaver' : 'Endre dagsoppgaver'}
          </Text>
          {editing && !editOnly && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setEditing(false)}
              style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
              <Text style={styles.linkText}>Ferdig</Text>
            </Pressable>
          )}
        </View>
        {empty && (
          <Text style={styles.sub}>
            Ting som skal gjøres hver dag, f.eks. sjekke DIPS, vaske kjøkken eller rydde gymsal.
            Alle i teamet kan legge til og endre.
          </Text>
        )}
        {sortTasks(tasks).map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="button"
            accessibilityHint="Endre eller fjern"
            onPress={() => setDraft({ id: t.id, title: t.title, time: t.time, days: t.days })}
            style={({ pressed }) => [styles.editRow, pressed && styles.pressed]}>
            <View style={styles.flex}>
              <Text style={styles.taskTitle}>{t.title}</Text>
              <Text style={styles.sub}>
                {daysText(t.days)}
                {t.time ? ` · innen kl. ${t.time}` : ''}
              </Text>
            </View>
            <Icon name="edit" color={colors.link} size={20} />
          </Pressable>
        ))}
        {error && <Text style={styles.error}>{error}</Text>}
        {tasks.length < MAX_TASKS && (
          <BigButton
            title="+ Ny oppgave"
            variant={empty ? 'primary' : 'secondary'}
            onPress={() => {
              setError(null);
              setDraft({ title: '' });
            }}
          />
        )}
        {empty && (
          <BigButton
            title="Legg inn forslagene"
            variant="secondary"
            busy={busy}
            onPress={() => run(() => addTasks(team, uid, SUGGESTED_TASKS))}
          />
        )}
      </Card>
    );
  }

  const sum = doneSummary(todays, takes);
  const colorOf = (u: string) => personHex(u, members.find((m) => m.uid === u)?.color);
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={styles.title} accessibilityRole="header">
            Dagens oppgaver
          </Text>
          <Text style={styles.sub}>
            {sum.done === sum.total ? 'Alt er gjort' : `${sum.done} av ${sum.total} gjort`}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Endre dagsoppgavene"
          onPress={() => setEditing(true)}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={styles.linkText}>Endre</Text>
        </Pressable>
      </View>
      {todays.map((t) => {
        const tk = takes[t.id];
        const mine = tk?.uid === uid;
        const late = isLate(t, tk, nowMin);
        return (
          <View key={t.id} style={styles.row}>
            <View style={styles.flex}>
              <Text style={[styles.taskTitle, tk?.done && styles.doneTitle]}>{t.title}</Text>
              {(t.time || tk) && (
                <Text style={[styles.sub, late && !tk && styles.late]}>
                  {[
                    t.time ? `innen kl. ${t.time}` : '',
                    tk
                      ? tk.done
                        ? `Gjort av ${mine ? 'deg' : tk.name}`
                        : `${mine ? 'Du' : tk.name} tar den`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              )}
            </View>
            {!tk && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Jeg tar ${t.title}`}
                onPress={() => take(t, 'tar')}
                style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
                <Text style={styles.pillText}>Jeg tar den</Text>
              </Pressable>
            )}
            {tk && mine && !tk.done && (
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Angre, jeg tar ikke ${t.title}`}
                  onPress={() => take(t, null)}
                  style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                  <Text style={styles.linkText}>Angre</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t.title} er ferdig`}
                  onPress={() => take(t, 'ferdig')}
                  style={({ pressed }) => [styles.pill, styles.pillOn, pressed && styles.pressed]}>
                  <Icon name="check" color={colors.onPrimary} size={18} />
                  <Text style={[styles.pillText, styles.pillTextOn]}>Ferdig</Text>
                </Pressable>
              </View>
            )}
            {tk && mine && tk.done && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Angre at ${t.title} er ferdig`}
                onPress={() => take(t, 'tar')}
                style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                <Text style={styles.linkText}>Angre</Text>
              </Pressable>
            )}
            {tk && !mine && (
              <View style={styles.who} accessibilityElementsHidden>
                <Avatar uid={tk.uid} name={tk.name} size={32} color={colorOf(tk.uid)} />
                {tk.done && (
                  <View style={styles.doneBadge}>
                    <Icon name="check" color={colors.onPrimary} size={12} />
                  </View>
                )}
              </View>
            )}
          </View>
        );
      })}
      {error && <Text style={styles.error}>{error}</Text>}
    </Card>
  );
}

function Chip({
  label,
  on,
  check,
  onPress,
}: {
  label: string;
  on: boolean;
  /** Avkrysning (flere kan velges) i stedet for ett valg. */
  check?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={check ? 'checkbox' : 'radio'}
      aria-checked={on}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  title: { ...font.title, color: colors.heading },
  sub: { ...font.small, color: colors.muted },
  late: { color: colors.danger, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
  },
  taskTitle: { ...font.body, fontWeight: '700', color: colors.text },
  doneTitle: { color: colors.muted, textDecorationLine: 'line-through' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pillOn: { backgroundColor: colors.primary },
  pillText: { ...font.small, fontWeight: '700', color: colors.primary },
  pillTextOn: { color: colors.onPrimary },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { ...font.small, fontWeight: '700', color: colors.link },
  danger: { ...font.small, fontWeight: '700', color: colors.danger, textAlign: 'center' },
  who: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  doneBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.greenSolid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    ...font.body,
    color: colors.text,
    backgroundColor: colors.input,
  },
  warn: { ...font.label, fontWeight: '700', color: colors.danger },
  label: { ...font.small, fontWeight: '700', color: colors.primaryDark },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...font.small, fontWeight: '600', color: colors.text },
  chipTextOn: { color: colors.onPrimary },
  error: { ...font.small, color: colors.danger },
  pressed: { opacity: 0.7 },
});
