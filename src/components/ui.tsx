// Felles designsystem: farger, kort, knapper. Rolig, moderne helsestil.
// Store trykkflater (minst 48 px). Tekst i tillegg til farge.
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { callPhone } from '@/lib/phone';

export const colors = {
  text: '#0F172A',
  // Litt mørkere enn før, så grå tekst holder WCAG AA også på den lyseblå bakgrunnen.
  muted: '#556274',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  // Én blåfarge for alt man kan trykke på (valgt 8. des, design F).
  primary: '#0369A1',
  primarySoft: '#E0F2FE',
  primaryDark: '#075985',
  /** Det blå toppfeltet. */
  brand: '#075985',
  help: '#0369A1',
  helpSoft: '#E0F2FE',
  danger: '#B91C1C',
  warningBg: '#FEF3C7',
  warningBorder: '#F59E0B',
  successBg: '#DCFCE7',
  successBorder: '#16A34A',
  background: '#F0F7FC',
  card: '#FFFFFF',
  input: '#F8FAFC',
};

export const radius = { sm: 12, md: 16, lg: 22, pill: 999 };

/** Myk skygge som virker på nett, iPhone og Android. */
export const shadow: ViewStyle = Platform.select<ViewStyle>({
  web: { boxShadow: '0 1px 2px rgba(15,23,42,0.06), 0 4px 16px rgba(15,23,42,0.06)' } as ViewStyle,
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
}: {
  name: string;
  color: string;
  textColor?: string;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <View style={[styles.avatar, { backgroundColor: color }]}>
      <Text style={[styles.avatarText, { color: textColor }]}>{initials || '?'}</Text>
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
      <Text style={styles.callText}>{compact ? '📞' : `📞 ${label}`}</Text>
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
    fontSize: 13,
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
  secondary: { backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: colors.borderStrong },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  secondaryText: { color: colors.text },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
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
  callText: { fontSize: 16, fontWeight: '700', color: colors.primaryDark },
});
