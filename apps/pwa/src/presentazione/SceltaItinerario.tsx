import type { VoceIndice } from '@herithunt/regole';
import { useEffect, useState } from 'react';
import type { Applicazione } from '../applicazione';

export function SceltaItinerario({ applicazione }: { applicazione: Applicazione }) {
  const [itinerari, setItinerari] = useState<VoceIndice[]>();
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    applicazione.contenuti.indice().then(setItinerari, () => setErrore(true));
  }, [applicazione]);

  return (
    <main className="pagina">
      <h1>HeritHunt</h1>
      <p>Scegli un itinerario. Le missioni si sbloccano quando raggiungi i luoghi a piedi.</p>
      {errore && <p className="avviso errore" role="alert">Per il primo accesso serve la rete. Riconnettiti e ricarica la pagina.</p>}
      {itinerari?.length === 0 && <p className="avviso">Non ci sono ancora itinerari pubblicati.</p>}
      <ul className="elenco">
        {itinerari?.map((i) => (
          <li key={i.id}>
            <button type="button" className="voce" onClick={async () => { if (!(await applicazione.apriItinerario(i.id))) setErrore(true); }}>
              <strong>{i.titolo}</strong>
              <span>{i.descrizione}</span>
              <span>{i.tappe} tappe</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
