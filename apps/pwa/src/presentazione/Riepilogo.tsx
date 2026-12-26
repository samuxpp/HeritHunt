import { type IdBadge, NOMI_BADGE } from '@herithunt/regole';
import type { StatoInterfaccia } from './interfaccia-utente';

export function Badge({ elenco }: { elenco: IdBadge[] }) {
  if (elenco.length === 0) return null;
  return <ul className="badge" aria-label="Badge">{elenco.map((b) => <li key={b}>{NOMI_BADGE[b]}</li>)}</ul>;
}

export function Riepilogo({ stato }: { stato: StatoInterfaccia }) {
  const squadra = stato.classifica.find((v) => v.idSquadra === stato.sessione?.idSquadra);
  return (
    <section className="avviso arrivo">
      <h2>Itinerario completato</h2>
      {stato.inAttesa > 0 || !squadra ? (
        <p>Badge e posizione in classifica arriveranno appena torna la rete.</p>
      ) : (
        <>
          <p>La tua squadra è in posizione {squadra.posizione} con {squadra.punti} punti.</p>
          <Badge elenco={squadra.badge} />
        </>
      )}
    </section>
  );
}
