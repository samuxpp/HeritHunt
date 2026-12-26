import distance from '@turf/distance';
import { gradoPerPunti, gradoSuccessivo, GRADI } from '@herithunt/regole';
import { type ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import type { Applicazione } from '../applicazione';
import { AnnuncioPremi } from './AnnuncioPremi';
import { SchermataClassifica } from './Classifica';
import { Icona } from './Icona';
import type { StatoGiro, StatoInterfaccia } from './interfaccia-utente';
import { MappaCitta } from './mappa/MappaCitta';
import { FinestraMissione } from './Missione';
import { Obiettivo } from './Obiettivo';
import { type Scheda, useNavigazione } from './navigazione';
import { SchermataPremi } from './Premi';
import { SchermataSquadra } from './Squadra';
import { SchermataTappe } from './Tappe';
import { conclusa, descriviSync } from './testi';

const SCHEDE: Record<Scheda, string> = { mappa: 'Mappa', tappe: 'Tappe', premi: 'Premi', classifica: 'Classifica', squadra: 'Squadra' };

// Stessi limiti usati in stile.css: decidono dove stanno i pannelli e quindi quanta mappa resta scoperta.
const SCHERMO_LARGO = matchMedia('(min-width: 860px)');
const SCHERMO_BASSO = matchMedia('(max-height: 30rem)');
const MARGINI = {
  largo: { left: 510, right: 90, top: 70, bottom: 60 },
  basso: { left: 30, right: 370, top: 145, bottom: 90 },
  telefono: { left: 30, right: 30, top: 155, bottom: 370 },
};
const leggiDisposizione = (): keyof typeof MARGINI => (SCHERMO_LARGO.matches ? 'largo' : SCHERMO_BASSO.matches ? 'basso' : 'telefono');
const osservaSchermo = (avvisa: () => void) => {
  for (const limite of [SCHERMO_LARGO, SCHERMO_BASSO]) limite.addEventListener('change', avvisa);
  return () => { for (const limite of [SCHERMO_LARGO, SCHERMO_BASSO]) limite.removeEventListener('change', avvisa); };
};

export default function Gioco({ applicazione, stato }: { applicazione: Applicazione; stato: StatoInterfaccia }) {
  const { interfaccia, posizione } = applicazione;
  const { luogo, vaiAllaMappa, indietro, apriScheda, apriMissione: vaiAllaMissione } = useNavigazione();
  const { scheda } = luogo;
  const [gpsAttivo, setGpsAttivo] = useState(false);
  const margini = MARGINI[useSyncExternalStore(osservaSchermo, leggiDisposizione)];

  // Se il permesso c'è già non serve chiederlo di nuovo. Alcuni browser non supportano questa interrogazione.
  useEffect(() => {
    navigator.permissions?.query({ name: 'geolocation' }).then((p) => { if (p.state === 'granted') setGpsAttivo(true); }, () => undefined);
  }, []);

  const missione = stato.missioni.find((m) => m.poi.id === luogo.missione);
  const annuncio = !missione && stato.nuoviPremi.length > 0;

  // La posizione si legge solo mentre si cammina: una finestra aperta sospende il GPS (RNF-05).
  const inCammino = (stato.giro === 'spento' ? gpsAttivo : stato.giro === 'attivo') && !missione && !annuncio;
  useEffect(() => {
    if (!inCammino) return;
    posizione.avvia();
    return () => posizione.ferma();
  }, [inCammino, posizione, stato.giro]);

  // Esc chiude il pannello; le finestre si chiudono già da sole.
  useEffect(() => {
    if (scheda === 'mappa' || luogo.missione) return;
    const premuto = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) indietro(); };
    window.addEventListener('keydown', premuto);
    return () => window.removeEventListener('keydown', premuto);
  });

  const scegli = (obiettivo?: string) => { interfaccia.imposta({ obiettivo, arrivo: undefined }); vaiAllaMappa(); };
  const apriMissione = (id: string) => { interfaccia.imposta({ arrivo: undefined }); vaiAllaMissione(id); };

  // Senza una scelta si propone una missione già sbloccata, altrimenti la prossima tappa da raggiungere.
  const { missioni } = stato;
  const proposta = missioni.find((m) => m.poi.id === stato.obiettivo)
    ?? missioni.find((m) => m.stato === 'disponibile' || m.stato === 'inCorso') ?? missioni.find((m) => !conclusa(m));
  /** Dove porta «Salta alla tappa»: quella scelta, se è ancora da raggiungere, altrimenti la prima bloccata. */
  const daRaggiungere = proposta?.stato === 'bloccata' ? proposta : missioni.find((m) => m.stato === 'bloccata');
  const successiva = missioni.find((m) => m.poi.id !== missione?.poi.id && !conclusa(m));
  const metri = proposta && stato.posizione && distance(
    [stato.posizione.lng, stato.posizione.lat], [proposta.poi.geofence.lng, proposta.poi.geofence.lat], { units: 'meters' },
  );

  return (
    <div className="gioco">
      <MappaCitta
        mappa={stato.pacchetto!.mappa} missioni={missioni} posizione={stato.posizione}
        obiettivo={stato.obiettivo} arrivo={stato.arrivo} margini={margini} scegli={scegli}
      />

      <StatoSquadra stato={stato}>
        {applicazione.simulazioneAmmessa && (
          <ComandiGiro
            giro={stato.giro} avvia={() => { applicazione.avviaGiro(); vaiAllaMappa(); }} ferma={() => applicazione.fermaGiro()}
            pausa={() => interfaccia.imposta({ giro: stato.giro === 'pausa' ? 'attivo' : 'pausa' })}
            salta={daRaggiungere && (() => { void applicazione.saltaAllaTappa(daRaggiungere.poi); vaiAllaMappa(); })}
          />
        )}
      </StatoSquadra>

      <main className="colonna" data-scheda={scheda}>
        {scheda === 'mappa' && (
          <Obiettivo
            stato={stato} missione={proposta} metri={metri} gpsAttivo={gpsAttivo || stato.giro !== 'spento'}
            attivaGps={() => { interfaccia.imposta({ errorePosizione: undefined }); setGpsAttivo(true); posizione.avvia(); }}
            simulabile={applicazione.simulazioneAmmessa} apriMissione={apriMissione} scegli={scegli} deseleziona={() => scegli(undefined)}
          />
        )}
        {scheda !== 'mappa' && (
          <div className="pannello">
            <button type="button" className="chiudi" aria-label="Chiudi il pannello" onClick={indietro}><Icona nome="chiudi" /></button>
            {scheda === 'tappe' && <SchermataTappe missioni={missioni} apriMissione={apriMissione} mostra={scegli} />}
            {scheda === 'premi' && <SchermataPremi stato={stato} />}
            {scheda === 'classifica' && <SchermataClassifica stato={stato} aggiorna={() => applicazione.aggiornaClassifica()} />}
            {scheda === 'squadra' && <SchermataSquadra stato={stato} applicazione={applicazione} />}
          </div>
        )}
      </main>

      <nav className="schede" aria-label="Sezioni">
        {(Object.keys(SCHEDE) as Scheda[]).map((s) => (
          <button key={s} type="button" aria-current={s === scheda ? 'page' : undefined} onClick={() => apriScheda(s)}>
            <Icona nome={s} />{SCHEDE[s]}
          </button>
        ))}
      </nav>

      {missione && (
        <FinestraMissione
          key={missione.poi.id} dati={missione} logica={applicazione.logica} chiudi={indietro}
          ritorno={scheda === 'tappe' ? 'Torna alle tappe' : 'Torna alla mappa'} successiva={successiva} vaiAllaSuccessiva={() => scegli(successiva?.poi.id)}
        />
      )}
      {annuncio && <AnnuncioPremi premi={stato.nuoviPremi} chiudi={() => void interfaccia.segnaPremiVisti()} />}
    </div>
  );
}

