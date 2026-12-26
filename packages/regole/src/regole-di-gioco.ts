import type { EventoDiGioco, EventoRispostaData, IdBadge, PuntoDiInteresse, RisultatoSquadra } from './tipi.js';

export const PUNTI_ARRIVO = 10;
export const RAGGIO_MINIMO_METRI = 20;

export const NOMI_BADGE: Record<IdBadge, string> = {
  'prima-tappa': 'Prima tappa',
  'gioco-di-squadra': 'Gioco di squadra',
  'itinerario-completo': 'Itinerario completo',
  'senza-errori': 'Senza errori',
};

/** Ordine deterministico: orario dell'evento e, a parità, UUID. L'ordine di arrivo non conta. */
function perOrario(a: EventoDiGioco, b: EventoDiGioco): number {
  return Date.parse(a.orario) - Date.parse(b.orario) || (a.id < b.id ? -1 : 1);
}

/**
 * Regole di gioco pure, senza dipendenze esterne.
 * Il server le usa per il punteggio ufficiale, la PWA per quello provvisorio.
 */
export class RegoleDiGioco {
  private readonly poi: Map<string, PuntoDiInteresse>;

  constructor(puntiDiInteresse: PuntoDiInteresse[]) {
    this.poi = new Map(puntiDiInteresse.map((p) => [p.id, p]));
  }

  verificaRisposta(evento: EventoRispostaData): boolean {
    return this.poi.get(evento.idPoi)?.quiz.idOpzioneCorretta === evento.idOpzione;
  }

  /** Punti di un singolo evento, senza considerare ciò che la squadra ha già ottenuto. */
  calcolaPunteggio(evento: EventoDiGioco): number {
    const poi = this.poi.get(evento.idPoi);
    if (!poi) return 0;
    if (evento.tipo === 'POI_RAGGIUNTO') return PUNTI_ARRIVO;
    return this.verificaRisposta(evento) ? poi.quiz.punti : 0;
  }

  /**
   * Ricostruisce il risultato della squadra dallo storico (Event Sourcing).
   * Per ogni PoI contano una volta sola il primo arrivo e la prima risposta corretta.
   */
  calcolaRisultatoSquadra(storico: EventoDiGioco[]): RisultatoSquadra {
    const arriviGiocatore = new Set<string>();
    const giaRisposto = new Set<string>();
    const arrivi = new Set<string>();
    const risposti = new Set<string>();
    const risolti = new Set<string>();
    const autoriRisposteCorrette = new Set<string>();
    let punti = 0;
    let errori = 0;

    for (const evento of [...storico].sort(perOrario)) {
      if (!this.poi.has(evento.idPoi)) continue;
      const chiave = `${evento.idGiocatore}|${evento.idPoi}`;

      if (evento.tipo === 'POI_RAGGIUNTO') {
        arriviGiocatore.add(chiave);
        if (!arrivi.has(evento.idPoi)) punti += this.calcolaPunteggio(evento);
        arrivi.add(evento.idPoi);
        continue;
      }

      // Una risposta vale solo se il giocatore era sul posto, e ne vale una sola a testa:
      // così un client manomesso non può provare tutte le opzioni.
      if (!arriviGiocatore.has(chiave) || giaRisposto.has(chiave)) continue;
      giaRisposto.add(chiave);
      risposti.add(evento.idPoi);

      if (!this.verificaRisposta(evento)) {
        errori += 1;
      } else if (!risolti.has(evento.idPoi)) {
        punti += this.calcolaPunteggio(evento);
        risolti.add(evento.idPoi);
        autoriRisposteCorrette.add(evento.idGiocatore);
      }
    }

    const attivi = [...this.poi.values()].filter((p) => p.attivo);
    const completo = attivi.length > 0 && attivi.every((p) => risposti.has(p.id));
    const badge: IdBadge[] = [];
    if (risolti.size > 0) badge.push('prima-tappa');
    if (autoriRisposteCorrette.size > 1) badge.push('gioco-di-squadra');
    if (completo) badge.push('itinerario-completo');
    if (completo && errori === 0) badge.push('senza-errori');

    return { punti, badge, poiRisolti: [...risolti] };
  }
}
