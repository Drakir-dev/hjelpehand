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
- ALDRI pasientinformasjon. Eneste fritekstfelt er visningsnavn, navn på nytt sted,
  (frivillig) eget telefonnummer, (frivillig) kort tekst ved «Spørsmål»/«Annet» og «Jeg kan hjelpe», korte svar («💬 Svar») og
  meldinger i teamchatten (maks 200 tegn, stopper noe som ligner fødselsnummer), navn på
  arrangement i teamkalenderen (maks 40 tegn), «Hva er det?» i Min plan (maks 40 tegn) og tilbakemeldinger (maks 300 tegn). «Noen må ta pasienter» har bare et antall, aldri hvem.
  Legges fritekst til senere, skal feltet vise «Ikke skriv pasientinformasjon».
  Alle fritekstfelt (svar, notat, chat, arrangement, plan-tittel, tilbakemelding) stopper noe som ligner fødselsnummer, både i
  appen (`src/lib/privacy.ts`) og i reglene (`noIdNumber`) (UX-gjennomgang 8. des).
- Gratis: Firebase Spark-plan. Ingen betalte tjenester. (Spark har ikke Cloud Functions
  eller planlagte jobber.) Varsler på låst skjerm sendes derfor av en liten gratis
  Cloudflare Worker (`push/`, valgt 8. des).
- Én Expo-kodebase, levert slik:
  - **Teamet bruker nettversjonen** (Firebase Hosting) og legger den på hjemskjermen
    («Legg til på Hjem-skjerm»). Den må virke godt som hjemskjerm-app (manifest, ikon, fullskjerm).
    Adresse: https://hjelphand.web.app. Publiseres **automatisk** av GitHub Actions
    (`.github/workflows/publiser.yml`) når noe slås sammen til main: typesjekk, tester, bygg,
    deretter hosting + firestore.rules. Hemmeligheter i GitHub: `FIREBASE_SERVICE_ACCOUNT`
    (tjenestekonto `github-publiser`) og `FIREBASE_WEB_CONFIG` (firebaseConfig-kodebiten,
    gjøres om til `.env` av `scripts/write-env.mjs`). `npm run deploy` virker fortsatt for hånd.
    Rikard trenger altså ikke hjemme-PC-en for å publisere (valgt 8. des).
    iPhone: hjemskjerm-appen har egen lagring, så man må bli med fra hjemskjermen. Derfor står
    `?team=` i adressen til man har blitt med, og manifestet har ingen `start_url`. Safari sletter
    dessuten lagringen etter 7 dager uten bruk (hjemskjerm-apper er unntatt). Derfor (Rikard 9. des)
    viser velkomstskjermen i Safari på iPhone og i app-nettlesere (Messenger o.l., `homeScreen.ts`)
    bare hjemskjerm-stegene; navnefeltet ligger bak «Bruk nettleseren likevel».
  - **Expo Go er bare for Rikard under utvikling.** Siden 2026 kan Expo Go ikke åpne andres
    prosjekter uten at de er med i samme Expo-organisasjon, så kollegaer bruker ikke Expo Go.
  - **Android-APK** (EAS Build, gratis) kan komme senere hvis vi trenger ekte push på Android.
  - Egen iPhone-app krever betalt Apple-konto og er utenfor planen.
- Unngå native moduler som krever egen bygg, til vi bestemmer oss for APK.

## Teknologi (forslag)
- Expo (nyeste SDK som Expo Go støtter), TypeScript, Expo Router.
- Firebase JS SDK (modulær, `firebase`-pakken): Auth (anonym) + Firestore.
- Innloggingen må huskes mellom økter (AsyncStorage på mobil, nettleserlagring på nett). Sjekk
  gjeldende Firebase- og Expo-dokumentasjon for riktig oppsett, ikke gjett.
- Firebase-konfig i `.env` som `EXPO_PUBLIC_FIREBASE_*`. `.env` skal ikke i Git; lag `.env.example`.
- Bruk Expo-tillegget og Firebase-tillegget (MCP) når du trenger dokumentasjon eller
  skal gjøre noe i Firebase-prosjektet.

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
- `teams/{teamCode}/members/{uid}`: `{ displayName, status, place, updatedAt, workDay, joinedAt, phone?, canTake? }`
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
  `{ uid, type, place?, start, minutes, repeat, date?, weekday?, clinic?, title?, remind?, createdAt }`
  - type: `mote` | `poliklinikk` | `fleks` | `annet` | `husk` (📝 Huskelapp, Rikard 9. des). place
    mangler for fleks og huskelapp, og er frivillig ellers («Ingen sted»).
  - title: frivillig «Hva er det?» (1–40 tegn, `noIdNumber`), vises i stedet for typen («Kurs til 10:00»).
  - remind: påminnelse X min før (0, 5, 10, 15, 30, 60; mangler = 10).
  - start: minutter etter midnatt norsk tid, minutes: 15–720.
  - repeat: `once` (+ `date` = arbeidsdag) | `weekly` (+ `weekday` 1=man … 7=søn) | `weekdays`.
  - Synlig for hele teamet. Bare eier lager og fjerner (admin kan fjerne); ingen endring.

