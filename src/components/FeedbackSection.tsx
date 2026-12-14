import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/icons';
import { BigButton, colors, radius } from '@/components/ui';
import {
  FEEDBACK_KINDS,
  FEEDBACK_MAX,
  feedbackProblem,
  type Feedback,
  type FeedbackKind,
} from '@/lib/feedback';
import { removeFeedback, sendFeedback, setFeedbackDone, useFeedback } from '@/lib/feedbackStore';
import { ago } from '@/lib/time';
import { font } from '@/config/typography';

type Props = {
  team: string;
  uid: string;
  name: string;
  isAdmin: boolean;
  now: Date;
  /** Skjemaet er åpent med en gang (egen side under Meny). */
  startOpen?: boolean;
};

/**
 * Under Meny: «Gi tilbakemelding» (forslag eller noe som ikke virker). Alle kan sende.
 * Admin ser i tillegg alle tilbakemeldingene og kan merke dem som ferdige eller slette dem.
 */
export function FeedbackSection({ team, uid, name, isAdmin, now, startOpen = false }: Props) {
  const [open, setOpen] = useState(startOpen);
  const [kind, setKind] = useState<FeedbackKind>('forslag');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const problem = text.trim() ? feedbackProblem(text) : null;
  const canSend = !busy && text.trim().length > 0 && !problem;

  async function send() {
    const p = feedbackProblem(text);
    if (p) {
      setError(p);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await sendFeedback({ team, uid, name }, kind, text);
      setText('');
      setOpen(startOpen);
      setMessage('Takk! Tilbakemeldingen er sendt.');
    } catch {
      setError('Kunne ikke sende. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      {!startOpen && <Text style={styles.label}>Forslag eller feil?</Text>}
      {!open ? (
        <>
          <BigButton
            title="Gi tilbakemelding"
            variant="secondary"
            onPress={() => {
              setOpen(true);
              setMessage(null);
            }}
          />
          {message && <Text style={styles.ok}>{message}</Text>}
        </>
      ) : (
        <>
          <View style={styles.row} accessibilityRole="radiogroup">
            {FEEDBACK_KINDS.map((k) => {
              const on = kind === k.kind;
              return (
                <Pressable
                  key={k.kind}
                  accessibilityRole="radio"
                  aria-checked={on}
                  onPress={() => setKind(k.kind)}
                  style={({ pressed }) => [
                    styles.chip,
                    on && styles.chipOn,
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Icon
                    name={k.icon}
                    color={on ? colors.primaryDark : colors.text2}
                    size={20}
                  />
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{k.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={(t) => {
              setText(t);
              setError(null);
            }}
            placeholder={kind === 'feil' ? 'Hva skjedde, og hvor i appen?' : 'Hva kan bli bedre?'}
            placeholderTextColor={colors.muted}
            maxLength={FEEDBACK_MAX}
            multiline
            autoFocus={!startOpen}
          />
          <Text style={styles.warn}>
            {problem ?? 'Ikke skriv pasientinformasjon.'} {text.length}/{FEEDBACK_MAX}
          </Text>
          <BigButton title="Send tilbakemelding" onPress={send} disabled={!canSend} busy={busy} />
          {!startOpen && (
            <BigButton
              title="Avbryt"
              variant="secondary"
              onPress={() => {
                setOpen(false);
                setError(null);
              }}
            />
          )}
          {error && <Text style={styles.error}>{error}</Text>}
          {message && <Text style={styles.ok}>{message}</Text>}
        </>
      )}

      {isAdmin && <AdminFeedback team={team} now={now} />}
    </View>
  );
}

/**
 * Bare for admin. Én lukket rad «Tilbakemeldinger · 1 ny» som åpnes ved trykk (eller alltid åpen
 * med `alwaysOpen`, på egen side under Meny). Hver tilbakemelding er én kort rad (type, navn,
 * første linje); trykk viser hele teksten med «Ferdig» og «Slett». Ferdige ligger bak «Vis ferdige».
 * Lytter bare mens den vises.
 */
export function AdminFeedback({
  team,
  now,
  alwaysOpen = false,
}: {
  team: string;
  now: Date;
  alwaysOpen?: boolean;
}) {
  const list = useFeedback(team, true);
  const [openState, setOpen] = useState(false);
  const open = alwaysOpen || openState;
  const [showDone, setShowDone] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fresh = list.filter((f) => !f.done);
  const done = list.filter((f) => f.done);
  const shown = showDone ? list : fresh;

  function run(p: Promise<unknown>) {
    setError(null);
    p.catch(() => setError('Kunne ikke lagre. Sjekk at du er på nett.'));
  }

  return (
    <View style={styles.box}>
      {!alwaysOpen && (
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          onPress={() => setOpen(!open)}
          style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.7 }]}>
          <Text style={styles.toggleText}>
            Tilbakemeldinger
            {fresh.length > 0 ? ` · ${fresh.length} ${fresh.length === 1 ? 'ny' : 'nye'}` : ''}
          </Text>
          <Text style={styles.toggleText}>{open ? '▾' : '▸'}</Text>
        </Pressable>
      )}

      {open && (
        <>
          {shown.length === 0 && (
            <Text style={styles.hint}>
              {list.length === 0 ? 'Ingen tilbakemeldinger ennå.' : 'Ingen nye.'}
            </Text>
          )}
          {shown.map((f: Feedback) => {
            const expanded = openId === f.id;
            return (
              <View key={f.id} style={[styles.item, f.done && styles.itemDone]}>
                <Pressable
                  accessibilityRole="button"
                  aria-expanded={expanded}
                  onPress={() => {
                    setOpenId(expanded ? null : f.id);
                    setConfirmId(null);
                  }}
                  style={styles.itemHead}>
                  <Text style={styles.meta} numberOfLines={1}>
                    {f.kind === 'feil' ? 'Feil' : 'Forslag'} · {f.name}
                    {f.createdAt ? ` · ${ago(f.createdAt, now)}` : ''}
                    {f.done ? ' · ferdig' : ''}
                  </Text>
                  <Text
                    style={[styles.text, f.done && { color: colors.muted }]}
                    numberOfLines={expanded ? undefined : 1}
                    selectable={expanded}>
                    {f.text}
                  </Text>
                </Pressable>
                {expanded && (
                  <View style={styles.actions}>
                    {confirmId === f.id ? (
                      <>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setConfirmId(null);
                            setOpenId(null);
                            run(removeFeedback(team, f.id));
                          }}
                          style={({ pressed }) => [styles.yes, pressed && { opacity: 0.8 }]}>
                          <Text style={styles.yesText}>Ja, slett</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setConfirmId(null)}
                          style={styles.action}>
                          <Text style={styles.mutedText}>Avbryt</Text>
                        </Pressable>
                      </>
                    ) : (
                      <>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setOpenId(null);
                            run(setFeedbackDone(team, f.id, !f.done));
                          }}
                          style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
                          <Text style={styles.linkText}>{f.done ? 'Angre ferdig' : 'Ferdig'}</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setConfirmId(f.id)}
                          style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
                          <Text style={styles.dangerText}>Slett</Text>
                        </Pressable>
                      </>
                    )}
                  </View>
                )}
              </View>
            );
          })}
          {done.length > 0 && (
            <Pressable
              accessibilityRole="button"
              aria-expanded={showDone}
              onPress={() => setShowDone(!showDone)}
              style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}>
              <Text style={styles.linkText}>
                {showDone ? 'Skjul ferdige' : `Vis ferdige (${done.length})`}
              </Text>
            </Pressable>
          )}
        </>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  label: { ...font.body, fontWeight: '600', color: colors.text },
  hint: { ...font.body, color: colors.muted },
  ok: { ...font.body, fontWeight: '700', color: colors.green },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexGrow: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { ...font.body, fontWeight: '700', color: colors.text },
  chipTextOn: { color: colors.primaryDark },
  input: {
    minHeight: 96,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    padding: 12,
    ...font.body,
    backgroundColor: colors.card,
    color: colors.text,
    textAlignVertical: 'top',
  },
  warn: { ...font.small, fontWeight: '700', color: colors.danger },
  error: { ...font.body, fontWeight: '700', color: colors.danger },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
  },
  toggleText: { ...font.body, fontWeight: '700', color: colors.text, flexShrink: 1 },
  item: { borderRadius: radius.sm, backgroundColor: colors.input },
  itemHead: { gap: 2, paddingHorizontal: 12, paddingVertical: 8, minHeight: 48 },
  itemDone: { opacity: 0.75 },
  meta: { ...font.small, fontWeight: '600', color: colors.muted },
  text: { ...font.body, color: colors.text },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
  action: { minHeight: 44, minWidth: 72, alignItems: 'center', justifyContent: 'center' },
  linkText: { ...font.body, fontWeight: '700', color: colors.link },
  dangerText: { ...font.body, fontWeight: '700', color: colors.danger },
  mutedText: { ...font.body, fontWeight: '600', color: colors.muted },
  yes: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesText: { color: '#FFFFFF', ...font.body, fontWeight: '700' },
});
