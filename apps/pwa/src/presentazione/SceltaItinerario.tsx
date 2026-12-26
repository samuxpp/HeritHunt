import type { VoceIndice } from '@herithunt/regole';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { Applicazione } from '../applicazione';

const Copertina = lazy(async () => ({ default: (await import('./mappa/Monumento')).MonumentoRotante }));

export function SceltaItinerario({ applicazione }: { applicazione: Applicazione }) {
  const [itinerari, setItinerari] = useState<VoceIndice[]>();
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    applicazione.contenuti.indice().then(setItinerari, () => setErrore(true));
  }, [applicazione]);

  return (
    <main className="menu">
      <div className="copertina"><Suspense><Copertina modello="castello" /></Suspense></div>
      <div className="contenuto-menu">
        <h1 className="logo">HeritHunt</h1>
        <p>Scegli un itinerario. Le missioni si sbloccano quando raggiungi i luoghi a piedi.</p>
        {errore && (
          <>
            <p className="avviso" role="alert">Senza rete l’elenco non è disponibile. Riconnettiti e ricarica la pagina, oppure riprendi un itinerario già scaricato.</p>
            <button type="button" onClick={() => void applicazione.riprendiItinerario()}>Riprendi l’ultimo itinerario</button>
          </>
        )}
        {itinerari?.length === 0 && <p className="avviso">Non ci sono ancora itinerari pubblicati.</p>}
        <ul className="elenco">
          {itinerari?.map((i) => (
            <li key={i.id}>
              <button type="button" className="voce itinerario" onClick={async () => { if (!(await applicazione.apriItinerario(i.id))) setErrore(true); }}>
                <strong>{i.titolo}</strong>
                <span>{i.descrizione}</span>
                <span className="fase">{i.tappe} tappe</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
