// Tydelig banner øverst på skjermen. Trykk for å lukke.
import { Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Banner } from '@/lib/useHelpAlerts';
import { font } from '@/config/typography';

const BG = {
  // Ahus-farger (10. des): logoblå, grønn og mørk blå.
  ny: '#003087',
  kommer: '#006651',
  svar: '#002042',
  plan: '#002042',
  test: '#424242',
} as const;

export function AlertBanner({ banner, onPress }: { banner: Banner; onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      accessibilityRole="alert"
      accessibilityLabel={`${banner.title}. ${banner.detail}. Trykk for å lukke.`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.banner,
        { backgroundColor: BG[banner.tone], top: insets.top + 8 },
        pressed && { opacity: 0.9 },
      ]}>
      <Text style={styles.title}>{banner.title}</Text>
      <Text style={styles.detail}>{banner.detail}</Text>
      <Text style={styles.hint}>Trykk for å lukke</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 12,
    right: 12,
    maxWidth: 536,
    alignSelf: 'center',
    zIndex: 10,
    elevation: 10,
    borderRadius: 16,
    padding: 16,
    gap: 4,
    minHeight: 64,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  title: { color: '#FFFFFF', ...font.title },
  detail: { color: '#FFFFFF', ...font.heading },
  hint: { color: '#FFFFFFCC', ...font.small, marginTop: 2 },
});
