import { useEffect, useState } from 'react';
import type { Applicazione } from '../applicazione';
import type { StatoInterfaccia } from './interfaccia-utente';
import { InformativaPrivacy } from './Privacy';

const TESTO_OFFLINE = {
  pronta: 'Itinerario disponibile offline.',
  'non-disponibile': 'La mappa non è ancora salvata sul telefono: resta collegato per completare il download.',
};

export function SchermataSquadra({ stato, applicazione }: { stato: StatoInterfaccia; applicazione: Applicazione }) {
  const sessione = stato.sessione!;
  const [privacy, setPrivacy] = useState(false);
  const [errore, setErrore] = useState('');

  // All'apertura e ogni volta che l'invio dei progressi avanza.
  useEffect(() => { void applicazione.aggiornaSquadra(); }, [applicazione, stato.inAttesa]);

  function esci() {
    const avviso = stato.inAttesa > 0
      ? `Ci sono ${stato.inAttesa} eventi non ancora inviati: uscendo andranno persi. Vuoi uscire?`
      : 'I progressi su questo telefono verranno cancellati; i punti della squadra restano. Vuoi uscire?';
    if (confirm(avviso)) void applicazione.esciDallaSquadra();
  }

  function cancellaDati() {
    if (!confirm('Il tuo nickname verrà eliminato dal server e i progressi da questo telefono. I punti della squadra restano. Non si può annullare. Vuoi procedere?')) return;
    setErrore('');
    applicazione.cancellaDatiPersonali().catch(() => setErrore('Cancellazione non riuscita: serve la rete. Riprova tra poco.'));
  }

  return (
    <>
      <h1>{sessione.nomeSquadra}</h1>
      <p>Giochi come <strong>{sessione.nickname}</strong>. Codice di invito per i compagni:</p>
      <p className="codice" data-testid="codice">{sessione.codiceInvito}</p>

      <h2>Punti di ciascuno</h2>
      {stato.contributi.length === 0 ? <p>Compariranno appena c’è rete.</p> : (
        <ul className="contributi">
          {stato.contributi.map((c) => (
            <li key={c.idGiocatore} data-mio={c.idGiocatore === sessione.idGiocatore || undefined}>
              <span>{c.nickname ?? 'Componente rimosso'}{c.idGiocatore === sessione.idGiocatore && ' (tu)'}</span>
              <strong>{c.punti} punti</strong>
            </li>
          ))}
        </ul>
      )}
      <p className="nota">Ogni punto conta una volta sola e va a chi lo ha ottenuto per primo: la somma è il punteggio della squadra.
        {stato.inAttesa > 0 && ' I tuoi punti in attesa si aggiungono dopo l’invio.'}</p>

      <h2>Sincronizzazione</h2>
      <p>{stato.inAttesa === 0 ? 'Tutti i progressi sono sul server.' : `${stato.inAttesa} eventi salvati sul telefono, in attesa di invio.`}</p>
      <p>{typeof stato.mappaOffline === 'number' ? `Scarico la mappa: ${stato.mappaOffline}%` : TESTO_OFFLINE[stato.mappaOffline]}</p>
      <button type="button" onClick={() => { applicazione.sincronizza(); void applicazione.aggiornaSquadra(); }}>Sincronizza ora</button>

      <h2>Itinerario</h2>
      <p>{stato.pacchetto!.titolo}</p>
      <button type="button" onClick={() => { history.replaceState(null, ''); applicazione.cambiaItinerario(); }}>Cambia itinerario</button>

      <h2>I tuoi dati</h2>
      {errore && <p className="avviso" role="alert">{errore}</p>}
      <div className="azioni">
        <button type="button" onClick={() => setPrivacy(true)}>Informativa privacy</button>
        <button type="button" onClick={esci}>Esci dalla squadra</button>
        <button type="button" className="pericolo" onClick={cancellaDati}>Cancella i miei dati</button>
      </div>
      {privacy && <InformativaPrivacy chiudi={() => setPrivacy(false)} />}
    </>
  );
}
