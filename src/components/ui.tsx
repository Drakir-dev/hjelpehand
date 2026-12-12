// Felles designsystem: farger, kort, knapper. Rolig, moderne helsestil.
// Store trykkflater (minst 48 px). Tekst i tillegg til farge.
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Icon } from '@/components/icons';
import { usePhoto } from '@/components/PhotoContext';
import { callPhone } from '@/lib/phone';

import { colors } from '@/config/colors';
import { font } from '@/config/typography';

export { colors };

// Ahus-profilen: 8 / 16 / 24 / helt rund (sm 12 beholdt for små felt).
export const radius = { sm: 12, md: 16, lg: 24, pill: 999 };

/**
 * Svært svak skygge (Ahus: skygge helst bare ved hover). Hvite kort på sand bakgrunn skiller seg
 * ut av seg selv, så skyggen er bare en antydning.
 */
export const shadow: ViewStyle = Platform.select<ViewStyle>({
  web: { boxShadow: '0 1px 2px rgba(0,32,66,0.06)' } as ViewStyle,
  default: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
})!;

/** Hvitt kort med avrundede hjørner og myk skygge. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Liten overskrift over en seksjon («MIN STATUS»). */
export function SectionLabel({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionLabel} accessibilityRole="header">
        {children}
      </Text>
      {right}
    </View>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: 'primary' | 'secondary';
};

export function BigButton({ title, onPress, disabled, busy, variant = 'primary' }: ButtonProps) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.primary : styles.secondary,
        (disabled || busy) && styles.disabled,
        pressed && styles.pressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={primary ? '#FFFFFF' : colors.text} />
      ) : (
        <Text style={[styles.buttonText, !primary && styles.secondaryText]}>{title}</Text>
      )}
    </Pressable>
  );
}

/** Runde initialer, farget etter status. */
export function Avatar({
  name,
  color,
  textColor = '#FFFFFF',
  size = 44,
  ring,
  ringDashed = false,
  uid,
}: {
  name: string;
  /** Personen: viser profilbildet hvis hen har et (Rikard 12. des), ellers forbokstavene. */
  uid?: string;
  color: string;
  textColor?: string;
  /** Mindre bilde i chatten (32), så meldingene får mer plass. */
  size?: number;
  /** Statusring rundt rundingen (Rikard 10. des). 'transparent' = plass til ring, men ingen. */
  ring?: string;
  /** Stiplet ring («Usikker»). */
  ringDashed?: boolean;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const photo = usePhoto(uid);
  const circle = photo ? (
    <Image
      source={{ uri: photo }}
      accessibilityIgnoresInvertColors
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }}
    />
  ) : (
    <View
      style={[
        styles.avatar,
        { backgroundColor: color, width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Text style={[styles.avatarText, { color: textColor }]}>{initials || '?'}</Text>
    </View>
  );
  if (ring === undefined) return circle;
  // Ringen står utenpå med et lite mellomrom, så både egen farge og statusfarge synes.
  const outer = size + 10;
  return (
    <View
      style={{
        width: outer,
        height: outer,
        borderRadius: outer / 2,
        borderWidth: 3,
        borderColor: ring,
        borderStyle: ringDashed ? 'dashed' : 'solid',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {circle}
    </View>
  );
}

/** «Ring»-knapp (minst 48 px) som åpner telefonen. `compact` = bare ikon (i lister). */
export function CallButton({
  phone,
  label = 'Ring',
  compact = false,
}: {
  phone: string;
  label?: string;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label} ${phone}`}
      onPress={() => callPhone(phone)}
      style={({ pressed }) => [
        styles.call,
        compact && styles.callCompact,
        pressed && styles.pressed,
      ]}>
      <View style={styles.callRow}>
        <Icon name="phone" color={colors.primaryDark} size={20} />
        {!compact && <Text style={styles.callText}>{label}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
    ...shadow,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: {
    ...font.small,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  button: {
    minHeight: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    alignSelf: 'stretch',
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.borderStrong },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  buttonText: { color: '#FFFFFF', ...font.heading },
  secondaryText: { color: colors.text },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', ...font.body, fontWeight: '700' },
  call: {
    minHeight: 48,
    minWidth: 76,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callCompact: { minWidth: 48, width: 48, paddingHorizontal: 0 },
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  callText: { ...font.body, fontWeight: '700', color: colors.primaryDark },
});
