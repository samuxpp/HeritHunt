# Guida alla demo (circa 9 minuti)

## Prima di iniziare

1. Avvia con `docker compose up -d --build --wait`. Per ripartire da dati puliti, prima `docker compose down -v`.
2. Apri due finestre di Chrome: una normale per il giocatore, una in incognito per il curatore.
3. Nella finestra del giocatore apri gli strumenti di sviluppo (F12), scheda *Rete*: serve per simulare l'assenza di rete.

## 1. Primo accesso (1 minuto)

Apri <http://localhost:8080/?itinerario=bari-tra-mare-e-pietra>, l'indirizzo contenuto nel QR code. Crea una squadra: bastano
un nome e un nickname. In **Squadra** aspetta la scritta **Itinerario disponibile offline**, poi torna su **Mappa**: si può
ruotare e inclinare con il tasto destro del mouse, o con due dita sul telefono.

*Da dire:* il Service Worker ha messo in cache app, mappa e contenuti.

## 2. Partita senza rete (2 minuti, S1)

1. Negli strumenti di sviluppo scegli **Offline**, poi ricarica: l'app si apre lo stesso.
2. Premi **Giro simulato**, sempre visibile in alto. In pochi secondi si arriva al Castello Svevo: la vista si gira verso la facciata, il
   monumento si accende e le case intorno prendono colore.
3. Apri la missione, leggi la storia e rispondi: **Federico II di Svevia**, **Polonia**, **Per resistere ai cannoni**,
   **San Francesco d'Assisi**.
4. Torna alla mappa: compaiono i premi. Il punteggio è 110, con la scritta *provvisori*: 10 per l'arrivo e 25 per domanda.
5. Apri **Premi** per mostrare gradi, sigilli e badge.

*Da dire:* tre letture consecutive prima dello sblocco (Strategy, Observer); risposta ed evento in un'unica transazione
(Transactional Outbox). Per mostrarla: *Applicazione*, *IndexedDB*, `herithunt`, archivio `storeOutbox`.

I comandi del giro, in alto, sono pausa, **Salta alla tappa** (utile se il tempo è poco) ed esci. Le frecce nella scheda in basso
sfogliano le tappe; il tasto Indietro chiude missioni e pannelli.

## 3. Ritorno della rete (1 minuto, S2)

Togli **Offline**. L'invio parte da solo, *provvisori* scompare, il server assegna il badge **Occhio di falco** e la squadra è in
**Classifica**.

*Da dire:* il server ricalcola dallo storico, quindi un evento inviato due volte vale una volta sola (Idempotent Receiver).
Il registro si vede con:

```powershell
docker compose exec db psql -U herithunt -c "SELECT tipo, id_poi, id_domanda, id_opzione, orario FROM registro_eventi ORDER BY ricevuto_il DESC LIMIT 5"
```

È di sola aggiunta. Questo comando deve fallire:

```powershell
docker compose exec db psql -U herithunt -c "DELETE FROM registro_eventi"
```

## 4. Contenuti aggiornati durante la partita (2 minuti, S6)

1. Nella finestra in incognito apri <http://localhost:8080/backoffice/> ed entra come `curatore@herithunt.local`.
2. Modifica **Palazzo Ateneo**: si vedono le quattro domande e i dati del monumento. Cambia la descrizione breve, salva la bozza e pubblica.
3. Nell'app: **Squadra**, **Sincronizza ora**, poi **Tappe**. La nuova descrizione è già visibile.

*Da dire:* nessun rilascio dell'app. Il pacchetto pubblicato è un file statico con un numero di versione.

## 5. Permesso negato (1 minuto, S5)

In una nuova finestra in incognito crea una squadra, premi **Attiva la posizione** e nega il permesso. L'app spiega come
riattivarlo, e mappa e tappe restano consultabili.

## 6. Schermi diversi e privacy (1 minuto)

Negli strumenti di sviluppo attiva la barra dei dispositivi e passa da telefono a tablet: i pannelli passano dal basso al fianco e
la mappa resta a tutto schermo. In **Squadra** mostra l'informativa e **Cancella i miei dati**.

## 7. Il codice (1 minuto)

Mostra `NucleoDominioSync`, che non importa né NestJS né SQL, e avvia `npm test`: gli stessi casi girano senza database.

## Se qualcosa non va

- **Il giro simulato non parte:** ricarica con `?itinerario=bari-tra-mare-e-pietra&demo=1`.
- **Si vede una versione vecchia dell'app:** chiudi tutte le schede di HeritHunt e riapri. Il nuovo Service Worker si attiva
  solo all'avvio successivo, per non cambiare codice a metà partita.
- **Un servizio non parte:** `docker compose ps` e `docker compose logs server`.
