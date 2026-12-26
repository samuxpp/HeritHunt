-- Da un quiz unico a più domande per tappa, con il monumento 3D e il sigillo da conquistare.
-- La domanda già presente diventa la prima dell'elenco, con id «d1».
ALTER TABLE punti_di_interesse
  ADD COLUMN monumento jsonb,
  ADD COLUMN domande   jsonb,
  ADD COLUMN sigillo   jsonb;
UPDATE punti_di_interesse SET
  monumento = jsonb_build_object('modello', 'generico', 'lat', lat, 'lng', lng, 'direzione', 0),
  domande   = jsonb_build_array((quiz - 'domanda') || jsonb_build_object('id', 'd1', 'testo', quiz -> 'domanda')),
  sigillo   = jsonb_build_object('nome', nome, 'descrizione', 'Tappa completata');
ALTER TABLE punti_di_interesse
  ALTER COLUMN monumento SET NOT NULL,
  ALTER COLUMN domande   SET NOT NULL,
  ALTER COLUMN sigillo   SET NOT NULL,
  DROP COLUMN quiz;

-- Ogni risposta indica a quale domanda si riferisce. È l'unica modifica mai fatta al registro:
-- completa gli eventi vecchi con un dato che prima era sottinteso, senza cambiarne il significato.
ALTER TABLE registro_eventi ADD COLUMN id_domanda text;
ALTER TABLE registro_eventi DISABLE TRIGGER registro_sola_aggiunta;
UPDATE registro_eventi SET id_domanda = 'd1' WHERE tipo = 'RISPOSTA_DATA';
ALTER TABLE registro_eventi ENABLE TRIGGER registro_sola_aggiunta;
ALTER TABLE registro_eventi ADD CHECK ((tipo = 'RISPOSTA_DATA') = (id_domanda IS NOT NULL));

ALTER TABLE proiezione_classifiche RENAME COLUMN poi_risolti TO poi_completati;
ALTER TABLE proiezione_classifiche
  ADD COLUMN poi_raggiunti   text[] NOT NULL DEFAULT '{}',
  ADD COLUMN domande_risolte text[] NOT NULL DEFAULT '{}';

-- Un itinerario ritirato non è più giocabile, ma i suoi eventi restano nel registro.
-- Si ritirano quelli pubblicati finora: i loro pacchetti sono nel formato precedente.
ALTER TABLE itinerari ADD COLUMN ritirato boolean NOT NULL DEFAULT false;
UPDATE itinerari SET ritirato = true;
