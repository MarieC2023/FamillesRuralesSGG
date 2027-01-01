-- Candidat de qualification. Les secrets HMAC ne sont pas fournis au serveur SQL.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = current_user::regrole
       ) THEN RAISE EXCEPTION 'Contexte de migration activation inattendu';
    END IF;
END;
$controle$;

CREATE TABLE app_auth.code_activation (
    id uuid PRIMARY KEY,
    titulaire_id uuid NOT NULL REFERENCES app_auth.profil_securite (user_id),
    revision_acces integer NOT NULL CHECK (revision_acces >= 0),
    empreinte bytea NOT NULL CHECK (octet_length(empreinte) = 32),
    emis_le timestamptz NOT NULL DEFAULT clock_timestamp(),
    expire_le timestamptz NOT NULL DEFAULT (statement_timestamp() + interval '48 hours'),
    consomme_le timestamptz,
    revoque_le timestamptz,
    CHECK (expire_le > emis_le AND expire_le <= emis_le + interval '48 hours'),
    CHECK (consomme_le IS NULL OR revoque_le IS NULL)
);
CREATE UNIQUE INDEX code_activation_actif ON app_auth.code_activation (titulaire_id)
    WHERE consomme_le IS NULL AND revoque_le IS NULL;
CREATE INDEX code_activation_expiration ON app_auth.code_activation (expire_le);

ALTER TABLE app_auth.compteur_connexion DROP CONSTRAINT compteur_connexion_dimension_check;
ALTER TABLE app_auth.compteur_connexion ADD CHECK (dimension IN (
    'connexion_ip', 'connexion_identifiant', 'totp_ip', 'totp_compte', 'recuperation_ip',
    'activation_ip', 'activation_globale', 'activation_invitation'
));

REVOKE ALL ON app_auth.code_activation FROM PUBLIC;
GRANT SELECT, INSERT ON app_auth.code_activation TO fr_recette_service;
GRANT UPDATE (consomme_le, revoque_le) ON app_auth.code_activation TO fr_recette_service;
COMMIT;
