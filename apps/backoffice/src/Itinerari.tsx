import { useCallback, useEffect, useState } from 'react';
import type { Api, Itinerario } from './api';
import { Messaggio, useOperazione } from './operazione';

export function ElencoItinerari({ api, apri }: { api: Api; apri: (id: string) => void }) {
  const [itinerari, setItinerari] = useState<Itinerario[]>([]);
  const { esegui, stato } = useOperazione();
  const carica = useCallback(async () => setItinerari(await api.itinerari()), [api]);
  useEffect(() => { void carica(); }, [carica]);

  return (
    <>
      <h1>Itinerari</h1>
      <table>
        <thead><tr><th>Titolo</th><th>Versione pubblicata</th><th><span className="nascosto">Azioni</span></th></tr></thead>
        <tbody>
          {itinerari.map((i) => (
            <tr key={i.id}>
              <td>{i.titolo}</td>
              <td>{i.versione || 'Mai pubblicato'}</td>
              <td><button type="button" onClick={() => apri(i.id)}>Modifica {i.titolo}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Nuovo itinerario</h2>
      <form className="stretto" onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        void esegui(async () => apri((await api.creaItinerario(String(dati.get('titolo')), String(dati.get('descrizione')))).id));
      }}>
        <label>Titolo <input name="titolo" required maxLength={100} /></label>
        <label>Descrizione <textarea name="descrizione" required maxLength={500} rows={2} /></label>
        <Messaggio stato={stato} />
        <button type="submit">Crea itinerario</button>
      </form>
    </>
  );
}
