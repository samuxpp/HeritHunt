import type { ModelloMonumento } from '@herithunt/regole';
import { useEffect, useRef } from 'react';
import type { Aspetto } from './monumenti-3d';
import { creaRenderer, miniatura, preparaRitratto } from './scena';

const VELOCITA = 0.3; // radianti al secondo
const RADIANTI_PER_PIXEL = 0.01;

/** Monumento 3D che ruota lentamente; si può girare trascinandolo. Senza WebGL lo spazio resta vuoto. */
export function MonumentoRotante({ modello, aspetto = 'pieno' }: { modello: ModelloMonumento; aspetto?: Aspetto }) {
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = tela.current!;
    let renderer: ReturnType<typeof creaRenderer>;
    try {
      renderer = creaRenderer(canvas);
    } catch {
      return;
    }
    const { scena, camera, monumento } = preparaRitratto(modello, aspetto);
    const fermo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let trascinato = false;

    const disegna = () => renderer.render(scena, camera);
    const adatta = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = canvas;
      if (!clientWidth || !clientHeight) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      // In uno spazio più stretto che alto si allarga l'angolo, per non tagliare i lati.
      camera.zoom = 1.3 * Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      disegna();
    });
    adatta.observe(canvas);

    const gira = (evento: PointerEvent) => {
      if (!evento.buttons) return;
      trascinato = true;
      monumento.rotation.y += evento.movementX * RADIANTI_PER_PIXEL;
      disegna();
    };
    canvas.addEventListener('pointermove', gira);

    let precedente = performance.now();
    if (!fermo) {
      renderer.setAnimationLoop((ora) => {
        if (!trascinato) monumento.rotation.y += (VELOCITA * Math.min(ora - precedente, 100)) / 1000;
        precedente = ora;
        disegna();
      });
    }
    return () => {
      adatta.disconnect();
      canvas.removeEventListener('pointermove', gira);
      renderer.setAnimationLoop(null);
      renderer.dispose();
    };
  }, [modello, aspetto]);

  return <canvas ref={tela} className="monumento-rotante" aria-hidden="true" />;
}

export function MiniaturaMonumento({ modello, aspetto = 'pieno' }: { modello: ModelloMonumento; aspetto?: Aspetto }) {
  const immagine = miniatura(modello, aspetto);
  return immagine ? <img className="miniatura" src={immagine} alt="" width={96} height={96} /> : null;
}
