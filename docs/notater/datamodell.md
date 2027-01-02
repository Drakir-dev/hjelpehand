---
name: Datamodell og sikkerhetsregler
description: Les når du endrer Firestore-data, felt eller firestore.rules.
---

# Datamodell og sikkerhetsregler

Flyttet fra CLAUDE.md 9. des (CLAUDE.md skal være kort). Beslutninger står med dato og hvem som valgte.

## Datamodell (Firestore, startpunkt)
- `teams/{teamCode}`: `{ name, admins? }`. Opprettes manuelt. Kan leses med get, aldri listes.
  `admins`: liste med bruker-ID-er (vises nederst under ⚙) som kan fjerne kolleger. Settes for hånd i
  Firebase-konsollen (valgt 8. des).
  Teamkoden skal være lang og vanskelig å gjette (f.eks. tre ord + tall: `bla-elg-trapp-47`).
  Kollegaer får en **invitasjonslenke** med koden i (`<nettadresse>/?team=<kode>`) og skriver
  bare navnet sitt. Feltet for teamkode vises bare når appen åpnes uten lenke.
  «📤 Del invitasjonslenke» under ⚙ deler lenken (telefonens delemeny) eller kopierer den
  (`src/lib/invite.ts`, valgt 8. des).
  `place` valideres i reglene bare som form (`^[a-z0-9_]{1,24}$`), så `places.ts` kan endres fritt.
- `teams/{teamCode}/members/{uid}`: `{ displayName, status, place, updatedAt, workDay, joinedAt, phone?, canTake?, canHelp?, color?, pending? }`. `pending: true` = ny som venter på godkjenning (10. des).
- `teams/{teamCode}/blocked/{uid}`: `{ name, at }`. Sperret bruker kan ikke bli med igjen. Bare admin leser og skriver (10. des).
  - `color` (Rikard 10. des): egen farge på rundingen, bare navnene i `PERSON_COLORS` (`src/config/theme.ts`); reglene har samme liste (en test sjekker at de er like).
  - canTake: «Kan ta X pasienter» (1–6), merke i kollegalisten. Fjernes ved nattlig nullstilling.
  - phone: frivillig, 8–15 siffer (kan starte med +), lagres uten mellomrom. Vises som «Ring»-knapp
    for teamet. Legges inn under ⚙ (valgt 8. des).
  - status: `ledig` | `opptatt` | `pause` | `ikke_pa_jobb`
  - displayName maks 30 tegn
  - place: id fra `src/config/places.ts` eller fra teamets egne steder (`places`-samlingen)
