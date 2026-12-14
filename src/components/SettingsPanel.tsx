// Meny-fanen (Rikard 10. des: «veldig rotete, alt glir inn i hverandre, mange emojier»).
// Egen side med tre grupper (Deg, Teamet, Verktøy). Hver ting er én rad med strek-ikon, navn,
// nåverdi og pil; trykk åpner en liten egen side med skjemaet og forklaringen.
// Skisse: https://claude.ai/artifact/1CwvvBtGiAmgM8guqjHRt1
import { Children, useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminMembers } from '@/components/AdminMembers';
import { MeetingsAdmin } from '@/components/MeetingsAdmin';
import { TeamInfoList } from '@/components/TeamInfo';
import { DailyTasks } from '@/components/DailyTasks';
import { workDayFor } from '@/lib/workDay';
import type { TeamInfo } from '@/lib/teamInfo';
import type { Meeting } from '@/lib/meetings';
import { AdminFeedback, FeedbackSection } from '@/components/FeedbackSection';
import { ChevronLeft, Icon, type IconName } from '@/components/icons';
import { ChatPrefControl } from '@/components/ChatPrefControl';
import { PushControl } from '@/components/PushControl';
import { Avatar, BigButton, colors, radius } from '@/components/ui';
import { usePhoto } from '@/components/PhotoContext';
import { photoAvailable, pickPhoto } from '@/lib/pickPhoto';
import { removePhoto, setMyPhoto } from '@/lib/photoStore';
import { useFeedback } from '@/lib/feedbackStore';
import { renameMe, setMyColor, setMyPhone, type Member } from '@/lib/members';
import { PERSON_COLOR_IDS, personColorId } from '@/lib/personColor';
import { cleanPhone, formatPhone, isValidPhone } from '@/lib/phone';
import {
  MAX_PLACE_NAME,
  isValidPlaceName,
  removePlace,
  renamePlace,
  type Place,
} from '@/lib/places';
import type { PushState } from '@/lib/push';
import { shareInvite } from '@/lib/invite';
import { AUDIO_CREDITS } from '@/lib/easterEgg';
import { linksFor } from '@/lib/externalLinks';
import { formatRecoveryCode } from '@/lib/recovery';
import { ID_NUMBER_MESSAGE, looksLikeIdNumber, sameNameTaken } from '@/lib/privacy';
import { MAX_NAME_LENGTH, leaveTeam } from '@/lib/team';
import { PERSON_COLORS, THEME_LABELS, type ThemeMode } from '@/config/theme';
import { getThemeMode, setThemeMode, themeChoiceAvailable } from '@/lib/themeMode';
import { TEXT_SIZES, font, readTextSize } from '@/config/typography';
import { setTextSize, textSizeAvailable } from '@/lib/textSize';

type Props = {
  team: string;
  teamName: string;
  uid: string;
  currentName: string;
  currentPhone?: string;
  /** Egen farge på rundingen (id fra PERSON_COLORS), hvis valgt. */
  currentColor?: string;
  /** Gjenopprettingskoden min (undefined = laster, null = kunne ikke hentes). */
  recoveryCode?: string | null;
  places: Place[];
  /** Admin ser «Kolleger» og «Tilbakemeldinger». */
  isAdmin: boolean;
  members: Member[];
  now: Date;
  onTestAlert: () => void;
  onLeft: () => void;
  /** Kalles når en underside åpnes eller lukkes (HomeScreen ruller til toppen). */
  onPageChange?: () => void;
  /** Teamets faste møter (admin styrer dem under «Faste møter»). */
  meetings?: Meeting[];
  onAddPlace?: (name: string) => Promise<string>;
  /** «Nyttig å vite» (Rikard 12. des). */
  teamInfo?: TeamInfo[];
};

export type Page =
  | 'meny'
  | 'info'
  | 'oppgaver'
  | 'profil'
  | 'varsler'
  | 'utseende'
  | 'kode'
  | 'inviter'
  | 'steder'
  | 'kolleger'
  | 'moter'
  | 'innboks'
  | 'tilbakemelding';

