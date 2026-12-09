// Velkommen-skjermen (bare første gang). Koden kommer helst fra invitasjonslenken,
// så kollegaen bare skriver navnet sitt.
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BigButton, colors, radius } from '@/components/ui';
import { homeScreenHint } from '@/lib/homeScreen';
import {
  MAX_NAME_LENGTH,
  fetchTeamName,
  isValidTeamCodeFormat,
  joinTeam,
  normalizeTeamCode,
} from '@/lib/team';

type Props = {
  uid: string;
  inviteCode: string | null;
  onJoined: () => void;
};

export function WelcomeScreen({ uid, inviteCode, onJoined }: Props) {
  const [code, setCode] = useState(inviteCode ?? '');
  const [teamName, setTeamName] = useState<string | null>(null);
  const [checkingInvite, setCheckingInvite] = useState(inviteCode !== null);
  const [inviteInvalid, setInviteInvalid] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Med invitasjonslenke: hent teamnavnet med én gang, så personen ser hva de blir med i.
  useEffect(() => {
    if (inviteCode === null) return;
    let active = true;
    fetchTeamName(inviteCode).then((found) => {
      if (!active) return;
      setTeamName(found);
      setInviteInvalid(found === null);
      setCheckingInvite(false);
    });
    return () => {
      active = false;
    };
  }, [inviteCode]);

  const [hint] = useState(homeScreenHint);
  const fromInvite = inviteCode !== null && !inviteInvalid;
  const nameOk = name.trim().length > 0;

  async function handleJoin() {
    setError(null);
    const normalized = normalizeTeamCode(code);
    if (!isValidTeamCodeFormat(normalized)) {
      setError('Sjekk teamkoden. Den består av små bokstaver, tall og bindestrek.');
      return;
    }
    setBusy(true);
    try {
      const found = teamName ?? (await fetchTeamName(normalized));
      if (found === null) {
        setError('Fant ikke teamet. Sjekk koden eller be om en ny lenke.');
        return;
      }
      await joinTeam(uid, normalized, name);
      onJoined();
    } catch {
      setError('Noe gikk galt. Sjekk at du er på nett og prøv igjen.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.logo}>
          <Text style={styles.logoText}>H</Text>
          <View style={styles.logoDot} />
        </View>
        <Text style={styles.title}>Hjelpe(h)ånd</Text>
        <Text style={styles.tagline}>Se hvem som er ledig, og få hjelp med ett trykk.</Text>

        {checkingInvite ? (
          <Text style={styles.lead}>Sjekker invitasjonen …</Text>
        ) : fromInvite ? (
          <Text style={styles.lead}>
            Du er invitert til <Text style={styles.bold}>{teamName}</Text>.
          </Text>
        ) : (
          <Text style={styles.lead}>Bli med i teamet ditt.</Text>
        )}

        {inviteInvalid && (
          <Text style={styles.error}>
            Lenken virker ikke. Be om en ny lenke, eller skriv teamkoden under.
          </Text>
        )}

        <View style={styles.warning}>
          <Text style={styles.warningText}>Skriv aldri pasientinformasjon i appen.</Text>
          <Text style={styles.warningSmall}>
            Ikke bruk privat nettlesing. Da blir du en ny bruker hver gang.
          </Text>
        </View>

        {hint === 'iphone' && (
          <View style={styles.tip}>
            <Text style={styles.tipTitle}>Først: legg appen på hjemskjermen</Text>
            <Text style={styles.tipText}>
              1. Trykk Del-knappen (firkant med pil opp) nederst i Safari.{'\n'}
              2. Velg «Legg til på Hjem-skjerm» og trykk «Legg til».{'\n'}
              3. Lukk Safari og åpne Hjelpe(h)ånd fra hjemskjermen. Skriv navnet ditt der.
            </Text>
            <Text style={styles.tipSmall}>
              På iPhone husker hjemskjerm-appen deg ikke fra Safari, så bli med derfra.
            </Text>
          </View>
        )}
        {hint === 'android' && (
          <View style={styles.tip}>
            <Text style={styles.tipTitle}>Tips: legg appen på hjemskjermen</Text>
            <Text style={styles.tipText}>
              Trykk ⋮ øverst i Chrome og velg «Legg til på startskjermen» (eller «Installer app»).
              Du kan gjøre det før eller etter at du har blitt med.
            </Text>
          </View>
        )}

        {!fromInvite && !checkingInvite && (
          <View style={styles.field}>
            <Text style={styles.label}>Teamkode</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              placeholder="f.eks. bla-elg-trapp-47"
              aria-label="Teamkode"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              maxLength={60}
            />
            <Text style={styles.hint}>
              Mangler du kode? Be en kollega sende deg invitasjonslenken fra ⚙ Innstillinger.
            </Text>
          </View>
        )}

        <View style={styles.field}>
          <Text style={styles.label}>Navnet ditt (kallenavn er greit)</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="f.eks. Kari"
            aria-label="Navnet ditt"
            maxLength={MAX_NAME_LENGTH}
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
            onSubmitEditing={() => nameOk && handleJoin()}
          />
          <Text style={styles.counter}>
            {name.length}/{MAX_NAME_LENGTH}
          </Text>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <BigButton
          title="Bli med"
          onPress={handleJoin}
          busy={busy}
          disabled={!nameOk || checkingInvite || (!fromInvite && code.trim() === '')}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 16,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  logoText: { color: '#FFFFFF', fontSize: 40, fontWeight: '900' },
  logoDot: {
    position: 'absolute',
    top: 11,
    right: 11,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#FACC15',
  },
  tagline: { fontSize: 17, color: colors.muted, textAlign: 'center', marginTop: -8 },
  lead: { fontSize: 20, color: colors.text, textAlign: 'center' },
  bold: { fontWeight: '700' },
  warning: {
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.warningBorder,
    padding: 16,
    gap: 6,
  },
  warningText: { fontSize: 18, fontWeight: '700', color: colors.text },
  warningSmall: { fontSize: 16, color: colors.text },
  field: { gap: 6 },
  label: { fontSize: 16, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    fontSize: 18,
    color: colors.text,
    backgroundColor: colors.card,
  },
  tip: { backgroundColor: colors.primarySoft, borderRadius: radius.md, padding: 16, gap: 6 },
  tipTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  tipText: { fontSize: 16, color: colors.text, lineHeight: 24 },
  tipSmall: { fontSize: 14, color: colors.muted },
  counter: { fontSize: 14, color: colors.muted, alignSelf: 'flex-end' },
  hint: { fontSize: 14, color: colors.muted },
  error: { fontSize: 16, color: colors.danger, textAlign: 'center' },
});
