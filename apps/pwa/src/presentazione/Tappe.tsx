import type { DatiMissione } from '../persistenza/repository-dati';
import { MiniaturaMonumento } from './mappa/Monumento';
import { conclusa, descriviStato } from './testi';

export function SchermataTappe({ missioni, apriMissione, mostra }: {
  missioni: DatiMissione[]; apriMissione: (idPoi: string) => void; mostra: (idPoi: string) => void;
}) {
  return (
    <>
      <h1>Tappe</h1>
      <p>{missioni.filter(conclusa).length} completate su {missioni.length}. Tocca una tappa bloccata per vederla sulla mappa.</p>
      <ol className="elenco">
        {missioni.map((missione) => {
          const { poi, stato } = missione;
          return (
            <li key={poi.id}>
              <button type="button" className="voce" data-stato={stato} onClick={() => (stato === 'bloccata' ? mostra(poi.id) : apriMissione(poi.id))}>
                <MiniaturaMonumento modello={poi.monumento.modello} aspetto={stato === 'bloccata' ? 'spento' : 'pieno'} />
                <span>
                  <strong>{poi.ordine}. {poi.nome}</strong>
                  <span>{poi.descrizione}</span>
                  <span className="fase">{descriviStato(missione)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
