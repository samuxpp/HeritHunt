-- Contenuti: dati tradizionali, modificati dal back-office e pubblicati come versioni immutabili.
CREATE TABLE itinerari (
  id          text PRIMARY KEY,
  titolo      text NOT NULL,
  descrizione text NOT NULL,
  mappa       jsonb NOT NULL,
  versione    integer NOT NULL DEFAULT 0
);

CREATE TABLE punti_di_interesse (
  id            text PRIMARY KEY,
  id_itinerario text NOT NULL REFERENCES itinerari (id),
  ordine        integer NOT NULL,
  nome          text NOT NULL,
  descrizione   text NOT NULL,
  storia        text NOT NULL,
  immagine      text,
  lat           double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng           double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  raggio_metri  integer NOT NULL CHECK (raggio_metri >= 20), -- RNF-02
  quiz          jsonb NOT NULL,
  attivo        boolean NOT NULL DEFAULT true
);

CREATE TABLE pacchetti (
  id_itinerario text NOT NULL REFERENCES itinerari (id),
  versione      integer NOT NULL,
  contenuto     jsonb NOT NULL,
  pubblicato_il timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_itinerario, versione)
);

-- Autenticazione del back-office.
CREATE TABLE utenti (
  id            uuid PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  ruolo         text NOT NULL CHECK (ruolo IN ('curatore', 'amministratore')),
  attivo        boolean NOT NULL DEFAULT true
);

-- Squadre: i giocatori forniscono solo un nickname.
CREATE TABLE squadre (
  id            uuid PRIMARY KEY,
  nome          text NOT NULL,
  codice_invito text NOT NULL UNIQUE,
  creata_il     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE giocatori (
  id         uuid PRIMARY KEY,
  id_squadra uuid NOT NULL REFERENCES squadre (id),
  nickname   text NOT NULL,
  UNIQUE (id_squadra, nickname)
);

-- Event Sourcing: registro di sola aggiunta. La chiave primaria sull'UUID del client
-- è il vincolo di unicità su cui si basa l'Idempotent Receiver.
CREATE TABLE registro_eventi (
  id            uuid PRIMARY KEY,
  tipo          text NOT NULL CHECK (tipo IN ('POI_RAGGIUNTO', 'RISPOSTA_DATA')),
  id_giocatore  uuid NOT NULL REFERENCES giocatori (id),
  id_squadra    uuid NOT NULL REFERENCES squadre (id),
  id_itinerario text NOT NULL REFERENCES itinerari (id),
  id_poi        text NOT NULL REFERENCES punti_di_interesse (id),
  id_opzione    text,
  orario        timestamptz NOT NULL,
  ricevuto_il   timestamptz NOT NULL DEFAULT now(),
  CHECK ((tipo = 'RISPOSTA_DATA') = (id_opzione IS NOT NULL))
);
CREATE INDEX registro_eventi_squadra ON registro_eventi (id_squadra);
CREATE INDEX registro_eventi_itinerario ON registro_eventi (id_itinerario);

CREATE FUNCTION impedisci_modifica_registro() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'registro_eventi è di sola aggiunta';
END $$;
CREATE TRIGGER registro_sola_aggiunta BEFORE UPDATE OR DELETE ON registro_eventi
  FOR EACH ROW EXECUTE FUNCTION impedisci_modifica_registro();

-- CQRS: modello di lettura, sempre ricostruibile dal registro.
CREATE TABLE proiezione_classifiche (
  id_squadra         uuid NOT NULL REFERENCES squadre (id),
  id_itinerario      text NOT NULL REFERENCES itinerari (id),
  punti              integer NOT NULL,
  badge              text[] NOT NULL,
  poi_risolti        text[] NOT NULL,
  eventi_considerati integer NOT NULL,
  aggiornata_il      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_squadra, id_itinerario)
);
CREATE INDEX proiezione_per_punti ON proiezione_classifiche (id_itinerario, punti DESC);
