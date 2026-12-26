import { useEffect, useRef, useState } from 'react';
import type { LogicaDiGioco } from '../logica/logica-di-gioco';
import type { DatiMissione } from '../persistenza/repository-dati';

export function SchermataMissione({ dati, logica, chiudi }: { dati: DatiMissione; logica: LogicaDiGioco; chiudi: () => void }) {
  const { poi, stato, risposta, outbox } = dati;
  const [scelta, setScelta] = useState('');
  const [errore, setErrore] = useState(false);
  const titolo = useRef<HTMLHeadingElement>(null);
  const corretta = poi.quiz.opzioni.find((o) => o.id === poi.quiz.idOpzioneCorretta);

  useEffect(() => titolo.current?.focus(), []);

  async function rispondi() {
    setErrore(false);
    await logica.registraRisposta(poi.id, scelta).catch(() => setErrore(true));
  }

  return (
    <main className="pagina missione">
      <button type="button" className="indietro" onClick={chiudi}>Torna al percorso</button>
      {poi.immagine && <img src={poi.immagine} alt="" width={640} height={320} />}
      <h1 ref={titolo} tabIndex={-1}>{poi.nome}</h1>
      <p className="storia">{poi.storia}</p>

      {stato === 'disponibile' && (
        <button type="button" className="primario" onClick={() => void logica.avviaQuiz(poi.id)}>Inizia il quiz ({poi.quiz.punti} punti)</button>
      )}

      {stato === 'inCorso' && (
        <form onSubmit={(e) => { e.preventDefault(); void rispondi(); }}>
          <fieldset className="opzioni">
            <legend>{poi.quiz.domanda}</legend>
            {poi.quiz.opzioni.map((o) => (
              <label key={o.id}>
                <input type="radio" name="opzione" value={o.id} checked={scelta === o.id} onChange={() => setScelta(o.id)} /> {o.testo}
              </label>
            ))}
          </fieldset>
          <p className="nota">Hai una sola risposta: discutine con la squadra.</p>
          {errore && <p className="avviso errore" role="alert">Risposta non salvata: lo spazio sul telefono potrebbe essere esaurito. Riprova.</p>}
          <button type="submit" className="primario" disabled={!scelta}>Conferma la risposta</button>
        </form>
      )}

      {risposta && (
        <section className={`esito ${risposta.corretta ? 'giusto' : 'sbagliato'}`} role="status">
          <h2>{risposta.corretta ? 'Risposta corretta' : 'Risposta sbagliata'}</h2>
          {!risposta.corretta && <p>La risposta giusta è: <strong>{corretta?.testo}</strong></p>}
          <p>{poi.quiz.spiegazione}</p>
          <p className="nota">
            {outbox === 'rifiutato' ? 'Il server non ha accettato questa risposta.'
              : stato === 'completata' ? 'Salvata sul telefono. I punti diventano ufficiali dopo la sincronizzazione.'
                : 'Ricevuta dal server.'}
          </p>
        </section>
      )}
    </main>
  );
}
