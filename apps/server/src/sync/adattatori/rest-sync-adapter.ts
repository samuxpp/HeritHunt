import { Body, Controller, HttpCode, Inject, NotFoundException, Param, Post } from '@nestjs/common';
import type { EventoDiGioco, EventoRifiutato, RispostaSync } from '@herithunt/regole';
import { z } from 'zod';
import { IdentitaCorrente, Ruoli } from '../../autenticazione/guardia-ruoli.js';
import { PipeZod } from '../../condiviso/validazione.js';
import { ServizioContenuti } from '../../contenuti/servizio-contenuti.js';
import {
  ARCHIVIO_CLASSIFICHE, type IArchivioClassifiche, type IdentitaGiocatore, type IPortaSync, PORTA_SYNC,
} from '../dominio/porte.js';

const base = {
  id: z.uuid(), idGiocatore: z.uuid(), idSquadra: z.uuid(),
  idItinerario: z.string().min(1).max(200), idPoi: z.string().min(1).max(200),
  orario: z.iso.datetime({ offset: true }),
};
// strictObject rifiuta i campi in più: un client non può inviare punti o coordinate (RNF-09, RNF-10).
const schemaEvento = z.discriminatedUnion('tipo', [
  z.strictObject({ ...base, tipo: z.literal('POI_RAGGIUNTO') }),
  z.strictObject({ ...base, tipo: z.literal('RISPOSTA_DATA'), idDomanda: z.string().min(1).max(10), idOpzione: z.string().min(1).max(10) }),
]);
const schemaRichiesta = z.object({
  idItinerario: z.string().min(1).max(200),
  eventi: z.array(z.looseObject({ id: z.string().max(100) })).max(100),
});

/** Adattatore in ingresso: traduce HTTP nel linguaggio del dominio e viceversa. */
@Controller('sync')
export class RestSyncAdapter {
  constructor(
    @Inject(PORTA_SYNC) private readonly portaSync: IPortaSync,
    @Inject(ARCHIVIO_CLASSIFICHE) private readonly classifiche: IArchivioClassifiche,
    @Inject(ServizioContenuti) private readonly contenuti: ServizioContenuti,
  ) {}

  @Post()
  @HttpCode(200)
  @Ruoli('giocatore')
  async gestisciRichiestaSync(
    @IdentitaCorrente() giocatore: IdentitaGiocatore,
    @Body(new PipeZod(schemaRichiesta)) corpo: z.infer<typeof schemaRichiesta>,
  ): Promise<RispostaSync> {
    const pacchetto = await this.contenuti.ultimoPacchetto(corpo.idItinerario);
    if (!pacchetto) throw new NotFoundException('Itinerario inesistente');

    // Un evento malformato viene rifiutato da solo, senza bloccare gli altri dell'outbox.
    const validi: EventoDiGioco[] = [];
    const malformati: EventoRifiutato[] = [];
    for (const grezzo of corpo.eventi) {
      const esito = schemaEvento.safeParse(grezzo);
      if (esito.success) validi.push(esito.data);
      else malformati.push({ id: grezzo.id, motivo: 'Formato dell’evento non valido' });
    }

    const { confermati, rifiutati } = await this.portaSync.sincronizzaEventi(giocatore, validi);
    return {
      confermati,
      rifiutati: [...malformati, ...rifiutati],
      classifica: await this.classifiche.getClassifica(corpo.idItinerario, giocatore.idSquadra),
      versioneContenuti: pacchetto.versione,
    };
  }

  @Post('ricalcolo/:idItinerario')
  @HttpCode(204)
  @Ruoli('amministratore')
  ricalcola(@Param('idItinerario') idItinerario: string): Promise<void> {
    return this.portaSync.ricalcolaItinerario(idItinerario);
  }
}
