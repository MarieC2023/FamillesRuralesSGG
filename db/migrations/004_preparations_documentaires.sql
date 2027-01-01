-- Cible de qualification locale. Le schéma vide est créé par l'autorité DDL.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_preparation' AND nspowner = current_user::regrole
             AND coalesce(nspacl, acldefault('n', nspowner)) = acldefault('n', nspowner)
       ) OR EXISTS (
           SELECT 1 FROM pg_class WHERE relnamespace = 'app_preparation'::regnamespace
       ) OR EXISTS (
           SELECT 1 FROM pg_default_acl
           WHERE defaclrole = current_user::regrole AND defaclnamespace IN (0, 'app_preparation'::regnamespace)
       ) THEN
        RAISE EXCEPTION 'Contexte de migration des preparations inattendu';
    END IF;
END;
$controle$;

CREATE TABLE app_preparation.dossier (
    acteur uuid NOT NULL,
    portee text NOT NULL CHECK (portee ~ '^[0-9a-f]{64}$'),
    document_id uuid NOT NULL,
    version_document bigint NOT NULL CHECK (version_document > 0),
    creation timestamptz NOT NULL,
    expiration timestamptz NOT NULL CHECK (expiration <= creation + interval '2 hours'),
    revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
    etat jsonb NOT NULL DEFAULT '{"fichiers":[],"pages":[],"annexes":[]}'::jsonb
        CHECK (jsonb_typeof(etat) = 'object' AND pg_column_size(etat) <= 16384),
    finalisation jsonb CHECK (finalisation IS NULL OR
        (jsonb_typeof(finalisation) = 'object' AND pg_column_size(finalisation) <= 16384)),
    PRIMARY KEY (acteur, portee, document_id, version_document)
);

CREATE INDEX dossier_expiration ON app_preparation.dossier (expiration);

CREATE TABLE app_preparation.piece (
    acteur uuid NOT NULL,
    portee text NOT NULL,
    document_id uuid NOT NULL,
    version_document bigint NOT NULL,
    id uuid NOT NULL,
    usage text NOT NULL CHECK (usage IN ('visuel', 'annexe')),
    type text NOT NULL,
    empreinte text NOT NULL CHECK (empreinte ~ '^[0-9a-f]{64}$'),
    pages_pdf smallint CHECK (pages_pdf BETWEEN 1 AND 4),
    original bytea NOT NULL CHECK (octet_length(original) BETWEEN 1 AND 4000000),
    pages bytea[] NOT NULL CHECK (cardinality(pages) <= 4),
    poids integer NOT NULL CHECK (poids BETWEEN 1 AND 24000000),
    PRIMARY KEY (acteur, portee, document_id, version_document, id),
    FOREIGN KEY (acteur, portee, document_id, version_document)
        REFERENCES app_preparation.dossier ON DELETE CASCADE
);

REVOKE ALL ON SCHEMA app_preparation FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA app_preparation FROM PUBLIC;
GRANT USAGE ON SCHEMA app_preparation TO fr_recette_preparation;
GRANT SELECT, INSERT, DELETE ON app_preparation.dossier TO fr_recette_preparation;
GRANT UPDATE (expiration, revision, etat, finalisation) ON app_preparation.dossier TO fr_recette_preparation;
GRANT SELECT, INSERT ON app_preparation.piece TO fr_recette_preparation;
COMMIT;
