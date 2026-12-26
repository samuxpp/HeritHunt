import type { PacchettoItinerario } from '@herithunt/regole';
import { type FormEvent, useState } from 'react';
import type { Applicazione } from '../applicazione';
import { apiSquadre } from '../servizi/api-squadre';

export function Benvenuto({ applicazione, pacchetto }: { applicazione: Applicazione; pacchetto: PacchettoItinerario }) {
  const [nuova, setNuova] = useState(true);
  const [errore, setErrore] = useState('');
  const [invio, setInvio] = useState(false);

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
    <main className="pagina">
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
        {errore && <p className="avviso errore" role="alert">{errore}</p>}
        <button type="submit" className="primario" disabled={invio}>{nuova ? 'Crea e inizia' : 'Entra e inizia'}</button>
      </form>
      <p className="nota">Non serve registrarsi. La tua posizione resta sul telefono: al server arrivano solo le tappe raggiunte e le risposte.</p>
    </main>
  );
}
