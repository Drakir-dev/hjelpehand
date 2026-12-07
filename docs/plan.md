# Hjelpe(h)ånd – plan og byggeprompter

Kopi av plandokumentet fra 7. desember 2026. Planen er et utgangspunkt, ikke låst:
endre den når dere lærer noe nytt, og hold `CLAUDE.md` i takt.

## Kort om appen

Hjelpe(h)ånd lar fysioterapeutene i ett team på Ahus se hvem som er ledig, hvor de er, be om
hjelp med ett trykk og svare «Jeg kommer». Første versjon er en enkel test over cirka to uker
med ett helt team (5 til 15 personer), og målet er å finne ut om teamet faktisk bruker den.

| Tema | Valg |
|---|---|
| Plattform | Expo (React Native). Én kodebase for Android, iPhone og nett. |
| Telefoner | Private telefoner med Expo Go. Nettversjonen (lenke) for dem som ikke vil installere noe. |
| Database | Firebase gratisplan (Spark). Ingen betaling, ingen Cloud Functions. |
| Innlogging | Felles teamkode + fritt valgt visningsnavn. Ingen passord eller e-post. |
| Statuser | Ledig, Opptatt, Pause, Ikke på jobb |
| Hva man gjør | Status + sted fra liste + kort fritekst. Ingen egne aktivitetsvalg. |
| Steder | Treningssal, Sengepost, Intensiv, Poliklinikk, Kontor, Møterom, Lunsj, Annet. Ligger i én fil som er lett å endre. |
| Be om hjelp | Ett trykk + valgfri kort tekst. |
| Hvem ser forespørselen | Alle som er på jobb ser den i listen. Varsel går til dem som er Ledig, og til den som blir Ledig mens forespørselen står åpen. |
| Svar | Første «Jeg kommer» lukker forespørselen, og den som spurte får beskjed. |
| Ubesvart forespørsel | Står til den som spurte avslutter den. Ryddes uansett ved nattlig nullstilling. |
| Varsler i første test | Lyd, vibrasjon og banner når appen er åpen. Ekte push på Android kommer som eget steg senere. |
| Nullstilling | Alle settes til Ikke på jobb kl. 03.00 hver natt. |
| Pasientinfo | Aldri. Appen sier det tydelig ved hvert tekstfelt. |
| Kode | Privat repo på GitHub (dette repoet). |
| Personvern | Ikke avklart med leder eller IKT (Rikards valg). Appen lagrer så lite som mulig, se Sikkerhet og personvern. |

## Dette gjør du selv før du starter

Alt her er gratis og tar rundt én time.

