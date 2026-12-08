# Publisere Hjelpe(h)ånd på nytt

Nettversjonen ligger på Firebase Hosting: **https://hjelphand.web.app**

## Første gang (én gang per PC)

I Terminal, i mappen til appen:

```bash
npx firebase login
```

Det åpnes en nettleser. Logg inn med Google-kontoen som eier Firebase-prosjektet, og trykk Tillat.

## Hver gang du vil publisere

```bash
git pull
npm install
npm run deploy
```

`npm run deploy` bygger nettversjonen (mappen `dist`) og laster den opp. Det tar et par minutter.
Når den er ferdig står det «Deploy complete!» og lenken.

Sjekk at `.env` finnes i mappen, ellers virker ikke appen etter publisering.

## Sikkerhetsreglene

Når Claude har endret `firestore.rules`, publiserer du dem slik:

```bash
npm run deploy:rules
```

(Alternativt: lim innholdet inn under Firestore → Rules i Firebase-konsollen og trykk Publish.)

## Hvis noe går galt

- «Not logged in» eller «Failed to authenticate»: kjør `npx firebase login` igjen.
- Appen viser gammel versjon på telefonen: lukk hjemskjerm-appen helt og åpne den igjen.
- Lim inn feilmeldingen til Claude.
