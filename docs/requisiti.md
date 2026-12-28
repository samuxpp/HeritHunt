# Requisiti: che cosa è fatto e che cosa va ancora misurato

**Verificato** significa provato da un test automatico o da una misura ripetibile. **Da misurare** significa che il codice c'è, ma la
soglia si può controllare solo con telefoni veri o sul posto.

## Requisiti non funzionali

| ID | Requisito | Stato | Prova |
| --- | --- | --- | --- |
| RNF-01 | Ciclo di gioco completo senza rete | Verificato | End-to-end S1: apertura, sblocco, domande, premi e riapertura in assenza di rete |
| RNF-02 | Almeno il 95% di sblocchi corretti | Da misurare sul campo | Raggio minimo di 20 m imposto dal server, tre letture consecutive; `geofencing.test.ts` percorre le 11 tappe simulate |
| RNF-03 | Nessuna risposta persa o contata due volte | Verificato | End-to-end S2, `repository.test.ts`, `nucleo-dominio-sync.test.ts` |
| RNF-04 | Android e iOS senza store | Da misurare su telefoni veri | PWA installabile; provata solo in Chrome. Safari su iOS non è stato provato |
| RNF-05 | Batteria al massimo 15% in 2 ore | Da misurare sul campo | GPS attivo solo mentre si cammina con l'app visibile; la mappa si ridisegna solo quando qualcosa cambia |
| RNF-06 | Avvio da cache entro 3 s, sblocco entro 2 s | Da misurare su telefoni economici | Avvio Cache-First; mappa e modelli 3D si caricano solo entrando in partita |
| RNF-07 | Pacchetto entro 50 MB | Verificato (dimensione) | Tile 2 MB, app circa 2,7 MB. Il tempo su 4G è da misurare |
| RNF-08 | Prima missione entro 2 minuti, WCAG 2.1 AA | Da misurare con utenti e con un controllo completo | Nessuna registrazione, comandi da tastiera, testi alternativi, rispetto di «riduci movimento» |
| RNF-09 | Posizione sul dispositivo, HTTPS, GDPR | Verificato, salvo revisione legale | Gli eventi non hanno coordinate; HTTPS con Caddy; informativa e cancellazione dei dati nell'app |
| RNF-10 | Punteggi non manipolabili | Verificato | Il server ricalcola dallo storico: `regole-di-gioco.test.ts` |
| RNF-11 | Contenuti aggiornati entro 15 minuti senza rilascio | Verificato | End-to-end S6; sincronizzazione almeno ogni 10 minuti |
| RNF-12 | 500 giocatori insieme, 2 s al 95° percentile | Verificato in locale | `npm run carico`: 1,7 s al 95° percentile su un portatile |

## Funzioni descritte nel dominio (1.2)

| Funzione | Stato |
| --- | --- |
| Squadre, codice di invito, progressi condivisi, classifica | Fatto |
| Punti portati da ogni componente, nella schermata Squadra | Fatto, in più rispetto ai documenti |
| Mappa dell'itinerario, geofence, missione con storia e domande | Fatto |
| Badge e posizione a fine itinerario | Fatto, con gradi e sigilli in più |
| Curatore: PoI, itinerari, storie, quiz, pubblicazione, QR code | Fatto |
| Amministratore: geofence e utenti | Fatto |
| Amministratore: «eventi» | Non fatto: i documenti li citano senza descriverli |
| Ambienti di staging e produzione nel cloud, con backup | Non fatto: il progetto gira in locale con Docker Compose |
