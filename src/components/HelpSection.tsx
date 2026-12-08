// «Be om hjelp», min forespørsel, og «Trenger hjelp nå» med «Jeg kommer».
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, CallButton, SectionLabel, colors, radius, shadow } from '@/components/ui';
import {
  HELPER_COUNTS,
  HELP_KINDS,
  MAX_NOTE_LENGTH,
  NOTE_KINDS,
  PATIENT_COUNTS,
  helpKindName,
  type HelpKind,
} from '@/config/helpKinds';
import type { Member } from '@/lib/members';
import { placeNameFrom, type Place } from '@/lib/places';
import {
  acceptRequest,
  closeRequest,
  helpersText,
  sendRequest,
  splitRequests,
  type HelpRequest,
} from '@/lib/requests';
import { notifyPush } from '@/lib/push';
import { ago } from '@/lib/time';
import { shownStatus } from '@/lib/workDay';

const HELP_BLUE = colors.help;

/** Hvilket valgvindu som vises: typer, antall pasienter eller antall hjelpere. */
type Picker = null | 'kind' | 'patients' | 'helpers' | 'note';

type Props = {
  team: string;
  uid: string;
  me: Member;
  members: Member[];
  requests: HelpRequest[];
  places: Place[];
  now: Date;
  /** Kollega valgt med «Spør» i kollegalisten (direkte forespørsel). */
  askTarget: { uid: string; name: string } | null;
  onClearTarget: () => void;
};

