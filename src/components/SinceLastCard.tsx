// «Siden sist» (Rikard 12. des): én linje på Hjem når man kommer tilbake etter en pause, f.eks.
// «Siden sist: 3 nye meldinger · 1 nytt arrangement». Trykk åpner chatten (eller Plan › Team),
// krysset lukker. Forsvinner av seg selv etter 2 minutter.
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { colors, radius } from '@/components/ui';
import { font } from '@/config/typography';
import type { SinceLine } from '@/lib/sinceLast';

const SHOW_MS = 2 * 60_000;

type Props = { line: SinceLine; onOpen: () => void; onClose: () => void };

export function SinceLastCard({ line, onOpen, onClose }: Props) {
  useEffect(() => {
    const t = setTimeout(onClose, SHOW_MS);
    return () => clearTimeout(t);
  }, [onClose]);
  const text = line.parts.join(' · ');
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Siden sist: ${text}. Trykk for å se.`}
        onPress={onOpen}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        <Text style={styles.text}>
          <Text style={styles.strong}>Siden sist: </Text>
          {text}
        </Text>
        <Icon name="chevronRight" color={colors.link} size={20} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Lukk"
        onPress={onClose}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
        <Icon name="close" color={colors.muted} size={20} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    marginBottom: 12,
  },
  main: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingLeft: 16,
  },
  text: { ...font.small, color: colors.primaryDark, flexShrink: 1 },
  strong: { fontWeight: '700' },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
