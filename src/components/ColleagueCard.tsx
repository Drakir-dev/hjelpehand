// Lite kort når man trykker på en kollega (Rikard 10. des): status, sted, hva hun har i planen nå,
// og knappene Spør og Ring. Da slipper hver rad i lista å ha egne knapper.
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Avatar, BigButton, CallButton, colors, radius } from '@/components/ui';
import { STATUS_INFO } from '@/config/statuses';
import { font } from '@/config/typography';
import type { Member } from '@/lib/members';
import { personHex } from '@/lib/personColor';
import { formatPhone } from '@/lib/phone';
import { placeNameFrom, type Place } from '@/lib/places';
import { osloClock, shownStatus } from '@/lib/workDay';

type Props = {
  member: Member | null;
  places: Place[];
  now: Date;
  /** Resten av dagen fra Min plan: «Nå: 09:00–10:00 Fagmøte», «13:00–14:00 Kurs». */
  planLines?: string[];
  /** Mangler når jeg ikke kan spørre (egen forespørsel åpen, eller jeg er Borte). */
  onAsk?: (m: Member) => void;
  /** Hvorfor Spør mangler (f.eks. «Du har allerede en forespørsel ute.»). */
  askHint?: string;
  onClose: () => void;
};

/** Ringfarge og stiplet ring for en vist status (Borte = ingen ring). */
export function statusRing(shown: ReturnType<typeof shownStatus>) {
  if (shown === 'ikke_pa_jobb') return { ring: 'transparent', ringDashed: false };
  // Temafargene, så ringen er tydelig også i mørk modus (lysere grønn og rød der).
  const ring = {
    ledig: colors.green,
    opptatt: colors.red,
    pause: colors.urgent,
    usikker: colors.faint,
  }[shown];
  return { ring, ringDashed: shown === 'usikker' };
}

export function ColleagueCard({
  member,
  places,
  now,
  planLines = [],
  onAsk,
  askHint,
  onClose,
}: Props) {
  const m = member;
  const shown = m ? shownStatus(m, now) : 'ikke_pa_jobb';
  const info = STATUS_INFO[shown];
  const away = shown === 'ikke_pa_jobb';
  const active = shown !== 'usikker' && !away;
  return (
    <Modal visible={!!m} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Lukk">
        {m && (
          // Trykk på selve kortet skal ikke lukke det.
          <Pressable style={styles.card} onPress={() => {}} accessibilityRole="none">
            <View style={styles.head}>
              <Avatar
                uid={m.uid}
                name={m.displayName}
                color={personHex(m.uid, m.color)}
                size={56}
                {...statusRing(shown)}
              />
              <View style={styles.flex}>
                <Text style={styles.name} accessibilityRole="header" numberOfLines={2}>
                  {m.displayName}
                </Text>
                <View style={styles.statusLine}>
                  <Text style={[styles.pill, { backgroundColor: info.tint }]}>{info.label}</Text>
                  {!away && <Text style={styles.time}>kl. {osloClock(m.updatedAt)}</Text>}
                </View>
              </View>
            </View>

            {!away && (
              <View style={styles.line}>
                <Icon name="pin" color={colors.text3} size={20} />
                <Text style={styles.lineText}>{placeNameFrom(places, m.place)}</Text>
              </View>
            )}
            {planLines.length > 0 && (
              <View style={styles.line}>
                <Icon name="plan" color={colors.text3} size={20} />
                <View style={styles.flex}>
                  {planLines.slice(0, 4).map((l) => (
                    <Text key={l} style={styles.lineText}>
                      {l}
                    </Text>
                  ))}
                </View>
              </View>
            )}
            {active && (m.canTake || m.canHelp) && (
              <View style={styles.line}>
                <Icon name="hand" color={colors.green} size={20} />
                <Text style={[styles.lineText, { color: colors.green }]}>
                  {m.canTake ? `Kan ta ${m.canTake} pasienter` : 'Kan hjelpe'}
                </Text>
              </View>
            )}
            {away && <Text style={styles.hint}>Ikke på jobb nå.</Text>}
            {shown === 'usikker' && (
              <Text style={styles.hint}>Har ikke oppdatert statusen på over 3 timer.</Text>
            )}

            <View style={styles.buttons}>
              {onAsk && !away && (
                <BigButton
                  title={`Spør ${m.displayName} om hjelp`}
                  onPress={() => {
                    onClose();
                    onAsk(m);
                  }}
                />
              )}
              {!onAsk && !away && askHint && <Text style={styles.hint}>{askHint}</Text>}
              {m.phone && (
                <View style={styles.callRow}>
                  <CallButton phone={m.phone} label={`Ring ${formatPhone(m.phone)}`} />
                </View>
              )}
              <BigButton title="Lukk" variant="secondary" onPress={onClose} />
            </View>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 20,
    gap: 12,
    cursor: 'auto',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, minWidth: 0, gap: 4 },
  name: { ...font.title, color: colors.heading },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: {
    ...font.small,
    fontWeight: '700',
    color: colors.text,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  time: { ...font.small, color: colors.muted },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  lineText: { ...font.body, fontWeight: '600', color: colors.text2, flexShrink: 1 },
  hint: { ...font.body, color: colors.muted },
  buttons: { gap: 10, marginTop: 4 },
  callRow: { alignItems: 'stretch' },
});
