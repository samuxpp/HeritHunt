import type { PacchettoItinerario } from '@herithunt/regole';
import { type FormEvent, lazy, Suspense, useState } from 'react';
import type { Applicazione } from '../applicazione';
import { apiSquadre } from '../servizi/api-squadre';
import { Icona } from './Icona';
import { InformativaPrivacy } from './Privacy';

const Copertina = lazy(async () => ({ default: (await import('./mappa/Monumento')).MonumentoRotante }));

export function Benvenuto({ applicazione, pacchetto }: { applicazione: Applicazione; pacchetto: PacchettoItinerario }) {
  const [nuova, setNuova] = useState(true);
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);
  const [privacy, setPrivacy] = useState(false);

  async function conferma(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dati = new FormData(evento.currentTarget);
    const [nickname, squadra] = [String(dati.get('nickname')).trim(), String(dati.get('squadra')).trim()];
    setInvio(true);
    setErrore('');
    try {
      await applicazione.entraInSquadra(await (nuova ? apiSquadre.crea(squadra, nickname) : apiSquadre.entra(squadra, nickname)));
    } catch (e) {
      setErrore((e as Error).message);
      setInvio(false);
    }
  }

  return (
    <main className="menu">
      <div className="copertina">
        <Suspense><Copertina modello={pacchetto.puntiDiInteresse[0]?.monumento.modello ?? 'generico'} /></Suspense>
      </div>
      <div className="contenuto-menu">
        <button type="button" className="collegamento" onClick={() => applicazione.cambiaItinerario()}><Icona nome="indietro" />Tutti gli itinerari</button>
        <h1>{pacchetto.titolo}</h1>
        <p>{pacchetto.descrizione}</p>
        <fieldset className="scelta">
          <legend>Come vuoi giocare?</legend>
          <label><input type="radio" name="modo" checked={nuova} onChange={() => setNuova(true)} /> Crea una squadra</label>
          <label><input type="radio" name="modo" checked={!nuova} onChange={() => setNuova(false)} /> Ho un codice di invito</label>
        </fieldset>
        <form onSubmit={conferma}>
          <label>
            {nuova ? 'Nome della squadra' : 'Codice di invito'}
            <input
              key={String(nuova)} name="squadra" required minLength={nuova ? 2 : 6} maxLength={nuova ? 30 : 6}
              autoComplete="off" autoCapitalize={nuova ? 'words' : 'characters'}
            />
          </label>
          <label>
            Il tuo nickname
            <input name="nickname" required minLength={2} maxLength={30} autoComplete="nickname" />
          </label>
          {errore && <p className="avviso" role="alert">{errore}</p>}
          <button type="submit" className="primario" disabled={invio}>{nuova ? 'Crea e inizia' : 'Entra e inizia'}</button>
        </form>
        <p className="nota">Non serve registrarsi. La tua posizione resta sul telefono: al server arrivano solo le tappe raggiunte e le risposte.</p>
        <button type="button" className="collegamento" onClick={() => setPrivacy(true)}>Leggi l’informativa privacy</button>
      </div>
      {privacy && <InformativaPrivacy chiudi={() => setPrivacy(false)} />}
    </main>
  );
}
