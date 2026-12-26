import type { StatoMissione } from '../persistenza/repository-dati';
import type { StatoInterfaccia } from './interfaccia-utente';
import { Mappa } from './Mappa';
import { Riepilogo } from './Riepilogo';

const ETICHETTE: Record<StatoMissione, string> = {
  bloccata: 'Raggiungi il luogo per sbloccarla',
  disponibile: 'Sbloccata: apri la missione',
  inCorso: 'In corso: riprendi il quiz',
  completata: 'Risposta salvata, in attesa di invio',
  sincronizzata: 'Completata',
};

interface Props {
  stato: StatoInterfaccia;
  gpsAttivo: boolean;
  attivaGps: () => void;
  simula?: () => void;
  apriMissione: (idPoi: string) => void;
}

export function Percorso({ stato, gpsAttivo, attivaGps, simula, apriMissione }: Props) {
  const { missioni, pacchetto, posizione, errorePosizione, mappaOffline } = stato;
  const arrivo = missioni.find((m) => m.poi.id === stato.arrivo);
  const risolteDallaSquadra = stato.classifica.find((v) => v.idSquadra === stato.sessione?.idSquadra)?.poiRisolti ?? [];
  const finito = missioni.length > 0 && missioni.every((m) => m.stato === 'completata' || m.stato === 'sincronizzata');

  return (
    <>
      <Mappa mappa={pacchetto!.mappa} missioni={missioni} posizione={posizione} />
      {typeof mappaOffline === 'number' && (
        <p className="download"><progress max={100} value={mappaOffline} aria-label="Download della mappa offline" /> Scarico la mappa per giocare senza rete</p>
      )}
      {mappaOffline === 'pronta' && <p className="download">Itinerario disponibile offline</p>}

      <div className="contenuto">
        <div role="status">
          {arrivo && (
            <div className="avviso arrivo">
              <p>Sei arrivato: <strong>{arrivo.poi.nome}</strong></p>
              <button type="button" className="primario" onClick={() => apriMissione(arrivo.poi.id)}>Apri la missione</button>
            </div>
          )}
        </div>

        {errorePosizione === 'negato' ? (
          <div className="avviso">
            <h2>La posizione è disattivata</h2>
            <p>Puoi consultare mappa e tappe, ma le missioni si sbloccano solo sul posto. Per riattivarla apri le impostazioni del sito
              dal lucchetto accanto all’indirizzo, consenti la posizione e poi riprova. Su iPhone: Impostazioni, Privacy, Localizzazione.</p>
            <button type="button" onClick={attivaGps}>Riprova</button>
          </div>
        ) : !gpsAttivo ? (
          <div className="avviso">
            <h2>Attiva la posizione per iniziare</h2>
            <p>Serve a riconoscere quando raggiungi una tappa. Il controllo avviene sul telefono e le coordinate non vengono inviate.
              Tieni aperta questa schermata mentre cammini.</p>
            <button type="button" className="primario" onClick={attivaGps}>Attiva la posizione</button>
            {simula && <button type="button" onClick={simula}>Usa il percorso simulato</button>}
          </div>
        ) : errorePosizione ? (
          <p className="avviso">Segnale di posizione assente. Spostati in un punto più aperto: riprovo da solo.</p>
        ) : null}

        {finito && <Riepilogo stato={stato} />}

        <h2>Tappe</h2>
        <ol className="elenco">
          {missioni.map(({ poi, stato: fase, risposta, outbox }) => (
            <li key={poi.id}>
              <button type="button" className="voce tappa" data-stato={fase} disabled={fase === 'bloccata'} onClick={() => apriMissione(poi.id)}>
                <span className="numero" aria-hidden="true">{poi.ordine}</span>
                <span>
                  <strong>{poi.nome}</strong>
                  <span>{poi.descrizione}</span>
                  <span className="fase">
                    {outbox === 'rifiutato' ? 'Risposta non accettata dal server' : ETICHETTE[fase]}
                    {risposta && (risposta.corretta ? ', risposta corretta' : ', risposta sbagliata')}
                    {!risposta?.corretta && risolteDallaSquadra.includes(poi.id) && ' (già risolta dalla squadra)'}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
