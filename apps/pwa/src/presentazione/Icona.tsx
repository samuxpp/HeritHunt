import type { IdBadge } from '@herithunt/regole';

/** Disegni a tratto su una griglia di 24 × 24. */
const TRACCIATI = {
  mappa: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  tappe: 'M12 21s7-6.4 7-11.5A7 7 0 0 0 5 9.5C5 14.6 12 21 12 21zM12 7l2.5 2.5L12 12 9.5 9.5z',
  premi: 'M12 3l2.2 2.2h3.3v3.3L19.7 10.7l-2.2 2.2v3.3h-3.3L12 18.4l-2.2-2.2H6.5v-3.3L4.3 10.7l2.2-2.2V5.2h3.3zM9 17l-1.5 5 4.5-2 4.5 2L15 17',
  classifica: 'M3 21v-7h6v7M9 21V8h6v13M15 21v-10h6v10M2 21h20',
  squadra: 'M8.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 2.5-6.5 6.5-6.5S15 16 15 20M16 4.5a3.5 3.5 0 0 1 0 6.5M17.5 13.7C20.5 14.3 22 16.7 22 20',
  posizione: 'M12 2v4M12 18v4M2 12h4M18 12h4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
  panoramica: 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6',
  piu: 'M12 5v14M5 12h14',
  meno: 'M5 12h14',
  indietro: 'M15 5l-7 7 7 7',
  avanti: 'M9 5l7 7-7 7',
  avvia: 'M8 5l11 7-11 7z',
  pausa: 'M8 5v14M16 5v14',
  salta: 'M5 5l10 7-10 7zM19 5v14',
  ruota: 'M20 12a8 8 0 1 1-2.5-5.8M18 2v5h-5',
  chiudi: 'M6 6l12 12M18 6L6 18',
  'prima-tappa': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7l1.5 3.5 3.7.3-2.8 2.5.9 3.7-3.3-2-3.3 2 .9-3.7-2.8-2.5 3.7-.3z',
  'tappa-perfetta': 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 2v1.5M5 4l1 1.3M19 4l-1 1.3',
  'gioco-di-squadra': 'M3 15h18l-2.5 5h-13zM12 15V3M12 4c4 1 6 4 6.5 8H12M12 6c-3 1-4.7 3-5 6h5',
  'meta-percorso': 'M6 22V3M6 4h12l-3 4 3 4H6M3 22h6M13 22h2M18 22h2',
  'itinerario-completo': 'M8 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM11 10.7L21 20.7M17 16.7l-2.5 2.5M20 19.7l-2 2',
  'senza-errori': 'M3 18L2 7l5.5 4L12 4l4.5 7L22 7l-1 11zM3 21h18',
} as const satisfies Record<string, string> & Record<IdBadge, string>;

export type NomeIcona = keyof typeof TRACCIATI;

export function Icona({ nome }: { nome: NomeIcona }) {
  return (
    <svg className="icona" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" aria-hidden="true">
      <path d={TRACCIATI[nome]} />
    </svg>
  );
}
