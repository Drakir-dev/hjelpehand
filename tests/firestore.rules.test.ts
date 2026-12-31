/// <reference types="node" />
// Automatiske tester av firestore.rules. Kjøres mot Firebase-emulatoren:
//   npm run test:rules
import { readFileSync } from 'node:fs';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp,
  arrayRemove,
  arrayUnion,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const TEAM = 'test-elg-trapp-47';

let env: RulesTestEnvironment;

function member(name = 'Kari') {
  return {
    displayName: name,
    status: 'ikke_pa_jobb',
    place: 'annet',
    updatedAt: serverTimestamp(),
    workDay: '2026-12-08',
    joinedAt: serverTimestamp(),
  };
}

const db = (uid: string | null) =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-hjelpehand',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus' });
  });
});

async function join(uid: string, name = 'Kari') {
  const ref = doc(db(uid), 'teams', TEAM, 'members', uid);
  try {
    await setDoc(ref, member(name));
  } catch {
    // Teamet har admin: bli med som «venter», og la admin godta (her uten regler).
    await setDoc(ref, { ...member(name), pending: true });
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'teams', TEAM, 'members', uid), {
        pending: deleteField(),
      });
    });
  }
}

describe('team', () => {
  it('innlogget kan hente teamet med riktig kode', async () => {
    await assertSucceeds(getDoc(doc(db('kari'), 'teams', TEAM)));
  });

  it('ikke innlogget kan ikke hente teamet', async () => {
    await assertFails(getDoc(doc(db(null), 'teams', TEAM)));
  });

  it('kan ikke liste alle team', async () => {
    await assertFails(getDocs(collection(db('kari'), 'teams')));
  });

  it('kan ikke opprette eller endre team fra appen', async () => {
    await assertFails(setDoc(doc(db('kari'), 'teams', 'nytt-team-123'), { name: 'X' }));
    await assertFails(updateDoc(doc(db('kari'), 'teams', TEAM), { name: 'X' }));
  });
});

describe('bli med', () => {
  it('kan bli med i et team som finnes', async () => {
    await assertSucceeds(join('kari'));
  });

  it('kan ikke bli med i et team som ikke finnes', async () => {
    await assertFails(setDoc(doc(db('kari'), 'teams', 'feil-kode-1', 'members', 'kari'), member()));
  });

  it('kan ikke lage medlemsdokument for en annen', async () => {
    await assertFails(setDoc(doc(db('kari'), 'teams', TEAM, 'members', 'ola'), member()));
  });

  it('ikke innlogget kan ikke bli med', async () => {
    await assertFails(setDoc(doc(db(null), 'teams', TEAM, 'members', 'kari'), member()));
  });

  it('navn kan ikke være tomt eller over 30 tegn', async () => {
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertFails(setDoc(ref, member('   ')));
    await assertFails(setDoc(ref, member('a'.repeat(31))));
    await assertSucceeds(setDoc(ref, member('a'.repeat(30))));
  });

  it('ugyldig status, sted eller arbeidsdag stoppes', async () => {
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertFails(setDoc(ref, { ...member(), status: 'sover' }));
    await assertFails(setDoc(ref, { ...member(), place: 'Rom 12, seng 3' }));
    await assertFails(setDoc(ref, { ...member(), workDay: 'i dag' }));
  });

  it('ukjente felt stoppes (f.eks. fritekst)', async () => {
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertFails(setDoc(ref, { ...member(), notat: 'hei' }));
  });

  it('egen farge: bare fargene i lista', async () => {
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertFails(setDoc(ref, { ...member(), color: '#FF0000' }));
    await assertFails(setDoc(ref, { ...member(), color: 'Rom 12' }));
    await assertSucceeds(setDoc(ref, { ...member(), color: 'rosa' }));
  });

  it('tidspunkt må være servertid', async () => {
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertFails(setDoc(ref, { ...member(), updatedAt: new Date('2020-01-01') }));
    await assertFails(setDoc(ref, { ...member(), joinedAt: new Date('2020-01-01') }));
  });
});

describe('lese teamets data', () => {
  it('medlem kan lese kollegaer', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(getDocs(collection(db('kari'), 'teams', TEAM, 'members')));
    await assertSucceeds(getDoc(doc(db('kari'), 'teams', TEAM, 'members', 'ola')));
  });

  it('kan ikke lese teamet uten å være medlem', async () => {
    await join('ola', 'Ola');
    await assertFails(getDocs(collection(db('fremmed'), 'teams', TEAM, 'members')));
    await assertFails(getDoc(doc(db('fremmed'), 'teams', TEAM, 'members', 'ola')));
  });

  it('kan alltid sjekke sitt eget dokument', async () => {
    await assertSucceeds(getDoc(doc(db('kari'), 'teams', TEAM, 'members', 'kari')));
  });
});

