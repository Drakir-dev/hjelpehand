---
name: Personvern, tilbakemeldinger og Testbank
description: Les når du endrer innlogging, gjenoppretting, rydding av kolleger, tilbakemeldinger eller Testbank.
---

# Personvern, tilbakemeldinger og Testbank

Flyttet fra CLAUDE.md 9. des (CLAUDE.md skal være kort). Beslutninger står med dato og hvem som valgte.

## Personvern
- Bruk er frivillig, og kallenavn er greit.
- Lagre så lite som mulig. Alle data slettes etter testen.
- Velkommen-skjermen sier: ikke bruk privat nettlesing (da blir du en ny bruker hver gang).
- Nye medlemmer merkes «Ny i dag» i kollegalisten, så falske medlemmer blir lagt merke til.
- Rydding (valgt 8. des, «begge deler»): kolleger som ikke har brukt appen på 14 dager
  (`updatedAt`, `src/lib/inactive.ts`) skjules fra kollegalisten. Admin (`admins` i team-dokumentet)
  får «Fjern kolleger» under ⚙ (`AdminMembers.tsx`), som sletter medlemsdokumentet og
  varselabonnementet. Reglene: `isAdmin(team)` gir lov til å slette andres `members` og `pushSubs`.
  Den som fjernes kan be om å bli med igjen med lenken, men må da godtas på nytt.
- **Godkjenning av nye og sperring (gjennomgang 10. des, Rikard: «rett opp alt»):** i et team med
  admin blir nye med som `pending: true` og ser ingenting av teamet (`isMember` i reglene krever
  godkjent) før admin trykker «Godta» på kortet «Vil bli med i teamet» på Hjem
  (`WaitingMembers.tsx`). Den nye ser «Venter på godkjenning» (`PendingScreen.tsx`), og admin får
  varsel på låst skjerm (`event: 'medlem'` i varseltjenesten, leser abonnementet med lesenøkkelen).
  «Avvis» og «Sperr» lager `blocked/{uid}`, som reglene sjekker ved «Bli med». Admin opphever under
  Fjern kolleger. Admin selv, og team uten admin, slipper å vente.
- **Gjenopprettingskode (Rikard 9. des, «kombinasjon»):** hver bruker får automatisk en kode på 8 tegn
  (`K7QM-4XTB`, uten I/O/0/1, `src/lib/recovery.ts`), lagret i `teams/{team}/recovery/{uid}` =
  `{ code, createdAt }` og vist under ⚙ «🔑 Din gjenopprettingskode» (ta skjermbilde). Reglene: bare
  eieren lager/leser; admin kan lese og slette (reserve når koden er borte: «Kode» i Fjern kolleger).
  Med koden («Har du vært med før?» på velkomstskjermen) sender appen teamkode + kode til
  varseltjenesten (`POST /gjenopprett`, `push/src/recover.ts`), som slår opp koden med lesenøkkelen
  (`FIRESTORE_LESER`) og gir tilbake en Firebase custom token for den gamle brukeren
  (`customToken` i `push/src/google.ts`). Da er man samme bruker igjen, så alt følger med (Min plan,
  chat, fravær, varselvalg, admin). Uten nøkkelen virker ikke koden.
- **Vern av varseltjenesten (gjennomgang 10. des):** `/gjenopprett` har fartsgrense (5 forsøk per
  minutt per adresse, 10 totalt per minutt), og `/notify` 30 per minutt per bruker og 120 per
  adresse (Cloudflare `[[ratelimits]]` i `push/wrangler.toml`, gratis). Over grensen svarer den 429,
  og appen sier «For mange forsøk». Lesenøkkelen kan lage innlogging for alle, så den behandles som
  et hovedpassord (råd i `OPPDATERING.md`).
- **«Er du Kari fra før?» (`duplicates.ts`, `OldMeCard.tsx`):** når en ny bruker har samme navn som en
  eldre som ikke er brukt siden, vises kortet øverst med kodefeltet. Uten kode skjer ingenting, så
  ingen kan ta over en annens navn. «Nei, vi er to» huskes på enheten. Ved gjenoppretting slettes den
  nye, doble brukeren først. Admin ser «samme navn som en annen» i Fjern kolleger.

## Tilbakemeldinger (Rikard 9. des)
- Under ⚙ «Meny», rett etter Testbank (Rikard 9. des: Testbank skal ikke skyves ned):
  «💬 Gi tilbakemelding» → 💡 Forslag / 🐞 Noe virker ikke → kort tekst
  (3–300 tegn, «Ikke skriv pasientinformasjon», stopper fødselsnummer) → Send. Med navn.
- Bare admin leser: én lukket rad «📥 Tilbakemeldinger · N nye ▸» (Rikard 9. des: tok for mye plass).
  Åpnet: én kort rad per tilbakemelding (ikon, navn, tid, første linje); trykk viser hele teksten med
  «✓ Ferdig» (kan angres) og «Slett» (Ja, slett). Ferdige ligger bak «Vis ferdige (N)». Lytter bare
  mens menyen er åpen.
