import { Finestra, PulsanteChiudi } from './Finestra';
import { Icona } from './Icona';

export function InformativaPrivacy({ chiudi }: { chiudi: () => void }) {
  return (
    <Finestra classe="informativa" titolo="Informativa privacy" chiudi={chiudi}>
      <PulsanteChiudi testo={<Icona nome="chiudi" />} etichetta="Chiudi l’informativa" classe="chiudi" />
      <h1>Informativa privacy</h1>
      <p>HeritHunt è un progetto universitario. Raccoglie solo ciò che serve a giocare in squadra (art. 13 del GDPR).</p>
      <h2>Che cosa arriva al server</h2>
      <p>Il nickname e il nome della squadra che scegli, le tappe raggiunte e le risposte date, con il loro orario. Usa un nickname che non
        faccia capire chi sei.</p>
      <h2>Che cosa resta sul telefono</h2>
      <p>La tua posizione. Il telefono la confronta con le tappe e non la salva né la invia. Sul telefono restano anche la mappa, i
        contenuti e i progressi, che servono a giocare senza rete.</p>
      <h2>Chi vede i dati</h2>
      <p>I compagni di squadra vedono il tuo nickname e i punti che hai portato. Le altre squadre vedono in classifica solo nome,
        punti e badge della tua. Non ci sono pubblicità, cookie di profilazione o servizi di terzi.</p>
      <h2>Come cancellarli</h2>
      <p>In Squadra premi «Cancella i miei dati»: il nickname viene eliminato dal server e tutto il resto dal telefono. Tappe e risposte
        restano nel punteggio della squadra, ma non sono più collegabili a te.</p>
      <PulsanteChiudi testo="Ho capito" classe="primario" />
    </Finestra>
  );
}
