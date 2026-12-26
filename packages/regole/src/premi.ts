import type { IdBadge } from './tipi.js';

export interface DescrizionePremio {
  nome: string;
  descrizione: string;
}

export interface Grado extends DescrizionePremio {
  id: string;
  /** Punti di squadra da cui il grado è valido. */
  punti: number;
}

/** Gradi raggiunti accumulando punti, dal più basso al più alto. */
export const GRADI: Grado[] = [
  { id: 'forestiero', punti: 0, nome: 'Forestiero', descrizione: 'Hai varcato le porte della città.' },
  { id: 'viandante', punti: 100, nome: 'Viandante', descrizione: 'Ti orienti tra i vicoli di Bari Vecchia.' },
  { id: 'mercante', punti: 300, nome: 'Mercante di Levante', descrizione: 'Conosci piazze, scambi e botteghe.' },
  { id: 'marinaio', punti: 550, nome: 'Marinaio di San Nicola', descrizione: 'Degno dei sessantadue che andarono a Myra.' },
  { id: 'custode', punti: 800, nome: 'Custode della Città Vecchia', descrizione: 'Le pietre non hanno quasi più segreti per te.' },
  { id: 'maestro', punti: 1000, nome: 'Maestro del Levante', descrizione: 'Il grado più alto: Bari è casa tua.' },
];

export const BADGE: Record<IdBadge, DescrizionePremio> = {
  'prima-tappa': { nome: 'Primo sigillo', descrizione: 'Completa la prima tappa.' },
  'tappa-perfetta': { nome: 'Occhio di falco', descrizione: 'Completa una tappa senza sbagliare nessuna risposta.' },
  'gioco-di-squadra': { nome: 'Ciurma affiatata', descrizione: 'Almeno due compagni danno una risposta corretta.' },
  'meta-percorso': { nome: 'Metà del cammino', descrizione: 'Completa almeno metà delle tappe.' },
  'itinerario-completo': { nome: 'Chiavi della città', descrizione: 'Completa tutte le tappe.' },
  'senza-errori': { nome: 'Leggenda di Bari', descrizione: 'Completa tutte le tappe senza nemmeno un errore.' },
};

export const gradoPerPunti = (punti: number): Grado => GRADI.findLast((g) => punti >= g.punti) ?? GRADI[0];

export const gradoSuccessivo = (punti: number): Grado | undefined => GRADI.find((g) => g.punti > punti);
