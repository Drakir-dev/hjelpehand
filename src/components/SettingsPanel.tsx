import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, colors } from '@/components/ui';
import { renameMe } from '@/lib/members';
import { removePlace, type Place } from '@/lib/places';
import { MAX_NAME_LENGTH, leaveTeam } from '@/lib/team';

type Props = {
  team: string;
  uid: string;
  currentName: string;
  places: Place[];
  onClose: () => void;
  onLeft: () => void;
};

export function SettingsPanel({ team, uid, currentName, places, onClose, onLeft }: Props) {
  const customPlaces = places.filter((p) => p.custom);
  const [name, setName] = useState(currentName);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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

  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>Innstillinger</Text>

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

      {confirmLeave ? (
        <View style={styles.confirm}>
          <Text style={styles.confirmText}>
            Vil du forlate teamet? Dine data slettes, og du må bruke lenken for å bli med igjen.
          </Text>
          <BigButton title="Ja, forlat teamet" onPress={leave} busy={busy} />
          <BigButton title="Avbryt" variant="secondary" onPress={() => setConfirmLeave(false)} />
        </View>
      ) : (
        <BigButton title="Forlat teamet" variant="secondary" onPress={() => setConfirmLeave(true)} />
      )}

      {message && <Text style={styles.error}>{message}</Text>}
      <BigButton title="Lukk" variant="secondary" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12, padding: 16, borderRadius: 14, backgroundColor: '#F5F5F5' },
  heading: { fontSize: 22, fontWeight: '700', color: colors.text },
  label: { fontSize: 16, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 18,
    backgroundColor: '#FFFFFF',
    color: colors.text,
  },
  places: { gap: 8 },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingLeft: 14,
    minHeight: 52,
  },
  placeName: { fontSize: 17, color: colors.text, flexShrink: 1 },
  removeButton: { minHeight: 48, minWidth: 72, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: 16, fontWeight: '700', color: colors.danger },
  confirm: { gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.warningBg },
  confirmText: { fontSize: 16, color: colors.text },
  error: { fontSize: 16, color: colors.danger },
});
