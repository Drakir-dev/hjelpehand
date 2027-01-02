# Hjelpe(h)ånd

Enkel app for ett team av fysioterapeuter på Ahus: vis om du er ledig eller opptatt, hvor du er,
be om hjelp med ett trykk og svar «Jeg kommer». Har også Min plan, teamchat med teamkalender og
tilbakemeldinger. Appen er i test med teamet.

**Denne filen lastes inn hver gang en chat starter. Hold den kort** (under ca. 12 000 tegn): her
står bare regler, rammer og hvor ting står. Detaljer og beslutninger står i `docs/notater/`
(se «Oppslagsverk» nederst) og leses bare når oppgaven trenger dem. Hele den opprinnelige planen
med byggesteg ligger i `docs/plan.md`.

## Planen er et utgangspunkt, ikke en fasit
- Ser du en enklere, raskere eller bedre løsning: foreslå den kort, med fordeler og ulemper,
  og la Rikard velge. Foreslå gjerne nye funksjoner som gjør appen mer nyttig.
- Bygg ikke store ting Rikard ikke har sagt ja til, men små forbedringer som gjør appen
  raskere eller enklere å bruke kan du bare gjøre og nevne etterpå.
- Når en beslutning endres: skriv den i riktig fil i `docs/notater/` (med dato), og rett denne
  filen bare hvis en regel eller ramme endres.

## Om eieren
- Rikard er fysioterapeut, ikke utvikler. Forklar på enkel norsk hva du gjør og hva han skal teste.
- Svar og skriv all tekst i appen på norsk bokmål.
- Gi alltid konkrete testinstrukser til slutt (hva han trykker på i appen).
- Windows og PowerShell. Han slår sammen PR-er selv; appen publiseres da automatisk.

## Faste rammer (endres bare hvis Rikard ber om det)
- **ENKELT OG RASKT:** færrest mulig trykk, store knapper (minst 48 px).
- **ALDRI pasientinformasjon.** Fritekst finnes bare i: visningsnavn, navn på nytt sted, eget
  telefonnummer, kort tekst ved «Spørsmål»/«Annet»/«Jeg kan hjelpe», korte svar, teamchat
  (maks 200; svar i avstemning maks 30), arrangement i kalenderen (maks 40), «Hva er det?» i Min plan (maks 40), kommentar ved
  Syk/Fravær (maks 100), dagsoppgaver (maks 40), «Nyttig å vite» (maks 40 + 300) og tilbakemeldinger (maks 300). «Noen må ta pasienter» og «Nye i DIPS» har bare et antall, aldri hvem.
  - Hvert fritekstfelt viser «Ikke skriv pasientinformasjon».
  - Hvert fritekstfelt stopper noe som ligner fødselsnummer, både i appen (`src/lib/privacy.ts`)
    og i reglene (`noIdNumber`). Gjelder også nye felt.
- **Gratis:** Firebase Spark-plan (ingen Cloud Functions eller planlagte jobber). Varsler på
  låst skjerm og planlagte påminnelser går gjennom en gratis Cloudflare Worker (`push/`).
  Ingen betalte tjenester.
- **Levering:** teamet bruker nettversjonen https://hjelphand.web.app lagt på hjemskjermen.
  Expo Go er bare for Rikard. Unngå native moduler som krever eget bygg. Detaljer, iPhone-krav og
  publisering: `docs/notater/levering.md`.
- **Testbanken** (Rikards egen testside) skal aldri kobles til appens Firebase eller få pasientdata.

## Teknologi
- Expo (SDK 58) med Expo Router (`src/app`), TypeScript, react-native-web.
- Firebase JS SDK (modulær): anonym Auth + Firestore. Innloggingen huskes mellom økter. Sjekk
  gjeldende Firebase- og Expo-dokumentasjon, ikke gjett.
- Firebase-konfig i `.env` som `EXPO_PUBLIC_FIREBASE_*` (ikke i Git; se `.env.example`).
  Prosjekt-ID er `hjelphand` (uten e).
- Ren logikk i `src/lib/*.ts` med tester i `tests/`; Firestore-kall i egne `*Store.ts`-filer.
- Publisering: GitHub Actions (`.github/workflows/publiser.yml`) ved merge til main: sjekk
  (`sjekk.yml`: typesjekk, tester, regeltester; kjøres også på hver PR), bygg, hosting,
  `firestore.rules` og varseltjenesten. Claude kan ikke lese eller sette
  hemmelighetene der.

## Kort om delene (detaljer i notatene)
- **Hovedskjermen** (`HomeScreen.tsx`): blå topp med status (Ledig/Opptatt/Pause/Borte) og sted,
  «Trenger hjelp nå», «Be om hjelp» (seks hjelpetyper), «Jeg kan hjelpe», DIPS-linja og
  kollegalisten. Bunnmeny Hjem · Plan (Team | Mine) · Chat · Meny.
- **Hjelpeforespørsler:** én forespørsel, de som svarer «Jeg kommer» (transaksjon), varsel til de
  ledige eller alle på jobb, Angre, skjul, svar med kort tekst, ta noen av pasientene.
- **Min plan:** egne møter, poliklinikker og huskelapper med påminnelse; synlig for teamet.
  Faste teammøter styres av admin (Meny › Faste møter) og kommer i planen til alle.
- **Teamchat:** én felles tråd, fravær/syk, vaktbytte, bilder (slettes etter 7 dager, ingen video).
  **Teamkalender** (arrangementer, fravær, faste teammøter dempet) vises sammen med egen plan i
  Plan › Team.
