import { type EventoDiGioco, type EventoRifiutato, RegoleDiGioco } from '@herithunt/regole';
import type {
  EsitoSync, IArchivioClassifiche, ICatalogoContenuti, IdentitaGiocatore, IPortaSync, IRegistroEventi,
} from './porte.js';

/** Scarto ammesso tra l'orologio del telefono e quello del server. */
const TOLLERANZA_OROLOGIO_MS = 5 * 60_000;

/** Nucleo esagonale: conosce solo regole e porte, non HTTP, NestJS o SQL. */
export class NucleoDominioSync implements IPortaSync {
  constructor(
    private readonly registroEventi: IRegistroEventi,
    private readonly archivioClassifiche: IArchivioClassifiche,
    private readonly catalogo: ICatalogoContenuti,
    private readonly adesso: () => number = Date.now,
  ) {}

  async sincronizzaEventi(giocatore: IdentitaGiocatore, eventi: EventoDiGioco[]): Promise<EsitoSync> {
    const confermati: string[] = [];
    const rifiutati: EventoRifiutato[] = [];
    const itinerari = new Set<string>();

    for (const evento of eventi) {
      const motivo = await this.motivoRifiuto(giocatore, evento);
      if (motivo) {
        rifiutati.push({ id: evento.id, motivo });
        continue;
      }
      // A. Idempotent Receiver: anche un duplicato riceve conferma positiva, così il client chiude l'outbox.
      await this.registroEventi.salvaSeNuovo(evento);
      confermati.push(evento.id);
      itinerari.add(evento.idItinerario);
    }

    // B-C. Un solo ricalcolo per itinerario. Si fa anche se c'erano solo duplicati: ripara la proiezione
    // quando il server si è fermato dopo aver registrato l'evento ma prima di aggiornarla.
    for (const idItinerario of itinerari) await this.aggiornaPunteggio(giocatore.idSquadra, idItinerario);

    return { confermati, rifiutati };
  }

  /** Ricostruisce la proiezione dal registro, per esempio dopo la correzione di un quiz. */
  async ricalcolaItinerario(idItinerario: string): Promise<void> {
    for (const idSquadra of await this.registroEventi.squadreDellItinerario(idItinerario)) {
      await this.aggiornaPunteggio(idSquadra, idItinerario);
    }
  }

  private async aggiornaPunteggio(idSquadra: string, idItinerario: string): Promise<void> {
    const regoleDiGioco = new RegoleDiGioco((await this.catalogo.puntiDiInteresse(idItinerario)) ?? []);
    const storico = (await this.registroEventi.leggiEventiSquadra(idSquadra)).filter((e) => e.idItinerario === idItinerario);
    await this.archivioClassifiche.aggiornaProiezione(idSquadra, idItinerario, {
      ...regoleDiGioco.calcolaRisultatoSquadra(storico),
      eventiConsiderati: storico.length,
    });
  }

  private async motivoRifiuto(giocatore: IdentitaGiocatore, evento: EventoDiGioco): Promise<string | undefined> {
    if (evento.idGiocatore !== giocatore.idGiocatore || evento.idSquadra !== giocatore.idSquadra) {
      return 'L’evento appartiene a un altro giocatore';
    }
    if (Date.parse(evento.orario) > this.adesso() + TOLLERANZA_OROLOGIO_MS) return 'L’orario dell’evento è nel futuro';
    const punti = await this.catalogo.puntiDiInteresse(evento.idItinerario);
    const poi = punti?.find((p) => p.id === evento.idPoi);
    if (!poi) return 'Punto di interesse sconosciuto';
    if (evento.tipo === 'RISPOSTA_DATA' && !poi.domande.some((d) => d.id === evento.idDomanda)) return 'Domanda sconosciuta';
    return undefined;
  }
}
