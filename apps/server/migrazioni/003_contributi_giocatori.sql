-- Punti portati da ogni giocatore, nella forma {"id giocatore": punti}. Fanno parte della proiezione, quindi si
-- ricostruiscono dal registro: alla prossima sincronizzazione di eventi, oppure con «Ricalcola» nel back-office.
ALTER TABLE proiezione_classifiche ADD COLUMN contributi jsonb NOT NULL DEFAULT '{}';
