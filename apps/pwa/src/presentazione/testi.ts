import type { DatiMissione, StatoMissione } from '../persistenza/repository-dati';
import type { StatoInterfaccia } from './interfaccia-utente';

const ETICHETTE_STATO: Record<StatoMissione, string> = {
  bloccata: 'Raggiungi il luogo per sbloccarla',
  disponibile: 'Sbloccata: apri la missione',
  inCorso: 'In corso: riprendi le domande',
  completata: 'Completata, in attesa di invio',
  sincronizzata: 'Completata',
};

export const conclusa = ({ stato }: DatiMissione) => stato === 'completata' || stato === 'sincronizzata';

export function descriviStato(missione: DatiMissione): string {
  const { stato, outbox, risposte, poi } = missione;
  if (outbox === 'rifiutato') return 'Il server non ha accettato una risposta';
  if (!conclusa(missione)) return ETICHETTE_STATO[stato];
  return `${ETICHETTE_STATO[stato]}: ${risposte.filter((r) => r.corretta).length} su ${poi.domande.length} corrette`;
}

export function descriviSync({ statoSync, inAttesa, mappaOffline }: StatoInterfaccia): string {
  if (typeof mappaOffline === 'number' && mappaOffline > 0) return `Scarico la mappa per giocare senza rete: ${mappaOffline}%`;
  switch (statoSync) {
    case 'inattivo': return 'Progressi sincronizzati';
    case 'in-corso': return 'Sincronizzazione…';
    case 'in-attesa': return inAttesa === 0 ? 'Senza rete: puoi continuare a giocare' : 'Salvati sul telefono, invio appena torna la rete';
    case 'sessione-scaduta': return 'Sessione scaduta: rientra nella squadra';
  }
}

/** «35 m», «1,2 km» */
export function descriviDistanza(metri: number): string {
  return metri < 1000 ? `${Math.round(metri / 5) * 5} m` : `${(metri / 1000).toLocaleString('it', { maximumFractionDigits: 1 })} km`;
}
