import { type Domanda, MODELLI_MONUMENTO, type ModelloMonumento, type PuntoDiInteresse, RAGGIO_MINIMO_METRI } from '@herithunt/regole';
import { type FormEvent, useState } from 'react';
import type { Api, DatiPunto } from './api';
import { Messaggio, useOperazione } from './operazione';

const LETTERE = ['A', 'B', 'C', 'D'];
const MASSIMO_DOMANDE = 10;
const DOMANDA_VUOTA = { testo: '', opzioni: [], idOpzioneCorretta: '', spiegazione: '', punti: 25 };

/** L'identificatore è casuale: quello di una domanda tolta non va mai riusato, perché gli eventi già registrati la citano. */
const nuovaDomanda = (): Domanda => ({ id: crypto.randomUUID().slice(0, 8), ...DOMANDA_VUOTA });

interface Props {
  api: Api;
  punto?: PuntoDiInteresse;
  ordine: number;
  salva: (dati: DatiPunto) => Promise<void>;
  annulla: () => void;
}

export function ModuloPunto({ api, punto, ordine, salva, annulla }: Props) {
  const [immagine, setImmagine] = useState(punto?.immagine ?? null);
  const [domande, setDomande] = useState(() => punto?.domande ?? [nuovaDomanda()]);
  const { esegui, stato } = useOperazione();

  function invia(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const modulo = new FormData(evento.currentTarget);
    const testo = (nome: string) => String(modulo.get(nome) ?? '').trim();
    const numero = (nome: string) => Number(modulo.get(nome));
    void esegui(() => salva({
      ordine: numero('ordine'),
      nome: testo('nome'),
      descrizione: testo('descrizione'),
      storia: testo('storia'),
      immagine,
      geofence: { lat: numero('lat'), lng: numero('lng'), raggioMetri: numero('raggio') },
      monumento: {
        modello: testo('modello') as ModelloMonumento, lat: numero('monumentoLat'), lng: numero('monumentoLng'), direzione: numero('direzione'),
      },
      // Ogni campo di una domanda ha come prefisso il suo identificatore.
      domande: domande.map(({ id }) => ({
        id,
        testo: testo(`${id}-testo`),
        opzioni: LETTERE.map((lettera) => ({ id: lettera, testo: testo(`${id}-${lettera}`) })).filter((o) => o.testo),
        idOpzioneCorretta: testo(`${id}-corretta`),
        spiegazione: testo(`${id}-spiegazione`),
        punti: numero(`${id}-punti`),
      })),
      sigillo: { nome: testo('sigilloNome'), descrizione: testo('sigilloDescrizione') },
      attivo: modulo.has('attivo'),
    }));
  }

  return (
    <form onSubmit={invia}>
      <h1>{punto ? `Modifica: ${punto.nome}` : 'Nuovo punto di interesse'}</h1>

      <h2>Luogo</h2>
      <div className="riga">
        <label>Ordine <input name="ordine" type="number" min={1} max={100} required defaultValue={punto?.ordine ?? ordine} /></label>
        <label className="largo">Nome <input name="nome" required maxLength={100} defaultValue={punto?.nome} /></label>
      </div>
      <label>Descrizione breve, visibile prima dello sblocco
        <input name="descrizione" required maxLength={300} defaultValue={punto?.descrizione} />
      </label>
      <label>Storia <textarea name="storia" required maxLength={5000} rows={8} defaultValue={punto?.storia} /></label>
      <label>Immagine facoltativa, al posto del modello 3D nella missione (JPEG, PNG o WebP, massimo 2 MB)
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void esegui(async () => { setImmagine((await api.caricaImmagine(file)).url); return 'Immagine caricata.'; });
        }} />
      </label>
      {immagine && <img src={immagine} alt="Anteprima" width={320} />}

      <h2>Dove si sblocca</h2>
      <div className="riga">
        <label>Latitudine <input name="lat" type="number" step="any" min={-90} max={90} required defaultValue={punto?.geofence.lat} /></label>
        <label>Longitudine <input name="lng" type="number" step="any" min={-180} max={180} required defaultValue={punto?.geofence.lng} /></label>
        <label>Raggio in metri
          <input name="raggio" type="number" min={RAGGIO_MINIMO_METRI} max={200} required defaultValue={punto?.geofence.raggioMetri ?? 25} />
        </label>
      </div>

      <h2>Monumento sulla mappa</h2>
      <div className="riga">
        <label>Modello 3D
          <select name="modello" defaultValue={punto?.monumento.modello ?? 'generico'}>
            {MODELLI_MONUMENTO.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label>Latitudine del monumento <input name="monumentoLat" type="number" step="any" min={-90} max={90} required defaultValue={punto?.monumento.lat} /></label>
        <label>Longitudine del monumento <input name="monumentoLng" type="number" step="any" min={-180} max={180} required defaultValue={punto?.monumento.lng} /></label>
        <label>Facciata, in gradi da nord <input name="direzione" type="number" min={0} max={360} required defaultValue={punto?.monumento.direzione ?? 0} /></label>
      </div>

      <h2>Domande</h2>
      {domande.map((domanda, i) => (
        <SezioneDomanda key={domanda.id} domanda={domanda} numero={i + 1}
          togli={domande.length > 1 ? () => setDomande(domande.filter((d) => d !== domanda)) : undefined} />
      ))}
      <button type="button" disabled={domande.length >= MASSIMO_DOMANDE} onClick={() => setDomande([...domande, nuovaDomanda()])}>Aggiungi una domanda</button>

      <h2>Sigillo della tappa</h2>
      <label>Nome del sigillo <input name="sigilloNome" required maxLength={60} defaultValue={punto?.sigillo.nome} /></label>
      <label>Descrizione del sigillo <input name="sigilloDescrizione" required maxLength={200} defaultValue={punto?.sigillo.descrizione} /></label>

      <label className="casella"><input name="attivo" type="checkbox" defaultChecked={punto?.attivo ?? true} /> Attivo (togli la spunta per ritirarlo dall’itinerario)</label>

      <Messaggio stato={stato} />
      <button type="submit" className="primario">Salva bozza</button>
      <button type="button" onClick={annulla}>Annulla</button>
    </form>
  );
}

function SezioneDomanda({ domanda, numero, togli }: { domanda: Domanda; numero: number; togli?: () => void }) {
  const { id } = domanda;
  return (
    <fieldset className="domanda">
      <legend>Domanda {numero}</legend>
      <label>Testo <input name={`${id}-testo`} required maxLength={300} defaultValue={domanda.testo} /></label>
      <p>Risposte: seleziona quella corretta.</p>
      {LETTERE.map((lettera, i) => (
        <div className="opzione" key={lettera}>
          <input type="radio" name={`${id}-corretta`} value={lettera} required aria-label={`Domanda ${numero}: la risposta ${lettera} è corretta`}
            defaultChecked={domanda.idOpzioneCorretta === lettera} />
          <input name={`${id}-${lettera}`} aria-label={`Domanda ${numero}: risposta ${lettera}`} required={i < 2} maxLength={200}
            defaultValue={domanda.opzioni.find((o) => o.id === lettera)?.testo} />
        </div>
      ))}
      <label>Spiegazione mostrata dopo la risposta <input name={`${id}-spiegazione`} required maxLength={500} defaultValue={domanda.spiegazione} /></label>
      <label>Punti <input name={`${id}-punti`} type="number" min={1} max={500} required defaultValue={domanda.punti} /></label>
      {togli && <button type="button" onClick={togli}>Togli la domanda {numero}</button>}
    </fieldset>
  );
}
