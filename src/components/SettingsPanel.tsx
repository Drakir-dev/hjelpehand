import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminMembers } from '@/components/AdminMembers';
import { FeedbackSection } from '@/components/FeedbackSection';
import { PushControl } from '@/components/PushControl';
import { BigButton, colors, radius, shadow } from '@/components/ui';
import { renameMe, setMyPhone, type Member } from '@/lib/members';
import { cleanPhone, formatPhone, isValidPhone } from '@/lib/phone';
import { removePlace, type Place } from '@/lib/places';
import { shareInvite } from '@/lib/invite';
import { openTestbank } from '@/lib/testbank';
import { formatRecoveryCode } from '@/lib/recovery';
import { MAX_NAME_LENGTH, leaveTeam } from '@/lib/team';
import { THEME_LABELS, type ThemeMode } from '@/config/theme';
import { getThemeMode, setThemeMode, themeChoiceAvailable } from '@/lib/themeMode';
import { font } from '@/config/typography';

type Props = {
  team: string;
  teamName: string;
  uid: string;
  currentName: string;
  currentPhone?: string;
  /** Gjenopprettingskoden min (undefined = laster, null = kunne ikke hentes). */
  recoveryCode?: string | null;
  places: Place[];
  /** Admin ser «Fjern kolleger». */
  isAdmin: boolean;
  members: Member[];
  now: Date;
  onTestAlert: () => void;
  onClose: () => void;
  onLeft: () => void;
};

