// Felles knapper og farger. Store trykkflater (minst 48 px).
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { callPhone } from '@/lib/phone';

export const colors = {
  text: '#1A1A1A',
  muted: '#555555',
  border: '#B8B8B8',
  primary: '#0B6E4F',
  danger: '#B00020',
  warningBg: '#FFF4D6',
  background: '#FFFFFF',
};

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

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    alignSelf: 'stretch',
  },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: colors.border },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  buttonText: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  secondaryText: { color: colors.text },
});

/** Liten «Ring»-knapp (minst 48 px) som åpner telefonen. */
export function CallButton({ phone, label = 'Ring' }: { phone: string; label?: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label} ${phone}`}
      onPress={() => callPhone(phone)}
      style={({ pressed }) => [callStyles.button, pressed && { opacity: 0.7 }]}>
      <Text style={callStyles.text}>📞 {label}</Text>
    </Pressable>
  );
}

const callStyles = StyleSheet.create({
  button: {
    minHeight: 48,
    minWidth: 76,
    paddingHorizontal: 12,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: 16, fontWeight: '700', color: colors.primary },
});
