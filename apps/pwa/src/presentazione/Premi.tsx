import { gradoPerPunti, GRADI, gradoSuccessivo } from '@herithunt/regole';
import type { Premio } from '../logica/premi';
import { Icona, type NomeIcona } from './Icona';
import type { StatoInterfaccia } from './interfaccia-utente';
import { MiniaturaMonumento } from './mappa/Monumento';

/** Figura di un premio: moneta con il monumento per i sigilli, stendardo con icona per i badge, rombo per i gradi. */
export function FiguraPremio({ premio }: { premio: Premio }) {
  if (premio.tipo === 'sigillo') {
    const aspetto = !premio.ottenuto ? 'spento' : premio.dorato ? 'oro' : 'bronzo';
    return <span className="moneta" data-metallo={aspetto}><MiniaturaMonumento modello={premio.modello!} aspetto={aspetto} /></span>;
  }
  if (premio.tipo === 'badge') {
    return <span className="stendardo" data-ottenuto={premio.ottenuto || undefined}><Icona nome={premio.id.replace('badge:', '') as NomeIcona} /></span>;
  }
  return <span className="grado" data-ottenuto={premio.ottenuto || undefined}><Icona nome="premi" /></span>;
}

export function SchermataPremi({ stato: { premi, punti } }: { stato: StatoInterfaccia }) {
  const [sigilli, badge] = [premi.filter((p) => p.tipo === 'sigillo'), premi.filter((p) => p.tipo === 'badge')];
  const [grado, prossimo] = [gradoPerPunti(punti), gradoSuccessivo(punti)];
  return (
    <>
      <h1>Premi</h1>
      <h2>Grado: {grado.nome}</h2>
      <p>{grado.descrizione} {prossimo && `Mancano ${prossimo.punti - punti} punti a ${prossimo.nome}.`}</p>
      <ol className="gradi">
        {GRADI.map((g) => (
          <li key={g.id} data-ottenuto={punti >= g.punti || undefined} aria-current={g === grado || undefined}>
            <span>{g.nome}</span><span>{g.punti}</span>
          </li>
        ))}
      </ol>

      <h2>Sigilli ({sigilli.filter((p) => p.ottenuto).length} su {sigilli.length})</h2>
      <p>Uno per ogni tappa completata: d’oro se la squadra ha risolto tutte le domande, di bronzo altrimenti.</p>
      <ul className="sigilli">
        {sigilli.map((p) => (
          <li key={p.id}>
            <FiguraPremio premio={p} />
            <strong>{p.nome}</strong>
            <span>{!p.ottenuto ? 'Da conquistare' : p.dorato ? 'D’oro' : 'Di bronzo'}</span>
          </li>
        ))}
      </ul>

      <h2>Badge ({badge.filter((p) => p.ottenuto).length} su {badge.length})</h2>
      <ul className="elenco">
        {badge.map((p) => (
          <li key={p.id} className="voce" data-ottenuto={p.ottenuto || undefined}>
            <FiguraPremio premio={p} />
            <span><strong>{p.nome}</strong><span>{p.descrizione}</span><span className="fase">{p.ottenuto ? 'Ottenuto' : 'Da ottenere'}</span></span>
          </li>
        ))}
      </ul>
    </>
  );
}
