// Den mørkeblå toppen i Ahus-profilen (skisse F, valgt 10. des): «Hei, navn», en stor ring som
// viser statusen min, stedslinja med «Bytt» og fire runde statusknapper (ett trykk).
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Scanner, StatusGlow } from '@/components/StatusGlow';
import { colors } from '@/components/ui';
import { STATUS_INFO, STATUS_ORDER } from '@/config/statuses';
import type { ShownStatus, Status } from '@/lib/workDay';
import { brandGradient, fixedColors } from '@/config/theme';
import { font } from '@/config/typography';
import { pickJingle, registerTap, sixteenth } from '@/lib/easterEgg';
import { playJingle, primeSpeech, speakDark } from '@/lib/sound';

/** Kort tekst under knappene, så alle fire får plass på smale telefoner. */
const SHORT: Record<Status, string> = {
  ledig: 'Ledig',
  opptatt: 'Opptatt',
  pause: 'Pause',
  ikke_pa_jobb: 'Borte',
};

/** Lys kant rundt ringen (Ahus -300-fargene). Toppen er mørk blå i begge moduser. */
const RING: Record<ShownStatus, string> = {
  ledig: fixedColors.ringLedig,
  opptatt: fixedColors.ringOpptatt,
  pause: fixedColors.ringPause,
  ikke_pa_jobb: fixedColors.ringBorte,
  usikker: fixedColors.ringUsikker,
};

const LIGHT_TEXT = fixedColors.topText;

type Props = {
  name: string;
  teamName: string;
  placeText: string;
  placeOpen: boolean;
  shown: ShownStatus;
  onPlace: () => void;
  onStatus: (s: Status) => void;
  /** Plass til klokka/statuslinja øverst (iPhone), så fargeovergangen går helt opp. */
  topInset?: number;
  /** Vises under statusknappene (f.eks. «Er du fortsatt Ledig?»). */
  children?: ReactNode;
};

