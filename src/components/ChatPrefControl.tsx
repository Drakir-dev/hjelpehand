// Valget for varsel fra chatten (Alle / Fravær og bytter / Bare på jobb / Aldri).
// Flyttet fra bjella i chatten til Meny › Varsler (Rikard 10. des): én plass for alle varselvalg,
// rett under «Varsel på låst skjerm», som må være på først.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/components/ui';
import { CHAT_PREFS, type ChatPref } from '@/lib/chatPref';
import { getChatPref, setChatPref } from '@/lib/push';
import { font } from '@/config/typography';

const PREF_TEXT: Record<ChatPref, { label: string; help: string }> = {
  alltid: { label: 'Alle meldinger', help: 'Hele døgnet.' },
  viktig: {
    label: 'Fravær og bytter (anbefalt)',
    help: 'Syk, fravær, vaktbytte og «kommer sent» hele døgnet. Andre meldinger bare når du er på jobb.',
  },
  jobb: { label: 'Bare når jeg er på jobb', help: 'Ingen varsler når du står som Borte.' },
  aldri: { label: 'Aldri', help: 'Du ser nye meldinger på Chat når du åpner appen.' },
};

type Props = {
  team: string;
  uid: string;
  /** Endres når varsler slås av eller på, så valget hentes på nytt. */
  refreshKey?: unknown;
};

export function ChatPrefControl({ team, uid, refreshKey }: Props) {
  // undefined = henter, null = varsler er av på denne telefonen.
  const [pref, setPref] = useState<ChatPref | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getChatPref(team, uid)
      .then((p) => alive && setPref(p))
      .catch(() => alive && setPref(null));
    return () => {
      alive = false;
    };
  }, [team, uid, refreshKey]);

  async function choose(p: ChatPref) {
    const before = pref;
    setPref(p);
    setError(null);
    try {
      await setChatPref(team, uid, p);
    } catch {
      setPref(before);
      setError('Kunne ikke lagre valget. Sjekk at du er på nett.');
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        Fra chatten
      </Text>
      {pref === undefined ? (
        <Text style={styles.muted}>Henter …</Text>
      ) : pref === null ? (
        <Text style={styles.muted}>
          Slå på «Varsel på låst skjerm» over først. Da kan du velge hvilke chatmeldinger du får
          varsel om.
        </Text>
      ) : (
        <View accessibilityRole="radiogroup" style={styles.list}>
          {CHAT_PREFS.map((p) => {
            const on = pref === p;
            return (
              <Pressable
                key={p}
                accessibilityRole="radio"
                aria-checked={on}
                onPress={() => choose(p)}
                style={({ pressed }) => [
                  styles.row,
                  on && styles.rowOn,
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.radio, on && styles.radioOn]}>
                  {on && <View style={styles.radioDot} />}
                </View>
                <View style={styles.flex}>
                  <Text style={styles.label}>{PREF_TEXT[p].label}</Text>
                  {on && <Text style={styles.help}>{PREF_TEXT[p].help}</Text>}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  title: { ...font.heading, color: colors.text },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  rowOn: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primarySoft },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  flex: { flex: 1, gap: 2 },
  label: { ...font.body, fontWeight: '700', color: colors.text },
  help: { ...font.small, color: colors.text2 },
  muted: { ...font.body, color: colors.muted },
  error: { ...font.body, fontWeight: '700', color: colors.danger },
  pressed: { opacity: 0.8 },
});
