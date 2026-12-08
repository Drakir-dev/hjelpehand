// «Slå på varsler»: kort på hovedskjermen (til man har valgt) og linje i ⚙ Innstillinger.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BigButton, Card, colors } from '@/components/ui';
import { disablePush, enablePush, getPushState, syncPush, type PushState } from '@/lib/push';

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

type Props = { team: string; uid: string; variant: 'prompt' | 'settings' };

export function PushControl({ team, uid, variant }: Props) {
  const { state, setState } = usePushState(team, uid);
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
          setError(
            'Varsler er blokkert i denne nettleseren. På jobb-PC kan det være stengt av IT. Prøv på mobilen, eller tillat varsler i nettleserens innstillinger.',
          );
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
        <Text style={styles.title}>🔔 Få varsel selv om telefonen er låst</Text>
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
      {state === 'on' && <Text style={styles.ok}>✓ Varsler på låst skjerm er på.</Text>}
      {state === 'needs_homescreen' && (
        <Text style={styles.text}>
          Varsler på låst skjerm virker bare når appen er åpnet fra hjemskjermen.
        </Text>
      )}
      {state === 'denied' && (
        <Text style={styles.text}>
          Varsler er slått av for appen. Slå dem på i telefonens innstillinger (Varslinger).
        </Text>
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
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  text: { fontSize: 15, color: colors.muted },
  ok: { fontSize: 16, fontWeight: '600', color: colors.primary },
  error: { fontSize: 15, color: colors.danger },
  settings: { gap: 8 },
});
