---
name: Min plan (Dagens plan)
description: Les når du endrer Min plan, påminnelser eller poliklinikk-/møtelista.
---

# Min plan (Dagens plan)

Flyttet fra CLAUDE.md 9. des (CLAUDE.md skal være kort). Beslutninger står med dato og hvem som valgte.

## Dagens plan (valgt 8. des, del 1)
- **Egen side (Rikard 10. des):** «Min plan» i bunnmenyen åpner en egen side med bare planene, i
  samme stil som Meny (ikke lenger et kort oppå Hjem). Rekkefølge: tittel + dato + info-ikon
  (forklaring om påminnelser), «I dag»-kort med «+ Legg til» (åpner skjemaet direkte),
  «Resten av uka» (bare til og med søndag, skjules når tom), «Neste uke» (mandag–søndag, «og senere»
  når det finnes engangsavtaler lenger frem; begge lukket, `weekDays` i `plan.ts`), «Faste møter og poliklinikker» (flyttet inn i «+ Legg til» 13. des, se under).
  Ferdige avtaler skjules fra «I dag» (og tallet i bunnmenyen) 30 min etter sluttid (`isDoneFor`,
  Rikard 10. des); bare visning, ingenting slettes. Da står «Ingen flere avtaler i dag».
  Ingen «Lukk». Strek-ikoner (`pin`, `note`, `info`, `calendar`, `people`) i stedet for emoji;
  typene i nedtrekket er bare tekst. `PlanPrompt` vises både på Hjem og Min plan. Punktene under
  om 📋, «+ Legg til aktivitet» og ⓘ er erstattet av dette.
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
  **Steg for steg (Rikard 10. des: «veldig mye info på en gang»):** 1 Hva slags (trykk går
  videre) → 2 Når (Dag/Fra kl./Varighet; «Én gang · påminnelse 10 min før» bak «Endre ▾») →
  3 Hvor (stedsknapper som i «Be om hjelp», seks først + «Flere steder», rom i nedtrekk) og
  frivillig navn, så Lagre. Valgene fra forrige steg står øverst med «Endre».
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

## Rom (10. des)
- Egen avtale og poliklinikk kan ha «Rom (frivillig)» når stedet er en post. Når avtalen starter
  og man trykker «Sett meg …», settes også rommet. Dette er eneste sted rom settes på statusen.

## Endre avtale (Rikard 11. des)
- Trykk på en avtale → **Endre** (ved siden av Fjern). Samme skjema som ny, ferdig utfylt og på
  steg 3, der «Hva» og «Når» kan trykkes for å endres. «Lagre endring» (`updatePlanItem`).
  Felt som ikke lenger gjelder fjernes (`deleteField`). Bare eieren kan endre (planen er
  personlig); admin kan fortsatt fjerne. Regler: `validPlan` (samme krav som ny) + `editedAt`.

## Ukestripe (Rikard 11. des: «gjør det samme på Min plan»)
- Samme stil som teamkalenderen (skisse A): `WeekStrip.tsx` med «Uke 50 / 7.–13. des», piler og
  én knapp per dag med prikker i typens farge (høyst tre). Går bare to uker frem (avtaler kan
  legges inn de neste 14 dagene). Under: dagens tittel med «+ Legg til» (skjemaet får valgt dag),
  og avtalene som tidslinje (tid · fargestrek · navn og sted) med skillelinjer i ett kort.
- Erstatter «I dag»-kortet og de lukkede kortene «Resten av uka» og «Neste uke og senere».
  Ferdige avtaler skjules fortsatt fra i dag 30 min etter slutt.
- 12. des: i Plan › Team skjules også gjennomførte arrangementer (med klokkeslett) og faste
  teammøter 30 min etter slutt (`entryDoneFor` i `calendar.ts`). Hele dagen og fravær står dagen ut.
- 11. des (PR 124): Min plan er nå fanen **Plan › Meg**; **Plan › Team** er teamkalenderen. Raden
  «Teamkalender» i Min plan er fjernet. Se `teamchat.md`.

