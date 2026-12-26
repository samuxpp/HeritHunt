import type { SessioneGiocatore, VoceClassifica } from '@herithunt/regole';

async function richiesta<T>(url: string, corpo?: unknown): Promise<T> {
  const opzioni: RequestInit = corpo
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }
    : {};
  const risposta = await fetch(`/api/${url}`, opzioni).catch(() => {
    throw new Error('Serve la rete per questa operazione. Riprova quando sei connesso.');
  });
  const dati = await risposta.json().catch(() => ({}));
  if (!risposta.ok) throw new Error(dati.message ?? 'Il server non risponde correttamente. Riprova tra poco.');
  return dati as T;
}

export const apiSquadre = {
  crea: (nomeSquadra: string, nickname: string) => richiesta<SessioneGiocatore>('squadre', { nomeSquadra, nickname }),
  entra: (codiceInvito: string, nickname: string) => richiesta<SessioneGiocatore>('squadre/ingresso', { codiceInvito, nickname }),
  /** Fase D: lettura diretta della proiezione, senza eventi da sincronizzare. */
  classifica: (idItinerario: string, idSquadra: string) =>
    richiesta<VoceClassifica[]>(`classifiche/${encodeURIComponent(idItinerario)}?squadra=${idSquadra}`),
};
