import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Accesso, accedi, creaApi } from './api';
import { ElencoItinerari } from './Itinerari';
import { DettaglioItinerario } from './Itinerario';
import { GestioneUtenti } from './Utenti';
import { Messaggio, useOperazione } from './operazione';
import './stile.css';

// La sessione vive solo in memoria: ricaricando la pagina si accede di nuovo.
function BackOffice() {
  const [accesso, setAccesso] = useState<Accesso>();
  const [itinerario, setItinerario] = useState<string>();
  const [utenti, setUtenti] = useState(false);
  const api = useMemo(() => accesso && creaApi(accesso.token), [accesso]);

  if (!accesso || !api) return <PaginaAccesso entrato={setAccesso} />;
  return (
    <>
      <header>
        <strong>HeritHunt, back-office</strong>
        <nav aria-label="Sezioni">
          <button type="button" onClick={() => { setUtenti(false); setItinerario(undefined); }}>Itinerari</button>
          {accesso.ruolo === 'amministratore' && <button type="button" onClick={() => setUtenti(true)}>Utenti</button>}
          <button type="button" onClick={() => setAccesso(undefined)}>Esci ({accesso.email})</button>
        </nav>
      </header>
      <main>
        {utenti ? <GestioneUtenti api={api} />
          : itinerario ? <DettaglioItinerario key={itinerario} api={api} id={itinerario} amministratore={accesso.ruolo === 'amministratore'} />
            : <ElencoItinerari api={api} apri={setItinerario} />}
      </main>
    </>
  );
}

function PaginaAccesso({ entrato }: { entrato: (accesso: Accesso) => void }) {
  const { esegui, stato } = useOperazione();
  return (
    <main className="stretto">
      <h1>Back-office HeritHunt</h1>
      <form onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        void esegui(async () => entrato(await accedi(String(dati.get('email')), String(dati.get('password')))));
      }}>
        <label>Email <input name="email" type="email" required autoComplete="username" /></label>
        <label>Password <input name="password" type="password" required autoComplete="current-password" /></label>
        <Messaggio stato={stato} />
        <button type="submit" className="primario">Accedi</button>
      </form>
    </main>
  );
}

createRoot(document.getElementById('radice')!).render(<StrictMode><BackOffice /></StrictMode>);
