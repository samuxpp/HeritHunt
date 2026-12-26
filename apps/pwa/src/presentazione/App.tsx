import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Applicazione } from '../applicazione';
import { Benvenuto } from './Benvenuto';
import { SchermataClassifica } from './Classifica';
import { SchermataMissione } from './Missione';
import { Percorso } from './Percorso';
import { SceltaItinerario } from './SceltaItinerario';
import { SchermataSquadra } from './Squadra';

const SCHEDE = { percorso: 'Percorso', classifica: 'Classifica', squadra: 'Squadra' } as const;
type Scheda = keyof typeof SCHEDE;

const TESTO_SYNC = {
  inattivo: 'Progressi sincronizzati',
  'in-corso': 'Sincronizzazione…',
  'in-attesa': 'Salvati sul telefono, invio appena torna la rete',
  'sessione-scaduta': 'Sessione scaduta: rientra nella squadra',
};

export function App({ applicazione }: { applicazione: Applicazione }) {
  const { interfaccia, posizione } = applicazione;
  const stato = useSyncExternalStore(interfaccia.iscrivi, interfaccia.leggi);
  const [scheda, setScheda] = useState<Scheda>('percorso');
  const [missioneAperta, setMissioneAperta] = useState<string>();
  const [gpsAttivo, setGpsAttivo] = useState(() => new URLSearchParams(location.search).has('demo') && applicazione.simulazioneAmmessa);

  // Se il permesso c'è già non serve chiederlo di nuovo. Alcuni browser non supportano questa interrogazione.
  useEffect(() => {
    navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') setGpsAttivo(true); }, () => undefined);
  }, []);

  // La posizione si legge solo mentre è visibile la schermata di gioco (RNF-05).
  const inGioco = gpsAttivo && scheda === 'percorso' && !missioneAperta && Boolean(stato.sessione && stato.pacchetto);
  useEffect(() => {
    if (!inGioco) return;
    posizione.avvia();
    return () => posizione.ferma();
  }, [inGioco, posizione]);

  if (!stato.pronto) return <p className="caricamento" role="status">Apertura di HeritHunt…</p>;
  if (!stato.pacchetto) return <SceltaItinerario applicazione={applicazione} />;
  if (!stato.sessione) return <Benvenuto applicazione={applicazione} pacchetto={stato.pacchetto} />;

  const missione = stato.missioni.find((m) => m.poi.id === missioneAperta);
  if (missione) {
    return <SchermataMissione dati={missione} logica={applicazione.logica} chiudi={() => setMissioneAperta(undefined)} />;
  }

  return (
    <div className="app">
      <header className="barra">
        <div>
          <strong>{stato.sessione.nomeSquadra}</strong>
          <span className="sync" data-stato={stato.statoSync} role="status">
            {stato.statoSync === 'in-attesa' && stato.inAttesa === 0 ? 'Senza rete: puoi continuare a giocare' : TESTO_SYNC[stato.statoSync]}
          </span>
        </div>
        <p className="punti">
          <span data-testid="punti">{stato.punti}</span> punti
          {stato.inAttesa > 0 && <small>provvisori</small>}
        </p>
      </header>

      <main>
        {scheda === 'percorso' && (
          <Percorso
            stato={stato}
            gpsAttivo={gpsAttivo}
            attivaGps={() => { interfaccia.imposta({ errorePosizione: undefined }); setGpsAttivo(true); posizione.avvia(); }}
            simula={applicazione.simulazioneAmmessa ? () => { applicazione.usaSimulazione(); setGpsAttivo(true); } : undefined}
            apriMissione={(id) => { interfaccia.imposta({ arrivo: undefined }); setMissioneAperta(id); }}
          />
        )}
        {scheda === 'classifica' && <SchermataClassifica stato={stato} aggiorna={() => applicazione.aggiornaClassifica()} />}
        {scheda === 'squadra' && <SchermataSquadra stato={stato} applicazione={applicazione} />}
      </main>

      <nav className="schede" aria-label="Sezioni">
        {(Object.keys(SCHEDE) as Scheda[]).map((s) => (
          <button key={s} type="button" aria-current={s === scheda ? 'page' : undefined} onClick={() => setScheda(s)}>{SCHEDE[s]}</button>
        ))}
      </nav>
    </div>
  );
}
