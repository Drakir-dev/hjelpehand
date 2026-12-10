import { type ErrorBoundaryProps, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '../components/ui';
import { font } from '../config/typography';
import { installGlobalErrorHandlers, reportError } from '../lib/errorReporter';
import { startOfflineSupport } from '../lib/offline';

installGlobalErrorHandlers();
startOfflineSupport();

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

/**
 * Vises i stedet for en hvit skjerm når noe krasjer (idé fra Samønsk, 9. des).
 * Feilen sendes som automatisk feilrapport til 📥 Tilbakemeldinger.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportError(error, 'skjermen krasjet');
  }, [error]);
  const reload = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.reload();
    else retry();
  };
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Oi, noe gikk galt</Text>
      <Text style={styles.body}>
        Appen fikk en feil. Feilen er sendt automatisk, så den kan rettes. Prøv igjen, eller last
        inn på nytt.
      </Text>
      <Pressable accessibilityRole="button" onPress={retry} style={[styles.btn, styles.primary]}>
        <Text style={styles.primaryText}>Prøv igjen</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={reload} style={[styles.btn, styles.secondary]}>
        <Text style={styles.secondaryText}>Last inn på nytt</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 24,
    justifyContent: 'center',
    gap: 14,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  title: { ...font.title, color: colors.text },
  body: { ...font.body, color: colors.text2 },
  btn: {
    minHeight: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primary: { backgroundColor: colors.primary },
  primaryText: { ...font.body, fontWeight: '700', color: '#FFFFFF' },
  secondary: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.card },
  secondaryText: { ...font.body, fontWeight: '700', color: colors.link },
});
