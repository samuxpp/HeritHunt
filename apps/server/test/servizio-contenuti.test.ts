import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { PacchettoItinerario } from '@herithunt/regole';
import { expect, it, vi } from 'vitest';
import type { IArchivioContenuti } from '../src/contenuti/archivio-contenuti.js';
import type { IPubblicatorePacchetti } from '../src/contenuti/pubblicatore.js';
import { MAPPA_BARI, ServizioContenuti } from '../src/contenuti/servizio-contenuti.js';
import { PUNTI_DEMO } from '../src/dati-demo/itinerario-demo.js';

it('rilegge il pacchetto dal database solo dopo una nuova pubblicazione', async () => {
  let salvato = { id: 'bari', versione: 1 } as PacchettoItinerario;
  const ultimoPacchetto = vi.fn(async (id: string) => (id === 'bari' ? salvato : undefined));
  const archivio = {
    ultimoPacchetto,
    trovaItinerario: async () => ({ id: 'bari', titolo: 'Bari', descrizione: '', mappa: MAPPA_BARI, versione: 1 }),
    puntiDellItinerario: async () => PUNTI_DEMO,
    incrementaVersione: async () => 2,
    salvaPacchetto: async (p: PacchettoItinerario) => { salvato = p; },
    indicePubblicati: async () => [],
  } as unknown as IArchivioContenuti;
  const servizio = new ServizioContenuti(
    archivio,
    { pubblica: async () => undefined } as unknown as IPubblicatorePacchetti,
    { emitAsync: async () => [] } as unknown as EventEmitter2,
  );

  await Promise.all([servizio.ultimoPacchetto('bari'), servizio.ultimoPacchetto('bari')]);
  expect(ultimoPacchetto).toHaveBeenCalledTimes(1);

  await servizio.pubblica('bari');
  expect((await servizio.ultimoPacchetto('bari'))?.versione).toBe(2);
  expect(ultimoPacchetto).toHaveBeenCalledTimes(2);

  // Un itinerario inesistente si cerca ogni volta: potrebbe essere pubblicato in seguito.
  await servizio.ultimoPacchetto('altro');
  await servizio.ultimoPacchetto('altro');
  expect(ultimoPacchetto).toHaveBeenCalledTimes(4);
});