describe('endre og slette', () => {
  it('kan endre sin egen status', async () => {
    await join('kari');
    await assertSucceeds(
      updateDoc(doc(db('kari'), 'teams', TEAM, 'members', 'kari'), {
        status: 'ledig',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('kan ikke endre andres status', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertFails(
      updateDoc(doc(db('kari'), 'teams', TEAM, 'members', 'ola'), {
        status: 'ledig',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('kan ikke endre når man ble med', async () => {
    await join('kari');
    await assertFails(
      updateDoc(doc(db('kari'), 'teams', TEAM, 'members', 'kari'), {
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('kan slette seg selv, men ikke andre', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertFails(deleteDoc(doc(db('kari'), 'teams', TEAM, 'members', 'ola')));
    await assertSucceeds(deleteDoc(doc(db('kari'), 'teams', TEAM, 'members', 'kari')));
  });
});

describe('egne steder', () => {
  const place = (name = 'Rom 12', uid = 'kari') => ({
    name,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });

  it('medlem kan legge til og se et nytt sted', async () => {
    await join('kari');
    await assertSucceeds(setDoc(doc(db('kari'), 'teams', TEAM, 'places', 'rom_12'), place()));
    await assertSucceeds(getDocs(collection(db('kari'), 'teams', TEAM, 'places')));
  });

  it('norske bokstaver i navnet er greit', async () => {
    await join('kari');
    await assertSucceeds(
      setDoc(doc(db('kari'), 'teams', TEAM, 'places', 'basseng'), place('Bassengøvelse')),
    );
  });

  it('ikke-medlem kan verken legge til eller se steder', async () => {
    await assertFails(
      setDoc(doc(db('fremmed'), 'teams', TEAM, 'places', 'rom_12'), place('Rom 12', 'fremmed')),
    );
    await assertFails(getDocs(collection(db('fremmed'), 'teams', TEAM, 'places')));
  });

  it('for langt, for kort eller rare tegn stoppes', async () => {
    await join('kari');
    const ref = doc(db('kari'), 'teams', TEAM, 'places', 'x');
    await assertFails(setDoc(ref, place('a'.repeat(21))));
    await assertFails(setDoc(ref, place('a')));
    await assertFails(setDoc(ref, place('Rom 12: Ola N. (f. 1950)')));
  });

  it('ukjente felt og falsk avsender stoppes', async () => {
    await join('kari');
    const ref = doc(db('kari'), 'teams', TEAM, 'places', 'rom_12');
    await assertFails(setDoc(ref, { ...place(), notat: 'hei' }));
    await assertFails(setDoc(ref, place('Rom 12', 'ola')));
  });

  it('medlem kan gi stedet nytt navn (bare navnet) og fjerne det', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await setDoc(doc(db('kari'), 'teams', TEAM, 'places', 'rom_12'), place());
    const olaRef = doc(db('ola'), 'teams', TEAM, 'places', 'rom_12');
    await assertSucceeds(updateDoc(olaRef, { name: 'Rom 13' }));
    await assertFails(updateDoc(olaRef, { name: 'x' }));
    await assertFails(updateDoc(olaRef, { name: '010190 12345' }));
    await assertFails(updateDoc(olaRef, { name: 'Rom <13>' }));
    await assertFails(updateDoc(olaRef, { name: 'Rom 14', createdByUid: 'ola' }));
    await assertFails(
      updateDoc(doc(db('per'), 'teams', TEAM, 'places', 'rom_12'), { name: 'Rom 15' }),
    );
    await assertSucceeds(deleteDoc(olaRef));
  });

  it('medlem kan velge et eget sted', async () => {
    await join('kari');
    await assertSucceeds(
      updateDoc(doc(db('kari'), 'teams', TEAM, 'members', 'kari'), {
        place: 'rom_12',
        updatedAt: serverTimestamp(),
      }),
    );
  });
});

describe('hjelpeforespørsler', () => {
  function request(fromUid: string, overrides: Record<string, unknown> = {}) {
    return {
      fromUid,
      fromName: 'Anna',
      place: 'treningssal',
      kind: 'forflytning',
      helpersNeeded: 1,
      helperUids: [],
      helperNames: [],
      createdAt: serverTimestamp(),
      workDay: '2026-12-08',
      state: 'open',
      ...overrides,
    };
  }
  const reqRef = (uid: string, id = 'r1') => doc(db(uid), 'teams', TEAM, 'requests', id);
  /** «Jeg kommer»-endring: legger uid/navn til etter de som allerede kommer. */
  const come = (
    uid: string,
    name: string,
    before: string[] = [],
    beforeNames: string[] = [],
    state = 'accepted',
  ) => ({
    helperUids: [...before, uid],
    helperNames: [...beforeNames, name],
    state,
  });

  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
    await join('per', 'Per');
  });

  it('medlem kan be om hjelp, og andre medlemmer ser den', async () => {
    await assertSucceeds(setDoc(reqRef('anna'), request('anna')));
    await assertSucceeds(getDoc(reqRef('kari')));
    await assertSucceeds(getDocs(collection(db('kari'), 'teams', TEAM, 'requests')));
  });

  it('ikke-medlem kan verken sende eller se', async () => {
    await assertFails(setDoc(reqRef('ola'), request('ola')));
    await setDoc(reqRef('anna'), request('anna'));
    await assertFails(getDoc(reqRef('ola')));
  });

  it('feil type, falsk avsender, fritekst, ferdige hjelpere eller feil start stoppes', async () => {
    await assertFails(setDoc(reqRef('anna'), request('anna', { kind: 'pasient' })));
    await assertFails(setDoc(reqRef('anna'), request('kari')));
    await assertFails(setDoc(reqRef('anna'), request('anna', { text: 'hei' })));
    await assertFails(setDoc(reqRef('anna'), request('anna', { state: 'accepted' })));
    await assertFails(
      setDoc(reqRef('anna'), request('anna', { helperUids: ['kari'], helperNames: ['Kari'] })),
    );
    await assertFails(setDoc(reqRef('anna'), request('anna', { createdAt: new Date(0) })));
  });

  it('ingen kan sende, svare eller spørre i en annens navn', async () => {
    await assertFails(setDoc(reqRef('anna'), request('anna', { fromName: 'Kari' })));
    await assertFails(
      setDoc(reqRef('anna', 'r2'), request('anna', { toUid: 'kari', toName: 'Per' })),
    );
    await setDoc(reqRef('anna', 'r3'), request('anna'));
    await assertFails(updateDoc(reqRef('kari', 'r3'), come('kari', 'Per')));
    await assertSucceeds(updateDoc(reqRef('kari', 'r3'), come('kari', 'Kari')));
  });

  it('«Ta pasienter» krever et antall fra 1 til 10, og bare den typen har antall', async () => {
    await assertSucceeds(setDoc(reqRef('anna'), request('anna', { kind: 'pasienter', count: 3 })));
    await assertFails(setDoc(reqRef('anna', 'r2'), request('anna', { kind: 'pasienter' })));
    await assertFails(
      setDoc(reqRef('anna', 'r3'), request('anna', { kind: 'pasienter', count: 0 })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r4'), request('anna', { kind: 'pasienter', count: 11 })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r5'), request('anna', { kind: 'pasienter', count: '3' })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r6'), request('anna', { kind: 'forflytning', count: 2 })),
    );
  });

  it('kort tekst bare ved «Spørsmål» og «Annet», maks 80 tegn', async () => {
    await assertSucceeds(
      setDoc(
        reqRef('anna'),
        request('anna', {
          kind: 'sporsmal',
          note: 'Har noen en ekstra rullator?',
        }),
      ),
    );
    await assertSucceeds(
      setDoc(reqRef('anna', 'r2'), request('anna', { kind: 'annet', note: 'Bær utstyr' })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r3'), request('anna', { kind: 'forflytning', note: 'hei' })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r4'), request('anna', { kind: 'sporsmal', note: 'x'.repeat(81) })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r5'), request('anna', { kind: 'sporsmal', note: '   ' })),
    );
    // Noe som ligner et fødselsnummer stoppes, også med mellomrom eller på ny linje.
    await assertFails(
      setDoc(reqRef('anna', 'r6'), request('anna', { kind: 'annet', note: 'pas 01019912345' })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r7'), request('anna', { kind: 'annet', note: 'hei\n010199 12345' })),
    );
    // Med bindestrek, punktum eller som dato (gjennomgang 10. des).
    for (const note of ['010199-12345', '01.01.99 12345', '01/01/99-12345']) {
      await assertFails(setDoc(reqRef('anna', 'r8'), request('anna', { kind: 'annet', note })));
    }
    await assertSucceeds(
      setDoc(
        reqRef('anna', 'r9'),
        request('anna', { kind: 'annet', note: 'Møte 10.12.2026 kl 14' }),
      ),
    );
  });

  it('visningsnavn og nytt sted kan ikke ligne et fødselsnummer (gjennomgang 10. des)', async () => {
    await assertFails(
      setDoc(doc(db('ny'), 'teams', TEAM, 'members', 'ny'), member('010199 12345')),
    );
    const sted = (name: string) => ({ name, createdByUid: 'anna', createdAt: serverTimestamp() });
    await assertFails(
      setDoc(doc(db('anna'), 'teams', TEAM, 'places', 'x'), sted('01.01.99 12345')),
    );
    await assertSucceeds(setDoc(doc(db('anna'), 'teams', TEAM, 'places', 'y'), sted('Rom 12')));
  });

  it('tilbudet «Kan ta X pasienter» har et antall, og kan gis til én bestemt', async () => {
    await assertSucceeds(
      setDoc(reqRef('anna'), request('anna', { kind: 'kapasitet', count: 2, notifyAll: true })),
    );
    await assertFails(setDoc(reqRef('anna', 'r2'), request('anna', { kind: 'kapasitet' })));
    await assertSucceeds(
      setDoc(
        reqRef('anna', 'r3'),
        request('anna', { kind: 'kapasitet', count: 2, toUid: 'kari', toName: 'Kari' }),
      ),
    );
  });

  it('«Tungt løft» trenger 1–4 hjelpere, andre typer bare én', async () => {
    await assertSucceeds(
      setDoc(reqRef('anna'), request('anna', { kind: 'tung', helpersNeeded: 3 })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r2'), request('anna', { kind: 'tung', helpersNeeded: 0 })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r3'), request('anna', { kind: 'tung', helpersNeeded: 5 })),
    );
    await assertFails(
      setDoc(reqRef('anna', 'r4'), request('anna', { kind: 'forflytning', helpersNeeded: 2 })),
    );
  });

  it('«Jeg kommer»: en annen kan ta en åpen forespørsel', async () => {
    await setDoc(reqRef('anna'), request('anna'));
    await assertSucceeds(updateDoc(reqRef('kari'), come('kari', 'Kari')));
  });

  it('kan ikke ta en forespørsel som allerede er tatt', async () => {
    await setDoc(reqRef('anna'), request('anna'));
    await updateDoc(reqRef('kari'), come('kari', 'Kari'));
    await assertFails(updateDoc(reqRef('per'), come('per', 'Per', ['kari'], ['Kari'])));
  });

  it('tung pasient: står åpen til nok hjelpere har meldt seg', async () => {
    await setDoc(reqRef('anna'), request('anna', { kind: 'tung', helpersNeeded: 2 }));
    await assertFails(updateDoc(reqRef('kari'), come('kari', 'Kari')));
    await assertSucceeds(updateDoc(reqRef('kari'), come('kari', 'Kari', [], [], 'open')));
    await assertFails(updateDoc(reqRef('kari'), come('kari', 'Kari', ['kari'], ['Kari'], 'open')));
    await assertFails(updateDoc(reqRef('per'), come('per', 'Per', ['kari'], ['Kari'], 'open')));
    await assertSucceeds(updateDoc(reqRef('per'), come('per', 'Per', ['kari'], ['Kari'])));
  });

  it('kan ikke svare i andres navn, endre andre felt, fjerne andre eller ta sin egen', async () => {
    await setDoc(reqRef('anna'), request('anna', { kind: 'tung', helpersNeeded: 3 }));
    await updateDoc(reqRef('kari'), come('kari', 'Kari', [], [], 'open'));
    await assertFails(updateDoc(reqRef('per'), come('ola', 'Ola', ['kari'], ['Kari'], 'open')));
    await assertFails(
      updateDoc(reqRef('per'), {
        ...come('per', 'Per', ['kari'], ['Kari'], 'open'),
        kind: 'annet',
      }),
    );
    await assertFails(updateDoc(reqRef('per'), come('per', 'Per', [], [], 'open')));
    await assertFails(updateDoc(reqRef('per'), come('per', '', ['kari'], ['Kari'], 'open')));
    await assertFails(updateDoc(reqRef('kari'), { state: 'closed' }));
    await assertFails(updateDoc(reqRef('anna'), come('anna', 'Anna', ['kari'], ['Kari'], 'open')));
  });

  it('den som spurte kan avslutte, både åpen og tatt', async () => {
    await setDoc(reqRef('anna'), request('anna'));
    await assertSucceeds(updateDoc(reqRef('anna'), { state: 'closed' }));
    await setDoc(reqRef('anna', 'r2'), request('anna'));
    await updateDoc(reqRef('kari', 'r2'), come('kari', 'Kari'));
    await assertSucceeds(updateDoc(reqRef('anna', 'r2'), { state: 'closed' }));
  });

  it('bare den som spurte, eller admin, kan slette en forespørsel', async () => {
    await setDoc(reqRef('anna'), request('anna'));
    await assertFails(deleteDoc(reqRef('kari')));
    await assertSucceeds(deleteDoc(reqRef('anna')));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['kari'] });
    });
    await setDoc(reqRef('anna', 'r2'), request('anna'));
    await assertSucceeds(deleteDoc(reqRef('kari', 'r2')));
  });

  describe('ta noen av pasientene (left/takes)', () => {
    const pas = (extra: Record<string, unknown> = {}) =>
      request('anna', { kind: 'pasienter', count: 3, left: 3, takes: [], ...extra });

    it('starter med left = count og tom takes, bare for typer med antall', async () => {
      await assertSucceeds(setDoc(reqRef('anna'), pas()));
      await assertFails(setDoc(reqRef('anna', 'r2'), pas({ left: 2 })));
      await assertFails(setDoc(reqRef('anna', 'r3'), pas({ takes: [1] })));
      const noTakes: Record<string, unknown> = pas();
      delete noTakes.takes;
      await assertFails(setDoc(reqRef('anna', 'r4'), noTakes));
      await assertFails(setDoc(reqRef('anna', 'r5'), request('anna', { left: 1, takes: [] })));
      await assertSucceeds(
        setDoc(
          reqRef('anna', 'r6'),
          request('anna', { kind: 'kapasitet', count: 2, left: 2, takes: [] }),
        ),
      );
    });

    it('tar 1 av 3: trekkes fra og står åpen, så tar en annen resten', async () => {
      await setDoc(reqRef('anna'), pas());
      await assertSucceeds(
        updateDoc(reqRef('kari'), { ...come('kari', 'Kari', [], [], 'open'), left: 2, takes: [1] }),
      );
      // Samme person kan ikke ta flere ganger.
      await assertFails(
        updateDoc(reqRef('kari'), {
          ...come('kari', 'Kari', ['kari'], ['Kari'], 'accepted'),
          left: 0,
          takes: [1, 2],
        }),
      );
      await assertSucceeds(
        updateDoc(reqRef('per'), {
          ...come('per', 'Per', ['kari'], ['Kari'], 'accepted'),
          left: 0,
          takes: [1, 2],
        }),
      );
      const d = (await getDoc(reqRef('anna'))).data()!;
      expect(d.state).toBe('accepted');
      expect(d.takes).toEqual([1, 2]);
    });

    it('feil antall, feil takes eller feil state stoppes', async () => {
      await setDoc(reqRef('anna'), pas());
      const open = come('kari', 'Kari', [], [], 'open');
      // Tar ingenting, mer enn det er, eller under null.
      await assertFails(updateDoc(reqRef('kari'), { ...open, left: 3, takes: [0] }));
      await assertFails(updateDoc(reqRef('kari'), { ...open, left: -1, takes: [4] }));
      // takes stemmer ikke med det som ble trukket fra.
      await assertFails(updateDoc(reqRef('kari'), { ...open, left: 2, takes: [2] }));
      // Lukket selv om det er igjen, eller åpen når alt er tatt.
      await assertFails(
        updateDoc(reqRef('kari'), { ...come('kari', 'Kari'), left: 1, takes: [2] }),
      );
      await assertFails(updateDoc(reqRef('kari'), { ...open, left: 0, takes: [3] }));
      // Uten å trekke fra (gammel app) går ikke.
      await assertFails(updateDoc(reqRef('kari'), come('kari', 'Kari')));
    });

    it('«Nye i DIPS» har antall og kan tas litt etter litt (Rikard 9. des)', async () => {
      const dips = request('anna', {
        kind: 'dips',
        count: 2,
        left: 2,
        takes: [],
        place: 'flere_steder',
        notifyAll: true,
      });
      await assertFails(setDoc(reqRef('anna', 'd0'), { ...dips, left: 1 }));
      await assertFails(
        setDoc(reqRef('anna', 'd2'), request('anna', { kind: 'dips', note: 'Ola Nordmann' })),
      );
      await assertSucceeds(setDoc(reqRef('anna'), dips));
      await assertSucceeds(
        updateDoc(reqRef('kari'), { ...come('kari', 'Kari', [], [], 'open'), left: 1, takes: [1] }),
      );
      await assertSucceeds(
        updateDoc(reqRef('per'), {
          ...come('per', 'Per', ['kari'], ['Kari'], 'accepted'),
          left: 0,
          takes: [1, 1],
        }),
      );
    });

    it('generelt tilbud «Kan hjelpe»: uten antall, med frivillig kort tekst', async () => {
      await assertSucceeds(
        setDoc(reqRef('anna', 'k1'), request('anna', { kind: 'kanhjelpe', notifyAll: true })),
      );
      await assertFails(
        setDoc(reqRef('anna', 'k2'), request('anna', { kind: 'kanhjelpe', count: 2 })),
      );
      await assertSucceeds(
        setDoc(
          reqRef('anna', 'k3'),
          request('anna', { kind: 'kanhjelpe', note: 'Har tid til forflytning' }),
        ),
      );
      await assertFails(
        setDoc(reqRef('anna', 'k4'), request('anna', { kind: 'kanhjelpe', note: 'x'.repeat(81) })),
      );
      await assertFails(
        setDoc(reqRef('anna', 'k5'), request('anna', { kind: 'kanhjelpe', note: '01019912345' })),
      );
      await assertSucceeds(
        setDoc(
          reqRef('anna', 'k6'),
          request('anna', { kind: 'kapasitet', count: 2, left: 2, takes: [], note: 'Etter lunsj' }),
        ),
      );
      await assertFails(
        setDoc(reqRef('anna', 'k7'), request('anna', { kind: 'forflytning', note: 'hei' })),
      );
    });

    it('gamle forespørsler uten left virker som før, og kan ikke få left', async () => {
      await setDoc(reqRef('anna'), request('anna', { kind: 'pasienter', count: 3 }));
      await assertFails(
        updateDoc(reqRef('kari'), { ...come('kari', 'Kari'), left: 0, takes: [3] }),
      );
      await assertSucceeds(updateDoc(reqRef('kari'), come('kari', 'Kari')));
    });
  });

  describe('angre / «Jeg kan likevel ikke» (Rikard 9. des)', () => {
    const pas = () => request('anna', { kind: 'pasienter', count: 3, left: 3, takes: [] });

    it('hjelper kan trekke seg, og antallet legges tilbake', async () => {
      await setDoc(reqRef('anna'), pas());
      await updateDoc(reqRef('kari'), {
        ...come('kari', 'Kari', [], [], 'open'),
        left: 2,
        takes: [1],
      });
      await updateDoc(reqRef('per'), {
        ...come('per', 'Per', ['kari'], ['Kari'], 'accepted'),
        left: 0,
        takes: [1, 2],
      });
      // Feil antall tilbake eller feil liste stoppes.
      await assertFails(
        updateDoc(reqRef('kari'), {
          helperUids: ['per'],
          helperNames: ['Per'],
          takes: [2],
          left: 2,
          state: 'open',
        }),
      );
      await assertFails(
        updateDoc(reqRef('kari'), {
          helperUids: ['per'],
          helperNames: ['Per'],
          takes: [1, 2],
          left: 1,
          state: 'open',
        }),
      );
      // Kan ikke fjerne en annen.
      await assertFails(
        updateDoc(reqRef('kari'), {
          helperUids: ['kari'],
          helperNames: ['Kari'],
          takes: [1],
          left: 2,
          state: 'open',
        }),
      );
      // Må bli åpen igjen.
      await assertFails(
        updateDoc(reqRef('kari'), {
          helperUids: ['per'],
          helperNames: ['Per'],
          takes: [2],
          left: 1,
          state: 'accepted',
        }),
      );
      await assertSucceeds(
        updateDoc(reqRef('kari'), {
          helperUids: ['per'],
          helperNames: ['Per'],
          takes: [2],
          left: 1,
          state: 'open',
        }),
      );
      const d = (await getDoc(reqRef('anna'))).data()!;
      expect(d.left).toBe(1);
      expect(d.state).toBe('open');
    });

    it('hjelper nr. 10 kan også trekke seg (gjennomgang 13. des)', async () => {
      const others = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9'];
      await env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'teams', TEAM, 'requests', 'r1'), {
          ...request('anna', { kind: 'pasienter', count: 10, left: 0, takes: Array(10).fill(1) }),
          helperUids: [...others, 'kari'],
          helperNames: [...others, 'Kari'],
          state: 'accepted',
        });
      });
      await assertSucceeds(
        updateDoc(reqRef('kari'), {
          helperUids: others,
          helperNames: others,
          takes: Array(9).fill(1),
          left: 1,
          state: 'open',
        }),
      );
    });

    it('vanlig «Jeg kommer» kan angres, men ikke av andre eller når den er lukket', async () => {
      await setDoc(reqRef('anna'), request('anna'));
      await updateDoc(reqRef('kari'), come('kari', 'Kari'));
      const back = { helperUids: [], helperNames: [], state: 'open' };
      await assertFails(updateDoc(reqRef('per'), back));
      await assertFails(updateDoc(reqRef('kari'), { ...back, left: 1, takes: [] }));
      await assertSucceeds(updateDoc(reqRef('kari'), back));
      await updateDoc(reqRef('kari'), come('kari', 'Kari'));
      await updateDoc(reqRef('anna'), { state: 'closed' });
      await assertFails(updateDoc(reqRef('kari'), back));
    });
  });
});

describe('spør direkte og varsle alle', () => {
  const base = (fromUid: string, extra: Record<string, unknown> = {}) => ({
    fromUid,
    fromName: 'Anna',
    place: 'treningssal',
    kind: 'forflytning',
    helpersNeeded: 1,
    helperUids: [],
    helperNames: [],
    createdAt: serverTimestamp(),
    workDay: '2026-12-08',
    state: 'open',
    ...extra,
  });
  const ref = (uid: string, id = 'd1') => doc(db(uid), 'teams', TEAM, 'requests', id);

  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
    await join('per', 'Per');
  });

  it('kan spørre en kollega direkte, og bare hen kan svare', async () => {
    await assertSucceeds(setDoc(ref('anna'), base('anna', { toUid: 'kari', toName: 'Kari' })));
    await assertFails(
      updateDoc(ref('per'), { helperUids: ['per'], helperNames: ['Per'], state: 'accepted' }),
    );
    await assertSucceeds(
      updateDoc(ref('kari'), { helperUids: ['kari'], helperNames: ['Kari'], state: 'accepted' }),
    );
  });

  it('kan ikke spørre seg selv, en som ikke er med, eller uten navn', async () => {
    await assertFails(setDoc(ref('anna', 'a'), base('anna', { toUid: 'anna', toName: 'Anna' })));
    await assertFails(setDoc(ref('anna', 'b'), base('anna', { toUid: 'ola', toName: 'Ola' })));
    await assertFails(setDoc(ref('anna', 'c'), base('anna', { toUid: 'kari' })));
    await assertFails(
      setDoc(
        ref('anna', 'd'),
        base('anna', { kind: 'tung', helpersNeeded: 2, toUid: 'kari', toName: 'Kari' }),
      ),
    );
  });

  it('«varsle alle» er bare true', async () => {
    await assertSucceeds(setDoc(ref('anna', 'e'), base('anna', { notifyAll: true })));
    await assertFails(setDoc(ref('anna', 'f'), base('anna', { notifyAll: 'ja' })));
  });
});