export function TopBar({
  name,
  teamName,
  placeText,
  placeOpen,
  shown,
  onPlace,
  onStatus,
  topInset = 0,
  children,
}: Props) {
  const info = STATUS_INFO[shown];
  // Gammel status (over 3 timer): «Status ukjent» i stedet for «Du er …» (Rikard 10. des).
  const unknown = shown === 'usikker';
  const ringSmall = unknown ? 'Status' : 'Du er';
  const ringWord = info.label;

  // Påskeegg (Rikard 11. des): fem raske trykk på ringen spiller en tilfeldig 8-bit-melodi, og lyset
  // farer rundt mens den spiller. Ringen er ingen knapp, så trykkene bytter aldri status.
  const taps = useRef<number[]>([]);
  const [party, setParty] = useState(false);
  const [saying, setSaying] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (sayTimer.current) clearTimeout(sayTimer.current);
    },
    [],
  );
  const onRingTap = () => {
    const r = registerTap(taps.current, Date.now());
    taps.current = r.taps;
    if (!r.fire || party) return;
    const jingle = pickJingle();
    const speech = jingle.speech;
    if (speech) primeSpeech();
    const seconds = playJingle(jingle) || 7;
    setParty(true);
    timer.current = setTimeout(() => {
      setParty(false);
      setSaying(null);
    }, seconds * 1000);
    if (speech) {
      // Teksten vises stort uansett, så den kommer fram også uten talesyntese.
      sayTimer.current = setTimeout(
        () => {
          speakDark(speech.text);
          setSaying(speech.shown);
        },
        speech.at * sixteenth(jingle.bpm) * 1000,
      );
    }
  };

  return (
    <View style={[styles.bar, { paddingTop: 14 + topInset }]}>
      <View style={styles.row}>
        <Text style={styles.hello} numberOfLines={1} accessibilityRole="header">
          Hei, {name}
        </Text>
        <Text style={styles.team} numberOfLines={1}>
          {teamName}
        </Text>
      </View>

      <View style={styles.ringWrap}>
        <StatusGlow
          color={party ? fixedColors.party : RING[shown]}
          size={100}
          seconds={party ? 0.45 : 6}
        />
        <Pressable
          onPress={onRingTap}
          style={[
            styles.ring,
            styles.noSelect,
            { backgroundColor: info.color, borderColor: RING[shown] },
          ]}
          accessibilityRole="image"
          accessibilityLabel={unknown ? 'Status ukjent' : `Du er ${ringWord}`}>
          <Text style={[styles.ringSmall, { color: info.textOn }]}>{ringSmall}</Text>
          <Text style={[styles.ringWord, { color: info.textOn }]} numberOfLines={1}>
            {ringWord}
          </Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sted: ${placeText}. Trykk for å bytte sted.`}
        aria-expanded={placeOpen}
        onPress={onPlace}
        style={({ pressed }) => [styles.place, pressed && styles.pressed]}>
        <Icon name="pin" color={fixedColors.topPin} size={18} />
        <Text style={styles.placeText} numberOfLines={1}>
          {placeText}
        </Text>
        <Text style={styles.change}>{placeOpen ? 'Lukk' : 'Bytt'}</Text>
      </Pressable>

      <View style={styles.statuses} accessibilityRole="radiogroup" aria-label="Min status">
        {STATUS_ORDER.map((s) => {
          const selected = shown === s;
          const si = STATUS_INFO[s];
          return (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityLabel={si.label}
              aria-checked={selected}
              onPress={() => onStatus(s)}
              style={({ pressed }) => [styles.status, pressed && styles.pressed]}>
              {/* Ikke valgte er dempet i sin egen farge (Rikard 10. des), med lys kant så de
                  synes mot den mørke toppen (gjennomgang 13. des). */}
              <View
                style={[
                  styles.dot,
                  { backgroundColor: si.color },
                  selected ? styles.dotOn : [styles.dotOff, { borderColor: RING[s] }],
                ]}>
                {selected && <Icon name="check" color={si.textOn} size={20} strokeWidth={3} />}
              </View>
              {/* Ingen numberOfLines: med stor skrift på smal skjerm får ordet heller stikke litt
                  ut enn å bli kuttet til «Oppt…». */}
              <Text style={[styles.statusText, selected && styles.statusTextOn]}>{SHORT[s]}</Text>
            </Pressable>
          );
        })}
      </View>
      {children}
      {party && <Scanner />}
      {saying && (
        <View style={styles.say} pointerEvents="none" accessibilityLiveRegion="polite">
          <Text style={styles.sayText}>{saying}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.brand,
    backgroundImage: brandGradient(colors),
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    gap: 10,
    alignItems: 'center',
  },
  row: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  hello: { color: '#FFFFFF', ...font.heading, flexShrink: 1 },
  team: { color: LIGHT_TEXT, ...font.small, fontWeight: '600', flexShrink: 1 },
  // Litt luft over og under, så lysringen utenpå ikke treffer teksten.
  ringWrap: { width: 100, height: 100, marginVertical: 5 },
  ring: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Raske trykk skal ikke markere tekst eller zoome inn på telefonen.
  noSelect: { userSelect: 'none', touchAction: 'manipulation', cursor: 'default' } as object,
  ringSmall: { ...font.label, fontWeight: '500' },
  ringWord: { ...font.title, letterSpacing: -0.4 },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    maxWidth: '100%',
    paddingHorizontal: 12,
  },
  placeText: { color: '#FFFFFF', ...font.body, fontWeight: '600', flexShrink: 1 },
  change: {
    color: fixedColors.topAccent,
    ...font.body,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  statuses: { alignSelf: 'stretch', flexDirection: 'row', gap: 6 },
  status: { flex: 1, alignItems: 'center', gap: 5, minHeight: 48 },
  dot: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { borderWidth: 3, borderColor: '#FFFFFF' },
  dotOff: { opacity: 0.8, borderWidth: 2 },
  statusText: { color: LIGHT_TEXT, ...font.small, fontWeight: '600', textAlign: 'center' },
  statusTextOn: { color: '#FFFFFF', fontWeight: '800' },
  pressed: { opacity: 0.8 },
  // Påskeegget «Den mørke herskeren»: beskjeden stort over statusknappene.
  say: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 18,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: fixedColors.partyBg,
    borderWidth: 2,
    borderColor: fixedColors.party,
    alignItems: 'center',
  },
  sayText: { ...font.title, color: '#FFFFFF', textAlign: 'center' },
});