- `teams/{teamCode}/requests/{id}`:
  `{ fromUid, fromName, place, kind, count?, left?, takes?, note?, toUid?, toName?, notifyAll?, helpersNeeded, helperUids, helperNames, replies?, createdAt, workDay, state }`
  - kind (hurtigknapp i stedet for fritekst): `forflytning` | `to_personsloft` | `pasienter` |
    `tung` | `sporsmal` | `annet` | `kapasitet` (tilbud «Kan ta X pasienter», ikke en hjelpeknapp) |
    `dips` («Nye i DIPS», Rikard 9. des)
  - count: bare for `pasienter`, `kapasitet` og `dips` (1–10): «Trenger at noen tar 3 pasienter» (valgt 8. des).
  - left/takes (Rikard 9. des, «ta noen av pasientene»): `left` = hvor mange som gjenstår (starter på
    count), `takes` = hvor mange hver hjelper tok (samme rekkefølge som `helperUids`). Den som svarer
    velger «Ta 1 · Ta 2 · Alle 3»; antallet trekkes fra, og forespørselen står `open` til `left` er 0
    (da `accepted`). Reglene sjekker at `takes` får `gammel left − ny left` bakerst. Gamle
    forespørsler uten `left` virker som før (én tar alle).
  - note: frivillig kort tekst (1–80 tegn) bare for `sporsmal`, `annet` (valgt 8. des) og tilbudene
    `kapasitet`/`kanhjelpe` (Rikard 9. des).
    Feltet viser «Ikke skriv pasientinformasjon».
  - toUid/toName: «Spør» en bestemt kollega direkte (valgt 8. des). «Spør» vises ved alle på jobb,
    ikke bare Ledige (tilbakemelding 8. des). Bare den kan svare og se den i «Trenger hjelp nå», og
    den varsles uansett status. Ikke for `tung`. Også tilbudet `kapasitet` kan gis til én bestemt
    («Jeg kan ta pasienter for deg»).
  - Sletting (gjennomgang 10. des): den som spurte, eller admin, kan slette forespørselen. Eget
    svar i `replies` kan slettes av den som skrev det, alle svar av admin (reglene sjekker at
    nøyaktig ett svar forsvinner). Appen sletter forespørsler eldre enn i går én gang i døgnet
    per enhet (`cleanupOldRequests`, maks 50): egne for alle, hele teamets for admin.
  - notifyAll: `true` = «Varsle alle på jobb» (alle som ikke er Ikke på jobb), ellers bare Ledige.
  - helpersNeeded: 1, eller 1–4 for `tung` («Tungt løft», valgt 8. des). «To-personsløft»
    (`to_personsloft`) er slått sammen med «Tungt løft» (1 hjelper), men er fortsatt lov i reglene
    for gamle forespørsler.
  - helperUids/helperNames: de som har trykket «Jeg kommer», i rekkefølge.
  - replies: fritekstsvar `[{ uid, name, text }]` (valgt 8. des, «begge deler»), maks 30 svar à 80 tegn.
    Lages ikke ved opprettelse. Et medlem kan bare legge ett svar bakerst, i eget navn
    (`validNewReply` i reglene), mens forespørselen er open/accepted. Direkte forespørsel: bare
    spørren, den spurte og hjelperne. «Jeg kommer» kan ta med ett svar i samme skriving.
  - state: `open` | `accepted` (nok hjelpere) | `closed`
- `teams/{teamCode}/plan/{id}` («Dagens plan», valgt 8. des):
  `{ uid, type, place?, start, minutes, repeat, date?, weekday?, clinic?, title?, remind?, cancelled?, createdAt, editedAt? }`
  - type: `mote` | `poliklinikk` | `fleks` | `annet` | `husk` (📝 Huskelapp, Rikard 9. des). place
    mangler for fleks og huskelapp, og er frivillig ellers («Ingen sted»).
  - title: frivillig «Hva er det?» (1–40 tegn, `noIdNumber`), vises i stedet for typen («Kurs til 10:00»).
  - remind: påminnelse X min før (0, 5, 10, 15, 30, 60; mangler = 10).
  - start: minutter etter midnatt norsk tid, minutes: 15–720.
  - repeat: `once` (+ `date` = arbeidsdag) | `weekly` (+ `weekday` 1=man … 7=søn) | `weekdays`.
  - cancelled: datoer (YYYY-MM-DD, høyst 40) en egen fast avtale er avlyst (Rikard 31. des). Passerte
    datoer fjernes neste gang man avlyser eller angrer.
  - Synlig for hele teamet. Bare eier lager og endrer; eier eller admin fjerner.
  - clinic: poliklinikk fra `clinics.ts`, eller id-en til et fast teammøte (da er avtalen min egen
    versjon av møtet, se under).
- `teams/{teamCode}/meetings/{id}` (faste teammøter, Rikard 11. des):
  `{ name, weekday, start, minutes, place?, by, createdAt, editedAt? }`
  - Bare admin lager, endrer og fjerner (`validMeeting`: navn 2–40 tegn uten fødselsnummer,
    ukedag 1–7, start 0–1439, minutes 15–720). Id `^[a-z0-9_]{1,24}$` (samme form som `clinic`).
  - Per team, så hver sektor får egne møter. Startforslag i `src/config/meetings.ts`.
  - Lagres ikke per person: appen legger møtet inn i alles plan (`withMeetings` i
    `src/lib/meetings.ts`), og varseltjenesten gjør det samme for påminnelsen på låst skjerm.