describe('fritekstsvar', () => {
  const base = (extra: Record<string, unknown> = {}) => ({
    fromUid: 'anna',
    fromName: 'Anna',
    place: 'treningssal',
    kind: 'forflytning',
    helpersNeeded: 1,
    helperUids: [],
    helperNames: [],
    createdAt: serverTimestamp(),
    workDay: '2026-12-08',
    state: 'open',
    ...extra,
  });
  const ref = (uid: string, id = 's1') => doc(db(uid), 'teams', TEAM, 'requests', id);
  const kari = { uid: 'kari', name: 'Kari', text: 'Kommer om 5 min' };

  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
    await join('per', 'Per');
  });

  it('medlemmer kan svare etter hverandre, også den som spurte og etter at den er tatt', async () => {
    await setDoc(ref('anna'), base());
    await assertSucceeds(updateDoc(ref('kari'), { replies: [kari] }));
    const anna = { uid: 'anna', name: 'Anna', text: 'Takk!' };
    await assertSucceeds(updateDoc(ref('anna'), { replies: [kari, anna] }));
    await updateDoc(ref('per'), { helperUids: ['per'], helperNames: ['Per'], state: 'accepted' });
    const per = { uid: 'per', name: 'Per', text: 'Jeg tar den' };
    await assertSucceeds(updateDoc(ref('per'), { replies: [kari, anna, per] }));
  });

  it('ikke i andres navn, ikke endre eller fjerne gamle svar, ikke andre felt', async () => {
    await setDoc(ref('anna'), base());
    await assertFails(updateDoc(ref('per'), { replies: [kari] }));
    await assertFails(updateDoc(ref('kari'), { replies: [{ ...kari, name: 'Sjefen' }] }));
    await updateDoc(ref('kari'), { replies: [kari] });
    const per = { uid: 'per', name: 'Per', text: 'Ok' };
    await assertFails(updateDoc(ref('per'), { replies: [per] }));
    await assertFails(updateDoc(ref('per'), { replies: [{ ...kari, text: 'Endret' }, per] }));
    await assertFails(updateDoc(ref('per'), { replies: [kari, per, per] }));
    await assertFails(updateDoc(ref('per'), { replies: [kari, per], kind: 'annet' }));
    await assertSucceeds(updateDoc(ref('per'), { replies: [kari, per] }));
  });

  it('eget svar kan endres: bare teksten, samme krav som nytt svar', async () => {
    const per = { uid: 'per', name: 'Per', text: 'Ok' };
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM, 'requests', 's1'), {
        ...base({ replies: [kari, per] }),
        createdAt: Timestamp.now(),
      });
    });
    const k2 = { ...kari, text: 'Kommer om 10 min' };
    await assertSucceeds(updateDoc(ref('kari'), { replies: [k2, per], replyAt: 0 }));
    // Ikke andres svar, ikke feil plass, ikke annet navn, ikke fødselsnummer eller for langt.
    await assertFails(
      updateDoc(ref('kari'), { replies: [k2, { ...per, text: 'Nei' }], replyAt: 1 }),
    );
    await assertFails(
      updateDoc(ref('per'), { replies: [{ ...k2, text: 'Nei' }, per], replyAt: 0 }),
    );
    await assertFails(
      updateDoc(ref('kari'), { replies: [{ ...k2, text: 'Ja' }, per], replyAt: 1 }),
    );
    await assertFails(
      updateDoc(ref('kari'), { replies: [{ ...k2, name: 'Sjefen' }, per], replyAt: 0 }),
    );
    await assertFails(
      updateDoc(ref('kari'), { replies: [{ ...k2, text: 'Tar 010199 12345' }, per], replyAt: 0 }),
    );
    await assertFails(
      updateDoc(ref('kari'), { replies: [{ ...k2, text: 'x'.repeat(81) }, per], replyAt: 0 }),
    );
    await assertFails(
      updateDoc(ref('kari'), {
        replies: [
          { ...k2, text: 'Ja' },
          { ...per, text: 'Nei' },
        ],
        replyAt: 0,
      }),
    );
    await assertFails(
      updateDoc(ref('kari'), {
        replies: [{ ...k2, text: 'Ja' }, per],
        replyAt: 0,
        state: 'closed',
      }),
    );
  });

  it('eget svar kan slettes; admin kan slette alle svar', async () => {
    const per = { uid: 'per', name: 'Per', text: 'Ok' };
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM, 'requests', 's1'), {
        ...base({ replies: [kari, per] }),
        createdAt: Timestamp.now(),
      });
    });
    await assertFails(updateDoc(ref('per'), { replies: [per] }));
    await assertFails(updateDoc(ref('kari'), { replies: [kari] }));
    await assertFails(updateDoc(ref('kari'), { replies: [], state: 'closed' }));
    await assertSucceeds(updateDoc(ref('kari'), { replies: [per] }));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['anna'] });
    });
    await assertSucceeds(updateDoc(ref('anna'), { replies: [] }));
  });

  it('tom, for lang tekst eller ukjente felt stoppes', async () => {
    await setDoc(ref('anna'), base());
    await assertFails(updateDoc(ref('kari'), { replies: [{ ...kari, text: '   ' }] }));
    await assertFails(updateDoc(ref('kari'), { replies: [{ ...kari, text: 'x'.repeat(81) }] }));
    await assertFails(updateDoc(ref('kari'), { replies: [{ ...kari, pasient: 'nei' }] }));
    await assertFails(updateDoc(ref('kari'), { replies: [{ uid: 'kari', name: 'Kari' }] }));
    await assertFails(updateDoc(ref('kari'), { replies: [{ ...kari, text: 'Tar 010199 12345' }] }));
    await assertSucceeds(updateDoc(ref('kari'), { replies: [{ ...kari, text: 'x'.repeat(80) }] }));
  });

  it('ikke på avsluttede, ikke for ikke-medlemmer, ikke ved opprettelse', async () => {
    await setDoc(ref('anna'), base());
    await updateDoc(ref('anna'), { state: 'closed' });
    await assertFails(updateDoc(ref('kari'), { replies: [kari] }));
    await setDoc(ref('anna', 's2'), base());
    const ola = { uid: 'ola', name: 'Ola', text: 'Hei' };
    await assertFails(updateDoc(ref('ola', 's2'), { replies: [ola] }));
    await assertFails(setDoc(ref('anna', 's3'), base({ replies: [] })));
  });

  it('«Kommer om 5 min»: svar sammen med «Jeg kommer», men ikke i andres navn', async () => {
    await setDoc(ref('anna'), base());
    const come = { helperUids: ['kari'], helperNames: ['Kari'], state: 'accepted' };
    await assertFails(updateDoc(ref('kari'), { ...come, replies: [{ ...kari, name: 'Per' }] }));
    await assertFails(updateDoc(ref('kari'), { ...come, replies: [{ ...kari, text: '' }] }));
    await assertSucceeds(updateDoc(ref('kari'), { ...come, replies: [kari] }));
  });

  it('direkte forespørsel: bare de involverte kan svare', async () => {
    await setDoc(ref('anna'), base({ toUid: 'kari', toName: 'Kari' }));
    await assertFails(
      updateDoc(ref('per'), { replies: [{ uid: 'per', name: 'Per', text: 'Hei' }] }),
    );
    await assertSucceeds(updateDoc(ref('kari'), { replies: [kari] }));
  });

  it('maks 30 svar', async () => {
    const full = Array.from({ length: 30 }, (_, i) => ({ ...kari, text: `Svar ${i}` }));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM, 'requests', 's1'), {
        ...base(),
        createdAt: new Date(),
        replies: full,
      });
    });
    await assertFails(updateDoc(ref('kari'), { replies: [...full, kari] }));
  });
});

describe('dagens plan', () => {
  const planRef = (uid: string, id = 'p1') => doc(db(uid), 'teams', TEAM, 'plan', id);
  const item = (uid: string, extra: Record<string, unknown> = {}) => ({
    uid,
    type: 'mote',
    place: 'moterom',
    start: 540,
    minutes: 60,
    repeat: 'once',
    date: '2026-12-08',
    createdAt: serverTimestamp(),
    ...extra,
  });
  /** Samme som item, men uten feltene som er nevnt. */
  const without = (o: Record<string, unknown>, ...keys: string[]) =>
    Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
  });

  it('medlem kan legge inn, kollegaer kan se, bare eier kan fjerne', async () => {
    await assertSucceeds(setDoc(planRef('anna'), item('anna')));
    await assertSucceeds(getDocs(collection(db('kari'), 'teams', TEAM, 'plan')));
    await assertFails(getDocs(collection(db('ola'), 'teams', TEAM, 'plan')));
    await assertFails(deleteDoc(planRef('kari')));
    await assertSucceeds(deleteDoc(planRef('anna')));
  });

  it('bare eier kan endre, med samme krav som ny', async () => {
    await setDoc(planRef('anna'), item('anna', { title: 'Kurs' }));
    const t = serverTimestamp();
    await assertSucceeds(updateDoc(planRef('anna'), { start: 600, minutes: 90, editedAt: t }));
    // Fra «bare én dag» til «hver tirsdag», uten sted og tittel.
    await assertSucceeds(
      updateDoc(planRef('anna'), {
        repeat: 'weekly',
        weekday: 2,
        date: deleteField(),
        place: deleteField(),
        title: deleteField(),
        editedAt: t,
      }),
    );
    await assertSucceeds(updateDoc(planRef('anna'), { type: 'husk', remind: 0, editedAt: t }));
    await assertFails(updateDoc(planRef('kari'), { start: 660, editedAt: t }));
    await assertFails(updateDoc(planRef('anna'), { start: 660 }));
    await assertFails(updateDoc(planRef('anna'), { title: 'Pas 010190 12345', editedAt: t }));
    await assertFails(updateDoc(planRef('anna'), { title: 'a'.repeat(41), editedAt: t }));
    await assertFails(updateDoc(planRef('anna'), { date: '2026-12-09', editedAt: t })); // weekly
    await assertFails(updateDoc(planRef('anna'), { minutes: 5, editedAt: t }));
    await assertFails(updateDoc(planRef('anna'), { uid: 'kari', editedAt: t }));
    await assertFails(updateDoc(planRef('anna'), { note: 'x', editedAt: t }));
    await assertFails(updateDoc(planRef('ola'), { start: 660, editedAt: t }));
  });

  it('gjentakelse: hver uke trenger ukedag, hver hverdag ingenting', async () => {
    const weekly = without(item('anna', { repeat: 'weekly', weekday: 2 }), 'date');
    await assertSucceeds(setDoc(planRef('anna', 'a'), weekly));
    await assertSucceeds(
      setDoc(planRef('anna', 'b'), without(item('anna', { repeat: 'weekdays' }), 'date')),
    );
    await assertFails(setDoc(planRef('anna', 'c'), { ...weekly, weekday: 8 }));
    await assertFails(setDoc(planRef('anna', 'd'), item('anna', { repeat: 'weekly' })));
    await assertFails(setDoc(planRef('anna', 'e'), without(item('anna'), 'date')));
  });

  it('fleks uten sted er greit; fritekst, feil tid, feil type eller andres navn stoppes', async () => {
    await assertSucceeds(
      setDoc(planRef('anna', 'f'), without(item('anna', { type: 'fleks' }), 'place')),
    );
    await assertFails(setDoc(planRef('anna', 'g'), item('kari')));
    await assertFails(setDoc(planRef('anna', 'h'), item('anna', { note: 'Pasient X' })));
    await assertFails(setDoc(planRef('anna', 'i'), item('anna', { type: 'fest' })));
    await assertFails(setDoc(planRef('anna', 'j'), item('anna', { start: 1440 })));
    await assertFails(setDoc(planRef('anna', 'k'), item('anna', { minutes: 5 })));
    await assertFails(setDoc(planRef('anna', 'l'), item('anna', { place: 'Rom 1!' })));
    await assertSucceeds(setDoc(planRef('anna', 'm'), item('anna', { clinic: 'orttek' })));
    await assertFails(setDoc(planRef('anna', 'n'), item('anna', { clinic: 'Pasient Ola' })));
  });

  it('kort tittel («Hva er det?») er lov, men ikke tom, for lang eller med fødselsnummer', async () => {
    await assertSucceeds(setDoc(planRef('anna', 't1'), item('anna', { title: 'Kurs' })));
    await assertFails(setDoc(planRef('anna', 't2'), item('anna', { title: '' })));
    await assertFails(setDoc(planRef('anna', 't3'), item('anna', { title: 'x'.repeat(41) })));
    await assertFails(setDoc(planRef('anna', 't4'), item('anna', { title: 'Hos 01019912345' })));
    await assertFails(setDoc(planRef('anna', 't5'), item('anna', { title: 42 })));
  });

  it('huskelapp uten sted, og påminnelse bare med kjente valg', async () => {
    const husk = without(item('anna', { type: 'husk', title: 'Ring', minutes: 15 }), 'place');
    await assertSucceeds(setDoc(planRef('anna', 'h1'), husk));
    await assertSucceeds(setDoc(planRef('anna', 'h2'), item('anna', { remind: 30 })));
    await assertSucceeds(setDoc(planRef('anna', 'h3'), item('anna', { remind: 0 })));
    await assertFails(setDoc(planRef('anna', 'h4'), item('anna', { remind: 7 })));
    await assertFails(setDoc(planRef('anna', 'h5'), item('anna', { remind: '10' })));
  });
});

