import type { ModelloMonumento } from '@herithunt/regole';
import { Box3, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { type Aspetto, creaMonumento } from './monumenti-3d';

/** Luce del tardo pomeriggio: calda da ovest, con il riflesso freddo del mare nelle ombre. */
export function accendiLuci(scena: Scene): void {
  const sole = new DirectionalLight('#ffe2b0', 2.6);
  sole.position.set(-0.7, 0.9, 0.8);
  scena.add(sole, new HemisphereLight('#cfe3ee', '#4a3d2c', 1.5));
}

/** Scena con un solo monumento, inquadrato di tre quarti. */
export function preparaRitratto(modello: ModelloMonumento, aspetto: Aspetto) {
  const scena = new Scene();
  accendiLuci(scena);
  const monumento = creaMonumento(modello, aspetto);
  scena.add(monumento);
  const ingombro = new Box3().setFromObject(monumento);
  const centro = ingombro.getCenter(new Vector3());
  const raggio = ingombro.getSize(new Vector3()).length() / 2;
  const camera = new PerspectiveCamera(28, 1, 1, 2000);
  const distanza = raggio / Math.sin((camera.fov * Math.PI) / 360);
  camera.position.set(centro.x + distanza * 0.52, centro.y + distanza * 0.4, centro.z + distanza * 0.76);
  camera.lookAt(centro);
  camera.zoom = 1.2;
  camera.updateProjectionMatrix();
  return { scena, camera, monumento };
}

export const creaRenderer = (canvas: HTMLCanvasElement) => new WebGLRenderer({ canvas, antialias: true, alpha: true });

const miniature = new Map<string, string>();
let officina: WebGLRenderer | undefined;

/**
 * Ritratto fermo di un monumento, come immagine: si disegna una volta sola e si riusa in elenchi e sigilli.
 * Restituisce undefined se il dispositivo non ha WebGL.
 */
export function miniatura(modello: ModelloMonumento, aspetto: Aspetto): string | undefined {
  const chiave = `${modello}/${aspetto}`;
  const pronta = miniature.get(chiave);
  if (pronta) return pronta;
  try {
    officina ??= creaRenderer(document.createElement('canvas'));
  } catch {
    return undefined;
  }
  officina.setSize(192, 192, false);
  const { scena, camera } = preparaRitratto(modello, aspetto);
  officina.render(scena, camera);
  const immagine = officina.domElement.toDataURL('image/webp', 0.9);
  miniature.set(chiave, immagine);
  return immagine;
}
