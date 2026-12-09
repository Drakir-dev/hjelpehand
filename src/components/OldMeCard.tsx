// «Er du Kari fra før?» (Rikard 9. des): vises øverst når det finnes en eldre bruker med
// samme navn, f.eks. fordi man ble med i Safari før appen ble lagt på hjemskjermen.
// Krever gjenopprettingskoden, så ingen kan ta over en annens bruker med samme navn.
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { RecoverForm } from '@/components/RecoverForm';
import { Card, colors } from '@/components/ui';
import type { Member } from '@/lib/members';
import { ago } from '@/lib/time';
import { font } from '@/config/typography';

type Props = {
  old: Member;
  now: Date;
  onRecover: (code: string) => Promise<void>;
  onNo: () => void;
};

export function OldMeCard({ old, now, onRecover, onNo }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Er du {old.displayName} fra før?</Text>
      <Text style={styles.text}>
        Det finnes en eldre bruker med samme navn (sist brukt {ago(old.updatedAt, now)}). Med koden
        din får du den tilbake, med Min plan, meldinger og innstillinger.
      </Text>
      {open ? (
        <>
          <Text style={styles.small}>
            Koden står under ⚙ Meny i den gamle appen (f.eks. i Safari eller på den gamle
            telefonen). Finner du den ikke, kan admin se den.
          </Text>
          <RecoverForm onRecover={onRecover} />
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={({ pressed }) => [styles.yes, pressed && { opacity: 0.85 }]}>
          <Text style={styles.yesText}>Ja, det er meg</Text>
        </Pressable>
      )}
      <Pressable accessibilityRole="button" onPress={onNo} style={styles.no}>
        <Text style={styles.noText}>Nei, vi er to som heter {old.displayName}</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderColor: colors.primary, gap: 10 },
  title: { ...font.title, color: colors.text },
  text: { ...font.body, color: colors.text, lineHeight: 22 },
  small: { ...font.body, color: colors.muted, lineHeight: 21 },
  yes: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesText: { color: '#FFFFFF', ...font.heading },
  no: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  noText: { ...font.body, color: colors.link, textDecorationLine: 'underline' },
});
