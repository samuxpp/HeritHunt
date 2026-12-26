import type { Applicazione } from '../applicazione';
import type { StatoInterfaccia } from './interfaccia-utente';
import { Badge } from './Riepilogo';

export function SchermataSquadra({ stato, applicazione }: { stato: StatoInterfaccia; applicazione: Applicazione }) {
  const sessione = stato.sessione!;
  const badge = stato.classifica.find((v) => v.idSquadra === sessione.idSquadra)?.badge ?? [];

  function esci() {
    const avviso = stato.inAttesa > 0
      ? `Ci sono ${stato.inAttesa} eventi non ancora inviati: uscendo andranno persi. Vuoi uscire?`
      : 'I progressi su questo telefono verranno cancellati; i punti della squadra restano. Vuoi uscire?';
    if (confirm(avviso)) void applicazione.esciDallaSquadra();
  }

  return (
    <div className="contenuto">
      <h1>{sessione.nomeSquadra}</h1>
      <p>Giochi come <strong>{sessione.nickname}</strong>.</p>
      <p>Codice di invito per i compagni:</p>
      <p className="codice" data-testid="codice">{sessione.codiceInvito}</p>
      <h2>Badge</h2>
      {badge.length > 0 ? <Badge elenco={badge} /> : <p>Rispondi correttamente a una tappa per ottenere il primo.</p>}
      <h2>Sincronizzazione</h2>
      <p>{stato.inAttesa === 0 ? 'Tutti i progressi sono sul server.' : `${stato.inAttesa} eventi salvati sul telefono, in attesa di invio.`}</p>
      <button type="button" onClick={() => applicazione.sincronizza()}>Sincronizza ora</button>
      <button type="button" onClick={esci}>Esci dalla squadra</button>
    </div>
  );
}