- `teams/{teamCode}/meetingSkips/{uid}_{møte}`: `{ uid, meeting, createdAt }` = «Jeg deltar ikke».
  Bare egne lages; egne eller admin slettes. Egen tid/sted = vanlig `plan`-avtale med
  `clinic` = møtets id (hver uke: erstatter møtet; én gang: bare den dagen).
- `teams/{teamCode}/meetingCancels/{møte}_{YYYY-MM-DD}`: `{ meeting, day, uid, name, quiet?, createdAt }` =
  «Avlys for alle denne gangen» for hele teamet (Rikard 31. des). Alle i teamet lager (i eget navn, møtet må
  finnes) og sletter («Møtet går likevel»); ingen endring. Slettes av den som avlyste, eller admin,
  når uka er over. Varseltjenesten leser ukas avlysninger bare når et møte eller en poliklinikk starter.

## Sikkerhetsregler (firestore.rules)
- Alt krever innlogging (anonym).
- `teams/{teamCode}`: kun `get`, ikke `list`, ingen skriving fra appen.
- Medlem: kan opprette, endre og slette bare sitt eget dokument (`uid == request.auth.uid`),
  og bare hvis teamet finnes. Lesing av teamets data krever at eget medlemsdokument finnes.
- Valider felt og lengder i reglene: status-verdier, kind-verdier, maks tegn, ingen ukjente felt.
- Tidsfelt (`updatedAt`, `createdAt`, `joinedAt`) må være `request.time`.
- Forespørsel: opprettes av medlem med `fromUid == auth.uid`, state `open`, tomme hjelperlister.
  Andre kan bare legge seg selv til bakerst i `helperUids`/`helperNames` mens den er `open`,
  og bare endre de feltene + `state` (bruk `diff().affectedKeys()`).
  Avsender kan sette `closed`, og bare endre `state`.
  En hjelper kan ta seg selv ut igjen (Angre): samme plass fjernes fra `helperUids`,
  `helperNames` og `takes`, `left` får tilbake det jeg tok, og state blir `open`
  (`validWithdraw`; reglene prøver plass 0–5, da de ikke kan søke i lister).
- Navn kan ikke forfalskes: `fromName`, `toName` og nytt navn i `helperNames` må være lik
  `displayName` i medlemsdokumentet (`memberName()` i reglene).
- Reglene testes automatisk (emulator + `@firebase/rules-unit-testing`) fra første gang de skrives.
- Reglene ligger i `firestore.rules` i repoet og deployes med Firebase-tillegget eller CLI
  (eller limes inn under Firestore → Regler i konsollen).
- Kjør regeltestene med `npm run test:rules` (krever Java), andre tester med `npm test`.
- Firebase-prosjekt-ID er `hjelphand` (uten e).

## Arbeidsdag og nattlig nullstilling
- `workDay` = datoen (YYYY-MM-DD) i Europe/Oslo. Dagen skifter kl. `DAY_SHIFT_HOUR` norsk tid
  (`src/lib/workDay.ts`); klokkeslett før den timen hører til dagen før. Regnes fra norsk klokke,
  så sommertid blir riktig.
- 12. des 2026 (Rikard): `DAY_SHIFT_HOUR` endret fra 3 til 0, så alt skifter ved midnatt (teamet
  jobber 08.00–15.12). Settes høyere igjen hvis en sektor får vakter over midnatt.
- Medlem med annen `workDay` enn dagens vises som Ikke på jobb.
- Forespørsler med annen `workDay` enn dagens vises ikke.
- Når appen starter eller kommer tilbake i forgrunnen og egen `workDay` er gammel:
  skriv status `ikke_pa_jobb` og ny `workDay`.
- All logikk for arbeidsdag ligger i én fil (`src/lib/workDay.ts`) med enhetstester.
  Den lages før hovedskjermen.

## Glemt status
- Er status Ledig, Opptatt eller Pause og `updatedAt` eldre enn 3 timer, vises personen som
  Borte (14. des: «Ukjent/Usikker» er fjernet, så det finnes bare fire statuser) og regnes ikke
  som Ledig. `onDutyToday` (satt status i dag) gjør at hun likevel får varsler til «alle på jobb»
  og chatvarsel «bare på jobb».
