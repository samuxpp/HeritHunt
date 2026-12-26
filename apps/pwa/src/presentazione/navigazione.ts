import { useEffect, useState } from 'react';

export type Scheda = 'mappa' | 'tappe' | 'premi' | 'classifica' | 'squadra';

export interface Luogo {
  scheda: Scheda;
  /** Missione aperta sopra la scheda. */
  missione?: string;
  /** Passi indietro necessari per tornare alla mappa. */
  profondita: number;
}

const MAPPA: Luogo = { scheda: 'mappa', profondita: 0 };
const leggi = (): Luogo => (history.state as Luogo | null)?.scheda ? (history.state as Luogo) : MAPPA;

/** Tiene pannelli e missioni nella cronologia: il tasto Indietro del telefono o del browser li chiude senza uscire dal gioco. */
export function useNavigazione() {
  const [luogo, setLuogo] = useState(leggi);
  useEffect(() => {
    const aggiorna = () => setLuogo(leggi());
    window.addEventListener('popstate', aggiorna);
    return () => window.removeEventListener('popstate', aggiorna);
  }, []);

  function vai(nuovo: Luogo, sostituisci = false) {
    if (sostituisci) history.replaceState(nuovo, '');
    else history.pushState(nuovo, '');
    setLuogo(nuovo);
  }
  const vaiAllaMappa = () => { if (luogo.profondita > 0) history.go(-luogo.profondita); };

  return {
    luogo,
    vaiAllaMappa,
    indietro: () => { if (luogo.profondita > 0) history.back(); },
    apriScheda(scheda: Scheda) {
      if (scheda === 'mappa') vaiAllaMappa();
      else if (scheda !== luogo.scheda) vai({ scheda, profondita: 1 }, luogo.profondita > 0); // da un pannello all'altro non si accumulano passi
    },
    apriMissione: (missione: string) => vai({ ...luogo, missione, profondita: luogo.profondita + 1 }),
  };
}
