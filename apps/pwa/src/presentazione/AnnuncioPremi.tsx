import type { Premio } from '../logica/premi';
import { Finestra, PulsanteChiudi } from './Finestra';
import { FiguraPremio } from './Premi';

const TIPO = { grado: 'Nuovo grado', sigillo: 'Sigillo della tappa', badge: 'Badge' };

export function AnnuncioPremi({ premi, chiudi }: { premi: Premio[]; chiudi: () => void }) {
  return (
    <Finestra classe="annuncio" titolo="Premi ottenuti" chiudi={chiudi}>
      <h1>{premi.length === 1 ? 'Hai ottenuto un premio' : `Hai ottenuto ${premi.length} premi`}</h1>
      <ul>
        {premi.map((p) => (
          <li key={p.id}>
            <FiguraPremio premio={p} />
            <span>
              <span className="soprattitolo">{TIPO[p.tipo]}{p.tipo === 'sigillo' && (p.dorato ? ', d’oro' : ', di bronzo')}</span>
              <strong>{p.nome}</strong>
              <span>{p.descrizione}</span>
            </span>
          </li>
        ))}
      </ul>
      <PulsanteChiudi testo="Continua" classe="primario" />
    </Finestra>
  );
}