describe('telefonnummer', () => {
  it('kan legge inn, endre og fjerne eget nummer', async () => {
    await join('kari');
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertSucceeds(updateDoc(ref, { phone: '91234567', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { phone: '+4791234567', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { phone: deleteField(), updatedAt: serverTimestamp() }));
  });

  it('bare siffer, 8–15 stykker', async () => {
    await join('kari');
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertFails(updateDoc(ref, { phone: '1234', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { phone: 'ring meg', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { phone: '912 34 567', updatedAt: serverTimestamp() }));
  });

  it('«Kan ta X pasienter»: bare et antall 1–6 på eget dokument', async () => {
    await join('kari');
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertSucceeds(updateDoc(ref, { canTake: 3, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { canTake: deleteField(), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { canTake: 0, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { canTake: 7, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { canTake: '3', updatedAt: serverTimestamp() }));
  });

  it('«Kan hjelpe» (Rikard 9. des): bare true på eget dokument', async () => {
    await join('kari');
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertSucceeds(updateDoc(ref, { canHelp: true, updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { canHelp: deleteField(), updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { canHelp: false, updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { canHelp: 'ja', updatedAt: serverTimestamp() }));
  });

  it('tilbud utløper (Rikard 14. des): status og merket endres i samme skriv', async () => {
    await join('kari');
    const ref = doc(db('kari'), 'teams', TEAM, 'members', 'kari');
    await assertSucceeds(updateDoc(ref, { canTake: 2, updatedAt: serverTimestamp() }));
    await assertSucceeds(
      updateDoc(ref, {
        status: 'opptatt',
        canTake: deleteField(),
        canHelp: deleteField(),
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('kan ikke endre andres nummer', async () => {
    await join('kari');
    await join('per', 'Per');
    const ref = doc(db('per'), 'teams', TEAM, 'members', 'kari');
    await assertFails(updateDoc(ref, { phone: '91234567', updatedAt: serverTimestamp() }));
  });
});

describe('gjenopprettingskode', () => {
  const rec = (as: string, uid: string) => doc(db(as), 'teams', TEAM, 'recovery', uid);
  async function makeAdmin(uid: string) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: [uid] });
    });
  }

  it('medlem lager, leser, bytter og sletter sin egen kode', async () => {
    await join('kari');
    await assertSucceeds(
      setDoc(rec('kari', 'kari'), { code: 'K7QM4XTB', createdAt: serverTimestamp() }),
    );
    await assertSucceeds(getDoc(rec('kari', 'kari')));
    await assertSucceeds(
      setDoc(rec('kari', 'kari'), { code: 'ABCD2345', createdAt: serverTimestamp() }),
    );
    await assertSucceeds(deleteDoc(rec('kari', 'kari')));
  });

  it('bare gyldig kode, og ikke uten å være medlem', async () => {
    await join('kari');
    await assertFails(setDoc(rec('kari', 'kari'), { code: 'kort', createdAt: serverTimestamp() }));
    await assertFails(
      setDoc(rec('kari', 'kari'), { code: 'K7QM4XT0', createdAt: serverTimestamp() }),
    );
    await assertFails(
      setDoc(rec('kari', 'kari'), { code: 'K7QM4XTB', createdAt: serverTimestamp(), uid: 'x' }),
    );
    await assertFails(
      setDoc(rec('ukjent', 'ukjent'), { code: 'K7QM4XTB', createdAt: serverTimestamp() }),
    );
  });

  it('andre kan ikke lese, liste eller lage koden min', async () => {
    await join('kari');
    await join('per', 'Per');
    await assertSucceeds(
      setDoc(rec('kari', 'kari'), { code: 'K7QM4XTB', createdAt: serverTimestamp() }),
    );
    await assertFails(getDoc(rec('per', 'kari')));
    await assertFails(getDocs(collection(db('per'), 'teams', TEAM, 'recovery')));
    await assertFails(
      setDoc(rec('per', 'kari'), { code: 'ABCD2345', createdAt: serverTimestamp() }),
    );
  });

  it('admin kan lese og slette en kollegas kode (reserve)', async () => {
    await join('kari');
    await join('per', 'Per');
    await makeAdmin('per');
    await assertSucceeds(
      setDoc(rec('kari', 'kari'), { code: 'K7QM4XTB', createdAt: serverTimestamp() }),
    );
    await assertSucceeds(getDoc(rec('per', 'kari')));
    await assertSucceeds(deleteDoc(rec('per', 'kari')));
  });
});

describe('alt annet', () => {
  it('ukjente samlinger er stengt', async () => {
    await join('kari');
    await assertFails(setDoc(doc(db('kari'), 'teams', TEAM, 'notater', 'n1'), { tekst: 'x' }));
  });
});

describe('varselabonnement (web push)', () => {
  const sub = (overrides: Record<string, unknown> = {}) => ({
    endpoint: 'https://web.push.apple.com/QGv1abcdefghijklmnop',
    p256dh:
      'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    updatedAt: serverTimestamp(),
    ...overrides,
  });
  const subRef = (as: string, uid: string) => doc(db(as), 'teams', TEAM, 'pushSubs', uid);

  beforeEach(async () => {
    await join('kari', 'Kari');
    await join('per', 'Per');
  });

  it('medlem kan lagre sitt eget, og andre medlemmer kan lese det', async () => {
    await assertSucceeds(setDoc(subRef('kari', 'kari'), sub()));
    await assertSucceeds(getDoc(subRef('per', 'kari')));
    await assertSucceeds(getDocs(collection(db('per'), 'teams', TEAM, 'pushSubs')));
  });

  it('kan ikke lagre for en annen, og ikke-medlem kan verken lagre eller lese', async () => {
    await assertFails(setDoc(subRef('kari', 'per'), sub()));
    await assertFails(setDoc(subRef('ola', 'ola'), sub()));
    await setDoc(subRef('kari', 'kari'), sub());
    await assertFails(getDoc(subRef('ola', 'kari')));
  });

  it('ugyldig adresse, ukjente felt eller feil tid stoppes', async () => {
    await assertFails(setDoc(subRef('kari', 'kari'), sub({ endpoint: 'http://evil.example/x' })));
    await assertFails(setDoc(subRef('kari', 'kari'), sub({ extra: 'x' })));
    await assertFails(setDoc(subRef('kari', 'kari'), sub({ auth: 'ikke gyldig!' })));
    await assertFails(setDoc(subRef('kari', 'kari'), sub({ updatedAt: new Date(0) })));
  });

  it('valg for chatvarsel: bare kjente verdier', async () => {
    await assertSucceeds(setDoc(subRef('kari', 'kari'), sub({ chat: 'aldri' })));
    await assertSucceeds(
      updateDoc(subRef('kari', 'kari'), { chat: 'alltid', updatedAt: serverTimestamp() }),
    );
    await assertFails(setDoc(subRef('kari', 'kari'), sub({ chat: 'kanskje' })));
    await assertFails(
      updateDoc(subRef('per', 'kari'), { chat: 'aldri', updatedAt: serverTimestamp() }),
    );
  });

  it('kan slette sitt eget, men ikke andres', async () => {
    await setDoc(subRef('kari', 'kari'), sub());
    await assertFails(deleteDoc(subRef('per', 'kari')));
    await assertSucceeds(deleteDoc(subRef('kari', 'kari')));
  });
});

describe('admin rydder bort kolleger', () => {
  async function makeAdmin(uid: string) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: [uid] });
    });
  }
  async function addSub(uid: string) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM, 'pushSubs', uid), {
        endpoint: 'https://push.example.com/abc',
      });
    });
  }

  it('admin kan fjerne et annet medlem og abonnementet deres', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await addSub('ola');
    await makeAdmin('kari');
    await assertSucceeds(deleteDoc(doc(db('kari'), 'teams', TEAM, 'pushSubs', 'ola')));
    await assertSucceeds(deleteDoc(doc(db('kari'), 'teams', TEAM, 'members', 'ola')));
  });

  it('vanlige medlemmer kan ikke fjerne andre', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await addSub('kari');
    await makeAdmin('kari');
    await assertFails(deleteDoc(doc(db('ola'), 'teams', TEAM, 'members', 'kari')));
    await assertFails(deleteDoc(doc(db('ola'), 'teams', TEAM, 'pushSubs', 'kari')));
  });

  it('admin som ikke er medlem kan ikke fjerne noen', async () => {
    await join('ola', 'Ola');
    await makeAdmin('kari');
    await assertFails(deleteDoc(doc(db('kari'), 'teams', TEAM, 'members', 'ola')));
  });

  it('ingen kan gjøre seg selv til admin', async () => {
    await join('kari');
    await assertFails(updateDoc(doc(db('kari'), 'teams', TEAM), { admins: ['kari'] }));
  });
});

