// «Slå på varsler»: kort på hovedskjermen (til man har valgt) og egen side under Meny → Varsler.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BigButton, Card, colors } from '@/components/ui';
import { deviceKind, homescreenHelp, unblockHelp } from '@/lib/device';
import { disablePush, enablePush, getPushState, syncPush, type PushState } from '@/lib/push';
import { font } from '@/config/typography';

const HIDE_KEY = 'hjelpehand.pushPromptHidden';

function usePushState(team: string, uid: string) {
  const [state, setState] = useState<PushState | null>(null);
  const refresh = useCallback(() => {
    getPushState()
      .then(setState)
      .catch(() => setState('unavailable'));
  }, []);
  useEffect(() => {
    refresh();
    // Har man sagt ja før: sørg for at abonnementet er lagret (skriver bare hvis det er nytt).
    syncPush(team, uid).finally(refresh);
  }, [team, uid, refresh]);
  return { state, setState, refresh };
}

type Props = {
  team: string;
  uid: string;
  variant: 'prompt' | 'settings';
  /** Sier fra når varsler slås av eller på (Meny › Varsler henter chatvalget på nytt). */
  onState?: (s: PushState | null) => void;
};

export function PushControl({ team, uid, variant, onState }: Props) {
  const { state, setState } = usePushState(team, uid);
  useEffect(() => {
    onState?.(state);
  }, [state, onState]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState<boolean | null>(variant === 'prompt' ? null : false);

  useEffect(() => {
    if (variant !== 'prompt') return;
    AsyncStorage.getItem(HIDE_KEY)
      .then((v) => setHidden(v === '1'))
      .catch(() => setHidden(false));
  }, [variant]);

  function turnOn() {
    setBusy(true);
    setError(null);
    // Kalles direkte fra trykket: iPhone spør bare om lov når brukeren selv har trykket.
    enablePush(team, uid)
      .then((s) => {
        setState(s);
        if (s === 'denied') {
          setError(`Varsler er blokkert. ${unblockHelp(deviceKind())}`);
        } else if (s === 'off') {
          setError(
            'Nettleseren spurte ikke om lov. Se etter en bjelle eller et lite ikon i adressefeltet og velg «Tillat», eller prøv på mobilen.',
          );
        }
      })
      .catch(() => setError('Fikk ikke slått på varsler. Sjekk at du er på nett og prøv igjen.'))
      .finally(() => setBusy(false));
  }

  function turnOff() {
    setBusy(true);
    disablePush(team, uid)
      .then(() => setState('off'))
      .finally(() => setBusy(false));
  }

  if (!state || state === 'unavailable') return null;

  if (variant === 'prompt') {
    if (hidden !== false || state !== 'off') return null;
    return (
      <Card style={styles.prompt}>
        <Text style={styles.title}>Få varsel selv om telefonen er låst</Text>
        <Text style={styles.text}>
          Da får du beskjed når noen trenger hjelp og før det som står i planen din, også med appen
          lukket.
        </Text>
        {error && <Text style={styles.error}>{error}</Text>}
        <BigButton title="Slå på varsler" onPress={turnOn} busy={busy} />
        <BigButton
          title="Ikke nå"
          variant="secondary"
          onPress={() => {
            setHidden(true);
            AsyncStorage.setItem(HIDE_KEY, '1').catch(() => {});
          }}
        />
      </Card>
    );
  }

  return (
    <View style={styles.settings}>
      {state === 'on' && <Text style={styles.ok}>Varsler på låst skjerm er på.</Text>}
      {state === 'needs_homescreen' && (
        <Text style={styles.text}>{homescreenHelp(deviceKind())}</Text>
      )}
      {state === 'denied' && (
        <Text style={styles.text}>Varsler er blokkert. {unblockHelp(deviceKind())}</Text>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
      {state === 'off' && (
        <BigButton title="Slå på varsler på låst skjerm" onPress={turnOn} busy={busy} />
      )}
      {state === 'on' && (
        <BigButton title="Slå av varsler" variant="secondary" onPress={turnOff} busy={busy} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  prompt: { gap: 10, borderWidth: 1, borderColor: colors.help },
  title: { ...font.heading, color: colors.text },
  text: { ...font.body, color: colors.muted },
  ok: { ...font.body, fontWeight: '600', color: colors.link },
  error: { ...font.body, color: colors.danger },
  settings: { gap: 8 },
});
