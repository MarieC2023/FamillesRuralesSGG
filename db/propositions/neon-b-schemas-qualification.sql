-- Candidat Neon B. Seulement après contrôle de 001 à 003.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL statement_timeout TO '15s';

DO $controle$
BEGIN
    IF current_setting('fr.neon_b_projet_atteste', true) IS DISTINCT FROM 'odd-king-71032936'
       OR current_database() <> 'neondb'
       OR current_user <> 'neondb_owner' OR session_user <> current_user
       OR current_setting('server_version_num')::integer / 10000 <> 18
       OR NOT EXISTS (
           SELECT 1 FROM pg_namespace
           WHERE nspname = 'app_auth' AND nspowner = 'fr_recette_migration'::regrole
       )
       OR (SELECT count(*) FROM pg_namespace AS n JOIN pg_class AS c ON c.relnamespace = n.oid
           WHERE n.nspname = 'app_auth' AND (
                (c.relname = 'app_account_credential_par_user' AND c.relkind = 'i')
                OR (c.relname IN ('profil_securite', 'journal_securite') AND c.relkind = 'r')
           )) <> 3
       OR EXISTS (SELECT 1 FROM pg_namespace WHERE nspname IN ('app_preparation','app_alertes','app_operateur','app_journal'))
    THEN RAISE EXCEPTION 'CONTEXTE_SCHEMAS_NEON_B_REFUSE'; END IF;
END;
$controle$;

CREATE SCHEMA app_preparation AUTHORIZATION fr_recette_migration;
CREATE SCHEMA app_alertes AUTHORIZATION fr_recette_migration;
COMMIT;
