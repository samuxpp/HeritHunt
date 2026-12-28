import type { Domanda, EventoDiGioco, EventoRispostaData, IdBadge, PuntoDiInteresse, RisultatoSquadra } from './tipi.js';

export const PUNTI_ARRIVO = 10;
export const RAGGIO_MINIMO_METRI = 20;

/** Identifica una domanda in tutto l'itinerario: il suo id da solo è unico soltanto nel PoI. */
export const chiaveDomanda = (idPoi: string, idDomanda: string) => `${idPoi}/${idDomanda}`;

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
    return this.trovaDomanda(evento)?.idOpzioneCorretta === evento.idOpzione;
  }

  /** Punti di un singolo evento, senza considerare ciò che la squadra ha già ottenuto. */
  calcolaPunteggio(evento: EventoDiGioco): number {
    if (evento.tipo === 'POI_RAGGIUNTO') return this.poi.has(evento.idPoi) ? PUNTI_ARRIVO : 0;
    return this.verificaRisposta(evento) ? this.trovaDomanda(evento)!.punti : 0;
  }

  /**
   * Ricostruisce il risultato della squadra dallo storico (Event Sourcing).
   * Contano una volta sola il primo arrivo in ogni PoI e la prima risposta corretta a ogni domanda.
   * Il punto va anche nel contributo di chi lo ha fatto ottenere: i compagni che ripetono non aggiungono nulla.
   */
  calcolaRisultatoSquadra(storico: EventoDiGioco[]): RisultatoSquadra {
    const arriviGiocatore = new Set<string>();
    const risposteGiocatore = new Set<string>();
    const raggiunti = new Set<string>();
    const risposte = new Set<string>();
    const risolte = new Set<string>();
    const sbagliate = new Set<string>();
    const autoriRisposteCorrette = new Set<string>();
    const contributi: Record<string, number> = {};
    let punti = 0;
    const assegna = (evento: EventoDiGioco) => {
      const ottenuti = this.calcolaPunteggio(evento);
      punti += ottenuti;
      contributi[evento.idGiocatore] = (contributi[evento.idGiocatore] ?? 0) + ottenuti;
    };

    for (const evento of [...storico].sort(perOrario)) {
      if (!this.poi.has(evento.idPoi)) continue;
      const giocatoreInTappa = `${evento.idGiocatore}|${evento.idPoi}`;

      if (evento.tipo === 'POI_RAGGIUNTO') {
        arriviGiocatore.add(giocatoreInTappa);
        if (!raggiunti.has(evento.idPoi)) assegna(evento);
        raggiunti.add(evento.idPoi);
        continue;
      }

      // Una risposta vale solo se il giocatore era sul posto, e ne vale una sola a testa per domanda:
      // così un client manomesso non può provare tutte le opzioni.
      const domanda = chiaveDomanda(evento.idPoi, evento.idDomanda);
      const tentativo = `${evento.idGiocatore}|${domanda}`;
      if (!this.trovaDomanda(evento) || !arriviGiocatore.has(giocatoreInTappa) || risposteGiocatore.has(tentativo)) continue;
      risposteGiocatore.add(tentativo);
      risposte.add(domanda);

      if (!this.verificaRisposta(evento)) {
        sbagliate.add(domanda);
      } else if (!risolte.has(domanda)) {
        assegna(evento);
        risolte.add(domanda);
        autoriRisposteCorrette.add(evento.idGiocatore);
      }
    }

    const tutte = (poi: PuntoDiInteresse, condizione: (domanda: string) => boolean) =>
      poi.domande.every((d) => condizione(chiaveDomanda(poi.id, d.id)));
    const completati = [...this.poi.values()].filter((p) => tutte(p, (d) => risposte.has(d)));
    const attivi = [...this.poi.values()].filter((p) => p.attivo);
    const attiviCompletati = attivi.filter((p) => completati.includes(p)).length;
    const completo = attivi.length > 0 && attiviCompletati === attivi.length;

    const badge: IdBadge[] = [];
    if (completati.length > 0) badge.push('prima-tappa');
    if (completati.some((p) => tutte(p, (d) => risolte.has(d) && !sbagliate.has(d)))) badge.push('tappa-perfetta');
    if (autoriRisposteCorrette.size > 1) badge.push('gioco-di-squadra');
    if (attivi.length > 1 && attiviCompletati >= attivi.length / 2) badge.push('meta-percorso');
    if (completo) badge.push('itinerario-completo');
    if (completo && sbagliate.size === 0) badge.push('senza-errori');

    return {
      punti, contributi, badge,
      poiRaggiunti: [...raggiunti], domandeRisolte: [...risolte], poiCompletati: completati.map((p) => p.id),
    };
  }

  private trovaDomanda({ idPoi, idDomanda }: EventoRispostaData): Domanda | undefined {
    return this.poi.get(idPoi)?.domande.find((d) => d.id === idDomanda);
  }
}
