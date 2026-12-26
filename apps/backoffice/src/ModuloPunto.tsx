import { type PuntoDiInteresse, RAGGIO_MINIMO_METRI } from '@herithunt/regole';
import { type FormEvent, useState } from 'react';
import type { Api, DatiPunto } from './api';
import { Messaggio, useOperazione } from './operazione';

const LETTERE = ['A', 'B', 'C', 'D'];

interface Props {
  api: Api;
  punto?: PuntoDiInteresse;
  ordine: number;
  salva: (dati: DatiPunto) => Promise<void>;
  annulla: () => void;
}

export function ModuloPunto({ api, punto, ordine, salva, annulla }: Props) {
  const [immagine, setImmagine] = useState(punto?.immagine ?? null);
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
      quiz: {
        domanda: testo('domanda'),
        opzioni: LETTERE.map((id) => ({ id, testo: testo(`opzione${id}`) })).filter((o) => o.testo),
        idOpzioneCorretta: testo('corretta'),
        spiegazione: testo('spiegazione'),
        punti: numero('punti'),
      },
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
      <label>Immagine (JPEG, PNG o WebP, massimo 2 MB)
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void esegui(async () => { setImmagine((await api.caricaImmagine(file)).url); return 'Immagine caricata.'; });
        }} />
      </label>
      {immagine && <img src={immagine} alt="Anteprima" width={320} />}

      <h2>Geofence</h2>
      <div className="riga">
        <label>Latitudine <input name="lat" type="number" step="any" min={-90} max={90} required defaultValue={punto?.geofence.lat} /></label>
        <label>Longitudine <input name="lng" type="number" step="any" min={-180} max={180} required defaultValue={punto?.geofence.lng} /></label>
        <label>Raggio in metri
          <input name="raggio" type="number" min={RAGGIO_MINIMO_METRI} max={200} required defaultValue={punto?.geofence.raggioMetri ?? 25} />
        </label>
      </div>

      <h2>Quiz</h2>
      <label>Domanda <input name="domanda" required maxLength={300} defaultValue={punto?.quiz.domanda} /></label>
      <fieldset>
        <legend>Risposte: seleziona quella corretta</legend>
        {LETTERE.map((id, i) => (
          <div className="opzione" key={id}>
            <input type="radio" name="corretta" value={id} required aria-label={`La risposta ${id} è corretta`}
              defaultChecked={punto?.quiz.idOpzioneCorretta === id} />
            <input name={`opzione${id}`} aria-label={`Risposta ${id}`} required={i < 2} maxLength={200}
              defaultValue={punto?.quiz.opzioni.find((o) => o.id === id)?.testo} />
          </div>
        ))}
      </fieldset>
      <label>Spiegazione mostrata dopo la risposta <input name="spiegazione" required maxLength={500} defaultValue={punto?.quiz.spiegazione} /></label>
      <label>Punti <input name="punti" type="number" min={1} max={500} required defaultValue={punto?.quiz.punti ?? 50} /></label>

      <label className="casella"><input name="attivo" type="checkbox" defaultChecked={punto?.attivo ?? true} /> Attivo (togli la spunta per ritirarlo dall’itinerario)</label>

      <Messaggio stato={stato} />
      <button type="submit" className="primario">Salva bozza</button>
      <button type="button" onClick={annulla}>Annulla</button>
    </form>
  );
}