export function HelpSection({
  team,
  uid,
  me,
  members,
  requests,
  places,
  now,
  askTarget,
  onClearTarget,
}: Props) {
  const { mine, open, helping } = splitRequests(requests, uid);
  const [picker, setPicker] = useState<Picker>(null);
  const [noteKind, setNoteKind] = useState<HelpKind>('sporsmal');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notifyAll, setNotifyAll] = useState(false);

  // «Spør» i kollegalisten åpner valgene, rettet mot den kollegaen.
  useEffect(() => {
    if (askTarget) {
      setNotice(null);
      setPicker('kind');
    }
  }, [askTarget]);

  function closePicker() {
    setPicker(null);
    setNotifyAll(false);
    onClearTarget();
  }

  const placeName = (id: string) => placeNameFrom(places, id);
  const phoneOf = (memberUid: string) => members.find((m) => m.uid === memberUid)?.phone;
  const anyoneFree = members.some((m) => m.uid !== uid && shownStatus(m, now) === 'ledig');
  const kindText = (r: HelpRequest) => helpKindName(r.kind, r.count, r.helpersNeeded);

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setNotice(null);
    try {
      await action();
    } catch {
      setNotice('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
    } finally {
      setBusy(null);
    }
  }

  function send(kind: HelpKind, count?: number, helpersNeeded?: number, text?: string) {
    run('send', async () => {
      const ref = await sendRequest(team, uid, me.displayName, me.place, {
        kind,
        count,
        helpersNeeded,
        note: text,
        to: askTarget ?? undefined,
        notifyAll,
      });
      notifyPush(team, ref.id, 'ny');
      setNote('');
      closePicker();
    });
  }

  function pickKind(kind: HelpKind) {
    if (kind === 'pasienter') setPicker('patients');
    else if (kind === 'tung') setPicker('helpers');
    else if (NOTE_KINDS.includes(kind)) {
      setNoteKind(kind);
      setPicker('note');
    } else send(kind);
  }

  function accept(r: HelpRequest) {
    run(r.id, async () => {
      const ok = await acceptRequest(team, r.id, uid, me.displayName);
      if (ok) notifyPush(team, r.id, 'kommer');
      else setNotice(`Nok hjelpere kommer allerede til ${r.fromName}.`);
    });
  }

  /** «Ring»-knapper til de som kommer (de som har lagt inn nummer). */
  function helperCalls(r: HelpRequest, skipUid?: string) {
    const withPhone = r.helperUids
      .map((id, i) => ({ id, name: r.helperNames[i], phone: phoneOf(id) }))
      .filter((h) => h.id !== skipUid && h.phone);
    if (withPhone.length === 0) return null;
    return (
      <View style={styles.calls}>
        {withPhone.map((h) => (
          <CallButton key={h.id} phone={h.phone!} label={`Ring ${h.name}`} />
        ))}
      </View>
    );
  }

  function numberGrid(
    title: string,
    hint: string,
    values: number[],
    onPick: (n: number) => void,
    a11y: (n: number) => string,
  ) {
    return (
      <View style={[styles.card, styles.cardChoose]}>
        <Text style={styles.bigLine}>{title}</Text>
        <Text style={styles.detail}>{hint}</Text>
        <Text style={styles.detail}>Stedet ditt følger med: {placeName(me.place)}</Text>
        <View style={styles.grid}>
          {values.map((n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={a11y(n)}
              disabled={busy === 'send'}
              onPress={() => onPick(n)}
              style={({ pressed }) => [styles.kind, styles.number, pressed && { opacity: 0.7 }]}>
              <Text style={styles.kindText}>{n}</Text>
            </Pressable>
          ))}
        </View>
        <BigButton title="Tilbake" variant="secondary" onPress={() => setPicker('kind')} />
      </View>
    );
  }

  function myRequest(r: HelpRequest) {
    const done = r.state === 'accepted';
    const missing = r.helpersNeeded - r.helperUids.length;
    return (
      <View style={[styles.card, done ? styles.cardDone : styles.cardWaiting]}>
        <Text style={styles.bigLine}>
          {r.helperNames.length > 0 ? `✓ ${helpersText(r.helperNames)}` : 'Du ber om hjelp'}
        </Text>
        <Text style={styles.detail}>
          {kindText(r)} · {placeName(r.place)} · {ago(r.createdAt, now)}
        </Text>
        {r.note && <Text style={styles.note}>«{r.note}»</Text>}
        {r.toName && <Text style={styles.tag}>Spurt direkte: {r.toName}</Text>}
        {r.notifyAll && <Text style={styles.tag}>Varslet alle på jobb</Text>}
        {!done && (
          <Text style={styles.detail}>
            {r.helperNames.length > 0
              ? `Venter på ${missing} til …`
              : r.toName
                ? `Venter på svar fra ${r.toName} …`
                : anyoneFree || r.notifyAll
                  ? 'Venter på svar …'
                  : 'Ingen er ledig akkurat nå, men alle på jobb ser forespørselen.'}
          </Text>
        )}
        {helperCalls(r)}
        <BigButton
          title="Avslutt"
          variant="secondary"
          busy={busy === 'close'}
          onPress={() => run('close', () => closeRequest(team, r.id))}
        />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {notice && <Text style={styles.notice}>{notice}</Text>}

      {mine ? (
        myRequest(mine)
      ) : picker === 'patients' ? (
        numberGrid(
          'Hvor mange pasienter?',
          'Bare antall. Ikke skriv hvem det gjelder.',
          PATIENT_COUNTS,
          (n) => send('pasienter', n),
          (n) => `${n} pasienter`,
        )
      ) : picker === 'helpers' ? (
        numberGrid(
          'Hvor mange hjelpere trenger du?',
          'Forespørselen står åpen til så mange har trykket «Jeg kommer».',
          HELPER_COUNTS,
          (n) => send('tung', undefined, n),
          (n) => `${n} hjelpere`,
        )
      ) : picker === 'note' ? (
        <View style={[styles.card, styles.cardChoose]}>
          <Text style={styles.bigLine}>{helpKindName(noteKind)}</Text>
          <Text style={styles.warning}>Ikke skriv pasientinformasjon.</Text>
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder={
              noteKind === 'sporsmal' ? 'Kort spørsmål (frivillig)' : 'Kort tekst (frivillig)'
            }
            maxLength={MAX_NOTE_LENGTH}
            multiline
            autoFocus
          />
          <Text style={styles.counter}>
            {note.length}/{MAX_NOTE_LENGTH} · Stedet ditt følger med: {placeName(me.place)}
          </Text>
          <BigButton
            title={note.trim() ? 'Send' : 'Send uten tekst'}
            busy={busy === 'send'}
            onPress={() => send(noteKind, undefined, undefined, note)}
          />
          <BigButton title="Tilbake" variant="secondary" onPress={() => setPicker('kind')} />
        </View>
      ) : picker === 'kind' ? (
        <View style={[styles.card, styles.cardChoose]}>
          <Text style={styles.bigLine}>
            {askTarget ? `Spør ${askTarget.name} om hjelp` : 'Hva trenger du hjelp til?'}
          </Text>
          <Text style={styles.detail}>Stedet ditt følger med: {placeName(me.place)}</Text>
          {!askTarget && (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: notifyAll }}
              onPress={() => setNotifyAll((v) => !v)}
              style={({ pressed }) => [
                styles.toggle,
                notifyAll && styles.toggleOn,
                pressed && { opacity: 0.8 },
              ]}>
              <View style={[styles.toggleBox, notifyAll && styles.toggleBoxOn]}>
                {notifyAll && <Text style={styles.toggleCheck}>✓</Text>}
              </View>
              <View style={styles.flex}>
                <Text style={styles.toggleTitle}>Varsle alle på jobb</Text>
                <Text style={styles.toggleSub}>
                  {notifyAll
                    ? 'Alle på jobb får varsel, uansett status.'
                    : 'Ellers får bare de som er Ledig varsel.'}
                </Text>
              </View>
            </Pressable>
          )}
          <View style={styles.grid}>
            {HELP_KINDS.filter((k) => !(askTarget && k.id === 'tung')).map((k) => (
              <Pressable
                key={k.id}
                accessibilityRole="button"
                disabled={busy === 'send'}
                onPress={() => pickKind(k.id)}
                style={({ pressed }) => [styles.kind, pressed && { opacity: 0.7 }]}>
                <Text style={styles.kindText}>{k.navn}</Text>
              </Pressable>
            ))}
          </View>
          <BigButton title="Avbryt" variant="secondary" onPress={closePicker} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setNotice(null);
            setPicker('kind');
          }}
          style={({ pressed }) => [styles.askButton, pressed && { opacity: 0.8 }]}>
          <View style={styles.askIcon}>
            <Text style={styles.askIconText}>+</Text>
          </View>
          <View style={styles.askBody}>
            <Text style={styles.askText}>Be om hjelp</Text>
            <Text style={styles.askSub}>Forflytning, løft, pasienter, spørsmål</Text>
          </View>
        </Pressable>
      )}

      {helping.map((r) => {
        const others = r.helperNames.filter((_, i) => r.helperUids[i] !== uid);
        const fromPhone = phoneOf(r.fromUid);
        return (
          <View key={r.id} style={[styles.card, styles.cardDone]}>
            <Text style={styles.bigLine}>Du skal hjelpe {r.fromName}</Text>
            <Text style={styles.detail}>
              {kindText(r)} · {placeName(r.place)}
            </Text>
            {r.note && <Text style={styles.note}>«{r.note}»</Text>}
            {others.length > 0 && <Text style={styles.detail}>Sammen med {others.join(', ')}</Text>}
            {r.state === 'open' && (
              <Text style={styles.detail}>
                Venter på {r.helpersNeeded - r.helperUids.length} til …
              </Text>
            )}
            {fromPhone && (
              <View style={styles.calls}>
                <CallButton phone={fromPhone} label={`Ring ${r.fromName}`} />
              </View>
            )}
          </View>
        );
      })}

      {!mine && !picker && open.length === 0 && helping.length === 0 && (
        <Text style={styles.empty}>Ingen trenger hjelp nå.</Text>
      )}

      {open.length > 0 && <SectionLabel>{`Trenger hjelp nå (${open.length})`}</SectionLabel>}
      {open.map((r) => {
        const fromPhone = phoneOf(r.fromUid);
        return (
          <View key={r.id} style={[styles.card, styles.cardWaiting]}>
            <View style={styles.nameRow}>
              <Text style={[styles.bigLine, styles.flex]}>{r.fromName}</Text>
              {fromPhone && <CallButton phone={fromPhone} />}
            </View>
            {r.toUid === uid && <Text style={styles.tag}>Spør deg direkte</Text>}
            <Text style={styles.detail}>
              {kindText(r)} · {placeName(r.place)} · {ago(r.createdAt, now)}
            </Text>
            {r.note && <Text style={styles.note}>«{r.note}»</Text>}
            {r.helperNames.length > 0 && (
              <Text style={styles.detail}>
                {helpersText(r.helperNames)}, trenger {r.helpersNeeded - r.helperUids.length} til
              </Text>
            )}
            <BigButton title="Jeg kommer" busy={busy === r.id} onPress={() => accept(r)} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  notice: { fontSize: 16, color: colors.danger },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  askButton: {
    minHeight: 76,
    borderRadius: radius.lg,
    backgroundColor: HELP_BLUE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    ...shadow,
  },
  askIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  askIconText: { color: '#FFFFFF', fontSize: 30, fontWeight: '600', lineHeight: 34 },
  askBody: { flex: 1, gap: 2 },
  askText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  askSub: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    padding: 16,
    gap: 10,
    backgroundColor: colors.card,
    ...shadow,
  },
  cardWaiting: { borderColor: colors.warningBorder, backgroundColor: '#FFFBEB' },
  cardDone: { borderColor: colors.successBorder, backgroundColor: '#F0FDF4' },
  cardChoose: { borderColor: colors.border, backgroundColor: colors.card },
  bigLine: { fontSize: 20, fontWeight: '700', color: colors.text },
  tag: {
    alignSelf: 'flex-start',
    fontSize: 13,
    fontWeight: '700',
    color: colors.help,
    backgroundColor: colors.helpSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.input,
  },
  toggleOn: { borderColor: colors.help, backgroundColor: colors.helpSoft },
  toggleBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBoxOn: { backgroundColor: colors.help, borderColor: colors.help },
  toggleCheck: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  toggleTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  toggleSub: { fontSize: 14, color: colors.muted },
  detail: { fontSize: 15, color: colors.muted },
  note: { fontSize: 17, fontStyle: 'italic', color: colors.text },
  warning: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: colors.warningBg,
    padding: 8,
    borderRadius: 8,
  },
  input: {
    minHeight: 72,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 18,
    backgroundColor: '#FFFFFF',
    color: colors.text,
    textAlignVertical: 'top',
  },
  counter: { fontSize: 14, color: colors.muted },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  calls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kind: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 64,
    borderRadius: radius.md,
    backgroundColor: HELP_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  number: { flexBasis: '30%' },
  kindText: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', textAlign: 'center' },
});
