# Publisere Hjelpe(h)ånd på nytt

Nettversjonen ligger på Firebase Hosting: **https://hjelphand.web.app**

## Automatisk (anbefalt): ingen PC trengs

Når en PR slås sammen på GitHub, publiserer GitHub appen og sikkerhetsreglene selv
(`.github/workflows/publiser.yml`). Det tar 3–4 minutter. Du ser fremdriften under fanen
**Actions** i repoet: grønn hake = publisert, rødt kryss = noe gikk galt (lim feilen inn til Claude).
Du kan også starte den for hånd: Actions → «Publiser appen» → «Run workflow».

### Oppsett én gang (ca. 5 minutter, i nettleseren)

**1. Lag en nøkkel som lar GitHub publisere**

1. Åpne https://console.cloud.google.com/iam-admin/serviceaccounts?project=hjelphand
   (logg inn med Google-kontoen som eier Firebase-prosjektet).
2. Trykk **+ Opprett tjenestekonto** (Create service account). Navn: `github-publiser`. Trykk
   **Opprett og fortsett**.
3. Legg til disse fire rollene (skriv navnet i søkefeltet, trykk **+ Legg til en annen rolle**
   mellom hver):
   - Firebase Hosting Admin
   - Firebase Rules Admin
   - API Keys Viewer
   - Service Usage Consumer
4. Trykk **Ferdig**.
5. Trykk på den nye kontoen → fanen **Nøkler** (Keys) → **Legg til nøkkel** → **Opprett ny nøkkel**
   → **JSON** → **Opprett**. En fil lastes ned.
6. Åpne filen med Notisblokk, merk alt (Ctrl+A) og kopier (Ctrl+C).
7. Åpne https://github.com/Drakir-dev/hjelpehand/settings/secrets/actions → **New repository
   secret**. Name: `FIREBASE_SERVICE_ACCOUNT`. Lim inn i Secret. Trykk **Add secret**.
8. Slett den nedlastede filen (og tøm papirkurven). Nøkkelen ligger nå trygt i GitHub.

**2. Firebase-konfigurasjonen (det som ligger i `.env` hjemme)**

1. Åpne https://console.firebase.google.com/project/hjelphand/settings/general
2. Bla ned til **Dine apper** → `hjelpehand-web` → velg **Config** (Konfigurasjon).
3. Kopier hele kodebiten som begynner med `const firebaseConfig = {`.
4. På samme GitHub-side som over: **New repository secret**. Name: `FIREBASE_WEB_CONFIG`.
   Lim inn kodebiten som den er. Trykk **Add secret**.

**3. Prøv**

Gå til fanen **Actions** → «Publiser appen» → **Run workflow**. Etter noen minutter skal det stå
en grønn hake.

## Varsler på låst skjerm (Cloudflare, gratis)

Varslene sendes av en liten tjeneste (`push/`) som kjører gratis hos Cloudflare. Den publiseres
automatisk sammen med appen når GitHub har nøkkelen `CLOUDFLARE_API_TOKEN`.
Uten den virker appen som før, bare uten varsler på låst skjerm.

### Oppsett én gang (ca. 5 minutter, i nettleseren)

1. Gå til https://dash.cloudflare.com/sign-up og lag en gratis konto (e-post og passord).
   Bekreft e-posten.
2. Åpne **Workers og Pages** (Workers & Pages) i menyen til venstre én gang, så lager Cloudflare
   en gratis adresse for tjenestene dine (`<noe>.workers.dev`). Blir du bedt om å velge et
   navn, velg et kort navn, f.eks. `hjelpehand`.
3. Åpne https://dash.cloudflare.com/profile/api-tokens → **Create Token**.
4. Ved **Edit Cloudflare Workers** trykker du **Use template**.
5. Under **Account Resources** velger du kontoen din. Under **Zone Resources** velger du
   **All zones**. Trykk **Continue to summary** → **Create Token**.
6. Kopier nøkkelen som vises (den vises bare én gang).
7. Åpne https://github.com/Drakir-dev/hjelpehand/settings/secrets/actions → **New repository
   secret**. Name: `CLOUDFLARE_API_TOKEN`. Lim inn. **Add secret**.
8. Gå til fanen **Actions** → «Publiser appen» → **Run workflow**. Når den er grønn, er
   varslene klare. Nøkkelen som signerer varslene (VAPID) lages automatisk første gang.

Får jobben «varsler» rødt kryss med beskjed om flere kontoer: legg også inn
`CLOUDFLARE_ACCOUNT_ID` (står til høyre på forsiden i Cloudflare under «Account ID»).