describe('teamchat', () => {
  const MONTH = '2026-12';
  const chatRef = (uid: string, month = MONTH) => doc(db(uid), 'teams', TEAM, 'chat', month);
  const msg = (uid: string, name: string, extra: Record<string, unknown> = {}) => ({
    id: 'abc12345' + uid,
    uid,
    name,
    at: Timestamp.now(),
    text: 'Hei alle',
    ...extra,
  });
  const send = (uid: string, m: Record<string, unknown>) =>
    setDoc(chatRef(uid), { msgs: arrayUnion(m) }, { merge: true });

  it('medlem kan sende og lese meldinger', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(send('kari', msg('kari', 'Kari')));
    await assertSucceeds(send('ola', msg('ola', 'Ola')));
    await assertSucceeds(getDoc(chatRef('ola')));
  });

  it('ikke-medlem kan ikke lese eller sende', async () => {
    await join('kari');
    await send('kari', msg('kari', 'Kari'));
    await assertFails(getDoc(chatRef('fremmed')));
    await assertFails(send('fremmed', msg('fremmed', 'X')));
  });

  it('kan ikke sende i en annens navn eller med feil navn', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertFails(send('kari', msg('ola', 'Ola')));
    await assertFails(send('kari', msg('kari', 'Sjefen')));
  });

  it('tekst maks 200 tegn, ingen ukjente felt, gyldig måned', async () => {
    await join('kari');
    await assertFails(send('kari', msg('kari', 'Kari', { text: 'x'.repeat(201) })));
    await assertFails(send('kari', msg('kari', 'Kari', { text: '  ' })));
    await assertFails(send('kari', msg('kari', 'Kari', { text: 'Sjekk 01019912345' })));
    await assertFails(send('kari', msg('kari', 'Kari', { pasient: 'nei' })));
    await assertFails(
      setDoc(
        chatRef('kari', 'desember'),
        { msgs: arrayUnion(msg('kari', 'Kari')) },
        { merge: true },
      ),
    );
  });

  it('endre egen tekstmelding: bare teksten, samme krav som ny', async () => {
    await join('kari');
    await join('ola', 'Ola');
    const k = msg('kari', 'Kari');
    const o = msg('ola', 'Ola', { text: 'Hei' });
    await send('kari', k);
    await send('ola', o);
    const edit = (uid: string, i: number, m: Record<string, unknown>) => {
      const list: Record<string, unknown>[] = [k, o];
      list[i] = m;
      return updateDoc(chatRef(uid), { msgs: list, editAt: i });
    };
    await assertSucceeds(edit('kari', 0, { ...k, text: 'Hei alle sammen', edited: true }));
    const k2 = { ...k, text: 'Hei alle sammen', edited: true };
    const edit2 = (uid: string, i: number, m: Record<string, unknown>) => {
      const list: Record<string, unknown>[] = [k2, o];
      list[i] = m;
      return updateDoc(chatRef(uid), { msgs: list, editAt: i });
    };
    // Ikke andres melding, ikke uten «edited», ikke fødselsnummer, ikke andre felt.
    await assertFails(edit2('kari', 1, { ...o, text: 'Endret', edited: true }));
    await assertFails(edit2('ola', 0, { ...k2, text: 'Endret' + '!', edited: true }));
    await assertFails(edit2('kari', 0, { ...k, text: 'Ny tekst' }));
    await assertFails(edit2('kari', 0, { ...k2, text: 'Pas 010190 12345', edited: true }));
    await assertFails(edit2('kari', 0, { ...k2, text: 'x'.repeat(201), edited: true }));
    await assertFails(edit2('kari', 0, { ...k2, text: 'Hei', name: 'Sjefen' }));
    await assertFails(edit2('kari', 0, { ...k2, text: 'Hei', at: Timestamp.now() }));
    await assertFails(edit2('kari', 0, { ...k2, text: 'Hei', kind: 'bytte', day: '2026-12-12' }));
    // Feil plass i `editAt`, eller endre en annen melding samtidig.
    await assertFails(
      updateDoc(chatRef('kari'), { msgs: [{ ...k2, text: 'Hei', edited: true }, o], editAt: 1 }),
    );
    await assertFails(
      updateDoc(chatRef('kari'), {
        msgs: [
          { ...k2, text: 'Hei', edited: true },
          { ...o, text: 'Hallo' },
        ],
        editAt: 0,
      }),
    );
    await assertFails(
      updateDoc(chatRef('kari'), { msgs: [{ ...k2, text: 'Hei', edited: true }], editAt: 0 }),
    );
    await assertSucceeds(edit2('kari', 0, { ...k2, text: 'Hei igjen' }));
  });

  it('tidspunkt må være nær servertiden', async () => {
    await join('kari');
    const old = Timestamp.fromMillis(Date.now() - 3 * 60 * 60 * 1000);
    await assertFails(send('kari', msg('kari', 'Kari', { at: old })));
  });

  it('hurtigknapper: bytter vakt og kommer sent', async () => {
    await join('kari');
    const bytte = {
      id: 'bytte0001',
      uid: 'kari',
      name: 'Kari',
      at: Timestamp.now(),
      kind: 'bytte',
      day: '2026-12-12',
    };
    await assertSucceeds(send('kari', bytte));
    const sent = {
      id: 'sent00001',
      uid: 'kari',
      name: 'Kari',
      at: Timestamp.now(),
      kind: 'sent',
      day: '2026-12-09',
      sub: '09:00',
    };
    await assertSucceeds(send('kari', sent));
    await assertFails(send('kari', { ...sent, id: 'sent00002', sub: 'snart' }));
    await assertFails(send('kari', { ...sent, id: 'sent00003', text: 'pasient på 7' }));
    await assertFails(
      send('kari', {
        id: 'x00000001',
        uid: 'kari',
        name: 'Kari',
        at: Timestamp.now(),
        kind: 'annet',
        day: '2026-12-09',
      }),
    );
  });

  it('kan slette egen melding, ikke andres', async () => {
    await join('kari');
    await join('ola', 'Ola');
    const k = msg('kari', 'Kari');
    const o = msg('ola', 'Ola');
    await send('kari', k);
    await send('ola', o);
    const stored = (await getDoc(chatRef('kari'))).data()!.msgs as Record<string, unknown>[];
    await assertFails(updateDoc(chatRef('kari'), { msgs: arrayRemove(stored[1]) }));
    await assertSucceeds(updateDoc(chatRef('kari'), { msgs: arrayRemove(stored[0]) }));
  });

  it('kan ikke endre en melding eller tømme lista', async () => {
    await join('kari');
    await send('kari', msg('kari', 'Kari'));
    const stored = (await getDoc(chatRef('kari'))).data()!.msgs as Record<string, unknown>[];
    await assertFails(updateDoc(chatRef('kari'), { msgs: [{ ...stored[0], text: 'endret' }] }));
    await assertFails(updateDoc(chatRef('kari'), { msgs: [], ekstra: 1 }));
    await assertFails(deleteDoc(chatRef('kari')));
  });

  it('admin kan slette andres melding', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['kari'] });
    });
    await send('ola', msg('ola', 'Ola'));
    const stored = (await getDoc(chatRef('kari'))).data()!.msgs as Record<string, unknown>[];
    await assertSucceeds(updateDoc(chatRef('kari'), { msgs: arrayRemove(stored[0]) }));
  });

  it('reaksjoner: bare min egen, kjente verdier, ingenting annet endres', async () => {
    await join('kari');
    await join('ola', 'Ola');
    const m = msg('kari', 'Kari');
    await send('kari', m);
    const id = m.id as string;
    await assertSucceeds(
      updateDoc(chatRef('ola'), { [`reacts.${id}.ola`]: 'tommel', reactMsg: id }),
    );
    await assertSucceeds(
      updateDoc(chatRef('kari'), { [`reacts.${id}.kari`]: 'hjerte', reactMsg: id }),
    );
    // Bytte og fjerne egen reaksjon.
    await assertSucceeds(updateDoc(chatRef('ola'), { [`reacts.${id}.ola`]: 'takk', reactMsg: id }));
    await assertSucceeds(
      updateDoc(chatRef('ola'), { [`reacts.${id}.ola`]: deleteField(), reactMsg: id }),
    );
    // Ikke i en annens navn, ikke ukjent verdi, ikke flere meldinger samtidig.
    await assertFails(
      updateDoc(chatRef('ola'), { [`reacts.${id}.kari`]: deleteField(), reactMsg: id }),
    );
    await assertFails(
      updateDoc(chatRef('ola'), { [`reacts.${id}.ola`]: 'pasient Hansen', reactMsg: id }),
    );
    await assertFails(
      updateDoc(chatRef('ola'), {
        [`reacts.${id}.ola`]: 'ok',
        'reacts.annenmelding1.ola': 'ok',
        reactMsg: id,
      }),
    );
    // Ikke reaksjon og melding i samme skriving, og ikke for ikke-medlemmer.
    await assertFails(
      updateDoc(chatRef('ola'), {
        [`reacts.${id}.ola`]: 'ok',
        reactMsg: id,
        msgs: arrayUnion(msg('ola', 'Ola')),
      }),
    );
    await assertFails(
      updateDoc(chatRef('fremmed'), { [`reacts.${id}.fremmed`]: 'ok', reactMsg: id }),
    );
    // Feil meldings-id i reactMsg avvises.
    await assertFails(
      updateDoc(chatRef('ola'), { [`reacts.${id}.ola`]: 'ok', reactMsg: 'annenmelding1' }),
    );
    // Ny melding virker fortsatt etter at det finnes reaksjoner.
    await assertSucceeds(send('ola', msg('ola', 'Ola')));
  });
});

describe('teamchat: svar og ordnet', () => {
  const MONTH = '2026-12';
  const chatRef = (uid: string) => doc(db(uid), 'teams', TEAM, 'chat', MONTH);
  const msg = (uid: string, name: string, id: string, extra: Record<string, unknown> = {}) => ({
    id,
    uid,
    name,
    at: Timestamp.now(),
    text: 'Hei alle',
    ...extra,
  });
  const send = (uid: string, m: Record<string, unknown>) =>
    setDoc(chatRef(uid), { msgs: arrayUnion(m) }, { merge: true });

  it('svar på melding: bare id, bare på tekst', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await send('kari', msg('kari', 'Kari', 'aaaaaaaa1'));
    await assertSucceeds(send('ola', msg('ola', 'Ola', 'bbbbbbbb1', { re: 'aaaaaaaa1' })));
    await assertFails(send('ola', msg('ola', 'Ola', 'bbbbbbbb2', { re: 'IKKE GYLDIG' })));
    await assertFails(
      send(
        'ola',
        msg('ola', 'Ola', 'bbbbbbbb3', { re: 'aaaaaaaa1', kind: 'bytte', day: '2026-12-11' }),
      ),
    );
  });

  it('@navn: liste med 1–5 personer, bare på tekst', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(
      send('ola', msg('ola', 'Ola', 'cccccccc1', { text: '@Kari', to: ['kari'] })),
    );
    await assertFails(send('ola', msg('ola', 'Ola', 'cccccccc2', { to: [] })));
    await assertFails(
      send('ola', msg('ola', 'Ola', 'cccccccc3', { to: ['a', 'b', 'c', 'd', 'e', 'f'] })),
    );
    await assertFails(send('ola', msg('ola', 'Ola', 'cccccccc4', { to: 'kari' })));
    await assertFails(
      send(
        'ola',
        msg('ola', 'Ola', 'cccccccc5', { to: ['kari'], kind: 'bytte', day: '2026-12-11' }),
      ),
    );
  });

  it('ordnet på vaktbytte: bare eier eller admin, bare bytte', async () => {
    await join('kari');
    await join('ola', 'Ola');
    const bytte: Record<string, unknown> = msg('kari', 'Kari', 'bytte0001', {
      kind: 'bytte',
      day: '2026-12-11',
    });
    delete bytte.text;
    await send('kari', bytte);
    await send('kari', msg('kari', 'Kari', 'tekst0001'));
    // Ola kan ikke merke Karis bytte.
    await assertFails(updateDoc(chatRef('ola'), { 'ordnet.bytte0001': true, ordnetAt: 0 }));
    // Kari kan ikke merke en vanlig melding, eller med feil plass.
    await assertFails(updateDoc(chatRef('kari'), { 'ordnet.tekst0001': true, ordnetAt: 1 }));
    await assertFails(updateDoc(chatRef('kari'), { 'ordnet.bytte0001': true, ordnetAt: 1 }));
    await assertFails(updateDoc(chatRef('kari'), { 'ordnet.bytte0001': 'ja', ordnetAt: 0 }));
    // Kari kan merke og angre sitt eget.
    await assertSucceeds(updateDoc(chatRef('kari'), { 'ordnet.bytte0001': true, ordnetAt: 0 }));
    await assertSucceeds(
      updateDoc(chatRef('kari'), { 'ordnet.bytte0001': deleteField(), ordnetAt: 0 }),
    );
    // Admin kan merke andres.
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['ola'] });
    });
    await assertSucceeds(updateDoc(chatRef('ola'), { 'ordnet.bytte0001': true, ordnetAt: 0 }));
  });
});