## Dagens plan (valgt 8. des, del 1)
- Ligger i bakgrunnen: 📋 «Min plan» i toppen åpner «Min plan» (`PlanPanel.tsx`), med tallet på dagens
  avtaler. Faste valg i to grupper, «Faste møter» og «Poliklinikker», ligger bak «+ Legg til aktivitet».
  Oversikten (Rikard 9. des: «ting flyter inni hverandre»): «I dag · onsdag» er et eget farget felt
  øverst; under står «Resten av uka · N avtaler ▾» (lukket til man åpner), med én overskrift per dag
  de neste 6 dagene («I morgen · torsdag», «Mandag 14.12») og «Senere» for engangsavtaler lenger frem.
  Hver avtale er et kort med farget kant for typen (ingen merkelapp), klokkeslett til venstre, navn
  og 📍 + sted (Rikard 9. des: typeikonet, f.eks. stetoskop, passet ikke til stedet). Trykk på kortet viser «Hver mandag» + rød «Fjern»; ingen «Fjern» ellers.
  **Skjemaet «Ny avtale» (Rikard 9. des, valg A: nedtrekk som i Google/Apple Kalender, skisse
  https://claude.ai/artifact/Jxaj8bqq52HWxSxTBZx5fb):** type (Møte, Poliklinikk, Fleks, Annet,
  📝 Huskelapp) → «Hva er det?» (frivillig, maks 40, «Ikke skriv pasientinformasjon») → Dag / Fra kl. /
  Varighet → Gjentas? / Påminnelse → Hvor? («Ingen sted», stedene, «+ Nytt sted …» med felt rett under).
  Nedtrekkene er `<select>` på nett (`Dropdown.web.tsx`, telefonens egen liste), knapper i Expo Go
  (`Dropdown.tsx`). Fra kl. = hvert kvarter 07:00–17:45 (`PLAN_STARTS`), foreslått neste hele time
  (`defaultStart`). Dag = de neste 14 dagene. Sted = der jeg står, ellers «Ingen sted».
  **Huskelapp:** bare tekst + tid + påminnelse; ingen sted eller varighet (lagres som 15 min), endrer
  ikke status (ingen «Sett meg Opptatt»-kort), og vises ikke ved navnet mitt i kollegalisten
  (`activeItem` hopper over den). Gamle «Bare i dag» slettes når panelet åpnes.
  Forklaringen om påminnelser vises bare når planen er tom; ellers ligger den bak ⓘ ved «Lukk»
  (Rikard 9. des).
- Varslene er det viktigste (Rikard): `PlanPrompt.tsx` viser banner + lyd ved valgt påminnelse
  (standard 10 min før, `remindBefore`) og ved start,
  og et kort «Sett meg Opptatt på Møterom» / «Nei takk» (fleks: «Sett meg Borte»). Sa man ja,
  kommer «Ferdig – sett meg Ledig» etter slutt (i 30 min). Huskes lokalt per dag
  (`usePlanMemory` i `planStore.ts`).
- Kollegalisten viser «📋 Møte til 10:00» mens en avtale pågår.
- **Poliklinikker fra arbeidsplanen (8. des):** faste valg øverst i «Min plan»
  (`src/config/clinics.ts`: navn, tid, ukedager, sted; aldri hvem). Ett trykk legger dem inn
  som ukentlige avtaler (`clinic`-felt = id), og flere dager kan velges bort. Vises som
  «ORTTEK til 15:00». Endres ved å rette lista. Ort-ger møte er tolket som 08:45–10:15.
  Faste teammøter øverst (8. des): Fagmøte man 14:00–15:00, Sektormøte tir og Seksjonsmøte ons
  12:30–13:15, alle på Møterom (gjettet).
- Logikk i `src/lib/plan.ts` (`planEvents`, `activeItem`, med tester).
- **Del 2 (8. des): påminnelse på låst skjerm.** Varseltjenesten kjøres hvert 5. minutt (cron i
  `push/wrangler.toml`, gjør ingenting 20–06). Den leser med en egen tjenestekonto som bare kan lese
  (`plan-leser`, rollen Cloud Datastore Viewer; GitHub-hemmelighet `FIRESTORE_LESER`, satt inn i
  Cloudflare som `FIRESTORE_READER` ved publisering, `push/src/google.ts`). Per team: én spørring
  `start IN [nå, nå+5, nå+10, nå+15, nå+30, nå+60]` (`slotStarts`), så bare treff koster lesing. Logikk i `push/src/planReminders.ts` (med
  tester): «📋 Møte om 10 min» (eller valgt tid) og «📋 Møte nå … Trykk for å sette deg Opptatt»,
  huskelapp «📝 Bestille utstyr om 10 min» / «… nå», tag `plan-<id>`.
  Sendes til eierens `pushSubs`, uansett status. Uten nøkkelen: bare påminnelser i åpen app.
- Ikke Outlook-synk: krever IKT-godkjenning, og kalendere kan ha pasientinfo.

## Teamchat (valgt 8. des)
- Én felles tråd for teamet, også utenom arbeidstid, i stedet for WhatsApp-gruppen. 💬 i toppen
  (med tall for nye meldinger, «sist sett» huskes lokalt) åpner `ChatScreen.tsx` som egen skjerm.
