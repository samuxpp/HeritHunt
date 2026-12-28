# HeritHunt

Caccia al patrimonio a squadre, ambientata a Bari: una PWA con una mappa 3D della città che sblocca storie, domande e premi
quando il giocatore raggiunge un luogo, e che dopo il primo caricamento funziona senza rete. Progetto per l'esame di *Software Architecture and Pattern Design*.

| Cartella | Contenuto |
| --- | --- |
| `packages/regole` | Regole di gioco condivise da client e server |
| `apps/server` | API NestJS, monolite modulare: Autenticazione, Contenuti, Sync, Squadre |
| `apps/pwa` | App dei giocatori (React, Service Worker, IndexedDB) |
| `apps/backoffice` | Applicazione dei curatori |
| `infrastruttura` | Dockerfile e configurazione di Caddy |
| `docs` | [Pattern](docs/pattern.md), [decisioni](docs/decisioni.md), [guida alla demo](docs/guida-demo.md), [requisiti](docs/requisiti.md), [fonti](docs/fonti.md) |

## Avvio con Docker

Serve solo Docker Desktop (o Docker Engine con Compose).

1. Crea il file di configurazione e sostituisci i tre valori `sostituisci-...`:

   ```powershell
   Copy-Item .env.example .env
   ```

   `POSTGRES_PASSWORD` finisce in un indirizzo: usa solo lettere e numeri. `JWT_SECRET` richiede almeno 32 caratteri,
   `PASSWORD_DEMO` almeno 10. Il file `.env` è escluso da Git.

2. Costruisci e avvia:

   ```powershell
   docker compose up -d --build --wait
   ```

| Indirizzo | Cosa |
| --- | --- |
| <http://localhost:8080/?itinerario=bari-tra-mare-e-pietra> | App dei giocatori, come dopo la scansione del QR code |
| <http://localhost:8080/backoffice/> | Back-office: `curatore@herithunt.local` o `admin@herithunt.local`, con `PASSWORD_DEMO` |
| <http://localhost:8080/api/salute> | Stato del server |

I dati restano nei volumi tra un avvio e l'altro. `docker compose down` ferma tutto; `docker compose down -v` cancella
anche i dati, e l'avvio successivo ricarica quelli dimostrativi. `POSTGRES_PASSWORD` e `PASSWORD_DEMO` valgono solo alla
prima creazione dei dati: per cambiarli dopo serve `down -v`.

### Da un telefono

Geolocalizzazione e Service Worker richiedono HTTPS. Scrivi in `.env` l'indirizzo IP del computer (`INDIRIZZO_LAN`),
riavvia ed estrai il certificato locale creato da Caddy:

```powershell
docker compose cp web:/data/caddy/pki/authorities/local/root.crt caddy-locale.crt
```

Installa il certificato sul telefono come autorità attendibile, collega il telefono alla stessa rete e apri
`https://INDIRIZZO:8443`. Al termine rimuovilo dal telefono.

Con `http://INDIRIZZO:8080` si può provare solo il giro simulato: la posizione vera e il gioco senza rete non funzionano.

## Sviluppo senza ricostruire le immagini

Serve Node 22.12 o successivo. In `.env`, `DATABASE_URL` deve contenere la stessa password di `POSTGRES_PASSWORD`.

```powershell
npm ci
```
```powershell
npm run build:regole
```
```powershell
docker compose up -d db
```

Poi, in tre terminali: `npm run dev:server`, `npm run dev:pwa` (<http://localhost:5173>) e `npm run dev:backoffice`
(<http://localhost:5173/backoffice/>). In questa modalità il Service Worker non è attivo: l'uso offline si prova con la
versione compilata.

## Mappa e percorso simulato

Le tile vettoriali si generano da `contenuti/mappa/bari.json` prima di ogni compilazione. Questi comandi servono solo se cambiano
l'area o le tappe:

| Comando | Risultato |
| --- | --- |
| `node scripts/estrai-mappa.mjs CARTELLA contenuti/mappa/bari.json` | Estrae strade, edifici e mare dai file `.osm` di una cartella |
| `node scripts/genera-tile.mjs` | Crea le tile in `apps/pwa/public/tile` (cancella prima la cartella `bari` per rifarle) |
| `node scripts/genera-traccia.mjs` | Ricalcola la passeggiata simulata tra le tappe |

## Controlli

| Comando | Verifica |
| --- | --- |
| `npm run lint` | Stile del codice |
| `npm run typecheck` | Tipi (dopo `npm run build:regole`) |
| `npm test` | Test unitari e di integrazione, senza servizi esterni |
| `npm run test:e2e` | Scenari S1, S2, S5 e S6, tre formati di schermo e cancellazione dei dati, con l'app avviata |
| `npm run carico` | RNF-12: 500 sincronizzazioni insieme. Crea squadre vere, usalo solo su dati di prova |

Per i test end-to-end con il Chrome già installato:

```powershell
$env:PW_CHANNEL='chrome'; $env:PASSWORD_DEMO='la-password-scelta'; npm run test:e2e
```

La stessa sequenza gira in GitHub Actions a ogni pull request (`.github/workflows/ci.yml`).

## Licenze

I dati della mappa in `contenuti/mappa` sono © OpenStreetMap contributors, licenza ODbL. I modelli 3D
dei monumenti (`apps/pwa/src/presentazione/mappa/monumenti-3d.ts`) sono stati disegnati per il progetto. Caratteri: Cinzel e
Alegreya Sans, licenza OFL.
