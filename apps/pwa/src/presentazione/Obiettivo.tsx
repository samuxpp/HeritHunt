import type { DatiMissione } from '../persistenza/repository-dati';
import { Icona } from './Icona';
import type { StatoInterfaccia } from './interfaccia-utente';
import { conclusa, descriviDistanza, descriviStato } from './testi';

interface Props {
  stato: StatoInterfaccia;
  missione?: DatiMissione;
  /** Distanza dal luogo, se la posizione è nota. */
  metri?: number;
  gpsAttivo: boolean;
  attivaGps: () => void;
  /** Se è permesso il giro simulato. */
  simulabile: boolean;
  scegli: (idPoi: string) => void;
  apriMissione: (idPoi: string) => void;
  deseleziona: () => void;
}

/** Scheda sopra la mappa: dice sempre qual è la prossima cosa da fare. */
export function Obiettivo({ stato, missione, metri, gpsAttivo, attivaGps, simulabile, apriMissione, scegli, deseleziona }: Props) {
  const { errorePosizione, obiettivo, arrivo } = stato;

  if (!obiettivo && errorePosizione === 'negato') {
    return (
      <section className="scheda">
        <h2>La posizione è disattivata</h2>
        <p>Puoi consultare mappa e tappe, ma le missioni si sbloccano solo sul posto. Per riattivarla apri le impostazioni del sito
          dall’icona accanto all’indirizzo, consenti la posizione e riprova. Su iPhone: Impostazioni, Privacy, Localizzazione.</p>
        <button type="button" onClick={attivaGps}>Riprova</button>
      </section>
    );
  }
  if (!obiettivo && !gpsAttivo) {
    return (
      <section className="scheda">
        <h2>Attiva la posizione per iniziare</h2>
        <p>Serve a riconoscere quando raggiungi una tappa. Il controllo avviene sul telefono: le coordinate non vengono inviate.</p>
        {simulabile && <p>Non sei a Bari? Premi «Giro simulato», in alto.</p>}
        <button type="button" className="primario" onClick={attivaGps}>Attiva la posizione</button>
      </section>
    );
  }
  if (!missione) return <Riepilogo stato={stato} />;

  const { poi, stato: fase } = missione;
  const arrivato = arrivo === poi.id;
  const indice = stato.missioni.indexOf(missione);
  const vicina = (passo: number) => stato.missioni.at((indice + passo) % stato.missioni.length)!.poi.id;
  return (
    <section className="scheda" data-stato={fase} data-arrivo={arrivato || undefined}>
      <div className="testa-scheda">
        <button type="button" aria-label="Tappa precedente" onClick={() => scegli(vicina(-1))}><Icona nome="indietro" /></button>
        <p className="soprattitolo" role="status">
          {arrivato ? 'Sei arrivato' : `Tappa ${poi.ordine} di ${stato.missioni.length}`}
          {!arrivato && metri !== undefined && fase === 'bloccata' && `, a ${descriviDistanza(metri)}`}
        </p>
        <button type="button" aria-label="Tappa successiva" onClick={() => scegli(vicina(1))}><Icona nome="avanti" /></button>
        {obiettivo && <button type="button" aria-label="Chiudi la scheda" onClick={deseleziona}><Icona nome="chiudi" /></button>}
      </div>
      <h2>{poi.nome}</h2>
      <p>{poi.descrizione}</p>
      {!arrivato && <p className="fase">{descriviStato(missione)}</p>}
      {errorePosizione && errorePosizione !== 'negato' && (
        <p className="fase">Segnale di posizione assente. Spostati in un punto più aperto: riprovo da solo.</p>
      )}
      {fase !== 'bloccata' && (
        <button type="button" className={conclusa(missione) ? '' : 'primario'} onClick={() => apriMissione(poi.id)}>
          {conclusa(missione) ? 'Rileggi la missione' : 'Apri la missione'}
        </button>
      )}
    </section>
  );
}

function Riepilogo({ stato }: { stato: StatoInterfaccia }) {
  const squadra = stato.classifica.find((v) => v.idSquadra === stato.sessione?.idSquadra);
  return (
    <section className="scheda" data-arrivo>
      <h2>Itinerario completato</h2>
      <p>
        {stato.inAttesa > 0 || !squadra
          ? 'La posizione in classifica arriverà appena torna la rete.'
          : `La tua squadra è in posizione ${squadra.posizione} con ${squadra.punti} punti.`}
        {' '}Apri Premi per rivedere sigilli e badge.
      </p>
    </section>
  );
}
