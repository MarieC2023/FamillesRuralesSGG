-- Candidat de qualification du renouvellement de preuve dans une session existante.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = current_user::regrole
       ) THEN RAISE EXCEPTION 'Contexte de migration reauthentification inattendu';
    END IF;
END;
$controle$;

ALTER TABLE app_auth.preuve_session ADD COLUMN mot_de_passe_verifie_le timestamptz;
GRANT UPDATE (mot_de_passe_verifie_le) ON app_auth.preuve_session TO fr_recette_service;
CREATE TABLE app_auth.reauthentification_totp (
    utilisateur_id uuid NOT NULL REFERENCES app_auth.profil_securite (user_id),
    empreinte bytea NOT NULL CHECK (octet_length(empreinte) = 32),
    expiration timestamptz NOT NULL,
    PRIMARY KEY (utilisateur_id, empreinte)
);
CREATE INDEX reauthentification_totp_expiration ON app_auth.reauthentification_totp (expiration);
REVOKE ALL ON app_auth.reauthentification_totp FROM PUBLIC;
GRANT SELECT, INSERT, DELETE ON app_auth.reauthentification_totp TO fr_recette_service;
COMMIT;
