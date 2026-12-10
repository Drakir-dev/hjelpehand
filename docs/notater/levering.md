---
name: Levering og publisering
description: Les når du endrer publisering, hjemskjerm-appen, iPhone-oppførsel eller Expo Go/APK.
---

# Levering og publisering

Flyttet fra CLAUDE.md 9. des.

- Én Expo-kodebase, levert slik:
  - **Teamet bruker nettversjonen** (Firebase Hosting) og legger den på hjemskjermen
    («Legg til på Hjem-skjerm»). Den må virke godt som hjemskjerm-app (manifest, ikon, fullskjerm).
    Adresse: https://hjelphand.web.app. Publiseres **automatisk** av GitHub Actions
    (`.github/workflows/publiser.yml`) når noe slås sammen til main: først `sjekk.yml`
    (typesjekk, tester, regeltester i emulator, typesjekk av push/), så varseltjenesten, bygg,
    hosting + firestore.rules. Feiler sjekken, publiseres ingenting (gjennomgang 10. des).
    `sjekk.yml` kjøres også på hver PR, så Rikard ser grønn hake eller rødt kryss før han slår sammen. Hemmeligheter i GitHub: `FIREBASE_SERVICE_ACCOUNT`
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

## Start uten nett (gjennomgang 10. des)
- `public/sw.js` husker appen: selve siden hentes alltid fra nettet først (så nye versjoner kommer
  med en gang) og fra lageret uten nett; appfilene (`/_expo/static/`, skrift, ikoner) fra lageret
  først. Bare nyeste versjon av hver appfil beholdes. Registreres ved oppstart (`src/lib/offline.web.ts`,
  bare i produksjonsbygg). Virker fra andre gang appen åpnes.
- Firestore bruker `persistentLocalCache` på nett (`src/lib/firebaseApp.ts`): siste kjente data
  vises straks, også uten nett, med den gule «Ingen kontakt med nettet»-meldingen. Feiler det
  (privat fane), brukes minne som før. Expo Go bruker minne.