- [ ] Installer Node.js (LTS-versjonen) og Git på maskinen, hvis du ikke har det fra ønskelisteappen.
- [x] Lag et privat repo på GitHub med navnet `hjelpehand` (gjort).
- [ ] Lag et Firebase-prosjekt på [console.firebase.google.com](https://console.firebase.google.com) med navnet `hjelpehand`. Velg nei til Google Analytics.
- [ ] I Firebase: åpne Firestore Database, trykk Opprett, velg plassering i Europa (`eur3` eller `europe-west1`) og start i produksjonsmodus. Plasseringen kan ikke endres senere.
- [ ] I Firebase: åpne Authentication, trykk Kom i gang, og slå på «Anonym» innlogging.
- [ ] Installer Expo Go fra App Store eller Google Play på din egen telefon.
- [ ] Lag en gratis konto på [expo.dev](https://expo.dev). Den trengs først i push-steget, men det er greit å ha.
- [ ] Bestem teamkoden. Bruk noe som er vanskelig å gjette. Den deles bare muntlig eller på oppslag internt, og skal ikke inn i repoet.

### Tillegg i Claude Code

Installer disse to i Claude Code før første byggesteg, og start Claude Code på nytt etterpå.

| Tillegg | Kommando | Hva det gir |
|---|---|---|
| Expo | `/plugin install expo@claude-plugins-official` | Expo sine egne skills og dokumentasjon, så Claude bruker riktig og oppdatert Expo-kode. |
| Firebase | `/plugin install firebase@claude-plugins-official` | Lar Claude lese og sette opp Firebase-prosjektet, sikkerhetsregler og hosting. |

Kilder: [Expo Skills](https://docs.expo.dev/skills/), [Firebase MCP server](https://firebase.google.com/docs/ai-assistance/mcp-server).
Hvis Firebase-kommandoen ikke virker, bruk `claude plugin install firebase@firebase` som Firebase selv oppgir.

### Slik jobber du med promptene

1. Klon dette repoet og åpne Claude Code i mappen.
2. Lim inn én prompt om gangen, i rekkefølge.
3. Test det Claude har laget på telefonen før du går videre.
4. Be Claude lagre og laste opp til GitHub når steget virker (det står i hver prompt).
5. Hvis noe ikke virker: beskriv hva du ser, gjerne med skjermbilde, og be Claude fikse det før neste steg.

Promptene er forslag. Endre dem gjerne, hopp over eller legg til steg.

## Slik virker appen

Appen har bare tre skjermer, og det meste skjer på hovedskjermen med ett trykk.

### Skjermer

1. **Velkommen** (bare første gang): skriv teamkode og visningsnavn, trykk «Bli med». Teksten «Skriv aldri pasientinformasjon i appen» står tydelig her.
2. **Hovedskjerm**, ovenfra og ned:
   - Din status som fire store fargede knapper: Ledig (grønn), Opptatt (rød), Pause (gul), Ikke på jobb (grå).
   - Sted som rad med knapper, og et kort fritekstfelt (maks 40 tegn) med påminnelse om ingen pasientinfo.
   - Stor knapp «Be om hjelp».
   - «Trenger hjelp nå»: åpne forespørsler med navn, sted, tekst, hvor lenge siden, og knappen «Jeg kommer».
   - Kollegaer: alle på jobb, sortert Ledig først, med fargeprikk, sted, fritekst og «oppdatert for 5 min siden».
3. **Be om hjelp** (lite vindu): valgfri kort tekst (maks 80 tegn) og «Send». Etterpå ser du din egen forespørsel øverst med knappen «Avslutt».

En liten innstillingsknapp lar deg endre navn eller forlate teamet.

### Hjelpeforespørsel fra start til slutt

1. Kari trykker «Be om hjelp» og skriver «trenger en til forflytning».
2. Alle på jobb ser forespørselen i listen. De som er Ledig får i tillegg lyd, vibrasjon og banner hvis appen er åpen.
3. Hvis Ola setter seg til Ledig mens forespørselen står åpen, får han varselet da.
4. Ola trykker «Jeg kommer». Forespørselen lukkes for alle, og Kari får banner og vibrasjon: «Ola kommer».
5. Svarer ingen, står den til Kari trykker «Avslutt», eller til nullstillingen kl. 03.00.
6. Trykker to personer samtidig, vinner den første. Den andre får beskjed om at noen allerede kommer.

### Nattlig nullstilling uten server

Gratisplanen i Firebase har ikke planlagte jobber, så nullstillingen gjøres av appen selv. Hver
status og hver forespørsel får en «arbeidsdag», der dagen skifter kl. 03.00 norsk tid. Appen viser
alle med gammel arbeidsdag som Ikke på jobb, og skjuler forespørsler fra en tidligere arbeidsdag.
Når du åpner appen neste morgen, settes din egen status også til Ikke på jobb i databasen.
Resultatet blir det samme som en nullstilling kl. 03.00, uten at noe må kjøre om natten.

### Varsler

I første test lytter appen live på databasen mens den er åpen. Kommer en ny forespørsel og du er
Ledig, spiller appen en lyd, vibrerer og viser et banner. Det virker i Expo Go og i nettleseren,
men ikke når telefonen er låst eller appen er lukket. Be teamet ha appen åpen i testperioden.

Ekte push på låst skjerm er et eget steg senere (steg 9). Det krever en egen Android-testversjon
bygget med EAS (gratis). På iPhone krever det betalt Apple-utviklerkonto, så der blir det som før.

### Data som lagres

Firebase lagrer bare dette, alt under teamkoden:

| Hva | Innhold |
|---|---|
| Team | Navn på teamet |
| Medlem | Visningsnavn, status, sted, fritekst, tidspunkt, arbeidsdag |
| Forespørsel | Hvem som spurte, sted, tekst, tidspunkt, om noen kommer og hvem |

Ingen e-post, telefonnummer eller posisjon fra GPS. Innloggingen er anonym: Firebase gir hver
telefon en tilfeldig ID.

### Sikkerhet og personvern

- Sikkerhetsreglene i Firebase gjør at bare de som har skrevet riktig teamkode kan lese teamets data.
- Hver person kan bare endre sin egen status. «Jeg kommer» kan bare settes på en åpen forespørsel, og bare én gang.
- Fritekst er kort (40 og 80 tegn), og hvert tekstfelt minner om at pasientinformasjon ikke skal skrives.
- Data ligger i Europa. Gamle forespørsler kan slettes etter testen.
- Teamkoden er det eneste «passordet». Lekker den, bytter du den i Firebase og gir teamet en ny.

### Gratisgrenser

Gratisplanen tillater 50 000 lesinger og 20 000 skrivinger per dag. Et team på 15 bruker typisk
noen tusen lesinger per dag, så det er god margin. Hosting av nettversjonen er også gratis.

## Byggeprompter

Ni steg, der steg 1 til 8 gir en ferdig testversjon og steg 9 er push senere. Lim inn én prompt
om gangen i Claude Code, og test før du går videre. Start gjerne en ny økt per steg (`/clear`),
siden CLAUDE.md gir Claude konteksten.

### Steg 1: Opprett prosjektet

Klon repoet, åpne Claude Code i mappen og lim inn:

```text
Vi skal bygge appen Hjelpe(h)ånd. Les CLAUDE.md og docs/plan.md først.

1. Opprett et nytt Expo-prosjekt med TypeScript og Expo Router i denne mappen
   (bruk create-expo-app med standardmalen, ikke-interaktivt). Behold CLAUDE.md, README.md,
   .gitignore og docs/ som de er. Fjern eksempelinnholdet fra malen.
2. Lag mappene src/lib og src/config, og src/config/places.ts med stedslisten.
3. Commit og push til GitHub.
4. Start appen og forklar meg hvordan jeg åpner den i Expo Go på telefonen og i nettleseren.

Ikke bygg noen funksjoner ennå. Bare en startside med teksten «Hjelpe(h)ånd».
```

**Test:** Du ser «Hjelpe(h)ånd» på telefonen i Expo Go og i nettleseren.

### Steg 2: Koble til Firebase

```text
Koble appen til Firebase-prosjektet mitt «hjelpehand». Bruk Firebase-tillegget til å
registrere en web-app i prosjektet og hente konfigurasjonen.

1. Legg konfigurasjonen i .env som EXPO_PUBLIC_FIREBASE_*, lag .env.example, og sørg for
   at .env er i .gitignore.
2. Lag src/lib/firebase.ts som starter Firebase, anonym innlogging og Firestore. Innloggingen
   skal huskes når appen lukkes, både på mobil og nett. Sjekk gjeldende dokumentasjon for
   riktig oppsett med Expo.
3. Vis midlertidig på startsiden «Innlogget: ja» og de første tegnene i bruker-ID-en.
4. Kjør typesjekk, forklar hvordan jeg tester, commit og push.
```

**Test:** Startsiden viser «Innlogget: ja». Lukk og åpne appen: ID-en skal være den samme.

### Steg 3: Velkommen-skjerm, team og sikkerhetsregler

```text
Lag Velkommen-skjermen og teamoppsettet slik CLAUDE.md beskriver.

1. Opprett team-dokumentet teams/[MIN TEAMKODE] med name «Fysio Ahus» ved hjelp av
   Firebase-tillegget (eller forklar meg hvordan jeg gjør det i Firebase-konsollen).
2. Velkommen-skjerm: felt for teamkode og visningsnavn (maks 30 tegn), knapp «Bli med»,
   og tydelig tekst: «Skriv aldri pasientinformasjon i appen.»
3. Feil teamkode gir en vennlig feilmelding. Riktig kode oppretter medlemsdokumentet
   (status ikke_pa_jobb) og husker teamkoden lokalt, så skjermen ikke vises igjen.
4. Skriv firestore.rules slik CLAUDE.md beskriver, og deploy dem. Forklar kort med
   enkle ord hva reglene stopper.
5. Kjør typesjekk, forklar hvordan jeg tester, commit og push.
```

**Test:** Feil kode gir feilmelding. Riktig kode tar deg videre. Lukk og åpne appen: du kommer rett inn.

### Steg 4: Hovedskjerm med status og kollegaer

```text
Lag hovedskjermen slik docs/plan.md og CLAUDE.md beskriver, men uten hjelpeforespørsler ennå.

1. Min status: fire store knapper (Ledig grønn, Opptatt rød, Pause gul, Ikke på jobb grå).
   Ett trykk lagrer.
2. Sted: rad med knapper fra src/config/places.ts, ett trykk lagrer.
3. Fritekst (maks 40 tegn) med hjelpeteksten «Ikke skriv pasientinformasjon». Lagres når
   jeg er ferdig med å skrive, ikke for hvert tegn.
4. Kollegaliste som oppdateres live: alle som ikke er Ikke på jobb, sortert Ledig, Pause,
   Opptatt. Vis farge, status i tekst, navn, sted, fritekst og «for X min siden».
5. Liten innstillingsknapp: endre navn, eller forlat teamet (sletter mitt medlemsdokument).
6. Lagre workDay på hver endring (se CLAUDE.md), men selve nullstillingen kommer i neste steg.
7. Kjør typesjekk, forklar hvordan jeg tester med to enheter, commit og push.
```

**Test:** Åpne appen på telefonen og i et inkognitovindu i nettleseren (to ulike brukere). Endre status på den ene og se at den andre oppdateres i løpet av et sekund.

### Steg 5: Nattlig nullstilling

```text
Lag arbeidsdag-logikken og den nattlige nullstillingen slik CLAUDE.md beskriver.

1. src/lib/workDay.ts med en funksjon som gir arbeidsdag (YYYY-MM-DD) for et tidspunkt,
   der dagen skifter kl. 03.00 Europe/Oslo. Husk sommertid og vintertid.
2. Enhetstester for: 02.59 og 03.00, midnatt, og overgang til og fra sommertid.
3. Kollegaer med gammel workDay vises ikke i listen (de er Ikke på jobb).
4. Når appen starter eller kommer tilbake i forgrunnen og min workDay er gammel: sett min
   status til ikke_pa_jobb og oppdater workDay.
5. Kjør tester og typesjekk, forklar enkelt hvordan jeg kan teste dette uten å vente til
   natten, commit og push.
```

**Test:** Følg Claudes forklaring. Testene skal være grønne.

### Steg 6: Be om hjelp og «Jeg kommer»

```text
Lag hjelpeforespørsler slik docs/plan.md og CLAUDE.md beskriver.

1. Stor knapp «Be om hjelp» åpner et lite vindu med valgfri tekst (maks 80 tegn,
   hjelpetekst om pasientinfo) og «Send». Mitt sted følger med automatisk.
2. Seksjonen «Trenger hjelp nå» øverst på hovedskjermen: åpne forespørsler fra dagens
   arbeidsdag, med navn, sted, tekst, tid siden, og knappen «Jeg kommer».
3. «Jeg kommer» som Firestore-transaksjon. Kom noen først, vis «Noen kommer allerede».
4. Min egen forespørsel vises øverst med knappen «Avslutt». Når noen svarer, får jeg
   banner, lyd og vibrasjon: «[Navn] kommer».
5. Varsel i åpen app: er jeg Ledig og en ny forespørsel kommer, spill lyd, vibrer og vis
   banner. Bytter jeg til Ledig mens det finnes åpne forespørsler, får jeg varsel da.
   Ikke varsle om min egen. Bruk bare pakker som virker i Expo Go og på nett.
6. Hvis ingen er Ledig når jeg sender: vis «Ingen er ledig akkurat nå, men alle på jobb
   ser forespørselen».
7. Oppdater firestore.rules for forespørsler og deploy dem.
8. Kjør typesjekk og tester, forklar hvordan jeg tester med to enheter, commit og push.
```

**Test:** Med to enheter: send forespørsel fra den ene, se varsel på den andre (som er Ledig), trykk «Jeg kommer», og se beskjeden på den første.

### Steg 7: Pynt og sikkerhetssjekk

```text
Gå gjennom hele appen før teamet skal teste.

1. Gjør den rask og enkel: kan noe gjøres med færre trykk? Er knappene store nok?
2. Tomme tilstander: «Ingen kollegaer på jobb ennå», «Ingen trenger hjelp nå».
3. Hva skjer uten nett? Vis en tydelig melding og prøv igjen automatisk.
4. Sjekk at fargene har tekst i tillegg, og at alt virker i smalt nettleservindu.
5. Gå gjennom firestore.rules: kan noen lese uten teamkode, endre andres status, eller
   «ta over» en forespørsel som allerede er besvart? Test reglene og rett hullene.
6. Sjekk at det ikke finnes hemmeligheter i repoet.
7. Foreslå gjerne forbedringer eller nye funksjoner du mener teamet vil ha nytte av.
8. Gi meg en kort liste over hva du endret, commit og push.
```

### Steg 8: Nettversjon med lenke

```text
Publiser nettversjonen på Firebase Hosting (gratis) så teamet kan bruke en vanlig lenke.

1. Bygg nettversjonen med Expo (web-eksport) og sett opp Firebase Hosting i prosjektet.
2. Deploy med Firebase-tillegget eller CLI, og gi meg lenken.
3. Lag en kort fil OPPDATERING.md med stegene jeg følger for å publisere på nytt.
4. Commit og push.
```

**Test:** Åpne lenken på en annen telefon og bli med i teamet.

For Expo Go-brukerne: Expo Go åpner appen fra din maskin så lenge `npx expo start` kjører. For at
teamet skal kunne åpne den hele dagen uten din maskin, be Claude publisere med EAS Update til
Expo-kontoen din, eller la teamet bruke nettlenken. Nettlenken er enklest for testen.

### Steg 9 (senere): Ekte push på Android

Gjør dette bare hvis teamet savner varsel på låst skjerm etter testen.

```text
Legg til ekte push-varsler på Android, uten betalte tjenester og uten Cloud Functions.

1. Bruk expo-notifications og lag en Android-testversjon (APK) med EAS Build gratisplan.
2. Lagre hver persons Expo push-token i medlemsdokumentet.
3. Når jeg sender en hjelpeforespørsel, sender appen min push via Expo sin push-tjeneste
   til alle som er Ledig. Når noen svarer «Jeg kommer», får jeg push.
4. iPhone og nett beholder varsel i åpen app.
5. Forklar sikkerhetsrisikoen ved å sende push fra appen, og hvordan vi begrenser den.
6. Gi meg lenken til APK-en og en enkel installasjonsveiledning til teamet. Commit og push.
```

## Testperioden og åpne spørsmål

Testen varer to uker med ett team, og den regnes som vellykket hvis de fleste fortsatt bruker
appen i uke to.

### Før testen

1. Test selv med to enheter i minst én arbeidsdag.
2. Gi teamet teamkoden og nettlenken, og vis Expo Go til dem som vil bruke det.
3. Si tydelig: aldri pasientinformasjon, og ha appen åpen når du vil kunne få varsel.

### Slik måler dere om det virker

- Antall hjelpeforespørsler og hvor mange som fikk «Jeg kommer». Be Claude lage en enkel telling fra databasen etter testen.
- Tre spørsmål til teamet etter to uker: Brukte du appen? Fikk du hjelp raskere? Hva savnet du?

### Åpne spørsmål

- [ ] Hvilket team starter, og når?
- [ ] Er stedslisten riktig for teamet? Endres i `src/config/places.ts`.
- [ ] Hvem passer på teamkoden, og hvordan deles den?
- [ ] Trenger dere ekte push på låst skjerm (steg 9), eller holder varsel i åpen app?
- [ ] Skal leder eller personvernombud informeres hvis testen blir permanent?

### Idéliste (fyll på fritt)

- 
