import type { PuntoDiInteresse } from '@herithunt/regole';
import { createMachine, transition } from 'xstate';
import type { StatoMissione } from '../persistenza/repository-dati';

type EventoMissione = { type: 'INGRESSO_GEOFENCE' } | { type: 'AVVIO_QUIZ' } | { type: 'RISPOSTA_INVIATA'; ultima: boolean } | { type: 'SYNC_CONFERMATA' };

// Pattern State: ogni oggetto dichiara quali eventi accetta e verso quale stato conduce.
// Ciò che non è dichiarato non è una transizione possibile.
const statoBloccata = { on: { INGRESSO_GEOFENCE: 'disponibile' } } as const;
const statoDisponibile = { on: { AVVIO_QUIZ: 'inCorso' } } as const;
// Una risposta conclude la missione solo se era l'ultima domanda: altrimenti si resta «in corso».
const statoInCorso = {
  on: {
    RISPOSTA_INVIATA: [
      { guard: ({ event }: { event: EventoMissione }) => 'ultima' in event && event.ultima, target: 'completata' },
      { target: 'inCorso' },
    ],
  },
} as const;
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
    return this.statoCorrente.can({ type: 'RISPOSTA_INVIATA', ultima: false });
  }

  /** Stato che si avrà dopo la risposta: si salva insieme all'evento, prima di aggiornare quello in memoria. */
  statoDopoRisposta(ultima: boolean): StatoMissione {
    return transition(macchinaMissione, this.statoCorrente, { type: 'RISPOSTA_INVIATA', ultima })[0].value as StatoMissione;
  }

  // Ogni metodo restituisce false se lo stato corrente non ammette l'operazione.
  entraInGeofence = () => this.gestisci({ type: 'INGRESSO_GEOFENCE' });
  avviaQuiz = () => this.gestisci({ type: 'AVVIO_QUIZ' });
  inviaRisposta = (ultima = true) => this.gestisci({ type: 'RISPOSTA_INVIATA', ultima });
  confermaSync = () => this.gestisci({ type: 'SYNC_CONFERMATA' });

  private gestisci(evento: EventoMissione): boolean {
    if (!this.statoCorrente.can(evento)) return false;
    [this.statoCorrente] = transition(macchinaMissione, this.statoCorrente, evento);
    return true;
  }
}
