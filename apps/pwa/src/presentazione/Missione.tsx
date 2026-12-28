import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { LogicaDiGioco } from '../logica/logica-di-gioco';
import type { DatiMissione } from '../persistenza/repository-dati';
import { Finestra, PulsanteChiudi } from './Finestra';
import { Icona } from './Icona';
import { MonumentoRotante } from './mappa/Monumento';
import { conclusa } from './testi';

interface Props {
  dati: DatiMissione;
  logica: LogicaDiGioco;
  chiudi: () => void;
  /** Testo del pulsante che chiude: dipende da dove è stata aperta la missione. */
  ritorno: string;
  /** Prossima tappa non conclusa, proposta alla fine. */
  successiva?: DatiMissione;
  vaiAllaSuccessiva: () => void;
}

export function FinestraMissione({ dati, logica, chiudi, ritorno, successiva, vaiAllaSuccessiva }: Props) {
  const { poi, stato, risposte } = dati;
  /** Domanda appena risposta: se ne mostra l'esito finché il giocatore non va avanti. */
  const [appenaRisposta, setAppenaRisposta] = useState<string>();
  const [rileggeStoria, setRileggeStoria] = useState(stato !== 'inCorso');
  const testo = useRef<HTMLDivElement>(null);

  const prossima = poi.domande.find((d) => !risposte.some((r) => r.idDomanda === d.id));
  const daMostrare = poi.domande.find((d) => d.id === appenaRisposta) ?? prossima;
  const fase = rileggeStoria ? 'storia' : daMostrare ? daMostrare.id : 'fine';
  const punti = poi.domande.reduce((somma, d) => somma + d.punti, 0);

  // A ogni passaggio la lettura riparte dall'alto, anche per chi usa uno screen reader.
  useEffect(() => {
    testo.current?.scrollTo(0, 0);
    testo.current?.querySelector<HTMLElement>('[tabindex="-1"]')?.focus();
  }, [fase, appenaRisposta]);

  async function comincia() {
    if (stato === 'disponibile') await logica.avviaQuiz(poi.id);
    setRileggeStoria(false);
  }

  return (
    <Finestra classe="missione" titolo={poi.nome} chiudi={chiudi}>
      <PulsanteChiudi testo={<Icona nome="chiudi" />} etichetta="Chiudi la missione" classe="chiudi" />
      <div className="figura">
        {poi.immagine ? <img src={poi.immagine} alt="" /> : <MonumentoRotante modello={poi.monumento.modello} />}
        <p className="soprattitolo">Tappa {poi.ordine}</p>
        <h1>{poi.nome}</h1>
      </div>

      <div className="testo" ref={testo}>
        {fase === 'storia' && (
          <>
            <p className="storia" tabIndex={-1}>{poi.storia}</p>
            {conclusa(dati) ? (
              <button type="button" className="primario" onClick={() => setRileggeStoria(false)}>Vedi le risposte</button>
            ) : (
              <button type="button" className="primario" onClick={() => void comincia()}>
                {risposte.length > 0 ? 'Continua le domande' : `Inizia le domande (${poi.domande.length}, fino a ${punti} punti)`}
              </button>
            )}
          </>
        )}

        {fase !== 'storia' && daMostrare && (
          <>
            <Avanzamento dati={dati} corrente={daMostrare.id} />
            <DomandaMissione
              key={daMostrare.id} dati={dati} idDomanda={daMostrare.id} ultima={!prossima}
              rispondi={async (idOpzione) => {
                if (await logica.registraRisposta(poi.id, daMostrare.id, idOpzione)) setAppenaRisposta(daMostrare.id);
              }}
              avanti={() => setAppenaRisposta(undefined)}
            />
          </>
        )}

        {fase === 'fine' && <EsitoMissione dati={dati} />}
        {fase === 'fine' && successiva && (
          <button type="button" className="primario" onClick={vaiAllaSuccessiva}>Prossima tappa: {successiva.poi.nome}</button>
        )}
        {fase !== 'storia' && <button type="button" onClick={() => { setAppenaRisposta(undefined); setRileggeStoria(true); }}>Rileggi la storia</button>}
        <PulsanteChiudi testo={ritorno} />
      </div>
    </Finestra>
  );
}