function ComandiGiro({ giro, avvia, pausa, salta, ferma }: {
  giro: StatoGiro; avvia: () => void; pausa: () => void; salta?: () => void; ferma: () => void;
}) {
  if (giro === 'spento') return <button type="button" className="avvia-giro" onClick={avvia}><Icona nome="avvia" />Giro simulato</button>;
  const testoPausa = giro === 'pausa' ? 'Riprendi il giro simulato' : 'Metti in pausa il giro simulato';
  return (
    <div className="comandi-giro" role="group" aria-label="Giro simulato">
      <button type="button" title={testoPausa} aria-label={testoPausa} onClick={pausa}><Icona nome={giro === 'pausa' ? 'avvia' : 'pausa'} /></button>
      <button type="button" title="Salta alla tappa" aria-label="Salta alla tappa" disabled={!salta} onClick={salta}><Icona nome="salta" /></button>
      <button type="button" title="Esci dal giro simulato" aria-label="Esci dal giro simulato" onClick={ferma}><Icona nome="chiudi" /></button>
    </div>
  );
}

function StatoSquadra({ stato, children }: { stato: StatoInterfaccia; children: ReactNode }) {
  const [grado, prossimo] = [gradoPerPunti(stato.punti), gradoSuccessivo(stato.punti)];
  return (
    <header className="stato-squadra">
      <span className="grado" aria-hidden="true">{numeroRomano(GRADI.indexOf(grado) + 1)}</span>
      <div>
        <strong className="nome-squadra">{stato.sessione!.nomeSquadra}</strong>
        <span className="nome-grado">{grado.nome}</span>
      </div>
      <p className="punti">
        <span data-testid="punti">{stato.punti}</span> punti
        {stato.inAttesa > 0 && <small>provvisori</small>}
      </p>
      <progress
        max={prossimo ? prossimo.punti - grado.punti : 1} value={prossimo ? stato.punti - grado.punti : 1}
        aria-label={prossimo ? `Punti verso il grado ${prossimo.nome}` : 'Grado massimo raggiunto'}
      />
      <div className="riga-stato">
        <span className="sync" data-stato={stato.statoSync} role="status">{descriviSync(stato)}</span>
        {children}
      </div>
    </header>
  );
}

const numeroRomano = (n: number) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n - 1] ?? String(n);
