import type { ModelloMonumento } from '@herithunt/regole';
import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Come appare un monumento: smorzato finché il luogo è bloccato, d'oro o di bronzo nei sigilli. */
export type Aspetto = 'pieno' | 'spento' | 'oro' | 'bronzo';

const COLORI = {
  pietra: '#e6d6b4', pietraScura: '#bfa983', rosso: '#b8402f', tetto: '#a65c3b', rame: '#6f9a8d',
  buio: '#2b2622', bianco: '#f4ecdb', oro: '#d9a441', legno: '#7a5233', acqua: '#3d8fa3', blu: '#2f6690',
};
type Materiale = keyof typeof COLORI;

const TINTA: Record<Exclude<Aspetto, 'pieno'>, { colore: string; forza: number }> = {
  spento: { colore: '#5f7476', forza: 0.42 },
  oro: { colore: '#e0a83a', forza: 0.9 },
  bronzo: { colore: '#a9764a', forza: 0.9 },
};

/**
 * Compone un modello con poche forme semplici, in metri: x verso destra, y in alto, z verso chi guarda la facciata.
 * Tutte le forme dello stesso materiale diventano una sola mesh, così la mappa resta fluida anche sui telefoni.
 */
class Cantiere {
  private readonly forme = new Map<Materiale, BufferGeometry[]>();

  private metti(materiale: Materiale, forma: BufferGeometry, x: number, y: number, z: number) {
    this.forme.set(materiale, [...(this.forme.get(materiale) ?? []), forma.toNonIndexed().translate(x, y, z)]);
    return this;
  }

  /** Le coordinate indicano il centro della base. */
  blocco(m: Materiale, larghezza: number, altezza: number, profondita: number, x = 0, y = 0, z = 0) {
    return this.metti(m, new BoxGeometry(larghezza, altezza, profondita), x, y + altezza / 2, z);
  }

  cilindro(m: Materiale, raggio: number, altezza: number, x = 0, y = 0, z = 0, raggioInAlto = raggio, lati = 12) {
    return this.metti(m, new CylinderGeometry(raggioInAlto, raggio, altezza, lati), x, y + altezza / 2, z);
  }

  /** Piramide a base quadrata: tetti di torri e campanili. */
  guglia(m: Materiale, lato: number, altezza: number, x = 0, y = 0, z = 0) {
    return this.metti(m, new ConeGeometry(lato / Math.SQRT2, altezza, 4).rotateY(Math.PI / 4), x, y + altezza / 2, z);
  }

  /** Tetto a due falde (o frontone, se poco profondo) con il colmo perpendicolare alla facciata; «traverso» lo rende parallelo. */
  falde(m: Materiale, larghezza: number, altezza: number, profondita: number, x = 0, y = 0, z = 0, traverso = false) {
    // Il triangolo equilatero inscritto nel cerchio unitario va da -0,5 a 1 in altezza ed è largo √3.
    const prisma = new CylinderGeometry(1, 1, profondita, 3).rotateY(Math.PI).rotateX(Math.PI / 2)
      .translate(0, 0.5, 0).scale(larghezza / Math.sqrt(3), altezza / 1.5, 1);
    return this.metti(m, traverso ? prisma.rotateY(Math.PI / 2) : prisma, x, y, z);
  }

  cupola(m: Materiale, raggio: number, x = 0, y = 0, z = 0, schiacciata = 1) {
    return this.metti(m, new SphereGeometry(raggio, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, schiacciata, 1), x, y, z);
  }

  /** Portale o finestra ad arco sulla facciata. */
  arco(m: Materiale, larghezza: number, altezza: number, x = 0, y = 0, z = 0, spessore = 0.8) {
    const raggio = larghezza / 2;
    this.blocco(m, larghezza, altezza - raggio, spessore, x, y, z);
    return this.metti(m, new CylinderGeometry(raggio, raggio, spessore, 14).rotateX(Math.PI / 2), x, y + altezza - raggio, z);
  }

  anello(m: Materiale, raggio: number, spessore: number, x = 0, y = 0, z = 0) {
    return this.metti(m, new TorusGeometry(raggio, spessore, 6, 20), x, y, z);
  }

  disco(m: Materiale, raggio: number, x = 0, y = 0, z = 0) {
    return this.metti(m, new CylinderGeometry(raggio, raggio, 0.8, 20).rotateX(Math.PI / 2), x, y, z);
  }

