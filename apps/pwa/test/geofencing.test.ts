import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUNTI_DEMO } from '../../server/src/dati-demo/itinerario-demo';
import { BusEventi } from '../src/logica/bus-eventi';
import { MotoreGeofencing } from '../src/servizi/motore-geofencing';
import { type IStrategiaLetturaGPS, StrategiaSimulazione } from '../src/servizi/strategie-gps';
import { pacchetto, Registratore } from './supporto';

/** Strategia che restituisce le letture indicate: metri a nord del primo PoI e accuratezza. */
const letture = (...valori: [metri: number, accuratezza: number][]): IStrategiaLetturaGPS => ({
  leggiPosizione: async () => {
    const [metri, accuratezza] = valori.shift()!;
    return { lat: 41.9 + metri / 111_195, lng: 12.47, accuratezza, confermeRichieste: 3 };
  },
});

async function raggiunti(strategia: IStrategiaLetturaGPS, n: number, punti = pacchetto.puntiDiInteresse) {
  const bus = new BusEventi();
  const registratore = new Registratore();
  bus.addObserver(registratore);
  const motore = new MotoreGeofencing(bus, strategia);
  motore.setPunti(punti);
  for (let i = 0; i < n; i++) await motore.rilevaPosizione();
  return registratore.tipo('POI_RAGGIUNTO').map((e) => e.idPoi);
}

describe('MotoreGeofencing', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sblocca solo dopo tre letture consecutive nella geofence, e una volta sola', async () => {
    expect(await raggiunti(letture([5, 10], [6, 10]), 2)).toEqual([]);
    expect(await raggiunti(letture([5, 10], [6, 10], [4, 10], [5, 10], [5, 10]), 5)).toEqual(['p1']);
  });

  it('un rimbalzo del segnale azzera le conferme', async () => {
    expect(await raggiunti(letture([5, 10], [6, 10], [60, 10], [5, 10], [5, 10]), 5)).toEqual([]);
  });

  it('non considera le letture troppo imprecise', async () => {
    expect(await raggiunti(letture([5, 80], [5, 80], [5, 80]), 3)).toEqual([]);
  });

  it('con 30 m di incertezza e due PoI a 40 m non sblocca quello sbagliato (S3)', async () => {
    const vicini = [pacchetto.puntiDiInteresse[0], structuredClone(pacchetto.puntiDiInteresse[1])];
    vicini[1].geofence.lat = 41.9 + 40 / 111_195;
    expect(await raggiunti(letture([5, 30], [24, 30], [4, 30], [6, 30], [3, 30]), 5, vicini)).toEqual(['p1']);
  });

  it('StrategiaSimulazione: il percorso demo raggiunge tutte le tappe nell’ordine previsto', async () => {
    const traccia = JSON.parse(await readFile(new URL('../public/tracce/roma-centro.json', import.meta.url), 'utf8'));
    vi.stubGlobal('fetch', async () => ({ json: async () => traccia }));
    const strategia = new StrategiaSimulazione('/tracce/roma-centro.json', 0);
    expect(await raggiunti(strategia, traccia.letture.length, PUNTI_DEMO)).toEqual(PUNTI_DEMO.map((p) => p.id));
  });
});
