// «Be om hjelp», min forespørsel, og «Trenger hjelp nå» med «Jeg kommer».
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, CallButton, colors } from '@/components/ui';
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
import { ago } from '@/lib/time';
import { shownStatus } from '@/lib/workDay';

const HELP_BLUE = '#1565C0';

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
};

export function HelpSection({ team, uid, me, members, requests, places, now }: Props) {
  const { mine, open, helping } = splitRequests(requests, uid);
  const [picker, setPicker] = useState<Picker>(null);
  const [noteKind, setNoteKind] = useState<HelpKind>('sporsmal');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
      await sendRequest(team, uid, me.displayName, me.place, kind, count, helpersNeeded, text);
      setPicker(null);
      setNote('');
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
      if (!ok) setNotice(`Nok hjelpere kommer allerede til ${r.fromName}.`);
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
        {!done && (
          <Text style={styles.detail}>
            {r.helperNames.length > 0
              ? `Venter på ${missing} til …`
              : anyoneFree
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
            placeholder={noteKind === 'sporsmal' ? 'Kort spørsmål (frivillig)' : 'Kort tekst (frivillig)'}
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
          <Text style={styles.bigLine}>Hva trenger du hjelp til?</Text>
          <Text style={styles.detail}>Stedet ditt følger med: {placeName(me.place)}</Text>
          <View style={styles.grid}>
            {HELP_KINDS.map((k) => (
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
          <BigButton title="Avbryt" variant="secondary" onPress={() => setPicker(null)} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setNotice(null);
            setPicker('kind');
          }}
          style={({ pressed }) => [styles.askButton, pressed && { opacity: 0.8 }]}>
          <Text style={styles.askText}>Be om hjelp</Text>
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

      {open.length > 0 && <Text style={styles.section}>Trenger hjelp nå</Text>}
      {open.map((r) => {
        const fromPhone = phoneOf(r.fromUid);
        return (
          <View key={r.id} style={[styles.card, styles.cardWaiting]}>
            <View style={styles.nameRow}>
              <Text style={[styles.bigLine, styles.flex]}>{r.fromName}</Text>
              {fromPhone && <CallButton phone={fromPhone} />}
            </View>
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
  section: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 4 },
  notice: { fontSize: 16, color: colors.danger },
  askButton: {
    minHeight: 64,
    borderRadius: 14,
    backgroundColor: HELP_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  card: { borderRadius: 14, borderWidth: 2, padding: 14, gap: 8 },
  cardWaiting: { borderColor: '#E0A800', backgroundColor: colors.warningBg },
  cardDone: { borderColor: '#1B873F', backgroundColor: '#E8F5EC' },
  cardChoose: { borderColor: HELP_BLUE, backgroundColor: '#EAF1FB' },
  bigLine: { fontSize: 20, fontWeight: '700', color: colors.text },
  detail: { fontSize: 16, color: colors.text },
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
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 12,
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
    borderRadius: 12,
    backgroundColor: HELP_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  number: { flexBasis: '30%' },
  kindText: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', textAlign: 'center' },
});
