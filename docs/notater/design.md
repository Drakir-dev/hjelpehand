---
name: Design
description: Les når du endrer utseende, farger, skrift, ikoner, toppen eller bunnmenyen.
---

# Design

Flyttet fra CLAUDE.md 9. des (CLAUDE.md skal være kort). Beslutninger står med dato og hvem som valgte.

## Design
- **Ahus-profilen (Rikard 10. des, skisse F på lerretet https://claude.ai/artifact/THcYvLjeCBgrh6pb3sdWEn),
  del 1 (PR «design F del 1»):** farger fra Ahus (logoblå #003087 for knapper, mørk blå #002042 for
  toppen og bunnmenyen, sand #EFEDE6 bakgrunn, støttefarger -100/-300/-700), skrift Plus Jakarta
  Sans (`public/fonts`, bare nett), toppen med stor statusring (100 px), stedslinje med «Bytt» og
  fire runde statusknapper (ikke valgte halvt gjennomsiktige i egen farge), båndet «Nytt i dag»
  (`NewsBand.tsx`, `src/lib/newsBand.ts`: DIPS, borte i dag, arrangementer; glir forbi, står stille
  ved «mindre bevegelse»; «Ingen nye i DIPS» som pilleknapp til høyre (13. des)) og mørkeblå flytende bunnmeny. «N ledige» i
  toppen, «I dag»-linja og DIPS-raden under hjelpen er fjernet (båndet tar over). Del 2: forespørsler,
  fliser, Tilby hjelp, «Ledige nå» og «Alle kolleger».
- **Myk fargeovergang i toppen (Rikard 11. des):** toppen på Hjem har en svak radial overgang i
  Ahus-blått (`brandGlow` midt bak ringen → `brand` → `brandEdge` i kantene, `brandGradient()` i
  theme.ts, ren CSS). Går helt opp under klokka på iPhone (`topInset`). Teksten i toppen holder
  4,5:1 over hele overgangen (test i theme.test.ts). Bunnmenyen er fortsatt ensfarget.
- **Del 2 (10. des):** rekkefølge på hjem: Forespørsler (overskrift med antall; «Trenger hjelp nå»
  helt oransje `urgent` #FBB04C med mørk blå tekst i lys modus, oransje topp på mørkt kort i mørk) →
  Tilby hjelp (grønn pille «Jeg kan hjelpe», `greenSolid`) → Be om hjelp (hvitt kort med seks fliser,
  72 px, én Ahus-farge per type; flisen heter «Pasienter») → «Ledige nå» (`FreeNow.tsx`, runde bilder
  med sted, trykk = Spør) → «Alle kolleger (N)» lukket med oppsummering (`colleagueSummary.ts`), åpner
  lista uten faner. Overskrifter utenfor kortene i `colors.heading`. Kort: radius 24, nesten ingen
  skygge.
- Eldre beslutninger under gjelder der de ikke er erstattet av Ahus-profilen.
- Design F (valgt 8. des, erstatter teal-designet): én blåfarge for knapper og topp
  (`primary` #0369A1, `brand` #075985), lys blå bakgrunn, hvite kort med myk skygge. Alt ligger i
  `src/components/ui.tsx` (`colors`, `radius`, `shadow`, `Card`, `SectionLabel`, `BigButton`,
  `Avatar`, `CallButton`). Bruk disse i stedet for nye farger i hver fil. Ikoner i
  `src/components/icons.tsx` (react-native-svg).
- Toppen (`TopBar.tsx`): blått felt med teamnavn, «Hei, navn» og «N ledige» (hopper til fanen
  Ledige), så stedsknappen (åpner «Hvor er du?»).
- **Bunnmeny (Rikard 9. des, idé fra Samønsk):** `BottomNav.tsx` er en flytende hvit pille nederst
  med Hjem · Min plan · Chat · Meny (strek-ikon + tekst, tall for dagens avtaler og nye meldinger).
  Fast bakgrunn bak pillen. «Be om hjelp»-knappen nederst vises ikke når Min plan eller Meny er åpen
  (Rikard 10. des: den la seg oppå «+ Legg til aktivitet»). Min plan åpner panelet øverst på hjem; Meny er en egen side (se under); Chat er også en egen side med
  bunnmenyen (10. des: ingen tilbake-pil; menyen skjules bare når tastaturet er oppe). Den faste «Be om hjelp»-knappen
  står rett over bunnmenyen. Se teamchat.md for toppen og fanene i chatten. 📅 betyr bare teamkalenderen; Min plan bruker 📋 overalt. Under: smal statusstripe med fire valg
  (Ledig/Opptatt/Pause/Borte), der valgt har statusfargen.
- Hjelp: «Trenger hjelp nå»-kort øverst, så «Be om hjelp» med hjelpetypene som fliser to i bredden.
  Er hjelpetypene utenfor skjermen, står en fast blå knapp «Be om hjelp» nederst som hopper dit
  (valgt 8. des, UX-gjennomgang; `askRef` + `measureInWindow` i HomeScreen).
  Er man Borte (også rett etter «Bli med»), står kortet «Er du på jobb nå?» øverst med
  «Sett meg Ledig på Kontor» (2. jan, het «Ja – start vakt og sett meg Ledig»), som også setter stedet til Kontor (`START_PLACE` i
  `src/config/places.ts`; Rikard 13. des: alle starter dagen på kontoret), uten stedsvelger. Mens man
  er Borte er andres forespørsler samlet i én linje «N kolleger trenger hjelp nå · Vis», og «Spør»
  vises ikke (UX-gjennomgang 8. des).
- Kollegalisten viser alle i teamet (også Ikke på jobb, nedtonet nederst), med faner
  Alle / Ledige («Bare min post» er fjernet, Rikard 9. des: den ble ikke brukt). Rydding av listen (tilbakemelding 8. des):
  to linjer per person (navn + klokkeslett for siste oppdatering; status + sted), «Spør» er en smal
  kantknapp (har noen i lista telefonnummer, står det tom plass der 📞 mangler, så «Spør» står på
  linje; Rikard 9. des), Borte samles nederst i «Ikke aktive nå (N)» som er lukket til man åpner den,
  og merket «Ny» vises bare når de fleste i teamet ikke er nye. Ikke på jobb heter «Borte» overalt i appen. Initialer i
  statusfarge, «Spør»-knapp ved de som er Ledig, og 📞 når nummer finnes.
- **Rundingen med forbokstav (Rikard 10. des, erstatter linjen over om initialer, Spør og 📞):**
  rundingen har personens egen farge (`PERSON_COLORS` i `theme.ts`, velges under Meny › «Navn,
  farge og telefon»; uten valg en fast farge ut fra uid), og en **statusring** rundt: grønn Ledig,
  rød Opptatt, gul Pause, ingen ring Borte (grå stiplet Usikker fjernet 14. des). Radene har ikke lenger Spør/Ring
  eller merkelapp for Borte, bare en pil. **Trykk på en rad (og på en person i «Ledige
  nå») åpner et kort** (`ColleagueCard.tsx`) med status, sted, resten av dagens plan, «Spør … om
  hjelp» og «Ring». Samme farge brukes i chatten.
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
- **Sterk farge der det haster (11. des):** «Trenger hjelp nå»-kort (ikke dempet, ikke tilbud eller DIPS)
  er delt i to: oransje topp (`urgent` #FBB04C, mørk blå tekst) med type, navn og sted, og lys gul
  kropp (`urgentCard` #FFF4E0 i lys, #2B220C i mørk) med knappene. Rikard valgte oppsettet («C»), men er
  ikke helt fornøyd med selve oransjen; gul, korall, logoblå og lilla er vist
  (project-files design/foresporsel-farge/runde2/), oransje beholdt foreløpig. «Svar» står på linje
  med «Ta 1 · Ta 2» (begge 56 px høye).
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
  hjelpeknappene så den ut som en del av «Be om hjelp»). Den er én kompakt rad med samme kort og ikon som hjelpetypene (Rikard 10. des: så skjev ut): DIPS-ikon, «DIPS sjekket 13:18» (fet) over «Rikard · ingen
  nye» (grå), og liten knapp «✓ Ingen nye» til høyre (`dipsCheckLines`).
- Kodeformat: Prettier (`.prettierrc`: enkle anførselstegn, 100 tegn).
- Fungerer i stående format på telefon og smalt vindu i nettleser, også med stor skrift.
  Smal skjerm og stor skrift (UX-gjennomgang 8. des, S25): toppen er bygget i rader (knapper med
  tekst øverst til høyre, så «Hei», så sted + «N ledige nå» på egen rad), hjelpetypene blir én
  kolonne under ca. 340 px (`minWidth: 165`), og kollegaradene har fast høyre kolonne (under
  380 px står «Spør» over 📞; klokkeslettet står i statuslinja). Test med 360 px og 130 % skrift.
- Kontrast (WCAG AA): grå tekst `muted` #556274, mørk tekst på gule initialer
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
- **Meny (Rikard 10. des: «rotete, alt glir i hverandre, mange emojier»):** `SettingsPanel.tsx` er
  en egen side uten den blå toppen og uten Hjem-innhold under. Profilkort øverst, så gruppene Deg
  (blå), Teamet (grønn) og Verktøy (lilla) med overskrift utenfor hvite kort. Én rad per ting
  (strek-ikon i sirkel, navn, nåverdi, pil) som åpner en liten underside med «‹ Meny» øverst.
  Ingen emoji og ingen «Lukk». Gjenopprettingskoden vises først etter «Vis koden». Admin-radene
  (Kolleger, Tilbakemeldinger) vises bare for admin. Skisse:
  https://claude.ai/artifact/1CwvvBtGiAmgM8guqjHRt1 . Sandfarge og Ahus-farger kommer sammen med
  nytt Hjem-design.
- **Roligere skrift (Rikard 10. des: «teksten er veldig stor»):** skalaen i `typography.ts` er tonet ned
  (display 24, title 20, heading 17, body 16, small 14, label 12). Tekstfelt bruker `body`, store knapper
  `heading`, chatmeldinger `body`. Telefonens egen skriftstørrelse virker som før.
- **Litt mindre skrift (Rikard 11. des, skisse A):** ett hakk til ned: display 22, title 18,
  heading 16, body 15, small 13, label 12. Tekstfelt holdes på minst 16 px på nett (ellers zoomer
  iPhone inn ved trykk i feltet). «Stor» under Meny er nå omtrent den gamle standarden. Bilder:
  prosjektmappen `design/mindre-skrift/`.

## Knapper som forklarer seg selv (Rikard 2. jan)
- **Knappen skal hete det den gjør.** Ikke skriv en forklaring over eller under den. Trengs en
  forklaring, er navnet feil. Unntak: pasientinformasjon-advarsler, hvem som ser noe om deg, og
  ting som ikke kan angres.
- **Knapper er 48 px høye** (`BigButton`, «Send», «Jeg kommer», «Lagre» i Plan), med `font.body` i
  fet. Hjelpeflisene og «Jeg kan hjelpe» er 56 px. Før var de 56–72 px og dominerte siden.
- **Noe som åpnes og lukkes er én boks som vokser**, med en strek mellom overskrift og innhold,
  aldri to bokser («Alle kolleger», «N borte» i Plan). Pilen er `ChevronDown` uten sirkel.

## Profilbilde i rundingen (Rikard 12. des)
- Meny › «Navn, farge og telefon» › «Bildet ditt»: «Ta bilde» (telefonen tilbyr kamera eller
  bildebibliotek), «Bytt bilde», «Fjern bildet». Tekst: alle i teamet ser bildet; ingen pasienter
  eller pasientpapirer i bakgrunnen. Rikard: «noe av poenget at alle skal se bildet».
- `Avatar` (ui.tsx) tar `uid` og viser bildet fra `PhotoContext` (lytter én gang i HomeScreen),
  ellers forbokstavene i egen farge. Statusringen er som før.

## Tekststørrelse (gjennomgang 10. des, V9)
- iPhone bruker ikke telefonens tekststørrelse i nettapper. Under Meny → Utseende kan man
  velge Normal / Stor (115 %) / Større (130 %). Valget huskes på enheten (`hh-text-size`), leses
  én gang i `src/config/typography.ts` (`textScale`) og ganger alle seks nivåene. Bytte laster
  appen på nytt. Bare på nett; Expo Go følger telefonen.
- Chat: hurtigknappene (Syk, Fravær, Bytte vakt, Forsinket) skjules mens man skriver, og står to
  og to ved Stor/Større, så «Forsinket» ikke deles.

## «Siden sist» (Rikard 12. des, idé fra Slack «Catch up»)
- Én lyseblå linje øverst i Hjem når man kommer tilbake etter minst 30 min: «Siden sist: 3 nye
  meldinger · 1 nytt arrangement · Nina er ny i teamet». Trykk åpner chatten (eller Plan › Team
  hvis ingen meldinger), krysset lukker, borte av seg selv etter 2 min eller når chatten åpnes.
- «Sist i bruk» huskes bare på telefonen (`useSinceLast.ts`, AsyncStorage), aldri i Firestore.
  Teller andres meldinger, arrangementer andre har lagt inn (`createdAt`) og nye kolleger
  (`joinedAt`). Logikk i `src/lib/sinceLast.ts` med tester. `SinceLastCard.tsx`.

## Nyttig å vite (12. des)
- Meny › Teamet › «Nyttig å vite»: korte notater (overskrift maks 40, tekst maks 300) som alle kan
  lage, endre og fjerne. Lukket liste, trykk for å åpne. Søk når det er flere enn 5.
- Ligger bare i Meny, ikke noe kort på Hjem (Rikard 13. des). Data: `teams/{team}/info/{id}`.