export function SettingsPanel({
  team,
  teamName,
  uid,
  currentName,
  currentPhone,
  recoveryCode,
  places,
  isAdmin,
  members,
  now,
  onTestAlert,
  onClose,
  onLeft,
}: Props) {
  const customPlaces = places.filter((p) => p.custom);
  const [name, setName] = useState(currentName);
  const [phone, setPhone] = useState(currentPhone ? formatPhone(currentPhone) : '');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(getThemeMode);
  const [codeCopied, setCodeCopied] = useState(false);

  async function copyCode() {
    if (!recoveryCode || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(formatRecoveryCode(recoveryCode));
      setCodeCopied(true);
    } catch {
      setCodeCopied(false);
    }
  }

  function chooseTheme(mode: ThemeMode) {
    setThemeMode(mode);
    setTheme(mode);
  }

  const nameChanged = name.trim().length > 0 && name.trim() !== currentName;

  async function saveName() {
    setBusy(true);
    setMessage(null);
    try {
      await renameMe(team, uid, name);
      onClose();
    } catch {
      setMessage('Kunne ikke lagre navnet. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  const phoneClean = cleanPhone(phone);
  const phoneChanged = phoneClean !== (currentPhone ?? '');
  const phoneOk = phoneClean === '' || isValidPhone(phoneClean);

  async function savePhone() {
    if (!phoneOk) {
      setMessage('Skriv et telefonnummer med 8 til 15 siffer.');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await setMyPhone(team, uid, phoneClean);
      setMessage(phoneClean ? 'Nummeret er lagret.' : 'Nummeret er fjernet.');
    } catch {
      setMessage('Kunne ikke lagre nummeret. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    setBusy(true);
    setMessage(null);
    try {
      await leaveTeam(uid, team);
      onLeft();
    } catch {
      setMessage('Kunne ikke forlate teamet. Sjekk at du er på nett.');
      setBusy(false);
    }
  }

  async function invite() {
    setInviteMsg(null);
    try {
      const r = await shareInvite(team, teamName);
      if (r === 'kopiert') setInviteMsg('Lenken er kopiert. Lim den inn i en SMS eller e-post.');
    } catch {
      setInviteMsg(`Kunne ikke dele. Lenken er: https://hjelphand.web.app/?team=${team}`);
    }
  }

  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>Innstillinger</Text>

      <Text style={styles.label}>Testbank Fysio</Text>
      <Text style={styles.hint}>
        Tester med normverdier og ferdig tekst til DIPS. Åpnes i nettleseren.
      </Text>
      <BigButton title="🧪 Åpne Testbank" variant="secondary" onPress={openTestbank} />

      <FeedbackSection team={team} uid={uid} name={currentName} isAdmin={isAdmin} now={now} />

      <Text style={styles.label}>Inviter kolleger</Text>
      <Text style={styles.hint}>
        Send lenken bare til teamet. Den som åpner den, skriver bare navnet sitt.
      </Text>
      <BigButton title="📤 Del invitasjonslenke" onPress={invite} />
      {inviteMsg && <Text style={styles.hint}>{inviteMsg}</Text>}

      <Text style={styles.label}>Navnet ditt</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        maxLength={MAX_NAME_LENGTH}
        autoCorrect={false}
        autoComplete="off"
      />
      <BigButton title="Lagre navn" onPress={saveName} disabled={!nameChanged} busy={busy} />

      <Text style={styles.label}>Telefonnummer (frivillig)</Text>
      <Text style={styles.hint}>Bare teamet ser det, og kan trykke «Ring» ved navnet ditt.</Text>
      <TextInput
        style={styles.input}
        value={phone}
        onChangeText={setPhone}
        placeholder="f.eks. 912 34 567"
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="tel"
        maxLength={20}
      />
      <BigButton
        title={phoneClean === '' && currentPhone ? 'Fjern nummer' : 'Lagre nummer'}
        onPress={savePhone}
        disabled={!phoneChanged}
        busy={busy}
      />

      <Text style={styles.label}>🔑 Din gjenopprettingskode</Text>
      <Text style={styles.hint}>
        Bytter du telefon, eller må du bli med på nytt? Trykk «Har du vært med før?» når du blir
        med, og skriv koden. Da får du tilbake alt: Min plan, meldinger og innstillinger.
      </Text>
      <View style={styles.codeBox}>
        <Text style={styles.code} selectable accessibilityLabel="Gjenopprettingskode">
          {recoveryCode === undefined
            ? '…'
            : recoveryCode === null
              ? 'Kunne ikke hente koden'
              : formatRecoveryCode(recoveryCode)}
        </Text>
      </View>
      <Text style={styles.hint}>
        Ta skjermbilde eller skriv koden i Notater. Ikke del den: den som har koden, kan bruke appen
        som deg. Mister du den, kan admin se den.
      </Text>
      {recoveryCode && (
        <BigButton
          title={codeCopied ? '✓ Koden er kopiert' : 'Kopier koden'}
          variant="secondary"
          onPress={copyCode}
        />
      )}

      <Text style={styles.label}>Varsler</Text>
      <PushControl team={team} uid={uid} variant="settings" />
      <Text style={styles.hint}>
        «Test varsel» sjekker bare lyd og banner mens appen er åpen. Varsel på låst skjerm prøver du
        ved å låse telefonen og be en kollega sende en forespørsel. Ha telefonen på lyd. iPhone kan
        ikke vibrere fra nettleseren.
      </Text>
      <BigButton title="🔔 Test varsel" variant="secondary" onPress={onTestAlert} />

      {themeChoiceAvailable && (
        <>
          <Text style={styles.label}>Utseende</Text>
          <Text style={styles.hint}>«Som telefonen» blir mørk når telefonen er i mørk modus.</Text>
          <View style={styles.themeRow} accessibilityRole="radiogroup">
            {(Object.keys(THEME_LABELS) as ThemeMode[]).map((m) => {
              const on = theme === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  aria-checked={on}
                  onPress={() => chooseTheme(m)}
                  style={({ pressed }) => [
                    styles.themeChip,
                    on && styles.themeChipOn,
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Text style={[styles.themeText, on && styles.themeTextOn]}>
                    {m === 'light' ? '☀️ ' : m === 'dark' ? '🌙 ' : '📱 '}
                    {THEME_LABELS[m]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {customPlaces.length > 0 && (
        <View style={styles.places}>
          <Text style={styles.label}>Steder teamet har lagt til</Text>
          {customPlaces.map((p) => (
            <View key={p.id} style={styles.placeRow}>
              <Text style={styles.placeName}>{p.navn}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  removePlace(team, p.id).catch(() => setMessage('Kunne ikke fjerne stedet.'))
                }
                style={({ pressed }) => [styles.removeButton, pressed && { opacity: 0.6 }]}>
                <Text style={styles.removeText}>Fjern</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {isAdmin && <AdminMembers team={team} myUid={uid} members={members} now={now} />}

      {confirmLeave ? (
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>
            Vil du forlate teamet? Dine data slettes, og du må bruke lenken for å bli med igjen.
          </Text>
          <BigButton title="Ja, forlat teamet" onPress={leave} busy={busy} />
          <BigButton title="Avbryt" variant="secondary" onPress={() => setConfirmLeave(false)} />
        </View>
      ) : (
        <BigButton
          title="Forlat teamet"
          variant="secondary"
          onPress={() => setConfirmLeave(true)}
        />
      )}

      {message && <Text style={styles.error}>{message}</Text>}
      <BigButton title="Lukk" variant="secondary" onPress={onClose} />
      <Text style={styles.uid} selectable>
        Din bruker-ID: {uid}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12, padding: 18, borderRadius: radius.lg, backgroundColor: colors.card, ...shadow },
  heading: { ...font.title, color: colors.text },
  label: { ...font.body, fontWeight: '600', color: colors.text },
  hint: { ...font.body, color: colors.muted, marginTop: -6 },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    ...font.heading,
    backgroundColor: colors.card,
    color: colors.text,
  },
  codeBox: {
    borderRadius: radius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingVertical: 14,
    alignItems: 'center',
  },
  code: { fontSize: 28, fontWeight: '800', letterSpacing: 3, color: colors.text },
  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeChip: {
    flexGrow: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeChipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  themeText: { ...font.body, fontWeight: '700', color: colors.text },
  themeTextOn: { color: colors.primaryDark },
  places: { gap: 8 },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.input,
    borderRadius: radius.sm,
    paddingLeft: 14,
    minHeight: 52,
  },
  placeName: { ...font.heading, color: colors.text, flexShrink: 1 },
  removeButton: { minHeight: 48, minWidth: 72, alignItems: 'center', justifyContent: 'center' },
  removeText: { ...font.body, fontWeight: '700', color: colors.danger },
  confirm: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.warningBg },
  confirmText: { ...font.body, color: colors.text },
  error: { ...font.body, color: colors.danger },
  uid: { ...font.label, color: colors.muted, textAlign: 'center' },
});
