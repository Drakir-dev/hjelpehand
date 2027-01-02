---
name: Teamchat og teamkalender
description: Les når du endrer chatten, fravær, vaktbytte eller teamkalenderen.
---

# Teamchat og teamkalender

Flyttet fra CLAUDE.md 9. des (CLAUDE.md skal være kort). Beslutninger står med dato og hvem som valgte.

## Teamchat (valgt 8. des)
- **Ny chatside (Rikard 10. des, skisse `design/chat-side/for-etter.png` i prosjektfilene):** egen side
  i samme stil som Min plan og Meny. Bunnmenyen vises i chatten (ingen tilbake-pil); den skjules bare
  når tastaturet er oppe (`useKeyboardOpen` i `src/lib/keyboard.ts`). Toppen: stor tittel «Teamchat» og
  ett rundt Søk-ikon. Under: fanene **Meldinger | Kalender**. Kalender-fanen har «+ Arrangement» øverst
  (flyttet fra hurtigknappene). Fire like hvite hurtigknapper: Syk · Fravær · Bytte vakt · Forsinket.
  Ingen emoji i knapper eller systemkort (fargestripe + tekst i stedet). Ukelinja «N borte denne uka»
  er en lukket rad til man åpner den. Varselvalget for chatten er flyttet til **Meny › Varsler**
  (`ChatPrefControl.tsx`). Min plan har raden «Teamkalender» (med «I dag: …») som åpner Kalender-fanen:
  Rikard var usikker på om kalenderen hører til chatten eller Min plan, så den nås fra begge.
  Rikard 10. des («teksten er veldig stor»): tittel `font.title`, meldinger `font.body` (16, ikke fet),
  faner, ukelinje, reaksjoner og små knapper `font.small`, skrivefelt `font.body`.
- **«Sett av N» (Rikard 10. des, bare antall):** under egne meldinger står «08:22 · Sett av 3» = hvor
  mange andre som har hatt chatten åpen etter at meldingen kom (`seenCount` i `chat.ts`). Aldri hvem.
  Lagres i `teams/{team}/chatSeen/{uid}` = `{ at }` (servertid), skrevet når chatten åpnes og når en ny
  melding kommer mens den er åpen og synlig (`markChatSeenBy`). Eget dokument så `updatedAt` i
  medlemmet (status-alder) ikke røres. Lyttes på bare mens chatten er åpen.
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
- **Varsel på låst skjerm fra chatten (8. des):** Meny › Varsler (før 10. des: 🔔 i chatten) velger «Alle meldinger» (standard
  fra 14. des, `alltid`: hele døgnet) / «Fravær og bytter» (standard til 14. des, `viktig`: syk, fravær, vaktbytte og «kommer sent» hele døgnet, andre
  meldinger bare på jobb) / «Bare når jeg er på jobb» / «Aldri». Lagres som `chat` i
  `pushSubs/{uid}` (krever at varsler er slått på under ⚙; `save()` bruker merge så valget beholdes).
  Etter sending kaller `sendChat`/`addAbsence` `notifyChat` (event `chat`, `{type:'msg', month, id}`
  eller `{type:'abs', id}`). Tjenesten leser meldingen med avsenderens innlogging; bare avsenderen,
  innen 3 min. Logikk i `push/src/chatPush.ts` (`planChatPush`, med tester), valgene i
  `src/lib/chatPref.ts`. «Jeg kan» på et vaktbytte er en vanlig melding (ikke «viktig»).
  Rikard 14. des: varsel skal gjelde chatten hele døgnet → `DEFAULT_CHAT_PREF = 'alltid'`. `chat`
  lagres bare når man selv velger, så alle som aldri har valgt flyttes automatisk (app og tjeneste);
  de som aktivt valgte noe annet beholder valget.
