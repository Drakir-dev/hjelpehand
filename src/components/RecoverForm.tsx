// Felt for gjenopprettingskoden + «Hent tilbake» (velkomstskjermen og «Er du Kari fra før?»).
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, colors, radius } from '@/components/ui';
import { recoverErrorText } from '@/lib/recoveryStore';
import { font } from '@/config/typography';

type Props = { onRecover: (code: string) => Promise<void> };

export function RecoverForm({ onRecover }: Props) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await onRecover(code);
      // Ved suksess bytter appen bruker og laster på nytt; feltet forsvinner.
    } catch (e) {
      setError(recoverErrorText(e));
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      <TextInput
        style={styles.input}
        value={code}
        onChangeText={setCode}
        placeholder="f.eks. K7QM-4XTB"
        aria-label="Gjenopprettingskode"
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={12}
        returnKeyType="go"
        onSubmitEditing={() => code.trim() && submit()}
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <BigButton
        title="Hent tilbake brukeren min"
        onPress={submit}
        busy={busy}
        disabled={code.trim().length < 8}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    ...font.title,
    letterSpacing: 2,
    color: colors.text,
    backgroundColor: colors.card,
    textAlign: 'center',
  },
  error: { ...font.body, color: colors.danger, textAlign: 'center' },
});
