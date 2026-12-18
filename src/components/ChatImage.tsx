// Bilde i en chatmelding (Rikard 18. des). Hentes når meldingen vises. Trykk åpner bildet i hele
// skjermen. Bilder slettes etter 7 dager; da står det «Bildet er slettet» i meldingen.
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { colors, radius } from '@/components/ui';
import { CHAT_IMG_DAYS, displaySize } from '@/lib/chatImage';
import { useChatImage, type ChatImageData } from '@/lib/chatImageStore';
import { font } from '@/config/typography';

export function ChatImage({
  team,
  id,
  mine,
  disabled,
  preview,
  onOpen,
}: {
  team: string;
  id: string;
  mine: boolean;
  /** I søket: bare vis, ikke åpne. */
  disabled?: boolean;
  /** Bilde som ikke er sendt ennå: vises lite, uten å hentes. */
  preview?: ChatImageData;
  onOpen: (img: ChatImageData) => void;
}) {
  const loaded = useChatImage(team, preview ? undefined : id);
  const data = preview ?? loaded;
  if (data === null || data === 'feil') {
    return (
      <View style={styles.gone}>
        <Icon name="image" color={mine ? colors.onPrimary : colors.muted} size={18} />
        <Text style={[styles.goneText, mine && styles.goneTextMe]}>
          {data === null
            ? `Bildet er slettet (etter ${CHAT_IMG_DAYS} dager)`
            : 'Bildet kan ikke vises nå. Sjekk nettet.'}
        </Text>
      </View>
    );
  }
  const size = preview
    ? displaySize(preview.w, preview.h, 96, 120)
    : displaySize(data?.w ?? 0, data?.h ?? 0);
  if (data === undefined) {
    return (
      <View style={[styles.box, size, styles.loading]} accessibilityLabel="Laster bilde">
        <Text style={styles.loadingText}>Laster bilde…</Text>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel="Bilde. Trykk for å se det stort."
      disabled={disabled}
      onPress={() => onOpen(data)}
      style={({ pressed }) => [styles.box, size, pressed && styles.pressed]}>
      <Image source={{ uri: data.img }} style={size} resizeMode="cover" />
    </Pressable>
  );
}

/** Bildet i hele skjermen, med stor «Lukk»-knapp. */
export function ImageViewer({ img, onClose }: { img: ChatImageData | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!img} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.viewer}>
        {img && (
          <Image
            source={{ uri: img.img }}
            style={styles.full}
            resizeMode="contain"
            accessibilityLabel="Bildet i stor størrelse"
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lukk bildet"
          onPress={onClose}
          style={({ pressed }) => [
            styles.close,
            { top: insets.top + 12 },
            pressed && styles.pressed,
          ]}>
          <Icon name="close" color="#FFFFFF" size={22} />
          <Text style={styles.closeText}>Lukk</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.sm, overflow: 'hidden', marginVertical: 2 },
  loading: {
    backgroundColor: colors.neutralBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: { ...font.small, color: colors.muted },
  gone: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  goneText: { ...font.small, color: colors.muted, fontStyle: 'italic' },
  goneTextMe: { color: colors.onPrimary },
  pressed: { opacity: 0.8 },
  // Mørk bakgrunn i begge temaer, så bildet står fram (som i andre bildevisere).
  viewer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { width: '100%', height: '100%' },
  close: {
    position: 'absolute',
    right: 12,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  closeText: { ...font.body, color: '#FFFFFF', fontWeight: '700' },
});
