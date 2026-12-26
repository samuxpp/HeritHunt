import type { PuntoDiInteresse } from '@herithunt/regole';
import { createMachine, transition } from 'xstate';
import type { StatoMissione } from '../persistenza/repository-dati';

type EventoMissione = { type: 'INGRESSO_GEOFENCE' } | { type: 'AVVIO_QUIZ' } | { type: 'RISPOSTA_INVIATA' } | { type: 'SYNC_CONFERMATA' };

// Pattern State: ogni oggetto dichiara quali eventi accetta e verso quale stato conduce.
// Ciò che non è dichiarato non è una transizione possibile.
const statoBloccata = { on: { INGRESSO_GEOFENCE: 'disponibile' } } as const;
const statoDisponibile = { on: { AVVIO_QUIZ: 'inCorso' } } as const;
const statoInCorso = { on: { RISPOSTA_INVIATA: 'completata' } } as const;
const statoCompletata = { on: { SYNC_CONFERMATA: 'sincronizzata' } } as const;
const statoSincronizzata = {} as const;

const macchinaMissione = createMachine({
  id: 'missione',
  types: {} as { events: EventoMissione },
  initial: 'bloccata',
  states: {
    bloccata: statoBloccata,
    disponibile: statoDisponibile,
    inCorso: statoInCorso,
    completata: statoCompletata,
    sincronizzata: statoSincronizzata,
  },
});

/** Contesto del pattern: delega ogni operazione allo stato corrente e non contiene condizioni sulle fasi. */
export class Missione {
  private statoCorrente;

  constructor(readonly poi: PuntoDiInteresse, stato: StatoMissione = 'bloccata') {
    this.statoCorrente = macchinaMissione.resolveState({ value: stato });
  }

  get stato(): StatoMissione {
    return this.statoCorrente.value as StatoMissione;
  }

  get puoRispondere(): boolean {
    return this.statoCorrente.can({ type: 'RISPOSTA_INVIATA' });
  }

  // Ogni metodo restituisce false se lo stato corrente non ammette l'operazione.
  entraInGeofence = () => this.gestisci({ type: 'INGRESSO_GEOFENCE' });
  avviaQuiz = () => this.gestisci({ type: 'AVVIO_QUIZ' });
  inviaRisposta = () => this.gestisci({ type: 'RISPOSTA_INVIATA' });
  confermaSync = () => this.gestisci({ type: 'SYNC_CONFERMATA' });

  private gestisci(evento: EventoMissione): boolean {
    if (!this.statoCorrente.can(evento)) return false;
    [this.statoCorrente] = transition(macchinaMissione, this.statoCorrente, evento);
    return true;
  }
}
