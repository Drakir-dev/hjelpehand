import { StyleSheet, Text, View } from 'react-native';

import { useAnonymousUser } from '@/lib/useAnonymousUser';

export default function StartScreen() {
  const auth = useAnonymousUser();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hjelpe(h)ånd</Text>
      {/* Midlertidig (steg 2): viser at innloggingen virker. Fjernes i steg 3. */}
      {auth.status === 'laster' && <Text style={styles.info}>Logger inn …</Text>}
      {auth.status === 'innlogget' && (
        <>
          <Text style={styles.info}>Innlogget: ja</Text>
          <Text style={styles.small}>Bruker-ID: {auth.user.uid.slice(0, 6)}</Text>
        </>
      )}
      {auth.status === 'feil' && <Text style={styles.error}>Innlogget: nei. {auth.message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  info: {
    fontSize: 20,
    color: '#1A1A1A',
  },
  small: {
    fontSize: 16,
    color: '#555555',
  },
  error: {
    fontSize: 18,
    color: '#B00020',
    textAlign: 'center',
  },
});
