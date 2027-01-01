-- Proposition distincte pour l'autorite de Neon B. Hors du lot 001-007.
BEGIN;
SET LOCAL search_path TO pg_catalog, pg_temp;
SET LOCAL statement_timeout TO '15s';
SET LOCAL createrole_self_grant TO '';
DO $controle$
BEGIN
    IF current_setting('fr.neon_b_projet_atteste', true) IS DISTINCT FROM 'odd-king-71032936'
       OR current_database() <> 'neondb' OR current_user <> 'neondb_owner' OR current_user <> session_user
       OR current_setting('server_version_num')::integer / 10000 <> 18
       OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('fr_recette_operateur_owner','fr_recette_operateur'))
       OR EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'app_operateur')
       OR NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'app_auth' AND nspowner = 'fr_recette_migration'::regrole)
       OR NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'app_auth' AND c.relname = 'reauthentification_totp' AND c.relkind = 'r')
    THEN RAISE EXCEPTION 'CONTEXTE_AUTORITE_DDL_REFUSE'; END IF;
END;
$controle$;
CREATE ROLE fr_recette_operateur_owner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE fr_recette_operateur NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT fr_recette_operateur_owner TO fr_recette_migration WITH ADMIN FALSE, INHERIT FALSE, SET TRUE;
CREATE SCHEMA app_operateur AUTHORIZATION fr_recette_migration;
COMMIT;
