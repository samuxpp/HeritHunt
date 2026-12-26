import { BADGE, chiaveDomanda, GRADI, type IdBadge, type ModelloMonumento, type VoceClassifica } from '@herithunt/regole';
import type { DatiMissione } from '../persistenza/repository-dati';

export interface Premio {
  id: string;
  tipo: 'grado' | 'sigillo' | 'badge';
  nome: string;
  descrizione: string;
  ottenuto: boolean;
  /** Solo per i sigilli: il monumento raffigurato, e se la tappa è stata risolta senza lasciare domande sbagliate. */
  modello?: ModelloMonumento;
  dorato?: boolean;
}

/**
 * Tutti i premi dell'itinerario, ottenuti e no. I punteggi ufficiali li decide il server; i premi che si possono
 * già dedurre da ciò che è salvato sul telefono compaiono subito, anche senza rete.
 */
export function componiPremi(missioni: DatiMissione[], punti: number, squadra?: VoceClassifica): Premio[] {
  const completate = missioni.filter(({ poi, stato, outbox }) =>
    squadra?.poiCompletati.includes(poi.id) || (outbox !== 'rifiutato' && (stato === 'completata' || stato === 'sincronizzata')));
  const risolte = new Set([
    ...(squadra?.domandeRisolte ?? []),
    ...missioni.flatMap((m) => m.risposte.filter((r) => r.corretta).map((r) => chiaveDomanda(r.idPoi, r.idDomanda))),
  ]);
  const attive = missioni.filter((m) => m.poi.attivo);
  const attiveCompletate = attive.filter((m) => completate.includes(m)).length;
  const badge = new Set<IdBadge>(squadra?.badge);
  if (completate.length > 0) badge.add('prima-tappa');
  if (attive.length > 1 && attiveCompletate >= attive.length / 2) badge.add('meta-percorso');
  if (attive.length > 0 && attiveCompletate === attive.length) badge.add('itinerario-completo');

  return [
    ...GRADI.map((g): Premio => ({ id: `grado:${g.id}`, tipo: 'grado', nome: g.nome, descrizione: g.descrizione, ottenuto: punti >= g.punti })),
    ...missioni.map((m): Premio => ({
      id: `sigillo:${m.poi.id}`, tipo: 'sigillo', ...m.poi.sigillo, modello: m.poi.monumento.modello, ottenuto: completate.includes(m),
      dorato: m.poi.domande.every((d) => risolte.has(chiaveDomanda(m.poi.id, d.id))),
    })),
    ...(Object.keys(BADGE) as IdBadge[]).map((id): Premio => ({ id: `badge:${id}`, tipo: 'badge', ...BADGE[id], ottenuto: badge.has(id) })),
  ];
}

/** Premi ottenuti e non ancora annunciati. Il primo grado si ha dall'inizio: non è una notizia. */
export const premiNuovi = (premi: Premio[], visti: string[]) =>
  premi.filter((p) => p.ottenuto && !visti.includes(p.id) && p.id !== `grado:${GRADI[0].id}`);
