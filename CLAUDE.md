# Hjelpe(h)ånd

Enkel app for ett team av fysioterapeuter på Ahus: vis om du er ledig eller opptatt,
hvor du er, be om hjelp med ett trykk og svar «Jeg kommer». Første versjon er en test.

Hele planen med byggesteg ligger i `docs/plan.md`.

## Planen er et utgangspunkt, ikke en fasit
- Alt under er dagens beste forslag. Det kan endres når vi lærer mer.
- Ser du en enklere, raskere eller bedre løsning: foreslå den kort, med fordeler og ulemper,
  og la Rikard velge. Foreslå gjerne nye funksjoner som gjør appen mer nyttig.
- Bygg ikke store ting Rikard ikke har sagt ja til, men små forbedringer som gjør appen
  raskere eller enklere å bruke kan du bare gjøre og nevne etterpå.
- Når en beslutning endres, oppdater denne filen og `docs/plan.md` så de stemmer.

## Om eieren
- Rikard er fysioterapeut, ikke utvikler. Forklar på enkel norsk hva du gjør og hva han skal teste.
- Svar og skriv all tekst i appen på norsk bokmål.
- Gi alltid konkrete testinstrukser til slutt (hva han trykker på i Expo Go eller nettleseren).

## Faste rammer (endres bare hvis Rikard ber om det)
- ENKELT OG RASKT: færrest mulig trykk, store knapper.
- ALDRI pasientinformasjon. Hvert fritekstfelt viser «Ikke skriv pasientinformasjon».
- Gratis: Firebase Spark-plan. Ingen betalte tjenester. (Spark har ikke Cloud Functions
  eller planlagte jobber.)
- Må virke i Expo Go (Android og iPhone) og på nett (react-native-web). Unngå native moduler
  som krever egen bygg, til vi bestemmer oss for å lage egen Android-versjon (push).

## Teknologi (forslag)
- Expo (nyeste SDK som Expo Go støtter), TypeScript, Expo Router.
- Firebase JS SDK (modulær, `firebase`-pakken): Auth (anonym) + Firestore.
- Innloggingen må huskes mellom økter (AsyncStorage på mobil). Sjekk gjeldende
  Firebase- og Expo-dokumentasjon for riktig oppsett, ikke gjett.
- Firebase-konfig i `.env` som `EXPO_PUBLIC_FIREBASE_*`. `.env` skal ikke i Git; lag `.env.example`.
- Bruk Expo-tillegget og Firebase-tillegget (MCP) når du trenger dokumentasjon eller
  skal gjøre noe i Firebase-prosjektet.

## Datamodell (Firestore, startpunkt)
- `teams/{teamCode}`: `{ name }`. Opprettes manuelt. Kan leses med get, aldri listes.
- `teams/{teamCode}/members/{uid}`: `{ displayName, status, place, note, updatedAt, workDay }`
  - status: `ledig` | `opptatt` | `pause` | `ikke_pa_jobb`
  - note maks 40 tegn, displayName maks 30 tegn
- `teams/{teamCode}/requests/{id}`:
  `{ fromUid, fromName, place, note, createdAt, workDay, state, acceptedByUid, acceptedByName, acceptedAt }`
  - state: `open` | `accepted` | `closed`; note maks 80 tegn

## Arbeidsdag og nattlig nullstilling
- `workDay` = datoen (YYYY-MM-DD) i Europe/Oslo for tidspunktet nå minus 3 timer.
  Dagen skifter altså kl. 03.00 norsk tid.
- Medlem med annen `workDay` enn dagens vises som Ikke på jobb.
- Forespørsler med annen `workDay` enn dagens vises ikke.
- Når appen starter og egen `workDay` er gammel: skriv status `ikke_pa_jobb` og ny `workDay`.
- All logikk for arbeidsdag ligger i én fil (`src/lib/workDay.ts`) med enhetstester.

## Hjelpeforespørsler
- Alle på jobb ser åpne forespørsler. Varsel (lyd + vibrasjon + banner) bare til dem med
  status Ledig, og også når man bytter til Ledig mens en forespørsel er åpen.
- «Jeg kommer» kjøres som Firestore-transaksjon: bare fra `open` til `accepted`.
- Den som spurte får banner + vibrasjon når noen svarer, og kan «Avslutte» (`closed`) når som helst.
- Ingen automatisk lukking utover nattlig nullstilling.
- Ikke varsle deg selv om egen forespørsel.

## Sikkerhetsregler (firestore.rules)
- Alt krever innlogging (anonym).
- `teams/{teamCode}`: kun `get`, ikke `list`, ingen skriving fra appen.
- Medlem: kan opprette og endre bare sitt eget dokument (`uid == request.auth.uid`), og bare
  hvis teamet finnes. Lesing av teamets data krever at eget medlemsdokument finnes.
- Valider felt og lengder i reglene (status-verdier, maks tegn).
- Forespørsel: opprettes av medlem med `fromUid == auth.uid`, state `open`. Andre kan bare
  endre `open` -> `accepted` med eget uid. Avsender kan sette `closed`.
- Reglene ligger i `firestore.rules` i repoet og deployes med Firebase-tillegget eller CLI.

## Steder
- Liste i `src/config/places.ts`, enkel å redigere (Rikard legger til og fjerner selv):
  Treningssal, Sengepost, Intensiv, Poliklinikk, Kontor, Møterom, Lunsj, Annet.

## Design
- Store trykkflater (minst 48 px), tydelige farger: Ledig grønn, Opptatt rød, Pause gul,
  Ikke på jobb grå. Tekst i tillegg til farge (fargeblinde).
- Fungerer i stående format på telefon og smalt vindu i nettleser.

## Arbeidsmåte
- Ett steg om gangen, så Rikard kan teste mellom hvert.
- Etter hvert steg: kjør typesjekk og tester, forklar hvordan Rikard tester, og commit + push
  til GitHub med en kort norsk melding.
