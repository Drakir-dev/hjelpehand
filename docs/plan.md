# Hjelpe(h)ånd – plan og byggeprompter

Plandokument fra 7. desember 2026, oppdatert samme kveld etter en kritisk gjennomgang.
Planen er et utgangspunkt, ikke låst: endre den når dere lærer noe nytt, og hold `CLAUDE.md` og `docs/notater/` i takt (CLAUDE.md er kort; detaljene står i notatene).

## Kort om appen

Hjelpe(h)ånd lar fysioterapeutene i ett team på Ahus se hvem som er ledig, hvor de er, be om
hjelp med ett trykk og svare «Jeg kommer». Første versjon er en enkel test over cirka to uker
med ett helt team (5 til 15 personer), og målet er å finne ut om teamet faktisk bruker den.

| Tema | Valg |
|---|---|
| Plattform | Expo (React Native). Én kodebase for Android, iPhone og nett. |
| Slik får teamet appen | **Nettlenke** som legges på hjemskjermen («Legg til på Hjem-skjerm»). Ser ut og åpnes som en app. Android-APK kan komme senere. |
| Expo Go | Bare for Rikard mens appen bygges. Kollegaer kan ikke åpne den i Expo Go (Expo endret reglene i 2026). |
| iPhone-app | Egen iPhone-app krever betalt Apple-konto (ca. 1100 kr/år), så iPhone-brukerne bruker nettlenken. |
| Database | Firebase gratisplan (Spark). Ingen betaling, ingen Cloud Functions. |
| Innlogging | Invitasjonslenke med lang teamkode inni + fritt valgt visningsnavn. Kollegaer skriver bare navnet. Ingen passord eller e-post. |
| Statuser | Ledig, Opptatt, Pause, Ikke på jobb. Ikke oppdatert på 3 timer vises som «Usikker». |
| Hva man gjør | Status + sted fra liste. Ingen fritekst i første test. |
| Steder | Gymsal (het Treningssal), Sengepost, Intensiv, Poliklinikk, Kontor, Møterom, Lunsj, Annet (i én fil som er lett å endre). I tillegg kan alle i teamet legge til egne steder med «+ Nytt sted» og fjerne dem i ⚙ (valgt 8. des). |
| Be om hjelp | Ett trykk på en hurtigknapp: Forflytning, To-personsløft, Spørsmål eller Annet. |
| Hvem ser forespørselen | Alle som er på jobb ser den i listen. Varsel går til dem som er Ledig. |
| Svar | Første «Jeg kommer» lukker forespørselen, og den som spurte får beskjed. «Kommer om 5/10 min» gjør det samme med et kort svar. «💬 Svar» lar alle skrive et kort svar (maks 80 tegn) uten å love å komme (valgt 8. des). |
| Ubesvart forespørsel | Står til den som spurte avslutter den. Ryddes uansett ved nattlig nullstilling. |
| Varsler i første test | Lyd og banner når appen er åpen (vibrasjon på Android). «Test varsel»-knapp. Ekte push avgjøres etter minitesten. |
| Nullstilling | Alle settes til Ikke på jobb ved midnatt (endret fra 03.00 12. des 2026) hver natt. |
| Pasientinfo | Aldri. Ingen fritekstfelt der det kan skrives. |
| Kode | Privat repo på GitHub (dette repoet). |
| Personvern | Frivillig bruk, kallenavn er greit, minst mulig data, alt slettes etter testen. Ikke formelt avklart med leder eller IKT (Rikards valg); en kort e-post til leder anbefales. |

## Dette gjør du selv før du starter

Alt her er gratis og tar rundt én time.

