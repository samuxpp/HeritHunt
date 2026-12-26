import { lazy, Suspense, useSyncExternalStore } from 'react';
import type { Applicazione } from '../applicazione';
import { Benvenuto } from './Benvenuto';
import { SceltaItinerario } from './SceltaItinerario';

// La partita usa MapLibre e three.js, che pesano più del resto dell'app: si carica solo quando serve.
const Gioco = lazy(() => import('./Gioco'));

export function App({ applicazione }: { applicazione: Applicazione }) {
  const { interfaccia } = applicazione;
  const stato = useSyncExternalStore(interfaccia.iscrivi, interfaccia.leggi);

  if (!stato.pronto) return <p className="caricamento" role="status">Apertura di HeritHunt…</p>;
  if (!stato.pacchetto) return <SceltaItinerario applicazione={applicazione} />;
  if (!stato.sessione) return <Benvenuto applicazione={applicazione} pacchetto={stato.pacchetto} />;
  return (
    <Suspense fallback={<p className="caricamento" role="status">Preparo la mappa…</p>}>
      <Gioco applicazione={applicazione} stato={stato} />
    </Suspense>
  );
}
