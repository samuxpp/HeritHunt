# Incongruenze nella documentazione e decisioni

## Incongruenze risolte

| # | Nei documenti | Nel codice | Motivo |
| --- | --- | --- | --- |
| 1 | State: il diagramma mostra cinque classi, il testo dice che il codice usa XState | XState, un oggetto per stato, dentro `Missione` con i metodi del diagramma | Il testo descrive il codice, il diagramma il concetto |
| 2 | Sblocco: per S3 basta una lettura entro 20 m *oppure* tre consecutive; il documento sui pattern chiede sempre tre conferme | Sempre tre. Le letture con incertezza oltre 50 m non contano | È la regola più prudente, e con una lettura al secondo costa circa due secondi |
| 3 | Il nucleo Sync ha solo due porte in uscita | Aggiunta `ICatalogoContenuti` | Senza le soluzioni delle domande il server non può ricalcolare |
| 4 | `IRepositoryDati` ha solo cinque operazioni | Aggiunti arrivo, stato della missione, eventi rifiutati, sessione e pacchetti | Servono per riaprire l'app e ritrovare la partita |
| 5 | All'arrivo scriverebbero sia `LogicaDiGioco` sia `CodaEventi` | Scrive solo `CodaEventi`, con `salvaArrivo` | Due scritture separate sono il *dual write* che l'Outbox deve evitare |
| 6 | Un evento duplicato viene solo confermato | Viene confermato e fa ripartire il ricalcolo | Ripara la proiezione se il server si era fermato a metà |
| 7 | «Punteggi non manipolabili dal client», ma le domande funzionano offline | Le soluzioni sono nel pacchetto; i punti li decide il server | RNF-10 protegge i punti, non la segretezza delle risposte |
| 8 | Strati del client: ogni strato usa solo quello sotto, ma `LogicaDiGioco` usa il Repository | Stratificazione rilassata, con dipendenza dall'interfaccia | È ciò che mostrano i diagrammi di classe |
| 9 | I contenuti risultano sia in Cache Storage sia in IndexedDB | Il Service Worker conserva i file, l'app importa il pacchetto in IndexedDB | File e dati interrogabili hanno usi diversi |
| 10 | Stale-While-Revalidate mostra la versione nuova solo alla seconda apertura, S6 la vuole alla sincronizzazione successiva | Il server comunica la versione; se è più recente l'app la scarica saltando la cache | Rispetta entrambi |
| 11 | Le geofence le configura l'amministratore (1.2), altrove i curatori | Possono entrambi | Il curatore conosce i luoghi |
| 12 | Solo i flussi 1 e 3 richiederebbero la rete, ma anche il 4 (classifica) la usa | Senza rete resta visibile l'ultima classifica ricevuta | |
| 13 | Nei diagrammi la realizzazione di un'interfaccia è etichettata «Extends» | `implements` | In UML è una realizzazione, non una generalizzazione |
| 14 | *Literature review*, figura 3.1: la didascalia non corrisponde all'immagine | Nessun effetto sul codice | Da correggere nel documento |

## Altre decisioni

- **Punteggio.** I documenti non danno valori: 10 punti per il primo arrivo della squadra in un PoI, più i punti di ogni
  domanda (25) per la prima risposta corretta. Ogni giocatore ha una sola risposta per domanda, valida solo se era arrivato sul
  posto. In totale sono 1185 punti.
- **Punti dei singoli.** Punteggio, badge e classifica restano di squadra, come nei documenti. In più la schermata Squadra mostra
  quanti punti ha portato ciascuno: il punto va a chi lo ha ottenuto per primo secondo l'orario dell'evento, quindi la somma
  dei contributi è il punteggio della squadra. I nickname li ricevono solo i compagni, con il loro token.
- **Sblocco individuale.** Due compagni offline non possono sapere l'uno dell'altro: ognuno sblocca le proprie missioni e la
  squadra si ricompone sul server.
- **Senza permesso di posizione** si consultano mappa, tappe e descrizioni; storia e domande restano la ricompensa dell'arrivo.
- **Mappa.** Tile vettoriali generate da un estratto di OpenStreetMap, circa 2 MB, dal porto alla stazione. Scaricare in blocco
  quelle di openstreetmap.org per l'uso offline non è ammesso dalle loro regole. I nuovi itinerari usano la stessa area di Bari.
- **Giro simulato.** Il pulsante resta sempre in alto perché serve a provare il gioco lontano da Bari. I punti ottenuti così sono
  veri per il server, che non distingue le due posizioni: per una gara si toglie compilando con `VITE_SIMULAZIONE=false`.
- **Città che si illumina.** Gli edifici partono in toni freddi e prendono il colore della pietra entro 170 metri da ogni tappa
  raggiunta: mostra quanto si è esplorato senza coprire la mappa.
- **Monumenti.** I modelli semplificano gli edifici veri e sono ingranditi nella vista d'insieme, per restare riconoscibili. La
  geofence è il cerchio disegnato a terra: può trovarsi davanti al monumento, dove si arriva davvero a piedi.
- **Premi.** Sei gradi a punti, un sigillo per tappa (d'oro con tutte le domande risolte, di bronzo altrimenti) e sei badge.
  Premiano conoscenza, accuratezza e collaborazione, come chiede il paragrafo 1.3.2: nessuno dipende dalla velocità.
- **Itinerario di Roma.** Era nel formato con una sola domanda. La migrazione `002` lo segna come ritirato: non è più giocabile,
  ma squadre ed eventi restano nel database.
- **GDPR.** Il nickname è l'unico dato personale. Il giocatore può cancellarlo dall'app; nel registro eventi restano solo
  identificatori casuali, quindi la cancellazione non altera il punteggio della squadra né il registro di sola aggiunta.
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
- Senza WebGL la mappa non si disegna: l'app lo dice e si gioca dall'elenco delle tappe.
- La gestione degli «eventi» da parte dell'amministratore è citata ma non descritta nei documenti, quindi non c'è.
- Da misurare sul campo: sblocchi corretti (RNF-02), batteria (RNF-05), tempi su telefoni economici e 4G (RNF-06, 07 e
  08), Safari su iOS (RNF-04), conformità WCAG completa (RNF-08).
