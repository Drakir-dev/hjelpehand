// «Nyttig å vite» (Rikard 12. des: «spesielt for nye folk»). Under Meny › Nyttig å vite, og
// et kort på Hjem de første 14 dagene for nye i teamet. Alle kan lage, endre og fjerne notater.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/icons';
import { BigButton, Card, colors, radius } from '@/components/ui';
import { font } from '@/config/typography';
import {
  MAX_INFO,
  MAX_INFO_TEXT,
  MAX_INFO_TITLE,
  infoProblem,
  searchInfo,
  sortInfo,
  type TeamInfo,
} from '@/lib/teamInfo';
import { addInfo, removeInfo, updateInfo } from '@/lib/teamInfoStore';
import { dateText } from '@/lib/plan';
import { workDayFor } from '@/lib/workDay';

type Draft = { id?: string; title: string; text: string };

export function TeamInfoList({
  team,
  myName,
  list,
  now,
}: {
  team: string;
  myName: string;
  list: TeamInfo[];
  now: Date;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = workDayFor(now);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setDraft(null);
      setConfirm(false);
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  if (draft) {
    return (
      <Card style={styles.card}>
        <Text style={styles.title}>{draft.id ? 'Endre' : 'Nytt notat'}</Text>
        <TextInput
          value={draft.title}
          onChangeText={(t) => {
            setDraft({ ...draft, title: t });
            setError(null);
          }}
          placeholder="Overskrift, f.eks. Nøkler og adgangskort"
          placeholderTextColor={colors.muted}
          maxLength={MAX_INFO_TITLE}
          style={styles.input}
          accessibilityLabel="Overskrift"
        />
        <TextInput
          value={draft.text}
          onChangeText={(t) => {
            setDraft({ ...draft, text: t });
            setError(null);
          }}
          placeholder="Det nye kolleger bør vite"
          placeholderTextColor={colors.muted}
          maxLength={MAX_INFO_TEXT}
          multiline
          style={[styles.input, styles.textArea]}
          accessibilityLabel="Tekst"
        />
        <Text style={styles.count}>
          {draft.text.length} / {MAX_INFO_TEXT}
        </Text>
        <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <BigButton
          title="Lagre"
          busy={busy}
          onPress={() => {
            const p = infoProblem(draft.title, draft.text);
            if (p) return setError(p);
            run(() =>
              draft.id
                ? updateInfo(team, draft.id, myName, draft.title, draft.text)
                : addInfo(team, myName, draft.title, draft.text),
            );
          }}
        />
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
            onPress={() => (confirm ? run(() => removeInfo(team, draft.id!)) : setConfirm(true))}
            style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
            <Text style={styles.danger}>{confirm ? 'Ja, fjern for alle' : 'Fjern notatet'}</Text>
          </Pressable>
        )}
      </Card>
    );
  }

  const shown = sortInfo(searchInfo(list, query));
  return (
    <View style={styles.wrap}>
      <Text style={styles.intro}>
        Det som er greit for nye i teamet å vite: nøkler, utstyr, rutiner og hvem man spør. Alle kan
        legge til og rette.
      </Text>
      {list.length > 5 && (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Søk"
          placeholderTextColor={colors.muted}
          style={styles.input}
          accessibilityLabel="Søk i Nyttig å vite"
        />
      )}
      {list.length === 0 && (
        <Text style={styles.sub}>
          Ingenting her ennå. Forslag: Nøkler og adgangskort, Hvor ligger utstyret, Rutiner for
          gymsalen, Hvem spør jeg om hva.
        </Text>
      )}
      {shown.map((i) => {
        const isOpen = open === i.id;
        return (
          <Card key={i.id} style={styles.item}>
            <Pressable
              accessibilityRole="button"
              aria-expanded={isOpen}
              onPress={() => setOpen(isOpen ? null : i.id)}
              style={({ pressed }) => [styles.itemHead, pressed && styles.pressed]}>
              <Text style={[styles.itemTitle, styles.flex]}>{i.title}</Text>
              <View style={isOpen && styles.rotated}>
                <Icon name="chevronRight" color={colors.link} size={20} />
              </View>
            </Pressable>
            {isOpen && (
              <>
                <Text style={styles.text}>{i.text}</Text>
                <View style={styles.itemFoot}>
                  <Text style={[styles.sub, styles.flex]}>
                    {i.byName ? `${i.byName}, ` : ''}
                    {dateText(workDayFor(i.updatedAt), today)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Endre ${i.title}`}
                    onPress={() => {
                      setError(null);
                      setDraft({ id: i.id, title: i.title, text: i.text });
                    }}
                    style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                    <Text style={styles.linkText}>Endre</Text>
                  </Pressable>
                </View>
              </>
            )}
          </Card>
        );
      })}
      {list.length < MAX_INFO && (
        <BigButton
          title="+ Nytt notat"
          variant={list.length ? 'secondary' : 'primary'}
          onPress={() => {
            setError(null);
            setDraft({ title: '', text: '' });
          }}
        />
      )}
    </View>
  );
}

const DISMISS_KEY = (team: string, uid: string) => `hjelpehand.nyttigLukket.${team}.${uid}`;

/** Kort på Hjem for nye i teamet: «Ny her? Les Nyttig å vite». Kan lukkes for godt. */
export function NewMemberInfoCard({
  team,
  uid,
  count,
  onOpen,
}: {
  team: string;
  uid: string;
  count: number;
  onOpen: () => void;
}) {
  const [closed, setClosed] = useState(true);
  useEffect(() => {
    AsyncStorage.getItem(DISMISS_KEY(team, uid))
      .then((v) => setClosed(v === '1'))
      .catch(() => setClosed(false));
  }, [team, uid]);
  if (closed || count === 0) return null;
  const close = () => {
    setClosed(true);
    AsyncStorage.setItem(DISMISS_KEY(team, uid), '1').catch(() => {});
  };
  return (
    <View style={styles.newCard}>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          close();
          onOpen();
        }}
        style={({ pressed }) => [styles.newMain, pressed && styles.pressed]}>
        <Icon name="info" color={colors.link} size={22} />
        <View style={styles.flex}>
          <Text style={styles.itemTitle}>Ny i teamet?</Text>
          <Text style={styles.sub}>
            Les «Nyttig å vite» ({count} {count === 1 ? 'notat' : 'notater'})
          </Text>
        </View>
        <Icon name="chevronRight" color={colors.link} size={20} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Lukk"
        onPress={close}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
        <Icon name="close" color={colors.muted} size={20} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  card: { gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  title: { ...font.title, color: colors.heading },
  intro: { ...font.body, color: colors.text },
  sub: { ...font.small, color: colors.muted },
  item: { gap: 8, paddingVertical: 4 },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  itemTitle: { ...font.body, fontWeight: '700', color: colors.text },
  itemFoot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { ...font.body, color: colors.text },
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
  textArea: { minHeight: 120, textAlignVertical: 'top' },
  count: { ...font.label, color: colors.muted, textAlign: 'right' },
  warn: { ...font.label, fontWeight: '700', color: colors.danger },
  error: { ...font.small, color: colors.danger },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { ...font.small, fontWeight: '700', color: colors.link },
  danger: { ...font.small, fontWeight: '700', color: colors.danger, textAlign: 'center' },
  newCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingLeft: 14,
  },
  newMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  rotated: { transform: [{ rotate: '90deg' }] },
  pressed: { opacity: 0.7 },
});