describe('fravær', () => {
  const absRef = (uid: string, id = 'a1') => doc(db(uid), 'teams', TEAM, 'absences', id);
  const abs = (uid: string, name: string, extra: Record<string, unknown> = {}) => ({
    uid,
    name,
    kind: 'fravaer',
    sub: 'kurs',
    from: '2026-12-09',
    to: '2026-12-10',
    createdAt: serverTimestamp(),
    ...extra,
  });

  it('medlem kan melde fravær og syk, og teamet kan lese', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(setDoc(absRef('kari'), abs('kari', 'Kari')));
    const syk = abs('ola', 'Ola', { kind: 'syk', from: '2026-12-08', to: '2026-12-08' });
    delete (syk as Record<string, unknown>).sub;
    await assertSucceeds(setDoc(absRef('ola', 'a2'), syk));
    await assertSucceeds(getDocs(collection(db('ola'), 'teams', TEAM, 'absences')));
  });

  it('ferie lenge før, og F1 og F2 som egne typer (31. des)', async () => {
    await join('kari');
    const ferie = { sub: 'ferie', from: '2027-07-05', to: '2027-07-25' };
    await assertSucceeds(setDoc(absRef('kari'), abs('kari', 'Kari', ferie)));
    for (const sub of ['f1', 'f2']) {
      const day = { sub, from: '2027-01-08', to: '2027-01-08' };
      await assertSucceeds(setDoc(absRef('kari', sub), abs('kari', 'Kari', day)));
    }
    await assertFails(setDoc(absRef('kari', 'f3'), abs('kari', 'Kari', { sub: 'f3' })));
    await assertSucceeds(
      updateDoc(absRef('kari', 'f1'), { sub: 'f2', editedAt: serverTimestamp() }),
    );
  });

  it('fravær uten melding i chatten (31. des): bare planlagt fravær, aldri syk', async () => {
    await join('kari');
    const t = serverTimestamp();
    await assertSucceeds(setDoc(absRef('kari'), abs('kari', 'Kari', { quiet: true })));
    await assertSucceeds(updateDoc(absRef('kari'), { quiet: deleteField(), editedAt: t }));
    await assertSucceeds(updateDoc(absRef('kari'), { quiet: true, editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { quiet: 'ja', editedAt: t }));
    // Endres det til syk, må det vises i chatten.
    const syk = { kind: 'syk', sub: deleteField(), editedAt: t };
    await assertFails(updateDoc(absRef('kari'), syk));
    await assertSucceeds(updateDoc(absRef('kari'), { ...syk, quiet: deleteField() }));
  });

  it('frivillig kommentar: maks 100 tegn, uten fødselsnummer', async () => {
    await join('kari');
    await assertSucceeds(setDoc(absRef('kari'), abs('kari', 'Kari', { note: 'Tilbake mandag' })));
    await assertFails(setDoc(absRef('kari', 'a2'), abs('kari', 'Kari', { note: 'x'.repeat(101) })));
    await assertFails(
      setDoc(absRef('kari', 'a3'), abs('kari', 'Kari', { note: 'Ring 01019912345' })),
    );
    await assertFails(setDoc(absRef('kari', 'a4'), abs('kari', 'Kari', { note: ' ' })));
  });

  it('ikke for andre, ingen ukjente felt, gyldige datoer', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertFails(setDoc(absRef('kari'), abs('ola', 'Ola')));
    await assertFails(setDoc(absRef('kari'), abs('kari', 'Kari', { sub: 'lungebetennelse' })));
    await assertFails(setDoc(absRef('kari'), abs('kari', 'Kari', { kind: 'syk' })));
    await assertFails(setDoc(absRef('kari'), abs('kari', 'Kari', { to: '2026-12-01' })));
    await assertFails(setDoc(absRef('kari'), abs('kari', 'Kari', { grunn: 'x' })));
  });

  it('bare eier eller admin kan slette', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await setDoc(absRef('kari'), abs('kari', 'Kari'));
    await assertFails(deleteDoc(absRef('ola')));
    await assertSucceeds(deleteDoc(absRef('kari')));
  });

  it('eier og admin kan endre type og datoer, ingen andre', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['admin'] });
    });
    await join('kari');
    await join('ola', 'Ola');
    await join('admin', 'Rikard');
    await setDoc(absRef('kari'), abs('kari', 'Kari'));
    const t = serverTimestamp();
    await assertSucceeds(updateDoc(absRef('kari'), { to: '2026-12-20', editedAt: t }));
    await assertSucceeds(
      updateDoc(absRef('kari'), { sub: 'ferie', from: '2026-12-11', editedAt: t }),
    );
    // Fra fravær til syk (uten type) og tilbake.
    await assertSucceeds(
      updateDoc(absRef('kari'), { kind: 'syk', sub: deleteField(), editedAt: t }),
    );
    await assertSucceeds(updateDoc(absRef('kari'), { kind: 'fravaer', sub: 'kurs', editedAt: t }));
    await assertSucceeds(updateDoc(absRef('admin'), { to: '2026-12-21', editedAt: t }));
    // Ikke andres, ikke uten editedAt, ikke ugyldig, ikke hvem eller fritekst.
    await assertFails(updateDoc(absRef('ola'), { to: '2026-12-22', editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { to: '2026-12-22' }));
    await assertFails(updateDoc(absRef('kari'), { to: '2026-12-22', editedAt: Timestamp.now() }));
    await assertFails(updateDoc(absRef('kari'), { to: '2026-12-01', editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { sub: 'lungebetennelse', editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { kind: 'syk', editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { name: 'Ola', editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { uid: 'ola', editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { note: 'x', editedAt: t }));
    await assertFails(updateDoc(absRef('kari'), { 'reacts.ola': 'ok', editedAt: t }));
    await assertFails(updateDoc(absRef('fremmed'), { to: '2026-12-22', editedAt: t }));
  });

  it('reaksjon på fravær: bare min egen', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await setDoc(absRef('kari'), abs('kari', 'Kari'));
    await assertSucceeds(updateDoc(absRef('ola'), { 'reacts.ola': 'hjerte' }));
    await assertSucceeds(updateDoc(absRef('ola'), { 'reacts.ola': deleteField() }));
    await assertFails(updateDoc(absRef('ola'), { 'reacts.kari': 'hjerte' }));
    await assertFails(updateDoc(absRef('ola'), { 'reacts.ola': 'x' }));
    await assertFails(updateDoc(absRef('ola'), { 'reacts.ola': 'ok', to: '2026-12-20' }));
    await assertFails(updateDoc(absRef('fremmed'), { 'reacts.fremmed': 'ok' }));
  });
});

describe('teamkalender', () => {
  const evRef = (uid: string, id = 'e1') => doc(db(uid), 'teams', TEAM, 'events', id);
  const ev = (uid: string, name: string, extra: Record<string, unknown> = {}) => ({
    uid,
    name,
    title: 'Julelunsj',
    day: '2026-12-16',
    start: 720,
    createdAt: serverTimestamp(),
    ...extra,
  });

  it('medlem kan legge inn arrangement, teamet kan lese', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(setDoc(evRef('kari'), ev('kari', 'Kari')));
    const heleDagen = ev('kari', 'Kari', { title: 'Fagdag' });
    delete (heleDagen as Record<string, unknown>).start;
    await assertSucceeds(setDoc(evRef('kari', 'e2'), heleDagen));
    await assertSucceeds(getDocs(collection(db('ola'), 'teams', TEAM, 'events')));
  });

  it('ikke-medlem kan verken lese eller skrive', async () => {
    await join('kari');
    await assertFails(getDocs(collection(db('per'), 'teams', TEAM, 'events')));
    await assertFails(setDoc(evRef('per'), ev('per', 'Per')));
  });

  it('eget navn, kort tittel, gyldig dag og tid, ingen ekstra felt', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertFails(setDoc(evRef('kari'), ev('ola', 'Ola')));
    await assertFails(setDoc(evRef('kari'), ev('kari', 'Ola')));
    await assertFails(setDoc(evRef('kari'), ev('kari', 'Kari', { title: 'x' })));
    await assertFails(setDoc(evRef('kari'), ev('kari', 'Kari', { title: 'a'.repeat(41) })));
    await assertFails(setDoc(evRef('kari'), ev('kari', 'Kari', { title: 'Møte 01019012345' })));
    await assertFails(setDoc(evRef('kari'), ev('kari', 'Kari', { day: '16.12.2026' })));
    await assertFails(setDoc(evRef('kari'), ev('kari', 'Kari', { start: 1440 })));
    await assertFails(setDoc(evRef('kari'), ev('kari', 'Kari', { note: 'x' })));
  });

  it('varighet bare med klokkeslett, til og med bare for hele dagen', async () => {
    await join('kari');
    await assertSucceeds(setDoc(evRef('kari'), ev('kari', 'Kari', { minutes: 60 })));
    await assertFails(setDoc(evRef('kari', 'e2'), ev('kari', 'Kari', { minutes: 10 })));
    await assertFails(setDoc(evRef('kari', 'e2'), ev('kari', 'Kari', { minutes: 721 })));
    await assertFails(setDoc(evRef('kari', 'e2'), ev('kari', 'Kari', { minutes: '60' })));
    await assertFails(setDoc(evRef('kari', 'e2'), ev('kari', 'Kari', { to: '2026-12-18' })));
    const flere = ev('kari', 'Kari', { title: 'Kurs', to: '2026-12-18' });
    delete (flere as Record<string, unknown>).start;
    await assertSucceeds(setDoc(evRef('kari', 'e3'), flere));
    await assertFails(setDoc(evRef('kari', 'e4'), { ...flere, to: '2026-12-16' }));
    await assertFails(setDoc(evRef('kari', 'e4'), { ...flere, to: '18.12.2026' }));
    await assertFails(setDoc(evRef('kari', 'e4'), { ...flere, minutes: 60 }));
  });

  it('eier og admin kan endre tittel, dag og tid, med samme krav som ny', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['admin'] });
    });
    await join('kari');
    await join('ola', 'Ola');
    await join('admin', 'Rikard');
    await setDoc(evRef('kari'), ev('kari', 'Kari', { minutes: 60 }));
    const t = serverTimestamp();
    await assertSucceeds(
      updateDoc(evRef('kari'), { title: 'Juleavslutning', start: 780, minutes: 90, editedAt: t }),
    );
    await assertSucceeds(updateDoc(evRef('admin'), { day: '2026-12-17', editedAt: t }));
    // Til «Hele dagen» over to dager: klokkeslett og varighet fjernes.
    await assertSucceeds(
      updateDoc(evRef('kari'), {
        start: deleteField(),
        minutes: deleteField(),
        to: '2026-12-18',
        editedAt: t,
      }),
    );
    // Ikke andres, ikke uten editedAt, samme krav som ny (fødselsnummer, lengde, felt).
    await assertFails(updateDoc(evRef('ola'), { title: 'Annet', editedAt: t }));
    await assertFails(updateDoc(evRef('kari'), { title: 'Annet' }));
    await assertFails(updateDoc(evRef('kari'), { title: 'Møte 010190 12345', editedAt: t }));
    await assertFails(updateDoc(evRef('kari'), { title: 'x', editedAt: t }));
    await assertFails(updateDoc(evRef('kari'), { title: 'a'.repeat(41), editedAt: t }));
    await assertFails(updateDoc(evRef('kari'), { start: 720, editedAt: t })); // med «to»
    await assertFails(
      updateDoc(evRef('kari'), { to: '2026-12-16', day: '2026-12-16', editedAt: t }),
    );
    await assertFails(updateDoc(evRef('kari'), { name: 'Ola', editedAt: t }));
    await assertFails(updateDoc(evRef('kari'), { uid: 'ola', editedAt: t }));
    await assertFails(updateDoc(evRef('kari'), { createdAt: t, editedAt: t }));
    await assertFails(updateDoc(evRef('kari'), { note: 'x', editedAt: t }));
    await assertFails(updateDoc(evRef('fremmed'), { title: 'Annet', editedAt: t }));
  });

  it('bare eier eller admin kan slette', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['admin'] });
    });
    await join('kari');
    await join('ola', 'Ola');
    await join('admin', 'Rikard');
    await setDoc(evRef('kari'), ev('kari', 'Kari'));
    await setDoc(evRef('kari', 'e2'), ev('kari', 'Kari'));
    await assertFails(deleteDoc(evRef('ola')));
    await assertSucceeds(deleteDoc(evRef('kari')));
    await assertSucceeds(deleteDoc(evRef('admin', 'e2')));
  });
});

describe('tilbakemeldinger', () => {
  const fbRef = (uid: string, id = 'f1') => doc(db(uid), 'teams', TEAM, 'feedback', id);
  const fb = (uid: string, name: string, extra: Record<string, unknown> = {}) => ({
    uid,
    name,
    kind: 'forslag',
    text: 'Større knapper i chatten',
    createdAt: serverTimestamp(),
    ...extra,
  });
  async function withAdmin() {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['admin'] });
    });
    await join('admin', 'Rikard');
  }

  it('medlem kan sende i eget navn, ikke-medlem kan ikke', async () => {
    await join('kari');
    await assertSucceeds(setDoc(fbRef('kari'), fb('kari', 'Kari')));
    await assertSucceeds(setDoc(fbRef('kari', 'f2'), fb('kari', 'Kari', { kind: 'feil' })));
    await assertFails(setDoc(fbRef('per', 'f3'), fb('per', 'Per')));
  });

  it('eget navn, kort tekst uten fødselsnummer, ingen ekstra felt', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertFails(setDoc(fbRef('kari'), fb('ola', 'Ola')));
    await assertFails(setDoc(fbRef('kari'), fb('kari', 'Ola')));
    await assertFails(setDoc(fbRef('kari'), fb('kari', 'Kari', { kind: 'ros' })));
    await assertFails(setDoc(fbRef('kari'), fb('kari', 'Kari', { text: 'ok' })));
    await assertFails(setDoc(fbRef('kari'), fb('kari', 'Kari', { text: 'a'.repeat(301) })));
    await assertFails(setDoc(fbRef('kari'), fb('kari', 'Kari', { text: 'Pas 010190 12345' })));
    await assertFails(setDoc(fbRef('kari'), fb('kari', 'Kari', { done: true })));
    await assertFails(setDoc(fbRef('kari'), fb('kari', 'Kari', { createdAt: Timestamp.now() })));
  });

  it('bare admin kan lese, merke som ferdig og slette', async () => {
    await withAdmin();
    await join('kari');
    await setDoc(fbRef('kari'), fb('kari', 'Kari'));
    await assertFails(getDoc(fbRef('kari')));
    await assertFails(getDocs(collection(db('kari'), 'teams', TEAM, 'feedback')));
    await assertFails(updateDoc(fbRef('kari'), { done: true }));
    await assertFails(deleteDoc(fbRef('kari')));
    await assertSucceeds(getDocs(collection(db('admin'), 'teams', TEAM, 'feedback')));
    await assertSucceeds(updateDoc(fbRef('admin'), { done: true }));
    await assertFails(updateDoc(fbRef('admin'), { text: 'Endret tekst' }));
    await assertFails(updateDoc(fbRef('admin'), { done: 'ja' }));
    await assertSucceeds(deleteDoc(fbRef('admin')));
  });
});

describe('sist sjekket DIPS', () => {
  const ref = (uid: string, id = 'dips') => doc(db(uid), 'teams', TEAM, 'status', id);
  const check = (uid: string, name: string, extra: Record<string, unknown> = {}) => ({
    uid,
    name,
    count: 0,
    at: serverTimestamp(),
    workDay: '2026-12-09',
    ...extra,
  });
  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
  });

  it('medlem melder «ingen nye» eller antall i eget navn, og andre leser', async () => {
    await assertSucceeds(setDoc(ref('anna'), check('anna', 'Anna')));
    await assertSucceeds(setDoc(ref('kari'), check('kari', 'Kari', { count: 3 })));
    await assertSucceeds(getDoc(ref('anna')));
    await assertFails(getDoc(ref('ola')));
  });

  it('feil navn, antall, felt eller dokument stoppes', async () => {
    await assertFails(setDoc(ref('anna'), check('anna', 'Kari')));
    await assertFails(setDoc(ref('anna'), check('kari', 'Kari')));
    await assertFails(setDoc(ref('anna'), check('anna', 'Anna', { count: 11 })));
    await assertFails(setDoc(ref('anna'), check('anna', 'Anna', { count: -1 })));
    await assertFails(setDoc(ref('anna'), check('anna', 'Anna', { note: 'Ola' })));
    await assertFails(setDoc(ref('anna'), check('anna', 'Anna', { at: new Date(0) })));
    await assertFails(setDoc(ref('anna', 'annet'), check('anna', 'Anna')));
    await assertFails(setDoc(ref('ola'), check('ola', 'Ola')));
  });
});

