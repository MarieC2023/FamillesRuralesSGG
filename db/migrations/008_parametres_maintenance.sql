-- Candidat local. Application distante soumise à une autorisation distincte.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = current_user::regrole
       ) THEN RAISE EXCEPTION 'Contexte de migration Maintenance inattendu';
    END IF;
END;
$controle$;

CREATE TABLE app_auth.parametres_maintenance (
    singleton boolean PRIMARY KEY CHECK (singleton),
    revision integer NOT NULL CHECK (revision >= 0),
    destinataires jsonb NOT NULL CHECK (jsonb_typeof(destinataires) = 'array' AND jsonb_array_length(destinataires) <= 5),
    budget_octets bigint CHECK (budget_octets BETWEEN 1 AND 1000000000000),
    seuils jsonb NOT NULL CHECK (jsonb_typeof(seuils) = 'object')
);
INSERT INTO app_auth.parametres_maintenance VALUES (true,0,'[]',NULL,'{"vigilance":70,"attention":85,"critique":95}');

CREATE TABLE app_auth.controles_maintenance (
    singleton boolean PRIMARY KEY CHECK (singleton),
    revision integer NOT NULL CHECK (revision >= 0),
    mesures jsonb NOT NULL CHECK (jsonb_typeof(mesures) = 'object')
);
INSERT INTO app_auth.controles_maintenance VALUES (true,0,'{}');

REVOKE ALL ON app_auth.parametres_maintenance, app_auth.controles_maintenance FROM PUBLIC;
GRANT SELECT ON app_auth.parametres_maintenance, app_auth.controles_maintenance TO fr_recette_service;
GRANT UPDATE (revision, destinataires, budget_octets, seuils) ON app_auth.parametres_maintenance TO fr_recette_service;
GRANT UPDATE (revision, mesures) ON app_auth.controles_maintenance TO fr_recette_service;
COMMIT;
