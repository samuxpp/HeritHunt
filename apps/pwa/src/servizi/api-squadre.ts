import type { ContributoGiocatore, SessioneGiocatore, VoceClassifica } from '@herithunt/regole';

const invio = (corpo: unknown): RequestInit =>
  ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });

async function richiesta<T>(url: string, opzioni?: RequestInit): Promise<T> {
  const risposta = await fetch(`/api/${url}`, opzioni).catch(() => {
    throw new Error('Serve la rete per questa operazione. Riprova quando sei connesso.');
  });
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) throw new Error(dati.message ?? 'Il server non risponde correttamente. Riprova tra poco.');
  return dati as T;
}

export const apiSquadre = {
  crea: (nomeSquadra: string, nickname: string) => richiesta<SessioneGiocatore>('squadre', invio({ nomeSquadra, nickname })),
  entra: (codiceInvito: string, nickname: string) => richiesta<SessioneGiocatore>('squadre/ingresso', invio({ codiceInvito, nickname })),
  cancellaDatiPersonali: (token: string) =>
    richiesta<void>('squadre/giocatore', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }),
  contributi: (token: string, idItinerario: string) =>
    richiesta<ContributoGiocatore[]>(`squadre/contributi/${encodeURIComponent(idItinerario)}`, { headers: { Authorization: `Bearer ${token}` } }),
  /** Fase D: lettura diretta della proiezione, senza eventi da sincronizzare. */
  classifica: (idItinerario: string, idSquadra: string) =>
    richiesta<VoceClassifica[]>(`classifiche/${encodeURIComponent(idItinerario)}?squadra=${idSquadra}`),
};
