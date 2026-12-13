// Smalt banner øverst på skjermen (gjennomgang 10. des: før dekket det 40 % i 30 sek).
// Trykk viser forespørselen; det forsvinner av seg selv etter 6 sekunder (valgt 13. des).
// På brede skjermer legges det midt over appens kolonne, ikke ute til venstre.
import { Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Banner } from '@/lib/useHelpAlerts';
import { fixedColors } from '@/config/theme';
import { font } from '@/config/typography';

const BG = {
  // Ahus-farger (10. des): logoblå, grønn og mørk blå.
  ny: fixedColors.alertNy,
  kommer: fixedColors.alertKommer,
  svar: fixedColors.alertSvar,
  plan: fixedColors.alertSvar,
  test: fixedColors.alertTest,
} as const;

const MAX_WIDTH = 536;

export function AlertBanner({ banner, onPress }: { banner: Banner; onPress: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Samme bredde som bunnmenyen (536 px), midt på skjermen.
  const side = Math.max(12, (width - MAX_WIDTH) / 2);
  return (
    <Pressable
      accessibilityRole="alert"
      accessibilityLabel={`${banner.title}. ${banner.detail}. Trykk for å se.`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.banner,
        { backgroundColor: BG[banner.tone], top: insets.top + 8, left: side, right: side },
        pressed && { opacity: 0.9 },
      ]}>
      <Text style={styles.title} numberOfLines={1}>
        {banner.title}
      </Text>
      <Text style={styles.detail} numberOfLines={1}>
        {banner.detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    zIndex: 10,
    elevation: 10,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 2,
    minHeight: 48,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  title: { color: '#FFFFFF', ...font.body, fontWeight: '800' },
  detail: { color: '#FFFFFF', ...font.small },
});