function Avanzamento({ dati: { poi, risposte }, corrente }: { dati: DatiMissione; corrente: string }) {
  const numero = poi.domande.findIndex((d) => d.id === corrente) + 1;
  return (
    <p className="avanzamento">
      Domanda {numero} di {poi.domande.length}
      <span aria-hidden="true">
        {poi.domande.map((d) => {
          const risposta = risposte.find((r) => r.idDomanda === d.id);
          return <i key={d.id} data-esito={risposta ? (risposta.corretta ? 'giusto' : 'sbagliato') : d.id === corrente ? 'corrente' : undefined} />;
        })}
      </span>
    </p>
  );
}

function DomandaMissione({ dati: { poi, risposte }, idDomanda, ultima, rispondi, avanti }: {
  dati: DatiMissione; idDomanda: string; ultima: boolean; rispondi: (idOpzione: string) => Promise<void>; avanti: () => void;
}) {
  const domanda = poi.domande.find((d) => d.id === idDomanda)!;
  const risposta = risposte.find((r) => r.idDomanda === idDomanda);
  const [scelta, setScelta] = useState('');
  const [errore, setErrore] = useState(false);

  async function conferma(evento: FormEvent) {
    evento.preventDefault();
    setErrore(false);
    await rispondi(scelta).catch(() => setErrore(true));
  }

  return (
    <form className="domanda" onSubmit={(e) => void conferma(e)}>
      <fieldset disabled={Boolean(risposta)}>
        <legend tabIndex={-1}>{domanda.testo}</legend>
        {domanda.opzioni.map((o) => (
          <label key={o.id} data-esito={!risposta ? undefined : o.id === domanda.idOpzioneCorretta ? 'giusto' : o.id === risposta.idOpzione ? 'sbagliato' : undefined}>
            <input type="radio" name="opzione" value={o.id} checked={(risposta?.idOpzione ?? scelta) === o.id} onChange={() => setScelta(o.id)} />
            {o.testo}
          </label>
        ))}
      </fieldset>
      <div role="status">
        {risposta && (
          <div className="esito" data-esito={risposta.corretta ? 'giusto' : 'sbagliato'}>
            <h2>{risposta.corretta ? `Risposta corretta: +${domanda.punti} punti` : 'Risposta sbagliata'}</h2>
            <p>{domanda.spiegazione}</p>
          </div>
        )}
      </div>
      {errore && <p className="avviso" role="alert">Risposta non salvata sul telefono. Riprova; se succede ancora, ricarica la pagina o libera spazio.</p>}
      {risposta ? (
        <button key="avanti" type="button" className="primario" onClick={avanti}>{ultima ? 'Vedi il risultato' : 'Prossima domanda'}</button>
      ) : (
        <>
          <p className="nota">Hai una sola risposta: discutine con la squadra.</p>
          <button key="conferma" type="submit" className="primario" disabled={!scelta}>Conferma la risposta</button>
        </>
      )}
    </form>
  );
}

function EsitoMissione({ dati: { poi, risposte, stato, outbox } }: { dati: DatiMissione }) {
  const corrette = risposte.filter((r) => r.corretta);
  return (
    <>
      <h2 tabIndex={-1}>Missione completata: {corrette.length} su {poi.domande.length}</h2>
      <p>
        {outbox === 'rifiutato' ? 'Il server non ha accettato una delle risposte.'
          : stato === 'completata' ? 'Salvata sul telefono. I punti diventano ufficiali dopo la sincronizzazione.' : 'Ricevuta dal server.'}
      </p>
      <ol className="risposte">
        {poi.domande.map((d) => (
          <li key={d.id} data-esito={corrette.some((r) => r.idDomanda === d.id) ? 'giusto' : 'sbagliato'}>
            <strong>{d.testo}</strong>
            <span>{d.opzioni.find((o) => o.id === d.idOpzioneCorretta)?.testo}. {d.spiegazione}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