  /** Griglia di finestre su una facciata; con «sulFianco» si dispongono lungo la profondità. */
  finestre(m: Materiale, quante: number, piani: number, area: { larghezza: number; altezza: number; x?: number; y: number; z?: number; sulFianco?: boolean }) {
    const { larghezza, altezza, x = 0, y, z = 0, sulFianco = false } = area;
    const [passo, passoAlto] = [larghezza / quante, altezza / piani];
    for (let i = 0; i < quante; i++) {
      for (let p = 0; p < piani; p++) {
        const scarto = (i - (quante - 1) / 2) * passo;
        const [l, a] = [passo * 0.4, passoAlto * 0.55];
        this.blocco(m, sulFianco ? 0.6 : l, a, sulFianco ? l : 0.6, sulFianco ? x : x + scarto, y + p * passoAlto + (passoAlto - a) / 2, sulFianco ? z + scarto : z);
      }
    }
    return this;
  }

  /** Merli lungo il bordo di un rettangolo. */
  merli(m: Materiale, larghezza: number, profondita: number, x: number, y: number, z: number, passo = 6) {
    for (let d = -larghezza / 2 + 1.5; d <= larghezza / 2; d += passo) {
      for (const lato of [-1, 1]) this.blocco(m, passo / 2, 2.6, 2, x + d, y, z + (lato * profondita) / 2);
    }
    for (let d = -profondita / 2 + 1.5; d <= profondita / 2; d += passo) {
      for (const lato of [-1, 1]) this.blocco(m, 2, 2.6, passo / 2, x + (lato * larghezza) / 2, y, z + d);
    }
    return this;
  }

  consegna(aspetto: Aspetto): Group {
    const gruppo = new Group();
    for (const [materiale, forme] of this.forme) {
      const colore = new Color(COLORI[materiale]);
      if (aspetto !== 'pieno') colore.lerp(new Color(TINTA[aspetto].colore), TINTA[aspetto].forza);
      gruppo.add(new Mesh(mergeGeometries(forme), new MeshLambertMaterial({ color: colore, flatShading: true })));
    }
    return gruppo;
  }
}