- Data: `teams/{team}/feedback/{id}` = `{ uid, name, kind: 'forslag'|'feil', text, createdAt, done? }`.
  Reglene: medlem lager i eget navn; bare admin leser, endrer bare `done` og sletter.
- Logikk i `src/lib/feedback.ts` (med tester), Firestore i `src/lib/feedbackStore.ts`, visning i
  `src/components/FeedbackSection.tsx`. Ingen varsel til admin ennå.
- **Automatiske feilrapporter (Rikard 9. des, idé fra Samønsk):** krasjer en skjerm, viser
  `ErrorBoundary` i `src/app/_layout.tsx` «Oi, noe gikk galt» med «Prøv igjen» / «Last inn på nytt» i
  stedet for hvit skjerm. Feilen (og uhåndterte feil, `installGlobalErrorHandlers`) sendes som
  tilbakemelding `kind: 'feil'` med teksten «Automatisk feilrapport: …» i brukerens navn
  (`src/lib/errorReporter.ts`, satt av HomeScreen; ingen regelendring). Tallrekker byttes med #,
  maks 300 tegn, samme feil én gang og høyst 5 per økt, nett-/kvotefeil hoppes over
  (`src/lib/errorReport.ts`, med tester). Sendes ikke under utvikling (`__DEV__`) eller før man er med i et team.
- **10. des, «Script error.» fra iPhone:** nettleseren skjuler alt om feil i skript fra et annet
  nettsted. Kilden var `getAuth`, som på mobil/Safari laster `apis.google.com/js/api.js` og en skjult
  ramme for Google-innlogging med en gang. Appen bruker bare anonym innlogging, så `auth.ts` bruker nå
  `initializeAuth` med samme lagring (ingen blir logget ut) og uten dette skriptet. «Script error.»
  uten detaljer rapporteres ikke lenger. Rapporten har nå med enhet som `iphone-app` /
  `iphone-nettleser` / `iphone-i-annen-app`, fil:linje:kolonne (bare filnavnet) og `v <commit>`
  (`EXPO_PUBLIC_APP_VERSION`, satt i publiser.yml).

## Testbank Fysio (8. des)
- Rikards egen testside (CFS, Berg, TUG, SPPB m.m. med normverdier og ferdig DIPS-tekst) utvikles i
  hans eget repo og ligger på https://drakir-dev.github.io/testbank/. «Testbank Fysio» under Meny › Verktøy
  (lenkelista i `src/config/externalLinks.ts`) åpner den adressen, så teamet alltid får nyeste versjon.
  `public/testbank.html` sender bare videre dit (for gamle lenker).
- Testbanken skal **aldri** kobles til Hjelpe(h)ånd sin Firebase eller sende pasientdata.

## Eksterne lenker i Meny › Verktøy (14. des)
- Lenkene står i `src/config/externalLinks.ts` (navn, forklaring, adresse, ikon, ev. `sectors`).
  Nye lenker legges bare til der. Knappen åpner adressen i ny fane; ingen data sendes.
- CareToTranslate (medisinske fraser på mange språk): nettappen https://app.caretotranslate.com/.
  Vi kan ikke hoppe rett til en frase eller et språk.

## Småting fra gjennomgangen 10. des
- Fødselsnummer-sperren tar nå også 010190-12345, 01.01.90 12345 og 01/01/90 12345 (app og
  regler), og gjelder også visningsnavn og navn på nytt sted.
- Man kan ikke bytte til et navn en annen i teamet har (sjekkes i appen under Meny → Profil).
- **Bilder i chatten (Rikard 18. des):** et bilde fra jobb kan få med en pasient, en DIPS-skjerm eller
  en tavle med navn. Derfor: avkryssing «Ingen pasienter, pasientskjermer eller lister med navn i
  bildet» før sending, bildet slettes etter 7 dager, eier og admin kan slette før. Bildet tegnes på
  nytt på telefonen, så GPS-posisjon og kameradata blir ikke med. Ingen video (for stort gratis).
- Admin kan fortsatt lese gjenopprettingskodene (bevisst: reserve når noen har mistet koden).

## Sikkerhetsgjennomgang 13. des
Ingen alvorlige hull. Rettet: appen kan ikke legges inn i andre nettsider (`X-Frame-Options: DENY`
og `frame-ancestors 'none'` i `firebase.json`), og kommentaren ved Syk/Fravær står nå i listen over
fritekstfelt i CLAUDE.md (det er helseopplysninger om en kollega; slettes etter datoen).
Notert, ikke rettet (Rikards valg):
- Profilbilde og Min plan blir liggende når noen fjernes eller forlater teamet. Greit, i tilfelle
  noen slettes ved en feil.
- Hvem som helst kan logge inn anonymt og bruke opp lesekvoten med vilje. Mulig tiltak senere:
  Firebase App Check (gratis, settes opp i konsollen).
- Navn likt en kollegas sjekkes bare i appen, ikke i reglene.
- Admin kan lese alles gjenopprettingskoder (reserve). Greit med én admin.
- Felles fartsgrense på gjenoppretting (10 per minutt) kan blokkeres et minutt av gangen.
- `npm audit`: moderate varsler bare i byggeverktøy (Expo), ikke i appen.