/** Én farge per gruppe (ikon på lys flate, virker i lys og mørk modus). */
const GROUP = {
  deg: { fg: colors.link, bg: colors.primarySoft },
  team: { fg: colors.green, bg: colors.greenTint },
  verktoy: { fg: colors.purple, bg: colors.purpleBg },
};

export function SettingsPanel(props: Props) {
  const { team, teamName, uid, currentName, currentPhone, recoveryCode, places, isAdmin } = props;
  const { members, now, onTestAlert, onLeft, currentColor } = props;
  const myColor = PERSON_COLORS[personColorId(uid, currentColor)];
  const [page, setPageState] = useState<Page>('meny');
  const setPage = (p: Page) => {
    setPageState(p);
    props.onPageChange?.();
  };
  const [theme, setTheme] = useState<ThemeMode>(getThemeMode);
  const [pushState, setPushState] = useState<PushState | null>(null);
  const customPlaces = places.filter((p) => p.custom);
  // Bare admin lytter på tilbakemeldingene (for «2 nye» på raden).
  const feedback = useFeedback(team, isAdmin);
  const freshFeedback = feedback.filter((f) => !f.done).length;
  const back = () => setPage('meny');

  if (page === 'profil') {
    return (
      <SubPage title="Navn, farge og telefon" onBack={back}>
        {photoAvailable && (
          <PhotoPicker team={team} uid={uid} name={currentName} color={myColor.hex} />
        )}
        <ColorPicker team={team} uid={uid} current={currentColor} />
        <ProfileForm
          team={team}
          uid={uid}
          currentName={currentName}
          currentPhone={currentPhone}
          otherNames={members.filter((m) => m.uid !== uid).map((m) => m.displayName)}
        />
      </SubPage>
    );
  }
  if (page === 'varsler') {
    return (
      <SubPage title="Varsler" onBack={back}>
        <View style={styles.card}>
          <PushControl team={team} uid={uid} variant="settings" onState={setPushState} />
          <Text style={styles.hint}>
            Med varsler på låst skjerm får du beskjed når noen trenger hjelp, også når appen er
            lukket. Ha telefonen på lyd. Varselet på låst skjerm vibrerer også på iPhone; mens appen
            er åpen, vibrerer bare Android.
          </Text>
        </View>
        {pushState !== null && pushState !== 'unavailable' && (
          <View style={styles.card}>
            <ChatPrefControl team={team} uid={uid} refreshKey={pushState} />
          </View>
        )}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Prøv lyden</Text>
          <Text style={styles.hint}>
            Sjekker lyd og banner mens appen er åpen. Varsel på låst skjerm prøver du ved å låse
            telefonen og be en kollega sende en forespørsel.
          </Text>
          <BigButton title="Test varsel" variant="secondary" onPress={onTestAlert} />
        </View>
      </SubPage>
    );
  }
  if (page === 'utseende') {
    return (
      <SubPage title="Utseende" onBack={back}>
        <View style={styles.card} accessibilityRole="radiogroup">
          {(Object.keys(THEME_LABELS) as ThemeMode[]).map((m, i) => {
            const on = theme === m;
            return (
              <View key={m}>
                {i > 0 && <View style={styles.lineFull} />}
                <Pressable
                  accessibilityRole="radio"
                  aria-checked={on}
                  onPress={() => {
                    setThemeMode(m);
                    setTheme(m);
                  }}
                  style={({ pressed }) => [styles.choice, pressed && styles.pressed]}>
                  <Text style={[styles.rowLabel, on && { color: colors.primaryDark }]}>
                    {THEME_LABELS[m]}
                  </Text>
                  <View style={[styles.radio, on && styles.radioOn]}>
                    {on && <View style={styles.radioDot} />}
                  </View>
                </Pressable>
              </View>
            );
          })}
        </View>
        <Text style={styles.note}>«Som telefonen» blir mørk når telefonen er i mørk modus.</Text>
        {textSizeAvailable && (
          <>
            <Text style={styles.cardTitle}>Tekststørrelse</Text>
            <View style={styles.card} accessibilityRole="radiogroup">
              {TEXT_SIZES.map((t, i) => {
                const on = readTextSize() === t.id;
                return (
                  <View key={t.id}>
                    {i > 0 && <View style={styles.lineFull} />}
                    <Pressable
                      accessibilityRole="radio"
                      aria-checked={on}
                      onPress={() => {
                        if (!on) setTextSize(t.id);
                      }}
                      style={({ pressed }) => [styles.choice, pressed && styles.pressed]}>
                      <Text style={[styles.rowLabel, on && { color: colors.primaryDark }]}>
                        {t.label}
                      </Text>
                      <View style={[styles.radio, on && styles.radioOn]}>
                        {on && <View style={styles.radioDot} />}
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </View>
            <Text style={styles.note}>
              Gjelder bare denne telefonen. Appen lastes inn på nytt når du bytter.
            </Text>
          </>
        )}
      </SubPage>
    );
  }
  if (page === 'kode') {
    return (
      <SubPage title="Gjenopprettingskode" onBack={back}>
        <RecoveryCode code={recoveryCode} />
      </SubPage>
    );
  }
  if (page === 'inviter') {
    return (
      <SubPage title="Inviter kolleger" onBack={back}>
        <InviteCard team={team} teamName={teamName} />
      </SubPage>
    );
  }
  if (page === 'info') {
    return (
      <SubPage title="Nyttig å vite" onBack={back}>
        <TeamInfoList team={team} myName={currentName} list={props.teamInfo ?? []} now={now} />
      </SubPage>
    );
  }
  if (page === 'oppgaver') {
    // Valgt 13. des: kortet på Hjem vises bare når det finnes oppgaver; her legges de inn.
    return (
      <SubPage title="Dagens oppgaver" onBack={back}>
        <DailyTasks
          team={team}
          uid={uid}
          name={currentName}
          today={workDayFor(now)}
          now={now}
          members={members}
          enabled
          editOnly
        />
      </SubPage>
    );
  }
  if (page === 'steder') {
    return (
      <SubPage title="Steder teamet har lagt til" onBack={back}>
        <PlacesCard team={team} places={customPlaces} />
      </SubPage>
    );
  }
  if (page === 'kolleger' && isAdmin) {
    return (
      <SubPage title="Kolleger" onBack={back}>
        <View style={styles.card}>
          <AdminMembers team={team} myUid={uid} members={members} now={now} />
        </View>
      </SubPage>
    );
  }
  if (page === 'moter' && isAdmin) {
    return (
      <SubPage title="Faste møter" onBack={back}>
        <MeetingsAdmin
          team={team}
          uid={uid}
          meetings={props.meetings ?? []}
          places={places}
          onAddPlace={props.onAddPlace ?? (async () => 'annet')}
        />
      </SubPage>
    );
  }
  if (page === 'innboks' && isAdmin) {
    return (
      <SubPage title="Tilbakemeldinger" onBack={back}>
        <View style={styles.card}>
          <AdminFeedback team={team} now={now} alwaysOpen />
        </View>
      </SubPage>
    );
  }
  if (page === 'tilbakemelding') {
    return (
      <SubPage title="Forslag eller feil?" onBack={back}>
        <View style={styles.card}>
          <FeedbackSection
            team={team}
            uid={uid}
            name={currentName}
            isAdmin={false}
            now={now}
            startOpen
          />
        </View>
      </SubPage>
    );
  }

  return (
    <View style={styles.page}>
      <Text style={styles.pageTitle} accessibilityRole="header">
        Meny
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${currentName}. Endre navn, farge og telefon.`}
        onPress={() => setPage('profil')}
        style={({ pressed }) => [styles.profile, pressed && styles.pressed]}>
        <Avatar uid={uid} name={currentName} color={myColor.hex} size={52} />
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName} numberOfLines={1}>
            {currentName}
          </Text>
          <Text style={styles.hint} numberOfLines={1}>
            {teamName}
            {currentPhone ? ` · ${formatPhone(currentPhone)}` : ''}
          </Text>
        </View>
        <Icon name="chevronRight" color={colors.link} size={20} />
      </Pressable>

      <Group title="Deg">
        <Row
          icon="user"
          color={GROUP.deg}
          label="Navn, farge og telefon"
          onPress={() => setPage('profil')}
        />
        <Row
          icon="bell"
          color={GROUP.deg}
          label="Varsler"
          sub="Låst skjerm og chatten"
          onPress={() => setPage('varsler')}
        />
        {themeChoiceAvailable && (
          <Row
            icon="contrast"
            color={GROUP.deg}
            label="Utseende"
            value={THEME_LABELS[theme]}
            sub="Lys, mørk og tekststørrelse"
            onPress={() => setPage('utseende')}
          />
        )}
        <Row
          icon="key"
          color={GROUP.deg}
          label="Gjenopprettingskode"
          value="Vis"
          onPress={() => setPage('kode')}
        />
      </Group>

      <Group title="Teamet">
        <Row
          icon="info"
          color={GROUP.team}
          label="Nyttig å vite"
          sub="Nøkler, utstyr og rutiner. Fint for nye."
          value={props.teamInfo?.length ? String(props.teamInfo.length) : undefined}
          onPress={() => setPage('info')}
        />
        <Row
          icon="check"
          color={GROUP.team}
          label="Dagens oppgaver"
          sub="Faste ting som skal gjøres, f.eks. vaske kjøkken."
          onPress={() => setPage('oppgaver')}
        />
        <Row
          icon="userPlus"
          color={GROUP.team}
          label="Inviter kolleger"
          onPress={() => setPage('inviter')}
        />
        {customPlaces.length > 0 && (
          <Row
            icon="pin"
            color={GROUP.team}
            label="Steder teamet har lagt til"
            value={String(customPlaces.length)}
            onPress={() => setPage('steder')}
          />
        )}
        {isAdmin && (
          <Row
            icon="people"
            color={GROUP.team}
            label="Kolleger"
            sub="Bare admin"
            value={String(Math.max(0, members.length - 1))}
            onPress={() => setPage('kolleger')}
          />
        )}
        {isAdmin && (
          <Row
            icon="calendar"
            color={GROUP.team}
            label="Faste møter"
            sub="Bare admin. Kommer i planen til alle."
            value={props.meetings?.length ? String(props.meetings.length) : undefined}
            onPress={() => setPage('moter')}
          />
        )}
        {isAdmin && (
          <Row
            icon="inbox"
            color={GROUP.team}
            label="Tilbakemeldinger"
            sub="Bare admin"
            badge={
              freshFeedback > 0
                ? `${freshFeedback} ${freshFeedback === 1 ? 'ny' : 'nye'}`
                : undefined
            }
            onPress={() => setPage('innboks')}
          />
        )}
      </Group>

      <Group title="Verktøy">
        {linksFor().map((link) => (
          <Row
            key={link.id}
            icon={link.icon}
            color={GROUP.verktoy}
            label={link.label}
            sub={link.sub}
            external
            // Ny fane (eller nettleservindu fra hjemskjerm-appen). Ingen data sendes.
            onPress={() => Linking.openURL(link.url)}
          />
        ))}
        <Row
          icon="feedback"
          color={GROUP.verktoy}
          label="Forslag eller feil?"
          onPress={() => setPage('tilbakemelding')}
        />
      </Group>

      <LeaveTeam uid={uid} team={team} onLeft={onLeft} />

      <Text style={styles.uid} selectable>
        Bruker-ID: {uid}
      </Text>
      <Text style={styles.uid}>
        Musikk i påskeegget: {AUDIO_CREDITS.map((c) => c.text).join(' · ')}. Fra Wikimedia Commons.
      </Text>
    </View>
  );
}

/** Overskrift utenfor kortet, og et hvitt kort med rader og skillelinjer. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  // toArray flater ut lister (f.eks. lenkene fra config) og fjerner tomme rader.
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.groupCard}>
        {rows.map((r, i) => (
          <View key={i}>
            {i > 0 && <View style={styles.line} />}
            {r}
          </View>
        ))}
      </View>
    </View>
  );
}

function Row({
  icon,
  color,
  label,
  sub,
  value,
  badge,
  external,
  onPress,
}: {
  icon: IconName;
  color: { fg: string; bg: string };
  label: string;
  sub?: string;
  value?: string;
  badge?: string;
  external?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={[label, sub, value, badge].filter(Boolean).join('. ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={[styles.iconCircle, { backgroundColor: color.bg }]}>
        <Icon name={icon} color={color.fg} size={20} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub && <Text style={styles.rowSub}>{sub}</Text>}
      </View>
      {value && <Text style={styles.rowValue}>{value}</Text>}
      {badge && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
      <Icon name={external ? 'external' : 'chevronRight'} color={colors.link} size={18} />
    </Pressable>
  );
}

/** Egen liten side: tilbake til Meny øverst, så tittel og innhold. */
function SubPage({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.page}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tilbake til Meny"
        onPress={onBack}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <ChevronLeft color={colors.link} size={20} />
        <Text style={styles.backText}>Meny</Text>
      </Pressable>
      <Text style={styles.pageTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/**
 * Egen farge på rundingen (Rikard 10. des). Lagres med en gang man trykker (én skriving per trykk),
 * så kollegaene ser den i lista og i chatten.
 */
/**
 * Profilbilde (Rikard 12. des: «noe av poenget er at alle skal se bildet»). Telefonen lar deg ta
 * bilde eller velge et du har. Appen lagrer bare et lite utsnitt (ca. 10 KB).
 */
function PhotoPicker({
  team,
  uid,
  name,
  color,
}: {
  team: string;
  uid: string;
  name: string;
  color: string;
}) {
  const photo = usePhoto(uid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function choose() {
    setError(null);
    setBusy(true);
    try {
      const img = await pickPhoto();
      if (img) await setMyPhoto(team, uid, img);
    } catch {
      setError('Kunne ikke lagre bildet. Prøv et annet bilde, eller sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setError(null);
    try {
      await removePhoto(team, uid);
    } catch {
      setError('Kunne ikke fjerne bildet. Sjekk at du er på nett.');
    }
  }
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Bildet ditt</Text>
      <View style={styles.photoRow}>
        <Avatar uid={uid} name={name} color={color} size={88} />
        <View style={styles.flex1}>
          <BigButton
            title={photo ? 'Bytt bilde' : 'Ta bilde'}
            variant="secondary"
            busy={busy}
            onPress={choose}
          />
          {photo && (
            <Pressable
              accessibilityRole="button"
              onPress={remove}
              style={({ pressed }) => [styles.photoRemove, pressed && styles.pressed]}>
              <Text style={styles.photoRemoveText}>Fjern bildet</Text>
            </Pressable>
          )}
        </View>
      </View>
      <Text style={styles.hint}>
        Alle i teamet ser bildet i rundingen din. Ta bilde av ansiktet ditt, uten pasienter eller
        pasientpapirer i bakgrunnen.
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

function ColorPicker({ team, uid, current }: { team: string; uid: string; current?: string }) {
  const [picked, setPicked] = useState(personColorId(uid, current));
  const [error, setError] = useState<string | null>(null);
  async function pick(id: (typeof PERSON_COLOR_IDS)[number]) {
    if (id === picked) return;
    const before = picked;
    setPicked(id);
    setError(null);
    try {
      await setMyColor(team, uid, id);
    } catch {
      setPicked(before);
      setError('Kunne ikke lagre. Sjekk at du er på nett.');
    }
  }
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle} nativeID="farge-label">
        Fargen din
      </Text>
      <View style={styles.swatches} accessibilityRole="radiogroup" aria-labelledby="farge-label">
        {PERSON_COLOR_IDS.map((id) => {
          const on = id === picked;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={PERSON_COLORS[id].label}
              onPress={() => pick(id)}
              style={({ pressed }) => [
                styles.swatchRing,
                on && { borderColor: colors.text },
                pressed && styles.pressed,
              ]}>
              <View style={[styles.swatch, { backgroundColor: PERSON_COLORS[id].hex }]}>
                {on && <Icon name="check" color="#FFFFFF" size={22} strokeWidth={3} />}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>
        {PERSON_COLORS[picked].label}. Kollegaene ser fargen på rundingen din. Ringen rundt viser
        statusen.
      </Text>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/** Navn og telefon i ett skjema med én «Lagre». */
function ProfileForm({
  team,
  uid,
  currentName,
  currentPhone,
  otherNames,
}: {
  team: string;
  uid: string;
  currentName: string;
  currentPhone?: string;
  /** Navnene til de andre i teamet, så ingen tar en annens navn (gjennomgang 10. des). */
  otherNames: string[];
}) {
  const [name, setName] = useState(currentName);
  const [phone, setPhone] = useState(currentPhone ? formatPhone(currentPhone) : '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nameChanged = name.trim().length > 0 && name.trim() !== currentName;
  const phoneClean = cleanPhone(phone);
  const phoneChanged = phoneClean !== (currentPhone ?? '');
  const phoneOk = phoneClean === '' || isValidPhone(phoneClean);

  async function save() {
    setMessage(null);
    setError(null);
    if (!phoneOk) {
      setError('Skriv et telefonnummer med 8 til 15 siffer.');
      return;
    }
    if (!nameChanged && !phoneChanged) {
      setMessage('Ingen endringer å lagre.');
      return;
    }
    if (nameChanged && looksLikeIdNumber(name)) {
      setError(ID_NUMBER_MESSAGE);
      return;
    }
    if (nameChanged && sameNameTaken(name, otherNames)) {
      setError(
        'En annen i teamet heter det samme. Legg til forbokstav i etternavnet, f.eks. «Kari N».',
      );
      return;
    }
    setBusy(true);
    try {
      if (nameChanged) await renameMe(team, uid, name);
      if (phoneChanged) await setMyPhone(team, uid, phoneClean);
      setMessage('Lagret.');
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.cardTitle} nativeID="navn-label">
          Navnet ditt
        </Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          maxLength={MAX_NAME_LENGTH}
          autoCorrect={false}
          autoComplete="off"
          accessibilityLabel="Navnet ditt"
        />
        <Text style={styles.hint}>Ikke skriv pasientinformasjon.</Text>
        <Text style={[styles.cardTitle, { marginTop: 8 }]}>
          Telefonnummer <Text style={styles.optional}>(frivillig)</Text>
        </Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="f.eks. 912 34 567"
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
          accessibilityLabel="Telefonnummer, frivillig"
        />
        <Text style={styles.hint}>
          Bare teamet ser det, og kan trykke «Ring» ved navnet ditt. Tøm feltet for å fjerne det.
        </Text>
      </View>
      <BigButton title="Lagre" onPress={save} busy={busy} />
      {message && <Text style={styles.ok}>{message}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}
    </>
  );
}

/** Koden vises først etter et trykk (den kan brukes til å logge inn som deg). */
function RecoveryCode({ code }: { code?: string | null }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!code || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(formatRecoveryCode(code));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.hint}>
          Bytter du telefon, eller må du bli med på nytt? Trykk «Har du vært med før?» når du blir
          med, og skriv koden. Da får du tilbake alt: Min plan, meldinger og innstillinger.
        </Text>
        {shown ? (
          <View style={styles.codeBox}>
            <Text style={styles.code} selectable accessibilityLabel="Gjenopprettingskode">
              {code === undefined
                ? '…'
                : code === null
                  ? 'Kunne ikke hente koden'
                  : formatRecoveryCode(code)}
            </Text>
          </View>
        ) : (
          <BigButton title="Vis koden" onPress={() => setShown(true)} />
        )}
        {shown && code && (
          <BigButton
            title={copied ? 'Koden er kopiert' : 'Kopier koden'}
            variant="secondary"
            onPress={copy}
          />
        )}
      </View>
      <Text style={styles.note}>
        Ta skjermbilde eller skriv koden i Notater. Ikke del den: den som har koden, kan bruke appen
        som deg. Mister du den, kan admin se den.
      </Text>
    </>
  );
}

function InviteCard({ team, teamName }: { team: string; teamName: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  async function invite() {
    setMsg(null);
    try {
      const r = await shareInvite(team, teamName);
      if (r === 'kopiert') setMsg('Lenken er kopiert. Lim den inn i en SMS eller e-post.');
    } catch {
      setMsg(`Kunne ikke dele. Lenken er: https://hjelphand.web.app/?team=${team}`);
    }
  }
  return (
    <View style={styles.card}>
      <Text style={styles.hint}>
        Send lenken bare til teamet. Den som åpner den, skriver bare navnet sitt.
      </Text>
      <BigButton title="Del invitasjonslenke" onPress={invite} />
      {msg && <Text style={styles.hint}>{msg}</Text>}
    </View>
  );
}

function PlacesCard({ team, places }: { team: string; places: Place[] }) {
  const [error, setError] = useState<string | null>(null);
  /** Stedet som får nytt navn (Rikard 11. des: rette skrivefeil uten å fjerne). */
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function saveName() {
    if (!editing) return;
    const name = editing.name.trim().replace(/\s+/g, ' ');
    if (looksLikeIdNumber(name)) return setError(ID_NUMBER_MESSAGE);
    if (!isValidPlaceName(name))
      return setError('Bruk 2–20 tegn: bokstaver, tall, mellomrom, punktum eller bindestrek.');
    setBusy(true);
    try {
      await renamePlace(team, editing.id, name);
      setEditing(null);
      setError(null);
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <View style={styles.groupCard}>
        {places.length === 0 && (
          <Text style={[styles.hint, { padding: 16 }]}>Ingen egne steder.</Text>
        )}
        {places.map((p, i) => (
          <View key={p.id}>
            {i > 0 && <View style={styles.lineFull} />}
            {editing?.id === p.id ? (
              <View style={styles.placeEdit}>
                <TextInput
                  value={editing.name}
                  onChangeText={(name) => {
                    setEditing({ id: p.id, name });
                    setError(null);
                  }}
                  maxLength={MAX_PLACE_NAME}
                  autoFocus
                  autoCorrect={false}
                  style={styles.input}
                  accessibilityLabel={`Nytt navn på ${p.navn}`}
                  returnKeyType="done"
                  onSubmitEditing={saveName}
                />
                <Text style={styles.warn}>
                  Ikke skriv pasientinformasjon. Bare navn på rom eller sted.
                </Text>
                <BigButton title="Lagre endring" busy={busy} onPress={saveName} />
                <BigButton
                  title="Avbryt"
                  variant="secondary"
                  onPress={() => {
                    setEditing(null);
                    setError(null);
                  }}
                />
              </View>
            ) : (
              <View style={styles.placeRow}>
                <Text style={[styles.rowLabel, { flex: 1 }]}>{p.navn}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Endre ${p.navn}`}
                  onPress={() => {
                    setError(null);
                    setEditing({ id: p.id, name: p.navn });
                  }}
                  style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                  <Text style={styles.editText}>Endre</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Fjern ${p.navn}`}
                  onPress={() =>
                    removePlace(team, p.id).catch(() => setError('Kunne ikke fjerne stedet.'))
                  }
                  style={({ pressed }) => [styles.removeButton, pressed && styles.pressed]}>
                  <Text style={styles.removeText}>Fjern</Text>
                </Pressable>
              </View>
            )}
          </View>
        ))}
      </View>
      <Text style={styles.note}>Nye steder legges til med «+ Nytt sted» når du velger sted.</Text>
      {error && <Text style={styles.error}>{error}</Text>}
    </>
  );
}

function LeaveTeam({ uid, team, onLeft }: { uid: string; team: string; onLeft: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    setBusy(true);
    setError(null);
    try {
      await leaveTeam(uid, team);
      onLeft();
    } catch {
      setError('Kunne ikke forlate teamet. Sjekk at du er på nett.');
      setBusy(false);
    }
  }

  return (
    <View style={styles.groupCard}>
      {confirm ? (
        <View style={styles.confirm}>
          <Text style={styles.body}>
            Vil du forlate teamet? Dine data slettes, og du må bruke lenken for å bli med igjen.
          </Text>
          <BigButton title="Ja, forlat teamet" onPress={leave} busy={busy} />
          <BigButton title="Avbryt" variant="secondary" onPress={() => setConfirm(false)} />
          {error && <Text style={styles.error}>{error}</Text>}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setConfirm(true)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={[styles.iconCircle, { backgroundColor: colors.redBg }]}>
            <Icon name="leave" color={colors.danger} size={20} />
          </View>
          <Text style={[styles.rowLabel, { color: colors.danger }]}>Forlat teamet</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 12 },
  pageTitle: { ...font.display, color: colors.text },
  pressed: { opacity: 0.7 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
    marginBottom: 4,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  flex1: { flex: 1 },
  photoRemove: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  photoRemoveText: { ...font.small, fontWeight: '700', color: colors.danger },
  swatchRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: { ...font.heading, color: colors.text },
  group: { gap: 8, marginTop: 4 },
  groupTitle: { ...font.heading, color: colors.text, paddingHorizontal: 4 },
  groupCard: { borderRadius: radius.lg, backgroundColor: colors.card, paddingVertical: 4 },
  line: { height: 1, backgroundColor: colors.border, marginLeft: 64 },
  lineFull: { height: 1, backgroundColor: colors.border },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  rowLabel: { ...font.body, fontWeight: '700', color: colors.text, flexShrink: 1 },
  rowSub: { ...font.small, color: colors.muted },
  rowValue: { ...font.small, color: colors.muted },
  badge: {
    borderRadius: radius.pill,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  badgeText: { ...font.small, fontWeight: '700', color: colors.text },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 48,
    alignSelf: 'flex-start',
    paddingRight: 12,
  },
  backText: { ...font.body, fontWeight: '700', color: colors.link },
  card: { gap: 10, padding: 16, borderRadius: radius.lg, backgroundColor: colors.card },
  cardTitle: { ...font.body, fontWeight: '700', color: colors.text },
  optional: { ...font.body, color: colors.muted },
  body: { ...font.body, color: colors.text },
  hint: { ...font.small, color: colors.muted },
  note: { ...font.small, color: colors.muted, paddingHorizontal: 4 },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    ...font.body,
    backgroundColor: colors.card,
    color: colors.text,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  radioDot: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: colors.primary },
  codeBox: {
    borderRadius: radius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingVertical: 14,
    alignItems: 'center',
  },
  code: { ...font.display, letterSpacing: 3, color: colors.text },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    minHeight: 56,
  },
  removeButton: { minHeight: 48, minWidth: 72, alignItems: 'center', justifyContent: 'center' },
  removeText: { ...font.body, fontWeight: '700', color: colors.danger },
  editText: { ...font.body, fontWeight: '700', color: colors.link },
  placeEdit: { gap: 8, padding: 16 },
  warn: { ...font.small, fontWeight: '700', color: colors.danger },
  confirm: { gap: 10, padding: 14 },
  ok: { ...font.body, fontWeight: '600', color: colors.link },
  error: { ...font.body, color: colors.danger },
  uid: { ...font.label, color: colors.muted, textAlign: 'center', marginTop: 4 },
});
