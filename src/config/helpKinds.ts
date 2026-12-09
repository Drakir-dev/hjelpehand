// Hurtigknappene under «Be om hjelp». Ingen fritekst (aldri pasientinformasjon).
// Nye typer må også legges inn i firestore.rules (kind-listen).
// «Tungt løft» kan ha 1–4 hjelpere, alle andre har én. «To-personsløft» er slått sammen med
// «Tungt løft» (valgt 8. des), men står fortsatt i typen og reglene for gamle forespørsler.
export type HelpKind =
  | 'forflytning'
  | 'to_personsloft'
  | 'pasienter'
  | 'tung'
  | 'sporsmal'
  | 'annet'
  /** Tilbud: «Jeg kan ta X pasienter» (valgt 8. des). Ikke en hjelpeknapp, egen knapp. */
  | 'kapasitet'
  /** «Nye i DIPS»: X nye pasienter til vurdering i journalsystemet (Rikard 9. des). */
  | 'dips'
  /** Tilbud: «Jeg kan hjelpe» med noe, generelt (Rikard 9. des). Ikke en hjelpeknapp. */
  | 'kanhjelpe';

export const HELP_KINDS: { id: HelpKind; navn: string }[] = [
  { id: 'forflytning', navn: 'Forflytning' },
  { id: 'tung', navn: 'Tungt løft' },
  { id: 'pasienter', navn: 'Noen må ta pasienter' },
  { id: 'dips', navn: 'Nye i DIPS' },
  { id: 'sporsmal', navn: 'Spørsmål' },
  { id: 'annet', navn: 'Annet' },
];

/** Typene som har et antall pasienter. */
export const COUNT_KINDS: HelpKind[] = ['pasienter', 'kapasitet', 'dips'];

/**
 * Typer der den som svarer ikke går noe sted nå, og derfor ikke settes Opptatt: tilbud om å ta
 * pasienter, og nye i DIPS (vurderes senere, Rikard 9. des).
 */
export const NOT_BUSY_KINDS: string[] = ['kapasitet', 'dips', 'kanhjelpe'];

/** Tilbud (grønne kort «TILBYR HJELP»), ikke forespørsler. */
export const OFFER_KINDS: string[] = ['kapasitet', 'kanhjelpe'];

/** Valg for «Noen må ta pasienter» (jeg trenger at andre tar X av mine pasienter). Bare et antall, aldri hvem pasientene er. */
export const PATIENT_COUNTS = [1, 2, 3, 4, 5, 6];
export const MAX_PATIENT_COUNT = 10;

/** Typene som kan ha en kort tekst (valgt 8. des). Samme liste som i firestore.rules. */
export const NOTE_KINDS: HelpKind[] = ['sporsmal', 'annet', 'kapasitet', 'kanhjelpe'];
/** Hjelpetypene under «Be om hjelp» som har tekstfelt. Tilbudene skriver teksten i «Jeg kan hjelpe». */
export const ASK_NOTE_KINDS: HelpKind[] = ['sporsmal', 'annet'];
export const MAX_NOTE_LENGTH = 80;

/** Valg for «Tungt løft»: hvor mange hjelpere som trengs (1 = to-personsløft). */
export const HELPER_COUNTS = [1, 2, 3, 4];

export function helpKindName(id: string, count?: number, helpersNeeded?: number): string {
  if (id === 'tung' && helpersNeeded && helpersNeeded > 1) {
    return `Tungt løft, trenger ${helpersNeeded}`;
  }
  if (id === 'to_personsloft') return 'To-personsløft';
  if (id === 'kanhjelpe') return 'Kan hjelpe';
  if (id === 'kapasitet') {
    if (!count) return 'Kan ta pasienter';
    return count === 1 ? 'Kan ta 1 pasient' : `Kan ta ${count} pasienter`;
  }
  if (id === 'dips' && count) {
    return count === 1 ? '1 ny i DIPS til vurdering' : `${count} nye i DIPS til vurdering`;
  }
  if (id === 'pasienter' && count) {
    return count === 1 ? 'Trenger at noen tar 1 pasient' : `Trenger at noen tar ${count} pasienter`;
  }
  return HELP_KINDS.find((k) => k.id === id)?.navn ?? 'Hjelp';
}

/** Overskrift på varsel om ny forespørsel (åpen app og låst skjerm). */
export function newAlertTitle(r: { kind: string; fromName: string; toUid?: string }): string {
  if (r.kind === 'kapasitet') {
    return r.toUid
      ? `🙋 ${r.fromName} kan ta pasienter for deg`
      : `🙋 ${r.fromName} har ledig kapasitet`;
  }
  if (r.kind === 'dips') return `📋 Nye i DIPS – fra ${r.fromName}`;
  if (r.kind === 'kanhjelpe') return `🙋 ${r.fromName} er ledig og kan hjelpe`;
  return r.toUid ? `🔔 ${r.fromName} spør deg om hjelp` : `🔔 ${r.fromName} trenger hjelp`;
}

/** «1 pasient» / «2 pasienter». */
export const patients = (n: number) => (n === 1 ? '1 pasient' : `${n} pasienter`);

/**
 * Overskrift på varsel når noen svarer. `took` = hvor mange av pasientene de tok
 * (Rikard 9. des: man kan ta bare noen av dem).
 */
export function answerTitle(kind: string, name: string, took?: number): string {
  if (kind === 'kapasitet') {
    return took ? `✓ ${name} vil at du tar ${patients(took)}` : `✓ ${name} tar imot tilbudet`;
  }
  if (kind === 'pasienter' && took) return `✓ ${name} tar ${patients(took)}`;
  if (kind === 'dips') return `✓ ${name} tar ${took ? patients(took) : 'pasientene'} fra DIPS`;
  return `✓ ${name} kommer!`;
}

/** Hva som gjenstår: «Trenger fortsatt 1 pasient» / «Kan ta 1 til». Tom når alt er tatt. */
export function leftText(kind: string, left: number | undefined): string {
  if (typeof left !== 'number' || left <= 0) return '';
  if (kind === 'kapasitet') return `Kan ta ${left} til`;
  if (kind === 'dips') return `Fortsatt ${left} i DIPS`;
  return `Trenger fortsatt ${patients(left)}`;
}