describe('sett av (chatSeen)', () => {
  const ref = (uid: string, id = uid) => doc(db(uid), 'teams', TEAM, 'chatSeen', id);
  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
  });

  it('medlem lagrer eget «sist sett» med servertid, og teamet leser antallet', async () => {
    await assertSucceeds(setDoc(ref('anna'), { at: serverTimestamp() }));
    await assertSucceeds(setDoc(ref('anna'), { at: serverTimestamp() }));
    await assertSucceeds(getDocs(collection(db('kari'), 'teams', TEAM, 'chatSeen')));
    await assertFails(getDocs(collection(db('ola'), 'teams', TEAM, 'chatSeen')));
  });

  it('ikke for andre, ikke egen tid, ingen andre felt, ikke-medlem stoppes', async () => {
    await assertFails(setDoc(ref('anna', 'kari'), { at: serverTimestamp() }));
    await assertFails(setDoc(ref('anna'), { at: new Date(0) }));
    await assertFails(setDoc(ref('anna'), { at: serverTimestamp(), msg: 'a1' }));
    await assertFails(setDoc(ref('ola'), { at: serverTimestamp() }));
  });
});

describe('profilbilde (photos)', () => {
  const ref = (uid: string, id = uid) => doc(db(uid), 'teams', TEAM, 'photos', id);
  const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
  });

  it('medlem lagrer, bytter og fjerner eget bilde, og teamet ser det', async () => {
    await assertSucceeds(setDoc(ref('anna'), { img: IMG, at: serverTimestamp() }));
    await assertSucceeds(setDoc(ref('anna'), { img: IMG + 'AA==', at: serverTimestamp() }));
    await assertSucceeds(getDocs(collection(db('kari'), 'teams', TEAM, 'photos')));
    await assertFails(getDocs(collection(db('ola'), 'teams', TEAM, 'photos')));
    await assertSucceeds(deleteDoc(ref('anna')));
  });

  it('ikke andres bilde, ikke annet enn lite JPEG, ikke egen tid', async () => {
    await assertFails(setDoc(ref('anna', 'kari'), { img: IMG, at: serverTimestamp() }));
    await assertFails(
      setDoc(ref('anna'), { img: 'https://example.com/a.jpg', at: serverTimestamp() }),
    );
    await assertFails(
      setDoc(ref('anna'), { img: 'data:image/png;base64,AAAA', at: serverTimestamp() }),
    );
    await assertFails(setDoc(ref('anna'), { img: IMG + 'A'.repeat(60000), at: serverTimestamp() }));
    await assertFails(setDoc(ref('anna'), { img: IMG, at: new Date(0) }));
    await assertFails(setDoc(ref('anna'), { img: IMG, at: serverTimestamp(), name: 'x' }));
    await assertFails(setDoc(ref('ola'), { img: IMG, at: serverTimestamp() }));
  });

  it('andre kan ikke slette bildet ditt', async () => {
    await assertSucceeds(setDoc(ref('anna'), { img: IMG, at: serverTimestamp() }));
    await assertFails(deleteDoc(ref('kari', 'anna')));
  });
});

describe('bilder i chatten (chatImages, 18. des)', () => {
  const ID = 'aB3dE5fG7hJ9kL1mN2pQ';
  const ref = (as: string, id = ID) => doc(db(as), 'teams', TEAM, 'chatImages', id);
  const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  const image = (uid: string, extra: Record<string, unknown> = {}) => ({
    uid,
    img: IMG,
    w: 1280,
    h: 960,
    at: serverTimestamp(),
    ...extra,
  });
  const chatRef = (uid: string) => doc(db(uid), 'teams', TEAM, 'chat', '2026-12');
  const msg = (extra: Record<string, unknown>) => ({
    id: 'abc12345anna',
    uid: 'anna',
    name: 'Anna',
    at: Timestamp.now(),
    ...extra,
  });
  const send = (m: Record<string, unknown>) =>
    setDoc(chatRef('anna'), { msgs: arrayUnion(m) }, { merge: true });

  beforeEach(async () => {
    await join('anna', 'Anna');
    await join('kari', 'Kari');
  });

  it('medlem lagrer et bilde, teamet leser det, ingen kan endre det', async () => {
    await assertSucceeds(setDoc(ref('anna'), image('anna')));
    await assertSucceeds(getDoc(ref('kari')));
    await assertFails(getDoc(ref('ola')));
    await assertFails(updateDoc(ref('anna'), { w: 10 }));
  });

  it('stort bilde (opptil 400 000 tegn) går, men ikke større', async () => {
    const big = IMG + 'A'.repeat(399_000);
    await assertSucceeds(setDoc(ref('anna'), image('anna', { img: big })));
    await assertFails(
      setDoc(
        ref('anna', 'zB3dE5fG7hJ9kL1mN2pQ'),
        image('anna', { img: IMG + 'A'.repeat(400_000) }),
      ),
    );
  });

  it('ikke i andres navn, ikke annet enn JPEG, ikke egen tid eller ukjente felt', async () => {
    await assertFails(setDoc(ref('anna'), image('kari')));
    await assertFails(setDoc(ref('anna'), image('anna', { img: 'data:image/png;base64,AAAA' })));
    await assertFails(setDoc(ref('anna'), image('anna', { img: 'https://x/a.jpg' })));
    await assertFails(setDoc(ref('anna'), image('anna', { at: new Date() })));
    await assertFails(setDoc(ref('anna'), image('anna', { tekst: 'x' })));
    await assertFails(setDoc(ref('anna'), image('anna', { w: 5000 })));
    await assertFails(setDoc(ref('anna', 'kort'), image('anna')));
    await assertFails(setDoc(ref('ola'), image('ola')));
  });

  it('eieren og admin sletter; andre bare når bildet er eldre enn 7 dager', async () => {
    await setDoc(ref('anna'), image('anna'));
    await assertFails(deleteDoc(ref('kari')));
    await assertSucceeds(deleteDoc(ref('anna')));

    await env.withSecurityRulesDisabled(async (ctx) => {
      const old = Timestamp.fromMillis(Date.now() - 8 * 24 * 3600 * 1000);
      await setDoc(doc(ctx.firestore(), 'teams', TEAM, 'chatImages', ID), {
        ...image('anna'),
        at: old,
      });
    });
    await assertFails(deleteDoc(ref('ola')));
    await assertSucceeds(getDocs(collection(db('kari'), 'teams', TEAM, 'chatImages')));
    await assertSucceeds(deleteDoc(ref('kari')));

    await setDoc(ref('anna'), image('anna'));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['kari'] });
    });
    await assertSucceeds(deleteDoc(ref('kari')));
  });

  it('melding med bilde: teksten er frivillig, men bare i vanlige meldinger', async () => {
    await assertSucceeds(send(msg({ img: ID })));
    await assertSucceeds(send(msg({ id: 'abc12345ann2', img: ID, text: 'Ny benk i gymsalen' })));
    await assertFails(send(msg({ id: 'abc12345ann3', img: 'ugyldig/id' })));
    await assertFails(send(msg({ id: 'abc12345ann4', img: ID, kind: 'bytte', day: '2026-12-20' })));
    await assertFails(send(msg({ id: 'abc12345ann5' })));
  });

  it('endre teksten på en bildemelding beholder bildet', async () => {
    const m = msg({ img: ID, text: 'Hei' });
    await send(m);
    await assertSucceeds(
      updateDoc(chatRef('anna'), { msgs: [{ ...m, text: 'Hei igjen', edited: true }], editAt: 0 }),
    );
    const now = (await getDoc(chatRef('anna'))).data()!.msgs[0];
    await assertFails(
      updateDoc(chatRef('anna'), {
        msgs: [{ ...now, img: 'zB3dE5fG7hJ9kL1mN2pQ', text: 'Bytt', edited: true }],
        editAt: 0,
      }),
    );
  });
});

describe('godkjenning av nye og sperring (gjennomgang 10. des)', () => {
  const TEAM2 = 'admin-elg-trapp-48';
  const ref = (uid: string, as = uid) => doc(db(as), 'teams', TEAM2, 'members', uid);

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM2), { name: 'Med admin', admins: ['rikard'] });
      await setDoc(doc(ctx.firestore(), 'teams', TEAM2, 'members', 'rikard'), {
        ...member('Rikard'),
        updatedAt: Timestamp.now(),
        joinedAt: Timestamp.now(),
      });
      await setDoc(doc(ctx.firestore(), 'teams', TEAM2, 'members', 'kari'), {
        ...member('Kari'),
        updatedAt: Timestamp.now(),
        joinedAt: Timestamp.now(),
      });
    });
  });

  it('ny må bli med som «venter på godkjenning» når teamet har admin', async () => {
    await assertFails(setDoc(ref('ola'), member('Ola')));
    await assertSucceeds(setDoc(ref('ola'), { ...member('Ola'), pending: true }));
  });

  it('pending kan bare være true', async () => {
    await assertFails(setDoc(ref('ola'), { ...member('Ola'), pending: false }));
  });

  it('den som venter ser ikke teamet, men kan lese seg selv', async () => {
    await setDoc(ref('ola'), { ...member('Ola'), pending: true });
    await assertSucceeds(getDoc(ref('ola')));
    await assertFails(getDoc(ref('kari', 'ola')));
    await assertFails(getDocs(collection(db('ola'), 'teams', TEAM2, 'members')));
    await assertFails(getDocs(collection(db('ola'), 'teams', TEAM2, 'chat')));
  });

  it('kan ikke godkjenne seg selv', async () => {
    await setDoc(ref('ola'), { ...member('Ola'), pending: true });
    await assertFails(updateDoc(ref('ola'), { pending: deleteField() }));
    await assertFails(setDoc(ref('ola'), member('Ola')));
    // Vanlig endring (status) går fint, så lenge pending står.
    await assertSucceeds(updateDoc(ref('ola'), { status: 'ledig', updatedAt: serverTimestamp() }));
  });

  it('admin godtar; vanlig medlem kan ikke', async () => {
    await setDoc(ref('ola'), { ...member('Ola'), pending: true });
    await assertFails(updateDoc(ref('ola', 'kari'), { pending: deleteField() }));
    await assertFails(
      updateDoc(ref('ola', 'rikard'), { pending: deleteField(), displayName: 'Ole' }),
    );
    await assertSucceeds(updateDoc(ref('ola', 'rikard'), { pending: deleteField() }));
    await assertSucceeds(getDocs(collection(db('ola'), 'teams', TEAM2, 'members')));
  });

  it('admin kan bli med uten å vente', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await deleteDoc(doc(ctx.firestore(), 'teams', TEAM2, 'members', 'rikard'));
    });
    await assertSucceeds(setDoc(ref('rikard'), member('Rikard')));
  });

  it('sperret kan ikke bli med igjen; bare admin sperrer og opphever', async () => {
    const blocked = (as: string) => doc(db(as), 'teams', TEAM2, 'blocked', 'ola');
    await assertFails(setDoc(blocked('kari'), { name: 'Ola', at: serverTimestamp() }));
    await assertFails(setDoc(blocked('rikard'), { name: 'Ola', at: serverTimestamp(), why: 'x' }));
    await assertSucceeds(setDoc(blocked('rikard'), { name: 'Ola', at: serverTimestamp() }));
    await assertFails(setDoc(ref('ola'), { ...member('Ola'), pending: true }));
    await assertFails(getDoc(blocked('kari')));
    await assertSucceeds(getDocs(collection(db('rikard'), 'teams', TEAM2, 'blocked')));
    await assertSucceeds(deleteDoc(blocked('rikard')));
    await assertSucceeds(setDoc(ref('ola'), { ...member('Ola'), pending: true }));
  });

  it('admin kan ikke sperre seg selv', async () => {
    await assertFails(
      setDoc(doc(db('rikard'), 'teams', TEAM2, 'blocked', 'rikard'), {
        name: 'Rikard',
        at: serverTimestamp(),
      }),
    );
  });
});

