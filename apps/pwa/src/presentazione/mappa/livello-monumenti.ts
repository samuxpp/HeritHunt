import type { Monumento } from '@herithunt/regole';
import { type CustomLayerInterface, MercatorCoordinate, type Map as MappaGL } from 'maplibre-gl';
import {
  AdditiveBlending, Camera, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial, Scene, WebGLRenderer,
} from 'three';
import type { DatiMissione, StatoMissione } from '../../persistenza/repository-dati';
import { creaMonumento } from './monumenti-3d';
import { accendiLuci } from './scena';

/** Sotto questo zoom i monumenti crescono, per restare riconoscibili anche nella vista d'insieme. */
const ZOOM_DI_RIFERIMENTO = 15.7;
const INGRANDIMENTO_MASSIMO = 1.6;

/** Livello di MapLibre che disegna i monumenti con three.js, nello stesso contesto WebGL della mappa. */
export class LivelloMonumenti implements CustomLayerInterface {
  readonly id = 'monumenti';
  readonly type = 'custom';
  readonly renderingMode = '3d';

  private readonly scena = new Scene();
  private readonly camera = new Camera();
  private readonly luoghi = new Map<string, { gruppo: Group; stato: StatoMissione }>();
  private readonly daMetriAMercatore: Matrix4;
  private renderer?: WebGLRenderer;
  private mappa?: MappaGL;

  constructor(private readonly origine: { lat: number; lng: number }) {
    accendiLuci(this.scena);
    const { x, y, z } = MercatorCoordinate.fromLngLat(origine);
    const scala = MercatorCoordinate.fromLngLat(origine).meterInMercatorCoordinateUnits();
    // three.js ha y in alto e z verso sud, la mappa ha y verso sud e z in alto.
    this.daMetriAMercatore = new Matrix4().makeTranslation(x, y, z ?? 0)
      .multiply(new Matrix4().makeScale(scala, scala, scala))
      .multiply(new Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  }

  onAdd(mappa: MappaGL, gl: WebGL2RenderingContext): void {
    this.mappa = mappa;
    this.renderer = new WebGLRenderer({ canvas: mappa.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
  }

  /** Ricostruisce solo i monumenti la cui missione ha cambiato stato. */
  aggiorna(missioni: DatiMissione[]): void {
    for (const { poi, stato } of missioni) {
      const attuale = this.luoghi.get(poi.id);
      if (attuale?.stato === stato) continue;
      if (attuale) this.scena.remove(attuale.gruppo);
      const gruppo = this.costruisci(poi.monumento, stato);
      this.scena.add(gruppo);
      this.luoghi.set(poi.id, { gruppo, stato });
    }
    this.mappa?.triggerRepaint();
  }

  render(_gl: WebGL2RenderingContext, { defaultProjectionData }: Parameters<CustomLayerInterface['render']>[1]): void {
    const ingrandimento = Math.min(Math.max(2 ** (ZOOM_DI_RIFERIMENTO - this.mappa!.getZoom()), 1), INGRANDIMENTO_MASSIMO);
    for (const { gruppo } of this.luoghi.values()) gruppo.scale.setScalar(ingrandimento);
    this.camera.projectionMatrix = new Matrix4().fromArray(defaultProjectionData.mainMatrix).multiply(this.daMetriAMercatore);
    this.renderer!.resetState();
    this.renderer!.render(this.scena, this.camera);
  }

  private costruisci({ modello, lat, lng, direzione }: Monumento, stato: StatoMissione): Group {
    const gruppo = creaMonumento(modello, stato === 'bloccata' ? 'spento' : 'pieno');
    const METRI_PER_GRADO = 111_195;
    gruppo.position.set(
      (lng - this.origine.lng) * METRI_PER_GRADO * Math.cos((this.origine.lat * Math.PI) / 180), 0, (this.origine.lat - lat) * METRI_PER_GRADO,
    );
    gruppo.rotation.y = ((180 - direzione) * Math.PI) / 180;

    if (stato === 'disponibile' || stato === 'inCorso') {
      gruppo.add(creaFascio());
    }
    return gruppo;
  }
}

/** Colonna di luce che sfuma verso l'alto: con la somma dei colori il nero equivale a trasparente. */
function creaFascio(): Mesh {
  const ALTEZZA = 230;
  const forma = new CylinderGeometry(26, 26, ALTEZZA, 24, 1, true).translate(0, ALTEZZA / 2, 0);
  const quote = forma.getAttribute('position');
  const colori = Array.from({ length: quote.count }, (_, i) => (quote.getY(i) > 0 ? [0, 0, 0] : [0.16, 0.1, 0.03])).flat();
  forma.setAttribute('color', new Float32BufferAttribute(colori, 3));
  return new Mesh(forma, new MeshBasicMaterial({ vertexColors: true, transparent: true, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }));
}
