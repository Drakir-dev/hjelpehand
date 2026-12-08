// «Be om hjelp», min forespørsel, og «Trenger hjelp nå» med «Jeg kommer».
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BigButton, colors } from '@/components/ui';
import { HELP_KINDS, PATIENT_COUNTS, helpKindName, type HelpKind } from '@/config/helpKinds';
import type { Member } from '@/lib/members';
import { placeNameFrom, type Place } from '@/lib/places';
import {
  acceptRequest,
  closeRequest,
  sendRequest,
  splitRequests,
  type HelpRequest,
} from '@/lib/requests';
import { ago } from '@/lib/time';
import { shownStatus } from '@/lib/workDay';

const HELP_BLUE = '#1565C0';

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
  const [choosing, setChoosing] = useState(false);
  const [pickCount, setPickCount] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const placeName = (id: string) => placeNameFrom(places, id);
  const anyoneFree = members.some((m) => m.uid !== uid && shownStatus(m, now) === 'ledig');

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

  function send(kind: HelpKind, count?: number) {
    run('send', async () => {
      await sendRequest(team, uid, me.displayName, me.place, kind, count);
      setChoosing(false);
      setPickCount(false);
    });
  }

  function cancelChoosing() {
    setChoosing(false);
    setPickCount(false);
  }

  function accept(r: HelpRequest) {
    run(r.id, async () => {
      const ok = await acceptRequest(team, r.id, uid, me.displayName);
      if (!ok) setNotice(`Noen kommer allerede til ${r.fromName}.`);
    });
  }

  return (
    <View style={styles.wrap}>
      {notice && <Text style={styles.notice}>{notice}</Text>}

      {mine ? (
        <View style={[styles.card, mine.state === 'accepted' ? styles.cardDone : styles.cardWaiting]}>
          {mine.state === 'accepted' ? (
            <Text style={styles.bigLine}>✓ {mine.acceptedByName} kommer</Text>
          ) : (
            <Text style={styles.bigLine}>Du ber om hjelp</Text>
          )}
          <Text style={styles.detail}>
            {helpKindName(mine.kind, mine.count)} · {placeName(mine.place)} · {ago(mine.createdAt, now)}
          </Text>
          {mine.state === 'open' && (
            <Text style={styles.detail}>
              {anyoneFree
                ? 'Venter på svar …'
                : 'Ingen er ledig akkurat nå, men alle på jobb ser forespørselen.'}
            </Text>
          )}
          <BigButton
            title="Avslutt"
            variant="secondary"
            busy={busy === 'close'}
            onPress={() => run('close', () => closeRequest(team, mine.id))}
          />
        </View>
      ) : choosing && pickCount ? (
        <View style={[styles.card, styles.cardChoose]}>
          <Text style={styles.bigLine}>Hvor mange pasienter?</Text>
          <Text style={styles.detail}>Bare antall. Ikke skriv hvem det gjelder.</Text>
          <Text style={styles.detail}>Stedet ditt følger med: {placeName(me.place)}</Text>
          <View style={styles.grid}>
            {PATIENT_COUNTS.map((n) => (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={`${n} pasienter`}
                disabled={busy === 'send'}
                onPress={() => send('pasienter', n)}
                style={({ pressed }) => [styles.kind, styles.count, pressed && { opacity: 0.7 }]}>
                <Text style={styles.kindText}>{n}</Text>
              </Pressable>
            ))}
          </View>
          <BigButton title="Tilbake" variant="secondary" onPress={() => setPickCount(false)} />
        </View>
      ) : choosing ? (
        <View style={[styles.card, styles.cardChoose]}>
          <Text style={styles.bigLine}>Hva trenger du hjelp til?</Text>
          <Text style={styles.detail}>Stedet ditt følger med: {placeName(me.place)}</Text>
          <View style={styles.grid}>
            {HELP_KINDS.map((k) => (
              <Pressable
                key={k.id}
                accessibilityRole="button"
                disabled={busy === 'send'}
                onPress={() => (k.id === 'pasienter' ? setPickCount(true) : send(k.id))}
                style={({ pressed }) => [styles.kind, pressed && { opacity: 0.7 }]}>
                <Text style={styles.kindText}>{k.navn}</Text>
              </Pressable>
            ))}
          </View>
          <BigButton title="Avbryt" variant="secondary" onPress={cancelChoosing} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setNotice(null);
            setChoosing(true);
          }}
          style={({ pressed }) => [styles.askButton, pressed && { opacity: 0.8 }]}>
          <Text style={styles.askText}>Be om hjelp</Text>
        </Pressable>
      )}

      {helping.map((r) => (
        <View key={r.id} style={[styles.card, styles.cardDone]}>
          <Text style={styles.bigLine}>Du skal hjelpe {r.fromName}</Text>
          <Text style={styles.detail}>
            {helpKindName(r.kind, r.count)} · {placeName(r.place)}
          </Text>
        </View>
      ))}

      {open.length > 0 && <Text style={styles.section}>Trenger hjelp nå</Text>}
      {open.map((r) => (
        <View key={r.id} style={[styles.card, styles.cardWaiting]}>
          <Text style={styles.bigLine}>{r.fromName}</Text>
          <Text style={styles.detail}>
            {helpKindName(r.kind, r.count)} · {placeName(r.place)} · {ago(r.createdAt, now)}
          </Text>
          <BigButton title="Jeg kommer" busy={busy === r.id} onPress={() => accept(r)} />
        </View>
      ))}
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
  count: { flexBasis: '30%' },
  kindText: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', textAlign: 'center' },
});