### Påminnelser fra «Dagens plan» på låst skjerm (ca. 5 minutter)

Påminnelsene («Møte om 10 min», «ORTTEK nå») sendes av den samme tjenesten hvert 5. minutt
mellom 06 og 20. Siden ingen trykker på noe da, trenger tjenesten sin egen nøkkel som **bare kan
lese** databasen. Den kan ikke endre eller slette noe.

1. Åpne https://console.cloud.google.com/iam-admin/serviceaccounts?project=hjelphand
2. Trykk **+ Opprett tjenestekonto**. Navn: `plan-leser`. Trykk **Opprett og fortsett**.
3. Rolle: skriv **Cloud Datastore Viewer** i søkefeltet og velg den (bare denne ene). **Ferdig**.
4. Trykk på `plan-leser` → fanen **Nøkler** → **Legg til nøkkel** → **Opprett ny nøkkel** →
   **JSON** → **Opprett**. En fil lastes ned.
5. Åpne filen med Notisblokk, merk alt (Ctrl+A) og kopier (Ctrl+C).
6. Åpne https://github.com/Drakir-dev/hjelpehand/settings/secrets/actions → **New repository
   secret**. Name: `FIRESTORE_LESER`. Lim inn. **Add secret**.
7. Slett den nedlastede filen (og tøm papirkurven).
8. Gå til **Actions** → «Publiser appen» → **Run workflow**. Når den er grønn, er påminnelsene på.

Uten denne nøkkelen virker alt annet som før; påminnelsene kommer da bare mens appen er åpen.

> **Viktig om denne nøkkelen (gjennomgang 10. des):** nøkkelen kan bare *lese* databasen, men
> den brukes også til gjenopprettingskoden, og da kan den lage en innlogging for hvem som helst i
> teamet. Den er derfor like verdifull som et hovedpassord:
> - Ha **totrinnsbekreftelse** på Google-kontoen og GitHub-kontoen din.
> - Del aldri filen, og slett den etter at den er limt inn (trinn 7).
> - Tror du den er lekket: slett nøkkelen under `plan-leser` → **Nøkler**, lag en ny og lim den
>   inn i `FIRESTORE_LESER` på nytt (trinn 4–8). Den gamle slutter da å virke med en gang.
> - Bytt den gjerne én gang i året uansett.
Den samme nøkkelen brukes også til **gjenopprettingskoden** (⚙ «🔑 Din gjenopprettingskode»): uten
den sier appen «Gjenoppretting er ikke slått på ennå» når noen prøver en kode.

## For hånd fra PC (gammel måte, virker fortsatt)

### Første gang (én gang per PC)

I Terminal, i mappen til appen:

```bash
npx firebase login
```

Det åpnes en nettleser. Logg inn med Google-kontoen som eier Firebase-prosjektet, og trykk Tillat.

### Hver gang du vil publisere

```bash
git pull
npm install
npm run deploy
```

`npm run deploy` bygger nettversjonen (mappen `dist`) og laster den opp. Det tar et par minutter.
Når den er ferdig står det «Deploy complete!» og lenken.

Sjekk at `.env` finnes i mappen, ellers virker ikke appen etter publisering.

### Sikkerhetsreglene

Når Claude har endret `firestore.rules`, publiserer du dem slik:

```bash
npm run deploy:rules
```

(Alternativt: lim innholdet inn under Firestore → Rules i Firebase-konsollen og trykk Publish.)

## Gjør deg selv til admin (kan fjerne kolleger)
1. Åpne appen, trykk ⚙ og rull helt ned. Kopier teksten etter «Din bruker-ID:».
2. Gå til console.firebase.google.com → prosjektet hjelphand → Firestore Database → Data.
3. Klikk `teams` → teamkoden din → «+ Add field».
4. Field: `admins`, Type: `array`. Legg inn én verdi av typen `string`: bruker-ID-en din. Lagre.
5. Lukk appen helt og åpne den igjen. Under ⚙ står nå «Fjern kolleger (admin)».

Bruker-ID-en hører til nettleseren/hjemskjerm-appen. Bruker du både mobil og PC, legg inn begge.

## Hvis noe går galt

- «Not logged in» eller «Failed to authenticate»: kjør `npx firebase login` igjen.
- Appen viser gammel versjon på telefonen: lukk hjemskjerm-appen helt og åpne den igjen.
- Lim inn feilmeldingen til Claude.
