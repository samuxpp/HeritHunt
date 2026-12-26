# Come sono applicati i pattern

I nomi di classi e interfacce sono quelli dei diagrammi. Percorsi relativi a `apps/pwa/src` (client) e `apps/server/src`
(server).

| Pattern | Dove | Problema risolto | Test che lo dimostra |
| --- | --- | --- | --- |
| Transactional Outbox | `persistenza/repository-indexeddb.ts`: `salvaRisposta`, `salvaArrivo` | Progresso ed evento da inviare si salvano insieme o per niente | `repository.test.ts`: se l'evento non si accoda, nemmeno la risposta è salvata |
| Retry con backoff e jitter | `servizi/gestore-sync.ts`: `calcolaAttesa`, `esegui` | Rete instabile, e molti telefoni che riprovano insieme | `logica.test.ts`: attese crescenti e ripartenza immediata |
| State | `logica/missione.ts` | Operazioni ammesse solo in certe fasi, senza `if` sparsi | `logica.test.ts`: cinque stati in ordine, operazioni non ammesse ignorate, si resta *in corso* fino all'ultima domanda |
| Strategy | `servizi/strategie-gps.ts`, scelta in `servizi/servizio-posizione.ts` | Precisione contro consumo; posizione simulata nei test | `geofencing.test.ts`: percorso simulato completo |
| Repository | `persistenza/repository-dati.ts` e le sue due implementazioni | La logica non conosce IndexedDB | `repository.test.ts`: la stessa suite gira su entrambe |
| Observer | `logica/bus-eventi.ts` | Il motore di geofencing non conosce chi reagisce all'arrivo | `logica.test.ts`: l'errore di un osservatore non blocca gli altri |
| Ports and Adapters | `sync/dominio` (nucleo e porte), `sync/adattatori` | Regole di sincronizzazione provabili senza HTTP né database | `nucleo-dominio-sync.test.ts` usa l'adattatore in memoria |
| Idempotent Receiver | `sync/dominio/nucleo-dominio-sync.ts`, chiave primaria di `registro_eventi` | La consegna «almeno una volta» produce duplicati | Un duplicato è confermato ma contato una volta |
| Event Sourcing (solo eventi di gioco) | tabella `registro_eventi`, di sola aggiunta grazie a un trigger | Punteggi verificabili e ricostruibili | Ricalcolo dopo la correzione di una domanda |
| CQRS | scrittura su `registro_eventi`, lettura da `proiezione_classifiche` | Classifica veloce senza rileggere lo storico | Un ricalcolo più vecchio non sovrascrive uno più recente |
| Cache-First | `sw.ts`: codice dell'app e tile | Avvio e mappa senza rete | End-to-end S1 |
| Stale-While-Revalidate | `sw.ts`: storie, domande e immagini | Contenuti subito disponibili e aggiornati in background | End-to-end S6 |

## Un evento, dall'arrivo alla classifica

1. `StrategiaAvvicinamento` legge il GPS; `MotoreGeofencing` conta tre letture consecutive nella geofence e pubblica
   `POI_RAGGIUNTO` sul bus. Le coordinate non escono dal telefono.
2. `LogicaDiGioco` fa passare la missione da *bloccata* a *disponibile*; `CodaEventi` salva arrivo ed evento in una sola
   transazione.
3. Il giocatore risponde a una domanda: `salvaRisposta` scrive risposta, stato ed evento con un UUID nella stessa transazione. Il
   punteggio mostrato è provvisorio, calcolato con la stessa libreria `RegoleDiGioco` del server.
4. `GestoreSync` invia gli eventi. Se fallisce riprova dopo 2, 4, 8… secondi, fino a 5 minuti, con jitter.
5. `RestSyncAdapter` controlla il formato; `NucleoDominioSync` salva l'evento se l'UUID è nuovo, rilegge lo storico della
   squadra, ricalcola e aggiorna la proiezione.
6. La risposta porta eventi confermati, classifica e versione dei contenuti. Solo ora il client segna gli eventi come
   confermati e la missione diventa *sincronizzata*.

## Domande probabili all'orale

- **Perché due risposte offline della stessa squadra non raddoppiano i punti?** Il server non somma: ricalcola tutto lo
  storico con una regola che considera solo la prima risposta corretta per ogni domanda. L'ordine di arrivo non conta.
- **Perché l'UUID lo crea il client?** Deve esistere prima dell'invio: se la risposta del server si perde, il secondo invio
  porta lo stesso UUID ed è riconosciuto come duplicato.
- **Che cosa succede se il server si ferma tra il registro e la proiezione?** Il client non riceve conferma e rinvia. Il
  duplicato fa ripartire il ricalcolo, che ripara la proiezione.
- **Perché non CRDT o last-write-wins?** Gli eventi si aggiungono e non si modificano, quindi non ci sono conflitti da
  fondere: basta una regola deterministica sullo storico.
- **XState è ancora il pattern State?** Sì: ogni stato è un oggetto che dichiara le proprie transizioni, e `Missione`
  delega allo stato corrente. La libreria sostituisce le cinque classi del diagramma.
- **Perché più domande per tappa non hanno richiesto nuovi stati?** La missione resta *in corso* finché manca una risposta: una
  condizione sulla transizione (*guard*) la fa passare a *completata* solo con l'ultima. Il diagramma degli stati non cambia.
- **Chi assegna i premi?** I badge ufficiali li calcola il server dallo storico. Gradi, sigilli e i badge che dipendono solo da
  ciò che il telefono sa già compaiono subito, anche senza rete (`logica/premi.ts`); gli altri arrivano con la sincronizzazione.
- **Come si disegna la mappa 3D senza rete?** MapLibre legge tile vettoriali proprie, salvate da Cache-First. I monumenti sono
  modelli fatti di forme semplici, disegnati con three.js nello stesso contesto WebGL: non ci sono file 3D da scaricare.
- **Perché un monolite modulare e non microservizi?** Un gruppo piccolo e un carico moderato non giustificano il costo
  operativo. I confini tra moduli permettono di estrarne uno in futuro.
- **Che cosa impedisce di barare?** Il client non può dichiarare punti: il server accetta solo eventi e li ricalcola.
  Restano possibili un GPS falsificato e la lettura delle soluzioni sul telefono (si veda `decisioni.md`).
