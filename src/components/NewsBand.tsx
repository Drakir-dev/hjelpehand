// Båndet «Nytt i dag» rett under toppen (skisse F, Rikard 10. des): DIPS, hvem som er borte og
// dagens arrangementer glir forbi som tekst, rundt og rundt. Dempet sandfarge, så det ikke tar
// oppmerksomheten fra forespørslene. Står stille hvis telefonen ber om mindre bevegelse.
// Trykk på teksten åpner teamkalenderen; «Ingen nye i DIPS» lagrer at DIPS er sjekket.
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { colors } from '@/components/ui';
import { Icon } from '@/components/icons';
import { newsText, type NewsItem } from '@/lib/newsBand';
import { font } from '@/config/typography';

/** Fart i punkter per sekund: rolig nok til å lese. */
const SPEED = 40;

type Props = {
  items: NewsItem[];
  /** true i ett minutt etter at jeg selv trykket «ingen nye». */
  justSaved: boolean;
  onOpen: () => void;
  onDipsNone: () => Promise<void>;
};

export function NewsBand({ items, justSaved, onOpen, onDipsNone }: Props) {
  const [reduce, setReduce] = useState(false);
  const [width, setWidth] = useState(0);
  const [busy, setBusy] = useState(false);
  const x = useRef(new Animated.Value(0)).current;
  const text = newsText(items);

  useEffect(() => {
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => on && setReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      on = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduce || width === 0) return;
    x.setValue(0);
    const anim = Animated.loop(
      Animated.timing(x, {
        toValue: -width,
        duration: (width / SPEED) * 1000,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    );
    anim.start();
    return () => anim.stop();
  }, [reduce, width, x]);

  const copy = (key: string, measure: boolean) => (
    <View
      key={key}
      style={styles.copy}
      onLayout={measure ? (e) => setWidth(e.nativeEvent.layout.width) : undefined}
      aria-hidden={!measure}>
      <Text style={styles.text} numberOfLines={1}>
        {items.map((i, n) => (
          <Text key={n}>
            <Text style={styles.strong}>{i.strong}</Text> {i.rest}
            <Text style={styles.dot}>{'   ●   '}</Text>
          </Text>
        ))}
      </Text>
    </View>
  );

  return (
    <View style={styles.band} accessibilityRole="summary" aria-label="Nytt i dag">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Nytt i dag: ${text}. Trykk for å åpne kalenderen.`}
        onPress={onOpen}
        style={styles.window}>
        {reduce ? (
          <Text style={[styles.text, styles.still]} numberOfLines={2}>
            {items.map((i, n) => (
              <Text key={n}>
                {n > 0 && <Text style={styles.dot}>{' ● '}</Text>}
                <Text style={styles.strong}>{i.strong}</Text> {i.rest}
              </Text>
            ))}
          </Text>
        ) : (
          <Animated.View style={[styles.track, { transform: [{ translateX: x }] }]}>
            {copy('a', true)}
            {copy('b', false)}
          </Animated.View>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sjekket DIPS, ingen nye pasienter"
        disabled={busy || justSaved}
        onPress={async () => {
          setBusy(true);
          try {
            await onDipsNone();
          } finally {
            setBusy(false);
          }
        }}
        style={({ pressed }) => [styles.dips, pressed && { opacity: 0.6 }]}>
        {/* Ser ut som en knapp og sier hva den gjør (valgt 13. des). */}
        <View style={styles.dipsPill}>
          <Icon name="check" color={colors.link} size={16} />
          <Text style={styles.dipsText}>{justSaved ? 'Lagret' : 'Ingen nye i DIPS'}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: colors.band,
    overflow: 'hidden',
  },
  window: { flex: 1, alignSelf: 'stretch', overflow: 'hidden', justifyContent: 'center' },
  track: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  copy: { paddingLeft: 16 },
  text: { ...font.small, color: colors.bandText },
  still: { paddingHorizontal: 16, paddingVertical: 6 },
  strong: { fontWeight: '700', color: colors.bandStrong },
  dot: { color: colors.bandDot },
  dips: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 8,
    backgroundColor: colors.band,
    // Myk overgang, så teksten som glir inn bak knappen ikke kuttes skarpt.
    ...(Platform.OS === 'web' ? ({ boxShadow: `-12px 0 12px ${colors.band}` } as ViewStyle) : {}),
  },
  dipsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.link,
    backgroundColor: colors.primarySoft,
  },
  dipsText: { ...font.small, fontWeight: '800', color: colors.link },
});
