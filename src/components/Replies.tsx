// Fritekstsvar under en forespørsel (valgt 8. des): liste med svar, «💬 Svar» og hurtigvalg.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius } from '@/components/ui';
import { Icon } from '@/components/icons';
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
  /** Sletter et svar (gjennomgang 10. des). Egne svar, eller alle for admin. */
  onDelete?: (reply: Reply) => void;
  /** Endrer teksten i et eget svar (Rikard 11. des). Gir `true` når det er lagret. */
  onEdit?: (reply: Reply, text: string) => Promise<boolean>;
  isAdmin?: boolean;
};

export function Replies({
  replies,
  myUid,
  onSend,
  busy,
  quick = [],
  leading,
  onDelete,
  onEdit,
  isAdmin = false,
}: Props) {
  /** Eget svar som endres: plassen i listen og teksten i feltet. */
  const [editing, setEditing] = useState<{ i: number; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const editProblem = editing ? privacyProblem(editing.text) : null;
  const editReady = !!editing && editing.text.trim().length > 0 && !editProblem && !saving;
  async function saveEdit(r: Reply) {
    if (!editing || !editReady || !onEdit) return;
    if (editing.text.trim() === r.text.trim()) return setEditing(null);
    setSaving(true);
    const ok = await onEdit(r, editing.text);
    setSaving(false);
    if (ok) setEditing(null);
  }
  const [writing, setWriting] = useState(false);
  /** Svaret som er trykket på, så «Slett svaret» vises under det. */
  const [picked, setPicked] = useState<number | null>(null);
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
          {replies.map((r, i) => {
            const line = (
              <Text style={styles.reply}>
                <Text style={styles.who}>💬 {r.uid === myUid ? 'Du' : r.name}: </Text>
                {r.text}
              </Text>
            );
            if (editing?.i === i)
              return (
                <View key={i} style={styles.box}>
                  <View style={styles.row}>
                    <TextInput
                      style={[styles.input, styles.flex]}
                      value={editing.text}
                      onChangeText={(t) => setEditing({ i, text: t })}
                      accessibilityLabel="Endre svaret. Ikke skriv pasientinformasjon."
                      maxLength={MAX_REPLY_LENGTH}
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={() => saveEdit(r)}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Lagre endring"
                      disabled={!editReady}
                      onPress={() => saveEdit(r)}
                      style={({ pressed }) => [
                        styles.send,
                        !editReady && styles.disabled,
                        pressed && { opacity: 0.85 },
                      ]}>
                      <Text style={styles.sendText}>{saving ? '…' : 'Lagre'}</Text>
                    </Pressable>
                  </View>
                  <View style={styles.row}>
                    <Text
                      style={[styles.hint, editProblem ? styles.hintProblem : null, styles.flex]}
                      aria-live="polite">
                      {editProblem ?? 'Ikke skriv pasientinformasjon'}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setEditing(null)}
                      style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
                      <Text style={styles.linkText}>Avbryt</Text>
                    </Pressable>
                  </View>
                </View>
              );
            if (!onDelete || (r.uid !== myUid && !isAdmin)) return <View key={i}>{line}</View>;
            return (
              <View key={i}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Svar fra ${r.uid === myUid ? 'deg' : r.name}: ${r.text}. Trykk for å ${r.uid === myUid && onEdit ? 'endre eller ' : ''}slette.`}
                  aria-expanded={picked === i}
                  onPress={() => setPicked(picked === i ? null : i)}
                  style={({ pressed }) => [styles.replyTap, pressed && { opacity: 0.6 }]}>
                  {line}
                </Pressable>
                {picked === i && (
                  <View style={styles.row}>
                    {r.uid === myUid && onEdit && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setPicked(null);
                          setEditing({ i, text: r.text });
                        }}
                        style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
                        <Text style={styles.linkText}>Endre svaret</Text>
                      </Pressable>
                    )}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setPicked(null);
                        onDelete(r);
                      }}
                      style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
                      <Text style={[styles.linkText, styles.danger]}>Slett svaret</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setPicked(null)}
                      style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
                      <Text style={styles.linkText}>Avbryt</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {writing ? (
        // Kompakt panel (Rikard 9. des: «veldig rotete»): «Jeg kommer», så «Kommer om 5 min ·
        // 10 min» på én rad, så feltet med «Send» ved siden av og en liten hjelpelinje under.
        <View style={styles.box}>
          {leading}
          {leading && quick.length > 0 && (
            <View style={styles.row}>
              <Text style={styles.quickLabel}>Kommer om</Text>
              {quick.map((q) => (
                <Pressable
                  key={q.label}
                  accessibilityRole="button"
                  accessibilityLabel={q.label}
                  disabled={busy}
                  onPress={q.onPress}
                  style={({ pressed }) => [
                    styles.chip,
                    styles.chipSmall,
                    busy && styles.disabled,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.chipText}>{q.label.replace(/^Kommer om /, '')}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.flex]}
              value={text}
              onChangeText={setText}
              placeholder="Eller skriv et kort svar"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Kort svar. Ikke skriv pasientinformasjon."
              maxLength={MAX_REPLY_LENGTH}
              autoFocus={!leading}
              returnKeyType="send"
              onSubmitEditing={send}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send svar"
              disabled={!ready}
              onPress={send}
              style={({ pressed }) => [
                styles.send,
                !ready && styles.disabled,
                pressed && { opacity: 0.85 },
              ]}>
              <Text style={styles.sendText}>{busy ? '…' : 'Send'}</Text>
            </Pressable>
          </View>
          <View style={styles.row}>
            <Text
              style={[styles.hint, problem ? styles.hintProblem : null, styles.flex]}
              aria-live="polite">
              {problem ?? 'Ikke skriv pasientinformasjon'}
              {text.length > 0 ? ` · ${text.length}/${MAX_REPLY_LENGTH}` : ''}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setWriting(false);
                setText('');
              }}
              style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
              <Text style={styles.linkText}>Lukk ▴</Text>
            </Pressable>
          </View>
        </View>
      ) : leading ? (
        // Bunnen: «Svar» står på linje med knappene, også når det er en overskrift over dem.
        <View style={[styles.row, styles.rowBottom]}>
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
            style={({ pressed }) => [styles.chip, styles.chipRow, pressed && styles.pressed]}>
            <Icon name="chat" color={colors.primaryDark} size={18} />
            <Text style={styles.chipText}>Svar</Text>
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
  replyTap: { minHeight: 44, justifyContent: 'center' },
  danger: { color: colors.danger },
  who: { fontWeight: '700' },
  box: { gap: 8 },
  hint: { ...font.small, color: colors.muted },
  hintProblem: { color: colors.danger, fontWeight: '700' },
  quickLabel: { ...font.small, fontWeight: '700', color: colors.muted },
  input: {
    minHeight: 48,
    minWidth: 0,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    ...font.body,
    backgroundColor: colors.card,
    color: colors.text,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBottom: { alignItems: 'flex-end' },
  flex: { flex: 1 },
  counter: { ...font.small, color: colors.muted },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { ...font.small, fontWeight: '700', color: colors.link },
  send: {
    minHeight: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  sendText: { color: '#FFFFFF', ...font.body, fontWeight: '700' },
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
  chipSmall: { minHeight: 44, paddingHorizontal: 14 },
  chipTall: { minHeight: 56, borderRadius: radius.md, paddingHorizontal: 14 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { ...font.body, fontWeight: '700', color: colors.primaryDark },
  pressed: { opacity: 0.75 },
});
