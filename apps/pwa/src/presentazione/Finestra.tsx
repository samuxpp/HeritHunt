import { type ReactNode, useEffect, useRef } from 'react';

/** Finestra modale nativa. Dentro, un pulsante in <form method="dialog"> la chiude e riporta il fuoco dov'era. */
export function Finestra({ classe = '', titolo, chiudi, children }: { classe?: string; titolo: string; chiudi: () => void; children: ReactNode }) {
  const finestra = useRef<HTMLDialogElement>(null);
  useEffect(() => finestra.current!.showModal(), []);
  return (
    <dialog ref={finestra} className={`finestra ${classe}`} aria-label={titolo} onClose={chiudi}>
      {children}
    </dialog>
  );
}

export function PulsanteChiudi({ testo, etichetta, classe }: { testo: ReactNode; etichetta?: string; classe?: string }) {
  return <form method="dialog"><button type="submit" className={classe} aria-label={etichetta}>{testo}</button></form>;
}
