import type { PuntoDiInteresse, Ruolo } from '@herithunt/regole';

export interface Accesso {
  token: string;
  email: string;
  ruolo: Exclude<Ruolo, 'giocatore'>;
}

export interface Itinerario {
  id: string;
  titolo: string;
  descrizione: string;
  versione: number;
}

export interface DettaglioItinerario extends Itinerario {
  puntiDiInteresse: PuntoDiInteresse[];
}

export interface Utente {
  id: string;
  email: string;
  ruolo: Accesso['ruolo'];
  attivo: boolean;
}

export type DatiPunto = Omit<PuntoDiInteresse, 'id'>;

async function richiesta<T>(metodo: string, percorso: string, token?: string, corpo?: object): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (corpo && !(corpo instanceof FormData)) headers['Content-Type'] = 'application/json';
  const risposta = await fetch(`/api/${percorso}`, {
    method: metodo, headers, body: corpo instanceof FormData ? corpo : corpo && JSON.stringify(corpo),
  });
  const testo = await risposta.text();
  const dati = testo ? JSON.parse(testo) : undefined;
  if (!risposta.ok) throw new Error(dati?.message ?? `Errore ${risposta.status}`);
  return dati;
}

export const accedi = (email: string, password: string) => richiesta<Accesso>('POST', 'auth/accesso', undefined, { email, password });

export function creaApi(token: string) {
  const itinerario = (id: string) => `contenuti/itinerari/${encodeURIComponent(id)}`;
  return {
    itinerari: () => richiesta<Itinerario[]>('GET', 'contenuti/itinerari', token),
    creaItinerario: (titolo: string, descrizione: string) =>
      richiesta<{ id: string }>('POST', 'contenuti/itinerari', token, { titolo, descrizione }),
    dettaglio: (id: string) => richiesta<DettaglioItinerario>('GET', itinerario(id), token),
    salvaPunto: (id: string, dati: DatiPunto, idPoi?: string) =>
      idPoi
        ? richiesta<void>('PUT', `${itinerario(id)}/punti/${encodeURIComponent(idPoi)}`, token, dati)
        : richiesta<{ id: string }>('POST', `${itinerario(id)}/punti`, token, dati),
    pubblica: (id: string) => richiesta<{ versione: number }>('POST', `${itinerario(id)}/pubblica`, token),
    caricaImmagine: (file: File) => {
      const modulo = new FormData();
      modulo.append('file', file);
      return richiesta<{ url: string }>('POST', 'contenuti/immagini', token, modulo);
    },
    ricalcola: (id: string) => richiesta<void>('POST', `sync/ricalcolo/${encodeURIComponent(id)}`, token),
    utenti: () => richiesta<Utente[]>('GET', 'auth/utenti', token),
    creaUtente: (dati: { email: string; password: string; ruolo: Utente['ruolo'] }) => richiesta<void>('POST', 'auth/utenti', token, dati),
    impostaAttivo: (id: string, attivo: boolean) => richiesta<void>('PATCH', `auth/utenti/${id}`, token, { attivo }),
  };
}

export type Api = ReturnType<typeof creaApi>;
