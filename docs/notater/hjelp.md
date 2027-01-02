---
name: Hjelpeforespørsler og varsler
description: Les når du endrer «Be om hjelp», «Trenger hjelp nå», «Jeg kommer», «Jeg kan hjelpe», DIPS eller varsler.
---

# Hjelpeforespørsler og varsler

Flyttet fra CLAUDE.md 9. des (CLAUDE.md skal være kort). Beslutninger står med dato og hvem som valgte.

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
- En knapp «Test lyd og varsel i appen» lar hver person sjekke lyd og banner på sin egen telefon.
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
  «Vis i kollegalisten uten å varsle» (het «Bare vis det ved navnet mitt» til 31. des; Rikard forsto den ikke). Med antall: merket «Kan ta X» og tilbudet `kapasitet`; uten antall:
  merket «Kan hjelpe» (`canHelp: true`, `setMyCanHelp`) og tilbudet `kind: 'kanhjelpe'`. Teksten lagres
  som `note` på tilbudet (reglene tillater `note` på `kapasitet` og `kanhjelpe`), ikke på medlemmet.
  Ett merke om gangen, nullstilles om natten.
  Andre ser grønt «TILBYR HJELP · Andrea · Kan hjelpe» med teksten og «Ja, trenger hjelp», som åpner «Spør
  Andrea» (hjelpetypene rettet direkte til henne, `askTarget.offer`). Kortet og merket vises bare
  mens hun er Ledig. Varsel: «🙋 Andrea er ledig og kan hjelpe». Tidligere skrev folk «Noen som
  trenger hjelp?» under «Spørsmål», som ble en forespørsel med «Jeg kommer» (feil vei).
- **Tilbud utløper av seg selv (Rikard 14. des):** før sto «Jeg kan hjelpe»/«Kan ta X» til det ble
  trukket tilbake eller dagen byttet. Nå forsvinner tilbudskortet og merket ved navnet etter
  `OFFER_TTL_MIN` (60 min, én konstant i `src/lib/offers.ts`), eller med en gang tilbyderen ikke er
  Ledig (Opptatt, Pause, Borte, Usikker). Andre skjuler det på egen skjerm med en gang (`offerLive`,
  `badgeLive`; merket regnes fra nyeste åpne tilbud, ellers medlemmets `updatedAt`). Tilbyderens egen
  app avslutter tilbudene og fjerner merket (`clearMyCanHelp`); bytter hun status, fjernes merket i
  samme skriv (`setMyStatus`). Utløpte tilbud gir ikke varsel i åpen app. Å tilby hjelp setter deg
  Ledig. «Du viser»-kortet sier «til kl. 13:40». Varsel på låst skjerm er allerede sendt og påvirkes ikke.
- **Ett kort for eget tilbud (Rikard 31. des: «litt repeterende info»):** før sto «Du tilbyr hjelp» og
  «Du viser: kan hjelpe» i hvert sitt kort. Nå er det ett grønt kort øverst (`myOfferCard`): hva du
  tilbyr, teksten, «Varslet alle på jobb · til kl. 12:02», «Endre» og «Avslutt». «Endre» gjør kortet om
  til skjemaet med antall og tekst utfylt. «Avslutt» avslutter tilbudet **og** fjerner merket ved navnet
  (før lot «Avslutt» merket stå, og «Fjern» lot tilbudet stå hos kollegene). «Svar» vises bare når
  noen har svart eller tatt imot. «Tilby hjelp»-knappen er skjult så lenge tilbudet står.
- **Anførselstegn (31. des):** `quoted()` i `src/lib/quote.ts` lager «…» og fjerner anførselstegn
  personen skrev rundt hele teksten selv, i appen og i varsler.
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

## Rom (10. des)
- VALGT (Rikard): rommet velges ikke lenger i «Hvor er du?» i toppen (bare posten), fordi man
  flytter seg fra rom til rom. Send-trinnet ved «Be om hjelp» viser en rad med romknapper
  («Uten rom · 01 … 20») rett under «Hvor?», så rommet velges med ett trykk. Rommet følger bare
  forespørselen; ved sending settes min status til posten hvis jeg har byttet post.

## Sletting og rydding (gjennomgang 10. des)
- Trykk på et eget svar under en forespørsel: «Slett svaret». Admin kan slette alle svar.
- Admin ser «Slett for alle (admin)» under andres forespørsler, med «Ja, slett for alle» som
  bekreftelse.
- Gamle forespørsler (eldre enn i går) slettes automatisk når appen åpnes, én gang i døgnet.
  Gamle «Bare i dag»-avtaler og arrangementer ble allerede ryddet når Min plan/kalenderen åpnes.

## Hjem raskere (gjennomgang 10. des, V6–V8)
- Når andre har åpne forespørsler, står «Be om hjelp» kompakt øverst (seks fliser, tre i
  bredden) over forespørslene, så den aldri ligger to skjermer ned. Uten åpne forespørsler står
  de store flisene som før. Send-trinnet vises der flisene sto.
- Varselbanneret er to korte linjer og forsvinner etter 6 sek eller ved trykk (13. des; før 8 sek,
  og før det 30 sek og 40 % av skjermen). På PC ligger det midt over appens kolonne.
  Trykk ruller til toppen, der forespørslene står.
- Står man på «Annet» (f.eks. ny i appen), er «Hvor?» åpen i Send-trinnet. «Annet» kan
  fortsatt velges.

## Endre eget svar (Rikard 11. des)
- Trykk på eget svar → «Endre svaret» (ved siden av «Slett svaret»): feltet med Lagre/Avbryt.
  `editReply` (transaksjon, `replyAt` = plassen); reglene (`validReplyEdit`) krever eget svar,
  samme navn og 1–80 tegn uten fødselsnummer. Selve forespørselen endres ikke: den lever kort,
  og hjelpere kan allerede ha svart «Jeg kommer». Slett og send på nytt i stedet.
- Egne steder kan få nytt navn under Meny → Steder (`renamePlace`, samme id, bare `name`).

## Ansikter på forespørselskortet (12. des)
- «Trenger hjelp nå» viser rundingen/bildet til den som spør ved navnet, og små rundinger
  for de som allerede kommer. Min egen forespørsel viser rundingene til de som kommer øverst.
- Bruker `Avatar uid=` (profilbilde fra `photos/{uid}`, ellers forbokstaver i personens farge).

## Faste dagsoppgaver (12. des)
- Kort «Dagens oppgaver» på Hjem (etter «Be om hjelp», skjult når man er Borte): «Jeg tar den» →
  «Ferdig» (eller «Angre»). Viser hvem som tar/har gjort hver oppgave og «1 av 3 gjort».
- VALGT 12. des: alle i teamet kan lage, endre og fjerne oppgaver («Endre» i kortet).
- VALGT 13. des: uten oppgaver vises ikke kortet på Hjem. De legges inn under Meny › Dagens
  oppgaver («+ Ny oppgave» og «Legg inn forslagene»: Sjekke DIPS kl. 11:30, Vaske kjøkken, Rydde gymsal).
- Oppgave: tittel 2–40 tegn, valgfritt «innen kl.», dager (standard hverdager).
- Data: `tasks/{id}` og `taskDay/{YYYY-MM-DD}` med `take.{id}` = { uid, name, done }. Ny dag =
  nytt dokument, så alt nullstilles ved midnatt. Man kan ikke ta en oppgave noen andre har tatt;
  admin kan frigjøre. Logikk i `src/lib/dailyTasks.ts`.
