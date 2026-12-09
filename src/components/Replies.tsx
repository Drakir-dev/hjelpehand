// Fritekstsvar under en forespørsel (valgt 8. des): liste med svar, «💬 Svar» og hurtigvalg.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius } from '@/components/ui';
import { privacyProblem } from '@/lib/privacy';
import { MAX_REPLY_LENGTH, type Reply } from '@/lib/requestTypes';
import { font } from '@/config/typography';

export type QuickChoice = { label: string; onPress: () => void };

type Props = {
  replies: Reply[];
  myUid: string;
  /** Sender svaret. Gir `true` når det er lagret, så feltet kan tømmes. */
  onSend: (text: string) => Promise<boolean>;
  busy: boolean;
  /** Hurtigvalg på samme rad som «💬 Svar», f.eks. «Kommer om 5 min». */
  quick?: QuickChoice[];
  /**
   * Kompakt kort (UX-gjennomgang 8. des): `leading` (f.eks. «Jeg kommer») står på samme rad som
   * «💬 Svar ▾», og hurtigvalgene vises først når man trykker «Svar».
   */
  leading?: ReactNode;
};

export function Replies({ replies, myUid, onSend, busy, quick = [], leading }: Props) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const problem = privacyProblem(text);
  const ready = text.trim().length > 0 && !busy && !problem;

  async function send() {
    if (!ready) return;
    if (await onSend(text)) {
      setText('');
      setWriting(false);
    }
  }

  const quickChips = quick.map((q) => (
    <Pressable
      key={q.label}
      accessibilityRole="button"
      disabled={busy}
      onPress={q.onPress}
      style={({ pressed }) => [styles.chip, busy && styles.disabled, pressed && styles.pressed]}>
      <Text style={styles.chipText}>{q.label}</Text>
    </Pressable>
  ));

  return (
    <View style={styles.wrap}>
      {replies.length > 0 && (
        <View style={styles.list} accessibilityLabel="Svar">
          {replies.map((r, i) => (
            <Text key={i} style={styles.reply}>
              <Text style={styles.who}>💬 {r.uid === myUid ? 'Du' : r.name}: </Text>
              {r.text}
            </Text>
          ))}
        </View>
      )}

      {writing ? (
        <View style={styles.box}>
          {leading}
          {leading && quickChips.length > 0 && <View style={styles.chips}>{quickChips}</View>}
          <Text style={styles.warning} aria-live="polite">
            {problem ?? 'Ikke skriv pasientinformasjon.'}
          </Text>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="F.eks. Kommer etter lunsj"
            accessibilityLabel="Kort svar"
            maxLength={MAX_REPLY_LENGTH}
            autoFocus
            returnKeyType="send"
            onSubmitEditing={send}
          />
          <View style={styles.row}>
            <Text style={[styles.counter, styles.flex]}>
              {text.length}/{MAX_REPLY_LENGTH}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setWriting(false);
                setText('');
              }}
              style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
              <Text style={styles.linkText}>Avbryt</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!ready}
              onPress={send}
              style={({ pressed }) => [
                styles.send,
                !ready && styles.disabled,
                pressed && { opacity: 0.85 },
              ]}>
              <Text style={styles.sendText}>{busy ? 'Sender …' : 'Send svar'}</Text>
            </Pressable>
          </View>
        </View>
      ) : leading ? (
        <View style={styles.row}>
          <View style={styles.flex}>{leading}</View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Svar"
            aria-expanded={false}
            onPress={() => setWriting(true)}
            style={({ pressed }) => [styles.chip, styles.chipTall, pressed && styles.pressed]}>
            <Text style={styles.chipText}>Svar ▾</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.chips}>
          {quickChips}
          <Pressable
            accessibilityRole="button"
            onPress={() => setWriting(true)}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
            <Text style={styles.chipText}>💬 Svar</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  list: {
    gap: 4,
    backgroundColor: colors.input,
    borderRadius: radius.sm,
    padding: 10,
  },
  reply: { ...font.body, color: colors.text },
  who: { fontWeight: '700' },
  box: { gap: 8 },
  warning: {
    ...font.body,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: colors.warningBg,
    padding: 8,
    borderRadius: 8,
  },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    ...font.heading,
    backgroundColor: colors.card,
    color: colors.text,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  counter: { ...font.small, color: colors.muted },
  link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { ...font.body, fontWeight: '700', color: colors.link },
  send: {
    minHeight: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  sendText: { color: '#FFFFFF', ...font.heading },
  disabled: { opacity: 0.45 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  chipTall: { minHeight: 56, borderRadius: radius.md, paddingHorizontal: 14 },
  chipText: { ...font.body, fontWeight: '700', color: colors.primaryDark },
  pressed: { opacity: 0.75 },
});
