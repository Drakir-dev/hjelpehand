// Tydelig melding når appen ikke har kontakt med serveren.
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/components/ui';
import { clearListenError, type ConnectionProblem } from '@/lib/connection';
import { font } from '@/config/typography';

type Props = { problem: ConnectionProblem; onReload: () => void };

const TEXT: Record<Exclude<ConnectionProblem, null>, { title: string; detail: string }> = {
  uten_nett: {
    title: 'Ingen kontakt med nettet',
    detail: 'Det du ser kan være gammelt. Endringer sendes når nettet er tilbake.',
  },
  kvote: {
    title: 'Dagens gratiskvote er brukt opp',
    detail: 'Appen virker igjen rundt kl. 09. Si fra til den som satte opp appen.',
  },
  feil: {
    title: 'Mistet kontakten med serveren',
    detail: 'Det du ser kan være gammelt.',
  },
};

export function ConnectionBanner({ problem, onReload }: Props) {
  if (!problem) return null;
  const t = TEXT[problem];
  const canReload = problem !== 'uten_nett';
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.title}>⚠ {t.title}</Text>
      <Text style={styles.detail}>{t.detail}</Text>
      {canReload && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            clearListenError();
            if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
            else onReload();
          }}
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}>
          <Text style={styles.buttonText}>Last inn på nytt</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warningBorder,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: 14,
    gap: 6,
  },
  title: { ...font.heading, color: colors.text },
  detail: { ...font.body, color: colors.text },
  button: {
    minHeight: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  buttonText: { ...font.body, fontWeight: '700', color: colors.text },
});
