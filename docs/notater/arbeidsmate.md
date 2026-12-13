---
name: Arbeidsmåte for Claude
description: Les når du skal sjekke, teste, ta skjermbilder eller lage PR-er.
---

# Arbeidsmåte

## Sjekker før push
- `npx tsc --noEmit` og `npm test` (Vitest). Endres `firestore.rules`: `npm run test:rules`
  (emulator, krever Java, virker i skyen). Testene for `push/` ligger også under `tests/` og kjøres av `npm test`.
- `npx prettier --write <filer>` (enkle anførselstegn, 100 tegn).

## Grener og PR-er
- Ny gren `claude/<tema>-<tall>` per PR. Gamle grener kan ikke force-pushes.
- Main slås sammen med merge-commit, så PR-er kan bygge på hverandre («Bygger på #80»). Si i PR-en
  hvilken rekkefølge de skal slås sammen i.
- Når PR-en er slått sammen, publiseres appen automatisk (GitHub Actions). Status:
  `gh api repos/Drakir-dev/hjelpehand/commits/main/check-runs`.
- Hver PR får sjekken «Sjekk» (`.github/workflows/sjekk.yml`, med regeltester). Se på PR-en:
  `gh api repos/Drakir-dev/hjelpehand/commits/<sha>/check-runs`.

## Se appen i skyen (skjermbilder)
1. Start emulatorene: `npx firebase emulators:start --only firestore,auth --project demo-hjelpehand`.
2. Bygg web mot emulatorene:
   `EXPO_PUBLIC_USE_EMULATORS=1 EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-hjelpehand EXPO_PUBLIC_FIREBASE_API_KEY=fake EXPO_PUBLIC_FIREBASE_APP_ID=1:1:web:1 EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost EXPO_OFFLINE=1 npx expo export -p web --output-dir /tmp/hh-emu`.
3. Server mappa med SPA-fallback (alle ukjente stier gir `index.html`), f.eks. et lite Python-skript.
4. Playwright (`require('playwright')`, kjør med `NODE_PATH=$(npm root -g)`): lag teamet
   `teams/<kode>` og noen medlemmer med emulatorens REST (`Authorization: Bearer owner`), åpne
   `/?team=<kode>`, skriv navn, ta bilder i 390×844 i lys og mørk (`colorScheme`).
   Chromium kan ikke abonnere på push: stubb `PushManager`.

## Kodegjennomgang 13. des (teknisk gjeld, notert)
Rettet: «Angre» for hjelper nr. 7–10 (reglene prøver nå plass 0–9) og opprydding av egne gamle
forespørsler (henter bare egne). Notert, gjøres når det passer:
- Store filer: `ChatScreen.tsx`, `HelpSection.tsx`, `PlanPanel.tsx` (1 500–1 900 linjer). Del opp
  litt når de likevel endres.
- Poliklinikker (`src/config/clinics.ts`) og postene i `places.ts` er Ortopedi-spesifikke og ligger i
  koden. Flytt dem til databasen per team (som faste møter) når flere sektorer kommer.
- Ingen lint-oppsett (`expo lint` vil hente oppsett fra nettet).
- Chatmåned: tak på 2 000 meldinger; reaksjoner/stemmer på slettede meldinger blir liggende.
- Farger og `fontSize` utenfor `theme.ts`/`typography.ts`: tas i tilgjengelighetsgjennomgangen.
