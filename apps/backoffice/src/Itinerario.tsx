import type { PuntoDiInteresse } from '@herithunt/regole';
import QRCode from 'qrcode';
import { useCallback, useEffect, useState } from 'react';
import type { Api, DettaglioItinerario as Dettaglio } from './api';
import { ModuloPunto } from './ModuloPunto';
import { Messaggio, useOperazione } from './operazione';

export function DettaglioItinerario({ api, id, amministratore }: { api: Api; id: string; amministratore: boolean }) {
  const [dati, setDati] = useState<Dettaglio>();
  const [inModifica, setInModifica] = useState<PuntoDiInteresse | 'nuovo'>();
  const { esegui, stato } = useOperazione();
  const carica = useCallback(async () => setDati(await api.dettaglio(id)), [api, id]);
  useEffect(() => { void carica(); }, [carica]);

  if (!dati) return <p role="status">Caricamento…</p>;

  if (inModifica) {
    const punto = inModifica === 'nuovo' ? undefined : inModifica;
    return (
      <ModuloPunto
        api={api} punto={punto} ordine={dati.puntiDiInteresse.length + 1}
        annulla={() => setInModifica(undefined)}
        salva={async (nuovi) => { await api.salvaPunto(id, nuovi, punto?.id); await carica(); setInModifica(undefined); }}
      />
    );
  }

  return (
    <>
      <h1>{dati.titolo}</h1>
      <p>{dati.descrizione}</p>
      <p>Le modifiche restano in bozza finché non pubblichi. Versione pubblicata: <strong>{dati.versione || 'nessuna'}</strong>.</p>
      <button type="button" className="primario" onClick={() => esegui(async () => {
        const { versione } = await api.pubblica(id);
        await carica();
        return `Versione ${versione} pubblicata. I giocatori la ricevono alla prossima sincronizzazione.`;
      })}>Pubblica</button>
      {amministratore && (
        <button type="button" onClick={() => esegui(async () => { await api.ricalcola(id); return 'Classifica ricalcolata dal registro eventi.'; })}>
          Ricalcola classifica
        </button>
      )}
      <Messaggio stato={stato} />

      <h2>Punti di interesse</h2>
      <table>
        <thead><tr><th>Ordine</th><th>Nome</th><th>Raggio</th><th>Stato</th><th><span className="nascosto">Azioni</span></th></tr></thead>
        <tbody>
          {dati.puntiDiInteresse.map((p) => (
            <tr key={p.id}>
              <td>{p.ordine}</td>
              <td>{p.nome}</td>
              <td>{p.geofence.raggioMetri} m</td>
              <td>{p.attivo ? 'Attivo' : 'Ritirato'}</td>
              <td><button type="button" onClick={() => setInModifica(p)}>Modifica {p.nome}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={() => setInModifica('nuovo')}>Aggiungi un punto</button>

      {dati.versione > 0 && <CodiceQr url={`${location.origin}/?itinerario=${encodeURIComponent(id)}`} />}
    </>
  );
}

function CodiceQr({ url }: { url: string }) {
  const [immagine, setImmagine] = useState('');
  useEffect(() => { void QRCode.toDataURL(url, { width: 220, margin: 2 }).then(setImmagine); }, [url]);
  return (
    <>
      <h2>QR code per l’ingresso del percorso</h2>
      {immagine && <img src={immagine} alt={`QR code che apre ${url}`} width={220} height={220} />}
      <p><a href={url}>{url}</a></p>
    </>
  );
}