- Selv får man kortet «Er du fortsatt på jobb?» med «Ja, fortsatt Ledig» (skriver samme
  status på nytt, stedet beholdes).

## Gratisgrenser
- Spark kan aldri gi regning, men går kvoten tom stopper appen til kvoten nullstilles
  (rundt midnatt Stillehavstid, ca. kl. 09 norsk tid).
- Skriv aldri til Firestore i en løkke eller for hvert tastetrykk. Lytt bare på det som vises.
- Kontakt med serveren (`src/lib/connection.ts`, `ConnectionBanner`): alle lyttere sender feil til
  `reportListenError` (aldri «tom liste» eller «forlatt teamet» ved feil). Medlemslisten melder
  `fromCache`, og nettleserens online/offline følges. Uten nett vises en gul melding etter noen
  sekunder; ved feil eller brukt kvote («resource-exhausted») en knapp «Last inn på nytt».

## Steder
- Faste steder i `src/config/places.ts`, enkel å redigere (endret 8. des):
  S105, S205, S305, S401 Poliklinikk, Gymsal (id `treningssal`, omdøpt 9. des), Intensiv, Kontor, Møterom, Lunsj, Annet.
- **Rom på posten (valgt 8. des):** steder med `rom: 20` viser tallknapper 01–20 (frivillig) etter
  at posten er valgt. Rommet lagres i samme felt som stedet (`s205_r07`, `splitRoom`/`withRoom` i
  config), så ingen nye felt eller regelendringer trengs, og rommet følger med i forespørsler og
  varsler. Vises som «S205 · rom 07». Ingen fritekst for rom.
- **Egne steder (valgt 8. des):** alle i teamet kan legge til steder med «+ Nytt sted» under
  «Hvor er du?», og fjerne dem i ⚙ Innstillinger. Lagres i `teams/{teamCode}/places/{id}`:
  `{ name, createdByUid, createdAt }`. id lages fra navnet (`placeIdFromName` i `src/lib/places.ts`).
  Navnet er 2–20 tegn: bokstaver, tall, mellomrom, punktum og bindestrek. Feltet viser
  «Ikke skriv pasientinformasjon». Reglene: bare medlemmer kan lese, lage og slette; ingen endring.
  Fjernes et sted som noen står på, vises de som «Annet sted».
- `teams/{team}/photos/{uid}`: `{ img, at }` (Rikard 12. des). Profilbilde som JPEG-data-adresse
  (`data:image/jpeg;base64,…`, maks 60 000 tegn, 160×160 px beskåret i midten på telefonen;
  Firebase Storage krever betalt plan). Bare eieren skriver; teamet leser; eier og admin sletter.
  Egen samling, så bildene ikke sendes på nytt hver gang noen bytter status. Slettes når man
  forlater teamet eller fjernes. Bare i nettversjonen (`pickPhoto.web.ts`).
- `teams/{team}/info/{id}`: `{ title, text, byName, updatedAt }`, «Nyttig å vite» (12. des), alle kan endre.
- `teams/{team}/tasks/{id}`: `{ title, time?, days?, createdByUid, createdAt }`, faste dagsoppgaver (12. des), alle kan endre.
- `teams/{team}/taskDay/{YYYY-MM-DD}`: `{ take: { [id]: { uid, name, done } }, takeTask }`, hvem som tar dagens oppgaver.
- `teams/{team}/chatImages/{id}`: `{ uid, img, w, h, at }` (Rikard 18. des). Bilde i teamchatten som
  JPEG-data-adresse (maks 400 000 tegn ≈ 300 kB, lengste side 1280 px; Storage krever betalt plan).
  Meldingen i månedslista har bare id-en (`img`, 20 tegn), og teksten er da frivillig. Reglene:
  medlem leser; bare eget, `at == request.time`; aldri endres; eier og admin sletter, og alle i
  teamet sletter bilder eldre enn 7 dager (appen rydder når chatten åpnes).
- `teams/{team}/chatSeen/{uid}`: `{ at }` (servertid). «Sett av N» i chatten, bare antall (10. des).
  Reglene: medlem leser; bare eget dokument, bare `at == request.time`.