// Ogni funzione semplifica un edificio vero: contano la sagoma e i particolari che lo fanno riconoscere.
const PROGETTI: Record<ModelloMonumento, (c: Cantiere) => void> = {
  castello(c) {
    c.blocco('pietraScura', 112, 9, 104).merli('pietraScura', 112, 104, 0, 9, 0, 8);
    for (const [x, z] of [[-56, -52], [56, -52], [-56, 52], [56, 52]]) c.cilindro('pietraScura', 17, 11, x, 0, z, 13, 5);
    c.blocco('pietra', 66, 20, 60).merli('pietra', 66, 60, 0, 20, 0, 7).blocco('buio', 34, 0.6, 28, 0, 20, 0);
    for (const [x, z, h] of [[-33, -30, 32], [33, -30, 36], [-33, 30, 36], [33, 30, 30]]) {
      c.blocco('pietra', 17, h, 17, x, 0, z).merli('pietra', 17, 17, x, h, z, 5);
      c.arco('buio', 3, 7, x, h - 12, z + 8.6);
    }
    c.arco('buio', 9, 13, 0, 9, 30.2).arco('buio', 9, 8, 0, 0, 52.2).blocco('legno', 9, 1, 20, 0, 0, 61);
  },
  arco(c) {
    c.blocco('pietra', 22, 30, 30, -22, 0, -6).blocco('bianco', 22, 24, 30, 22, 0, -6);
    c.falde('tetto', 24, 6, 32, -22, 30, -6).blocco('pietraScura', 23, 1.5, 31, 22, 24, -6);
    c.blocco('pietra', 24, 8, 12, 0, 16, -6).anello('pietraScura', 11, 1.5, 0, 9, 0.4).finestre('buio', 2, 1, { larghezza: 14, altezza: 6, y: 17, z: 0.2 });
    c.finestre('buio', 2, 2, { larghezza: 18, altezza: 18, x: -22, y: 10, z: 9.2 }).finestre('buio', 2, 1, { larghezza: 18, altezza: 9, x: 22, y: 12, z: 9.2 });
    c.arco('buio', 6, 9, -22, 0, 9.4).arco('buio', 6, 9, 22, 0, 9.4);
    // Il tavolo con le orecchiette ad asciugare
    c.blocco('legno', 26, 1.2, 12, 0, 6, 20);
    for (const [x, z] of [[-11, 16], [11, 16], [-11, 24], [11, 24]]) c.blocco('legno', 1.4, 6, 1.4, x, 0, z);
    for (let i = 0; i < 15; i++) c.cupola('oro', 1.5, -9 + (i % 5) * 4.5, 7.2, 16.5 + Math.floor(i / 5) * 3.5, 0.7);
  },
  cattedrale(c) {
    c.blocco('pietra', 22, 26, 62, 0, 0, 0).falde('tetto', 24, 8, 63, 0, 26, 0);
    c.blocco('pietra', 42, 14, 56, 0, 0, 2).blocco('tetto', 42, 1, 56, 0, 14, 2);
    c.blocco('pietra', 48, 26, 15, 0, 0, -22).falde('pietra', 22, 8, 1.6, 0, 26, 31);
    c.disco('buio', 5.4, 0, 21, 31.6).anello('oro', 5.6, 0.9, 0, 21, 31.8).anello('pietraScura', 2.6, 0.5, 0, 21, 32);
    c.arco('buio', 6, 11, 0, 0, 31.6).arco('buio', 4.5, 8, -14, 0, 30.2).arco('buio', 4.5, 8, 14, 0, 30.2);
    c.finestre('buio', 7, 1, { larghezza: 44, altezza: 7, x: 11.2, y: 17, z: 4, sulFianco: true });
    c.finestre('buio', 7, 1, { larghezza: 44, altezza: 7, x: -11.2, y: 17, z: 4, sulFianco: true });
    c.cilindro('pietra', 10, 9, 0, 26, -22, 10, 8).cupola('tetto', 10.5, 0, 35, -22, 0.65);
    c.blocco('pietra', 11, 54, 11, 20, 0, -34).blocco('pietraScura', 12.5, 1.6, 12.5, 20, 40, -34).guglia('pietraScura', 12, 14, 20, 54, -34);
    for (const y of [22, 31, 44]) c.arco('buio', 4, 6, 20, y, -28.3);
  },
  basilica(c) {
    c.blocco('pietra', 20, 30, 66).falde('tetto', 22, 8, 67, 0, 30, 0).falde('pietra', 20, 8, 1.6, 0, 30, 33);
    c.blocco('pietra', 44, 16, 60).blocco('tetto', 44, 1, 60, 0, 16, 0);
    c.blocco('pietra', 50, 30, 15, 0, 0, -24).falde('tetto', 16, 6, 51, 0, 30, -24, true);
    // Le due torri mozze ai lati della facciata
    c.blocco('pietra', 11, 31, 12, -26, 0, 28).blocco('pietraScura', 12, 1.4, 13, -26, 31, 28);
    c.blocco('pietra', 11, 26, 12, 26, 0, 28).blocco('pietraScura', 12, 1.4, 13, 26, 26, 28);
    c.arco('buio', 7, 12, 0, 0, 33.4).arco('buio', 4.5, 8, -14, 0, 30.4).arco('buio', 4.5, 8, 14, 0, 30.4);
    c.blocco('bianco', 1.4, 9, 1.4, -5, 0, 36).blocco('bianco', 1.4, 9, 1.4, 5, 0, 36).falde('bianco', 13, 4, 5, 0, 9, 35);
    c.disco('buio', 2.4, 0, 31, 33.6).finestre('buio', 3, 1, { larghezza: 16, altezza: 8, y: 18, z: 33.2 });
    for (let i = 0; i < 5; i++) {
      for (const lato of [-1, 1]) c.blocco('buio', 0.8, 10, 7, lato * 22.2, 1, 18 - i * 9);
    }
    c.finestre('buio', 7, 1, { larghezza: 40, altezza: 7, x: 10.2, y: 20, z: 4, sulFianco: true });
    c.finestre('buio', 7, 1, { larghezza: 40, altezza: 7, x: -10.2, y: 20, z: 4, sulFianco: true });
  },
  colonna(c) {
    for (let i = 0; i < 4; i++) c.cilindro('pietraScura', 21 - i * 3.6, 2.4, 0, i * 2.4, 0, 21 - i * 3.6, 8);
    c.cilindro('bianco', 4, 38, 0, 9.6, 0, 3.4).blocco('pietra', 10, 3, 10, 0, 47.6, 0).cupola('pietra', 4, 0, 50.6, 0);
    // Il leone accovacciato
    c.blocco('pietra', 9, 8, 18, 0, 9.6, 12).cilindro('pietraScura', 7, 9, 0, 13, 21, 5.5, 9).blocco('pietra', 7, 7, 7, 0, 15, 25);
    c.blocco('buio', 4, 1.4, 1, 0, 16.4, 28.6).blocco('pietra', 3, 3, 9, -4.5, 9.6, 26).blocco('pietra', 3, 3, 9, 4.5, 9.6, 26);
  },
  fortino(c) {
    c.cilindro('pietraScura', 38, 16, 0, 0, 0, 32, 6).cilindro('pietra', 33, 2, 0, 16, 0, 33, 6);
    for (let i = 0; i < 12; i++) {
      const angolo = (i / 12) * Math.PI * 2;
      c.blocco('pietra', 6, 4, 6, Math.sin(angolo) * 28, 18, Math.cos(angolo) * 28);
    }
    c.blocco('bianco', 16, 11, 22, 0, 18, -4).falde('tetto', 18, 6, 23, 0, 29, -4).arco('buio', 5, 8, 0, 18, 7.3);
    c.blocco('bianco', 5, 8, 2.4, 0, 33, 6).arco('buio', 2.4, 4.5, 0, 35, 7.3).guglia('tetto', 5, 3, 0, 41, 6);
    c.arco('buio', 8, 10, 0, 0, 31.5, 2);
  },
  'teatro-sul-mare'(c) {
    for (let x = -18; x <= 18; x += 9) for (let z = -36; z <= 36; z += 12) c.cilindro('pietraScura', 1.5, 7, x, -3, z, 1.5, 6);
    c.blocco('pietraScura', 46, 2.4, 84, 0, 4, 0);
    c.blocco('rosso', 40, 20, 62, 0, 6.4, -6);
    c.falde('rame', 38, 9, 60, 0, 26.4, -7);
    c.blocco('rosso', 46, 26, 12, 0, 6.4, 28).blocco('bianco', 47, 1.6, 13, 0, 32, 28);
    c.arco('buio', 15, 17, 0, 9, 34.2).arco('bianco', 17.6, 19, 0, 8.4, 33.9);
    c.blocco('bianco', 1, 15, 1, -3.6, 9, 34.8).blocco('bianco', 1, 15, 1, 3.6, 9, 34.8);
    for (const x of [-18.5, 18.5]) {
      c.blocco('rosso', 11, 36, 12, x, 6.4, 29).blocco('bianco', 12, 1.6, 13, x, 42, 29).cupola('bianco', 5.6, x, 43.6, 29, 1.2).guglia('oro', 1.4, 5, x, 50, 29);
      c.arco('buio', 4, 9, x, 28, 35.2).arco('buio', 4, 9, x, 12, 35.2);
    }
    for (const x of [-20.3, 20.3]) c.finestre('buio', 7, 1, { larghezza: 56, altezza: 14, x, y: 10, z: -8, sulFianco: true });
  },
  barche(c) {
    c.blocco('legno', 64, 1.6, 16, 0, 3, -20);
    for (let x = -28; x <= 28; x += 14) c.cilindro('legno', 1.3, 8, x, -3, -13, 1.3, 6);
    for (const [x, z, colore, vela] of [[-20, 8, 'rosso', 26], [4, 16, 'blu', 0], [26, 6, 'bianco', 22]] as const) {
      c.blocco(colore, 10, 5, 24, x, 0, z).cilindro(colore, 5, 5, x, 0, z + 12, 5, 3).blocco('legno', 8, 0.8, 22, x, 4.6, z).blocco('oro', 10.4, 1, 24.4, x, 3.4, z);
      if (vela) c.cilindro('legno', 0.7, vela, x, 5, z, 0.5, 6).falde('bianco', 13, vela - 7, 0.6, x, 9, z);
      else c.blocco('bianco', 6, 6, 7, x, 5, z - 5).blocco('buio', 5, 2.4, 0.6, x, 8, z - 1.4);
    }
    // Le cassette del pescato
    for (const [x, colore] of [[-22, 'acqua'], [-12, 'rosso'], [8, 'acqua'], [18, 'oro']] as const) c.blocco('legno', 7, 2.4, 6, x, 4.6, -20).blocco(colore, 6, 1, 5, x, 6.6, -20);
  },
  teatro(c) {
    c.blocco('rosso', 58, 22, 80).blocco('bianco', 60, 1.6, 82, 0, 22, 0).blocco('rosso', 34, 14, 26, 0, 22, -24).blocco('bianco', 36, 1.4, 28, 0, 36, -24);
    c.cilindro('bianco', 20, 7, 0, 23.6, 8, 20, 16).cupola('rame', 21, 0, 30.6, 8, 0.8).cilindro('bianco', 3, 5, 0, 46.5, 8, 3, 8).cupola('rame', 3.4, 0, 51.5, 8);
    // Il corpo centrale con la loggia
    c.blocco('rosso', 32, 27, 6, 0, 0, 41).falde('bianco', 34, 8, 6, 0, 27, 42).blocco('bianco', 34, 1.6, 8, 0, 11, 42);
    for (let x = -13; x <= 13; x += 5.2) c.cilindro('bianco', 1, 13, x, 12.6, 45, 0.9, 8);
    for (const x of [-9, 0, 9]) c.arco('buio', 5.5, 9, x, 0, 44.4).arco('buio', 4, 9, x, 13.5, 44.2);
    for (const x of [-22, 22]) c.finestre('buio', 2, 2, { larghezza: 12, altezza: 19, x, y: 2, z: 40.2 });
    for (const x of [-29.2, 29.2]) c.finestre('buio', 9, 2, { larghezza: 74, altezza: 19, x, y: 2, sulFianco: true });
  },
  acquedotto(c) {
    c.blocco('pietraScura', 46, 9, 58).blocco('pietra', 44, 20, 56, 0, 9, 0).blocco('bianco', 47, 2, 59, 0, 29, 0).blocco('pietraScura', 30, 5, 40, 0, 31, 0);
    for (const x of [-15, 0, 15]) c.arco('buio', 7, 8, x, 0, 29.2);
    c.finestre('buio', 5, 2, { larghezza: 40, altezza: 18, y: 10, z: 28.2 });
    for (const x of [-22.2, 22.2]) c.finestre('buio', 7, 2, { larghezza: 52, altezza: 18, x, y: 10, sulFianco: true });
    // La fontana: tre vasche e il getto
    c.cilindro('bianco', 13, 2.4, 0, 0, 46, 13, 16).cilindro('acqua', 11.6, 0.4, 0, 2.4, 46, 11.6, 16);
    c.cilindro('bianco', 1.8, 8, 0, 2.4, 46).cilindro('bianco', 2, 2, 0, 10, 46, 6, 14).cilindro('acqua', 5.2, 0.4, 0, 12, 46).guglia('acqua', 2.4, 9, 0, 12.2, 46);
  },
  ateneo(c) {
    // Quattro ali intorno al cortile
    for (const z of [-30, 30]) c.blocco('pietra', 116, 22, 16, 0, 0, z);
    for (const x of [-50, 0, 50]) c.blocco('pietra', 16, 22, 60, x, 0, 0);
    c.blocco('tetto', 118, 1.6, 18, 0, 22, 30).blocco('tetto', 118, 1.6, 18, 0, 22, -30);
    for (const x of [-50, 0, 50]) c.blocco('tetto', 17, 1.5, 46, x, 22, 0);
    c.finestre('buio', 15, 2, { larghezza: 112, altezza: 20, y: 1, z: 38.2 });
    for (const x of [-58.2, 58.2]) c.finestre('buio', 8, 2, { larghezza: 70, altezza: 20, x, y: 1, sulFianco: true });
    c.blocco('bianco', 32, 27, 8, 0, 0, 37).falde('bianco', 34, 8, 8, 0, 27, 37.5).disco('oro', 2.6, 0, 30.4, 41.6);
    for (let x = -13; x <= 13; x += 6.5) c.cilindro('pietraScura', 1.1, 14, x, 12, 42, 1, 8);
    for (const x of [-9.5, 0, 9.5]) c.arco('buio', 5, 9, x, 0, 41.2).arco('buio', 3.6, 8, x, 14, 41);
  },
  generico(c) {
    for (let i = 0; i < 3; i++) c.blocco('pietraScura', 34 - i * 7, 3, 34 - i * 7, 0, i * 3, 0);
    c.cilindro('pietra', 6, 34, 0, 9, 0, 3.6, 4).guglia('oro', 5.4, 7, 0, 43, 0);
  },
};

export function creaMonumento(modello: ModelloMonumento, aspetto: Aspetto = 'pieno'): Group {
  const cantiere = new Cantiere();
  PROGETTI[modello](cantiere);
  return cantiere.consegna(aspetto);
}
