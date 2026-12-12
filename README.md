# Hjelpe(h)ånd

En enkel app for fysioterapeutene i ett team på Ahus. Du ser hvem som er ledig, hvor de er
og hva de holder på med, kan be om hjelp med ett trykk, og kan svare «Jeg kommer».

Første versjon er en test med ett team i cirka to uker.

**Skriv aldri pasientinformasjon i appen.**

## Kort om oppsettet
- Expo (React Native) med TypeScript: én kodebase for Android, iPhone og nett.
- Teamet bruker nettlenken som app på hjemskjermen. Expo Go brukes bare under utvikling.
- Firebase gratisplan (Spark): anonym innlogging og Firestore.
- Innlogging med felles, lang teamkode og fritt valgt visningsnavn.
- Statuser: Ledig, Opptatt, Pause, Ikke på jobb. Alle settes til Ikke på jobb ved midnatt.

## Dokumenter
- [`docs/plan.md`](docs/plan.md): hele planen og byggepromptene, steg for steg.
- [`CLAUDE.md`](CLAUDE.md): det Claude Code trenger å vite om prosjektet.

Planen er et utgangspunkt, ikke låst. Forbedringer og nye ideer er velkomne.

## Kom i gang
Første gang (på din maskin, i mappen til repoet):

```bash
npm install
```

Lag filen `.env` med Firebase-verdiene (mal: `.env.example`). Den lastes aldri opp til GitHub.

Start appen:

```bash
npx expo start
```

- **Telefon (Expo Go):** skann QR-koden med kameraet (iPhone) eller i Expo Go (Android).
- **Nettleser:** trykk `w` i terminalen, eller åpne http://localhost:8081.

Byggestegene står i [`docs/plan.md`](docs/plan.md). Steg 1 (tomt prosjekt) og steg 2 (Firebase) er ferdige.