## Faste teammøter styrt av admin (Rikard 11. des)
- Rikard: «Kan jeg som admin legge til faste møter på alle i teamet? Men at de fortsatt kan endre
  og legge til selv?» Valgt forslag: møtene ligger per team i databasen (`meetings`), ikke i
  koden. Fagmøte, Sektormøte og Seksjonsmøte er tatt ut av `clinics.ts`.
- **Admin:** Meny › Teamet › «Faste møter» (`MeetingsAdmin.tsx`). Tom liste: én knapp legger inn
  de tre gamle møtene. «+ Nytt fast møte» går ett steg om gangen: Navn → Dag (man–fre) → Tid
  (Fra kl. + varighet) → Sted. Trykk på et møte: Endre / Fjern («Ja, fjern for alle»).
- **Alle:** møtene står av seg selv i Plan › Meg og Begge med et grønt «Team»-merke, gir
  påminnelse 10 min før og ved start (åpen app og låst skjerm), og «Fagmøte til 15:00» ved navnet.
  Trykk på møtet: «Endre for meg» (samme skjema; lagres som egen avtale med `clinic` = møtets id;
  «Hver uke» erstatter møtet, «Én gang» bare den dagen) og «Jeg deltar ikke» (`meetingSkips`).
  Egen versjon: «Bruk teamets tid» sletter den. «Delta likevel» i Plan › Team.
- Plan › Team viser møtene dempet som før; i Begge vises bare de jeg har valgt bort («du deltar
  ikke»), siden resten står i min plan.
- Påminnelse på låst skjerm: varseltjenesten spør `meetings` med `start IN …` hvert 5. min; ved
  treff leses medlemmer, `meetingSkips` og egne versjoner, og bare de på jobb i dag får varsel
  (`push/src/meetingReminders.ts`). Egne versjoner varsles som vanlige avtaler.
- Gamle egne kopier (lagt inn fra «Faste møter og poliklinikker» før 11. des) som er helt like
  møtet, slettes når Plan åpnes. Endrede kopier blir stående som egen versjon.
- Ikke bygget (kan foreslås): varsel i chatten når admin endrer et møte, møter flere dager i uka
  (lag ett møte per dag).

## Faste i «+ Legg til» (Rikard 13. des)
- Det egne kortet «Faste møter og poliklinikker» nederst i Plan er fjernet. Lista ligger nå i
  første steg av «+ Legg til» (under «Hva slags?») som «Fast hver uke» (lukket, ett trykk åpner).
  Samme funksjon som før: velg dager og rom, «Legg inn … hver mandag». Skjemaet lukkes etterpå.
  Vises bare for nye avtaler (ikke ved Endre). Lista kommer fortsatt fra `src/config/clinics.ts`
  og skjules helt hvis den er tom (andre sektorer).

## Avlys én dag (Rikard 31. des)
- **Fast teammøte:** trykk på møtet → «Avlys for alle denne gangen» → «Ja, avlys for alle». Alle i teamet kan
  avlyse, ikke bare admin. Møtet står overstreket med «Avlyst» den dagen, ingen får påminnelse
  (heller ikke på låst skjerm), og det kommer «🚫 Avlyst: Fagmøte · man 4. jan kl. 14:00» i chatten.
  Avkryssingen «Send melding og varsel i chatten» er på som standard (Rikard 31. des); uten den lagres `quiet`, og
  «Møtet går likevel» sier heller ikke fra.
  «Møtet går likevel» angrer og sier fra i chatten. Alle kan angre. Andre uker er som vanlig.
  Lagres i `meetingCancels`; har noen flyttet møtet («Endre for meg»), er deres dag samme uke også avlyst.
- **Poliklinikk og andre egne faste avtaler:** «Avlys denne dagen» gjelder bare min plan, bare den
  dagen (`cancelled` på avtalen). «Angre avlysning» tar den tilbake. Ingen melding i chatten
  (Claudes valg, siden planen er personlig). Knappen som sletter hele serien heter nå «Fjern alle».
- Logikk: `occursOn` er usann på avlyste dager, så påminnelser, tallet i bunnmenyen og teksten ved navnet
  følger med av seg selv. `isCancelledOn` brukes bare for å vise dagen overstreket.