- Variant A fra skissen (https://claude.ai/artifact/CK42RStCMEamAZvzhoCY65) med ukelinja
  «Fravær denne uka · N borte» øverst (Rikard 9. des: åpen når noen er borte, skjult helt når ingen er
  borte og ingenting skjer i dag; kan lukkes). Hurtigknappene har ikon over kort tekst (Syk, Fravær,
  Bytte, Forsinket, Arrangement) så de står på én rad. Hurtigknapper: 🤒 Syk (I dag / I morgen, etter kl. 14 er I morgen valgt; i dag kan sette deg Borte),
  🌴 Fravær (Ferie/Kurs/Avspasering/Permisjon/Annet, fra–til), 🔁 Bytter vakt (andre svarer
  «Jeg kan», som blir en vanlig melding) og ⏰ Kommer sent (i dag/i morgen, klokkeslett).
- Meldinger slettes **ikke** av seg selv og kan søkes opp (🔍, «Søk lenger tilbake» henter én
  måned om gangen). Man kan slette egne meldinger, admin kan slette alle (trykk på meldingen → Slett → Ja, slett).
- **Fravær og «Syk i dag» slettes når datoen er passert** (Rikard 8. des), og ligger i egen
  samling `absences`, som er tenkt som datakilden for teamkalenderen. Eieren eller admin sletter
  utløpte når chatten åpnes. «Syk» beholdes som ord (Rikard: ansatte deler det de vil).
- Etter «Syk»/fravær: «Husk å si fra til leder som vanlig».
- Data: `teams/{team}/chat/{YYYY-MM}` = `{ msgs: [{ id, uid, name, at, text? | kind: 'bytte'|'sent', day?, sub?, re? }], reacts?, reactMsg?, ordnet?, ordnetAt? }`
  (én lesing per måned; hovedskjermen lytter bare på denne måneden). Reglene: legg til én melding
  bakerst i eget navn (`validChatMsg`), eller fjern én (egen, eller admin). Maks 2000 per måned.
  `teams/{team}/absences/{id}` = `{ uid, name, kind: 'syk'|'fravaer', sub?, from, to, createdAt, reacts? }`.
- Logikk i `src/lib/chat.ts` (med tester), Firestore i `src/lib/chatStore.ts`.
- **Varsel på låst skjerm fra chatten (8. des):** 🔔 i chatten velger «Alle meldinger» / «Fravær
  og bytter» (standard, `viktig`: syk, fravær, vaktbytte og «kommer sent» hele døgnet, andre
  meldinger bare på jobb) / «Bare når jeg er på jobb» / «Aldri». Lagres som `chat` i
  `pushSubs/{uid}` (krever at varsler er slått på under ⚙; `save()` bruker merge så valget beholdes).
  Etter sending kaller `sendChat`/`addAbsence` `notifyChat` (event `chat`, `{type:'msg', month, id}`
  eller `{type:'abs', id}`). Tjenesten leser meldingen med avsenderens innlogging; bare avsenderen,
  innen 3 min. Logikk i `push/src/chatPush.ts` (`planChatPush`, med tester), valgene i
  `src/lib/chatPref.ts`. «Jeg kan» på et vaktbytte er en vanlig melding (ikke «viktig»).
- Leder er foreløpig ikke med, og én admin (Rikard) holder (Rikard 8. des).
- **Chatforbedringer etter beste praksis (Rikard 9. des, rapport https://claude.ai/artifact/RWExF4G2BH8KxSgPHVNQQ1):**
  - Reaksjoner 👍 ✅ ❤️ 😂 🙏: trykk på en melding (eller et fravær) → velg. Vises som «👍 2» under;
    trykk på den for å slå av/på din egen. Gir **ikke** varsel. Lagres som korte id-er
    (`tommel`/`ok`/`hjerte`/`ler`/`takk`): i månedsdokumentet som `reacts.{meldings-id}.{uid}` sammen
    med `reactMsg` = meldings-id (reglene kan ikke hente nøkkelen ut av et sett), og i fraværet som
    `reacts.{uid}`. Reglene (`onlyMyReact`, `validMsgReact`): bare egen nøkkel, kjente verdier.
  - «Nye meldinger»-linje der man slapp sist (`firstUnreadIndex`, «sist sett» fra da chatten ble åpnet),
    og chatten åpner der. Listen følger bare med nedover når man står nederst; ellers vises
    «⬇ Nye meldinger».
  - Sendestatus: meldingen vises med en gang med «Sender…», etter 4 sek «Venter på nett…» (sendes av seg
    selv når nettet kommer, så lenge appen er åpen). Avvist → rød «Ikke sendt» med «Prøv igjen» / «Fjern»
    (`sendChatNow` i chatStore). Hurtigknapper og fravær uten dekning: «Ingen dekning nå. Sendes av seg selv…».
  - «Ordnet ✅» på vaktbytte: den som spurte (eller admin) trykker «✅ Ordnet» på kortet. Da står det
    «har byttet vakt · ✅ Ordnet», «Jeg kan» forsvinner og kalenderen viser ikke byttet. Angres i menyen
    («Ikke ordnet likevel»). Lagres som `ordnet.{meldings-id}` = true i månedsdokumentet, med `ordnetAt` =
    plassen i listen (reglene sjekker eier og type der, `validOrdnet`).
  - Svar på en melding: trykk på meldingen → «↩️ Svar». Feltet får stripen «Svar til Kari», og svaret
    viser et lite sitat. Bare id-en lagres (`re` i meldingen, bare på tekst), aldri en kopi av teksten.
    «Jeg kan» på vaktbytte er et svar på byttet. Den som fikk svar, varsles på låst skjerm uansett
    chatvalg, unntatt «Aldri» (bare når den opprinnelige meldingen er i samme måned; `replyToUid` i
    `planChatPush`).

## Teamkalender (valgt 8. des)
- Erstatter papirkalenderen. Ligger **inne i teamchatten** (Rikard 8. des: papirkalenderen har bare
  slike beskjeder, og faste oppgaver ligger i «Min plan», som forblir personlig og urørt).
- 📅 i chatten (eller «📅 Åpne kalenderen» under «Borte denne uka») viser én uke om gangen
  (`TeamCalendar.tsx`), kan blas 52 uker frem. Per dag: arrangementer (hele dagen først, så
  klokkeslett), hvem som er borte (`absences`), kommer sent og vil bytte vakt (fra chatten).
  Fravær som dekker man–fre står én gang øverst som «Borte hele uka». Helg og passerte dager
  vises bare når noe skjer. Trykk på en linje: hvem som la inn + Slett (eier eller admin).
- «+ Legg til» på en dag: «📌 Arrangement» (hurtigvalg Julelunsj, Fagdag, Internundervisning,
  Teammøte, Samarbeidsmøte, Sosialt, eller kort tekst; klokkeslett time + kvarter eller Hele dagen)
  eller «🌴 Jeg er borte» (samme fravær som i chatten). Hurtigknappen «📌 Arrangement» i chatten
  gjør det samme med dagvalg (60 dager frem).
- **Varighet (Rikard 8. des: «man må kunne sette hvor lenge noe varer»):** med klokkeslett velges
  «Hvor lenge?» (30 min, 1 t, 1,5 t, 2 t, 3 t, 4 t; 1 t er valgt), vist som «12:00–13:00». Med
  «Hele dagen» velges «Til og med» (inntil 14 dager), så arrangementet står på hver dag
  (`eventOn`/`lastDay`) og slettes først etter siste dag.
- Nytt arrangement sendes også som chatmelding «📌 Julelunsj · fre 11. des kl. 12:00»
  (`addEventAndAnnounce`), så varsel følger chatvalget under 🔔 uten ny varsellogikk.
- **«I dag»-linja på hovedskjermen (8. des):** grønn linje under toppen, f.eks. «📌 I dag:
  Julelunsj 12:00 · 2 borte» (`daySummary`), bare når noe skjer. Trykk åpner chatten rett i
  kalenderen (`startInCalendar`). Hovedskjermen lytter på `events` (få dokumenter).
- **Påminnelse 15 min før (Rikard 8. des):** varseltjenesten (samme 5-minutters cron og
  lesekonto `plan-leser` som Min plan) spør per team etter arrangementer med `day` = i dag og
  `start` = nå + 15, og sender «📌 Julelunsj om 15 min · Kl. 12:00» (tag `event-<id>`) til alle
  på jobb i dag (ikke Borte) som har slått på varsler. «Hele dagen» gir ingen påminnelse. Logikk
  i `push/src/eventReminders.ts` (med tester). Uten nøkkelen `FIRESTORE_LESER`: ingen påminnelse.
- Data: `teams/{team}/events/{id}` = `{ uid, name, title, day, start?, minutes?, to?, createdAt }`. title 2–40 tegn
  (fritekst med «Ikke skriv pasientinformasjon», stopper fødselsnummer), start = minutter etter
  midnatt, minutes 15–720 (bare med start), to = siste dag (bare uten start, etter day). Alle medlemmer lager; ingen endring; eier eller admin sletter. Passerte slettes når
  kalenderen åpnes (av eier/admin). Logikk i `src/lib/calendar.ts` (med tester), Firestore i
  `src/lib/calendarStore.ts`.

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

## Testbank Fysio (8. des)
- Rikards egen testside (CFS, Berg, TUG, SPPB m.m. med normverdier og ferdig DIPS-tekst) utvikles i
  hans eget repo og ligger på https://drakir-dev.github.io/testbank/. «🧪 Åpne Testbank» under ⚙
  (`src/lib/testbank.ts`) åpner den adressen, så teamet alltid får nyeste versjon.
  `public/testbank.html` sender bare videre dit (for gamle lenker).
- Testbanken skal **aldri** kobles til Hjelpe(h)ånd sin Firebase eller sende pasientdata.

## Arbeidsdag og nattlig nullstilling
- `workDay` = datoen (YYYY-MM-DD) i Europe/Oslo, der klokkeslett før 03.00 norsk tid hører
  til dagen før. Regnes fra norsk klokke (ikke «nå minus 3 timer»), så sommertid blir riktig.
- Medlem med annen `workDay` enn dagens vises som Ikke på jobb.
- Forespørsler med annen `workDay` enn dagens vises ikke.
- Når appen starter eller kommer tilbake i forgrunnen og egen `workDay` er gammel:
  skriv status `ikke_pa_jobb` og ny `workDay`.
- All logikk for arbeidsdag ligger i én fil (`src/lib/workDay.ts`) med enhetstester.
  Den lages før hovedskjermen.

## Glemt status
- Er status Ledig, Opptatt eller Pause og `updatedAt` eldre enn 3 timer, vises personen som
  «Usikker (sist oppdatert kl. HH:MM)» i grått, og regnes ikke som Ledig.
- Selv får man «Er du fortsatt Ledig?» med en «Ja»-knapp i toppen (skriver samme status på nytt).

## Hjelpeforespørsler
- «Be om hjelp» viser seks store hurtigknapper (Forflytning, Tungt løft, Noen må ta pasienter,
  Nye i DIPS, Spørsmål, Annet). Etter valget kommer ett kort (Rikard 9. des, skisse A
  https://claude.ai/artifact/HeBhosY6PjHHg2VeHcPHqK): antall/tekst der det trengs, så linja
  «Hvor?  S205 · rom 07 ▾» (mitt sted på forhånd; trykk åpner postene, rom, «Ingen bestemt plass»;
  oppdaterer også mitt sted), så «Til hvem?» med Ledige (N) / Alle på jobb / Én person (liste over
  alle på jobb; ikke for Tungt løft), og nederst bare «Send». Fortsatt to trykk når alt stemmer.
  «Til hvem?» erstatter avkrysningen «Varsle alle på jobb». «Noen må ta pasienter» spør om antall (1–6),
  «Tungt løft» om antall hjelpere (1–4), «Spørsmål» og «Annet» gir et frivillig tekstfelt. Mitt sted følger med automatisk.
- Alle på jobb ser åpne forespørsler. Varsel (lyd + vibrasjon der det støttes + banner) bare
  til dem med status Ledig.
- En knapp «Test varsel» lar hver person sjekke lyd og banner på sin egen telefon.
  (iPhone-nettlesere kan ikke vibrere, og lyd virker først etter at man har trykket i appen.)
- «Jeg kommer» kjøres som Firestore-transaksjon: legger meg til i hjelperlisten. Når listen er
  full (`helpersNeeded`), blir state `accepted`. Aldri flere hjelpere enn det trengs.
- «Jeg kommer» setter meg Opptatt (valgt 8. des). Hjelpekortet har «Ferdig – sett meg Ledig».
  Avslutter den som spurte mens jeg fortsatt er Opptatt, spør appen «Ferdig med å hjelpe?»
  (Ferdig / Nei, fortsatt opptatt). Dette huskes bare lokalt på enheten (`src/lib/helpMemory.ts`,
  med tester), og glemmes når jeg selv bytter status.
- Sted og rom er frivillig i alle forespørsler (tilbakemelding 8. des): «Uten rom» og «Ingen
  bestemt plass» under stedsknappene. Uten sted endres ikke mitt eget sted.
- «Noen må ta pasienter»: stedet er valgfritt (pasientene kan ligge over hele sykehuset, valgt
  8. des). Uten valg lagres `place: 'flere_steder'` (`NO_PLACE`), vist som «Flere steder». Velges
  et sted, endres ikke mitt eget sted.
- Er ingen andre Ledig, er «Varsle alle på jobb» valgt på forhånd.
- **Ledig kapasitet (valgt 8. des, «begge deler»):** «🙋 Jeg kan ta pasienter» under hjelpeknappene.
  Velg 1–6, så står «Kan ta 2 pas.» ved navnet (`canTake`). Kortet har «Varsle alle på jobb», som
  sender en forespørsel med `kind: 'kapasitet'` og `notifyAll` (vises som «TILBYR HJELP» med
  «Ja, ta mine pasienter»; å ta imot gjør deg ikke Opptatt). Velger noen «Noen må ta pasienter»,
  vises «Har plass nå: Kari (2)». Overskrifter på varsler: `newAlertTitle`/`answerTitle` i helpKinds.
- **«🙋 Jeg kan hjelpe» (Rikard 9. des, erstatter knappen «Jeg kan ta pasienter»):** knappen åpner
  ett skjema (Rikard 9. des: «Hjelpe med noe» lot deg ikke velge eller skrive noe): frivillig antall
  pasienter (1–6, trykk igjen for å fjerne) og frivillig kort tekst («Hva kan du hjelpe med?», maks 80,
  «Ikke skriv pasientinformasjon», stopper fødselsnummer), så «Varsle alle på jobb» eller lenken
  «Bare vis det ved navnet mitt». Med antall: merket «Kan ta X» og tilbudet `kapasitet`; uten antall:
  merket «Kan hjelpe» (`canHelp: true`, `setMyCanHelp`) og tilbudet `kind: 'kanhjelpe'`. Teksten lagres
  som `note` på tilbudet (reglene tillater `note` på `kapasitet` og `kanhjelpe`), ikke på medlemmet.
  Ett merke om gangen, nullstilles om natten.
  Andre ser grønt «TILBYR HJELP · Andrea · Kan hjelpe» med teksten og «Ja, trenger hjelp», som åpner «Spør
  Andrea» (hjelpetypene rettet direkte til henne, `askTarget.offer`). Kortet og merket vises bare
  mens hun er Ledig. Varsel: «🙋 Andrea er ledig og kan hjelpe». Tidligere skrev folk «Noen som
  trenger hjelp?» under «Spørsmål», som ble en forespørsel med «Jeg kommer» (feil vei).
- **Ta noen av pasientene (Rikard 9. des):** på «Noen må ta 3 pasienter» og «Kan ta 2 pasienter»
  velger den som svarer hvor mange («Hvor mange tar du?» / «Hvor mange skal Vilde ta?» med knappene
  «Ta 1 · Ta 2 · Alle 3»; ett trykk). Er det bare 1 igjen: «Jeg tar pasienten» / «Ja, ta 1 av mine».
  Kortet blir stående for de andre med det som gjenstår («Eva · Trenger at noen tar 2 pasienter»,
  «Kari tar 1 allerede»; tilbud: «Har allerede 1 pasient fra Kari»). Den som spurte får varsel
  «✓ Kari tar 1 pasient» med «Trenger fortsatt 2 pasienter» (tilbud: «✓ Kari vil at du tar 1
  pasient», «Kan ta 1 til»), og merket «Kan ta X» ved navnet følger med nedover. Hjelperen ser
  «Du tar 1 pasient for Eva». Samme person kan bare svare én gang. «Kommer om 5 min» vises ikke
  på pasientkort. Logikk: `acceptRequest(…, take)`, `shownCount`/`takersText`/`tookAt` i
  `requestTypes.ts`, `leftText`/`answerTitle` i `helpKinds.ts`.
- **Angre og «Jeg kan likevel ikke» (Rikard 9. des: «tok automatisk alle, kunne ikke angre»):**
  etter «Jeg kommer», «Ta 1», «Alle 3» eller «Ja, ta mine pasienter» står en stripe øverst i 10 sek:
  «✓ Du tar 1 pasient for Eva · Angre (9)». Senere har hjelpekortet lenken «Jeg kan likevel ikke
  (gi tilbake 1)». Begge tar meg ut av hjelperlisten (`withdrawRequest` i requests.ts, transaksjon),
  legger det jeg tok tilbake i `left`, og forespørselen blir `open` igjen. Satte «Jeg kommer» meg
  Opptatt, går jeg tilbake til forrige status (Angre) eller Ledig (likevel ikke). Gir ikke varsel;
  kortet til den som spurte oppdateres bare. Virker ikke når forespørselen er avsluttet.
- **«Kan ikke nå – skjul» (Rikard 9. des: «si at jeg ikke har kapasitet uten at det går varsel»):**
  liten grå lenke nederst på andres kort i «Trenger hjelp nå» (på tilbud: «Trenger ikke nå – skjul»).
  Kortet forsvinner bare for meg, og banneret lukkes. Ingen får beskjed, og ingenting skrives til
  Firestore: skjulte id-er huskes på enheten for dagens arbeidsdag (`src/lib/hiddenRequests.ts`).
  Skjulte gir ingen nye varsler i åpen app (heller ikke når jeg blir Ledig, eller om nye svar;
  `hidden` i `computeAlerts`), og varsler ikke når de vises igjen. Under kortene står
  «1 skjult forespørsel · Vis igjen». Varselet på låst skjerm er allerede sendt og påvirkes ikke.
- **«Kan ta X» følger tilbudet (Rikard 9. des: merket sto igjen etter at han ga Vilde 2):**
  `canTakeNow` i requestTypes.ts regner merket ut fra det nyeste tilbudet (`kapasitet`, ikke avsluttet):
  det som gjenstår (`left`), eller ingenting når alt er tatt (gamle tilbud uten `left`: når det er tatt
  imot). Kollegalisten og «Har plass nå» bruker dette med en gang, også før eieren åpner appen. Eierens
  app retter selve `canTake`. Velger man nytt antall, avsluttes gamle tilbud først (`closeMyOffers`).
- **Nye i DIPS (Rikard 9. des):** den som sjekker DIPS (journalsystemet) og ikke kan ta alle selv,
  trykker «📋 Nye i DIPS» under «Be om hjelp», velger antall (1–6, aldri hvem) og trykker «Send – DIPS». Stedet er alltid DIPS
  (`DIPS_PLACE` = `dips` i places.ts, ikke i stedslista; Rikard 9. des), så det er ingen stedsvalg. «Varsle
  alle på jobb» er valgt på forhånd, og «Har plass nå: Kari (2)» vises. Kortet heter «NYE I DIPS ·
  NOEN MED KAPASITET?» («Kari · 3 nye i DIPS til vurdering») og tas med «Ta 1 · Ta 2 · Alle 3» som
  over. Å ta en fra DIPS setter deg ikke Opptatt (vurderes senere; `NOT_BUSY_KINDS`), kortet dempes
  ikke når du er Opptatt, og hjelpekortet har «Skjul». Varsel: «📋 Nye i DIPS – fra Kari» og
  «✓ Ola tar 1 pasient fra DIPS».
  **Sist sjekket DIPS (Rikard 9. des):** under hjelpeknappene står «📋 Sist sjekket DIPS 11:40 ·
  Rikard · ingen nye» (eller «3 nye»; «DIPS er ikke sjekket i appen i dag») med knappen «✓ Sjekket,
  ingen nye». Å sende «Nye i DIPS» oppdaterer linja også. Ett dokument `teams/{team}/status/dips` =
  `{ uid, name, count (0–10), at, workDay }`; alle medlemmer skriver i eget navn (reglene). Logikk i
  `src/lib/dips.ts` (med tester), Firestore i `src/lib/dipsStore.ts`.
- Er jeg Opptatt, vises «Trenger hjelp nå» dempet («Svar bare hvis du kan gå nå»).
- Den som spurte får banner + vibrasjon når noen svarer, og kan «Avslutte» (`closed`) når som helst.
- Ingen automatisk lukking utover nattlig nullstilling.
- **Fritekstsvar (valgt 8. des, «begge deler»):** «Trenger hjelp nå»-kortene er kompakte
  (UX-gjennomgang 8. des): «Jeg kommer» og «Svar ▾» på én rad. «Svar ▾» viser hurtigvalgene
  «Kommer om 5 min» / «Kommer om 10 min» (kommer + svar i én transaksjon) og et
  kort felt (maks 80, «Ikke skriv pasientinformasjon») uten å love å komme.
  Åpnet panel (Rikard 9. des: «veldig rotete»): «Jeg kommer», så «Kommer om [5 min] [10 min]» på én
  rad, så feltet «Eller skriv et kort svar» med «Send» ved siden av, og en liten grå linje
  «Ikke skriv pasientinformasjon» (rød ved fødselsnummer) med «Lukk ▴». Tastaturet åpnes ikke av seg selv. Svarene vises på alle
  kortene (`src/components/Replies.tsx`). Varsel om nye svar går til de som er med i samtalen
  (`inConversation` i alerts.ts: spørren og hjelperne, og mens den er åpen også den spurte og
  tidligere svarere). Push-hendelsen `svar` sendes bare av den som skrev siste svar; «kommer»-varselet
  tar med svaret hjelperen skrev samtidig.
- Ikke varsle deg selv om egen forespørsel.
- **Varsler på låst skjerm (steg 10, valgt 8. des): web push.**
  - Appen: `public/sw.js` (service worker viser varselet), `src/lib/push.web.ts` (abonnement,
    `notifyPush`), `src/components/PushControl.tsx` (kort «Få varsel selv om telefonen er låst»
    på hovedskjermen til man velger, og av/på under ⚙). Expo Go: `push.ts` gjør ingenting.
  - Abonnement i `teams/{team}/pushSubs/{uid}`: `{ endpoint, p256dh, auth, updatedAt }`.
    Bare eier skriver; alle medlemmer leser (tjenesten leser med avsenderens innlogging).
  - Etter «Be om hjelp» kaller appen `notifyPush(team, id, 'ny')`, etter «Jeg kommer»
    `notifyPush(team, id, 'kommer')`.
  - Tjenesten (`push/src/index.ts`, Cloudflare Workers gratis): har ingen egen databasetilgang.
    Den leser Firestore REST med brukerens ID-token, så reglene gjelder. Hvem som varsles og
    teksten bestemmes i `push/src/logic.ts` (`planPush`, samme regler som `shouldAlertMe`, med
    tester): «ny» bare fra avsender, mens åpen og under 3 min gammel; «kommer» bare fra en hjelper.
    Bibliotek: `@block65/webcrypto-web-push` (aes128gcm + VAPID, virker med Apple).
  - VAPID-nøkkelen lages automatisk av publiseringen første gang og ligger bare som hemmelighet
    i Cloudflare. Adressen til tjenesten settes inn som `EXPO_PUBLIC_PUSH_URL` ved bygg.
  - iPhone: bare fra hjemskjerm-appen (iOS 16.4+), og «Slå på varsler» må trykkes (krav fra Apple).
  - Lokalt: `cd push && npx wrangler dev` med `push/.dev.vars` (ikke i Git). Playwright sin
    Chromium kan ikke abonnere på push, så e2e-tester stubber `PushManager`.
- Varsler i åpen app (steg 8): logikken i `src/lib/alerts.ts` (`computeAlerts`, med tester),
  `src/lib/useHelpAlerts.ts` (banner, lyd, vibrasjon), lyd i `src/lib/sound.web.ts` (Web Audio,
  ingen lydfil; låses opp ved første trykk). Expo Go har ingen lyd ennå (`sound.ts`), bare
  vibrasjon og banner. Den som blir Ledig mens en forespørsel står åpen, får varsel da.
- Kode: `src/lib/requests.ts` (lesing, sending, transaksjon, `splitRequests` med tester),
  `src/components/HelpSection.tsx` (øverst på hovedskjermen), typene i `src/config/helpKinds.ts`.
  Hovedskjermen viser: min aktive forespørsel med «Avslutt», det jeg har sagt «Jeg kommer» til,
  og andres åpne forespørsler eldste først (høyst 2 kort, resten bak «+N forespørsler til»). Tatte forespørsler vises bare for spørren og hjelperen.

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

## Gratisgrenser
- Spark kan aldri gi regning, men går kvoten tom stopper appen til kvoten nullstilles
  (rundt midnatt Stillehavstid, ca. kl. 09 norsk tid).
- Skriv aldri til Firestore i en løkke eller for hvert tastetrykk. Lytt bare på det som vises.
- Kontakt med serveren (`src/lib/connection.ts`, `ConnectionBanner`): alle lyttere sender feil til
  `reportListenError` (aldri «tom liste» eller «forlatt teamet» ved feil). Medlemslisten melder
  `fromCache`, og nettleserens online/offline følges. Uten nett vises en gul melding etter noen
  sekunder; ved feil eller brukt kvote («resource-exhausted») en knapp «Last inn på nytt».

## Personvern
- Bruk er frivillig, og kallenavn er greit.
- Lagre så lite som mulig. Alle data slettes etter testen.
- Velkommen-skjermen sier: ikke bruk privat nettlesing (da blir du en ny bruker hver gang).
- Nye medlemmer merkes «Ny i dag» i kollegalisten, så falske medlemmer blir lagt merke til.
- Rydding (valgt 8. des, «begge deler»): kolleger som ikke har brukt appen på 14 dager
  (`updatedAt`, `src/lib/inactive.ts`) skjules fra kollegalisten. Admin (`admins` i team-dokumentet)
  får «Fjern kolleger» under ⚙ (`AdminMembers.tsx`), som sletter medlemsdokumentet og
  varselabonnementet. Reglene: `isAdmin(team)` gir lov til å slette andres `members` og `pushSubs`.
  Den som fjernes kan bli med igjen med lenken.
- **Gjenopprettingskode (Rikard 9. des, «kombinasjon»):** hver bruker får automatisk en kode på 8 tegn
  (`K7QM-4XTB`, uten I/O/0/1, `src/lib/recovery.ts`), lagret i `teams/{team}/recovery/{uid}` =
  `{ code, createdAt }` og vist under ⚙ «🔑 Din gjenopprettingskode» (ta skjermbilde). Reglene: bare
  eieren lager/leser; admin kan lese og slette (reserve når koden er borte: «Kode» i Fjern kolleger).
  Med koden («Har du vært med før?» på velkomstskjermen) sender appen teamkode + kode til
  varseltjenesten (`POST /gjenopprett`, `push/src/recover.ts`), som slår opp koden med lesenøkkelen
  (`FIRESTORE_LESER`) og gir tilbake en Firebase custom token for den gamle brukeren
  (`customToken` i `push/src/google.ts`). Da er man samme bruker igjen, så alt følger med (Min plan,
  chat, fravær, varselvalg, admin). Uten nøkkelen virker ikke koden.
- **«Er du Kari fra før?» (`duplicates.ts`, `OldMeCard.tsx`):** når en ny bruker har samme navn som en
  eldre som ikke er brukt siden, vises kortet øverst med kodefeltet. Uten kode skjer ingenting, så
  ingen kan ta over en annens navn. «Nei, vi er to» huskes på enheten. Ved gjenoppretting slettes den
  nye, doble brukeren først. Admin ser «samme navn som en annen» i Fjern kolleger.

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

## Design
- Design F (valgt 8. des, erstatter teal-designet): én blåfarge for knapper og topp
  (`primary` #0369A1, `brand` #075985), lys blå bakgrunn, hvite kort med myk skygge. Alt ligger i
  `src/components/ui.tsx` (`colors`, `radius`, `shadow`, `Card`, `SectionLabel`, `BigButton`,
  `Avatar`, `CallButton`). Bruk disse i stedet for nye farger i hver fil. Ikoner i
  `src/components/icons.tsx` (react-native-svg).
- Toppen (`TopBar.tsx`): blått felt med teamnavn, «Hei, navn» og «N ledige» (hopper til fanen
  Ledige), så stedsknappen (åpner «Hvor er du?»).
- **Bunnmeny (Rikard 9. des, idé fra Samønsk):** `BottomNav.tsx` er en flytende hvit pille nederst
  med Hjem · Min plan · Chat · Meny (strek-ikon + tekst, tall for dagens avtaler og nye meldinger).
  Min plan og Meny åpner panelene øverst på hjem som før; Chat åpner chatskjermen (der vises ikke
  menyen). Den faste «Be om hjelp»-knappen står rett over bunnmenyen. Chatten har også tekst under knappene (Kalender,
  Søk, Varsler); tilbake er en tydelig pil ‹ rett før tittelen, som i WhatsApp (Rikard 9. des: den runde
  knappen med tynn ← så rar ut; `ChevronLeft` i icons.tsx). 📅 betyr bare teamkalenderen; Min plan bruker 📋 overalt. Under: smal statusstripe med fire valg
  (Ledig/Opptatt/Pause/Borte), der valgt har statusfargen.
- Hjelp: «Trenger hjelp nå»-kort øverst, så «Be om hjelp» med hjelpetypene som fliser to i bredden.
  Er hjelpetypene utenfor skjermen, står en fast blå knapp «Be om hjelp» nederst som hopper dit
  (valgt 8. des, UX-gjennomgang; `askRef` + `measureInWindow` i HomeScreen).
  Er man Borte (også rett etter «Bli med»), står kortet «Er du på jobb nå?» øverst med
  «Ja – start vakt og sett meg Ledig»; står stedet på Annet, åpner «Hvor er du?» etterpå. Mens man
  er Borte er andres forespørsler samlet i én linje «N kolleger trenger hjelp nå · Vis», og «Spør»
  vises ikke (UX-gjennomgang 8. des).
- Kollegalisten viser alle i teamet (også Ikke på jobb, nedtonet nederst), med faner
  Alle / Ledige («Bare min post» er fjernet, Rikard 9. des: den ble ikke brukt). Rydding av listen (tilbakemelding 8. des):
  to linjer per person (navn + klokkeslett for siste oppdatering; status + sted), «Spør» er en smal
  kantknapp (har noen i lista telefonnummer, står det tom plass der 📞 mangler, så «Spør» står på
  linje; Rikard 9. des), Usikker og Borte samles nederst i «Ikke aktive nå (N)» som er lukket til man åpner den,
  og merket «Ny» vises bare når de fleste i teamet ikke er nye. Ikke på jobb heter «Borte» overalt i appen. Initialer i
  statusfarge, «Spør»-knapp ved de som er Ledig, og 📞 når nummer finnes.
- **App-ikon (Rikard 9. des, forslag 2 på lerretet https://claude.ai/artifact/2p2CNXrz4vfmC9cP5RD1q2):**
  hvit hånd i luften (strek) på blå toning #075985 → #0284C7, med oransje prikk øverst til høyre.
  Alle størrelser i `public/` og `assets/images/` er laget fra samme SVG. Hjemskjerm-ikonet på
  telefonen byttes først når appen fjernes og legges til på nytt.
- **Lett vibrasjon (Rikard 9. des, idé fra Samønsk):** `tapFeedback()` (`src/lib/haptics.ts`, 15 ms)
  ved statusvalg, «Jeg kommer»/«Ta N» og «Send». Bare Android; iPhone-nettlesere kan ikke vibrere.
- **Strek-ikoner i stedet for emoji (Rikard 9. des, idé fra Samønsk, skisse
  https://claude.ai/artifact/2p2CNXrz4vfmC9cP5RD1q2):** `Icon name=…` i `src/components/icons.tsx`
  (plan, chat, menu, home, calendar, search, bell, hand, phone, sick, away, swap, clock, pin). Brukes i
  knapper og merkelapper (toppen, chatten, «I dag», «Jeg kan hjelpe», Ring, Svar). Emoji står fortsatt i
  varseltekster og chatmeldinger. Nytt ikon: legg en sti i `PATHS`.
- **Sterk farge der det haster:** «Trenger hjelp nå»-kort (ikke dempet, ikke tilbud eller DIPS) har en
  oransje topp (`colors.urgent` #C2410C, hvit tekst, lik i lys og mørk) med type, navn og sted; resten
  av kortet er hvitt. Oransje er ledig fordi grønt, rødt og gult er statusfarger.
- Tilgjengelighet: bruk `aria-checked`/`aria-selected`/`aria-expanded`, ikke `accessibilityState`
  (react-native-web viser ikke `accessibilityState` til skjermlesere).
- Store trykkflater (minst 48 px), tydelige farger: Ledig grønn, Opptatt rød, Pause gul,
  Ikke på jobb grå. Tekst i tillegg til farge (fargeblinde).
- **Skrift (Rikard 9. des: «vurder font, størrelse og tykkelse kritisk»):** telefonens egen skrift
  (Roboto / San Francisco), og bare seks nivåer i `src/config/typography.ts`: `font.display` 28/800,
  `font.title` 22/800, `font.heading` 18/700, `font.body` 16/500, `font.small` 14/500, `font.label`
  12/700. Bruk `...font.body` i stilene, aldri egne `fontSize`-tall (unntak: logo, emoji, pil-tegn,
  koden). Fremhevet tekst i body/small får `fontWeight: '700'`. Vanlig tekst er 500, ikke 400
  (400 så tynn og «fremmed» ut ved siden av de fete knappene). Før var det 17 størrelser og 5 tykkelser.
- «Sist sjekket DIPS» står under egen overskrift «DIPS», etter «🙋 Jeg kan hjelpe» (Rikard 9. des: rett under
  hjelpeknappene så den ut som en del av «Be om hjelp»). Den er én kompakt rad: DIPS-ikon, «DIPS sjekket 13:18» (fet) over «Rikard · ingen
  nye» (grå), og liten knapp «✓ Ingen nye» til høyre (`dipsCheckLines`).
- Kodeformat: Prettier (`.prettierrc`: enkle anførselstegn, 100 tegn).
- Fungerer i stående format på telefon og smalt vindu i nettleser, også med stor skrift.
  Smal skjerm og stor skrift (UX-gjennomgang 8. des, S25): toppen er bygget i rader (knapper med
  tekst øverst til høyre, så «Hei», så sted + «N ledige nå» på egen rad), hjelpetypene blir én
  kolonne under ca. 340 px (`minWidth: 165`), og kollegaradene har fast høyre kolonne (under
  380 px står «Spør» over 📞; klokkeslettet står i statuslinja). Test med 360 px og 130 % skrift.
- Kontrast (WCAG AA): grå tekst `muted` #556274, Usikker #78716C, mørk tekst på gule initialer
  (`Avatar textColor`), statusstripen har mørk bakgrunn bak hvit tekst, «Spør» er 44 px høy.
- **Mørk modus (valgt 8. des, UX-gjennomgang nr. 6):** følger telefonen («Som telefonen»), med valget
  Som telefonen / Lys / Mørk under ⚙ «Meny» → «Utseende» (huskes bare på enheten, `hh-theme` i
  nettleserlagringen). Alle farger ligger i `src/config/theme.ts` (`lightPalette`, `darkPalette`, samme
  nøkler, kontrasten testes i `tests/theme.test.ts`). `colors` (`src/config/colors.ts`) er CSS-variabler
  på nett (`var(--c-text)`), så hele appen bytter uten ny tegning; `src/lib/themeMode.web.ts` legger inn
  fargene og setter `data-theme` på `<html>`. Expo Go har bare lyse farger. Skriv aldri fargekoder
  rett i komponentene: legg en ny farge i begge paletter. Hvit tekst på farget knapp (`'#FFFFFF'`) og
  statusfargene er like i begge moduser. `colors.primary` er for flater, `colors.link` for blå tekst.
  `public/index.html` har `color-scheme: light dark`, så Samsung/Chrome ikke mørklegger appen selv.

## Arbeidsmåte
- Ett steg om gangen, så Rikard kan teste mellom hvert.
- Etter hvert steg: kjør typesjekk og tester, forklar hvordan Rikard tester, og commit + push
  til GitHub med en kort norsk melding.