describe('faste teammøter (Rikard 11. des)', () => {
  const ref = (uid: string, id = 'fagmote') => doc(db(uid), 'teams', TEAM, 'meetings', id);
  const meeting = (by: string, extra: Record<string, unknown> = {}) => ({
    name: 'Fagmøte',
    weekday: 1,
    start: 840,
    minutes: 60,
    place: 'moterom',
    by,
    createdAt: serverTimestamp(),
    ...extra,
  });
  const skipRef = (uid: string, id: string) => doc(db(uid), 'teams', TEAM, 'meetingSkips', id);
  const skip = (uid: string, meetingId = 'fagmote') => ({
    uid,
    meeting: meetingId,
    createdAt: serverTimestamp(),
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'teams', TEAM), { name: 'Fysio Ahus', admins: ['admin'] });
    });
    await join('admin', 'Rikard');
    await join('anna', 'Anna');
  });

  it('bare admin legger til, endrer og fjerner; alle i teamet leser', async () => {
    await assertFails(setDoc(ref('anna'), meeting('anna')));
    await assertSucceeds(setDoc(ref('admin'), meeting('admin')));
    await assertSucceeds(getDocs(collection(db('anna'), 'teams', TEAM, 'meetings')));
    await assertFails(getDocs(collection(db('ola'), 'teams', TEAM, 'meetings')));
    const t = { editedAt: serverTimestamp(), by: 'admin' };
    await assertSucceeds(updateDoc(ref('admin'), { start: 870, place: deleteField(), ...t }));
    await assertFails(
      updateDoc(ref('anna'), { start: 900, editedAt: serverTimestamp(), by: 'anna' }),
    );
    await assertFails(deleteDoc(ref('anna')));
    await assertSucceeds(deleteDoc(ref('admin')));
  });

  it('sjekker navn, tid og felt', async () => {
    await assertFails(setDoc(ref('admin', 'a1'), meeting('admin', { name: 'x' })));
    await assertFails(setDoc(ref('admin', 'a2'), meeting('admin', { name: 'y'.repeat(41) })));
    await assertFails(setDoc(ref('admin', 'a3'), meeting('admin', { name: 'Pas 01019912345' })));
    await assertFails(setDoc(ref('admin', 'a4'), meeting('admin', { weekday: 8 })));
    await assertFails(setDoc(ref('admin', 'a5'), meeting('admin', { start: 1440 })));
    await assertFails(setDoc(ref('admin', 'a6'), meeting('admin', { minutes: 5 })));
    await assertFails(setDoc(ref('admin', 'a7'), meeting('admin', { place: 'Rom 1!' })));
    await assertFails(setDoc(ref('admin', 'a8'), meeting('admin', { note: 'x' })));
    await assertFails(setDoc(ref('admin', 'a9'), meeting('anna')));
    await assertFails(setDoc(ref('admin', 'Stor-ID'), meeting('admin')));
    const { place: _p, ...noPlace } = meeting('admin');
    await assertSucceeds(setDoc(ref('admin', 'b1'), noPlace));
    await setDoc(ref('admin', 'b2'), meeting('admin'));
    await assertFails(
      updateDoc(ref('admin', 'b2'), {
        name: 'Pas 01019912345',
        editedAt: serverTimestamp(),
        by: 'admin',
      }),
    );
    await assertFails(updateDoc(ref('admin', 'b2'), { start: 600, by: 'admin' }));
    await assertFails(
      updateDoc(ref('admin', 'b2'), {
        createdAt: serverTimestamp(),
        editedAt: serverTimestamp(),
        by: 'admin',
      }),
    );
  });

  it('«Jeg deltar ikke»: bare for meg selv, og kan angres', async () => {
    await assertSucceeds(setDoc(skipRef('anna', 'anna_fagmote'), skip('anna')));
    await assertSucceeds(getDocs(collection(db('admin'), 'teams', TEAM, 'meetingSkips')));
    await assertFails(setDoc(skipRef('anna', 'admin_fagmote'), skip('admin')));
    await assertFails(setDoc(skipRef('anna', 'anna_annet'), skip('anna')));
    await assertFails(setDoc(skipRef('anna', 'anna_Fag Møte'), skip('anna', 'Fag Møte')));
    await assertFails(setDoc(skipRef('anna', 'anna_x'), { ...skip('anna', 'x'), note: 'hei' }));
    await assertFails(updateDoc(skipRef('anna', 'anna_fagmote'), { meeting: 'x' }));
    await assertSucceeds(deleteDoc(skipRef('anna', 'anna_fagmote')));
    await setDoc(skipRef('anna', 'anna_fagmote'), skip('anna'));
    await assertSucceeds(deleteDoc(skipRef('admin', 'anna_fagmote')));
  });

  it('avlys denne gangen (31. des): alle i teamet, i eget navn, for et møte som finnes', async () => {
    const DAY = '2026-12-14';
    const cRef = (uid: string, id = `fagmote_${DAY}`) =>
      doc(db(uid), 'teams', TEAM, 'meetingCancels', id);
    const cancel = (extra: Record<string, unknown> = {}) => ({
      meeting: 'fagmote',
      day: DAY,
      uid: 'anna',
      name: 'Anna',
      createdAt: serverTimestamp(),
      ...extra,
    });
    await assertFails(setDoc(cRef('anna'), cancel())); // møtet finnes ikke ennå
    await setDoc(ref('admin'), meeting('admin'));
    await assertFails(setDoc(cRef('ola'), cancel({ uid: 'ola', name: 'Ola' })));
    await assertFails(setDoc(cRef('anna'), cancel({ uid: 'admin', name: 'Rikard' })));
    await assertFails(setDoc(cRef('anna'), cancel({ name: 'Noen andre' })));
    await assertFails(setDoc(cRef('anna'), cancel({ note: 'hei' })));
    await assertFails(setDoc(cRef('anna'), cancel({ day: '2026-12-21' })));
    await assertFails(setDoc(cRef('anna', 'fagmote_x'), cancel({ day: 'x' })));
    await assertFails(setDoc(cRef('anna'), cancel({ createdAt: new Date(0) })));
    await assertFails(setDoc(cRef('anna'), cancel({ quiet: 'ja' })));
    // Uten melding i chatten (31. des).
    await assertSucceeds(setDoc(cRef('anna'), cancel({ quiet: true })));
    await assertSucceeds(deleteDoc(cRef('anna')));
    await assertSucceeds(setDoc(cRef('anna'), cancel()));
    await assertSucceeds(getDocs(collection(db('admin'), 'teams', TEAM, 'meetingCancels')));
    await assertFails(getDocs(collection(db('ola'), 'teams', TEAM, 'meetingCancels')));
    await assertFails(updateDoc(cRef('anna'), { day: '2026-12-21' }));
    // «Møtet går likevel»: alle i teamet kan angre, men ikke utenforstående.
    await assertFails(deleteDoc(cRef('ola')));
    await assertSucceeds(deleteDoc(cRef('admin')));
  });

  it('avlys én dag av egen fast avtale (31. des): bare eieren, bare datoer', async () => {
    const pRef = (uid: string) => doc(db(uid), 'teams', TEAM, 'plan', 'k1');
    const t = { editedAt: serverTimestamp() };
    await setDoc(pRef('anna'), {
      uid: 'anna',
      type: 'poliklinikk',
      start: 510,
      minutes: 330,
      repeat: 'weekly',
      weekday: 1,
      clinic: 'ortfys',
      createdAt: serverTimestamp(),
    });
    await assertFails(updateDoc(pRef('admin'), { cancelled: ['2026-12-14'], ...t }));
    await assertFails(updateDoc(pRef('anna'), { cancelled: ['fri tekst'], ...t }));
    await assertFails(updateDoc(pRef('anna'), { cancelled: '2026-12-14', ...t }));
    await assertFails(updateDoc(pRef('anna'), { cancelled: [], ...t }));
    await assertFails(updateDoc(pRef('anna'), { cancelled: Array(41).fill('2026-12-14'), ...t }));
    await assertSucceeds(
      updateDoc(pRef('anna'), { cancelled: ['2026-12-14', '2026-12-21'], ...t }),
    );
    await assertSucceeds(updateDoc(pRef('anna'), { start: 540, ...t }));
    await assertSucceeds(updateDoc(pRef('anna'), { cancelled: deleteField(), ...t }));
  });

  it('egen versjon av møtet er en vanlig avtale med møtets id', async () => {
    await assertSucceeds(
      setDoc(doc(db('anna'), 'teams', TEAM, 'plan', 'p1'), {
        uid: 'anna',
        type: 'mote',
        place: 'moterom',
        start: 870,
        minutes: 60,
        repeat: 'weekly',
        weekday: 1,
        clinic: 'm0abc12345',
        title: 'Fagmøte',
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe('teamchat: avstemning', () => {
  const MONTH = '2026-12';
  const chatRef = (uid: string) => doc(db(uid), 'teams', TEAM, 'chat', MONTH);
  const poll = (extra: Record<string, unknown> = {}) => ({
    id: 'poll12345',
    uid: 'kari',
    name: 'Kari',
    at: Timestamp.now(),
    kind: 'avstemning',
    text: 'Pizza fredag?',
    opts: ['Ja', 'Nei'],
    ...extra,
  });
  const send = (m: Record<string, unknown>) =>
    setDoc(chatRef('kari'), { msgs: arrayUnion(m) }, { merge: true });

  it('avstemning: spørsmål og 2–4 korte svar', async () => {
    await join('kari');
    await assertSucceeds(send(poll()));
    await assertSucceeds(send(poll({ id: 'poll22222', opts: ['A', 'B', 'C', 'D'] })));
    await assertFails(send(poll({ id: 'poll33333', opts: ['Ja'] })));
    await assertFails(send(poll({ id: 'poll44444', opts: ['A', 'B', 'C', 'D', 'E'] })));
    await assertFails(send(poll({ id: 'poll55555', opts: ['Ja', 'x'.repeat(31)] })));
    await assertFails(send(poll({ id: 'poll66666', opts: ['Ja', '01019912345'] })));
    const { text: _t, ...noText } = poll({ id: 'poll77777' });
    await assertFails(send(noText));
    await assertFails(send(poll({ id: 'poll88888', opts: ['Ja', 3] })));
    // Svar bare i avstemninger.
    await assertFails(
      send({
        id: 'tekst1234',
        uid: 'kari',
        name: 'Kari',
        at: Timestamp.now(),
        text: 'Hei',
        opts: ['A', 'B'],
      }),
    );
  });

  it('stemme: bare min egen, tall 0–3, kan angres', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await send(poll());
    const id = 'poll12345';
    await assertSucceeds(updateDoc(chatRef('ola'), { [`votes.${id}.ola`]: 1, voteMsg: id }));
    await assertSucceeds(updateDoc(chatRef('ola'), { [`votes.${id}.ola`]: 0, voteMsg: id }));
    await assertFails(updateDoc(chatRef('ola'), { [`votes.${id}.kari`]: 0, voteMsg: id }));
    await assertFails(updateDoc(chatRef('ola'), { [`votes.${id}.ola`]: 4, voteMsg: id }));
    await assertFails(updateDoc(chatRef('ola'), { [`votes.${id}.ola`]: 'ja', voteMsg: id }));
    await assertFails(updateDoc(chatRef('ola'), { [`votes.${id}.ola`]: 1, voteMsg: 'annen1234' }));
    await assertSucceeds(
      updateDoc(chatRef('ola'), { [`votes.${id}.ola`]: deleteField(), voteMsg: id }),
    );
  });
});

describe('faste dagsoppgaver', () => {
  const taskRef = (as: string, id = 'task12345') => doc(db(as), 'teams', TEAM, 'tasks', id);
  const dayRef = (as: string, day = '2026-12-14') => doc(db(as), 'teams', TEAM, 'taskDay', day);
  const task = (uid: string, extra: Record<string, unknown> = {}) => ({
    title: 'Vaske kjøkken',
    createdByUid: uid,
    createdAt: serverTimestamp(),
    ...extra,
  });
  const take = (as: string, value: unknown, k = 'task12345') =>
    setDoc(dayRef(as), { take: { [k]: value }, takeTask: k }, { merge: true });

  it('alle i teamet kan lage, endre og fjerne', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(setDoc(taskRef('kari'), task('kari', { time: '11:30', days: [1, 3] })));
    await assertSucceeds(updateDoc(taskRef('ola'), { title: 'Vaske kjøkkenet', days: [2] }));
    await assertSucceeds(updateDoc(taskRef('ola'), { time: deleteField() }));
    await assertSucceeds(deleteDoc(taskRef('ola')));
    await assertFails(setDoc(taskRef('fremmed', 'task99999'), task('fremmed')));
  });

  it('tittel 2–40 tegn, gyldig tid og dager, ingen ukjente felt', async () => {
    await join('kari');
    await assertFails(setDoc(taskRef('kari'), task('kari', { title: 'x' })));
    await assertFails(setDoc(taskRef('kari'), task('kari', { title: 'x'.repeat(41) })));
    await assertFails(setDoc(taskRef('kari'), task('kari', { title: 'Ring 01019912345' })));
    await assertFails(setDoc(taskRef('kari'), task('kari', { time: '25:00' })));
    await assertFails(setDoc(taskRef('kari'), task('kari', { days: [0] })));
    await assertFails(setDoc(taskRef('kari'), task('kari', { pasient: 'x' })));
    await assertFails(setDoc(taskRef('kari'), task('ola')));
  });

  it('jeg tar den, ferdig og angre: bare egen, ikke ta andres', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(take('kari', { uid: 'kari', name: 'Kari', done: false }));
    await assertFails(take('ola', { uid: 'ola', name: 'Ola', done: false }));
    await assertFails(take('ola', deleteField()));
    await assertSucceeds(take('kari', { uid: 'kari', name: 'Kari', done: true }));
    await assertSucceeds(take('kari', deleteField()));
    await assertFails(take('ola', { uid: 'kari', name: 'Kari', done: false }));
    await assertFails(take('ola', { uid: 'ola', name: 'Sjefen', done: false }));
    await assertSucceeds(take('ola', { uid: 'ola', name: 'Ola', done: false }, 'task22222'));
    await assertFails(
      setDoc(dayRef('ola', 'i-dag'), {
        take: { task33333: { uid: 'ola', name: 'Ola', done: false } },
        takeTask: 'task33333',
      }),
    );
  });
});

describe('nyttig å vite', () => {
  const infoRef = (as: string, id = 'info1') => doc(db(as), 'teams', TEAM, 'info', id);
  const info = (extra: Record<string, unknown> = {}) => ({
    title: 'Nøkler',
    text: 'Henger i skapet på kontoret',
    byName: 'Kari',
    updatedAt: serverTimestamp(),
    ...extra,
  });

  it('alle i teamet kan lage, endre og fjerne', async () => {
    await join('kari');
    await join('ola', 'Ola');
    await assertSucceeds(setDoc(infoRef('kari'), info()));
    await assertSucceeds(getDoc(infoRef('ola')));
    await assertSucceeds(setDoc(infoRef('ola'), info({ text: 'Nytt skap', byName: 'Ola' })));
    await assertSucceeds(deleteDoc(infoRef('ola')));
    await assertFails(getDoc(infoRef('fremmed')));
    await assertFails(setDoc(infoRef('fremmed', 'info2'), info({ byName: 'X' })));
  });

  it('lengder, eget navn, ingen fødselsnummer eller ukjente felt', async () => {
    await join('kari');
    await assertFails(setDoc(infoRef('kari'), info({ title: 'N' })));
    await assertFails(setDoc(infoRef('kari'), info({ text: 'x'.repeat(301) })));
    await assertFails(setDoc(infoRef('kari'), info({ text: 'Ring 01019912345' })));
    await assertFails(setDoc(infoRef('kari'), info({ byName: 'Sjefen' })));
    await assertFails(setDoc(infoRef('kari'), info({ pasient: 'x' })));
  });
});
