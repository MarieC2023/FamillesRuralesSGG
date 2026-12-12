-- Proposition Lot 04. Réserver au propriétaire administratif de la base.
-- Valider d'abord exclusivement sur une fixture jetable neondb.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;

DO $controle$
BEGIN
    IF pg_catalog.current_database() <> 'neondb'
       OR pg_catalog.to_regclass('app_auth.journal_securite') IS NULL
       OR pg_catalog.has_database_privilege('fr_recette_service', 'neondb', 'CREATE')
       OR pg_catalog.has_table_privilege('fr_recette_service', 'app_auth.journal_securite', 'SELECT')
       OR pg_catalog.has_any_column_privilege('fr_recette_service', 'app_auth.journal_securite', 'SELECT')
    THEN RAISE EXCEPTION 'Preconditions du journal des comptes non satisfaites'; END IF;
END;
$controle$;

CREATE ROLE fr_recette_journal_owner NOLOGIN NOINHERIT NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE fr_recette_journal_lecteur NOLOGIN NOINHERIT NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE SCHEMA app_journal AUTHORIZATION fr_recette_migration;
REVOKE ALL ON SCHEMA app_journal FROM PUBLIC;
GRANT USAGE ON SCHEMA app_auth TO fr_recette_journal_owner;
GRANT SELECT (operation_id, acteur_id, cible_id, action, enregistre_le)
    ON app_auth.journal_securite TO fr_recette_journal_owner;

GRANT USAGE, CREATE ON SCHEMA app_journal TO fr_recette_journal_owner;
SET LOCAL ROLE fr_recette_journal_owner;
CREATE VIEW app_journal.comptes WITH (security_barrier = true, security_invoker = false) AS
SELECT operation_id AS id, enregistre_le AS at, action, acteur_id AS acteur, cible_id AS cible
FROM app_auth.journal_securite
WHERE action IN ('compte_cree', 'compte_active', 'role_modifie', 'compte_desactive', 'acces_recupere')
  AND enregistre_le <= pg_catalog.statement_timestamp()
  AND (enregistre_le AT TIME ZONE 'UTC') + interval '3 months'
      > pg_catalog.statement_timestamp() AT TIME ZONE 'UTC';
REVOKE ALL ON app_journal.comptes FROM PUBLIC;
GRANT SELECT ON app_journal.comptes TO fr_recette_journal_lecteur;
RESET ROLE;
REVOKE CREATE ON SCHEMA app_journal FROM fr_recette_journal_owner;
GRANT CONNECT ON DATABASE neondb TO fr_recette_journal_lecteur;
GRANT USAGE ON SCHEMA app_journal TO fr_recette_journal_lecteur;
COMMIT;