- Leder er foreløpig ikke med, og én admin (Rikard) holder (Rikard 8. des).
- **Chatforbedringer etter beste praksis (Rikard 9. des, rapport https://claude.ai/artifact/RWExF4G2BH8KxSgPHVNQQ1):**
  - Reaksjoner 👍 ✅ ❤️ 😂 🙏: trykk på en melding (eller et fravær) → velg. Vises som «👍 2» under;
    trykk på den for å slå av/på din egen. Gir **ikke** varsel. Lagres som korte id-er
    (`tommel`/`ok`/`hjerte`/`ler`/`takk`): i månedsdokumentet som `reacts.{meldings-id}.{uid}` sammen
    med `reactMsg` = meldings-id (reglene kan ikke hente nøkkelen ut av et sett), og i fraværet som
    `reacts.{uid}`. Reglene (`onlyMyReact`, `validMsgReact`): bare egen nøkkel, kjente verdier.
  - **Meldingsmenyen (Rikard 10. des: «litt stort og uoversiktlig»):** trykk på en melding gir én
    smal rad rett under: fem emoji (44 px), skillestrek, Svar (pil) og Slett (søppelbøtte, bare eier
    eller admin). Slett blir «Ja, slett» i samme rad. Hvem som reagerte står på én grå linje under.
    Meldingen blir svakt markert. Trykk på meldingen igjen, ved siden av, eller i skrivefeltet lukker.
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
- Fanen «Kalender» i chatten (eller «Åpne kalenderen» under ukelinja, «Teamkalender» i Min plan) viser én uke om gangen
  (`TeamCalendar.tsx`), kan blas 52 uker frem. Per dag: arrangementer (hele dagen først, så
  klokkeslett), hvem som er borte (`absences`), kommer sent og vil bytte vakt (fra chatten).
  Fravær som dekker man–fre står én gang øverst som «Borte hele uka». Helg og passerte dager
  vises bare når noe skjer. Trykk på en linje: hvem som la inn + Endre og Slett (eier eller admin).
- **Endre (Rikard 11. des: «redigere i stedet for å slette og lage nytt»):** «Endre» åpner samme
  skjema som da det ble laget, ferdig utfylt, med «Lagre endring». Arrangement: tittel, dag, tid,
  varighet og til og med (`updateEventAndAnnounce`). Ingen ny chatmelding (Rikard 11. des: «for mye
  info» med «✏️ Endret» for hver endring): den opprinnelige «📌 …»-meldingen får ny tekst og «endret»
  (`replaceOwnChatText`, denne og forrige måned), hvis den finnes og er min. Ellers viser bare
  kalenderen endringen. Fravær: type (også Syk), fra og til og med
  (`updateAbsence`), uten ny chatmelding (fraværskortet i chatten viser de nye datoene).
  Reglene krever samme felt og krav som ved ny (`validEvent`/`validAbsence`), at hvem og
  `createdAt` ikke endres, og `editedAt` = servertid.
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
  Valgfritt fra 18. des (Rikard): avkrysningen «Send melding og varsel i chatten» (het «Si fra i chatten» til 2. jan) i skjemaet, på som standard.
  Uten kryss står arrangementet bare i kalenderen (ingen melding, ingen varsel). Fravær vises
  fortsatt alltid i chatten.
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
  midnatt, minutes 15–720 (bare med start), to = siste dag (bare uten start, etter day). Alle medlemmer lager; eier eller admin endrer (`editedAt`) og sletter. Passerte slettes når
  kalenderen åpnes (av eier/admin). Logikk i `src/lib/calendar.ts` (med tester), Firestore i
  `src/lib/calendarStore.ts`.
- **10. des (Rikard: «knotete»):** «Nytt arrangement» i to steg: 1 Hva skjer (forslag går rett videre, eller skriv selv + «Neste»), 2 Når (Hele dagen → «Til og med» i nedtrekk, eller Klokkeslett → «Fra kl.» og «Varighet» i nedtrekk), så Lagre. Dager som er over i inneværende uke skjules helt; eldre uker vises som før.

## Endre egen melding (Rikard 11. des)
- Trykk på egen tekstmelding → «Endre meldingen» under reaksjonslinja. Teksten legges i
  skrivefeltet med linja «Endrer meldingen din ✕», og send-knappen blir en hake. Meldingen får
  `edited: true` og viser «endret» ved klokkeslettet. Hurtigknapp-meldinger (bytte, forsinket)
  endres ikke. `editChat` skriver hele månedslisten i en transaksjon med `editAt` = plassen;
  reglene (`validChatEdit`) krever eget svar, bare ny tekst (1–200, uten fødselsnummer) og at
  resten av listen er lik.

## Ny kalendervisning: ukestripe (Rikard 11. des, skisse A)
- Tre skisser (prosjektfilene `design/kalender-skisser/`), Rikard valgte A: kort med ukestripe
  (M–S, «Uke 50 / 7.–13. des», piler) og prikker under hver dag (blå arrangement, lilla borte,
  burgunder syk, oransje kommer sent/bytte; høyst tre, `dayDots`). Trykk på en dag viser bare
  den dagen. Under: «N borte i dag» med rundinger (initialer) når noen er borte, så dagens
  tittel med «+ Legg til», og en tidslinje (tid · fargestrek · tittel og undertekst, `entryParts`).
  Erstatter «Borte hele uka» og ett kort per dag. «+ Arrangement» øverst er fjernet: «+ Legg til»
  ved den valgte dagen gjør det samme.

## Meldinger i samme stil som kalenderen (Rikard 11. des)
- Skisse `design/kalender-skisser/meldinger-for-etter.png` (prosjektfilene), Rikard sa ja.
- Ukelinja «N borte denne uka» (som kunne åpnes) er byttet med kortet fra kalenderen: rundinger med
  initialer (lilla borte, burgunder syk), «N borte i dag», navnene og dagens arrangementer. Trykk
  åpner Kalender-fanen. Vises bare når noen er borte eller noe skjer i dag.
- Dagsoverskrift «I dag · fredag 11. des» (ellers «Torsdag 10. des»).
- Fravær, syk, bytte og forsinket: hele bredden, uten runding (plass holdes), fargestrek i samme
  farger som prikkene i kalenderen (forsinket er nå oransje, ikke blå), tittel «Kari – ferie».
- Hurtigknappene er lave piller (48 px) med fargeprikk i stedet for ikon: Syk · Fravær · Bytte · Sent.

## Kalenderen flyttet til Plan › Team (Rikard 11. des, PR 124)
- Bunnmenyfanen «Min plan» heter nå **Plan**, med fanene **Meg | Team** (`PlanTeam.tsx`).
  Team = teamkalenderen; chatten har ikke lenger Meldinger | Kalender, bare meldinger.
- Kortet «N borte i dag» i chatten og «I dag»-linja på Hjem åpner Plan › Team.
- Faste teammøter (`team: true` i `src/config/clinics.ts`: Fagmøte, Sektormøte, Seksjonsmøte) vises
  dempet i Team uten prikk (`teamMeetingsOn`/`withTeamMeetings` i `src/lib/calendar.ts`).
  Poliklinikker er personlige og står bare i Meg.
- Sektorer senere: «Team» er teamet man er med i; `team` kan bli en liste med sektorer.
- Linjene over om fanene Meldinger | Kalender og raden «Teamkalender» i Min plan gjelder ikke lenger.
- 11. des (PR 126, Rikard): tredje fane **Begge**, som er standard i Plan. Én ukestripe og én
  tidslinje med mine avtaler og teamets (grønt «Team»-merke, faste møter dempet), fravær i ett
  «N borte»-kort øverst. Trykk på en teamlinje åpner Team. Teamets dag regnes i HomeScreen
  (lytter allerede på arrangementer, fravær og chat) og sendes til PlanPanel som `teamDay`.
- 11. des (Rikard): «+ Legg til» i Begge spør først **Hvem er det for?** «For meg» åpner Min plan-
  skjemaet, «For teamet» arrangement/fravær-skjemaet (med «For teamet: alle ser dette»), så
  personlige avtaler ikke havner hos alle ved en feil. Meg og Team legger til som før.
- 11. des (Rikard: «Team har lite innhold»): Plan har bare to valg, **Team | Mine**. Team
  (standard) = det som het Begge: min plan + teamets ting. Mine = bare min plan. Den egne
  teamkalender-visningen (TeamCalendar) er fjernet; `TeamCalendar.tsx` har nå bare skjemaet
  (AddForm). Trykk på en teamlinje viser «Lagt inn av …», Endre og Slett (eier/admin), og
  «Delta likevel» på faste møter jeg har valgt bort. «N borte»-kortet åpner lista over fravær.
  Sletting av gamle arrangementer er flyttet til HomeScreen.

## «Minn meg på» (Rikard 12. des, idé fra Slack og Loop)
- Trykk på en melding → «Minn meg på» under reaksjonene → «Om 30 min» / «Om 1 time» (bare samme
  dag) / «I morgen kl. 08» («Mandag kl. 08» fra fredag til søndag). Lager en huskelapp i Min plan
  med påminnelse når tiden kommer (`remind: 0`), rundet opp til hele 5 min fordi varseltjenesten
  sjekker hvert 5. minutt. Logikk i `src/lib/remindMe.ts` (med tester).
- Teksten på huskelappen er «Kari: …» (egen melding: bare teksten), vaktbytte «Vaktbytte Kari fre
  18. des», kuttet til 40 tegn. Ingen nye felt eller regler; bruker `validPlan` som før.
- Fra samme gjennomgang (Claude Doc https://claude.ai/artifact/RZHxhpFGjWviUqEDgywjUe) valgte
  Rikard også: faste dagsoppgaver, avstemning i chat, «Nyttig å vite», @navn med varsel, «Siden
  sist»-linje og ansikt/runding på forespørselskortet. Ikke festet beskjed (nyhetsbåndet holder).

## @navn (Rikard 12. des: «rette en beskjed rett mot en person, gjerne med et varsel»)
- Skriv @ i chatten: kollegaene vises som knapper over feltet (fornavn, hele navnet når to har
  samme fornavn). Trykk setter inn «@Kari ». Navnet vises i fet skrift, og understreket når det er deg.
- Meldingen lagrer hvem den nevner i `to` (liste med 1–5 uid-er, bare tekstmeldinger, endres ikke
  når teksten endres). Reglene: `validChatMsg` og `validChatEdit`. Logikk i `src/lib/mentions.ts`.
- Varsel: de nevnte får eget varsel «💬 Kari til deg» uansett varselvalg, unntatt «Aldri», også
  når de er borte (`planChatPush` → `direct`). De får ikke i tillegg det vanlige varselet.

## Avstemning (12. des)
- Rund knapp med søyle-ikon til venstre for skrivefeltet → spørsmål + 2–4 svar (maks 30 tegn hver).
  Meldingen har `kind: 'avstemning'`, spørsmålet i `text` og svarene i `opts`.
- Stemmer i månedsdokumentet: `votes.{meldings-id}.{uid}` = plassen til svaret (0–3), med `voteMsg`
  for reglene (som reaksjoner). Trykk på eget svar igjen = angre. Alle ser hvem som har stemt hva.
- Varsel som vanlig melding («📊 Kari spør teamet»), ikke som «viktig» (fravær/bytte).
- Logikk i `src/lib/poll.ts` med tester.

## Kommentar på Syk og Fravær (13. des)
- Rikard: «fint å skrive en kommentar, så en slipper å gjøre begge deler». Syk- og Fravær-skjemaet
  har et frivillig felt (maks 100 tegn, `note` på fraværet). Vises i chatten og i varselet, og
  slettes sammen med fraværet når datoen er passert.
- **Bilder (Rikard 18. des, valgt «bilder som slettes etter 7 dager»):** bildeknapp ved skrivefeltet
  (bare nettversjonen). Bildet gjøres mindre på telefonen (lengste side 1280 px, JPEG, maks ca.
  300 kB) og lagres i `chatImages/{id}`; meldingen har bare `img` = id-en, og teksten er frivillig
  bildetekst. Før sending vises bildet lite med «Slettes av seg selv etter 7 dager» og en avkryssing
  «Ingen pasienter, pasientskjermer eller lister med navn i bildet» (Send stopper uten den).
  Trykk på bildet åpner det i hele skjermen med «Lukk». Bilder eldre enn 7 dager slettes når noen
  åpner chatten (`cleanExpiredChatImages`), og meldingen viser da «Bildet er slettet». Sletter man
  meldingen, slettes bildet også. Varselet sier «📷 Bilde» (+ tekst), aldri selve bildet.
  Ingen video: Storage krever betalt plan og et Firestore-dokument er maks 1 MiB. Logikk i
  `src/lib/chatImage.ts`, Firestore i `chatImageStore.ts`, visning i `ChatImage.tsx`.

## Ferie, F1 og F2 (Rikard 31. des)
- Rikard: «En må kunne legge inn ferie, altså fravær over tid som er planlagt. Samt F1 og F2 dager
  som er fri før og etter Helgevakt.»
- Fravær har **vanlig månedskalender** (`DateRangePicker.tsx`, logikk i `src/lib/dateRange.ts`) med
  feltene «Fra» og «Til og med», ukenummer, og inntil 364 dager frem (`RANGE_DAYS_AHEAD`). Erstatter
  knapperadene som bare nådde tre uker. Samme skjema (`AddForm`, `mode="away"`) i Plan og chatten.
- **F1 og F2** er egne typer (`sub: 'f1' | 'f2'`), én dag om gangen (`isSingleDay`). I setninger
  beholder de stor bokstav: bruk `absenceInText`, ikke `absenceName(...).toLowerCase()`.
- **Plan:** «+ Legg til» › «Jeg er borte», og kortet «Planlagt fravær» nederst med «+ Fravær».
  Kortet viser alt kommende fravær (ikke syk) med Endre og Slett: hele teamets i Team, bare mitt i
  Mine. Ukestripa i Team kan blas et år frem; Mine stopper fortsatt etter 14 dager.
- Ikke bygget, nevnt som mulig senere: «Helgevakt» som setter inn F1 og F2 selv.

## Velge om det skal i chatten (Rikard 31. des)
- Rikard: «Litt usikker på om alt en gjør trenger å havne i chatten, kanskje få valget». Erstatter
  regelen fra 18. des. om at fravær alltid vises i chatten.
- **Planlagt fravær** har «Send melding og varsel i chatten»: av når det legges inn fra Plan, på når man har trykket
  «Fravær» inne i chatten. Uten kryss lagres `quiet: true` på fraværet: det vises i Plan og i «N
  borte», men ikke i chatten (`timeline` hopper over det), og gir ingen varsel. «Endre» har «Vis i
  chatten», så noe som alt står der kan tas bort.
- **Arrangement** og **avlysing av teammøte** har samme avkryssing, på som standard.
- **Syk, Sent og Bytte** går alltid i chatten. Reglene stopper `quiet` på syk.