- **Admin** (`admins` i team-dokumentet, settes for hånd i konsollen): fjerne kolleger, lese
  tilbakemeldinger, slette i chat og kalender, styre faste teammøter. Rikard er eneste admin.

## Arbeidsdag og nattlig nullstilling
- `workDay` = datoen i Europe/Oslo; dagen skifter ved midnatt (`DAY_SHIFT_HOUR = 0`, én konstant
  i `src/lib/workDay.ts`, kan settes høyere for kveldsvakter). Regnes fra norsk klokke (sommertid
  blir riktig). All logikk i `src/lib/workDay.ts` med tester; plan, kalender, DIPS og varsler bruker den.
- Medlem med gammel `workDay` vises som Borte, og forespørsler fra en annen arbeidsdag vises ikke.
  Når appen starter eller kommer tilbake og egen `workDay` er gammel: skriv `ikke_pa_jobb` og ny dag.
- Bare fire statuser. Er Ledig/Opptatt/Pause eldre enn 3 timer, vises personen som Borte (ingen
  «Ukjent», 14. des), men får fortsatt varsler til «alle på jobb» (`onDutyToday`). Selv får man
  «Er du fortsatt på jobb?» med «Ja, fortsatt Ledig».

## Sikkerhet og data (kort)
- Alt krever innlogging. Bare medlemmer leser teamets data; hver skriver bare i eget navn
  (`memberName()` i reglene), og tidsfelt må være `request.time`. Valider felt, lengder og
  verdier i reglene, og bruk `diff().affectedKeys()` for hva som kan endres.
- Teamkoden er lang og står i invitasjonslenken (`?team=`). `teams/{kode}` kan leses med get,
  aldri listes.
- Reglene testes alltid (`npm run test:rules`). Datamodell og regler: `docs/notater/datamodell.md`.

## Gratisgrenser
- Spark gir aldri regning, men brukt kvote stopper appen til ca. kl. 09 norsk tid.
- Skriv aldri til Firestore i en løkke eller for hvert tastetrykk. Lytt bare på det som vises.
- Alle lyttere sender feil til `reportListenError` (`src/lib/connection.ts`), aldri «tom liste».
  Uten nett vises en gul melding; ved brukt kvote «Last inn på nytt».

## Steder
- Faste steder i `src/config/places.ts` (lett å endre): S105, S205, S305, S401 Poliklinikk,
  Gymsal (id `treningssal`), Intensiv, Kontor, Møterom, Lunsj, Annet. Postene har rom 01–20,
  lagret i samme felt (`s205_r07`).
- Teamet kan legge til egne steder («+ Nytt sted», 2–20 tegn) i `teams/{team}/places`.

## Design (kort)
- Farger bare i `src/config/theme.ts` (lys og mørk, samme nøkler) via `colors`. Skrift bare de
  seks nivåene i `src/config/typography.ts` (`...font.body`), aldri egne `fontSize`-tall.
  Byggeklosser i `src/components/ui.tsx`, ikoner via `Icon` i `src/components/icons.tsx`.
- Knappen heter det den gjør, uten forklaring ved siden av. Knapper er 48 px høye.
- Ikke emoji i knapper og merkelapper (emoji er greit i varsler og chatmeldinger).
- Tekst i tillegg til farge, kontrast WCAG AA, `aria-checked`/`aria-selected`/`aria-expanded`.
  Test med 360 px bredde og 130 % skrift. Mer: `docs/notater/design.md`.

## Arbeidsmåte
- Ett steg om gangen, så Rikard kan teste mellom hvert. Én PR per steg, på ny gren `claude/<tema>-<tall>`.
- Før push: `npx tsc --noEmit`, `npm test` (og `npm run test:rules` når reglene endres).
- Endret utseende: ta skjermbilder i skyen først (oppskrift i `docs/notater/arbeidsmate.md`).
- Etter hvert steg: forklar hvordan Rikard tester, og commit + push med kort norsk melding.

## Oppslagsverk (les bare det oppgaven trenger)

| Fil i `docs/notater/` | Les når |
|---|---|
| `datamodell.md` | du endrer Firestore-data, felt eller `firestore.rules` |
| `hjelp.md` | du endrer «Be om hjelp», «Trenger hjelp nå», «Jeg kommer», «Jeg kan hjelpe», DIPS eller varsler (åpen app og låst skjerm) |
| `min-plan.md` | du endrer Min plan, påminnelser eller poliklinikk-/møtelista |
| `teamchat.md` | du endrer chatten, fravær, vaktbytte, chatvarsler eller teamkalenderen |
| `design.md` | du endrer utseende, farger, skrift, ikoner, toppen, bunnmenyen, kollegalisten eller app-ikonet |
| `personvern.md` | du endrer innlogging, gjenopprettingskode, rydding av kolleger, tilbakemeldinger, feilrapporter eller Testbank |
| `levering.md` | du endrer publisering, hjemskjerm-appen, iPhone-oppførsel eller Expo Go/APK |
| `arbeidsmate.md` | du skal sjekke, teste, ta skjermbilder eller lage PR-er |

Andre steder: `docs/plan.md` (opprinnelig plan og byggesteg), `docs/veiledning-team.md`
(veiledning for kollegaene), `OPPDATERING.md` (trinn Rikard gjør selv, f.eks. hemmeligheter).
