# Incongruenze nella documentazione e decisioni

## Incongruenze risolte

| # | Nei documenti | Nel codice | Motivo |
| --- | --- | --- | --- |
| 1 | State: il diagramma mostra cinque classi, il testo dice che il codice usa XState | XState, un oggetto per stato, dentro `Missione` con i metodi del diagramma | Il testo descrive il codice, il diagramma il concetto |
| 2 | Sblocco: per S3 basta una lettura entro 20 m *oppure* tre consecutive; il documento sui pattern chiede sempre tre conferme | Sempre tre. Le letture con incertezza oltre 50 m non contano | È la regola più prudente, e con una lettura al secondo costa circa due secondi |
| 3 | Il nucleo Sync ha solo due porte in uscita | Aggiunta `ICatalogoContenuti` | Senza le soluzioni dei quiz il server non può ricalcolare |
| 4 | `IRepositoryDati` ha solo cinque operazioni | Aggiunti arrivo, stato della missione, eventi rifiutati, sessione e pacchetti | Servono per riaprire l'app e ritrovare la partita |
| 5 | All'arrivo scriverebbero sia `LogicaDiGioco` sia `CodaEventi` | Scrive solo `CodaEventi`, con `salvaArrivo` | Due scritture separate sono il *dual write* che l'Outbox deve evitare |
| 6 | Un evento duplicato viene solo confermato | Viene confermato e fa ripartire il ricalcolo | Ripara la proiezione se il server si era fermato a metà |
| 7 | «Punteggi non manipolabili dal client», ma il quiz funziona offline | Le soluzioni sono nel pacchetto; i punti li decide il server | RNF-10 protegge i punti, non la segretezza delle risposte |
| 8 | Strati del client: ogni strato usa solo quello sotto, ma `LogicaDiGioco` usa il Repository | Stratificazione rilassata, con dipendenza dall'interfaccia | È ciò che mostrano i diagrammi di classe |
| 9 | I contenuti risultano sia in Cache Storage sia in IndexedDB | Il Service Worker conserva i file, l'app importa il pacchetto in IndexedDB | File e dati interrogabili hanno usi diversi |
| 10 | Stale-While-Revalidate mostra la versione nuova solo alla seconda apertura, S6 la vuole alla sincronizzazione successiva | Il server comunica la versione; se è più recente l'app la scarica saltando la cache | Rispetta entrambi |
| 11 | Le geofence le configura l'amministratore (1.2), altrove i curatori | Possono entrambi | Il curatore conosce i luoghi |
| 12 | Solo i flussi 1 e 3 richiederebbero la rete, ma anche il 4 (classifica) la usa | Senza rete resta visibile l'ultima classifica ricevuta | |
| 13 | Nei diagrammi la realizzazione di un'interfaccia è etichettata «Extends» | `implements` | In UML è una realizzazione, non una generalizzazione |
| 14 | *Literature review*, figura 3.1: la didascalia non corrisponde all'immagine | Nessun effetto sul codice | Da correggere nel documento |

## Altre decisioni

- **Punteggio.** I documenti non danno valori: 10 punti per il primo arrivo della squadra in un PoI, più i punti del quiz
  per la prima risposta corretta. Ogni giocatore ha una sola risposta per PoI, valida solo se era arrivato sul posto.
- **Sblocco individuale.** Due compagni offline non possono sapere l'uno dell'altro: ognuno sblocca le proprie missioni e la
  squadra si ricompone sul server.
- **Senza permesso di posizione** si consultano mappa, tappe e descrizioni; storia e quiz restano la ricompensa dell'arrivo.
- **Mappa.** Tile SVG generate da un estratto di OpenStreetMap, circa 2 MB. Scaricare in blocco quelle di
  openstreetmap.org per l'uso offline non è ammesso dalle loro regole. I nuovi itinerari usano la stessa area di Roma.
- **CDN.** In locale la simula Caddy, che serve gli stessi file statici con le stesse intestazioni di cache.
- **Sincronizzazione periodica.** Con l'app aperta parte anche ogni 10 minuti, così un contenuto pubblicato arriva entro i
  15 di RNF-11 anche a chi non gioca eventi.
- **Pacchetti in memoria.** Il server tiene in memoria l'ultimo pacchetto pubblicato, perché serve a ogni sincronizzazione, e
  lo rilegge dopo una pubblicazione. Vale per una sola istanza del server: con più istanze servirebbe un avviso tra loro.
- **Classifica.** Contiene le prime 50 posizioni più la propria squadra. Così la risposta a ogni sincronizzazione non cresce
  con il numero di squadre, e il server regge meglio i picchi (RNF-12).
- **iOS** non offre Background Sync: l'invio avviene con l'app aperta, come previsto dai documenti.

## Limiti noti

- Un telefono può falsificare il GPS. Il server controlla identità, orari e PoI, non la presenza reale sul posto.
- La gestione degli «eventi» da parte dell'amministratore è citata ma non descritta nei documenti, quindi non c'è.
- Da misurare sul campo: sblocchi corretti (RNF-02), batteria (RNF-05), tempi su telefoni economici e 4G (RNF-06, 07 e
  08), Safari su iOS (RNF-04), conformità WCAG completa (RNF-08).
