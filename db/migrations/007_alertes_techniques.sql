-- Candidat de qualification du transport fictif. Le schéma doit être vide.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF current_database() <> 'neondb' OR current_user <> 'fr_recette_migration'
       OR current_user <> session_user OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_alertes' AND nspowner = current_user::regrole
             AND coalesce(nspacl, acldefault('n', nspowner)) = acldefault('n', nspowner)
       ) THEN RAISE EXCEPTION 'Contexte de migration alertes inattendu';
    END IF;
END;
$controle$;

CREATE TABLE app_alertes.remise (
    id text PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
    code text NOT NULL CHECK (code IN ('purge_retard', 'purge_echec', 'stockage_indisponible', 'conversion_echec', 'publication_echec')),
    niveau text NOT NULL CHECK (niveau IN ('avertissement', 'intervention')),
    destinataire text NOT NULL CHECK (destinataire ~ '^[a-z][a-z0-9_-]{1,39}$'),
    cree_le timestamptz NOT NULL,
    prochaine_le timestamptz NOT NULL,
    tentative smallint NOT NULL DEFAULT 0 CHECK (tentative BETWEEN 0 AND 5),
    bail uuid,
    bail_expire_le timestamptz,
    remis_le timestamptz,
    resultat text CHECK (resultat IN ('remis', 'transport_incertain')),
    CHECK ((bail IS NULL) = (bail_expire_le IS NULL))
);
CREATE INDEX remise_file ON app_alertes.remise (prochaine_le, id) WHERE remis_le IS NULL AND tentative < 5;

REVOKE ALL ON SCHEMA app_alertes FROM PUBLIC;
REVOKE ALL ON app_alertes.remise FROM PUBLIC;
GRANT USAGE ON SCHEMA app_alertes TO fr_recette_alertes;
GRANT SELECT, INSERT, DELETE ON app_alertes.remise TO fr_recette_alertes;
GRANT UPDATE (prochaine_le, tentative, bail, bail_expire_le, remis_le, resultat) ON app_alertes.remise TO fr_recette_alertes;
COMMIT;
