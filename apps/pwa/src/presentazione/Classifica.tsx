import { useEffect, useRef } from 'react';
import { Badge } from './Riepilogo';
import type { StatoInterfaccia } from './interfaccia-utente';

const INTERVALLO_AGGIORNAMENTO_MS = 30_000;

export function SchermataClassifica({ stato, aggiorna }: { stato: StatoInterfaccia; aggiorna: () => Promise<void> }) {
  const ultimaAggiorna = useRef(aggiorna);
  useEffect(() => { ultimaAggiorna.current = aggiorna; });
  useEffect(() => {
    void ultimaAggiorna.current();
    const timer = setInterval(() => void ultimaAggiorna.current(), INTERVALLO_AGGIORNAMENTO_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="contenuto">
      <h1>Classifica</h1>
      {stato.inAttesa > 0 && <p className="avviso">Mancano {stato.inAttesa} eventi da inviare: la tua posizione può cambiare.</p>}
      {stato.classifica.length === 0 && <p>La classifica comparirà dopo la prima sincronizzazione.</p>}
      <ol className="classifica">
        {stato.classifica.map((v) => (
          <li key={v.idSquadra} data-mia={v.idSquadra === stato.sessione?.idSquadra || undefined}>
            <span className="posizione">{v.posizione}</span>
            <span><strong>{v.nomeSquadra}</strong><Badge elenco={v.badge} /></span>
            <span>{v.punti} punti</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
