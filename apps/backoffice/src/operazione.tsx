import { useState } from 'react';

interface StatoOperazione {
  errore?: string;
  successo?: string;
}

/** Esegue una chiamata al server e ne conserva l'esito da mostrare. */
export function useOperazione() {
  const [stato, setStato] = useState<StatoOperazione>({});
  const esegui = async (azione: () => Promise<string | void>) => {
    setStato({});
    try {
      setStato({ successo: (await azione()) ?? undefined });
    } catch (e) {
      setStato({ errore: (e as Error).message });
    }
  };
  return { esegui, stato };
}

export function Messaggio({ stato }: { stato: StatoOperazione }) {
  if (stato.errore) return <p className="errore" role="alert">{stato.errore}</p>;
  return <p className="successo" role="status">{stato.successo}</p>;
}
