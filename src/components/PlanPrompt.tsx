// Påminnelser fra «Dagens plan» på hovedskjermen: banner 10 min før og ved start, og et kort med
// forslag om status («Sett meg Opptatt på Møterom?» / «Ferdig – sett meg Ledig?»).
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BigButton, colors, radius, shadow } from '@/components/ui';
import {
  clock,
  itemName,
  leadText,
  planEvents,
  statusFor,
  type PlanEvent,
  type PlanItem,
} from '@/lib/plan';
import { usePlanMemory } from '@/lib/planStore';
import type { Banner } from '@/lib/useHelpAlerts';
import { osloMinutes, type Status } from '@/lib/workDay';
import { font } from '@/config/typography';

type Props = {
  team: string;
  uid: string;
  /** Mine avtaler. */
  items: PlanItem[];
  today: string;
  now: Date;
  placeName: (id: string) => string;
  showBanner: (b: Omit<Banner, 'id'>) => void;
  onStatus: (status: Status, place?: string) => Promise<void>;
};

const STATUS_WORD: Record<Status, string> = {
  ledig: 'Ledig',
  opptatt: 'Opptatt',
  pause: 'Pause',
  ikke_pa_jobb: 'Borte',
};

export function PlanPrompt({
  team,
  uid,
  items,
  today,
  now,
  placeName,
  showBanner,
  onStatus,
}: Props) {
  const [mem, update, loaded] = usePlanMemory(team, uid, today);
  const handled = new Set(mem.handled);
  const events = planEvents(items, today, osloMinutes(now), handled, new Set(mem.accepted));
  const what = (i: PlanItem) =>
    i.type === 'husk'
      ? `📝 Huskelapp kl. ${clock(i.start)}`
      : `${itemName(i)} ${clock(i.start)}–${clock(i.start + i.minutes)}${i.place ? ` · ${placeName(i.place)}` : ''}`;
  const icon = (i: PlanItem) => (i.type === 'husk' ? '📝' : '📋');

  // Banner + lyd én gang: 10 min før og når det starter.
  const bannerKey = events
    .filter((e) => e.kind !== 'slutt' && !handled.has(`${e.key}:varsel`))
    .map((e) => e.key)
    .join('|');
  useEffect(() => {
    if (!loaded || !bannerKey || mem.day !== today) return;
    const first = events.find((e) => bannerKey.split('|').includes(e.key))!;
    showBanner({
      tone: 'plan',
      title:
        first.kind === 'snart'
          ? `${icon(first.item)} ${itemName(first.item)} ${leadText(first.item.start - osloMinutes(now))}`
          : `${icon(first.item)} ${itemName(first.item)} nå`,
      detail: what(first.item),
    });
    const keys = bannerKey.split('|').map((k) => `${k}:varsel`);
    // «Snart» er ferdig når banneret er vist.
    // Huskelapp har ikke noe kort ved start, så den er også ferdig.
    const done = events
      .filter((e) => e.kind === 'snart' || (e.kind === 'start' && e.item.type === 'husk'))
      .map((e) => e.key);
    update((m) => ({ ...m, handled: [...m.handled, ...keys, ...done] }));
    // Kjøres når nye påminnelser dukker opp.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, bannerKey, mem.day, today]);

  const card = events.find(
    (e): e is PlanEvent & { kind: 'start' | 'slutt' } =>
      e.kind !== 'snart' && e.item.type !== 'husk',
  );
  if (!card || !loaded) return null;
  const item = card.item;

  function answer(yes: boolean) {
    update((m) => ({
      ...m,
      handled: [...m.handled, card!.key],
      accepted: yes && card!.kind === 'start' ? [...m.accepted, card!.key] : m.accepted,
    }));
    if (!yes) return;
    if (card!.kind === 'start') {
      onStatus(statusFor(item.type), item.type === 'fleks' ? undefined : item.place).catch(
        () => {},
      );
    } else {
      onStatus('ledig').catch(() => {});
    }
  }

  const start = card.kind === 'start';
  const yesText = start
    ? item.type === 'fleks'
      ? 'Sett meg Borte'
      : `Sett meg ${STATUS_WORD[statusFor(item.type)]}${item.place ? ` på ${placeName(item.place)}` : ''}`
    : 'Ferdig – sett meg Ledig';

  return (
    <View style={styles.card} accessibilityLabel="Påminnelse fra planen">
      <Text style={styles.label}>{start ? 'FRA PLANEN DIN' : 'FERDIG?'}</Text>
      <Text style={styles.big}>
        {start
          ? `${itemName(item)} nå`
          : `${itemName(item)} var ferdig kl. ${clock(item.start + item.minutes)}`}
      </Text>
      <Text style={styles.detail}>{what(item)}</Text>
      <BigButton title={yesText} onPress={() => answer(true)} />
      <Pressable
        accessibilityRole="button"
        onPress={() => answer(false)}
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
        <Text style={styles.linkText}>{start ? 'Nei takk' : 'Nei, ikke ennå'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.primary,
    padding: 16,
    gap: 8,
    backgroundColor: colors.primarySoft,
    ...shadow,
  },
  label: { ...font.small, fontWeight: '700', letterSpacing: 0.6, color: colors.link },
  big: { ...font.title, color: colors.text },
  detail: { ...font.body, color: colors.text },
  link: { minHeight: 48, justifyContent: 'center', alignSelf: 'center', paddingHorizontal: 8 },
  linkText: { ...font.body, fontWeight: '700', color: colors.link },
});