- [ ] Installer Node.js (LTS-versjonen) og Git på maskinen, hvis du ikke har det fra ønskelisteappen.
- [x] Lag et privat repo på GitHub med navnet `hjelpehand` (gjort).
- [ ] Lag et Firebase-prosjekt på [console.firebase.google.com](https://console.firebase.google.com) med navnet `hjelpehand`. Velg nei til Google Analytics.
- [ ] I Firebase: åpne Firestore Database, trykk Opprett, velg plassering i Europa (`eur3` eller `europe-west1`) og start i produksjonsmodus. Plasseringen kan ikke endres senere.
- [ ] I Firebase: åpne Authentication, trykk Kom i gang, og slå på «Anonym» innlogging.
- [ ] Installer Expo Go fra App Store eller Google Play på **din egen** telefon, og logg inn i Expo Go med samme Expo-konto som du bruker på maskinen.
- [ ] Lag en gratis konto på [expo.dev](https://expo.dev). Den trengs for Expo Go og senere for en eventuell Android-APK.
- [ ] Bestem teamkoden. Den skal være lang og vanskelig å gjette, for eksempel tre ord og et tall: `bla-elg-trapp-47` (bruk bare a–z, tall og bindestrek). Del den muntlig eller på et internt oppslag der pasienter ikke ser den. Den skal ikke inn i repoet.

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

1. **Velkommen** (bare første gang): åpne invitasjonslenken, skriv navnet ditt og trykk «Bli med». (Uten lenke kan man skrive teamkoden selv.) Teksten «Skriv aldri pasientinformasjon i appen» står tydelig her, sammen med «Ikke bruk privat nettlesing» og en kort forklaring på hvordan man legger appen på hjemskjermen.
2. **Hovedskjerm**, ovenfra og ned:
   - Din status som fire store fargede knapper: Ledig (grønn), Opptatt (rød), Pause (gul), Ikke på jobb (grå).
   - Sted som rad med knapper.
   - Stor knapp «Be om hjelp».
   - «Trenger hjelp nå»: åpne forespørsler med navn, sted, type hjelp, hvor lenge siden, og knappen «Jeg kommer».
   - Kollegaer: alle på jobb, sortert Ledig først, med fargeprikk, status i tekst, sted og «oppdatert for 5 min siden». Ikke oppdatert på 3 timer: grå «Usikker». Nye i teamet merkes «Ny i dag».
3. **Be om hjelp** (lite vindu): fire store hurtigknapper (Forflytning, To-personsløft, Spørsmål, Annet). Ett trykk sender. Etterpå ser du din egen forespørsel øverst med knappen «Avslutt».

En liten innstillingsknapp lar deg endre navn, teste varsel eller forlate teamet (sletter dine data).

### Hjelpeforespørsel fra start til slutt

1. Kari trykker «Be om hjelp» og så «Forflytning».
2. Alle på jobb ser forespørselen i listen. De som er Ledig får i tillegg lyd og banner (og vibrasjon på Android) hvis appen er åpen.
3. Ola trykker «Jeg kommer». Forespørselen lukkes for alle, og Kari får banner og lyd: «Ola kommer».
4. Svarer ingen, står den til Kari trykker «Avslutt», eller til nullstillingen kl. 03.00.
5. Trykker to personer samtidig, vinner den første. Den andre får beskjed om at noen allerede kommer.

### Nattlig nullstilling uten server

Gratisplanen i Firebase har ikke planlagte jobber, så nullstillingen gjøres av appen selv. Hver
status og hver forespørsel får en «arbeidsdag», der dagen skifter kl. 03.00 norsk tid. Appen viser
alle med gammel arbeidsdag som Ikke på jobb, og skjuler forespørsler fra en tidligere arbeidsdag.
Når du åpner appen neste morgen, settes din egen status også til Ikke på jobb i databasen.
Resultatet blir det samme som en nullstilling kl. 03.00, uten at noe må kjøre om natten.

Glemmer noen å sette seg til Ikke på jobb når de går hjem, vises de som «Usikker» etter
3 timer uten oppdatering, og regnes ikke som Ledig.

### Varsler: det viktigste usikre punktet

I første versjon lytter appen live på databasen mens den er åpen. Kommer en ny forespørsel og du
er Ledig, spiller appen en lyd og viser et banner (og vibrerer på Android).

Begrensninger du må kjenne til:
- Ingenting skjer når skjermen er av eller appen er lukket. En telefon i lomma får altså ikke varsel.
- iPhone kan ikke vibrere fra en nettside.
- Lyd virker først etter at man har trykket et sted i appen etter at den ble åpnet.

Derfor kjører vi en **minitest** med 2–3 kollegaer i 2–3 dager (steg 8) før hele teamet starter.
Spørsmålet er: fikk du med deg forespørslene? Er svaret nei, legger vi til ekte varsler på låst
skjerm (steg 10) før hele teamet tar appen i bruk. Gratis alternativer:

| Alternativ | Fordel | Ulempe |
|---|---|---|
| Web push til hjemskjerm-appen | Virker på både iPhone (iOS 16.4 og nyere) og Android, samme app for alle. | Krever en liten gratis tjeneste som sender varslene (f.eks. Cloudflare Workers), fordi Firebase Spark ikke kan. |
| Android-APK med Expo push | Ekte Android-app, ingen ekstra tjeneste. | Hjelper ikke iPhone. |
| ntfy-appen | Enklest, virker på låst skjerm på begge, ingen server. | Meldingen går via en tredjepart (ntfy.sh), så den kan bare si «Noen trenger hjelp», uten navn. Alle må installere en ekstra app. |

### Data som lagres

Firebase lagrer bare dette, alt under teamkoden:

| Hva | Innhold |
|---|---|
| Team | Navn på teamet |
| Medlem | Visningsnavn, status, sted, tidspunkt, arbeidsdag, når du ble med |
| Forespørsel | Hvem som spurte, sted, type hjelp (fra fast liste), tidspunkt, om noen kommer og hvem, korte svar (frivillig, maks 80 tegn) |

Ingen fritekst, e-post, telefonnummer eller posisjon fra GPS. Innloggingen er anonym: Firebase
gir hver telefon eller nettleser en tilfeldig ID. Alle data slettes når testen er ferdig.

### Sikkerhet og personvern

- Sikkerhetsreglene i Firebase gjør at bare de som har fått riktig teamkode (via lenken) kan lese teamets data.
- Nettlenken er åpen for alle, så teamkoden er den eneste låsen. Derfor må den være lang. Lekker den, lager du et nytt team-dokument med ny kode og sender ny lenke. Lenken behandles som en nøkkel: del den bare med teamet.
- Hver person kan bare endre sitt eget medlemsdokument. «Jeg kommer» kan bare settes på en åpen forespørsel, bare én gang, og kan ikke endre noe annet i forespørselen.
- Reglene testes automatisk hver gang de endres.
- Ingen fritekst betyr at pasientinformasjon nesten ikke kan havne i appen ved et uhell.
- Data ligger i Europa.
- Bruk er frivillig. Rikard har valgt å ikke avklare formelt med leder eller IKT. Anbefaling: send en kort, uformell e-post til leder om at teamet tester et frivillig hjelpemiddel uten pasientinformasjon. Claude kan skrive utkastet.

### Gratisgrenser

Gratisplanen tillater 50 000 lesinger og 20 000 skrivinger per dag. Hver statusendring leses av
alle som har appen åpen, så et team på 15 bruker realistisk 10 000 til 25 000 lesinger per dag.
Det er innenfor, men ikke med stor margin.

Spark kan aldri sende regning. Går kvoten tom, stopper appen til kvoten nullstilles rundt
midnatt amerikansk vestkysttid, altså ca. kl. 09 norsk tid. Den største faren er en feil i koden
som skriver i en løkke. Se på forbruket i Firebase-konsollen (Firestore, Bruk) de første dagene.
Hosting av nettversjonen er også gratis.

### Teamchat (valgt 8. des)

💬 i toppen åpner en felles chat for teamet, også utenom arbeidstid. Øverst står «Borte denne
uka». Hurtigknapper for Syk (i dag eller i morgen), Fravær, Bytter vakt og Kommer sent gjør det meste uten
skriving. Meldinger blir liggende og kan søkes opp; fravær slettes når datoen er passert og er
tenkt som grunnlag for teamkalenderen. Detaljer i docs/notater/teamchat.md. Varsel på låst skjerm
om nye meldinger velges med 🔔 i chatten (standard: fravær og bytter alltid, resten bare på jobb).

Forbedret etter beste praksis fra Slack/WhatsApp/helseapper (9. des): reaksjoner 👍 ✅ ❤️ 😂 🙏
uten varsel (også på fravær), en «Nye meldinger»-linje der du slapp, og «Sender…» / «Venter på
nett…» / «Ikke sendt – prøv igjen». Deretter «Ordnet ✅» på vaktbytte og svar på en bestemt
melding (den som får svar, varsles).

### Teamkalender (valgt 8. des)

Erstatter teamets papirkalender og ligger inne i teamchatten (📅 øverst i chatten). Én uke om
gangen med felles arrangementer, hvem som er borte, kommer sent og bytter vakt. Alle kan legge inn
et arrangement med få trykk (hurtigvalg + klokkeslett og hvor lenge, eller hele dagen til og med
en dato), og teamet får beskjed i chatten. Det som
er over, slettes. Alle på jobb får påminnelse 15 min før et arrangement (også på låst
skjerm). Detaljer i docs/notater/teamchat.md.

### Tilbakemeldinger (9. des)

⚙ «Meny» har øverst «💬 Gi tilbakemelding»: velg 💡 Forslag eller 🐞 Noe virker ikke, skriv kort
(maks 300 tegn, «Ikke skriv pasientinformasjon», stopper fødselsnummer) og send. Bare admin
(Rikard) ser tilbakemeldingene bak én lukket rad «📥 Tilbakemeldinger · N nye», og kan merke dem
✓ Ferdig eller slette dem. Testbank står over.
Detaljer i docs/notater/personvern.md.

## Byggeprompter

Ti steg. Steg 1 til 9 gir en ferdig testversjon, og steg 10 (ekte varsler) gjøres bare hvis
minitesten viser at det trengs. Lim inn én prompt om gangen i Claude Code, og test før du går
videre. Start gjerne en ny økt per steg (`/clear`), siden CLAUDE.md gir Claude konteksten.

### Steg 1: Opprett prosjektet (ferdig)

Klon repoet, åpne Claude Code i mappen og lim inn:

```text
Vi skal bygge appen Hjelpe(h)ånd. Les CLAUDE.md og docs/plan.md først.

1. Opprett et nytt Expo-prosjekt med TypeScript og Expo Router i denne mappen
   (bruk create-expo-app med standardmalen, ikke-interaktivt). Behold CLAUDE.md, README.md,
   .gitignore og docs/ som de er. Fjern eksempelinnholdet fra malen.
2. Lag mappene src/lib og src/config, og src/config/places.ts med stedslisten.
3. Commit og push til GitHub.
4. Start appen og forklar meg hvordan jeg åpner den i Expo Go på telefonen (jeg er logget
   inn med samme Expo-konto) og i nettleseren.

Ikke bygg noen funksjoner ennå. Bare en startside med teksten «Hjelpe(h)ånd».
```

**Test:** Du ser «Hjelpe(h)ånd» på telefonen i Expo Go og i nettleseren.

### Steg 2: Koble til Firebase (ferdig)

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

### Steg 3: Velkommen-skjerm, team og sikkerhetsregler med tester (ferdig)

Gjort 8. des med invitasjonslenke (`?team=<kode>`) i stedet for å skrive koden.

```text
Lag Velkommen-skjermen og teamoppsettet slik CLAUDE.md beskriver.

1. Opprett team-dokumentet teams/[MIN TEAMKODE] med name «Fysio Ahus» ved hjelp av
   Firebase-tillegget (eller forklar meg hvordan jeg gjør det i Firebase-konsollen).
2. Velkommen-skjerm: felt for teamkode og visningsnavn (maks 30 tegn), knapp «Bli med»,
   og tydelig tekst: «Skriv aldri pasientinformasjon i appen.» og «Ikke bruk privat nettlesing.»
3. Feil teamkode gir en vennlig feilmelding. Riktig kode oppretter medlemsdokumentet
   (status ikke_pa_jobb, joinedAt) og husker teamkoden lokalt, så skjermen ikke vises igjen.
4. Skriv firestore.rules for team og medlemmer slik CLAUDE.md beskriver (inkludert servertid,
   ingen ukjente felt og at man kan slette sitt eget dokument).
5. Lag automatiske tester av reglene med Firebase-emulatoren og @firebase/rules-unit-testing:
   kan ikke liste team, kan ikke lese uten medlemskap, kan ikke endre andres dokument,
   kan ikke lagre ugyldig status eller for langt navn. Kjør testene, og deploy reglene når de er grønne.
6. Forklar kort med enkle ord hva reglene stopper.
7. Kjør typesjekk og tester, forklar hvordan jeg tester, commit og push.
```

**Test:** Feil kode gir feilmelding. Riktig kode tar deg videre. Lukk og åpne appen: du kommer rett inn.

### Steg 4: Arbeidsdag (ferdig)

```text
Lag arbeidsdag-logikken slik CLAUDE.md beskriver, før vi bygger hovedskjermen.

1. src/lib/workDay.ts med en funksjon som gir arbeidsdag (YYYY-MM-DD) for et tidspunkt,
   der dagen skifter kl. 03.00 Europe/Oslo. Husk sommertid og vintertid.
2. En funksjon som sier om en status er «usikker» (ikke oppdatert på 3 timer).
3. Enhetstester for: 02.59 og 03.00, midnatt, overgang til og fra sommertid, og usikker-grensen.
4. Kjør tester og typesjekk, forklar kort hva testene sjekker, commit og push.
```

**Test:** Claude viser at testene er grønne. Det er ingenting nytt å se i appen ennå.

### Steg 5: Hovedskjerm med status og kollegaer (ferdig)

```text
Lag hovedskjermen slik docs/plan.md og CLAUDE.md beskriver, men uten hjelpeforespørsler ennå.

1. Min status: fire store knapper (Ledig grønn, Opptatt rød, Pause gul, Ikke på jobb grå).
   Ett trykk lagrer.
2. Sted: rad med knapper fra src/config/places.ts, ett trykk lagrer.
3. Kollegaliste som oppdateres live: alle som er på jobb i dag (bruk workDay.ts), sortert
   Ledig, Pause, Opptatt. Vis farge, status i tekst, navn, sted og «for X min siden».
   Usikker status vises grå med «sist oppdatert kl. HH:MM». Nye i dag merkes «Ny i dag».
4. Når appen starter eller kommer tilbake i forgrunnen og min workDay er gammel: sett min
   status til ikke_pa_jobb og oppdater workDay.
5. Liten innstillingsknapp: endre navn, eller forlat teamet (sletter mitt medlemsdokument).
6. Sjekk at ingenting skrives til Firestore i en løkke, og at vi bare lytter på det som vises.
7. Kjør typesjekk og tester, forklar hvordan jeg tester med to enheter, commit og push.
```

**Test:** Åpne appen på telefonen og i et vanlig nettleservindu på maskinen (to ulike brukere). Endre status på den ene og se at den andre oppdateres i løpet av et sekund.

### Steg 6: Nettlenke som hjemskjerm-app (ferdig)

Gjort 8. des. Publiseres automatisk av GitHub Actions når en PR slås sammen (fra 8. des, se `OPPDATERING.md`). Adresse: https://hjelphand.web.app. På iPhone må man legge appen på hjemskjermen før man blir med, fordi hjemskjerm-appen har egen lagring; Velkommen-skjermen forklarer det. Veiledning til teamet: `docs/veiledning-team.md`.

```text
Publiser nettversjonen på Firebase Hosting (gratis) så teamet kan bruke en vanlig lenke
og legge den på hjemskjermen.

1. Sett opp appen som hjemskjerm-app: navn «Hjelpe(h)ånd», ikon, fullskjerm og riktig farge,
   på både iPhone (Safari) og Android (Chrome). Sjekk gjeldende Expo-dokumentasjon.
2. Bygg nettversjonen med Expo (web-eksport) og sett opp Firebase Hosting i prosjektet.
   Siden skal ikke vises i søkemotorer.
3. Deploy med Firebase-tillegget eller CLI, og gi meg lenken.
4. Lag en kort fil OPPDATERING.md med stegene jeg følger for å publisere på nytt.
5. Lag en kort veiledning til teamet (iPhone og Android) for å legge appen på hjemskjermen.
6. Commit og push.
```

**Test:** Åpne lenken på telefonen, legg den på hjemskjermen, åpne den derfra og bli med i teamet.

### Ekstra: Egne steder (ferdig)
«+ Nytt sted» under «Hvor er du?»: kort navn (2–20 tegn), advarsel «Ikke skriv pasientinformasjon»,
lagres i `teams/{teamCode}/places`. Fjernes i ⚙ Innstillinger. Krever at reglene publiseres på nytt.

### Steg 7: Be om hjelp og «Jeg kommer» (ferdig)

```text
Lag hjelpeforespørsler slik docs/plan.md og CLAUDE.md beskriver, men uten lyd og varsler ennå.

1. Stor knapp «Be om hjelp» åpner et lite vindu med fire store hurtigknapper
   (Forflytning, To-personsløft, Spørsmål, Annet). Ett trykk sender. Mitt sted følger med.
2. Seksjonen «Trenger hjelp nå» øverst på hovedskjermen: åpne forespørsler fra dagens
   arbeidsdag, med navn, sted, type hjelp, tid siden, og knappen «Jeg kommer».
3. «Jeg kommer» som Firestore-transaksjon. Kom noen først, vis «Noen kommer allerede».
4. Min egen forespørsel vises øverst med knappen «Avslutt», og jeg ser når noen kommer.
5. Hvis ingen er Ledig når jeg sender: vis «Ingen er ledig akkurat nå, men alle på jobb
   ser forespørselen».
6. Utvid firestore.rules og regeltestene for forespørsler (bare svarfeltene kan endres av
   andre, bare open -> accepted, avsender kan lukke). Deploy når testene er grønne.
7. Kjør typesjekk og tester, forklar hvordan jeg tester med to enheter, publiser nettversjonen
   på nytt, commit og push.
```

**Test:** Med to enheter: send forespørsel fra den ene, se den på den andre, trykk «Jeg kommer», og se at den første får beskjed.

### Ekstra: Ta pasienter, tung pasient og telefonnummer (ferdig)
- «Ta pasienter» med antall (1–6). Bare tallet lagres.
- «Tungt løft» (valgt 8. des, erstatter «Tung pasient» og «To-personsløft») med 1–4 hjelpere. Står åpen til nok har trykket «Jeg kommer».
- Frivillig telefonnummer under ⚙, og «Ring»-knapp ved navnet i lista og på forespørsler.
- Frivillig kort tekst (maks 80 tegn) ved «Spørsmål» og «Annet», med «Ikke skriv pasientinformasjon».
- Krever at reglene publiseres på nytt.

### Steg 8: Varsler i åpen app og minitest (ferdig, minitest gjenstår)

```text
Legg til varsler mens appen er åpen, slik CLAUDE.md beskriver.

1. Er jeg Ledig og en ny forespørsel kommer: spill lyd, vis tydelig banner, og vibrer der
   det støttes. Ikke varsle om min egen.
2. Når noen svarer på min forespørsel: banner, lyd og vibrasjon: «[Navn] kommer».
3. Knappen «Test varsel» i innstillinger, så hver person kan sjekke lyd og banner.
4. Bruk bare pakker som virker i Expo Go og på nett. Forklar meg ærlig hva som virker og
   ikke virker på iPhone-nettleser, Android-nettleser og Expo Go.
5. Kjør typesjekk og tester, publiser nettversjonen på nytt, commit og push.
```

**Test:** Med to enheter, der den ene er Ledig: send forespørsel og hør lyden på den andre.

**Minitest:** Gi lenken og teamkoden til 2–3 kollegaer i 2–3 dager. Spør etterpå: Fikk du med deg
forespørslene? Var appen åpen? Er svaret stort sett nei, gjør steg 10 før steg 9.

### Ekstra: Nytt design, alle kollegaer, «Spør» og «Varsle alle» (ferdig)
- Moderne helsedesign med kort, teal/blå farger, initialer og oppsummering («1 ledige · 3 på jobb»).
- Kollegalisten viser alle, også Ikke på jobb. «Spør» ved ledige kollegaer sender direkte til én.
- «Varsle alle på jobb» i «Be om hjelp» varsler alle på jobb uansett status.
- Krever at reglene publiseres på nytt.

### Ekstra: Design F (8. des)
- Skisser på lerret: https://claude.ai/artifact/E8GgY6DkVB24kEsiifFDGZ (Rikard valgte F).
- Del 1: blå topp med sted og «N ledige nå», smal statusstripe (Ledig/Opptatt/Pause/Borte),
  hjelpefliser med ikoner, «Start vakt» når man er Ikke på jobb, faner i kollegalisten, og
  stedet bekreftes før en forespørsel sendes («Send – S205 · rom 07»).
- Del 2 (levert): «Jeg kommer» setter deg Opptatt, deretter «Ferdig – sett meg Ledig». «Varsle alle»
  foreslås når ingen er ledige. «Er du fortsatt Ledig?» når status er gammel.

### Ekstra: Tydeligere pasienthjelp og ledig kapasitet (8. des)
- «Ta pasienter» heter «Noen må ta pasienter» («Trenger at noen tar 3 pasienter»).
- «Jeg kan ta pasienter»: merke «Kan ta X pas.» ved navnet, og valgfritt varsel til alle på jobb.
- Ta noen av pasientene (Rikard 9. des): den som svarer velger antall («Ta 1 · Ta 2 · Alle 3»).
  Antallet trekkes fra, den som spurte får beskjed («✓ Kari tar 1 pasient»), og kortet står åpent
  med det som gjenstår til alt er tatt. Gjelder både «Noen må ta pasienter» og «Kan ta X pasienter».
- Angre (Rikard 9. des): etter «Jeg kommer» / «Ta 1» / «Ja, ta mine pasienter» står «Angre» i 10 sek.
  Senere: «Jeg kan likevel ikke (gi tilbake 1)» på hjelpekortet. Antallet legges tilbake og kortet
  blir åpent igjen for de andre.
- «Kan ikke nå – skjul» (Rikard 9. des): skjuler et kort bare for meg, uten varsel til noen og uten
  lagring i databasen. «1 skjult forespørsel · Vis igjen» henter det fram.
- Nye i DIPS (Rikard 9. des): egen hjelpeknapp «📋 Nye i DIPS» med antall til vurdering, varsel til
  alle på jobb, og kolleger tar med «Ta 1 · Ta 2». Gjør deg ikke Opptatt.
  «✓ Sjekket, ingen nye» og linja «Sist sjekket DIPS 11:40 · Rikard» på forsiden (valgt 9. des).

### Steg 9: Pynt og sikkerhetssjekk (ferdig)

Levert 8. des: navn i forespørsler må stemme med medlemsdokumentet (ingen kan sende, svare
eller spørre i en annens navn), tydelig melding uten nett, egen melding når gratiskvoten er
brukt opp, «Ingen trenger hjelp nå», og en feil der appen kunne hoppe til Velkommen-skjermen
ved nettfeil er rettet.


```text
Gå gjennom hele appen før hele teamet skal teste.

1. Gjør den rask og enkel: kan noe gjøres med færre trykk? Er knappene store nok?
2. Tomme tilstander: «Ingen kollegaer på jobb ennå», «Ingen trenger hjelp nå».
3. Hva skjer uten nett? Vis en tydelig melding og prøv igjen automatisk.
4. Sjekk at fargene har tekst i tillegg, og at alt virker i smalt nettleservindu.
5. Gå gjennom firestore.rules og regeltestene: kan noen lese uten teamkode, endre andres status,
   «ta over» en forespørsel som allerede er besvart, eller lagre ukjente felt? Rett hullene.
6. Sjekk at det ikke finnes hemmeligheter i repoet, og at ingenting skrives i løkke.
7. Foreslå gjerne forbedringer eller nye funksjoner du mener teamet vil ha nytte av.
8. Gi meg en kort liste over hva du endret, publiser nettversjonen på nytt, commit og push.
```

### Steg 10 (ved behov): Ekte varsler på låst skjerm

Valgt 8. des (før minitesten): web push via en gratis Cloudflare Worker (`push/`). Se CLAUDE.md
(«Varsler på låst skjerm») og `OPPDATERING.md` for oppsett.

Gjør dette bare hvis minitesten viser at varsel i åpen app ikke holder.

```text
Minitesten viste at teamet går glipp av forespørsler fordi telefonen er låst. Vi trenger ekte
varsler på låst skjerm, uten betalte tjenester og uten Cloud Functions.

1. Les alternativene i docs/plan.md under «Varsler». Sjekk gjeldende dokumentasjon,
   og anbefal ett alternativ for et team med både iPhone og Android, med fordeler og ulemper.
   Vent på mitt valg før du bygger.
2. Når jeg har valgt: bygg det, forklar sikkerhetsrisikoen og hvordan vi begrenser den,
   og lag en enkel veiledning til teamet.
3. Kjør typesjekk og tester, publiser på nytt, commit og push.
```

### Rydde bort gamle eller falske kolleger (valgt 8. des, ferdig)
Kolleger som ikke har brukt appen på 14 dager skjules. Admin (bruker-ID i `admins` i team-dokumentet,
satt for hånd i Firebase-konsollen) kan fjerne kolleger under ⚙. Se CLAUDE.md («Personvern»).

**Ikke mist brukeren (Rikard 9. des):** på iPhone i Safari viser velkomstskjermen bare stegene for
hjemskjermen (hjemskjerm-appen har egen lagring). Alle får en gjenopprettingskode under ⚙, og med den
kan man logge inn som samme bruker på ny telefon eller hjemskjerm («Har du vært med før?» eller
«Er du Kari fra før?»). Admin kan se koden til en kollega. Se CLAUDE.md («Personvern»).

### Poster og rom (valgt 8. des, ferdig)
Postene S105, S205, S305 og S401 (Poliklinikk) er faste steder. Etter at man har trykket en post,
kan man trykke romnummer 01–20 (frivillig). Vises som «S205 · rom 07». Se CLAUDE.md («Steder»).

## Testperioden og åpne spørsmål

Testen varer to uker med ett team, og den regnes som vellykket hvis de fleste fortsatt bruker
appen i uke to.

### Før testen

1. Test selv med to enheter i minst én arbeidsdag.
2. Kjør minitesten med 2–3 kollegaer (steg 8).
3. Gi teamet teamkoden, nettlenken og veiledningen for hjemskjermen.
4. Si tydelig: bruk er frivillig, aldri pasientinformasjon, og slå på varsler (se `docs/veiledning-team.md`).

### Slik måler dere om det virker

- Antall hjelpeforespørsler og hvor mange som fikk «Jeg kommer». Be Claude lage en enkel telling fra databasen etter testen.
- Tre spørsmål til teamet etter to uker: Brukte du appen? Fikk du hjelp raskere? Hva savnet du?

### Etter testen

- Slett alle data i Firestore (be Claude om hjelp), med mindre teamet vil fortsette.

### Åpne spørsmål

- [ ] Hvilket team starter, og når?
- [x] Stedslisten (8. des): S105, S205, S305, S401 Poliklinikk med rom 01–20, + egne steder.
- [x] Hurtigknappene (8. des): Forflytning, Tungt løft, Noen må ta pasienter, Spørsmål, Annet, + «Jeg kan ta pasienter».
- [ ] Hvem passer på teamkoden, og hvordan deles den?
- [x] Varsler på låst skjerm (steg 10) er bygget. Gjenstår: test på ekte iPhone og Android.
- [ ] Sende en kort e-post til leder før testen? (Anbefalt, Rikards valg.)
- [ ] Skal leder eller personvernombud involveres hvis testen blir permanent?

### Idéliste (fyll på fritt)

- ~~Kort fritekst på forespørsel~~: bygget 8. des som «💬 Svar» (første tilbakemelding fra testen).
- «Dagens plan» (8. des): møter, poliklinikk og fleks med påminnelse og statusforslag, synlig for
  teamet. Del 1 bygget (varsler når appen er åpen). Del 2 bygget: påminnelse på låst skjerm
  (varseltjenesten hvert 5. minutt, egen lesenøkkel `FIRESTORE_LESER`, se OPPDATERING.md).
  9. des: kompakt skjema med nedtrekk, frivillig «Hva er det?» (maks 40 tegn), «Ingen sted»,
  valg av påminnelse (ved start til 1 t før) og 📝 Huskelapp (tekst + tid, endrer ikke status).
- Teamkalender: bygget 8. des inne i teamchatten (se CLAUDE.md «Teamkalender»). «I dag»-linja på
  hovedskjermen er også bygget. Mulig senere: «Ukens oppgaver».
- Android-APK som ekte app, hvis noen foretrekker det fremfor hjemskjerm-lenken.
