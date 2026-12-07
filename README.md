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
- Statuser: Ledig, Opptatt, Pause, Ikke på jobb. Alle settes til Ikke på jobb kl. 03.00.

## Dokumenter
- [`docs/plan.md`](docs/plan.md): hele planen og byggepromptene, steg for steg.
- [`CLAUDE.md`](CLAUDE.md): det Claude Code trenger å vite om prosjektet.

Planen er et utgangspunkt, ikke låst. Forbedringer og nye ideer er velkomne.

## Kom i gang
Appen er ikke bygget ennå. Følg «Dette gjør du selv før du starter» i
[`docs/plan.md`](docs/plan.md), og start så med byggesteg 1 i Claude Code.
